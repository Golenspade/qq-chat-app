#!/bin/bash

# QQ Chat App 快速启动脚本
# 用于本地开发和测试环境

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# 显示使用说明
show_usage() {
    echo "QQ Chat App 快速启动脚本"
    echo
    echo "使用方法:"
    echo "  $0 [action]"
    echo
    echo "操作:"
    echo "  dev        启动开发环境 (默认)"
    echo "  local      启动本地生产环境"
    echo "  stop       停止所有服务"
    echo "  restart    重启服务"
    echo "  logs       查看日志"
    echo "  status     查看状态"
    echo "  test       运行测试"
    echo "  clean      清理容器和数据"
    echo
    echo "示例:"
    echo "  $0 dev      # 启动开发环境"
    echo "  $0 local    # 启动本地生产环境"
    echo "  $0 logs     # 查看应用日志"
}

# 检查依赖
check_dependencies() {
    if ! command -v docker &> /dev/null; then
        log_error "Docker 未安装，请先安装 Docker"
        exit 1
    fi

    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose 未安装，请先安装 Docker Compose"
        exit 1
    fi

    if ! command -v node &> /dev/null; then
        log_error "Node.js 未安装，请先安装 Node.js"
        exit 1
    fi
}

# 准备环境
prepare_environment() {
    log_info "准备环境..."

    # 创建必要目录
    mkdir -p "$PROJECT_ROOT/data"
    mkdir -p "$PROJECT_ROOT/uploads"
    mkdir -p "$PROJECT_ROOT/logs"
    mkdir -p "$SCRIPT_DIR/logs/nginx"

    # 确保环境文件存在
    if [ ! -f "$SCRIPT_DIR/.env" ]; then
        cp "$SCRIPT_DIR/.env.production" "$SCRIPT_DIR/.env"
        log_info "已创建环境配置文件 .env"
    fi

    log_success "环境准备完成"
}

# 启动开发环境
start_dev() {
    log_info "启动开发环境..."

    cd "$PROJECT_ROOT"

    # 安装依赖
    log_info "安装依赖..."
    npm run install:all

    # 启动开发服务器
    log_info "启动开发服务器..."
    npm run dev &
    DEV_PID=$!

    # 等待服务启动
    log_info "等待服务启动..."
    sleep 10

    # 启动本地nginx代理（如果需要）
    cd "$SCRIPT_DIR"
    log_info "启动本地代理..."
    
    # 创建本地docker-compose配置
    cat > docker-compose.dev.yml << 'EOF'
version: '3.8'
services:
  nginx-dev:
    image: nginx:1.25-alpine
    container_name: qq-chat-nginx-dev
    ports:
      - "8080:80"
    volumes:
      - ./nginx/qq-chat.conf:/etc/nginx/conf.d/default.conf
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf
    networks:
      - qq-chat-dev
    extra_hosts:
      - "host.docker.internal:host-gateway"

networks:
  qq-chat-dev:
    driver: bridge
EOF

    # 修改nginx配置为开发模式
    sed 's/127.0.0.1:3000/host.docker.internal:3000/g' nginx/qq-chat.conf > nginx/qq-chat.dev.conf
    
    docker-compose -f docker-compose.dev.yml up -d

    log_success "开发环境启动完成！"
    echo
    log_info "访问地址:"
    log_info "  前端开发服务器: http://localhost:5173"
    log_info "  后端API: http://localhost:3000"
    log_info "  Nginx代理: http://localhost:8080"
    echo
    log_info "停止服务: Ctrl+C 或运行 $0 stop"

    # 等待用户中断
    trap "stop_dev; exit 0" INT TERM
    wait $DEV_PID
}

# 停止开发环境
stop_dev() {
    log_info "停止开发环境..."
    
    # 停止开发服务器
    if [ ! -z "${DEV_PID:-}" ]; then
        kill $DEV_PID 2>/dev/null || true
    fi
    
    # 停止nginx代理
    cd "$SCRIPT_DIR"
    docker-compose -f docker-compose.dev.yml down 2>/dev/null || true
    
    # 清理临时文件
    rm -f docker-compose.dev.yml nginx/qq-chat.dev.conf
    
    log_success "开发环境已停止"
}

