# 凹凸 GPT · 出图工作台

把分散的 6 个 GPT Image 设计应用 + 随机稀有风格，**收纳进一个带任务队列 + SQLite 历史的统一 WebUI**。参考 [ilab-gpt-conjure](https://github.com/kadevin/ilab-gpt-conjure) 的工作台形态，沿用本库 6 个旧设计应用同栈（Node + Hono + TypeScript）。

> 元方法论：每个「场景」= 一个 **GPT Image prompt 模板函数**（插槽参数化）。本应用把 7 个模板函数收进一个 `Scene` 注册表，前端按场景的 `fields` 动态渲染表单，后端共用一套「队列 → 调图 API → 落盘 → 入库」流水线。
> 见 obstian wiki：`gpt-image-2-meta-prompt-shape-parametrization.md`（模板函数化）、`rare-style-explorer-automated-style-exploration.md`（随机风格参数化 + 自动化采样）。

## 7 个场景

| 场景 | 来源 | 画幅 | 必填 |
|------|------|------|------|
| 品牌包装系统 #8 | packaging-design-app | 4:5 竖版 | 品牌名 / 类目 |
| 3D 品牌展台 #7 | booth-3d-app | 4:3 横版 | 品牌名 / 行业 |
| 展位双视角 #9 | booth-dualview-app | 3:4 竖长 | 品牌名 / 行业 / 产品系列 |
| 餐饮异形立牌 #10 | dining-standee-app | 3:4 竖版 | 品牌名 / 主标题 / 主推产品 |
| 轻盈手札海报 #11 | light-poster-app | 3:4 竖版 | 品牌名 / 产品名 / 主标题 |
| 导览式科普绘本 | science-booklet-app | 4:3 横版 | 主题 |
| 随机稀有风格 🎲 | rare-style-explorer（620 标签库） | 默认 1:1 | 主体 |

旧的 6 个独立应用（端口 4787-4792）保留不动，仍可单独运行；本工作台是它们的统一入口。

## 快速开始

```bash
npm install   # 已装可跳过
npm run dev   # 或 npm start
# 打开 http://localhost:4800，点左下「⚙ 设置」填 API Key / 地址 / 模型
```

Windows 直接双击 `启动.cmd`。

**不用改后端文件**：API Key、Base URL、模型都在前端「⚙ 设置」面板里填，保存在 `data/settings.json`（已 gitignore）。`.env` 仍可用作开发者默认值 / 兜底，但普通用户无需碰它。

### 设置面板 + 获取模型列表

不同平台对图像模型的命名不一样（`gpt-image-1` / `dall-e-3` / 代理自定义别名…）。所以：填好 **API Key** 和 **Base URL** 后，点「**获取模型列表**」——它调上游的 OpenAI 兼容 `GET /models`，把可用模型拉成下拉框，并自动把疑似图像类模型（image/dall-e/flux/sd/seedream/cogview… 等关键词）排在最前、打 🖼 标记，省得手猜 model id。也支持手填。

## 核心功能

- **场景系统 + 动态表单**：左侧选场景，右侧按该场景的参数槽自动渲染表单，无需为每个场景手写 UI。
- **任务队列（并发出图）**：多任务排队、并发执行（`QUEUE_CONCURRENCY` 控制），单任务失败不影响其他，失败任务可一键重试。
- **批量数量**：「数量」可设 1-8。随机风格场景下，每个任务**各自重新抽样**，一次点生成 = 出 N 张各不相同的风格图（rare-style-explorer「自动化灵感采样」的迷你版）。
- **SQLite 历史**：成功/失败都入库（`data/aotu.db`，Node 24 内置 `node:sqlite`，零原生依赖）。按场景 / 状态 / 关键词检索 + 分页 + 缩略图网格 + 详情弹层。
- **随机风格复现**：随机场景把抽到的 `styleIds` 回写进历史，详情页「再次出图」能复现同一组合，或在「锁定风格 id」字段手填复用。
- **Prompt 预览**：出图前可先看拼好的完整 prompt。
- **参考图上传（图生图）**：任意场景都可上传真实产品 / 物料图（拖拽 / 点击 / Ctrl+V 粘贴，最多 4 张，自动缩放）。接入后出图改走 OpenAI 兼容的 `/images/edits` 端点，以真实产品为基底，并在 prompt 末尾追加「以参考图实物为准」约束。参考图只走运行时，不入库（历史仅存数量）。
  - 注意：图生图对 `model` 更敏感，请在「设置」里确保模型是上游真实支持 edits 的 id（如 `gpt-image-2`，而非带后缀的别名）。

## 配置（.env）

| 变量 | 说明 |
|------|------|
| `OPENAI_API_KEY` | OpenAI 官方 key，或 147ai / oneapi 等兼容代理的 token |
| `OPENAI_BASE_URL` | 留空=官方；第三方代理填 `https://xxx/v1` |
| `OPENAI_IMAGE_MODEL` | 默认 `gpt-image-1`；代理填后台实际暴露的 model id |
| `PORT` | 默认 `4800`（端口注册表「设计工具」段） |
| `QUEUE_CONCURRENCY` | 队列并发数，默认 2（太高易被上游限流） |
| `HTTPS_PROXY` | 仅 OpenAI 官方直连 + 中国大陆需要 |

## 文件结构

```
aotu-gpt/
├── server.ts                 # Hono server：meta / tasks / preview / history / 静态
├── src/
│   ├── scenes/
│   │   ├── types.ts          # Scene / FieldSpec 抽象
│   │   ├── registry.ts       # 收集 7 个场景
│   │   └── *.ts              # 7 个场景（= 7 个 prompt 模板函数）
│   ├── style-sampler.ts      # 620 标签库随机采样
│   ├── settings.ts           # 运行时设置（data/settings.json 覆盖 .env）
│   ├── image-client.ts       # 调图 API + 拉模型列表 + 落盘（共用）
│   ├── db.ts                 # node:sqlite 历史库
│   ├── queue.ts              # 内存并发任务队列
│   └── data/style_library.json  # rare-style-explorer 620 风格标签
├── public/                   # 单页前端（index.html / app.js / style.css）
└── data/                     # 运行时生成：aotu.db + output/ 出图
```

## 加新场景

在 `src/scenes/` 新建一个文件，导出一个 `Scene`（`fields` + `build()`），再到 `registry.ts` 的 `SCENES` 数组里加一行即可。前端表单、队列、历史全部自动适配。

## License

代码 AGPLv3。不含项目名 / Logo / 个人素材 / API 凭据 / 生成内容。
