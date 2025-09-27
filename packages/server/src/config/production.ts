import { logger } from '../utils/logger'

export interface ProductionConfig {
  port: number
  host: string
  cors: {
    origin: string[]
    credentials: boolean
  }
  jwt: {
    secret: string
    expiresIn: string
    refreshExpiresIn: string
  }
  database: {
    path: string
    backupPath: string
    maxConnections: number
  }
  upload: {
    maxFileSize: number
    allowedTypes: string[]
    uploadPath: string
  }
  email: {
    host: string
    port: number
    secure: boolean
    user: string
    pass: string
  }
  security: {
    rateLimitWindowMs: number
    rateLimitMax: number
    bcryptRounds: number
    sessionTimeout: number
  }
  logging: {
    level: string
    enableFile: boolean
    enableConsole: boolean
    maxLogFiles: number
  }
}

export const getProductionConfig = (): ProductionConfig => {
  // 验证必需的环境变量
  const requiredEnvVars = ['JWT_SECRET', 'DATABASE_PATH', 'EMAIL_HOST', 'EMAIL_USER', 'EMAIL_PASS']

  const missingVars = requiredEnvVars.filter(varName => !process.env[varName])
  if (missingVars.length > 0) {
    throw new Error(`Missing required environment variables: ${missingVars.join(', ')}`)
  }

  const config: ProductionConfig = {
    port: parseInt(process.env.PORT || '3001', 10),
    host: process.env.HOST || '0.0.0.0',

    cors: {
      origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:5173'],
      credentials: true,
    },

    jwt: {
      secret: process.env.JWT_SECRET!,
      expiresIn: process.env.JWT_EXPIRES_IN || '15m',
      refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    },

    database: {
      path: process.env.DATABASE_PATH!,
      backupPath: process.env.DATABASE_BACKUP_PATH || './backups',
      maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS || '10', 10),
    },

    upload: {
      maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760', 10), // 10MB
      allowedTypes: process.env.ALLOWED_FILE_TYPES?.split(',') || [
        'image/jpeg',
        'image/png',
        'image/gif',
        'image/webp',
        'application/pdf',
        'text/plain',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ],
      uploadPath: process.env.UPLOAD_PATH || './uploads',
    },

    email: {
      host: process.env.EMAIL_HOST!,
      port: parseInt(process.env.EMAIL_PORT || '587', 10),
      secure: process.env.EMAIL_SECURE === 'true',
      user: process.env.EMAIL_USER!,
      pass: process.env.EMAIL_PASS!,
    },

    security: {
      rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15分钟
      rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
      bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '12', 10),
      sessionTimeout: parseInt(process.env.SESSION_TIMEOUT || '86400000', 10), // 24小时
    },

    logging: {
      level: process.env.LOG_LEVEL || 'INFO',
      enableFile: process.env.LOG_FILE !== 'false',
      enableConsole: process.env.LOG_CONSOLE !== 'false',
      maxLogFiles: parseInt(process.env.MAX_LOG_FILES || '30', 10),
    },
  }

  // 验证配置
  validateConfig(config)

  return config
}

const validateConfig = (config: ProductionConfig) => {
  // 验证端口范围
  if (config.port < 1 || config.port > 65535) {
    throw new Error('Port must be between 1 and 65535')
  }

  // 验证JWT密钥强度
  if (config.jwt.secret.length < 32) {
    throw new Error('JWT secret must be at least 32 characters long')
  }

  // 验证文件大小限制
  if (config.upload.maxFileSize < 1024 || config.upload.maxFileSize > 100 * 1024 * 1024) {
    throw new Error('Max file size must be between 1KB and 100MB')
  }

  // 验证bcrypt轮数
  if (config.security.bcryptRounds < 10 || config.security.bcryptRounds > 15) {
    throw new Error('Bcrypt rounds must be between 10 and 15')
  }

  logger.info('Production configuration validated successfully')
}

// 创建生产环境的.env模板
export const createProductionEnvTemplate = (): string => {
  return `# QQ Chat Application - Production Environment Configuration

# Server Configuration
PORT=3001
HOST=0.0.0.0
NODE_ENV=production

# CORS Configuration
CORS_ORIGIN=https://yourdomain.com,https://www.yourdomain.com

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-at-least-32-characters-long
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Database Configuration
DATABASE_PATH=/var/lib/qq-chat/chat.db
DATABASE_BACKUP_PATH=/var/backups/qq-chat
DB_MAX_CONNECTIONS=10

# File Upload Configuration
MAX_FILE_SIZE=10485760
ALLOWED_FILE_TYPES=image/jpeg,image/png,image/gif,image/webp,application/pdf,text/plain
UPLOAD_PATH=/var/lib/qq-chat/uploads

# Email Configuration
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password

# Security Configuration
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100
BCRYPT_ROUNDS=12
SESSION_TIMEOUT=86400000

# Logging Configuration
LOG_LEVEL=INFO
LOG_FILE=true
LOG_CONSOLE=true
MAX_LOG_FILES=30

# Optional: SSL Configuration
# SSL_CERT_PATH=/path/to/cert.pem
# SSL_KEY_PATH=/path/to/key.pem
`
}

// 健康检查配置
export const healthCheckConfig = {
  checks: {
    database: {
      timeout: 5000,
      query: 'SELECT 1',
    },
    memory: {
      threshold: 0.9, // 90% memory usage threshold
    },
    disk: {
      threshold: 0.9, // 90% disk usage threshold
      path: process.env.DATABASE_PATH || './database',
    },
  },
}

// 监控配置
export const monitoringConfig = {
  metrics: {
    enabled: process.env.METRICS_ENABLED === 'true',
    port: parseInt(process.env.METRICS_PORT || '9090', 10),
    path: '/metrics',
  },
  alerts: {
    email: process.env.ALERT_EMAIL,
    webhook: process.env.ALERT_WEBHOOK,
  },
}
