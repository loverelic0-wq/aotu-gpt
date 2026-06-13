// 场景 #11：轻盈手札产品海报
// 源：light-poster-app/prompts/light-poster-system.ts（MrLarus #11 / 2026-05-21）
// 多插槽 + 轻盈手札海报骨架（茶饮 / 甜品 / 咖啡 / 轻食夏日风）
import { COMMON_SIZES, type Scene } from "./types.js";

const PRODUCT_TYPE_OPTIONS = ["auto", "茶饮", "轻乳茶", "果茶", "芭菲", "甜品杯", "冰品", "咖啡", "轻食"];

function splitList(s?: string): string[] {
  if (!s) return [];
  return s.split(/[、,，\n;；|｜]+/).map((x) => x.trim()).filter(Boolean);
}

export const lightPosterScene: Scene = {
  id: "light-poster",
  label: "轻盈手札海报 #11",
  description: "夏日轻盈风产品海报：半写实产品主视觉 + 手写感标题 + 轻手绘注释 + 清爽留白，小资治愈感。",
  aspectNote: "3:4 竖版",
  defaultSize: "1024x1536",
  sizeOptions: COMMON_SIZES,
  fields: [
    { key: "brandName", label: "品牌名", type: "text", required: true },
    { key: "productName", label: "产品名", type: "text", required: true },
    { key: "mainTitle", label: "主标题", type: "text", required: true, placeholder: "手写感中文标题" },
    {
      key: "productType",
      label: "产品类型",
      type: "select",
      options: PRODUCT_TYPE_OPTIONS.map((v) => ({ value: v, label: v === "auto" ? "由 AI 自动判断" : v })),
    },
    { key: "theme", label: "主题方向", type: "text", placeholder: "初夏清爽 / 盛夏果香 / 夏季限定…" },
    { key: "subTitle", label: "副标题 / 产品副名", type: "text", placeholder: "例：青柠茉莉冰茶" },
    { key: "auxPhrases", label: "辅助短句", type: "text", placeholder: "2-4 条，顿号 / 逗号 / 换行分隔" },
    { key: "mainColor", label: "主色调", type: "text", placeholder: "留空则自动" },
    { key: "assistColor", label: "辅助色", type: "text", placeholder: "留空则自动" },
    { key: "brandEn", label: "品牌英文辅助名", type: "text", placeholder: "可省略" },
    { key: "logoDir", label: "Logo 方向", type: "text", placeholder: "例：叶子 + 水波 + 小岛轮廓" },
    { key: "brandVibe", label: "品牌气质", type: "text", placeholder: "例：城市轻茶 / 手作甜品" },
  ],
  build(args) {
    const brandName = (args.brandName || "").trim();
    const productName = (args.productName || "").trim();
    const mainTitle = (args.mainTitle || "").trim();
    if (!brandName) throw new Error("品牌名不能为空");
    if (!productName) throw new Error("产品名不能为空");
    if (!mainTitle) throw new Error("主标题不能为空");

    const t = (k: string) => (args[k] || "").trim();
    const productType =
      args.productType && args.productType !== "auto"
        ? args.productType
        : "由模型自动判断（茶饮 / 轻乳茶 / 果茶 / 芭菲 / 甜品杯 / 冰品 / 咖啡 / 轻食 之一）";
    const theme = t("theme") || "由模型自动（初夏清爽 / 盛夏果香 / 轻甜治愈 / 夏季限定 / 今日推荐 等之一）";

    const aux = splitList(args.auxPhrases).slice(0, 4);
    const auxLine = aux.length > 0 ? aux.join(" / ") : "由模型自动补充 2-4 条（例：清爽果香 / 轻茶回甘 / 果香层层叠叠 / 入口很轻）";

    const hasColor = t("mainColor") || t("assistColor");
    const colorLine = hasColor
      ? `主色调：${t("mainColor") || "由模型自动"}；辅助色：${t("assistColor") || "由模型自动"}`
      : "主色调 / 辅助色：由模型根据产品类型与主题自动匹配，整体明亮、轻盈、低压迫感、清爽，不要厚重，不要脏灰，不要高饱和廉价感";

    const prompt = `请生成一张竖版 3:4 的「轻盈手札产品海报」。

【品牌信息】
品牌名：${brandName}
品牌英文辅助名：${t("brandEn") || "由模型自动（可省略）"}
品牌气质：${t("brandVibe") || "由模型自动（例：城市轻茶 / 手作甜品 / 轻食生活方式 / 清爽低负担）"}
Logo方向：${t("logoDir") || "由模型自动（例：叶子 + 水波 + 小岛轮廓 / 果实 + 茶叶 / 极简手作符号）"}

【产品信息】
产品名：${productName}
产品类型：${productType}
主题方向：${theme}
主标题：${mainTitle}
副标题或产品副名：${t("subTitle") || "由模型自动（例：青柠茉莉冰茶 / 杨梅酸奶芭菲 / 芒果椰椰冰）"}
辅助短句：${auxLine}

【色彩系统】
${colorLine}
整体色彩要求：明亮、轻盈、低压迫感、清爽，不要厚重，不要脏灰，不要高饱和廉价感。

【系列定位】
这是一张适用于茶饮、甜品、咖啡、轻食、冰品等品类的夏日轻盈风产品海报。整体要兼具：
- 半写实产品主视觉
- 手写感中文标题
- 轻手绘注释元素
- 清爽留白背景
- 小标签 / 小圆章 / 小便签信息模块
画面要有品牌感、轻盈感、清爽感、年轻感、小资感，但不要像廉价促销单，也不要像儿童插画。

【产品表现要求】
产品主体必须半写实、真实、精致、立体，具有自然光感与柔和阴影，是画面绝对视觉重心。

【背景与氛围】
背景采用浅色柔和渐变或清透留白背景，可带轻微雾面纸感或柔光感。
可以根据主题加入轻微季节氛围，但背景不要复杂，不要做成真实大场景。
整体要有空气感、呼吸感和足够留白。

【手绘元素要求】
在产品周围加入少量轻手绘元素，用于注释与氛围辅助，这些元素要细、轻、松弛、有手帐感，但不能太杂乱，不能盖过产品主体，不能像幼儿园儿童画。

【文案排版结构】
顶部：品牌 Logo + 品牌名
中上区域：大号手写感中文主标题
标题下方：产品副名 / 副标题
中间主体：产品主视觉
产品周围：2-4 个手写注释气泡 / 小标签 / 小便签
下方局部：热量信息 / 轻卖点 / 功能信息 / 原料短句
底部：极简辅助说明、小图标、轻标签

【构图要求】
整体采用竖版 3:4，居中构图或中下重心构图。
画面主视觉要稳定，文字与注释围绕主体展开。
阅读路径清晰：品牌 → 主标题 → 产品 → 注释 → 底部信息
信息量中等偏丰富，但画面仍要干净，不要堆满。

【风格关键词】
清新、轻盈、半写实、手绘注释、产品海报、留白感、品牌感、夏日感、年轻化、轻商业、精致、治愈、小资、女性向友好。`;

    return { prompt, title: `${brandName} · ${mainTitle}` };
  },
};
