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
  value: string;
  label: string;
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

/** 通用尺寸候选（gpt-image-1 支持） */
export const COMMON_SIZES: SizeOption[] = [
  { value: "1024x1536", label: "1024×1536（2:3 竖版）" },
  { value: "1024x1024", label: "1024×1024（1:1 方图）" },
  { value: "1536x1024", label: "1536×1024（3:2 横版）" },
  { value: "auto", label: "auto（由模型决定）" },
];
