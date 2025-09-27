#!/bin/bash

# QQ Chat App 部署脚本
# 使用方法: ./deploy.sh [domain] [email]

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志函数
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

# 检查参数
if [ $# -lt 2 ]; then
    log_error "使用方法: $0 <domain> <email>"
    log_info "示例: $0 chat.example.com admin@example.com"
    exit 1
fi

DOMAIN=$1
EMAIL=$2
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

log_info "开始部署QQ Chat App到域名: $DOMAIN"
log_info "SSL证书邮箱: $EMAIL"

# 检查系统依赖
check_dependencies() {
    log_info "检查系统依赖..."
    
    if ! command -v docker &> /dev/null; then
        log_error "Docker 未安装，请先安装 Docker"
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose 未安装，请先安装 Docker Compose"
        exit 1
    fi
    
    log_success "系统依赖检查完成"
}

# 创建必要目录
create_directories() {
    log_info "创建必要目录..."
    
    mkdir -p "$SCRIPT_DIR/ssl"
    mkdir -p "$SCRIPT_DIR/certbot/www"
    mkdir -p "$SCRIPT_DIR/logs/nginx"
    mkdir -p "$PROJECT_ROOT/data"
    mkdir -p "$PROJECT_ROOT/uploads"
    mkdir -p "$PROJECT_ROOT/logs"
    
    log_success "目录创建完成"
}

# 配置环境文件
configure_env() {
    log_info "配置环境变量..."
    
    # 复制环境配置模板
    if [ ! -f "$SCRIPT_DIR/.env" ]; then
        cp "$SCRIPT_DIR/.env.production" "$SCRIPT_DIR/.env"
        log_warning "已创建 .env 文件，请检查并修改其中的配置"
    fi
    
    # 更新域名配置
    sed -i.bak "s/your-domain.com/$DOMAIN/g" "$SCRIPT_DIR/.env"
    sed -i.bak "s/your-email@example.com/$EMAIL/g" "$SCRIPT_DIR/.env"
    
    # 生成JWT密钥（如果未设置）
    if grep -q "your-super-secret-jwt-key" "$SCRIPT_DIR/.env"; then
        JWT_SECRET=$(openssl rand -base64 32)
        sed -i.bak "s/your-super-secret-jwt-key-at-least-32-characters-long/$JWT_SECRET/g" "$SCRIPT_DIR/.env"
        log_success "已生成JWT密钥"
    fi
    
    log_success "环境配置完成"
}

# 更新Nginx配置
update_nginx_config() {
    log_info "更新Nginx配置..."
    
    # 更新nginx配置中的域名
    sed -i.bak "s/your-domain.com/$DOMAIN/g" "$SCRIPT_DIR/nginx/qq-chat.conf"
    
    # 更新docker-compose中的域名和邮箱
    sed -i.bak "s/your-domain.com/$DOMAIN/g" "$SCRIPT_DIR/docker-compose.yml"
    sed -i.bak "s/your-email@example.com/$EMAIL/g" "$SCRIPT_DIR/docker-compose.yml"
    
    log_success "Nginx配置更新完成"
}

# 构建应用
build_app() {
    log_info "构建应用..."
    
    cd "$PROJECT_ROOT"
    
    # 安装依赖
    log_info "安装依赖..."
    npm run install:all
    
    # 运行测试
    log_info "运行测试..."
    npm run test || log_warning "测试失败，继续部署"
    
    # 构建应用
    log_info "构建应用..."
    npm run build
    
    log_success "应用构建完成"
}

# 启动服务
start_services() {
    log_info "启动服务..."
    
    cd "$SCRIPT_DIR"
    
    # 停止现有服务
    docker-compose down || true
    
    # 启动服务
    docker-compose up -d --build
    
    log_success "服务启动完成"
}

# 获取SSL证书
setup_ssl() {
    log_info "设置SSL证书..."
    
    cd "$SCRIPT_DIR"
    
    # 等待nginx启动
    sleep 10
    
    # 获取SSL证书
    docker-compose run --rm certbot certonly \
        --webroot \
        --webroot-path=/var/www/certbot \
        --email "$EMAIL" \
        --agree-tos \
        --no-eff-email \
        -d "$DOMAIN" \
        -d "www.$DOMAIN" || {
        log_warning "SSL证书获取失败，请检查域名DNS设置"
        log_info "可以稍后手动运行: docker-compose run --rm certbot ..."
    }
    
    # 重新加载nginx配置
    docker-compose exec nginx nginx -s reload || true
    
    log_success "SSL设置完成"
}

# 设置自动续期
setup_renewal() {
    log_info "设置SSL证书自动续期..."
    
    # 创建续期脚本
    cat > "$SCRIPT_DIR/renew-ssl.sh" << 'EOF'
#!/bin/bash
cd "$(dirname "$0")"
docker-compose run --rm certbot renew
docker-compose exec nginx nginx -s reload
EOF
    
    chmod +x "$SCRIPT_DIR/renew-ssl.sh"
    
    # 添加到crontab (每月1号凌晨2点执行)
    (crontab -l 2>/dev/null; echo "0 2 1 * * $SCRIPT_DIR/renew-ssl.sh") | crontab - || log_warning "无法设置自动续期，请手动添加cron任务"
    
    log_success "自动续期设置完成"
}

# 检查服务状态
check_status() {
    log_info "检查服务状态..."
    
    cd "$SCRIPT_DIR"
    
    # 等待服务启动
    sleep 30
    
    # 检查容器状态
    if docker-compose ps | grep -q "Up"; then
        log_success "服务运行正常"
    else
        log_error "服务启动失败"
        docker-compose logs
        exit 1
    fi
    
    # 检查健康状态
    if curl -f "http://localhost:3000/health" &>/dev/null; then
        log_success "应用健康检查通过"
    else
        log_warning "应用健康检查失败"
    fi
    
    # 检查HTTPS
    if curl -f "https://$DOMAIN/health" &>/dev/null; then
        log_success "HTTPS访问正常"
    else
        log_warning "HTTPS访问失败，请检查SSL证书"
    fi
}

# 显示部署信息
show_info() {
    log_success "QQ Chat App部署完成！"
    echo
    echo -e "${GREEN}应用信息:${NC}"
    echo "  域名: https://$DOMAIN"
    echo "  健康检查: https://$DOMAIN/health"
    echo
    echo -e "${GREEN}管理命令:${NC}"
    echo "  查看日志: cd $SCRIPT_DIR && docker-compose logs -f"
    echo "  重启服务: cd $SCRIPT_DIR && docker-compose restart"
    echo "  停止服务: cd $SCRIPT_DIR && docker-compose down"
    echo "  更新应用: ./deploy.sh $DOMAIN $EMAIL"
    echo
    echo -e "${GREEN}SSL证书:${NC}"
    echo "  续期脚本: $SCRIPT_DIR/renew-ssl.sh"
    echo "  自动续期: 每月1号凌晨2点"
    echo
    echo -e "${YELLOW}注意事项:${NC}"
    echo "  1. 请确保域名DNS已正确设置"
    echo "  2. 请检查防火墙设置，开放80和443端口"
    echo "  3. 请定期备份数据库文件: $PROJECT_ROOT/data/chat.db"
}

# 主函数
main() {
    check_dependencies
    create_directories
    configure_env
    update_nginx_config
    build_app
    start_services
    setup_ssl
    setup_renewal
    check_status
    show_info
}

# 执行主函数
main