# 课设演示部署指南

## 方案1: 本地演示 + 内网穿透（推荐）

### 适用场景
- 答辩现场演示
- 远程视频答辩
- 给老师/同学远程展示

### 快速开始（5分钟）

#### 步骤1: 启动本地应用

```bash
# 1. 安装依赖（首次运行）
npm run install:all

# 2. 启动服务
npm run dev

# 服务将运行在:
# - 后端: http://localhost:3000
# - 前端: http://localhost:5173
```

#### 步骤2: 使用内网穿透（三选一）

##### 选项A: Cloudflare Tunnel（最推荐）

```bash
# 1. 下载 cloudflared
# macOS
brew install cloudflare/cloudflare/cloudflared

# Windows
# 从 https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/install-and-setup/installation/
# 下载并安装

# Linux
wget https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
sudo mv cloudflared-linux-amd64 /usr/local/bin/cloudflared
sudo chmod +x /usr/local/bin/cloudflared

# 2. 启动隧道
cloudflared tunnel --url http://localhost:3000

# 会输出一个公网URL，例如：
# https://abc-def-ghi.trycloudflare.com
```

**优势**：
- 无需注册
- 无限流量
- 支持WebSocket
- HTTPS自动配置

##### 选项B: ngrok（备选）

```bash
# 1. 注册账号（免费）
# https://ngrok.com/

# 2. 下载并安装 ngrok
# https://ngrok.com/download

# 3. 配置 authtoken
ngrok config add-authtoken YOUR_TOKEN

# 4. 启动隧道
ngrok http 3000

# 会输出：
# Forwarding: https://xxxx.ngrok.io -> http://localhost:3000
```

**限制**：
- 免费版URL每次重启会变
- 有连接数限制

##### 选项C: localtunnel（最简单）

```bash
# 1. 安装
npm install -g localtunnel

# 2. 启动隧道
lt --port 3000 --subdomain qq-chat-demo

# 输出：
# your url is: https://qq-chat-demo.loca.lt
```

#### 步骤3: 配置前端连接

修改前端配置连接到公网URL：

```bash
# 临时设置环境变量启动前端
VITE_API_URL=https://your-tunnel-url.com/api npm run dev:client
```

或者修改 `packages/client/src/renderer/utils/socket.ts` 第19行：
```typescript
// 临时改为你的tunnel URL
this.socket = io('https://your-tunnel-url.com', {
```

#### 步骤4: 打开Electron应用

```bash
npm run electron
```

### 演示准备清单

- [ ] 本地服务正常启动
- [ ] 内网穿透隧道建立
- [ ] 前端可以连接后端
- [ ] 准备几个测试账号
- [ ] 测试所有核心功能

---

## 方案2: 免费云平台（长期可访问）

### Railway 部署（推荐用于长期演示）

#### 准备工作
1. 注册 Railway 账号：https://railway.app/
2. GitHub账号（用于部署）

#### 部署步骤

```bash
# 1. 安装 Railway CLI
npm install -g @railway/cli

# 2. 登录
railway login

# 3. 创建项目
railway init

# 4. 添加环境变量
railway variables set NODE_ENV=production
railway variables set JWT_SECRET=$(openssl rand -base64 32)
railway variables set PORT=3000

# 5. 部署
railway up

# 6. 获取域名
railway domain
```

#### 使用Web界面部署（更简单）

1. 登录 https://railway.app/
2. 点击 "New Project"
3. 选择 "Deploy from GitHub repo"
4. 选择你的仓库
5. Railway自动检测Dockerfile并部署
6. 在Settings中设置环境变量
7. 获取生成的域名

**成本**：
- 免费额度：$5/月（足够课设演示）
- 超出后按使用量计费

---

## 方案3: 本地演示（无需公网）

### 适用场景
- 现场答辩
- 老师到现场检查

### 演示方式

#### 方式1: Electron桌面应用

```bash
# 启动服务
npm run dev

# 另一个终端启动Electron
npm run electron
```

