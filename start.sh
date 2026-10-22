#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# ── 颜色 ──────────────────────────────────────────────────────────────────────
GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'
info()  { echo -e "${GREEN}[✓]${NC} $*"; }
warn()  { echo -e "${YELLOW}[!]${NC} $*"; }
error() { echo -e "${RED}[✗]${NC} $*"; exit 1; }

echo ""
echo "  LifetimeApp — dev startup"
echo "  ──────────────────────────"
echo ""

# ── 1. 检查 .env.local ────────────────────────────────────────────────────────
if [ ! -f ".env.local" ]; then
  error ".env.local 不存在，请先复制 .env.example 并填写配置"
fi
info ".env.local 存在"

# ── 2. 检查 node_modules ──────────────────────────────────────────────────────
if [ ! -d "node_modules" ]; then
  warn "node_modules 不存在，正在安装依赖..."
  npm install
fi
info "依赖已安装"

# ── 3. 检查数据库连接 & 推送 Schema ──────────────────────────────────────────
DB_URL=$(grep -E '^DATABASE_URL=' .env.local | cut -d= -f2- | tr -d '"' || true)

if [ -z "$DB_URL" ]; then
  warn "DATABASE_URL 未设置，跳过 Prisma 检查"
else
  info "检查数据库连接..."
  if npx prisma db push --skip-generate 2>&1 | grep -q "error\|Error\|failed"; then
    warn "Prisma db push 遇到问题，请手动检查 (DB 可能未启动)"
  else
    info "数据库 Schema 已同步"
  fi
fi

# ── 4. 启动 Next.js dev server ────────────────────────────────────────────────
echo ""
info "启动 Next.js 开发服务器 → http://localhost:3000"
echo ""

exec npm run dev
