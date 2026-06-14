// 场景：随机稀有风格探索（rare-style-explorer）
// 数据/方法论：古一 VSC rare-style-explorer（620 标签库）
//   wiki：obstian/wiki/topics/midjourney/rare-style-explorer-automated-style-exploration.md
// 玩法：给一个主体，从风格库按 combo_grammar 随机抽样填槽 + 反跑偏负面清单。
//   配合工作台的「数量」批量出图 = 一次出 N 张各不相同的随机风格图（自动化灵感采样的迷你版）。
import { RATIO_SIZES, type Scene } from "./types.js";
import { BASE_CATEGORY_OPTIONS, RICHNESS_OPTIONS, comboFromIds, libSize, sampleCombo } from "../style-sampler.js";

// 反跑偏后缀（库内 prompt_templates 的「反跑偏后缀」）
const ANTI_DRIFT = "clear silhouette, strong visual identity, high detail, avoid generic modern minimalism, avoid random extra text, avoid messy symbols, avoid distortion, avoid losing subject identity";

export const rareStyleScene: Scene = {
  id: "rare-style",
  label: "随机稀有风格 🎲",
  description: `从 ${libSize()} 个稀有亚种风格标签里随机抽样组合，逃离"大词均值"。把"数量"调大可一次出多张各不相同的风格图。`,
  aspectNote: "默认 1:1，可改",
  defaultSize: "1024x1024",
  sizeOptions: [
    { value: "1024x1024", label: "1024×1024（1:1）" },
    { value: "1024x1536", label: "1024×1536（2:3 竖版）" },
    { value: "1536x1024", label: "1536×1024（3:2 横版）" },
    ...RATIO_SIZES,
    { value: "auto", label: "auto" },
  ],
  fields: [
    { key: "subject", label: "主体", type: "text", required: true, placeholder: "例：橘猫咖啡机 / 一只发光的折纸狐狸", hint: "唯一必填项，其余风格随机抽样" },
    { key: "richness", label: "风格丰富度", type: "select", options: RICHNESS_OPTIONS, hint: "弱修饰层抽几个" },
    { key: "baseCategory", label: "锁定主风格类别", type: "select", options: BASE_CATEGORY_OPTIONS, hint: "想偏某个大方向时用，默认全库随机" },
    { key: "extra", label: "额外补充", type: "textarea", placeholder: "想强加的元素 / 约束（可选）" },
    { key: "styleIds", label: "锁定风格 id", type: "text", placeholder: "如 M001,P006（留空=随机）", hint: "历史里复现某组合时自动填入" },
  ],
  build(args) {
    const subject = (args.subject || "").trim();
    if (!subject) throw new Error("主体不能为空");
    const extra = (args.extra || "").trim();
    const lockedIds = (args.styleIds || "").trim();

    const combo = lockedIds
      ? comboFromIds(lockedIds.split(/[,，\s]+/).filter(Boolean))
      : sampleCombo(args.richness || "standard", args.baseCategory || "any");

    if (combo.styles.length === 0) throw new Error("没有抽到任何风格（库为空或 id 无效）");

    const styleTokens = combo.styles.map((s) => s["English prompt tokens"]).join(", ");
    const styleNames = combo.styles.map((s) => s.中文风格名).join(" / ");
    const styleIds = combo.styles.map((s) => s.style_id).join(",");

    const prompt = `${subject}, ${styleTokens}, ${ANTI_DRIFT}${extra ? `, ${extra}` : ""}`;

    return {
      prompt,
      title: `${subject} · ${styleNames}`,
      // 回写抽样结果，让历史"再次出图"能复现同一组合
      resolvedArgs: { styleIds, styleNames },
    };
  },
};
