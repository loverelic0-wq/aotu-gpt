// 场景（= 一个 prompt 模板函数）的统一抽象。
// 6 个旧设计应用 + 随机风格各实现成一个 Scene，被 registry 收集。
// 前端拿到 fields 后动态渲染表单，无需为每个场景手写 UI。

export type FieldType = "text" | "textarea" | "select";

export interface FieldOption {
  value: string;
  label: string;
}

export interface FieldSpec {
  /** 提交时的参数 key，对应 buildPrompt 收到的 args[key] */
  key: string;
  /** 表单标签 */
  label: string;
  type: FieldType;
  /** 是否必填（前端 + 后端都会校验） */
  required?: boolean;
  /** select 的选项 */
  options?: FieldOption[];
  /** 输入框占位提示 */
  placeholder?: string;
  /** 字段下方的灰色说明 */
  hint?: string;
}

export interface SizeOption {
  /** 下拉值；也是入库 / 徽标显示用的标识。可以是真实尺寸（"1024x1536"）或比例预设（"9:16"） */
  value: string;
  label: string;
  /**
   * 实际发给图像 API 的尺寸。省略时 = value 本身。
   * 模型只认 1024x1024 / 1024x1536 / 1536x1024 三种，所以"比例预设"在这里映射到最接近的真实尺寸。
   */
  apiSize?: string;
  /** 选中该项时追加到 prompt 末尾的构图提示（比例预设用，靠提示词把构图往该画幅靠） */
  ratioClause?: string;
}

export interface Scene {
  /** 唯一 id，进库、API、文件名都用它 */
  id: string;
  /** 显示名 */
  label: string;
  /** 一句话说明 */
  description: string;
  /** 画幅提示（给用户看的，例：4:5 竖版海报） */
  aspectNote: string;
  /** 该场景默认的出图尺寸 */
  defaultSize: string;
  /** 该场景推荐的尺寸候选（前端下拉） */
  sizeOptions: SizeOption[];
  /** 表单字段 */
  fields: FieldSpec[];
  /**
   * 把表单 args 拼成最终 prompt。
   * 返回 { prompt, title, resolvedArgs? }：
   *  - title：历史列表 / 文件名的人类可读标识
   *  - resolvedArgs：把随机解析出的值（如随机风格抽到的 style id）回写进入库 args，
   *    这样历史里"再次出图"能复现同一组合。
   * 可抛错（如必填项缺失）—— 会被当作该任务失败处理。
   */
  build: (args: Record<string, string>) => {
    prompt: string;
    title: string;
    resolvedArgs?: Record<string, string>;
  };
}

/** 出图任务对外暴露的元信息（不含 build 函数） */
export interface SceneMeta {
  id: string;
  label: string;
  description: string;
  aspectNote: string;
  defaultSize: string;
  sizeOptions: SizeOption[];
  fields: FieldSpec[];
}

export function toMeta(s: Scene): SceneMeta {
  const { build, ...meta } = s;
  return meta;
}

// 比例预设：模型只认三种真实尺寸，这里把额外比例映射到「最接近的真实尺寸 + 一段构图提示」。
// 出图实际像素仍是 1024x1536（竖）或 1536x1024（横），靠 prompt 把构图往目标画幅靠，故标「近似」。
function ratioHint(ratio: string): string {
  return `\n\n【画幅比例】请按 ${ratio} 的画幅比例组织整体构图：主体位置、视觉重心与留白都服务于该比例，让画面在该比例下结构完整、平衡饱满，不要把主要内容挤在中间留大片空白。`;
}

/** 竖向比例预设（映射到 1024x1536） */
export const RATIO_SIZES_PORTRAIT: SizeOption[] = [
  { value: "3:4", label: "3:4 竖版（近似）", apiSize: "1024x1536", ratioClause: ratioHint("3:4（竖向）") },
  { value: "9:16", label: "9:16 竖屏（近似）", apiSize: "1024x1536", ratioClause: ratioHint("9:16（竖屏）") },
];

/** 横向比例预设（映射到 1536x1024） */
export const RATIO_SIZES_LANDSCAPE: SizeOption[] = [
  { value: "4:3", label: "4:3 横版（近似）", apiSize: "1536x1024", ratioClause: ratioHint("4:3（横向）") },
  { value: "16:9", label: "16:9 宽屏（近似）", apiSize: "1536x1024", ratioClause: ratioHint("16:9（宽屏）") },
];

/** 全部比例预设 */
export const RATIO_SIZES: SizeOption[] = [...RATIO_SIZES_PORTRAIT, ...RATIO_SIZES_LANDSCAPE];

/** 通用尺寸候选（三种真实尺寸 + 比例预设） */
export const COMMON_SIZES: SizeOption[] = [
  { value: "1024x1536", label: "1024×1536（2:3 竖版）" },
  { value: "1024x1024", label: "1024×1024（1:1 方图）" },
  { value: "1536x1024", label: "1536×1024（3:2 横版）" },
  ...RATIO_SIZES,
  { value: "auto", label: "auto（由模型决定）" },
];
