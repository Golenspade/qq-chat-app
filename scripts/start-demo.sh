#!/bin/bash

# QQ Chat App 一键启动脚本
# 用法: ./start-demo.sh

# 颜色定义
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# 清屏
clear

echo -e "${BLUE}"
cat << "EOF"
╔═══════════════════════════════════════╗
║     QQ 聊天应用 - 快速启动脚本        ║
║     QQ Chat App - Quick Start         ║
╚═══════════════════════════════════════╝
EOF
echo -e "${NC}"

# 获取项目根目录
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_ROOT"

echo -e "${BLUE}[1/5]${NC} 检查环境..."

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ 错误: 未安装 Node.js${NC}"
    echo "请先安装 Node.js: https://nodejs.org/"
    exit 1
fi

# 检查依赖
if [ ! -d "packages/server/node_modules" ]; then
    echo -e "${YELLOW}⚠️  首次运行，正在安装依赖...${NC}"
    npm install --workspace=packages/server --silent
fi

echo -e "${GREEN}✅ 环境检查完成${NC}\n"

# 启动后端服务
echo -e "${BLUE}[2/5]${NC} 启动后端服务..."

# 检查端口是否被占用
if lsof -Pi :3000 -sTCP:LISTEN -t >/dev/null ; then
    echo -e "${YELLOW}⚠️  端口 3000 已被占用，尝试释放...${NC}"
    lsof -ti:3000 | xargs kill -9 2>/dev/null || true
    sleep 2
fi

# 启动后端（后台运行）
cd packages/server
nohup npm run dev > "$PROJECT_ROOT/server.log" 2>&1 &
SERVER_PID=$!
cd "$PROJECT_ROOT"

# 等待服务启动
echo -n "等待服务启动"
for i in {1..10}; do
    if curl -s http://localhost:3000/health > /dev/null 2>&1; then
        echo -e " ${GREEN}完成${NC}"
        break
    fi
    echo -n "."
    sleep 1
done

# 验证服务
if ! curl -s http://localhost:3000/health > /dev/null 2>&1; then
    echo -e "\n${RED}❌ 后端服务启动失败${NC}"
    echo "查看日志: tail -f server.log"
    exit 1
fi

echo -e "${GREEN}✅ 后端服务已启动 (PID: $SERVER_PID)${NC}\n"

# 检查并安装 cloudflared
echo -e "${BLUE}[3/5]${NC} 检查 Cloudflare Tunnel..."

if ! command -v cloudflared &> /dev/null; then
    echo -e "${YELLOW}⚠️  cloudflared 未安装，正在安装...${NC}"

    if command -v brew &> /dev/null; then
        brew install cloudflare/cloudflare/cloudflared
    else
        echo -e "${RED}❌ 错误: 未安装 Homebrew${NC}"
        echo "请访问: https://brew.sh/ 安装 Homebrew"
        echo "或手动安装 cloudflared: https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/install-and-setup/installation/"

        # 清理后端服务
        kill $SERVER_PID 2>/dev/null || true
        exit 1
    fi
fi

echo -e "${GREEN}✅ Cloudflare Tunnel 已就绪${NC}\n"

# 启动 cloudflared
echo -e "${BLUE}[4/5]${NC} 建立公网隧道..."

# 清理旧的 cloudflared 进程
killall cloudflared 2>/dev/null || true
sleep 1

# 启动隧道（后台运行）
cloudflared tunnel --url http://localhost:3000 > "$PROJECT_ROOT/tunnel.log" 2>&1 &
TUNNEL_PID=$!

# 等待隧道建立并提取URL
echo -n "正在建立隧道"
TUNNEL_URL=""
for i in {1..30}; do
    if [ -f "$PROJECT_ROOT/tunnel.log" ]; then
        TUNNEL_URL=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$PROJECT_ROOT/tunnel.log" | head -1)
        if [ ! -z "$TUNNEL_URL" ]; then
            echo -e " ${GREEN}完成${NC}"
            break
        fi
    fi
    echo -n "."
    sleep 1
done

if [ -z "$TUNNEL_URL" ]; then
    echo -e "\n${RED}❌ 隧道建立失败${NC}"
    echo "查看日志: cat tunnel.log"

    # 清理
    kill $SERVER_PID $TUNNEL_PID 2>/dev/null || true
    exit 1
fi

echo -e "${GREEN}✅ 公网隧道已建立 (PID: $TUNNEL_PID)${NC}\n"

# 测试公网访问
echo -e "${BLUE}[5/5]${NC} 验证公网访问..."

# 等待隧道完全就绪
sleep 3

if curl -s "$TUNNEL_URL/health" > /dev/null 2>&1; then
    echo -e "${GREEN}✅ 公网访问正常${NC}\n"
else
    echo -e "${YELLOW}⚠️  公网访问可能需要几秒钟才能完全就绪${NC}\n"
fi

# 保存 PID 到文件
echo "$SERVER_PID" > "$PROJECT_ROOT/.demo-server.pid"
echo "$TUNNEL_PID" > "$PROJECT_ROOT/.demo-tunnel.pid"

# 显示结果
echo -e "${GREEN}"
cat << "EOF"
╔═══════════════════════════════════════╗
║          🎉 启动成功！                 ║
╚═══════════════════════════════════════╝
EOF
echo -e "${NC}"

echo -e "${BLUE}📋 服务信息:${NC}"
echo -e "  • 本地地址: ${GREEN}http://localhost:3000${NC}"
echo -e "  • 公网地址: ${GREEN}$TUNNEL_URL${NC}"
echo -e "  • 后端 PID: $SERVER_PID"
echo -e "  • 隧道 PID: $TUNNEL_PID"
echo ""

echo -e "${BLUE}🔗 快速访问:${NC}"
echo -e "  • 健康检查: ${GREEN}$TUNNEL_URL/health${NC}"
echo -e "  • API 基础路径: ${GREEN}$TUNNEL_URL/api/${NC}"
echo ""

echo -e "${BLUE}💡 下一步:${NC}"
echo "  1️⃣  在浏览器打开: $TUNNEL_URL/health"
echo "  2️⃣  启动客户端: npm run electron"
echo "  3️⃣  分享给他人: 把网址发给同学/老师"
echo ""

echo -e "${BLUE}📱 启动客户端 (新终端窗口):${NC}"
echo -e "  ${YELLOW}cd $PROJECT_ROOT${NC}"
echo -e "  ${YELLOW}npm run electron${NC}"
echo ""

echo -e "${BLUE}🛑 停止服务:${NC}"
echo -e "  ${YELLOW}./stop-demo.sh${NC}"
echo -e "  或按 ${YELLOW}Ctrl+C${NC} (如果在前台运行)"
echo ""

echo -e "${BLUE}📖 查看日志:${NC}"
echo -e "  • 后端日志: ${YELLOW}tail -f server.log${NC}"
echo -e "  • 隧道日志: ${YELLOW}tail -f tunnel.log${NC}"
echo ""

echo -e "${GREEN}═══════════════════════════════════════${NC}"
echo -e "${GREEN}提示: 这个终端窗口可以关闭，服务会继续运行${NC}"
echo -e "${GREEN}═══════════════════════════════════════${NC}"
echo ""

# 可选：在浏览器中打开
read -p "是否在浏览器中打开? (y/N): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    open "$TUNNEL_URL/health"
fi
