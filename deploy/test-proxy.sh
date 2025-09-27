#!/bin/bash

# Nginx反向代理配置测试脚本
# 用于验证各种代理配置是否正常工作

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
    echo -e "${GREEN}[✓]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[⚠]${NC} $1"
}

log_error() {
    echo -e "${RED}[✗]${NC} $1"
}

# 配置变量
DOMAIN=${1:-localhost}
HTTP_PORT=${2:-8080}
HTTPS_PORT=${3:-443}
BACKEND_PORT=${4:-3000}

# 测试结果统计
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# 测试函数
run_test() {
    local test_name="$1"
    local test_command="$2"
    local expected_result="${3:-0}"
    
    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    
    log_info "测试: $test_name"
    
    if eval "$test_command" &>/dev/null; then
        local result=0
    else
        local result=1
    fi
    
    if [ "$result" -eq "$expected_result" ]; then
        log_success "$test_name - 通过"
        PASSED_TESTS=$((PASSED_TESTS + 1))
        return 0
    else
        log_error "$test_name - 失败"
        FAILED_TESTS=$((FAILED_TESTS + 1))
        return 1
    fi
}

# 检查服务状态
check_services() {
    log_info "=== 检查服务状态 ==="
    
    # 检查Docker服务
    run_test "Docker运行状态" "docker info"
    run_test "Docker Compose可用性" "docker-compose --version"
    
    # 检查容器状态
    if docker-compose ps &>/dev/null; then
        run_test "QQ Chat应用容器" "docker-compose ps qq-chat-app | grep -q Up"
        run_test "Nginx容器" "docker-compose ps nginx | grep -q Up"
    else
        log_warning "Docker Compose服务未启动，跳过容器检查"
    fi
    
    # 检查端口监听
    run_test "后端服务端口($BACKEND_PORT)" "ss -tuln | grep -q :$BACKEND_PORT"
    run_test "HTTP端口(80)" "ss -tuln | grep -q :80"
    
    if [ "$HTTPS_PORT" -eq 443 ]; then
        run_test "HTTPS端口(443)" "ss -tuln | grep -q :443"
    fi
}

# 测试HTTP连接
test_http() {
    log_info "=== 测试HTTP连接 ==="
    
    local base_url="http://$DOMAIN"
    if [ "$DOMAIN" = "localhost" ] && [ "$HTTP_PORT" != "80" ]; then
        base_url="http://$DOMAIN:$HTTP_PORT"
    fi
    
    # 测试基本HTTP连接
    run_test "HTTP基本连接" "curl -f -s --max-time 10 $base_url"
    
    # 测试健康检查端点
    run_test "健康检查端点" "curl -f -s --max-time 10 $base_url/health"
    
    # 测试API端点
    run_test "API端点可访问" "curl -f -s --max-time 10 $base_url/api/"
    
    # 如果不是localhost，测试HTTPS重定向
    if [ "$DOMAIN" != "localhost" ]; then
        run_test "HTTP到HTTPS重定向" "curl -s --max-time 10 -o /dev/null -w '%{http_code}' $base_url | grep -q '^30[12]$'"
    fi
}

# 测试HTTPS连接
test_https() {
    if [ "$DOMAIN" = "localhost" ]; then
        log_info "=== 跳过HTTPS测试 (localhost) ==="
        return
    fi
    
    log_info "=== 测试HTTPS连接 ==="
    
    local base_url="https://$DOMAIN"
    
    # 测试HTTPS基本连接
    run_test "HTTPS基本连接" "curl -f -s --max-time 10 $base_url"
    
    # 测试SSL证书
    run_test "SSL证书有效性" "echo | openssl s_client -servername $DOMAIN -connect $DOMAIN:443 -verify_return_error 2>/dev/null"
    
    # 测试HTTPS健康检查
    run_test "HTTPS健康检查" "curl -f -s --max-time 10 $base_url/health"
    
    # 测试SSL安全头
    run_test "HSTS头存在" "curl -s -I --max-time 10 $base_url | grep -i 'strict-transport-security'"
    run_test "X-Frame-Options头" "curl -s -I --max-time 10 $base_url | grep -i 'x-frame-options'"
}

