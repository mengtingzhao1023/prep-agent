# PreP Agent ECS 部署说明

分工：

| 内容 | 放在哪里 |
|---|---|
| 前后端源代码 | GitHub 仓库 |
| 作品集、项目文档展示页 | GitHub Pages |
| 网站前端 + Node AI 后端 | ECS 服务器（同域） |
| DeepSeek API Key | ECS 的 `/etc/prep-agent.env` |

```text
浏览器打开 https://prep.example.com
        │
        ▼
ECS Nginx
  ├─ /              → /opt/prep-agent/site（单文件前端，同域请求 /llm/*）
  └─ /llm/、/health → 127.0.0.1:8788（Node 桥接）
                            │  读取 /etc/prep-agent.env 的 AI_API_KEY
                            ▼
                         DeepSeek API
```

## 1. 服务器准备

ECS 需要 Node.js 20+、git、nginx。桥接只用 Node 内置模块，无需 npm install。

```bash
sudo useradd -r -m -s /bin/bash prep || true
sudo mkdir -p /opt/prep-agent
sudo chown -R prep:prep /opt/prep-agent
sudo -u prep git clone https://github.com/mengtingzhao1023/prep-agent.git /opt/prep-agent
```

## 2. 构建同域前端

同域构建会把前端桥接地址设为相对路径，不再需要 CORS 或 GitHub 变量：

```bash
cd /opt/prep-agent
sudo -u prep env PREP_BRIDGE_URL=same-origin node build.mjs
# 产物：/opt/prep-agent/site/index.html
```

## 3. 服务端密钥（不要提交到 Git）

```bash
sudo cp /opt/prep-agent/deploy/prep-agent.env.example /etc/prep-agent.env
sudo chmod 600 /etc/prep-agent.env
sudo editor /etc/prep-agent.env
```

至少确认：

- `PUBLIC_DEMO=1`：只开放 `/health`、`/llm/status` 和 AI 生成所需接口，屏蔽项目管理与 ComfyUI。
- `AI_API_KEY=sk-...`：真实密钥只放这里（也兼容 `LLM_API_KEY`）。
- `ALLOWED_ORIGINS=https://prep.example.com,https://mengtingzhao1023.github.io`：换成正式域名；GitHub Pages 域名可选保留。
- `LLM_RATE_LIMIT_PER_HOUR` / `LLM_DAILY_REQUESTS`：按需调整。

## 4. systemd

```bash
sudo cp /opt/prep-agent/deploy/prep-agent.service /etc/systemd/system/prep-agent.service
sudo systemctl daemon-reload
sudo systemctl enable --now prep-agent
sudo systemctl status prep-agent --no-pager
```

本机自检（不应返回 Key 明文）：

```bash
curl -s http://127.0.0.1:8787/health
curl -s http://127.0.0.1:8787/llm/status
# 期望 hasKey=true，publicDemo=true，keyManagedByServer=true
```

## 5. Nginx + HTTPS

把 `deploy/nginx-prep-agent-ecs.conf` 复制到 `/etc/nginx/sites-available/prep-agent`，把 `prep.example.com` 替换成正式域名，建立软链并申请证书：

```bash
sudo ln -s /etc/nginx/sites-available/prep-agent /etc/nginx/sites-enabled/prep-agent
sudo nginx -t && sudo systemctl reload nginx
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d prep.example.com
```

公网自检：

```bash
curl -s https://prep.example.com/health
curl -s https://prep.example.com/llm/status
# 期望返回 JSON，hasKey=true，且不含任何 apiKey 字段
```

当前 ECS（尚未绑定域名）实际用 IP + 8787 端口联调：

```text
http://47.107.100.152:8787/           → 同域前端
http://47.107.100.152:8787/llm/status → Nginx 反代 127.0.0.1:8788
```

即 Nginx 同时监听 8787 和 80，Node 后端监听 8788；安全组需放行 8787（或后续域名 HTTPS 的 80/443）。

打开 `https://prep.example.com` 或当前联调地址，点「载入示例」→「分析并制作资产」，模型区应显示“公开演示 · 服务端 Key 已就绪”。

## 可选：只把后端给 GitHub Pages 用

如果希望 GitHub Pages 自己也调用这个后端，而不是由 ECS 托管前端，可以改用 `deploy/nginx-prep-agent.conf` 做纯 API 反向代理，并在 GitHub 仓库变量设置 `PREP_BRIDGE_URL=https://你的后端域名`，重跑 Pages 工作流。

## 安全边界

- Key 只存在 ECS 的 `/etc/prep-agent.env`，前端源码与浏览器请求都拿不到。
- `PUBLIC_DEMO=1` 会拒绝 `/llm/config`、`/project/*`、`/jobs`、`/files/*` 等接口。
- 限流是进程内内存计数，重启会清零，不是硬性账单上限；建议在 DeepSeek 平台设置消费上限并只放演示专用 Key。
- 修改模型或 Key：改 `/etc/prep-agent.env` 后执行 `sudo systemctl restart prep-agent`。