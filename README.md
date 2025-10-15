# QQ Chat Application

一个基于 Electron + Vue 3 + Node.js 的现代化聊天应用，仿QQ界面设计。

---

## 📖 快速导航

### 🎯 我想...

| 需求 | 查看 | 时间 |
|------|------|------|
| **30秒启动应用** | [`scripts/start-demo.sh`](scripts/start-demo.sh) | 30秒 |
| **准备答辩/演示** | [`docs/演示文档/简易部署指南.md`](docs/演示文档/简易部署指南.md) | 15分钟 |
| **给老师看说明** | [`docs/演示文档/给老师的使用说明.txt`](docs/演示文档/给老师的使用说明.txt) | 3分钟 |
| **了解项目架构** | [`docs/技术文档/CLAUDE.md`](docs/技术文档/CLAUDE.md) | 20分钟 |
| **查看API文档** | [`docs/API.md`](docs/API.md) | 按需 |

### 📂 文档分类

```
docs/
├── 演示文档/          ⭐ 答辩必看
│   ├── 快速开始.txt              30秒上手
│   ├── 给老师的使用说明.txt       直接给老师
│   ├── 简易部署指南.md           完整演示指南
│   └── DEMO-DEPLOYMENT.md       详细部署方案
│
├── 技术文档/          🔧 深入了解
│   ├── CLAUDE.md                 项目架构
│   ├── deployment-test-result.md 测试报告
│   └── 部署文件说明.md           文档索引
│
└── API.md            📡 接口文档

scripts/              ⚡ 一键启动
├── start-demo.sh     启动服务
└── stop-demo.sh      停止服务
```

### 🚀 快速开始

```bash
# 一键启动（推荐）
./scripts/start-demo.sh

# 或手动启动
npm run dev              # 开发模式
npm run electron         # 桌面应用
```

---

## 🚀 技术栈

### 前端

- Electron + Electron Builder（桌面打包）
- Vite（开发与构建）
- Vue 3 + TypeScript
- Pinia（状态管理）
- Tailwind CSS + shadcn-vue（UI 组件）
- Socket.IO Client（实时通信）
- Vitest + Vue Test Utils（单元测试）

### 后端

- Node.js + Express + TypeScript
- Socket.IO（双向实时）
- SQLite（轻量数据库）
- JWT（认证）
- Jest + Supertest（单元/接口测试）

## 📁 项目结构

```
qq-chat-app/
├── packages/
│   ├── client/              # Electron + Vue客户端
│   │   ├── src/
│   │   │   ├── main/       # Electron主进程
│   │   │   ├── preload/    # 预加载脚本
│   │   │   └── renderer/   # Vue渲染进程
│   │   │       ├── components/  # 组件
│   │   │       │   ├── ui/     # shadcn-vue组件
│   │   │       │   ├── chat/   # 聊天组件
│   │   │       │   ├── contact/# 联系人组件
│   │   │       │   └── layout/ # 布局组件
│   │   │       ├── views/      # 页面组件
│   │   │       ├── stores/     # 状态管理
│   │   │       └── utils/      # 工具函数
│   │   └── package.json
│   ├── server/             # Node.js服务器
│   │   ├── src/
│   │   │   ├── routes/     # API路由
│   │   │   ├── models/     # 数据模型
│   │   │   ├── services/   # 业务逻辑
│   │   │   ├── socket/     # Socket.IO处理
│   │   │   └── database/   # 数据库相关
│   │   └── package.json
│   └── shared/             # 共享类型定义
└── docs/                   # 项目文档
```

## 🛠️ 开发环境搭建

### 前置要求

- Node.js >= 18.0.0
- npm >= 8.0.0 或 pnpm >= 7.0.0

### 安装依赖

```bash
# 克隆项目
git clone <repository-url>
cd qq-chat-app

# 安装根依赖
npm install

# 安装所有包的依赖
npm run install:all
```

### 环境配置

- Server（packages/server）
  - 复制并修改 .env：

```bash
cp packages/server/.env.example packages/server/.env
```

  - 常用项：
    - PORT=3000（默认）
    - CLIENT_URL=http://localhost:5173（Vite 渲染进程）
    - SERVER_URL=http://localhost:3000（用于文件访问 URL 生成与 CORS）
    - JWT_SECRET=...（生产环境请自行配置）
- Client（packages/client）
  - API 请求地址通过环境变量 `VITE_API_URL` 进行配置，方便跨网络调试。
  - **默认值**: `http://localhost:3001/api`
  - **启动示例**: `VITE_API_URL=http://<your-server-ip>:3001/api npm run dev:client`

### 启动开发服务器

```bash
# 同时启动前端和后端开发服务器
npm run dev

# 或者分别启动
npm run dev:server  # 启动后端服务器
npm run dev:client  # 启动前端开发服务器
```

### 启动Electron应用

```bash
npm run electron
```

## 📋 功能特性

### 已实现功能

