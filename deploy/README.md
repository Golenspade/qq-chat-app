# QQ Chat App 部署指南

本目录包含QQ Chat App的生产环境部署配置，使用Nginx反向代理和Docker容器化部署。

## 🏗️ 架构概览

```
Internet → Nginx (80/443) → QQ Chat Backend (3000)
                          ↗ HTTP API
                          ↗ WebSocket (Socket.IO)
                          ↗ 文件上传/下载
                          ↗ 静态资源
```

## 📋 前置要求

- Docker >= 20.10
- Docker Compose >= 2.0
- 域名指向服务器IP
- 开放80和443端口

## 🚀 快速部署

### 1. 克隆项目并进入部署目录

```bash
git clone <your-repo>
cd qq-chat-app/deploy
```

### 2. 运行部署脚本

```bash
./deploy.sh your-domain.com your-email@example.com
```

部署脚本会自动：
- 检查系统依赖
- 创建必要目录
- 配置环境变量
- 构建应用
- 启动服务
- 获取SSL证书
- 设置自动续期

### 3. 验证部署

访问 `https://your-domain.com/health` 检查服务状态。

## 📁 文件结构

```
deploy/
├── nginx/
│   ├── qq-chat.conf      # Nginx站点配置
│   └── nginx.conf        # Nginx主配置
├── docker-compose.yml    # Docker编排配置
├── Dockerfile           # 应用容器配置
├── .env.production      # 环境变量模板
├── deploy.sh           # 自动部署脚本
└── README.md           # 本文档
```

## ⚙️ 配置说明

### 环境变量 (.env)

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `DOMAIN` | 应用域名 | your-domain.com |
| `JWT_SECRET` | JWT密钥 | 自动生成 |
| `SSL_EMAIL` | SSL证书邮箱 | - |
| `SMTP_*` | 邮件服务配置 | - |

### Nginx配置特性

- **HTTPS强制跳转**: HTTP自动重定向到HTTPS
- **WebSocket支持**: Socket.IO连接代理
- **文件上传优化**: 大文件上传处理
- **静态文件缓存**: 图片和文件缓存策略
- **安全头配置**: XSS、CSRF等安全防护
- **Gzip压缩**: 文本内容压缩
- **速率限制**: API和上传频率限制

## 🔧 管理命令

### 查看服务状态
```bash
docker-compose ps
```

### 查看日志
```bash
docker-compose logs -f
```

### 重启服务
```bash
docker-compose restart
```

### 停止服务
```bash
docker-compose down
```

### 更新应用
```bash
git pull
./deploy.sh your-domain.com your-email@example.com
```

## 🔒 SSL证书管理

### 手动续期
```bash
./renew-ssl.sh
```

### 自动续期
脚本会自动设置cron任务，每月1号凌晨2点执行续期。

### 检查证书状态
```bash
docker-compose run --rm certbot certificates
```

## 📊 监控和日志

### 应用日志
```bash
docker-compose logs qq-chat-app
```

### Nginx日志
```bash
tail -f logs/nginx/qq_chat_access.log
tail -f logs/nginx/qq_chat_error.log
```

### 健康检查
- 应用健康检查: `https://your-domain.com/health`
- Nginx状态: `docker-compose exec nginx nginx -t`

## 🔧 故障排除

### 常见问题

1. **SSL证书获取失败**
   - 检查域名DNS设置
   - 确保80端口可访问
   - 等待DNS传播（可能需要24小时）

2. **WebSocket连接失败**
   - 检查防火墙设置
   - 确认Nginx配置正确
   - 查看Nginx错误日志

3. **文件上传失败**
   - 检查文件大小限制（默认10MB）
   - 确认uploads目录权限
   - 查看应用日志

4. **数据库连接问题**
   - 检查data目录权限
   - 确认SQLite文件存在
   - 查看应用启动日志

### 调试模式

启用详细日志：
```bash
# 修改 .env 文件
LOG_LEVEL=debug

# 重启服务
docker-compose restart qq-chat-app
```

## 📁 数据备份

### 数据库备份
```bash
# 创建备份
cp ../data/chat.db ../data/chat.db.backup.$(date +%Y%m%d)

# 定期备份（添加到crontab）
0 2 * * * cp /path/to/qq-chat-app/data/chat.db /path/to/backup/chat.db.$(date +%Y%m%d)
```

### 文件备份
```bash
# 备份用户上传文件
tar -czf uploads.backup.$(date +%Y%m%d).tar.gz ../uploads/
```

## 🔄 升级指南

1. 停止服务
```bash
docker-compose down
```

2. 备份数据
```bash
cp ../data/chat.db ../data/chat.db.backup
```

3. 拉取新代码
```bash
git pull
```

4. 重新部署
```bash
./deploy.sh your-domain.com your-email@example.com
```

## 🛡️ 安全最佳实践

1. **定期更新密钥**
   - 定期更换JWT_SECRET
   - 使用强密码策略

2. **监控访问日志**
   - 定期检查访问日志
   - 监控异常访问模式

3. **防火墙配置**
   - 只开放必要端口（80, 443）
   - 限制SSH访问

4. **SSL配置**
   - 使用强加密套件
   - 启用HSTS

## 📞 技术支持

如遇到问题：
1. 查看日志文件
2. 检查GitHub Issues
3. 提交新的Issue并附上日志信息