# 测试WebSocket连接
test_websocket() {
    log_info "=== 测试WebSocket连接 ==="
    
    local ws_url="ws://$DOMAIN"
    local wss_url="wss://$DOMAIN"
    
    if [ "$DOMAIN" = "localhost" ]; then
        if [ "$HTTP_PORT" != "80" ]; then
            ws_url="ws://$DOMAIN:$HTTP_PORT"
        fi
    fi
    
    # 测试WebSocket握手（通过HTTP Upgrade）
    run_test "WebSocket握手支持" "curl -s --max-time 10 -H 'Connection: Upgrade' -H 'Upgrade: websocket' -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' $ws_url/socket.io/"
    
    if [ "$DOMAIN" != "localhost" ]; then
        run_test "WSS (安全WebSocket)" "curl -s --max-time 10 -H 'Connection: Upgrade' -H 'Upgrade: websocket' -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' $wss_url/socket.io/"
    fi
}

# 测试API路由
test_api_routes() {
    log_info "=== 测试API路由 ==="
    
    local base_url="http://$DOMAIN"
    if [ "$DOMAIN" = "localhost" ] && [ "$HTTP_PORT" != "80" ]; then
        base_url="http://$DOMAIN:$HTTP_PORT"
    elif [ "$DOMAIN" != "localhost" ]; then
        base_url="https://$DOMAIN"
    fi
    
    # 测试认证相关路由
    run_test "认证路由" "curl -f -s --max-time 10 $base_url/api/auth/"
    
    # 测试用户路由
    run_test "用户路由" "curl -s --max-time 10 -o /dev/null -w '%{http_code}' $base_url/api/user/ | grep -q '^[45][0-9][0-9]$'"
    
    # 测试消息路由
    run_test "消息路由" "curl -s --max-time 10 -o /dev/null -w '%{http_code}' $base_url/api/message/ | grep -q '^[45][0-9][0-9]$'"
}

# 测试文件上传
test_file_upload() {
    log_info "=== 测试文件上传配置 ==="
    
    local base_url="http://$DOMAIN"
    if [ "$DOMAIN" = "localhost" ] && [ "$HTTP_PORT" != "80" ]; then
        base_url="http://$DOMAIN:$HTTP_PORT"
    elif [ "$DOMAIN" != "localhost" ]; then
        base_url="https://$DOMAIN"
    fi
    
    # 创建测试文件
    echo "test content" > /tmp/test_upload.txt
    
    # 测试上传端点（预期会返回401未授权，但路由应该可达）
    run_test "上传路由可达性" "curl -s --max-time 10 -o /dev/null -w '%{http_code}' -F 'file=@/tmp/test_upload.txt' $base_url/api/upload/ | grep -q '^[45][0-9][0-9]$'"
    
    # 清理测试文件
    rm -f /tmp/test_upload.txt
}

# 测试静态文件服务
test_static_files() {
    log_info "=== 测试静态文件服务 ==="
    
    local base_url="http://$DOMAIN"
    if [ "$DOMAIN" = "localhost" ] && [ "$HTTP_PORT" != "80" ]; then
        base_url="http://$DOMAIN:$HTTP_PORT"
    elif [ "$DOMAIN" != "localhost" ]; then
        base_url="https://$DOMAIN"
    fi
    
    # 测试uploads目录访问（可能返回403或404，但不应该是502/503）
    run_test "静态文件目录" "curl -s --max-time 10 -o /dev/null -w '%{http_code}' $base_url/uploads/ | grep -q -v '^50[23]$'"
}

# 测试安全配置
test_security() {
    if [ "$DOMAIN" = "localhost" ]; then
        log_info "=== 跳过安全测试 (localhost) ==="
        return
    fi
    
    log_info "=== 测试安全配置 ==="
    
    local base_url="https://$DOMAIN"
    
    # 测试安全头
    run_test "X-Content-Type-Options" "curl -s -I --max-time 10 $base_url | grep -i 'x-content-type-options'"
    run_test "X-XSS-Protection" "curl -s -I --max-time 10 $base_url | grep -i 'x-xss-protection'"
    run_test "Referrer-Policy" "curl -s -I --max-time 10 $base_url | grep -i 'referrer-policy'"
    
    # 测试TLS配置
    if command -v openssl &> /dev/null; then
        run_test "TLS 1.2/1.3支持" "echo | openssl s_client -servername $DOMAIN -connect $DOMAIN:443 -tls1_2 2>/dev/null | grep -q 'Protocol.*TLS'"
    fi
}

