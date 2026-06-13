// 场景 #8：品牌包装系统展示图
// 源：packaging-design-app/prompts/mrlarus-8-packaging-system.ts（MrLarus #8 / 2026-04-22）
// 业务参数化：【品牌名】+【类目】两个插槽 + 6 大类目自动适配 + 8 配色方向
import { COMMON_SIZES, type Scene } from "./types.js";

const CATEGORY_LABELS: Record<string, string> = {
  food: "食品 / 烘焙 / 零食",
  beverage: "茶饮 / 咖啡 / 饮料",
  cosmetics: "美妆 / 护肤 / 彩妆 / 香水",
  home: "香氛 / 家居 / 生活方式",
  fashion: "服饰 / 饰品 / 潮玩 / 文创",
  digital: "数码配件 / 工具 / 小型消费品",
};

const CATEGORY_PACKAGE_LOGIC: Record<string, string> = {
  food: "以纸袋、纸盒、包装袋、杯子、食品容器、贴纸、封签及真实产品本体为主",
  beverage: "以杯子、瓶子、罐装包装、提袋、杯套、封口贴、礼盒等为主",
  cosmetics: "以瓶、罐、管、盒、礼盒、手提袋、小样包装等为主",
  home: "以香薰瓶、蜡烛杯、包装盒、礼盒、提袋、吊卡、标签卡等为主",
  fashion: "以包装盒、抽屉盒、防尘袋、手提袋、贴纸、吊牌、配件包装等为主",
  digital: "以硬盒、外包装盒、收纳袋、说明卡、贴纸、封套、标签等为主",
};

const COLOR_DIRECTIONS = [
  "auto",
  "奶油白与焦糖棕",
  "雾灰蓝与暖白",
  "橄榄绿与亚麻米",
  "酒红与奶霜白",
  "可可棕与象牙白",
  "炭灰与麦秆金",
  "雾粉灰与米白",
  "海军蓝与暖灰",
];

export const packagingScene: Scene = {
  id: "packaging",
  label: "品牌包装系统 #8",
  description: "品牌包装家族陈列效果图：同一品牌在多个包装载体上的统一落地，商业摄影提案感。",
  aspectNote: "4:5 竖版海报",
  defaultSize: "1024x1536",
  sizeOptions: COMMON_SIZES,
  fields: [
    { key: "brandName", label: "品牌名", type: "text", required: true, placeholder: "中文 1-6 字", hint: "拼装到【品牌名】插槽" },
    {
      key: "category",
      label: "类目",
      type: "select",
      required: true,
      options: Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label })),
      hint: "决定包装组合分支",
    },
    {
      key: "colorDirection",
      label: "配色方向",
      type: "select",
      options: COLOR_DIRECTIONS.map((v) => ({ value: v, label: v === "auto" ? "由 AI 自动选择" : v })),
      hint: "8 种参考方向之一，或交给模型",
    },
    { key: "extra", label: "额外补充", type: "textarea", placeholder: "任何自由文本（可选）", hint: "拼在 prompt 末尾" },
  ],
  build(args) {
    const category = args.category;
    const categoryLabel = CATEGORY_LABELS[category];
    if (!categoryLabel) throw new Error(`类目无效: ${category}`);
    const packageLogic = CATEGORY_PACKAGE_LOGIC[category];
    const brandName = (args.brandName || "").trim();
    if (!brandName) throw new Error("品牌名不能为空");
    const colorDirection = args.colorDirection;
    const extra = (args.extra || "").trim();

    const colorHint =
      colorDirection && colorDirection !== "auto"
        ? `本次配色方向建议：${colorDirection}（仅作参考，模型可在此基础上微调）`
        : "本次配色由模型自动选择高级、克制、有品牌感的方向（受控发散，不要荧光色，不要廉价高饱和）";

    const prompt = `请为品牌【${brandName}】、类目为【${categoryLabel}】创作一张高审美、高完成度的「品牌包装系统展示图」。这不是普通电商白底图，也不是单一产品图，而是一张具有品牌提案感、视觉识别系统感和商业摄影质感的包装家族陈列效果图。画面需要体现"同一品牌在多个包装载体上的统一落地"，呈现一个成熟消费品牌的完整包装系统。

【画幅要求】整体必须为固定 4:5 的竖版海报构图，画面方向明确为纵向，禁止生成横版构图、宽幅桌面陈列或过于分散的横向展示。整体构图需符合海报阅读逻辑：上方保留呼吸感，中部为品牌包装系统的主要视觉焦点，下方安排辅助包装、标签和产品本体，整体重心集中，适合直接作为品牌展示海报发布。

【核心要求】根据【${categoryLabel}】自动匹配最合理、最自然的包装组合与产品形态，并围绕【${brandName}】建立统一的品牌视觉系统。画面中应选择少量但有代表性的包装形式，组成一组完整而精炼的品牌包装系统，不追求堆砌数量，而强调主次层级、品牌统一性与陈列美感。

【类目适配】当前类目【${categoryLabel}】，${packageLogic}。整体必须体现"类目合理、品牌统一、包装成体系"的效果。

【数量与密度控制】请控制画面中的物件数量，不要过多堆砌，也不要把所有可能包装形式全部展示出来。整体应呈现"少而精、完整但不拥挤"的品牌包装系统效果。建议：大件包装 1-2 个，中型包装 2-3 个，小型包装或辅助物件 2-4 个，真实产品本体 1-3 个，总可见元素建议控制在 6-10 个之间。包装种类应体现层次变化与系统感，但不宜重复过多同类物件。

【品牌视觉系统】所有包装必须属于同一个品牌系统，统一使用【${brandName}】作为核心品牌识别元素。整体应具备一致的 logo / 标志呈现、字体风格、图形语言、插画语言或纹样系统、排版逻辑、配色体系、材质与印刷质感。

【配色机制】${colorHint}。整体保持高级、统一、克制、有品牌感。

【画面构图】画面采用品牌包装家族陈列逻辑，而不是杂乱堆放。整体为商业摄影棚场景，使用 3/4 轻俯视角或略带透视的正面陈列角度。构图参考：后景摆放 1-2 个较大的包装作为视觉支撑；中景安排品牌核心包装或主力单品包装，作为主要视觉焦点；前景摆放较小包装、辅助包装、标签、贴纸及真实产品本体；至少有一个真实产品与包装产生自然互动。整体形成平衡而有设计感的三角式或错落式构图。画面干净、有留白、不拥挤。

【视觉风格】整体呈现高端商业摄影质感与品牌提案感，背景为干净的摄影棚环境，可为白色、暖白色、浅灰色，或根据品牌调性自动匹配的极简背景。画面应强调真实的包装材质表现、清晰的纸张折痕、盒型结构、瓶罐轮廓、标签细节、印刷质感、压纹 / 烫金 / 哑光 / 棉纸纹理 / 牛皮纸纹理等材质细节。

【光影】采用真实商业摄影级光影，可为柔和棚拍光，也可带有轻微方向性的自然侧光。需要有清晰但克制的阴影，以增强立体感、空间感与高级感。整体光线通透、明亮、干净，不要阴暗，不要廉价感，不要杂乱背景。

【最终效果】最终画面应像一个成熟品牌的包装系统展示海报、包装家族提案图或品牌视觉落地效果图，而不是零散商品拼图。重点突出：固定 4:5 竖版海报感、品牌统一性、包装家族完整性、商业摄影感、设计提案感、类目适配性，以及高级审美与视觉完成度。${
      extra
        ? `

【额外补充】${extra}`
        : ""
    }`;

    return { prompt, title: `${brandName} · ${categoryLabel}` };
  },
};
