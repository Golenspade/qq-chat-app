import express from 'express'
import { createServer } from 'http'
import { Server } from 'socket.io'
import cors from 'cors'
import helmet from 'helmet'
import dotenv from 'dotenv'
import path from 'path'

import { initDatabase } from './database/init'
import { setupSocketHandlers } from './socket'
import { logger } from './utils/logger'
import { errorHandler, notFoundHandler } from './middleware/errorHandler'
import authRoutes from './routes/auth'
import userRoutes from './routes/user'
import messageRoutes from './routes/message'
import friendRoutes from './routes/friend'
import groupRoutes from './routes/group'
import groupManagementRoutes from './routes/groupManagement'
import uploadRoutes from './routes/upload'

// 加载环境变量
dotenv.config()

const app = express()
const server = createServer(app)
// CORS配置：支持多个源（开发环境、生产环境、代理环境）
const getAllowedOrigins = () => {
  const origins = [
    process.env.CLIENT_URL || 'http://localhost:5173', // 开发环境
    'http://localhost:8080', // 本地代理测试
  ]
  
  if (process.env.NODE_ENV === 'production') {
    // 生产环境添加HTTPS域名
    const prodDomain = process.env.CLIENT_URL?.replace('http://', 'https://') || 'https://your-domain.com'
    origins.push(prodDomain)
    origins.push(prodDomain.replace('https://', 'https://www.'))
  }
  
  return origins
}

const io = new Server(server, {
  cors: {
    origin: getAllowedOrigins(),
    methods: ['GET', 'POST'],
    credentials: true,
  },
})

const PORT = process.env.PORT || 3000
// 将 io 挂载到 app，方便在各路由中通过 req.app.get('io') 访问并广播
app.set('io', io)


// 中间件
app.use(helmet({
  // 允许跨源资源（图片、文件）被其他源页面引用，否则会被浏览器以 NotSameOrigin 拦截
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}))
app.use(
  cors({
    origin: getAllowedOrigins(),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
)
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(logger.requestLogger())

// 静态文件服务
app.use('/uploads', express.static(path.join(__dirname, '../uploads')))

// 路由
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/messages', messageRoutes)
app.use('/api/friends', friendRoutes)
app.use('/api/groups', groupRoutes)
app.use('/api/group-management', groupManagementRoutes)
app.use('/api/upload', uploadRoutes)

// 健康检查
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// 404 处理
app.use(notFoundHandler)

// 错误处理
app.use(errorHandler)

// Socket.IO 处理
setupSocketHandlers(io)

// 启动服务器
async function startServer() {
  try {
    // 初始化数据库
    await initDatabase()
    logger.info('✅ Database initialized')

    // 启动服务器
    server.listen(PORT, () => {
      logger.info(`🚀 Server running on port ${PORT}`)
      logger.info(`📡 Socket.IO server ready`)
      logger.info(`🌐 Client URL: ${process.env.CLIENT_URL || 'http://localhost:5173'}`)
    })
  } catch (error) {
    logger.error('❌ Failed to start server:', error)
    process.exit(1)
  }
}

// 优雅关闭
process.on('SIGTERM', () => {
  logger.info('🛑 SIGTERM received, shutting down gracefully')
  server.close(() => {
    logger.info('✅ Server closed')
    process.exit(0)
  })
})

process.on('SIGINT', () => {
  logger.info('🛑 SIGINT received, shutting down gracefully')
  server.close(() => {
    logger.info('✅ Server closed')
    process.exit(0)
  })
})

startServer()