# 性能测试
test_performance() {
    log_info "=== 测试性能配置 ==="
    
    local base_url="http://$DOMAIN"
    if [ "$DOMAIN" = "localhost" ] && [ "$HTTP_PORT" != "80" ]; then
        base_url="http://$DOMAIN:$HTTP_PORT"
    elif [ "$DOMAIN" != "localhost" ]; then
        base_url="https://$DOMAIN"
    fi
    
    # 测试Gzip压缩
    run_test "Gzip压缩支持" "curl -s -H 'Accept-Encoding: gzip' --max-time 10 -I $base_url | grep -i 'content-encoding.*gzip'"
    
    # 测试Keep-Alive
    run_test "Keep-Alive支持" "curl -s --max-time 10 -I $base_url | grep -i 'connection.*keep-alive'"
}

# 测试配置语法
test_nginx_config() {
    log_info "=== 测试Nginx配置 ==="
    
    if docker-compose ps nginx | grep -q "Up"; then
        run_test "Nginx配置语法" "docker-compose exec nginx nginx -t"
        run_test "Nginx重载测试" "docker-compose exec nginx nginx -s reload"
    else
        log_warning "Nginx容器未运行，跳过配置测试"
    fi
}

# 显示测试结果统计
show_summary() {
    echo
    log_info "=== 测试结果统计 ==="
    echo -e "总测试数: $TOTAL_TESTS"
    echo -e "${GREEN}通过: $PASSED_TESTS${NC}"
    echo -e "${RED}失败: $FAILED_TESTS${NC}"
    
    if [ "$FAILED_TESTS" -eq 0 ]; then
        log_success "所有测试通过！🎉"
        echo
        log_info "反向代理配置正常工作"
        if [ "$DOMAIN" != "localhost" ]; then
            log_info "应用访问地址: https://$DOMAIN"
        else
            log_info "应用访问地址: http://$DOMAIN:$HTTP_PORT"
        fi
    else
        log_error "有 $FAILED_TESTS 个测试失败"
        echo
        log_info "请检查："
        log_info "1. 服务是否正常运行"
        log_info "2. 网络连接是否正常"
        log_info "3. 防火墙设置是否正确"
        log_info "4. DNS解析是否正确（非localhost）"
        log_info "5. SSL证书是否有效（HTTPS）"
    fi
    
    # 返回适当的退出码
    [ "$FAILED_TESTS" -eq 0 ]
}

# 显示使用说明
show_usage() {
    echo "Nginx反向代理测试脚本"
    echo
    echo "使用方法:"
    echo "  $0 [domain] [http_port] [https_port] [backend_port]"
    echo
    echo "参数:"
    echo "  domain       测试域名 (默认: localhost)"
    echo "  http_port    HTTP端口 (默认: 8080)"
    echo "  https_port   HTTPS端口 (默认: 443)"
    echo "  backend_port 后端端口 (默认: 3000)"
    echo
    echo "示例:"
    echo "  $0                                    # 测试localhost:8080"
    echo "  $0 chat.example.com                  # 测试生产环境"
    echo "  $0 localhost 3000                    # 直接测试后端"
}

# 主函数
main() {
    echo -e "${BLUE}QQ Chat App - Nginx反向代理测试${NC}"
    echo -e "测试目标: $DOMAIN"
    echo -e "HTTP端口: $HTTP_PORT"
    echo -e "HTTPS端口: $HTTPS_PORT"
    echo -e "后端端口: $BACKEND_PORT"
    echo

    # 运行所有测试
    check_services
    test_nginx_config
    test_http
    test_https
    test_websocket
    test_api_routes
    test_file_upload
    test_static_files
    test_security
    test_performance
    
    # 显示结果
    show_summary
}

# 检查帮助参数
if [[ "${1:-}" =~ ^(-h|--help|help)$ ]]; then
    show_usage
    exit 0
fi

# 执行主函数
main