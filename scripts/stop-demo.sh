#!/bin/bash

# QQ Chat App 停止脚本
# 用法: ./stop-demo.sh

# 颜色定义
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m'

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_ROOT"

echo -e "${BLUE}"
cat << "EOF"
╔═══════════════════════════════════════╗
║     QQ 聊天应用 - 停止服务            ║
╚═══════════════════════════════════════╝
EOF
echo -e "${NC}"

# 从 PID 文件读取进程ID
if [ -f ".demo-server.pid" ]; then
    SERVER_PID=$(cat .demo-server.pid)
    if ps -p $SERVER_PID > /dev/null 2>&1; then
        kill $SERVER_PID
        echo -e "${GREEN}✅ 已停止后端服务 (PID: $SERVER_PID)${NC}"
    else
        echo -e "${BLUE}ℹ️  后端服务未运行${NC}"
    fi
    rm -f .demo-server.pid
fi

if [ -f ".demo-tunnel.pid" ]; then
    TUNNEL_PID=$(cat .demo-tunnel.pid)
    if ps -p $TUNNEL_PID > /dev/null 2>&1; then
        kill $TUNNEL_PID
        echo -e "${GREEN}✅ 已停止 Cloudflare Tunnel (PID: $TUNNEL_PID)${NC}"
    else
        echo -e "${BLUE}ℹ️  隧道未运行${NC}"
    fi
    rm -f .demo-tunnel.pid
fi

# 额外检查并清理端口占用
if lsof -Pi :3000 -sTCP:LISTEN -t >/dev/null ; then
    echo -e "${BLUE}🔍 发现端口 3000 仍被占用，正在清理...${NC}"
    lsof -ti:3000 | xargs kill -9 2>/dev/null || true
    echo -e "${GREEN}✅ 端口 3000 已释放${NC}"
fi

# 清理 cloudflared 进程
CLOUDFLARED_PIDS=$(pgrep cloudflared)
if [ ! -z "$CLOUDFLARED_PIDS" ]; then
    echo -e "${BLUE}🔍 发现 cloudflared 进程，正在清理...${NC}"
    killall cloudflared 2>/dev/null || true
    echo -e "${GREEN}✅ Cloudflare Tunnel 已清理${NC}"
fi

# 清理日志文件（可选）
if [ -f "server.log" ] || [ -f "tunnel.log" ]; then
    read -p "是否删除日志文件? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        rm -f server.log tunnel.log
        echo -e "${GREEN}✅ 日志文件已删除${NC}"
    fi
fi

echo ""
echo -e "${GREEN}═══════════════════════════════════════${NC}"
echo -e "${GREEN}所有服务已停止${NC}"
echo -e "${GREEN}═══════════════════════════════════════${NC}"