#### 方式2: 多设备演示

```bash
# 1. 启动服务
npm run dev

# 2. 查看本机IP
# macOS/Linux
ifconfig | grep "inet "
# Windows
ipconfig

# 3. 配置前端连接本地IP
# 修改 packages/client/src/renderer/utils/socket.ts
# 将 localhost 改为你的本机IP，如 192.168.1.100

# 4. 手机/平板访问（同一WiFi）
http://192.168.1.100:5173
```

---

## 方案4: Docker本地部署（接近生产环境）

### 演示完整部署流程

```bash
cd deploy

# 本地Docker部署
./quick-start.sh local

# 访问
open http://localhost:8080
```

这个方案可以展示你的生产环境部署能力。

---

## 演示技巧

### 1. 准备演示数据

```bash
# 运行数据库seed脚本
npm run db:seed --workspace=packages/server
```

创建测试账号：
- 用户1: demo1 / 123456
- 用户2: demo2 / 123456
- 用户3: demo3 / 123456

### 2. 演示流程建议

1. **展示架构图**
   - 前端：Electron + Vue 3
   - 后端：Node.js + Express
   - 实时通信：Socket.IO
   - 数据库：SQLite

2. **核心功能演示**
   - 用户注册/登录
   - 添加好友
   - 私聊（文本、图片、文件）
   - 群聊
   - 在线状态
   - 实时消息推送

3. **技术亮点**
   - 实时双向通信
   - JWT身份认证
   - 文件上传
   - 消息已读状态
   - 正在输入提示

### 3. 常见问题应对

**Q: 演示时网络不稳定怎么办？**
A: 使用本地演示（方案3），不依赖网络

**Q: 如何证明是实时通信？**
A: 同时打开两个客户端（或用手机），展示即时消息同步

**Q: 如何展示代码质量？**
A: 运行测试：`npm run test`

---

## 快速故障排查

### 问题1: 端口被占用
```bash
# 查找占用端口的进程
# macOS/Linux
lsof -ti:3000 | xargs kill -9
lsof -ti:5173 | xargs kill -9

# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

### 问题2: 数据库错误
```bash
# 重新初始化数据库
rm -rf packages/server/database/chat.db
npm run dev:server
```

### 问题3: Socket连接失败
检查：
1. 后端是否启动（http://localhost:3000/health）
2. 前端配置的URL是否正确
3. CORS配置是否包含前端URL

---

## 推荐配置（按场景）

| 演示场景 | 推荐方案 | 准备时间 | 成本 |
|---------|---------|---------|------|
| 现场答辩（有网） | 方案1: 内网穿透 | 5分钟 | 免费 |
| 现场答辩（无网） | 方案3: 本地演示 | 2分钟 | 免费 |
| 远程答辩 | 方案1: 内网穿透 | 5分钟 | 免费 |
| 提前部署（长期） | 方案2: Railway | 15分钟 | 免费 |
| 展示运维能力 | 方案4: Docker | 10分钟 | 免费 |

---

## 课设答辩准备清单

### 技术文档
- [x] README.md - 项目说明
- [x] docs/API.md - API文档
- [x] CLAUDE.md - 架构说明
- [x] 本文档 - 部署指南

### 演示环境
- [ ] 服务正常启动
- [ ] 测试账号准备
- [ ] 测试数据准备
- [ ] 备用方案准备

### 展示材料
- [ ] 架构图/系统设计图
- [ ] 功能演示PPT
- [ ] 关键代码片段
- [ ] 测试覆盖率报告

### 技术问答准备
- [ ] WebSocket vs HTTP轮询的优势
- [ ] JWT认证流程
- [ ] 数据库设计思路
- [ ] 如何保证消息实时性
- [ ] 如何扩展到分布式部署

---

## 联系支持

如遇问题，可以：
1. 查看项目文档：README.md
2. 查看API文档：docs/API.md
3. 运行健康检查：`curl http://localhost:3000/health`
