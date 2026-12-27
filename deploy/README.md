# 把预演室接到公网服务端代理

GitHub Pages 只能托管静态页面；要让线上展示真正调用 DeepSeek 且不暴露 Key，需要把 `services/bridge/server.mjs` 部署到一台带 HTTPS 的服务器上。

```text
GitHub Pages 前端（不含 Key）
        │  fetch https://ai.example.com/llm/...
        ▼
Nginx HTTPS 反向代理
        ▼
Node 桥接（读取 /etc/prep-agent.env 的 AI_API_KEY）
        ▼
DeepSeek API
```

## 0. 不想自己维护服务器：Render 免费托管

仓库根目录已准备 `Dockerfile` 和 `render.yaml`，适合直接连接 GitHub 部署：

1. 在 Render 用 GitHub 账号登录，选择 **New → Blueprint**，连接 `mengtingzhao1023/prep-agent`。
2. Render 读取 `render.yaml` 后，在控制台给 `AI_API_KEY` 填真实 Key（不要写进仓库）。
3. 部署完成后拿到类似 `https://prep-agent-demo.onrender.com` 的 HTTPS 地址。
4. 把该地址设置到 GitHub 仓库变量 `PREP_BRIDGE_URL`，重跑 Pages 工作流即可。

免费实例长时间无访问会休眠，首次打开需要等它唤醒。

## 1. 服务器准备

服务器需要 Node.js 20+、git、nginx。拉取仓库后不需要安装 npm 依赖（桥接只用 Node 内置模块）。

```bash
sudo useradd -r -m -s /bin/bash prep || true
sudo mkdir -p /opt/prep-agent
sudo chown -R prep:prep /opt/prep-agent
sudo -u prep git clone https://github.com/mengtingzhao1023/prep-agent.git /opt/prep-agent
```

## 2. 写入服务端密钥（不要提交到 Git）

```bash
sudo cp /opt/prep-agent/deploy/prep-agent.env.example /etc/prep-agent.env
sudo chmod 600 /etc/prep-agent.env
sudo editor /etc/prep-agent.env
```

至少确认：

- `PUBLIC_DEMO=1`：只开放 `/health`、`/llm/status` 和 AI 生成所需接口，屏蔽项目管理与 ComfyUI。
- `ALLOWED_ORIGINS=https://mengtingzhao1023.github.io`：只允许 GitHub Pages 域名跨域。
- `AI_API_KEY=sk-...`：真实密钥只放这里（也兼容 `LLM_API_KEY`）。
- `LLM_RATE_LIMIT_PER_HOUR` / `LLM_DAILY_REQUESTS`：按需调整。

## 3. systemd

```bash
sudo cp /opt/prep-agent/deploy/prep-agent.service /etc/systemd/system/prep-agent.service
sudo systemctl daemon-reload
sudo systemctl enable --now prep-agent
sudo systemctl status prep-agent --no-pager
```

本机自检（不应包含 Key 明文）：

```bash
curl -s http://127.0.0.1:8787/health
curl -s http://127.0.0.1:8787/llm/status
# 期望 hasKey=true，publicDemo=true，keyManagedByServer=true
```

## 4. Nginx + HTTPS

把 `deploy/nginx-prep-agent.conf` 复制到 `/etc/nginx/sites-available/prep-agent`，替换 `ai.example.com`，建立软链并申请证书：

```bash
sudo ln -s /etc/nginx/sites-available/prep-agent /etc/nginx/sites-enabled/prep-agent
sudo nginx -t && sudo systemctl reload nginx
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d ai.example.com
```

公网自检：

```bash
curl -s https://ai.example.com/llm/status
# 期望返回 JSON，且不含任何 apiKey 字段
```

## 5. 让 GitHub Pages 默认使用这个后端

两种方式任选其一：

1. **临时链接**：打开 `https://mengtingzhao1023.github.io/prep-agent/?bridge=https://ai.example.com`。地址会保存到浏览器 localStorage。
2. **固定默认地址**：在 GitHub 仓库 Settings → Secrets and variables → Actions → Variables 新增 `PREP_BRIDGE_URL=https://ai.example.com`，然后重跑 Pages 工作流。`build.mjs` 会把它注入单文件页面，以后直接打开 Pages 地址即可连上后端。

## 安全边界

- Key 只存在服务器 `/etc/prep-agent.env`，前端源码、浏览器网络请求和 `/llm/status` 都拿不到。
- `PUBLIC_DEMO=1` 会拒绝 `/llm/config`、`/project/*`、`/jobs`、`/files/*` 等接口，避免访客改接口地址或使用 ComfyUI。
- 限流是进程内内存计数，重启会清零，不是硬性账单上限；建议在 DeepSeek 平台设置 API Key 消费上限，并只放一个演示专用 Key。
- 需要修改模型或 Key 时，改 `/etc/prep-agent.env` 后执行 `sudo systemctl restart prep-agent`。