# ComfyUI 桥接

把画布导出的 `ComfyUI 队列 .json` 提交给 ComfyUI API，轮询、下载、落到 `out/`。

## 1. 配置

```bash
cp config.example.json config.json
```

编辑 `config.json`：

- `comfyUrl`：ComfyUI 的 API 根地址，例如 `http://127.0.0.1:8188` 或云端地址；
- `apiPrefix`：云端如果是 `/api` 前缀就填 `/api`，本地一般留空；
- `headers`：需要鉴权时填，例如 `{ "Authorization": "Bearer xxx" }`；
- `workflow`：API 格式的工作流 JSON，默认是 Qwen 多图编辑；
- `mapping`：哪个节点收 prompt / negative / 宽高 / seed / 文件名前缀，哪些节点收参考图；
- `defaultRefs`：队列条目没带 `refs` 时使用的参考图路径。

也可以用环境变量覆盖：`COMFY_URL`、`COMFY_TOKEN`、`COMFY_API_PREFIX`、`PORT`。

## 2. 启动

```bash
node server.mjs
```

```
[bridge] http://127.0.0.1:8787
[bridge] comfyUrl: https://...
```

浏览器打开画布 → 导出页 → 「检测桥接」→「提交队列到桥接」。

## 3. 当前工作流映射

默认模板是 `workflows/qwen_image_edit_api.json`（来自你 7 分钟项目的 Qwen 多图编辑 API 稿）：

| 用途 | 节点 | 字段 |
|---|---|---|
| 正向提示词 | 125 | `prompt` |
| 负向提示词 | 125 | `negative_prompt` |
| 宽 | 125 | `latent_width` |
| 高 | 125 | `latent_height` |
| seed | 67 | `noise_seed` |
| 文件名前缀 | 64 | `filename_prefix` |
| 参考图 1 | 54 | `image` |
| 参考图 2 | 127 | `image` |

这个工作流固定要两张参考图。队列条目没有 `refs` 时，桥接用 `defaultRefs` 的两张图；没有配就会直接报错，不会拿空图硬跑。

## 4. 测试

不连真实 ComfyUI，用一个假服务器验证映射、轮询、下载：

```bash
node test/run-test.mjs
```

它会启动 8188 的 stub，提交一条队列，检查 prompt / 宽高 / seed / 参考图 / 文件名是否都写进了正确节点，再把图落到 `out/`。

## 5. 云端注意

- 云端 ComfyUI 如果走 `/api` 前缀，`apiPrefix` 填 `/api`。
- 有的平台用 Cookie 而不是 Bearer；把 `headers` 换成对应的 `Cookie`。
- 上传参考图走 `/upload/image`；如果平台禁用了这个接口，需要先在平台上把参考图放到 input 目录，再把 `refs` 改成远端文件名。
- 桥接只监听 `127.0.0.1`，不要把端口直接暴露到公网。

## 6. 还没做的

- 每个镜头独立的参考图：现在用 `defaultRefs` 兜底。要做准，需要把每段的 @图片 路径写进队列的 `refs`。
- 并发：目前顺序执行，避免云端排队互相顶掉。
- 结果自动回填画布：现在给的是 `out/` 文件链接；下一步可以按 `id` 回填到对应镜头。
