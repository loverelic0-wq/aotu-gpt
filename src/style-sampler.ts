// 随机风格采样器
// 数据：src/data/style_library.json（rare-style-explorer / 古一 VSC / 620 个稀有亚种风格标签）
// 方法论：obstian/wiki/topics/midjourney/rare-style-explorer-automated-style-exploration.md
//   把风格槽位参数化（base + surface + light/defect + format + space + character）
//   + 反跑偏负面清单，逃离"大词导致的均值塌陷"。
//   本采样器把"人工填槽"改成"按 combo_grammar 程序化随机抽样"。
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

interface StyleEntry {
  style_id: string;
  中文风格名: string;
  "English prompt tokens": string;
  类别: string;
}

interface StyleLib {
  styles: StyleEntry[];
}

const lib: StyleLib = JSON.parse(readFileSync(join(__dirname, "data/style_library.json"), "utf8"));

// 组合层 → 该层可抽样的「类别」集合（依据 combo_grammar 的 candidate_categories）
const LAYER_CATEGORIES: Record<string, string[]> = {
  base: ["电影、电视与影像类型", "动画、漫画与插画亚种", "工艺、地域视觉与历史媒介", "数字、游戏、UI与计算机视觉"],
  surface: ["材质与表面质感"],
  lightDefect: ["摄影工艺与影像缺陷"],
  format: ["平面设计、印刷与海报亚种", "玩具、产品与收藏品呈现"],
  space: ["建筑、空间与场景气质"],
  character: ["时装、亚文化与人物造型"],
};

// 主风格类别可被用户锁定的选项
export const BASE_CATEGORY_OPTIONS = [
  { value: "any", label: "任意（全库随机）" },
  { value: "电影、电视与影像类型", label: "电影 / 电视 / 影像类型" },
  { value: "动画、漫画与插画亚种", label: "动画 / 漫画 / 插画亚种" },
  { value: "工艺、地域视觉与历史媒介", label: "工艺 / 地域视觉 / 历史媒介" },
  { value: "数字、游戏、UI与计算机视觉", label: "数字 / 游戏 / UI / 计算机视觉" },
];

// 丰富度 → 在 base 之外额外抽取的弱修饰层数量上限
export const RICHNESS_OPTIONS = [
  { value: "minimal", label: "精简（主风格 + 1 弱修饰）" },
  { value: "standard", label: "标准（主风格 + 2-3 弱修饰）" },
  { value: "rich", label: "丰富（主风格 + 4 弱修饰）" },
];

const byId = new Map(lib.styles.map((s) => [s.style_id, s]));
const byCategory = new Map<string, StyleEntry[]>();
for (const s of lib.styles) {
  if (!byCategory.has(s.类别)) byCategory.set(s.类别, []);
  byCategory.get(s.类别)!.push(s);
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function poolFor(layer: string, baseCategoryLock?: string): StyleEntry[] {
  if (layer === "base" && baseCategoryLock && baseCategoryLock !== "any") {
    return byCategory.get(baseCategoryLock) ?? lib.styles;
  }
  const cats = LAYER_CATEGORIES[layer] ?? [];
  return cats.flatMap((c) => byCategory.get(c) ?? []);
}

export interface SampledCombo {
  styles: StyleEntry[]; // [base, ...modifiers]
}

/** 按丰富度从各层随机抽样，返回一组风格（去重） */
export function sampleCombo(richness: string, baseCategoryLock?: string): SampledCombo {
  const chosen: StyleEntry[] = [];
  const usedIds = new Set<string>();
  const add = (s?: StyleEntry) => {
    if (s && !usedIds.has(s.style_id)) {
      usedIds.add(s.style_id);
      chosen.push(s);
    }
  };

  // 必有 1 个主风格
  add(pickRandom(poolFor("base", baseCategoryLock)));

  // 弱修饰层池（按优先顺序）
  const modifierLayers = ["surface", "lightDefect", "space", "format", "character"];
  const maxModifiers = richness === "minimal" ? 1 : richness === "rich" ? 4 : 2 + Math.floor(Math.random() * 2); // standard: 2-3

  // 随机打乱弱修饰层顺序，逐个抽 1 个，直到达到上限
  const shuffled = [...modifierLayers].sort(() => Math.random() - 0.5);
  for (const layer of shuffled) {
    if (chosen.length - 1 >= maxModifiers) break;
    const pool = poolFor(layer);
    if (pool.length) add(pickRandom(pool));
  }

  return { styles: chosen };
}

/** 按指定的 style id 列表复现一组组合（历史"再次出图"用） */
export function comboFromIds(ids: string[]): SampledCombo {
  const styles = ids.map((id) => byId.get(id.trim())).filter((s): s is StyleEntry => Boolean(s));
  return { styles };
}

export function libSize(): number {
  return lib.styles.length;
}
