// 场景 #9：品牌展位双视角提案图
// 源：booth-dualview-app/prompts/booth-dualview-system.ts（MrLarus #9 / 2026-05-24）
// 多插槽 + 上下双视角竖长图骨架（同一展位的正面视角 + 斜角视角）
import { COMMON_SIZES, type Scene } from "./types.js";

export const boothDualviewScene: Scene = {
  id: "booth-dualview",
  label: "展位双视角 #9",
  description: "同一展位上下双视角竖长图：上图正面看门面识别，下图斜角看空间结构与陈列。",
  aspectNote: "3:4 竖版长图",
  defaultSize: "1024x1536",
  sizeOptions: COMMON_SIZES,
  fields: [
    { key: "brandName", label: "品牌名", type: "text", required: true },
    { key: "industry", label: "主题行业", type: "text", required: true, placeholder: "例：母婴 / 美妆 / 智能家居" },
    { key: "productSeries", label: "产品系列", type: "text", required: true, placeholder: "在展示区陈列的产品系列" },
    { key: "brandPosition", label: "品牌定位", type: "text", placeholder: "留空则模型自动推断" },
    { key: "brandKeywords", label: "品牌关键词", type: "text", placeholder: "3-6 个，逗号 / 顿号分隔" },
    { key: "mainColor", label: "主色调", type: "text", placeholder: "留空则自动" },
    { key: "assistColor", label: "辅助色", type: "text", placeholder: "留空则自动（中性底色）" },
    { key: "accentColor", label: "点缀色", type: "text", placeholder: "留空则自动" },
    { key: "spaceStyle", label: "空间风格方向", type: "text", placeholder: "科技极简 / 轻奢零售 / 东方现代…" },
    { key: "materials", label: "主要材质", type: "text", placeholder: "烤漆板 / 亚克力 / 玻璃 / 金属…" },
    { key: "slogan", label: "Slogan", type: "text", placeholder: "1 句品牌短语（可选）" },
  ],
  build(args) {
    const brandName = (args.brandName || "").trim();
    const industry = (args.industry || "").trim();
    const productSeries = (args.productSeries || "").trim();
    if (!brandName) throw new Error("品牌名不能为空");
    if (!industry) throw new Error("主题行业不能为空");
    if (!productSeries) throw new Error("产品系列不能为空");

    const t = (k: string) => (args[k] || "").trim();
    const brandPosition = t("brandPosition") || "由模型自动根据行业和品牌名推断";
    const brandKeywords = t("brandKeywords") || "由模型自动根据行业和产品系列推断（3-6 个关键词）";
    const mainColor = t("mainColor") || "由模型自动根据行业和品牌定位匹配";
    const assistColor = t("assistColor") || "由模型自动匹配（通常为白色 / 浅灰 / 米白等中性底色）";
    const accentColor = t("accentColor") || "由模型自动匹配（少量点缀强调色）";
    const spaceStyle = t("spaceStyle") || "由模型自动根据行业和品牌定位判断（科技极简 / 轻奢零售 / 东方现代 / 亲子友好 / 自然疗愈 / 潮流快闪 等之一）";
    const materials = t("materials") || "由模型自动根据空间风格方向匹配（烤漆板 / 亚克力 / 玻璃 / 金属 / 木质 / 灯箱 / 软膜 / 磨砂材质 等）";
    const slogan = t("slogan");

    const prompt = `请生成一张高完成度的「品牌展位空间提案图 / Brand Booth Concept Render」。

【项目设定】
主题行业：${industry}
品牌名：${brandName}
产品系列：${productSeries}
品牌定位：${brandPosition}
品牌关键词：${brandKeywords}
主色调：${mainColor}
辅助色：${assistColor}
点缀色：${accentColor}
空间风格方向：${spaceStyle}
主要材质：${materials}
画幅比例：3:4 竖版长图

【核心输出形式】
这是一张竖版长图，同一张图中展示"同一个展位方案"的两个视角，上下排布：
- 上半部分：偏正面的主视角，重点展示品牌门头、主入口、前台、主视觉背景墙
- 下半部分：偏斜角的透视视角，重点展示侧面结构、内部陈列、动线和空间纵深
注意：上下两部分必须是同一个展位，只是观察视角不同，不能生成成两个不同方案。

【图片类型定义】
这不是普通海报，也不是单一室内图，而是一张专业的品牌展位空间提案图 / 展会展位效果图。整体需要具有商业提案感、3D渲染感、品牌识别度和真实展陈空间质感，像专业展会设计公司输出的方案图。

【展位结构要求】
展位采用半开放式结构，空间完整、合理、可落地，具有明确的展陈逻辑。画面中应包含以下核心模块：
1. 顶部品牌门头：清晰展示${brandName}，并体现品牌识别
2. 主视觉背景墙：用于展示品牌主视觉、slogan或核心产品画面
3. 产品展示区：通过展示柜、层架、陈列墙、岛台或样品区展示${productSeries}
4. 接待台 / 咨询台：位于前部或入口附近，具备品牌识别
5. 局部体验区 / 洽谈区：可包含体验桌、试用台、互动屏、桌椅、演示区等
6. 灯光系统：含顶部照明、发光灯箱、灯带、局部背光等
7. 地面与背景：地面干净，可有轻微反射；背景可为简洁展馆环境或中性空间背景，但不要喧宾夺主

【视觉风格要求】
整体风格统一，偏现代、干净、专业、高级，有明显品牌感和商业可信度。根据${spaceStyle}来调整设计语言，但总体要保持展位提案图的完成度。可使用几何结构、圆角模块、弧形门头、发光边框、悬浮结构、展示层架等设计元素，使其具有真实商业空间的搭建逻辑。

【色彩逻辑】
以${mainColor}为品牌识别主色，贯穿门头、局部墙面、前台、展示结构、灯箱边框等核心位置；
以${assistColor}作为空间基底色，通常为白色、浅灰、米白、浅木色等，使画面干净、高级；
以${accentColor}用于局部强调，如产品标签、灯光细节、装饰边缘、小面积结构点缀等；
整体配色要统一，不杂乱，不花哨。

【材质与质感】
根据${materials}塑造展位质感，整体应呈现高质量 3D 渲染效果。材质表达清晰，边缘干净，空间透视准确，灯光柔和真实，局部有商业空间的光影层次，画面清晰细腻。

【构图与阅读逻辑】
- 展位主体必须完整入镜
- 上半图重点看"品牌门面识别"
- 下半图重点看"空间结构与内部陈列"
- 视觉阅读路径应清晰：品牌门头 → 整体展位结构 → 主视觉背景墙 → 产品展示区 → 接待台 → 局部细节
- 画面不要太空，也不要太挤，保持信息密度适中

【品牌与文字要求】
画面中只保留少量必要文字，尽量简洁、准确、清晰：
- 品牌名：${brandName}
- 产品系列名：${productSeries}
- 可搭配1句简短品牌短语或slogan${slogan ? `：${slogan}` : "（由模型自动根据品牌定位生成或省略）"}
不要生成大量无意义文字，不要出现明显乱码，不要堆砌说明文案。

【人物与辅助元素】
可加入少量人物作为比例参考，提升真实展会空间感，但人物必须弱化，不能喧宾夺主。可根据行业加入少量辅助元素，如包装样品、演示设备、植物、礼盒、互动屏、阅读物料、产品模型等，但都要服务于品牌和展位空间。

【避免事项】
不要做成普通海报拼贴
不要做成平面设计稿
不要做成商场专柜或杂乱摊位
不要让上下两张图变成两个不同展位
不要过度堆文字
不要过度拥挤
不要背景太复杂
不要直接复制任何真实品牌或参考图中的现有品牌内容

【最终效果】
最终输出应是一张完整、专业、统一、可落地的品牌展位空间提案图：同一张竖版长图中，上下展示同一个展位的两个不同视角，上图偏正面，下图偏斜角，整体具有强品牌识别、空间设计感和商业提案感。`;

    return { prompt, title: `${brandName} · ${productSeries}` };
  },
};
