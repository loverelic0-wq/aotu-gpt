import "dotenv/config";
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { getScene, listSceneMeta } from "./src/scenes/registry.js";
import { enqueue, listTasks, queueStats, validateSpec, type EnqueueSpec } from "./src/queue.js";
import { getGeneration, queryHistory, sceneCounts } from "./src/db.js";
import { ImageGenError, listModels, referenceClause } from "./src/image-client.js";
import { getPublicSettings, saveSettings } from "./src/settings.js";

const PORT = Number(process.env.PORT ?? 4800);
const app = new Hono();

// 元信息：场景列表 + 当前设置 + 队列状态 + 各场景历史计数
app.get("/api/meta", (c) => {
  const s = getPublicSettings();
  return c.json({
    scenes: listSceneMeta(),
    model: s.model,
    baseUrl: s.baseUrl,
    hasKey: s.hasKey,
    queue: queueStats(),
    counts: sceneCounts(),
  });
});

// 读取设置（不回传完整 key）
app.get("/api/settings", (c) => c.json(getPublicSettings()));

// 保存设置（key / base URL / model）。key 留空=不改；传空串=清除回退 .env
app.post("/api/settings", async (c) => {
  let body: { apiKey?: string; baseUrl?: string; model?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "请求体不是合法 JSON" }, 400);
  }
  saveSettings(body ?? {});
  return c.json(getPublicSettings());
});

// 获取上游模型列表（填了 key/url 后调，免去手猜 model id）
app.post("/api/models", async (c) => {
  let body: { apiKey?: string; baseUrl?: string } = {};
  try {
    body = await c.req.json();
  } catch {
    /* 允许空 body，用已存设置 */
  }
  try {
    const r = await listModels(body);
    return c.json(r);
  } catch (e) {
    if (e instanceof ImageGenError) return c.json({ error: e.message, hint: e.hint, status: e.status }, 400);
    return c.json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});

// 入队出图任务
app.post("/api/tasks", async (c) => {
  let body: EnqueueSpec;
  try {
    body = (await c.req.json()) as EnqueueSpec;
  } catch {
    return c.json({ error: "请求体不是合法 JSON" }, 400);
  }
  if (!body?.sceneId) return c.json({ error: "缺少 sceneId" }, 400);
  body.args = body.args ?? {};

  const err = validateSpec(body);
  if (err) return c.json({ error: err }, 400);

  const created = enqueue(body);
  return c.json({ tasks: created, queue: queueStats() });
});

// 预览 prompt（不出图）。随机风格场景每次预览会重新抽样，仅供参考。
app.post("/api/preview", async (c) => {
  let body: { sceneId?: string; args?: Record<string, string>; refCount?: number };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "请求体不是合法 JSON" }, 400);
  }
  const scene = body?.sceneId ? getScene(body.sceneId) : undefined;
  if (!scene) return c.json({ error: "未知场景" }, 400);
  try {
    const built = scene.build(body.args ?? {});
    const n = Number(body.refCount) || 0;
    const prompt = n ? built.prompt + referenceClause(n) : built.prompt;
    return c.json({ prompt, title: built.title });
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : String(e) }, 400);
  }
});

// 轮询：当前任务 + 队列状态
app.get("/api/tasks", (c) => c.json({ tasks: listTasks(), queue: queueStats() }));

// 历史检索（分页 + 场景/状态/关键词筛选）
app.get("/api/history", (c) => {
  const { scene, q, status, page, pageSize } = c.req.query();
  const result = queryHistory({
    scene,
    q,
    status,
    page: page ? Number(page) : 1,
    pageSize: pageSize ? Number(pageSize) : 24,
  });
  return c.json(result);
});

// 单条记录详情
app.get("/api/generation/:id", (c) => {
  const row = getGeneration(c.req.param("id"));
  if (!row) return c.json({ error: "未找到" }, 404);
  return c.json(row);
});

// 出图结果静态文件：/output/xxx.png → data/output/xxx.png（图片不可变，可缓存）
app.use("/output/*", serveStatic({ root: "./data" }));
// 前端：禁用缓存，避免改了 app.js/index.html 后浏览器还用旧版（"点不开设置"的常见原因）
app.use(
  "/*",
  serveStatic({
    root: "./public",
    onFound: (_path, c) => {
      c.header("Cache-Control", "no-store, must-revalidate");
    },
  })
);

{
  const s = getPublicSettings();
  console.log(`[i] 模型: ${s.model}`);
  console.log(`[i] Base URL: ${s.baseUrl}`);
  console.log(`[i] API Key: ${s.hasKey ? "已配置" : "未配置（在前端「设置」面板填，或填 .env）"}`);
  console.log(`[i] 队列并发: ${queueStats().concurrency}`);
}

serve({ fetch: app.fetch, port: PORT, hostname: "0.0.0.0" }, (info) => {
  console.log(`[ok] 凹凸 GPT 工作台 → http://localhost:${info.port}`);
});
