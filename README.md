# 预演室 · PreP Agent

面向 AI 短剧制作的预演工作台：把一部短剧的季、集、场、镜、关键帧和资产生命周期放进同一块画布，先判断整季和单集能不能拍，再由人确认后生成分镜提示词、送进 ComfyUI，并把出图结果挂回原镜头。

- **在线展示**：[https://mengtingzhao1023.github.io/prep-agent/](https://mengtingzhao1023.github.io/prep-agent/)（打开即用，不需要 API Key）
- **ECS 同域演示（前端 + Node 后端，服务端 Key）**：[http://47.107.100.152:8787/](http://47.107.100.152:8787/)（当前为 IP HTTP 联调地址，绑定域名后切 HTTPS）
- **离线展示**：打开 `index.html` 或 `预演室_单文件版.html`，不配置任何 API Key 也能查看全季评估、分镜、人物设定、60 个微表情库、320 条镜头库与导出。
- **在线能力（BYOK）**：想用 DeepSeek 理解档或 ComfyUI 出图时，使用**自己的 API Key / 自己的 ComfyUI 地址**，配置只保存在本地，不进入仓库。
- **线上完整 AI 演示（服务端代理）**：部署 `services/bridge/server.mjs` 后，前端通过 `?bridge=https://你的后端域名` 连接；Key 只放服务端环境变量 `AI_API_KEY`，不会进入前端源码或浏览器请求。部署步骤见 [`deploy/README.md`](deploy/README.md)。
- **作品集定位**：这是一个从 0 到 1 的 AI Agent / 产品工作台 case study，不是成熟的商业 SaaS。

![全季评估](docs/screenshots/season-audit.png)

## 页面预览

| 全季评估 | 微表情库（60 个，含静类 10 个） |
|---|---|
| ![全季评估](docs/screenshots/season-audit.png) | ![微表情库](docs/screenshots/expression-library.png) |

![镜头详情](docs/screenshots/shot-detail.png)

## 它现在能做什么

1. **导入全季**：`## 第N集｜标题`、`### 第N集｜S01-01`，兼容中文数字与空格格式，导入后停在剧本页。
2. **全季页**：按集展示标题、场数、角色数、场景 ID，支持进入单集。
3. **两套评估**：单集看结构 / 可拍性 / 连续性 / 资产明确度 / 节奏；全季看集间结构、角色连续性、集间节奏、制作负载、资产明确度。
4. **人工闸门**：评估完不自动生成，由人选择「先改」还是「确认生成」。
5. **执行稿**：逐场逐镜可读版，可复制、下载。
6. **场景勘察**：空间原型 + 剧本证据，拆必需元素、动线、光位、机位、连续性与缺失项。
7. **分镜**：场 → 镜 → 首尾帧；景别、机位、构图、运镜、光、色、转场、表演。
8. **人物四层**：系列 / 本集 / 造型 / 镜头；锚点、关系、欲望、恐惧、弧光。
9. **资产库**：人物、场景、道具、关键帧、同框参考；关键帧按首帧 / 尾帧分开。
10. **微表情与镜头库**：60 个微表情（静 / 喜 / 怒 / 乐 / 哀 / 惊，各 10 个）+ 320 条电影感镜头公式。
11. **真实出图（可选）**：通过本地桥接连接自有 ComfyUI，支持文生图与参考编辑，结果墙回挂镜头。
12. **导出**：预演包 `.md`、项目备份 `.json`、分镜表 `.csv`、执行稿 `.md`、ComfyUI 队列 `.json`。

## 两种使用方式

### A. 离线展示版（默认，不需要 API Key）

直接打开：

- 开发版入口：`index.html`
- 单文件发布版：`预演室_单文件版.html`（所有代码和样式已内联，可直接发给别人）

也可以运行 `npm start` 启动本地桥接并打开单文件版；**不填 Key 也能正常打开使用本地规则能力**。

### B. 自带 API Key（BYOK）

只有使用 AI 理解档或 ComfyUI 出图时才需要：

```bash
cd services/bridge
cp config.example.json config.json
```

编辑 `config.json`：

- `llm.apiKey`：填你自己的 DeepSeek API Key
- `llm.baseUrl` / `llm.model`：按你的服务商配置
- `comfyUrl`、`workflow`、`mapping`：按你的 ComfyUI 环境填写
- 其他字段保持示例默认即可

`services/bridge/config.json` 已被 `.gitignore` 忽略。不要在 Issue、PR 或截图里贴出自己的 Key。

### C. ECS 线上完整 AI 展示（同域前端 + 服务端 Key）

GitHub 仓库保存前后端源码，GitHub Pages 做作品集/文档展示；线上可交互网站部署到 ECS：

1. 按 [`deploy/README.md`](deploy/README.md) 在 ECS 上克隆仓库，执行 `PREP_BRIDGE_URL=same-origin node build.mjs` 构建同域前端。
2. Nginx 托管 `site/`，并把 `/llm/` 与 `/health` 反代到本机 `127.0.0.1:8787` 的 Node 桥接。
3. 把 `AI_API_KEY` 写入 ECS 的 `/etc/prep-agent.env`；设置 `PUBLIC_DEMO=1`，只开放 AI 接口并启用限流。
4. 可选：如果还要让 GitHub Pages 直接调用后端，设置仓库变量 `PREP_BRIDGE_URL=https://你的后端域名`，或打开 `?bridge=https://你的后端域名`。

## 快速开始

要求：Node.js 20 或更高版本。

```bash
# 重新构建单文件版
npm run build

# 启动本地桥接并打开展示页
npm start

# 只检查桥接状态
npm run check

# 运行纯本地核心回归测试（不调用模型、不需要联网）
npm test
```

说明：`npm test` 只运行不依赖本机 Edge、Playwright 和私有夹具的核心测试；浏览器端到端测试和真实模型测试需要各自的本机环境，暂不纳入公开仓库的默认测试入口。

## 演示数据

`demo/7min-S1/` 是当前本地项目《世界暂停的七分钟》第一季的展示副本，包含：

- 全季剧本 `script.md`
- 项目状态 `project.json`
- 剧本理解结果 `agent/`
- 角色 / 场景设定 `bible/`
- 已生成的参考图 `assets/characters/`、`assets/locations/`

如果想在本地桥接里把它当作可载入项目：把 `demo/7min-S1` 复制到 `services/bridge/projects/7min-S1`。`services/bridge/projects/` 本身是运行目录，不提交到 Git。

## 项目结构

```text
index.html               页面骨架
styles.css               样式
core.js                  解析 / 评估 / 生成 / 导出
ui.js                    页面渲染与交互
director.js              场次与镜头调度
compile.js / lint.js     编译与检查
presets.js               预设数据
rules/                   本地规则引擎（物理化、制作核对、镜头上下文等）
vendor/                  第三方浏览器端库
build.mjs                单文件构建
预演室_单文件版.html     可直接打开的发布版
docs/                    技术文档中心与截图
demo/7min-S1/            展示用项目副本
services/bridge/         本地 Node 桥接（LLM / ComfyUI，BYOK）
tools/start-studio.mjs   本地启动入口
tools/run-smoke-tests.mjs 核心回归测试入口
```

## 本地规则引擎与边界

- **本地规则引擎**负责解析、时码、结构检查、分镜框架、资产明确度和提示词模板；它擅长结构与一致性，不判断故事好坏。
- **AI 理解档（可选）**通过 `services/bridge` 连接外部 LLM，默认不配置 Key 时不工作，也不影响离线功能。
- **ComfyUI 出图（可选）**通过本地桥接排队、轮询、下载并回传结果，需要你自己有可用的 ComfyUI。
- 人物外貌需要剧本或设定里有依据；缺失时标「待补」，不凭空编造。
- 分镜是**可执行初稿**，不是最终分镜。
- 角色一致性仍会漂移；2 参考能保持大致造型，不承诺 100%。

## 文档与作品集

- [PRD](PRD_PreP_Agent.md)
- [作品集展示指南](作品集展示指南.md)
- [主计划与前版承诺去向](预演室_主计划.md)
- [技术文档中心](docs/index.html)
- [微表情与知识库标签体系](docs/04_知识库与标签体系.md)

## License

暂未声明开源许可证。当前公开作为作品集展示，默认保留所有权利；如果你希望别人复用代码，请补充 LICENSE 后再进行二次分发。