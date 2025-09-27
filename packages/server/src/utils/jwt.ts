import jwt from 'jsonwebtoken'
import { User } from '@shared/types'

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key'
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key'
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m' // 访问令牌15分钟
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d' // 刷新令牌7天

export interface JwtPayload {
  userId: number
  username: string
  type?: 'access' | 'refresh'
  iat?: number
  exp?: number
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
  expiresIn: number
  refreshExpiresIn: number
}

// 生成访问令牌
export function generateToken(user: User): string {
  const payload: JwtPayload = {
    userId: user.id,
    username: user.username,
    type: 'access',
  }

  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
    issuer: 'qq-chat-app',
    subject: user.id.toString(),
  })
}

// 生成刷新令牌
export function generateRefreshToken(user: User): string {
  const payload: JwtPayload = {
    userId: user.id,
    username: user.username,
    type: 'refresh',
  }

  return jwt.sign(payload, JWT_REFRESH_SECRET, {
    expiresIn: JWT_REFRESH_EXPIRES_IN,
    issuer: 'qq-chat-app',
    subject: user.id.toString(),
  })
}

// 生成令牌对
export function generateTokenPair(user: User): TokenPair {
  const accessToken = generateToken(user)
  const refreshToken = generateRefreshToken(user)

  // 计算过期时间（毫秒）
  const expiresIn = 15 * 60 * 1000 // 15分钟
  const refreshExpiresIn = 7 * 24 * 60 * 60 * 1000 // 7天

  return {
    accessToken,
    refreshToken,
    expiresIn,
    refreshExpiresIn,
  }
}

// 验证访问令牌
export function verifyToken(token: string): JwtPayload {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload
    if (decoded.type !== 'access') {
      throw new Error('无效的Token类型')
    }
    return decoded
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new Error('Token已过期')
    } else if (error instanceof jwt.JsonWebTokenError) {
      throw new Error('无效的Token')
    } else {
      throw new Error('Token验证失败')
    }
  }
}

// 验证刷新令牌
export function verifyRefreshToken(token: string): JwtPayload {
  try {
    const decoded = jwt.verify(token, JWT_REFRESH_SECRET) as JwtPayload
    if (decoded.type !== 'refresh') {
      throw new Error('无效的刷新Token类型')
    }
    return decoded
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new Error('刷新Token已过期')
    } else if (error instanceof jwt.JsonWebTokenError) {
      throw new Error('无效的刷新Token')
    } else {
      throw new Error('刷新Token验证失败')
    }
  }
}

// 从Authorization header中提取token
export function extractTokenFromHeader(authHeader: string | undefined): string | null {
  if (!authHeader) {
    return null
  }

  const parts = authHeader.split(' ')
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null
  }

  return parts[1]
}

// 获取Token过期时间
export function getTokenExpirationTime(token: string): number | null {
  try {
    const decoded = jwt.decode(token) as JwtPayload
    if (decoded && decoded.exp) {
      return decoded.exp * 1000 // 转换为毫秒
    }
    return null
  } catch (error) {
    return null
  }
}

// 检查Token是否过期
export function isTokenExpired(token: string): boolean {
  const expirationTime = getTokenExpirationTime(token)
  if (!expirationTime) {
    return true
  }
  return Date.now() >= expirationTime
}

// 获取Token剩余时间
export function getTokenRemainingTime(token: string): number {
  const expirationTime = getTokenExpirationTime(token)
  if (!expirationTime) {
    return 0
  }
  return Math.max(0, expirationTime - Date.now())
}

// 检查Token是否即将过期（5分钟内）
export function isTokenExpiringSoon(token: string, thresholdMs: number = 5 * 60 * 1000): boolean {
  const remainingTime = getTokenRemainingTime(token)
  return remainingTime > 0 && remainingTime <= thresholdMs
}

// 刷新token（生成新的token对）
export function refreshToken(user: User): TokenPair {
  return generateTokenPair(user)
}

// 安全验证Token（不抛出异常）
export function verifyTokenSafe(token: string): JwtPayload | null {
  try {
    return verifyToken(token)
  } catch (error) {
    return null
  }
}

// 安全验证刷新Token（不抛出异常）
export function verifyRefreshTokenSafe(token: string): JwtPayload | null {
  try {
    return verifyRefreshToken(token)
  } catch (error) {
    return null
  }
}
