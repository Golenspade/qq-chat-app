import { Request, Response, NextFunction } from 'express'
import { verifyToken, extractTokenFromHeader, JwtPayload } from '../utils/jwt'
import { UserModel } from '../models/User'
import { ApiResponse } from '@shared/types'

// 扩展Request接口以包含用户信息
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number
        username: string
      }
    }
  }
}

// 身份验证中间件
export async function authenticateToken(
  req: Request,
  res: Response<ApiResponse>,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization
    const token = extractTokenFromHeader(authHeader)

    if (!token) {
      res.status(401).json({
        success: false,
        error: '缺少访问令牌',
      })
      return
    }

    // 验证token
    const payload: JwtPayload = verifyToken(token)

    // 验证用户是否存在
    const user = await UserModel.findById(payload.userId)
    if (!user) {
      res.status(401).json({
        success: false,
        error: '用户不存在',
      })
      return
    }

    // 将用户信息添加到请求对象
    req.user = {
      id: user.id,
      username: user.username,
    }

    next()
  } catch (error) {
    console.error('Authentication error:', error)

    res.status(401).json({
      success: false,
      error: error instanceof Error ? error.message : '身份验证失败',
    })
  }
}

// 可选的身份验证中间件（不强制要求登录）
export async function optionalAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization
    const token = extractTokenFromHeader(authHeader)

    if (token) {
      const payload: JwtPayload = verifyToken(token)
      const user = await UserModel.findById(payload.userId)

      if (user) {
        req.user = {
          id: user.id,
          username: user.username,
        }
      }
    }

    next()
  } catch (error) {
    // 可选认证失败时不返回错误，继续执行
    console.warn('Optional auth failed:', error)
    next()
  }
}
