#!/bin/bash

# SSL证书设置脚本
# 用于独立设置和管理Let's Encrypt SSL证书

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

# 显示使用说明
show_usage() {
    echo "SSL证书管理脚本"
    echo
    echo "使用方法:"
    echo "  $0 obtain <domain> <email>     # 获取新证书"
    echo "  $0 renew                       # 续期所有证书"
    echo "  $0 list                        # 列出所有证书"
    echo "  $0 revoke <domain>             # 撤销证书"
    echo "  $0 test <domain>               # 测试证书配置"
    echo
    echo "示例:"
    echo "  $0 obtain chat.example.com admin@example.com"
    echo "  $0 renew"
    echo "  $0 test chat.example.com"
}

# 检查Docker
check_docker() {
    if ! command -v docker &> /dev/null; then
        log_error "Docker 未安装"
        exit 1
    fi

    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose 未安装"
        exit 1
    fi
}

# 检查nginx是否运行
check_nginx() {
    if ! docker-compose ps nginx | grep -q "Up"; then
        log_error "Nginx容器未运行，请先启动服务: docker-compose up -d nginx"
        exit 1
    fi
}

# 获取证书
obtain_certificate() {
    local domain=$1
    local email=$2
    
    if [ -z "$domain" ] || [ -z "$email" ]; then
        log_error "域名和邮箱不能为空"
        show_usage
        exit 1
    fi
    
    log_info "为域名 $domain 获取SSL证书..."
    
    # 创建必要目录
    mkdir -p ssl certbot/www
    
    # 确保nginx在运行
    check_nginx
    
    # 测试域名解析
    log_info "测试域名解析..."
    if ! nslookup "$domain" &>/dev/null; then
        log_warning "域名解析可能有问题，继续尝试..."
    fi
    
    # 测试HTTP可访问性
    log_info "测试HTTP可访问性..."
    if curl -f "http://$domain/.well-known/acme-challenge/" &>/dev/null; then
        log_success "HTTP访问正常"
    else
        log_warning "HTTP访问测试失败，但继续尝试获取证书..."
    fi
    
    # 获取证书
    docker-compose run --rm certbot certonly \
        --webroot \
        --webroot-path=/var/www/certbot \
        --email "$email" \
        --agree-tos \
        --no-eff-email \
        --force-renewal \
        -d "$domain" \
        -d "www.$domain" || {
        log_error "证书获取失败"
        log_info "请检查："
        log_info "1. 域名DNS是否正确指向服务器"
        log_info "2. 防火墙是否开放80端口"
        log_info "3. nginx是否正确配置webroot"
        exit 1
    }
    
    # 重新加载nginx
    log_info "重新加载nginx配置..."
    docker-compose exec nginx nginx -s reload
    
    log_success "SSL证书获取成功！"
    
    # 测试HTTPS
    sleep 5
    if curl -f "https://$domain" &>/dev/null; then
        log_success "HTTPS访问测试成功"
    else
        log_warning "HTTPS访问测试失败，请检查配置"
    fi
}

# 续期证书
renew_certificates() {
    log_info "续期所有SSL证书..."
    
    docker-compose run --rm certbot renew || {
        log_error "证书续期失败"
        exit 1
    }
    
    # 重新加载nginx
    log_info "重新加载nginx配置..."
    docker-compose exec nginx nginx -s reload
    
    log_success "证书续期完成"
}

# 列出证书
list_certificates() {
    log_info "当前SSL证书列表："
    echo
    
    docker-compose run --rm certbot certificates
}

# 撤销证书
revoke_certificate() {
    local domain=$1
    
    if [ -z "$domain" ]; then
        log_error "请指定要撤销的域名"
        show_usage
        exit 1
    fi
    
    log_warning "即将撤销域名 $domain 的SSL证书"
    read -p "确定要继续吗？ (y/N): " -n 1 -r
    echo
    
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        log_info "操作已取消"
        exit 0
    fi
    
    docker-compose run --rm certbot revoke \
        --cert-path "/etc/letsencrypt/live/$domain/cert.pem" || {
        log_error "证书撤销失败"
        exit 1
    }
    
    log_success "证书撤销成功"
}

# 测试证书
test_certificate() {
    local domain=$1
    
    if [ -z "$domain" ]; then
        log_error "请指定要测试的域名"
        show_usage
        exit 1
    fi
    
    log_info "测试域名 $domain 的SSL证书..."
    
    # 测试SSL配置
    if command -v openssl &> /dev/null; then
        log_info "检查证书信息..."
        echo | openssl s_client -servername "$domain" -connect "$domain:443" 2>/dev/null | openssl x509 -noout -dates
        
        log_info "检查证书链..."
        echo | openssl s_client -servername "$domain" -connect "$domain:443" -verify_return_error 2>/dev/null && {
            log_success "证书链验证成功"
        } || {
            log_warning "证书链验证失败"
        }
    fi
    
    # 测试HTTPS访问
    log_info "测试HTTPS访问..."
    if curl -f "https://$domain/health" &>/dev/null; then
        log_success "HTTPS访问成功"
    else
        log_warning "HTTPS访问失败"
    fi
    
    # 检查证书评级（如果有网络连接）
    if command -v curl &> /dev/null; then
        log_info "在线SSL测试（可选）："
        log_info "https://www.ssllabs.com/ssltest/analyze.html?d=$domain"
    fi
}

# 主函数
main() {
    check_docker
    
    case "${1:-}" in
        "obtain")
            obtain_certificate "$2" "$3"
            ;;
        "renew")
            renew_certificates
            ;;
        "list")
            list_certificates
            ;;
        "revoke")
            revoke_certificate "$2"
            ;;
        "test")
            test_certificate "$2"
            ;;
        *)
            show_usage
            exit 1
            ;;
    esac
}

# 检查参数
if [ $# -eq 0 ]; then
    show_usage
    exit 1
fi

# 执行主函数
main "$@"