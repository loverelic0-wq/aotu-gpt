// 场景 #10：餐饮异形展架 / 立牌物料
// 源：dining-standee-app/prompts/dining-standee-system.ts（MrLarus #10 / 2026-05-24）
// 多插槽 + 纯白底成品图骨架
import { COMMON_SIZES, type Scene } from "./types.js";

const THEME_OPTIONS = ["auto", "爆辣夜市风", "金黄浓郁风", "清新轻食风", "山野自然风", "甜品下午茶风", "快餐促销风"];

function splitList(s?: string): string[] {
  if (!s) return [];
  return s.split(/[、,，\n;；|｜]+/).map((x) => x.trim()).filter(Boolean);
}

export const diningStandeeScene: Scene = {
  id: "dining-standee",
  label: "餐饮异形立牌 #10",
  description: "门店异形展架成品图：纯白底、完整异形轮廓 + 底座，主推产品 + 卖点 + 促销，POP 招贴感。",
  aspectNote: "3:4 竖版",
  defaultSize: "1024x1536",
  sizeOptions: COMMON_SIZES,
  fields: [
    { key: "brandName", label: "品牌名", type: "text", required: true },
    { key: "mainTitle", label: "主标题", type: "text", required: true, placeholder: "超大主标题，第一视觉焦点" },
    { key: "mainProduct", label: "主推产品", type: "text", required: true, placeholder: "画面最大、最饱满的主视觉主体" },
    {
      key: "theme",
      label: "主题方向",
      type: "select",
      options: THEME_OPTIONS.map((v) => ({ value: v, label: v === "auto" ? "由 AI 自动判断" : v })),
    },
    { key: "subTitle", label: "副标题", type: "text", placeholder: "可省略" },
    { key: "sideProducts", label: "辅助产品", type: "text", placeholder: "2-5 个，顿号 / 逗号 / 换行分隔" },
    { key: "sellingPoints", label: "卖点标签", type: "textarea", placeholder: "3-6 个，顿号 / 逗号 / 换行分隔" },
    { key: "promo", label: "促销信息", type: "text", placeholder: "价格 / 套餐 / 活动，最多 3 条" },
    { key: "mainColor", label: "主色调", type: "text", placeholder: "留空则按主题自动" },
    { key: "assistColor", label: "辅助色", type: "text", placeholder: "留空则按主题自动" },
    { key: "accentColor", label: "点缀色", type: "text", placeholder: "留空则按主题自动" },
    { key: "auxPhrases", label: "辅助短句", type: "text", placeholder: "最多 3 条，顿号 / 逗号分隔" },
  ],
  build(args) {
    const brandName = (args.brandName || "").trim();
    const mainTitle = (args.mainTitle || "").trim();
    const mainProduct = (args.mainProduct || "").trim();
    if (!brandName) throw new Error("品牌名不能为空");
    if (!mainTitle) throw new Error("主标题不能为空");
    if (!mainProduct) throw new Error("主推产品不能为空");

    const t = (k: string) => (args[k] || "").trim();
    const theme =
      args.theme && args.theme !== "auto"
        ? args.theme
        : "由模型根据主推产品自动判断（爆辣夜市 / 金黄浓郁 / 清新轻食 / 山野自然 / 甜品下午茶 / 快餐促销 等之一）";

    const sides = splitList(args.sideProducts).slice(0, 4);
    const sideLine =
      sides.length > 0
        ? sides.map((p, i) => `辅助产品${i + 1}：${p}`).join("\n")
        : "辅助产品：由模型围绕主推产品自动搭配 2-5 个相关辅助产品 / 配菜 / 配角，形成丰富层次";

    const points = splitList(args.sellingPoints).slice(0, 6);
    const pointLine = points.length > 0 ? points.map((p) => `· ${p}`).join("\n") : "· 由模型自动生成 3-6 个有食欲感、有促销力的卖点标签";

    const promos = splitList(args.promo).slice(0, 3);
    const promoLine =
      promos.length > 0 ? promos.map((p) => `· ${p}`).join("\n") : "· 如适用可加价格 / 套餐 / 活动 / 新品尝鲜信息（无则可省略，默认不要二维码）";

    const aux = splitList(args.auxPhrases).slice(0, 3);
    const auxLine = aux.length > 0 ? aux.join(" ｜ ") : "（由模型按主题自动补充简短辅助短句）";

    const hasColor = t("mainColor") || t("assistColor") || t("accentColor");
    const colorLine = hasColor
      ? `主色调：${t("mainColor") || "由模型按主题匹配"}；辅助色：${t("assistColor") || "由模型按主题匹配"}；点缀色：${t("accentColor") || "由模型按主题匹配"}`
      : "主色调 / 辅助色 / 点缀色：由模型根据【主题方向】自动匹配一套统一、有食欲感、有商业促销力的配色";

    const prompt = `请生成一张高完成度的「餐饮异形展架 / 立牌」设计图，用于展示餐饮门店的新品推荐、招牌产品、套餐促销或品牌活动信息。

【基础信息】
品牌名：${brandName}
主标题：${mainTitle}
副标题：${t("subTitle") || "（可省略 / 由模型按主标题与主题自动补一句）"}
辅助短句：${auxLine}
主题方向：${theme}
${colorLine}
画幅比例：3:4 竖版

【产品内容】
主推产品：${mainProduct}
${sideLine}

【卖点标签】
${pointLine}

【促销信息】
${promoLine}

【最重要要求】这不是门店场景效果图，也不是海报贴在墙上的展示图。请直接生成"一张完整的异形立牌成品展示图"：背景必须为纯白色；画面中只保留一个完整的异形餐饮立牌主体；不要餐厅环境、商场背景、玻璃门、桌椅、墙面、人物、地面透视场景；不要任何真实空间背景。立牌主体必须完整显示，异形轮廓必须完整清晰，底座必须完整露出，整体像一张已经抠好的门店物料成品图 / 设计提案展示图 / 电商展示图。

【画面形式】这是一张"门店异形展架 / 立牌"的完整设计，不是普通矩形海报。整体应采用明显的"不规则异形裁切轮廓"，有完整外边缘，边缘可带白色或浅色描边，具有真实门店物料感。立牌应有明确底座，整体像可落地摆放的 KT 板 / 泡沫板 / 亚克力 / 写真喷绘展架成品。

【构图结构】竖版、中心聚焦、信息分层清楚：①顶部放超大主标题，醒目、有冲击力、有餐饮 POP 招贴感，字体可厚重 / 手写感 / 招贴感 / 潮流感但要清晰易读，是第一视觉焦点；②中部核心区放最大的主推产品作为主视觉主体，最大、最饱满、最诱人，围绕它搭配 2-5 个辅助产品形成层次，主次分明；③周边信息区在产品四周加入少量标签、推荐标、贴纸框、手写箭头、卖点说明、小气泡标签，做到"热闹但不乱"；④底部促销区放价格 / 套餐 / 活动信息，价格数字相对突出、易读。

【视觉风格】"餐饮转化型视觉 + 门店 POP 异形立牌"：强调食欲感、信息可读性、商业落地感、门店物料感、异形轮廓感。不是极简杂志海报，不是电商详情页，也不是纯平面插画海报。

【食物表现】所有食物采用真实商业美食摄影质感：清晰真实、有食材颗粒感、有酱汁汤汁油光热气层次感、细节丰富（葱花 / 辣椒 / 芝士 / 香草 / 蔬菜 / 水果 / 虾仁 / 肉块等），主食饱满不扁平，看起来能激发食欲。禁止过度插画化、卡通化、低质拼贴化。

【版式与信息层级】阅读顺序：主标题 → 主推产品 → 辅助产品 → 卖点标签 → 价格 / 活动信息。主标题最大、主菜次大、辅助菜稍小、卖点标签较小、底部促销清晰醒目。信息量可较丰富但层级必须明确。

【输出要求】输出一张高清、清晰、商业完成度高的异形立牌设计图：纯白色背景 / 完整异形轮廓 / 完整底座 / 只展示立牌本体 / 不带真实场景环境 / 不带人物 / 不带门店背景 / 默认不带二维码 / 适合用于系列案例展示、设计提案、社交媒体发布、模板复用。`;

    return { prompt, title: `${brandName} · ${mainTitle}` };
  },
};