# 启动本地生产环境
start_local() {
    log_info "启动本地生产环境..."

    cd "$PROJECT_ROOT"

    # 构建应用
    log_info "构建应用..."
    npm run install:all
    npm run build

    # 启动Docker服务
    cd "$SCRIPT_DIR"
    
    # 更新配置为本地模式
    cp .env.production .env.local
    sed -i.bak 's/your-domain.com/localhost/g' .env.local
    sed -i.bak 's/https:/http:/g' .env.local

    # 启动服务
    docker-compose --env-file .env.local up -d --build

    log_success "本地生产环境启动完成！"
    echo
    log_info "访问地址: http://localhost:8080"
    log_info "健康检查: http://localhost:8080/health"
    echo
    log_info "管理命令:"
    log_info "  查看日志: $0 logs"
    log_info "  查看状态: $0 status"
    log_info "  停止服务: $0 stop"
}

# 停止服务
stop_services() {
    log_info "停止服务..."

    cd "$SCRIPT_DIR"
    
    # 停止开发环境
    stop_dev 2>/dev/null || true
    
    # 停止生产环境
    docker-compose down 2>/dev/null || true
    docker-compose -f docker-compose.dev.yml down 2>/dev/null || true

    log_success "所有服务已停止"
}

# 重启服务
restart_services() {
    log_info "重启服务..."
    
    stop_services
    sleep 3
    start_local
}

# 查看日志
show_logs() {
    cd "$SCRIPT_DIR"
    
    if docker-compose ps | grep -q "Up"; then
        log_info "显示服务日志 (Ctrl+C 退出)..."
        docker-compose logs -f
    else
        log_warning "没有运行中的服务"
        
        # 显示最近的日志
        if [ -f "logs/nginx/qq_chat_access.log" ]; then
            log_info "Nginx访问日志:"
            tail -20 logs/nginx/qq_chat_access.log
        fi
        
        if [ -f "../logs/app.log" ]; then
            log_info "应用日志:"
            tail -20 ../logs/app.log
        fi
    fi
}

# 查看状态
show_status() {
    log_info "服务状态:"
    echo

    cd "$SCRIPT_DIR"
    
    # Docker容器状态
    if docker-compose ps 2>/dev/null | grep -q "qq-chat"; then
        log_info "Docker容器状态:"
        docker-compose ps
        echo
    fi

    # 端口监听状态
    log_info "端口监听状态:"
    ss -tuln | grep -E ':(80|443|3000|5173|8080)\s' || log_warning "没有找到相关端口"
    echo

    # 磁盘使用
    log_info "数据目录大小:"
    du -sh ../data ../uploads 2>/dev/null || log_info "数据目录为空"
    echo

    # 内存使用
    if command -v docker &> /dev/null; then
        log_info "Docker容器资源使用:"
        docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}" 2>/dev/null | grep qq-chat || log_info "没有运行中的容器"
    fi
}

# 运行测试
run_tests() {
    log_info "运行测试..."

    # 检查服务是否运行
    if ! ss -tuln | grep -q :8080; then
        log_error "服务未运行，请先启动服务"
        exit 1
    fi

    # 运行代理测试
    if [ -f "$SCRIPT_DIR/test-proxy.sh" ]; then
        "$SCRIPT_DIR/test-proxy.sh" localhost 8080
    else
        log_error "测试脚本不存在"
        exit 1
    fi
}

# 清理数据
clean_data() {
    log_warning "即将清理所有容器和数据"
    read -p "确定要继续吗？这将删除所有聊天数据！ (y/N): " -n 1 -r
    echo

    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        log_info "操作已取消"
        exit 0
    fi

    log_info "清理容器和数据..."

    cd "$SCRIPT_DIR"
    
    # 停止并删除容器
    docker-compose down -v --remove-orphans 2>/dev/null || true
    docker-compose -f docker-compose.dev.yml down -v --remove-orphans 2>/dev/null || true

    # 清理数据目录
    rm -rf ../data/* ../uploads/* logs/* 2>/dev/null || true

    # 清理Docker镜像（可选）
    read -p "是否也清理Docker镜像？ (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        docker image prune -f
        log_success "Docker镜像已清理"
    fi

    log_success "清理完成"
}

# 主函数
main() {
    check_dependencies
    prepare_environment

    case "${1:-dev}" in
        "dev")
            start_dev
            ;;
        "local")
            start_local
            ;;
        "stop")
            stop_services
            ;;
        "restart")
            restart_services
            ;;
        "logs")
            show_logs
            ;;
        "status")
            show_status
            ;;
        "test")
            run_tests
            ;;
        "clean")
            clean_data
            ;;
        *)
            show_usage
            exit 1
            ;;
    esac
}

# 检查帮助参数
if [[ "${1:-}" =~ ^(-h|--help|help)$ ]]; then
    show_usage
    exit 0
fi

# 执行主函数
main "$@"