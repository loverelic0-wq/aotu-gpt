# CLAUDE.md — aotu-gpt（凹凸 GPT 出图工作台）

> 给后续 Claude 会话的项目级说明。优先于全局 `~/.claude/CLAUDE.md`。

## 这是什么

把本库 6 个独立的 GPT Image 设计应用（packaging / booth-3d / booth-dualview / dining-standee / light-poster / science-booklet）+ 随机稀有风格（rare-style-explorer），**收纳进一个统一 WebUI 工作台**。形态参考 ilab-gpt-conjure，栈沿用旧应用（Node + Hono + TypeScript），新增：任务队列 + SQLite 历史。

旧 6 个应用（端口 4787-4792）**保留不动**，本工作台（4800）是它们的统一入口。

## 架构：场景注册表

核心抽象在 `src/scenes/types.ts` 的 `Scene`：
- `fields: FieldSpec[]` —— 表单字段声明，前端 `public/app.js` 据此**动态渲染**，不为每个场景写 UI。
- `build(args) => { prompt, title, resolvedArgs? }` —— 把表单值拼成最终 prompt。`resolvedArgs` 用于随机场景把抽样结果回写进历史（复现用）。

7 个场景各一个文件，`registry.ts` 的 `SCENES` 数组收集。**加新场景** = 新建一个 `Scene` 文件 + 往数组加一行，其余（表单、队列、历史）自动适配。

prompt 正文从旧应用的 `prompts/*-system.ts` **逐字搬来**，只改了入参形态（扁平 args record）。改 prompt 时去对应 `src/scenes/<id>.ts`。

## 设置（key / url / model）

`src/settings.ts` 是单一真相源：`data/settings.json`（UI 保存）覆盖 `.env` 默认。`image-client.ts` **每次调用都 `getSettings()`**，不在启动时固定，所以前端改完即时生效。前端「⚙ 设置」面板 → `GET/POST /api/settings`（key 回传时打码，不回传明文）。「获取模型列表」→ `POST /api/models` → 调上游 `GET /models`，`IMAGE_HINT` 正则标记图像类模型。`data/settings.json` 含明文 key，已 gitignore。

加配置项：在 `settings.ts` 的 `StoredSettings` / `getSettings` / `getPublicSettings` 三处加字段，再在面板里加输入。

## 后端流水线

`queue.ts`（内存并发队列） → 运行时调 `scene.build()` → `image-client.ts`（调 `/images/generations` + 落盘 `data/output/`） → `db.ts`（`node:sqlite` 写历史，成功失败都写）。

- 单任务失败不影响其他；`build()` 在**运行时**调用 → 随机场景每个任务抽到不同组合。
- `QUEUE_CONCURRENCY`（.env）控并发，默认 2。

## 随机风格

`src/data/style_library.json` = rare-style-explorer 的 620 标签库（古一 VSC）。`style-sampler.ts` 按 combo_grammar 把 10 个「类别」映射到组合层（base / surface / lightDefect / format / space / character），随机抽样。方法论见 obstian wiki `rare-style-explorer-automated-style-exploration.md`。

## 跑 / 测

```bash
npm run dev      # tsx watch，http://localhost:4800
npx tsc --noEmit # 类型检查
```
没填 key 也能起，出图任务会以「OPENAI_API_KEY 未配置」失败入库 —— 这是测全链路（队列/DB/历史）而不烧 token 的办法。

## 约束

- 端口 4800 已登记在 `E:\AI\AI项目\端口注册\PORTS.md`（设计工具段 4700-4899）。改端口要同步改那里。
- 用 Node 24 内置 `node:sqlite`（实验性，有 warning，已用 `NODE_NO_WARNINGS` 或忽略）；**不要**引入 better-sqlite3 等原生依赖。
- 中国大陆直连 OpenAI 要 `HTTPS_PROXY`；走 147ai 等代理则填 `OPENAI_BASE_URL`、不要填 proxy。
