# 星迹 (StarTrace) · 部署指南

**适用环境：** Alibaba Cloud Linux 3 · Node.js 20 · PostgreSQL 15 · Nginx · PM2

---

## 目录

1. [服务器初始化](#1-服务器初始化)
2. [创建 Swap 交换分区](#2-创建-swap-交换分区)
3. [安装 Node.js 20](#3-安装-nodejs-20)
4. [安装 PostgreSQL 15](#4-安装-postgresql-15)
5. [安装 Nginx](#5-安装-nginx)
6. [安装 PM2](#6-安装-pm2)
7. [拉取代码 & 安装依赖](#7-拉取代码--安装依赖)
8. [配置环境变量](#8-配置环境变量)
9. [初始化数据库](#9-初始化数据库)
10. [构建 & 启动应用](#10-构建--启动应用)
11. [配置 Nginx 反向代理](#11-配置-nginx-反向代理)
12. [配置 HTTPS（Let's Encrypt）](#12-配置-httpslets-encrypt)
13. [定时任务（OTP 清理）](#13-定时任务otp-清理)
14. [文件上传目录](#14-文件上传目录)
15. [更新部署](#15-更新部署)
16. [环境变量速查表](#16-环境变量速查表)
17. [快速排障](#17-快速排障)

---

## 1. 服务器初始化

```bash
# 更新系统
sudo yum update -y

# 安装常用工具
sudo yum install -y git curl wget unzip tar openssl

# 创建应用专用用户（可选，推荐）
sudo useradd -m -s /bin/bash appuser
sudo su - appuser
```

---

## 2. 创建 Swap 交换分区

> **必须在构建前完成。** Next.js + Turbopack 构建时内存占用峰值约 1.5-2 GB，低配服务器（≤2 GB RAM）不创建 Swap 会被 OOM Killer 直接杀掉（日志显示 `Killed`）。

```bash
# 创建 2 GB Swap 文件
sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile

# 验证已激活
free -h

# 开机自动挂载
echo '/swapfile swap swap defaults 0 0' | sudo tee -a /etc/fstab
```

> 若服务器内存仅 1 GB，建议将 Swap 设为 4 GB（`count=4096`）。Swap 只在构建时使用，正常运行不影响性能。

---

## 3. 安装 Node.js 20

```bash
# 使用 NodeSource 官方源
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo yum install -y nodejs

# 验证
node -v   # v20.x.x
npm -v    # 10.x.x
```

---

## 4. 安装 PostgreSQL 15

```bash
# 添加 PostgreSQL 官方源
# 注意：安装源包时会启动多个 gpg-agent 进程（pgdg14~18），属正常现象
sudo yum install -y https://download.postgresql.org/pub/repos/yum/reporpms/EL-8-x86_64/pgdg-redhat-repo-latest.noarch.rpm
sudo yum -qy module disable postgresql
sudo yum install -y postgresql15-server postgresql15

# 初始化并启动
sudo /usr/pgsql-15/bin/postgresql-15-setup initdb
sudo systemctl enable postgresql-15 --now

# 创建数据库和用户
sudo -u postgres psql <<EOF
CREATE USER lifemap WITH PASSWORD '你的数据库密码';
CREATE DATABASE lifemapdb OWNER lifemap;
GRANT ALL PRIVILEGES ON DATABASE lifemapdb TO lifemap;
EOF
```

**关于 `pg_hba.conf`：**

Alibaba Cloud Linux 3 默认认证方式已是 `scram-sha-256`，**无需修改**，保持默认即可。

```bash
# 仅验证，无需改动
sudo grep -E "^(local|host)" /var/lib/pgsql/15/data/pg_hba.conf
# 正常输出应包含 scram-sha-256，这比 md5 更安全，Prisma 完全支持
```

> **不要**将认证方式降级为 `md5`，`scram-sha-256` 是当前推荐标准。

```bash
sudo systemctl restart postgresql-15

# 验证可以本机登录
psql -U lifemap -h 127.0.0.1 -d lifemapdb -c "SELECT 1;"
```

---

## 5. 安装 Nginx

```bash
sudo yum install -y nginx
sudo systemctl enable nginx --now
```

---

## 6. 安装 PM2

```bash
sudo npm install -g pm2

# 配置开机自启（执行命令后按提示运行输出的那条 sudo 命令）
pm2 startup
```

---

## 7. 拉取代码 & 安装依赖

```bash
# 部署目录
sudo mkdir -p /var/www/lifetimeapp
sudo chown appuser:appuser /var/www/lifetimeapp

# 克隆代码（或从本地 scp 上传）
git clone https://github.com/你的仓库/lifetimeapp.git /var/www/lifetimeapp
cd /var/www/lifetimeapp

# 安装全部依赖（含 devDependencies）
# ⚠️ 不要加 --omit=dev，构建需要 @tailwindcss/postcss 等开发依赖
npm ci
```

---

## 8. 配置环境变量

```bash
cp .env.example .env.local
vim .env.local
```

填写以下内容（完整说明见 [第 16 节](#16-环境变量速查表)）：

```bash
# ── 数据库 ──────────────────────────────────────────
DATABASE_URL="postgresql://lifemap:你的数据库密码@127.0.0.1:5432/lifemapdb"

# ── JWT Session ──────────────────────────────────────
# 生成命令：openssl rand -base64 48
JWT_SECRET="用 openssl 生成的随机字符串"

# ── AI 模型（选一组填写，推荐通义千问）───────────────
# 方案A：通义千问（国内推荐，Base URL 已内置）
AI_PROVIDER=qwen
AI_API_KEY=sk-xxx                  # 阿里云 DashScope API Key
AI_MODEL_FAST=qwen-plus            # 快速任务（标签提取、问题生成、图谱等）
AI_MODEL_SMART=qwen-max            # 深度分析（生涯报告、时光机、人生洞察等）

# 方案B：DeepSeek（Base URL 已内置）
# AI_PROVIDER=deepseek
# AI_API_KEY=sk-xxx
# AI_MODEL_FAST=deepseek-chat
# AI_MODEL_SMART=deepseek-reasoner

# 方案C：小米 MiMo（Base URL 已内置，默认中国区）
# AI_PROVIDER=mimo
# AI_API_KEY=tp-xxx
# AI_MODEL_FAST=mimo-v2.5
# AI_MODEL_SMART=mimo-v2.5-pro
# MIMO_REGION=sgp                  # 可选：切换新加坡/海外节点

# ── 阿里云短信（手机号登录）──────────────────────────
ALIYUN_ACCESS_KEY_ID=xxx
ALIYUN_ACCESS_KEY_SECRET=xxx
ALIYUN_SMS_SIGN_NAME=你的短信签名
ALIYUN_SMS_TEMPLATE_CODE=SMS_xxxxxxx

# ── 定时清理密钥 ─────────────────────────────────────
# 生成命令：openssl rand -hex 32
CRON_SECRET="用 openssl 生成的随机字符串"

# ── 功能开关 ─────────────────────────────────────────
NEXT_PUBLIC_FEATURE_AUTH_GATE=true   # 开启登录门控（生产必须 true）
FEATURE_AUTH_GATE=true

# ── 国际化默认语言 ────────────────────────────────────
NEXT_PUBLIC_DEFAULT_LOCALE=zh

# ── 生产域名 ──────────────────────────────────────────
NEXTAUTH_URL=https://你的域名.com
```

> **安全提示**：环境变量文件命名必须以 `.env` 开头（如 `.env.local`），否则不会被 `.gitignore` 自动保护，存在泄漏风险。

---

## 9. 初始化数据库

```bash
cd /var/www/lifetimeapp

# 生成 Prisma Client（必须在构建前执行）
npx prisma generate

# 运行迁移（创建所有表）
npx prisma migrate deploy

# 验证表结构（可选）
npx prisma studio
```

---

## 10. 构建 & 启动应用

```bash
cd /var/www/lifetimeapp

# 限制构建内存，防止 OOM（低内存服务器必须加）
NODE_OPTIONS="--max-old-space-size=1536" npm run build
```

> 构建约需 2-5 分钟。若出现 `Killed`，说明内存仍不足，检查 Swap 是否已激活（`free -h`）或将 Swap 扩大至 4 GB。

```bash
# 构建成功后再启动（⚠️ 不要在构建前启动 PM2，否则会因找不到 .next 目录反复崩溃）
pm2 start npm --name "lifetimeapp" -- start

# 保存进程列表（开机自启）
pm2 save

# 查看状态
pm2 status
pm2 logs lifetimeapp --lines 30
```

Next.js 默认监听 `0.0.0.0:3000`。

---

## 11. 配置 Nginx 反向代理

```bash
sudo vim /etc/nginx/conf.d/lifetimeapp.conf
```

```nginx
server {
    listen 80;
    server_name 你的域名.com;

    # 上传文件静态服务
    location /api/uploads/ {
        alias /var/www/lifetimeapp/uploads/;
        expires 30d;
        add_header Cache-Control "public, immutable";
        location ~* \.(jpg|jpeg|png|gif|webp)$ {
            try_files $uri =404;
        }
    }

    # Next.js 静态资源（长缓存）
    location /_next/static/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_cache_valid 200 1y;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # 其余请求代理到 Next.js
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # AI 接口调用耗时较长（30-60s），必须设置足够的超时时间
        # 设置过短（如默认 60s）会导致 AI 功能返回 504 Gateway Timeout
        proxy_read_timeout 120s;
        proxy_connect_timeout 10s;
        proxy_send_timeout 120s;

        client_max_body_size 10m;   # 图片上传限制
    }
}
```

```bash
sudo nginx -t          # 语法检查
sudo systemctl reload nginx
```

---

## 12. 配置 HTTPS（Let's Encrypt）

> 子域名和主域名不在同一台服务器完全没问题，Certbot 只验证该子域名对本机的控制权。

**前提**：子域名（如 `lifemap.yuntuok.com`）的 DNS A 记录已指向本机 IP，且 80 端口已在阿里云安全组放行。

```bash
# 验证 DNS 解析正确
ping lifemap.yuntuok.com

# 安装 Certbot
sudo yum install -y certbot python3-certbot-nginx

# 申请证书（只填子域名即可，无需操作主域名所在服务器）
sudo certbot --nginx -d lifemap.yuntuok.com

# 配置自动续期
sudo systemctl enable certbot-renew.timer --now
```

Certbot 会自动修改 Nginx 配置加入 HTTPS，完成后验证：

```bash
sudo nginx -t && sudo systemctl reload nginx
```

> **重要**：HTTPS 上线后浏览器才能完整支持 `crypto.randomUUID()` 等安全上下文 API。本项目已做降级兼容，但生产环境强烈建议开启 HTTPS。

**如果 80 端口不通，改用 DNS 验证：**

```bash
sudo certbot certonly --manual --preferred-challenges dns -d lifemap.yuntuok.com
# 按提示在阿里云 DNS 控制台添加 TXT 记录后回车继续
```

---

## 13. 定时任务（OTP 清理）

每小时清理过期的 OTP 验证码和邀请码：

```bash
crontab -e
```

添加：

```cron
0 * * * * curl -s -H "Authorization: Bearer 你的CRON_SECRET" https://你的域名.com/api/cron/cleanup-otp >> /var/log/lifetimeapp-cron.log 2>&1
```

验证：

```bash
curl -H "Authorization: Bearer 你的CRON_SECRET" https://你的域名.com/api/cron/cleanup-otp
# 正常响应：{"deletedOtp":0,"deletedInvites":0}
```

---

## 14. 文件上传目录

```bash
mkdir -p /var/www/lifetimeapp/uploads
chmod 755 /var/www/lifetimeapp/uploads
```

建议定期备份到 OSS：

```bash
# 每天凌晨 3 点备份（需安装 ossutil）
0 3 * * * ossutil cp -r /var/www/lifetimeapp/uploads/ oss://你的bucket/startrace-uploads/
```

---

## 15. 更新部署

```bash
cd /var/www/lifetimeapp

# 拉取新代码
git pull origin main

# 安装依赖（含 devDependencies，构建需要）
npm ci

# 如有 schema 变更，重新生成 Prisma Client 并迁移
npx prisma generate
npx prisma migrate deploy

# 重新构建
NODE_OPTIONS="--max-old-space-size=1536" npm run build

# 零停机重启
pm2 reload lifetimeapp

# 确认运行正常
pm2 status
pm2 logs lifetimeapp --lines 20
```

---

## 16. 环境变量速查表

| 变量名 | 必填 | 说明 |
|---|---|---|
| `DATABASE_URL` | ✅ | PostgreSQL 连接串，格式：`postgresql://user:pass@host:5432/db` |
| `JWT_SECRET` | ✅ | Session 签名密钥，至少 32 字节随机串 |
| `AI_PROVIDER` | ✅ | `qwen` / `deepseek` / `mimo` / `moonshot` / `openai` / `anthropic`（命名 provider 自动配置 Base URL） |
| `AI_API_KEY` | ✅ | 对应 AI 服务的 API Key |
| `AI_BASE_URL` | 可选 | 自定义 Base URL，覆盖命名 provider 的内置地址；`openai` provider 时必填 |
| `AI_MODEL` | 可选 | 兜底模型名（FAST/SMART 均未设置时使用） |
| `AI_MODEL_FAST` | 可选 | 快速任务模型（标签提取、问题生成、图谱等），未设置时回退 `AI_MODEL` |
| `AI_MODEL_SMART` | 可选 | 深度分析模型（生涯报告、时光机、人生洞察等），未设置时回退 `AI_MODEL` |
| `MIMO_REGION` | 可选 | `sgp` = 小米 MiMo 新加坡/海外节点；仅 `AI_PROVIDER=mimo` 时有效，默认中国区 |
| `ALIYUN_ACCESS_KEY_ID` | 手机登录必填 | 阿里云 AccessKey ID |
| `ALIYUN_ACCESS_KEY_SECRET` | 手机登录必填 | 阿里云 AccessKey Secret |
| `ALIYUN_SMS_SIGN_NAME` | 手机登录必填 | 短信签名名称 |
| `ALIYUN_SMS_TEMPLATE_CODE` | 手机登录必填 | 短信模板 CODE |
| `CRON_SECRET` | ✅ | 定时清理接口鉴权密钥 |
| `NEXT_PUBLIC_FEATURE_AUTH_GATE` | ✅ | `true` 开启前端登录门控 |
| `FEATURE_AUTH_GATE` | ✅ | `true` 开启后端 API 鉴权 |
| `NEXT_PUBLIC_DEFAULT_LOCALE` | ✅ | 默认语言，`zh` 或 `en` |
| `NEXT_PUBLIC_DEV_OTP` | 开发调试 | `true` 时跳过短信发送，验证码打印到服务器日志并在响应体返回 `devCode`，**生产环境必须为 false 或不设置** |
| `ANTHROPIC_API_KEY` | Claude 方案 | Anthropic API Key |
| `ANTHROPIC_AUTH_TOKEN` | Claude 代理 | 替代 ANTHROPIC_API_KEY（anyrouter.top 等代理使用） |
| `ANTHROPIC_BASE_URL` | Claude 代理 | 自定义 Anthropic Base URL |
| `HTTP_PROXY` | 可选 | 出口代理，格式 `http://host:port` |

### AI 模型选择建议

| 变量 | 推荐模型 | 适用场景 |
|---|---|---|
| `AI_MODEL` | `qwen-vl-max` / `gpt-4o` | **兜底 + 图片上传解析**，必须选支持视觉的模型 |
| `AI_MODEL_FAST` | `qwen-plus` / `gpt-4o-mini` / `deepseek-chat` | 标签提取、问题生成、知识图谱、连接发现等高频快速任务 |
| `AI_MODEL_SMART` | `qwen-max` / `claude-sonnet-4` / `gpt-4o` | 生涯报告、时光机、人生洞察等深度分析任务 |

---

## 17. 快速排障

```bash
# 查看 Next.js 日志
pm2 logs lifetimeapp

# 查看 Nginx 错误日志
sudo tail -f /var/log/nginx/error.log

# 查看 PostgreSQL 日志
sudo tail -f /var/lib/pgsql/15/data/log/postgresql-*.log

# 测试数据库连接
psql -U lifemap -h 127.0.0.1 -d lifemapdb -c "SELECT 1;"

# 测试应用健康
curl -I http://127.0.0.1:3000
```

### 常见问题速查

| 现象 | 原因 | 解决 |
|---|---|---|
| 构建时显示 `Killed` | 内存不足，OOM Killer 终止进程 | 先创建 Swap（第 2 节），再用 `NODE_OPTIONS="--max-old-space-size=1536" npm run build` |
| 构建报 `Cannot find module '@tailwindcss/postcss'` | 使用了 `--omit=dev` 跳过了构建所需的开发依赖 | 改用 `npm ci`（不加任何参数） |
| 构建报 `Module '"@prisma/client"' has no exported member 'PrismaClient'` | 未生成 Prisma Client | 先运行 `npx prisma generate` 再构建 |
| PM2 日志持续报 `Could not find a production build` | 在构建完成前就启动了 PM2 | `pm2 delete lifetimeapp`，构建成功后再启动 |
| AI 功能返回 504 | Nginx `proxy_read_timeout` 太短，AI 接口超时 | 将 Nginx 配置中 `proxy_read_timeout` 改为 `120s` |
| `pg_hba.conf` 中看到 `scram-sha-256` | 正常，这是默认配置 | 无需修改，Prisma 连接串直接支持 |
| 页面报 `crypto.randomUUID is not a function` | 在 HTTP（非 HTTPS）环境下浏览器限制此 API | 开启 HTTPS（第 12 节），代码已有降级兼容 |
