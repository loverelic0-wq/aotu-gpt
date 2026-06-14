// 共用的图像生成客户端：调 OpenAI 兼容 /images/generations，落盘到 data/output/。
// key / base URL / model 现在从 settings 动态读取（UI 可改），不再启动时固定。
import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { getSettings } from "./settings.js";

export const OUTPUT_DIR = join("data", "output");

function safeName(s: string): string {
  return s.replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 24);
}

export interface GenerateInput {
  prompt: string;
  size?: string;
  quality?: string;
  /** 落盘文件名前缀（场景 id + 标题），仅做可读性 */
  fileHint: string;
  /** 参考图（data URL 数组）。非空时走 /images/edits 以真实素材为基底出图 */
  refImages?: string[];
}

/** data:<mime>;base64,<...> → Blob（参考图用） */
function dataUrlToBlob(src: string): { blob: Blob; filename: string } | null {
  const m = /^data:([^;,]+);base64,(.+)$/.exec(src || "");
  if (!m) return null;
  try {
    const buf = Buffer.from(m[2], "base64");
    const mime = m[1] || "image/png";
    const ext = /jpe?g/i.test(mime) ? "jpg" : /webp/i.test(mime) ? "webp" : "png";
    return { blob: new Blob([buf], { type: mime }), filename: `ref.${ext}` };
  } catch {
    return null;
  }
}

/** 有参考图时追加到 prompt 末尾的约束（以真实产品为准） */
export function referenceClause(n: number): string {
  return `\n\n【参考图】已提供 ${n} 张真实产品 / 素材参考图。请严格以参考图中的真实产品实物为准：产品的外观、形状、比例、颜色、Logo、文字、材质都要忠实还原参考图，不要臆造、不要替换成其它产品；将其自然合理地融入上述要求的画面、版式与场景中。`;
}

export interface GenerateOutput {
  file: string; // 相对 web 路径，如 output/xxx.png
  latencyMs: number;
  model: string;
  revisedPrompt: string | null;
}

export class ImageGenError extends Error {
  hint: string;
  status?: number;
  constructor(message: string, hint: string, status?: number) {
    super(message);
    this.hint = hint;
    this.status = status;
  }
}

function diagnose(msg: string, ctx: { baseUrl: string; model: string; size?: string }): string {
  if (/content_policy|safety/i.test(msg)) return "内容被审核拒绝。检查主体 / 品牌名 / 补充里是否含敏感词";
  if (/model.*(not.*found|invalid|不存在|does not exist)/i.test(msg))
    return `模型 "${ctx.model}" 在 ${ctx.baseUrl} 不可用 / 在「设置」里点「获取模型列表」选对的 model`;
  if (/size|dimension/i.test(msg)) return `尺寸 "${ctx.size}" 不支持。换 1024x1024 / 1024x1536 / 1536x1024`;
  if (/quality/i.test(msg)) return "quality 参数不支持。试不传 quality";
  if (/没有可用\s*token|无可用渠道|无可用通道|no available (channel|token|provider)|渠道.*(禁用|不可用)|当前分组.*下.*没有可用/i.test(msg))
    return `中转站「${ctx.baseUrl.replace(/\/v1$/, "")}」给模型 "${ctx.model}" 挂的上游渠道暂时全部下线/耗尽。换个模型（设置→获取模型列表）或稍后重试`;
  if (/billing|quota|insufficient|余额|hard limit/i.test(msg))
    return `账户额度不足 / 这条 channel 上游余额耗尽。登 ${ctx.baseUrl.replace(/\/v1$/, "")} 检查`;
  if (/unauthor|invalid.*(key|token)|无效|令牌|401/i.test(msg)) return "key 无效 / 已停用 / 在「设置」里换 API Key";
  if (/ECONNREFUSED|ETIMEDOUT|fetch failed|ENOTFOUND/i.test(msg)) return `连不上 ${ctx.baseUrl} / 检查 base URL 或网络代理`;
  return "请查上游 API 文档";
}

