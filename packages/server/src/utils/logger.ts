import fs from 'fs'
import path from 'path'

export enum LogLevel {
  ERROR = 0,
  WARN = 1,
  INFO = 2,
  DEBUG = 3,
}

export interface LogEntry {
  timestamp: string
  level: string
  message: string
  meta?: any
}

class Logger {
  private logLevel: LogLevel
  private logDir: string
  private enableConsole: boolean
  private enableFile: boolean

  constructor() {
    this.logLevel = this.getLogLevel()
    this.logDir = path.join(process.cwd(), 'logs')
    this.enableConsole = process.env.LOG_CONSOLE !== 'false'
    this.enableFile = process.env.LOG_FILE !== 'false'

    this.ensureLogDirectory()
  }

  private getLogLevel(): LogLevel {
    const level = process.env.LOG_LEVEL?.toUpperCase() || 'INFO'
    switch (level) {
      case 'ERROR':
        return LogLevel.ERROR
      case 'WARN':
        return LogLevel.WARN
      case 'INFO':
        return LogLevel.INFO
      case 'DEBUG':
        return LogLevel.DEBUG
      default:
        return LogLevel.INFO
    }
  }

  private ensureLogDirectory() {
    if (this.enableFile && !fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true })
    }
  }

  private formatMessage(level: string, message: string, meta?: any): string {
    const timestamp = new Date().toISOString()
    const metaStr = meta ? ` ${JSON.stringify(meta)}` : ''
    return `[${timestamp}] ${level.toUpperCase()}: ${message}${metaStr}`
  }

  private writeToFile(level: string, message: string, meta?: any) {
    if (!this.enableFile) return

    const logEntry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: level.toUpperCase(),
      message,
      meta,
    }

    const logLine = JSON.stringify(logEntry) + '\n'
    const today = new Date().toISOString().split('T')[0]
    const logFile = path.join(this.logDir, `${today}.log`)

    try {
      fs.appendFileSync(logFile, logLine)
    } catch (error) {
      console.error('Failed to write to log file:', error)
    }
  }

  private writeToConsole(level: string, message: string, meta?: any) {
    if (!this.enableConsole) return

    const formattedMessage = this.formatMessage(level, message, meta)

    switch (level.toLowerCase()) {
      case 'error':
        console.error(formattedMessage)
        break
      case 'warn':
        console.warn(formattedMessage)
        break
      case 'info':
        console.info(formattedMessage)
        break
      case 'debug':
        console.debug(formattedMessage)
        break
      default:
        console.log(formattedMessage)
    }
  }

  private log(level: LogLevel, levelName: string, message: string, meta?: any) {
    if (level > this.logLevel) return

    this.writeToConsole(levelName, message, meta)
    this.writeToFile(levelName, message, meta)
  }

  error(message: string, meta?: any) {
    this.log(LogLevel.ERROR, 'error', message, meta)
  }

  warn(message: string, meta?: any) {
    this.log(LogLevel.WARN, 'warn', message, meta)
  }

  info(message: string, meta?: any) {
    this.log(LogLevel.INFO, 'info', message, meta)
  }

  debug(message: string, meta?: any) {
    this.log(LogLevel.DEBUG, 'debug', message, meta)
  }

  // 请求日志中间件
  requestLogger() {
    return (req: any, res: any, next: any) => {
      const start = Date.now()

      res.on('finish', () => {
        const duration = Date.now() - start
        const logData = {
          method: req.method,
          url: req.originalUrl,
          statusCode: res.statusCode,
          duration: `${duration}ms`,
          userAgent: req.get('User-Agent'),
          ip: req.ip || req.connection.remoteAddress,
        }

        if (res.statusCode >= 400) {
          this.warn(`HTTP ${res.statusCode} ${req.method} ${req.originalUrl}`, logData)
        } else {
          this.info(`HTTP ${res.statusCode} ${req.method} ${req.originalUrl}`, logData)
        }
      })

      next()
    }
  }

  // Socket.IO 事件日志
  socketEvent(event: string, data?: any, socketId?: string) {
    this.debug(`Socket event: ${event}`, {
      event,
      socketId,
      data: data ? JSON.stringify(data).substring(0, 200) : undefined,
    })
  }

  // 数据库查询日志
  dbQuery(sql: string, params?: any[], duration?: number) {
    if (this.logLevel >= LogLevel.DEBUG) {
      this.debug('Database query', {
        sql: sql.substring(0, 200),
        params,
        duration: duration ? `${duration}ms` : undefined,
      })
    }
  }

  // 清理旧日志文件
  cleanupLogs(daysToKeep: number = 30) {
    if (!this.enableFile) return

    try {
      const files = fs.readdirSync(this.logDir)
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep)

      files.forEach(file => {
        if (file.endsWith('.log')) {
          const filePath = path.join(this.logDir, file)
          const stats = fs.statSync(filePath)

          if (stats.mtime < cutoffDate) {
            fs.unlinkSync(filePath)
            this.info(`Cleaned up old log file: ${file}`)
          }
        }
      })
    } catch (error) {
      this.error('Failed to cleanup logs', {
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
}

// 创建全局logger实例
export const logger = new Logger()

// 定期清理日志文件（每天执行一次）
if (process.env.NODE_ENV === 'production') {
  setInterval(
    () => {
      logger.cleanupLogs()
    },
    24 * 60 * 60 * 1000
  ) // 24小时
}
