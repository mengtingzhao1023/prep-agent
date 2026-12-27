# 05 Agent 架构设计

## 1. 总体结构

```
┌─────────────────────────────────────────────┐
│ 创作域（静态页 / core.js / ui.js）           │
│ 剧本 → 季/集评估 → 人物/场景 → 分镜 → 提示词 │
└──────────────────┬──────────────────────────┘
                   │ queue（不可变）
                   ▼
┌─────────────────────────────────────────────┐
│ 生成域（services/bridge + ComfyUI）          │
│ 上传参考图 → 注入 workflow → 提交 → 轮询     │
└──────────────────┬──────────────────────────┘
                   │ results（shotId -> take）
                   ▼
┌─────────────────────────────────────────────┐
│ 回流层（results.json / batches.json）        │
│ 结果墙 → 挂到镜头 → binding                  │
└─────────────────────────────────────────────┘
```

## 2. 模块职责

| 模块 | 文件 | 职责 |
|---|---|---|
| 解析 | `core.js` | `parseSeason` / `parseScript` / `episodeToParsed` |
| 单集评估 | `core.js` | `analyze`：五维评分、问题、建议 |
| 全季评估 | `core.js` | `analyzeSeason`：五维跨集评分 |
| 生成 | `core.js` | `generate`：执行稿、分镜、资产、提示词 |
| 队列 | `core.js` | `toQueue`：首尾帧、参考图、cacheKey |
| 页面 | `ui.js` | 14 个页面、导航、弹窗、结果墙 |
| 桥接 | `services/bridge/server.mjs` | HTTP、项目保存、任务、文件 |
| ComfyUI | `providers/comfyui.mjs` | 上传、注入、提交、轮询、下载 |
| 工作流 | `workflows/*.json` | t2i / edit 节点图 |

## 3. 状态机

```
ingest
  → season audit
  → episode audit
  → plan
  → 人工批准
  → bible
  → 人工确认
  → shots
  → 人工确认
  → keyframes（先 2 镜校准）
  → 人工确认
  → 批量
  → review
  → export
```

每个状态：

- 有明确产出物
- 有人工闸门
- 失败可重试
- 可断点恢复

## 4. 人工闸门

| 闸门 | 人看到什么 | 人决定什么 |
|---|---|---|
| 评估后 | 分数、问题、建议 | 先改还是生成 |
| 人物后 | 小传、证据、置信度 | 采纳/改/标待补 |
| 分镜后 | 场→镜→首尾帧 | 改景别/机位/表演 |
| 校准后 | 2 张真图 | 继续批量还是改提示词 |
| 选片后 | 结果墙 | 挂哪张 |

## 5. 数据流

### 5.1 创作域

```
script.md
  → parseSeason
  → season.episodes[]
  → episodeToParsed(ep)
  → analyze / generate
  → project.json
```

### 5.2 生成域

```
project.json
  → toQueue
  → queue@2
  → bridge /jobs
  → ComfyUI /prompt
  → /history
  → /view
  → out/<id>.png
```

### 5.3 回流

```
bridge results
  → results.json / batches.json
  → 结果墙
  → bindResult(shotId, url)
  → project.json results[shotId]
```

## 6. 为什么这样拆

| 问题 | 拆法 |
|---|---|
| 改提示词会碰坏出图记录 | 创作域和生成域分开，绑定只写引用 |
| 换模型要改前端 | 队列是稳定契约，workflow 可换 |
| 浏览器拿不到 Key | Key 只在本地桥接 |
| 批量失败要重跑全部 | 每条任务独立 ID，可重试 |
| 换机器丢数据 | project.json / 结果文件落盘 |

## 7. Agent 的边界

Agent 做：

- 读剧本、判断层级、写小传
- 场景勘察、镜头设计
- 提示词生成
- 失败诊断

代码做：

- 拆集/拆场/拆镜
- 拼提示词、算分数
- 排队、重试、落盘
- ID 和引用

人做：

- 预算、风格、演员脸
- 采纳/否决提案
- 校准 2 镜
- 最终选片

## 8. 部署形态

V1：

```
本地 Chrome（file:// 或静态服务）
  ├── index.html / core.js / ui.js
  └── fetch http://127.0.0.1:8787
        └── bridge → 云 ComfyUI
```

优点：

- 无需服务器
- Key 不进浏览器
- 项目可整目录拷走

缺点：

- 依赖本地 Node
- 无多用户/权限
- 浏览器 localStorage 有上限

## 9. 演进方向

- 把 `ui.js` 拆成页面模块
- 队列/项目加 JSON Schema
- 生成域加任务队列和重试
- 评估接大模型复核，但保留规则分
- 项目存储从 localStorage 迁到文件夹/数据库
- 多用户与权限