- [x] 用户注册/登录（JWT认证、密码加密）
- [x] 好友管理（添加、删除、搜索、分组）
- [x] 实时聊天（文本消息、已读状态、正在输入）
- [x] 群组聊天（创建群组、成员管理、权限控制）
- [x] 消息历史记录（分页加载、会话管理）
- [x] 用户状态（在线/离线/忙碌）
- [x] 文件传输（图片/文件：上传→消息发送→展示）
- [x] HTTP 发消息后自动广播（message:receive）
- [x] 消息撤回与转发（API 已实现）
- [x] 聊天记录搜索（基础版）

### 部分实现功能（有占位符）

- 消息通知（基础实现，需完善）
- 错误提示系统（基础实现，需统一化）
- 好友状态同步（部分实现，需完善）
- 表情包系统（基础 Unicode 表情）

### 计划功能

- [ ] 语音通话
- [ ] 视频通话
- [ ] 主题切换
- [ ] 多语言支持
- [ ] 桌面通知与系统级消息提醒
- [ ] 文件上传进度/取消/重试

## 🗄️ 数据库设计

### 用户表 (users)

- id: 主键
- username: 用户名（唯一）
- password: 密码（加密）
- nickname: 昵称
- avatar: 头像URL
- status: 用户状态
- created_at: 创建时间

### 好友关系表 (friendships)

- id: 主键
- user_id: 用户ID
- friend_id: 好友ID
- status: 关系状态（待确认/已同意）
- created_at: 创建时间

### 消息表 (messages)

- id: 主键
- from_user_id: 发送者ID
- to_user_id: 接收者ID（私聊）
- group_id: 群组ID（群聊）
- content: 消息内容
- message_type: 消息类型
- created_at: 创建时间

## 🔧 开发指南

### 添加新组件

1. 在 `packages/client/src/renderer/components/` 下创建组件
2. 使用 shadcn-vue 的基础组件
3. 遵循组件命名规范

### 添加新API

1. 在 `packages/server/src/routes/` 下创建路由文件
2. 在 `packages/shared/types.ts` 中定义类型
3. 更新客户端的API调用

### Socket.IO 事件

主要事件与载荷说明见 `docs/API.md` 的 Socket.IO 章节；`packages/shared/types.ts` 提供了部分类型定义，实际以运行时事件为准。

## 📦 构建和部署

### 本地开发

```bash
# 启动开发环境（前后端同时启动）
npm run dev

# 单独启动后端服务
npm run dev:server

# 单独启动前端开发
npm run dev:client

# 启动Electron开发环境
npm run electron
```

### 构建应用

```bash
# 构建所有包
npm run build

# 构建Electron应用
npm run electron:build
```

### 生产环境部署

#### 🚀 快速部署（推荐）

使用自动化部署脚本，一键部署到生产环境：

```bash
cd deploy
./deploy.sh your-domain.com your-email@example.com
```

部署脚本会自动完成：
- ✅ 安装和配置 Docker 容器
- ✅ 设置 Nginx 反向代理
- ✅ 获取 Let's Encrypt SSL 证书
- ✅ 配置 HTTPS 自动重定向
- ✅ 设置文件上传和静态资源服务
- ✅ 配置 WebSocket 代理
- ✅ 启用安全头和速率限制

#### 🔧 手动部署步骤

1. **准备服务器环境**
```bash
# 安装 Docker 和 Docker Compose
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh

# 克隆项目
git clone <your-repo>
cd qq-chat-app
```

2. **配置环境变量**
```bash
cd deploy
cp .env.production .env
# 编辑 .env 文件，设置域名、密钥等配置
```

3. **启动服务**
```bash
# 构建和启动所有服务
docker-compose up -d --build

# 获取 SSL 证书
./ssl-setup.sh obtain your-domain.com your-email@example.com
```

#### 🧪 本地测试部署

测试生产环境配置：

```bash
cd deploy
./quick-start.sh local
```

访问 `http://localhost:8080` 测试应用。

#### 📊 部署验证

运行自动化测试验证部署状态：

```bash
cd deploy
./test-proxy.sh your-domain.com
```

### 部署架构

```
Internet → Nginx (443/80) → QQ Chat App (3000)
                          ↗ API Routes (/api/*)
                          ↗ WebSocket (/socket.io/*)
                          ↗ File Upload (/api/upload/*)
                          ↗ Static Files (/uploads/*)
```

### 打包分发

```bash
# 构建 Electron 应用（使用 electron-builder）
npm run electron:build
# 产物目录：packages/client/dist-electron（渲染资源）与项目根的打包产物（安装包）
```

### 部署管理命令

```bash
# 查看服务状态
cd deploy && ./quick-start.sh status

# 查看日志
cd deploy && ./quick-start.sh logs

# 重启服务
cd deploy && ./quick-start.sh restart

# 停止服务
cd deploy && ./quick-start.sh stop

# SSL 证书续期
cd deploy && ./ssl-setup.sh renew
```

详细的部署说明请参考 [deploy/README.md](deploy/README.md)。

## 🤝 贡献指南

1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开 Pull Request

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情。

## 🙏 致谢

- [Electron](https://electronjs.org/)
- [Vue.js](https://vuejs.org/)
- [shadcn-vue](https://www.shadcn-vue.com/)
- [Socket.IO](https://socket.io/)
- [Tailwind CSS](https://tailwindcss.com/)
