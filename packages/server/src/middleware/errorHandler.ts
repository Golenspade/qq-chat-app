import { Request, Response, NextFunction } from 'express'
import { logger } from '../utils/logger'

export interface ApiError extends Error {
  statusCode?: number
  code?: string
}

export class ValidationError extends Error {
  statusCode = 400
  code = 'VALIDATION_ERROR'

  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

export class NotFoundError extends Error {
  statusCode = 404
  code = 'NOT_FOUND'

  constructor(message: string = '资源不存在') {
    super(message)
    this.name = 'NotFoundError'
  }
}

export class UnauthorizedError extends Error {
  statusCode = 401
  code = 'UNAUTHORIZED'

  constructor(message: string = '未授权访问') {
    super(message)
    this.name = 'UnauthorizedError'
  }
}

export class ForbiddenError extends Error {
  statusCode = 403
  code = 'FORBIDDEN'

  constructor(message: string = '禁止访问') {
    super(message)
    this.name = 'ForbiddenError'
  }
}

export class ConflictError extends Error {
  statusCode = 409
  code = 'CONFLICT'

  constructor(message: string) {
    super(message)
    this.name = 'ConflictError'
  }
}

export class InternalServerError extends Error {
  statusCode = 500
  code = 'INTERNAL_SERVER_ERROR'

  constructor(message: string = '服务器内部错误') {
    super(message)
    this.name = 'InternalServerError'
  }
}

// 全局错误处理中间件
export const errorHandler = (error: ApiError, req: Request, res: Response, next: NextFunction) => {
  // 记录错误日志
  logger.error('Error occurred:', {
    message: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    body: req.body,
    params: req.params,
    query: req.query,
    timestamp: new Date().toISOString(),
  })

  // 确定状态码
  const statusCode = error.statusCode || 500
  const code = error.code || 'UNKNOWN_ERROR'

  // 开发环境返回详细错误信息，生产环境返回简化信息
  const isDevelopment = process.env.NODE_ENV === 'development'

  const errorResponse = {
    success: false,
    message: error.message || '服务器内部错误',
    code,
    ...(isDevelopment && {
      stack: error.stack,
      details: {
        url: req.url,
        method: req.method,
        timestamp: new Date().toISOString(),
      },
    }),
  }

  res.status(statusCode).json(errorResponse)
}

// 异步错误处理包装器
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

// 404 处理中间件
export const notFoundHandler = (req: Request, res: Response, next: NextFunction) => {
  const error = new NotFoundError(`路由 ${req.originalUrl} 不存在`)
  next(error)
}

// 验证错误处理
export const handleValidationError = (message: string) => {
  throw new ValidationError(message)
}

// 数据库错误处理
export const handleDatabaseError = (error: any) => {
  logger.error('Database error:', error)

  if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    throw new ConflictError('数据已存在，请检查唯一性约束')
  }

  if (error.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    throw new ValidationError('外键约束失败，请检查关联数据')
  }

  throw new InternalServerError('数据库操作失败')
}

// 文件上传错误处理
export const handleUploadError = (error: any) => {
  if (error.code === 'LIMIT_FILE_SIZE') {
    throw new ValidationError('文件大小超出限制')
  }

  if (error.code === 'LIMIT_FILE_COUNT') {
    throw new ValidationError('文件数量超出限制')
  }

  if (error.code === 'LIMIT_UNEXPECTED_FILE') {
    throw new ValidationError('不支持的文件类型')
  }

  throw new InternalServerError('文件上传失败')
}
