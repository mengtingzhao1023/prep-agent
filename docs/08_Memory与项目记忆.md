# 08 Memory 与项目记忆

## 1. 为什么需要记忆

一部 36 集短剧，Agent 必须记住：

- 角色在系列层是谁
- 本集知道什么、不知道什么
- 换了几套造型
- 哪些场已经确认
- 哪张图绑定到哪一镜
- 哪版提示词已经过期

这些不能只存在聊天上下文里。

## 2. 三层记忆

### 2.1 会话记忆

当前对话里的上下文：

- 用户偏好
- 本轮修改意见
- 临时判断

特点：短、易丢、不适合当事实源。

### 2.2 项目记忆

落盘到项目文件夹：

```
projects/<name>/
  project.json        完整创作状态
  script.md           剧本原文
  results.json        shotId -> 选中图
  batches.json        批次与结果
  bible/
    characters.json
    locations.json
    props.json
  assets/
  frames/
  exports/
```

这是**事实源**。

### 2.3 全季记忆

`season` 结构 + `bible/characters.json`：

- 系列层：性格、关系、弧光、锚点
- 本集层：目标、情绪、已知、本集弧光
- 造型层：发型、服装、配饰
- 证据：场号、原句、置信度

用于跨集复用，避免每集重新推断。

## 3. 项目记忆的读写

### 写

- 浏览器保存 → `POST /projects/:name`
- 写 `project.json` / `results.json` / `batches.json`
- 图片写 `assets/` / `frames/`
- 临时文件 + rename，避免写一半损坏

### 读

- `GET /projects/:name`
- 合并 `project.json` + `script.md` + `results.json` + `batches.json`
- 资产图按 `imgFile` 读成 dataURL

### 恢复

- 换机器：拷项目文件夹
- 浏览器关掉：按 `jobId` 导入结果
- 提示词改了：旧图标 stale，不自动覆盖

## 4. 记忆的边界

| 内容 | 存哪 | 不存哪 |
|---|---|---|
| 剧本原文 | `script.md` | 聊天记录 |
| 角色小传 | `bible/characters.json` | localStorage |
| 选中图 | `results.json` | 文件名猜测 |
| 批次 | `batches.json` | 内存 |
| 参考图 | `assets/` | 队列 base64 长期存 |
| 临时对话 | 会话 | 项目事实源 |

## 5. 与 MCP 的关系

MCP 适合把外部能力接进来：

- 读项目文件夹
- 写角色提案
- 提交 ComfyUI
- 查任务状态
- 导出

但 MCP 不是记忆本身。记忆仍在项目文件里，MCP 只是读写接口。

当前版本没有接 MCP server，使用：

- 本地桥接 HTTP
- DSH skill 读写项目文件夹
- 浏览器 localStorage + 项目保存

## 6. 角色提案怎么落盘

`season-character-bible` skill：

```
项目文件夹
  → digest.mjs 抽 season-digest.json
  → Agent 写 bible/proposals.json
  → validate.mjs 校验
  → merge.mjs 合并
  → 画布显示「AI 提案」
```

原则：

- 只提案，不覆盖已采纳字段
- 每个字段带证据和置信度
- 没有证据的字段标 `needsArt`
- 人可以采纳/改/忽略

## 7. 记忆的版本

当前没有完整版本历史。

已有：

- `promptVersion` / `cacheKey`
- `results.at`
- `batches.createdAt`
- `.bak` 备份

待补：

- 项目级版本号
- diff / 回滚
- 提示词变更记录
- 绑定 stale 标记

## 8. 未来

- 项目文件加 JSON Schema
- 记忆从 localStorage 迁到文件/数据库
- 支持多项目、多季
- MCP server：项目读写、任务提交、结果查询
- 角色库跨项目复用

## 9. 一句话

> 记忆不是“让模型记住聊天”，而是让项目在换人、换机器、换时间之后，仍然知道每个角色、每张图、每版提示词是什么。