function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const ms = String(d.getMilliseconds()).padStart(3, "0");
  const rnd = Math.floor(Math.random() * 1000).toString(36); // 并发同毫秒去重
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}${ms}-${rnd}`;
}

export async function generateImage(input: GenerateInput): Promise<GenerateOutput> {
  const { apiKey, baseUrl, model } = getSettings();
  if (!apiKey) throw new ImageGenError("API Key 未配置", "点右上角「设置」填入 API Key");

  // 解析参考图（data URL）→ Blob；有参考图就走 /images/edits 多段表单，否则 /images/generations
  const refBlobs = (input.refImages || []).map(dataUrlToBlob).filter((b): b is { blob: Blob; filename: string } => Boolean(b));

  const t0 = Date.now();
  let resp: Response;
  try {
    if (refBlobs.length) {
      const form = new FormData();
      form.append("model", model);
      form.append("prompt", input.prompt);
      if (input.size && input.size !== "auto") form.append("size", input.size);
      if (input.quality) form.append("quality", input.quality);
      form.append("n", "1");
      const field = refBlobs.length > 1 ? "image[]" : "image";
      for (const r of refBlobs) form.append(field, r.blob, r.filename);
      resp = await fetch(`${baseUrl}/images/edits`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }, // 不要手动设 Content-Type，让 fetch 带 multipart boundary
        body: form,
      });
    } else {
      const payload: Record<string, unknown> = { model, prompt: input.prompt, size: input.size ?? "1024x1024", n: 1 };
      if (input.quality) payload.quality = input.quality;
      resp = await fetch(`${baseUrl}/images/generations`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new ImageGenError(msg, diagnose(msg, { baseUrl, model, size: input.size }));
  }

  const text = await resp.text();
  let data: any;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  const latencyMs = Date.now() - t0;

  if (!resp.ok) {
    const msg = data?.error?.message || data?.message || data?.raw || `HTTP ${resp.status}`;
    throw new ImageGenError(String(msg), diagnose(String(msg), { baseUrl, model, size: input.size }), resp.status);
  }

  const item = data?.data?.[0];
  if (!item) throw new ImageGenError("上游返回 200 但无图片数据", "查上游响应格式", resp.status);

  let bytes: Buffer | null = null;
  if (item.b64_json) bytes = Buffer.from(item.b64_json, "base64");
  else if (item.url) bytes = Buffer.from(await (await fetch(item.url)).arrayBuffer());
  if (!bytes) throw new ImageGenError("响应里既无 b64_json 也无 url", "查上游响应格式");

  await mkdir(OUTPUT_DIR, { recursive: true });
  const fname = `${stamp()}_${safeName(input.fileHint)}.png`;
  await writeFile(join(OUTPUT_DIR, fname), bytes);

  return { file: `output/${fname}`, latencyMs, model, revisedPrompt: item.revised_prompt ?? null };
}

// 判断一个 model id 是否像图像模型（各平台命名不一，靠关键词启发式）
const IMAGE_HINT =
  /(image|dall[-_ ]?e|flux|stable[-_ ]?diffusion|\bsd\b|sd3|sdxl|kolors|irag|seedream|seedance|hunyuan|wanx|cogview|midjourney|\bmj\b|qwen.*image|doubao.*(image|绘|画)|glm.*(image|cogview)|kontext|ideogram|recraft|imagen|grok.*image|playground|pixart|janus|画|绘)/i;

export interface ModelInfo {
  id: string;
  image: boolean;
}

/** 拉取上游模型列表（OpenAI 兼容 GET /models）。override 用于「保存前先测」 */
export async function listModels(override?: { apiKey?: string; baseUrl?: string }): Promise<{ models: ModelInfo[]; baseUrl: string }> {
  const s = getSettings();
  const apiKey = override?.apiKey?.trim() ? override.apiKey.trim() : s.apiKey;
  const baseUrl = (override?.baseUrl?.trim() ? override.baseUrl.trim() : s.baseUrl).replace(/\/+$/, "");
  if (!apiKey) throw new ImageGenError("未填写 API Key", "先在 key 框里填 key 再获取");

  let resp: Response;
  try {
    resp = await fetch(`${baseUrl}/models`, { headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" } });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new ImageGenError(msg, diagnose(msg, { baseUrl, model: "" }));
  }

  const text = await resp.text();
  let data: any;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!resp.ok) {
    const msg = data?.error?.message || data?.message || data?.raw || `HTTP ${resp.status}`;
    throw new ImageGenError(String(msg), diagnose(String(msg), { baseUrl, model: "" }), resp.status);
  }

  // OpenAI 兼容：{ data: [{ id }] }；少数代理直接返回数组
  const rows: any[] = Array.isArray(data) ? data : data?.data ?? [];
  const ids = [...new Set(rows.map((r) => (typeof r === "string" ? r : r?.id)).filter(Boolean) as string[])];
  if (ids.length === 0) throw new ImageGenError("模型列表为空", "该 base URL 的 /models 没返回模型；可手填 model id");

  const models: ModelInfo[] = ids
    .map((id) => ({ id, image: IMAGE_HINT.test(id) }))
    .sort((a, b) => (a.image === b.image ? a.id.localeCompare(b.id) : a.image ? -1 : 1));

  return { models, baseUrl };
}
