// 内存任务队列：并发出图，单任务失败不影响其他任务。
// 每个任务在「运行时」才调 scene.build()，这样随机风格场景每个任务都抽到不同组合。
// 任务终态（done/failed）写入 SQLite 历史；内存里保留最近若干条供前端轮询。
import { getScene } from "./scenes/registry.js";
import { generateImage, ImageGenError, referenceClause } from "./image-client.js";
import { insertGeneration } from "./db.js";

export type TaskStatus = "pending" | "running" | "done" | "failed";

export interface Task {
  id: string;
  sceneId: string;
  sceneLabel: string;
  args: Record<string, string>;
  size?: string;
  quality?: string;
  status: TaskStatus;
  title: string;
  prompt: string | null;
  file: string | null;
  error: string | null;
  hint: string | null;
  latencyMs: number | null;
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  /** 参考图 data URL（仅内存，不入库；用于 /images/edits） */
  refImages?: string[];
}

const CONCURRENCY = Math.max(1, Number(process.env.QUEUE_CONCURRENCY ?? 2));
const KEEP_RECENT = 60; // 内存保留的最近任务数

const tasks = new Map<string, Task>();
const pending: string[] = [];
let running = 0;
let seq = 0;

function newId(): string {
  seq += 1;
  return `t${Date.now().toString(36)}-${seq}`;
}

export interface EnqueueSpec {
  sceneId: string;
  args: Record<string, string>;
  size?: string;
  quality?: string;
  /** 批量数量：同一组 args 排 n 个任务（随机风格场景会各自抽到不同组合） */
  count?: number;
  /** 参考图 data URL 数组（可选）。非空时本次出图以这些真实素材为基底 */
  refImages?: string[];
}

/** 入队前轻量校验必填项；返回错误字符串或 null */
export function validateSpec(spec: EnqueueSpec): string | null {
  const scene = getScene(spec.sceneId);
  if (!scene) return `未知场景: ${spec.sceneId}`;
  for (const f of scene.fields) {
    if (f.required && !(spec.args[f.key] && spec.args[f.key].trim())) {
      return `「${f.label}」为必填项`;
    }
  }
  return null;
}

export function enqueue(spec: EnqueueSpec): PublicTask[] {
  const scene = getScene(spec.sceneId)!;
  const n = Math.min(8, Math.max(1, spec.count ?? 1));
  const created: Task[] = [];
  for (let i = 0; i < n; i++) {
    const id = newId();
    const task: Task = {
      id,
      sceneId: scene.id,
      sceneLabel: scene.label,
      args: spec.args,
      size: spec.size,
      quality: spec.quality,
      status: "pending",
      title: "(待生成)",
      prompt: null,
      file: null,
      error: null,
      hint: null,
      latencyMs: null,
      createdAt: Date.now(),
      startedAt: null,
      finishedAt: null,
      refImages: spec.refImages && spec.refImages.length ? spec.refImages : undefined,
    };
    tasks.set(id, task);
    pending.push(id);
    created.push(task);
  }
  prune();
  schedule();
  return created.map(strip);
}

function schedule(): void {
  while (running < CONCURRENCY && pending.length > 0) {
    const id = pending.shift()!;
    const task = tasks.get(id);
    if (!task || task.status !== "pending") continue;
    running += 1;
    void runTask(task).finally(() => {
      running -= 1;
      schedule();
    });
  }
}

async function runTask(task: Task): Promise<void> {
  task.status = "running";
  task.startedAt = Date.now();
  const scene = getScene(task.sceneId)!;

  let storedArgs = task.args;
  try {
    const built = scene.build(task.args);
    task.title = built.title;
    if (built.resolvedArgs) storedArgs = { ...task.args, ...built.resolvedArgs };

    // 解析尺寸选项：比例预设（如 9:16）映射到模型支持的真实 size，并追加一段构图提示
    const sizeValue = task.size || scene.defaultSize;
    const sizeOpt = scene.sizeOptions.find((o) => o.value === sizeValue);
    const apiSize = sizeOpt?.apiSize || sizeValue;
    const ratioClause = sizeOpt?.ratioClause ?? "";

    // 有参考图：prompt 末尾追加"以真实产品为准"约束；历史只存数量，不存图片字节
    const nRef = task.refImages?.length ?? 0;
    let finalPrompt = built.prompt + ratioClause;
    if (nRef) finalPrompt += referenceClause(nRef);
    task.prompt = finalPrompt;
    if (nRef) storedArgs = { ...storedArgs, __refs: String(nRef) };

    const result = await generateImage({
      prompt: finalPrompt,
      size: apiSize,
      quality: task.quality,
      fileHint: `${scene.id}_${built.title}`,
      refImages: task.refImages,
    });

    task.file = result.file;
    task.latencyMs = result.latencyMs;
    task.status = "done";
  } catch (err) {
    task.status = "failed";
    if (err instanceof ImageGenError) {
      task.error = err.message;
      task.hint = err.hint;
    } else {
      task.error = err instanceof Error ? err.message : String(err);
      task.hint = "见服务端日志";
    }
  } finally {
    task.finishedAt = Date.now();
    persist(task, storedArgs, scene.label);
  }
}

function persist(task: Task, storedArgs: Record<string, string>, sceneLabel: string): void {
  try {
    insertGeneration({
      id: task.id,
      scene_id: task.sceneId,
      scene_label: sceneLabel,
      title: task.title,
      args_json: JSON.stringify(storedArgs),
      prompt: task.prompt ?? "",
      size: task.size ?? null,
      quality: task.quality ?? null,
      model: null,
      status: task.status,
      file: task.file,
      error: task.error,
      hint: task.hint,
      latency_ms: task.latencyMs,
      created_at: task.createdAt,
    });
  } catch (e) {
    console.error("[db] 写历史失败:", e instanceof Error ? e.message : e);
  }
}

/** 清掉过多的已完成任务（保留 pending/running + 最近 KEEP_RECENT 条终态） */
function prune(): void {
  const finished = [...tasks.values()].filter((t) => t.status === "done" || t.status === "failed");
  if (finished.length <= KEEP_RECENT) return;
  finished
    .sort((a, b) => (a.finishedAt ?? 0) - (b.finishedAt ?? 0))
    .slice(0, finished.length - KEEP_RECENT)
    .forEach((t) => tasks.delete(t.id));
}

// 对外的任务形状：去掉沉重的参考图 data URL，只留数量
export type PublicTask = Omit<Task, "refImages"> & { refCount: number };
function strip(t: Task): PublicTask {
  const { refImages, ...rest } = t;
  return { ...rest, refCount: refImages?.length ?? 0 };
}

export function listTasks(): PublicTask[] {
  return [...tasks.values()].sort((a, b) => b.createdAt - a.createdAt).map(strip);
}

export function queueStats(): { running: number; pending: number; concurrency: number } {
  return { running, pending: pending.length, concurrency: CONCURRENCY };
}
