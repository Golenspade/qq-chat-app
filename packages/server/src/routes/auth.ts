import { Router, Request, Response } from 'express'
import { UserModel } from '../models/User'
import { LoginAttemptModel } from '../models/LoginAttempt'
import {
  generateTokenPair,
  verifyRefreshTokenSafe,
  isTokenExpiringSoon,
  getTokenRemainingTime,
} from '../utils/jwt'
import { authenticateToken } from '../middleware/auth'
import { EmailService } from '../services/emailService'
import { EmailVerificationService } from '../services/emailVerificationService'
import { validatePasswordStrength, isPasswordAcceptable } from '../utils/passwordStrength'
import {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  ApiResponse,
  UserStatus,
  ForgotPasswordRequest,
  ResetPasswordRequest,
} from '@shared/types'

const router = Router()

// 获取客户端IP地址
function getClientIp(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0] ||
    req.connection.remoteAddress ||
    req.socket.remoteAddress ||
    '127.0.0.1'
  )
}

// 获取User-Agent
function getUserAgent(req: Request): string {
  return req.headers['user-agent'] || 'Unknown'
}

// 用户注册
router.post(
  '/register',
  async (req: Request<{}, ApiResponse<LoginResponse>, RegisterRequest>, res) => {
    try {
      const { username, password, nickname } = req.body

      // 验证输入
      if (!username || !password || !nickname) {
        return res.status(400).json({
          success: false,
          error: '用户名、密码和昵称都是必填项',
        })
      }

      // 验证用户名格式
      if (username.length < 3 || username.length > 20) {
        return res.status(400).json({
          success: false,
          error: '用户名长度必须在3-20个字符之间',
        })
      }

      // 验证密码强度
      if (!isPasswordAcceptable(password)) {
        const strength = validatePasswordStrength(password)
        return res.status(400).json({
          success: false,
          error: '密码强度不足',
          data: {
            strength,
            message: '密码必须至少8个字符，包含大小写字母、数字，建议包含特殊字符',
          },
        })
      }

      // 验证昵称长度
      if (nickname.length < 1 || nickname.length > 50) {
        return res.status(400).json({
          success: false,
          error: '昵称长度必须在1-50个字符之间',
        })
      }

      // 创建用户
      const user = await UserModel.create({
        username: username.trim(),
        password,
        nickname: nickname.trim(),
        email: req.body.email?.trim(),
      })

      // 生成JWT token对
      const tokenPair = generateTokenPair(user)

      // 保存刷新令牌到数据库
      await UserModel.saveRefreshToken(user.id, tokenPair.refreshToken)

      // 如果提供了邮箱，发送验证邮件
      let emailVerificationSent = false
      if (user.email) {
        try {
          await EmailVerificationService.sendVerificationEmail(user.id)
          emailVerificationSent = true
        } catch (error) {
          console.error('Send verification email error:', error)
          // 不阻止注册流程，只记录错误
        }
      }

      res.status(201).json({
        success: true,
        data: {
          user,
          accessToken: tokenPair.accessToken,
          refreshToken: tokenPair.refreshToken,
          expiresIn: tokenPair.expiresIn,
          refreshExpiresIn: tokenPair.refreshExpiresIn,
          emailVerificationSent,
          // 兼容旧版本
          token: tokenPair.accessToken,
        },
        message: emailVerificationSent ? '注册成功，验证邮件已发送' : '注册成功',
      })
    } catch (error) {
      console.error('Registration error:', error)

      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : '注册失败',
      })
    }
  }
)

// 用户登录
router.post('/login', async (req: Request<{}, ApiResponse<LoginResponse>, LoginRequest>, res) => {
  const ipAddress = getClientIp(req)
  const userAgent = getUserAgent(req)

  try {
    const { username, password } = req.body

    // 验证输入
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        error: '用户名和密码都是必填项',
      })
    }

    // 检查用户是否被锁定
    const isUserLocked = await LoginAttemptModel.isUserLocked(username.trim())
    if (isUserLocked) {
      const lockoutTime = await LoginAttemptModel.getUserLockoutTime(username.trim())

      // 记录被锁定的登录尝试
      await LoginAttemptModel.recordAttempt(
        username.trim(),
        ipAddress,
        userAgent,
        false,
        undefined,
        '账户被锁定'
      )

      return res.status(429).json({
        success: false,
        error: `账户已被锁定，请在 ${Math.ceil(lockoutTime / 60)} 分钟后重试`,
        data: { lockoutTime },
      })
    }

    // 检查IP是否被锁定
    const isIpLocked = await LoginAttemptModel.isIpLocked(ipAddress)
    if (isIpLocked) {
      await LoginAttemptModel.recordAttempt(
        username.trim(),
        ipAddress,
        userAgent,
        false,
        undefined,
        'IP地址被锁定'
      )

      return res.status(429).json({
        success: false,
        error: 'IP地址已被锁定，请稍后重试',
      })
    }

    // 查找用户
    const userWithPassword = await UserModel.findByUsernameWithPassword(username.trim())
    if (!userWithPassword) {
      // 记录失败的登录尝试
      await LoginAttemptModel.recordAttempt(
        username.trim(),
        ipAddress,
        userAgent,
        false,
        undefined,
        '用户不存在'
      )

      return res.status(401).json({
        success: false,
        error: '用户名或密码错误',
      })
    }

    // 验证密码
    const isPasswordValid = await UserModel.verifyPassword(password, userWithPassword.password)
    if (!isPasswordValid) {
      // 记录失败的登录尝试
      await LoginAttemptModel.recordAttempt(
        username.trim(),
        ipAddress,
        userAgent,
        false,
        userWithPassword.id,
        '密码错误'
      )

      return res.status(401).json({
        success: false,
        error: '用户名或密码错误',
      })
    }

    // 记录成功的登录尝试
    await LoginAttemptModel.recordAttempt(
      username.trim(),
      ipAddress,
      userAgent,
      true,
      userWithPassword.id
    )

    // 清除该用户之前的失败记录
    await LoginAttemptModel.clearUserFailures(username.trim())

    // 更新用户状态为在线
    await UserModel.updateStatus(userWithPassword.id, UserStatus.ONLINE)

    // 获取用户信息（不包含密码）
    const user = await UserModel.findById(userWithPassword.id)
    if (!user) {
      return res.status(500).json({
        success: false,
        error: '获取用户信息失败',
      })
    }

    // 生成JWT token对
    const tokenPair = generateTokenPair(user)

    // 保存刷新令牌到数据库
    await UserModel.saveRefreshToken(user.id, tokenPair.refreshToken)

    res.json({
      success: true,
      data: {
        user: {
          ...user,
          status: UserStatus.ONLINE,
        },
        accessToken: tokenPair.accessToken,
        refreshToken: tokenPair.refreshToken,
        expiresIn: tokenPair.expiresIn,
        refreshExpiresIn: tokenPair.refreshExpiresIn,
        // 兼容旧版本
        token: tokenPair.accessToken,
      },
      message: '登录成功',
    })
  } catch (error) {
    console.error('Login error:', error)

    res.status(500).json({
      success: false,
      error: '登录失败',
    })
  }
})

// 用户登出
router.post('/logout', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    // 更新用户状态为离线
    await UserModel.updateStatus(req.user.id, UserStatus.OFFLINE)

    // 清除刷新令牌
    await UserModel.clearRefreshToken(req.user.id)

    res.json({
      success: true,
      message: '登出成功',
    })
  } catch (error) {
    console.error('Logout error:', error)

    res.status(500).json({
      success: false,
      error: '登出失败',
    })
  }
})

// 获取当前用户信息
router.get('/me', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const user = await UserModel.findById(req.user.id)
    if (!user) {
      return res.status(404).json({
        success: false,
        error: '用户不存在',
      })
    }

    res.json({
      success: true,
      data: user,
    })
  } catch (error) {
    console.error('Get user info error:', error)

    res.status(500).json({
      success: false,
      error: '获取用户信息失败',
    })
  }
})

// 旧的刷新token路由已删除，使用下面的新实现

// 忘记密码
router.post(
  '/forgot-password',
  async (req: Request<{}, ApiResponse, ForgotPasswordRequest>, res) => {
    try {
      const { email } = req.body

      // 验证输入
      if (!email || !email.trim()) {
        return res.status(400).json({
          success: false,
          error: '邮箱地址是必填项',
        })
      }

      // 验证邮箱格式
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(email.trim())) {
        return res.status(400).json({
          success: false,
          error: '邮箱格式不正确',
        })
      }

      // 生成重置令牌
      const token = await UserModel.generateResetToken(email.trim())

      if (!token) {
        // 为了安全，即使邮箱不存在也返回成功
        return res.json({
          success: true,
          message: '如果该邮箱已注册，您将收到密码重置邮件',
        })
      }

      // 发送重置邮件
      const emailSent = await EmailService.sendPasswordResetEmail(email.trim(), token)

      if (!emailSent) {
        return res.status(500).json({
          success: false,
          error: '发送邮件失败，请稍后重试',
        })
      }

      res.json({
        success: true,
        message: '密码重置邮件已发送，请检查您的邮箱',
      })
    } catch (error) {
      console.error('Forgot password error:', error)
      res.status(500).json({
        success: false,
        error: '服务器错误，请稍后重试',
      })
    }
  }
)

// 重置密码
router.post('/reset-password', async (req: Request<{}, ApiResponse, ResetPasswordRequest>, res) => {
  try {
    const { token, newPassword } = req.body

    // 验证输入
    if (!token || !newPassword) {
      return res.status(400).json({
        success: false,
        error: '令牌和新密码都是必填项',
      })
    }

    // 验证密码强度
    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        error: '密码长度至少6个字符',
      })
    }

    // 重置密码
    const success = await UserModel.resetPassword(token.trim(), newPassword)

    if (!success) {
      return res.status(400).json({
        success: false,
        error: '重置令牌无效或已过期',
      })
    }

    res.json({
      success: true,
      message: '密码重置成功，请使用新密码登录',
    })
  } catch (error) {
    console.error('Reset password error:', error)
    res.status(500).json({
      success: false,
      error: '服务器错误，请稍后重试',
    })
  }
})

// 验证重置令牌
router.get('/verify-reset-token/:token', async (req: Request, res: Response<ApiResponse>) => {
  try {
    const { token } = req.params

    if (!token) {
      return res.status(400).json({
        success: false,
        error: '缺少重置令牌',
      })
    }

    const user = await UserModel.verifyResetToken(token)

    if (!user) {
      return res.status(400).json({
        success: false,
        error: '重置令牌无效或已过期',
      })
    }

    res.json({
      success: true,
      data: {
        email: user.email,
        username: user.username,
      },
      message: '令牌验证成功',
    })
  } catch (error) {
    console.error('Verify reset token error:', error)
    res.status(500).json({
      success: false,
      error: '服务器错误，请稍后重试',
    })
  }
})

// Token刷新
router.post('/refresh', async (req: Request, res: Response<ApiResponse>) => {
  try {
    const { refreshToken } = req.body

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        error: '刷新令牌是必填项',
      })
    }

    // 验证刷新令牌
    const payload = verifyRefreshTokenSafe(refreshToken)
    if (!payload) {
      return res.status(401).json({
        success: false,
        error: '无效的刷新令牌',
      })
    }

    // 从数据库验证刷新令牌
    const user = await UserModel.verifyRefreshToken(refreshToken)
    if (!user) {
      return res.status(401).json({
        success: false,
        error: '刷新令牌已过期或无效',
      })
    }

    // 生成新的token对
    const tokenPair = generateTokenPair(user)

    // 保存新的刷新令牌
    await UserModel.saveRefreshToken(user.id, tokenPair.refreshToken)

    res.json({
      success: true,
      data: {
        accessToken: tokenPair.accessToken,
        refreshToken: tokenPair.refreshToken,
        expiresIn: tokenPair.expiresIn,
        refreshExpiresIn: tokenPair.refreshExpiresIn,
        // 兼容旧版本
        token: tokenPair.accessToken,
      },
      message: 'Token刷新成功',
    })
  } catch (error) {
    console.error('Token refresh error:', error)
    res.status(500).json({
      success: false,
      error: 'Token刷新失败',
    })
  }
})

// 验证Token状态
router.get('/token/status', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const authHeader = req.headers.authorization
    if (!authHeader) {
      return res.status(401).json({
        success: false,
        error: '缺少认证头',
      })
    }

    const token = authHeader.split(' ')[1]
    if (!token) {
      return res.status(401).json({
        success: false,
        error: '缺少Token',
      })
    }

    const remainingTime = getTokenRemainingTime(token)
    const isExpiringSoon = isTokenExpiringSoon(token)

    res.json({
      success: true,
      data: {
        userId: req.user.id,
        username: req.user.username,
        remainingTime,
        isExpiringSoon,
        expiresAt: new Date(Date.now() + remainingTime).toISOString(),
      },
      message: 'Token状态获取成功',
    })
  } catch (error) {
    console.error('Token status error:', error)
    res.status(500).json({
      success: false,
      error: '获取Token状态失败',
    })
  }
})

// 登出所有设备
router.post('/logout-all', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    // 更新用户状态为离线
    await UserModel.updateStatus(req.user.id, UserStatus.OFFLINE)

    // 清除所有刷新令牌
    await UserModel.clearAllRefreshTokens(req.user.id)

    res.json({
      success: true,
      message: '已登出所有设备',
    })
  } catch (error) {
    console.error('Logout all error:', error)
    res.status(500).json({
      success: false,
      error: '登出所有设备失败',
    })
  }
})

// 检查密码强度
router.post('/check-password-strength', async (req: Request, res: Response<ApiResponse>) => {
  try {
    const { password } = req.body

    if (!password || typeof password !== 'string') {
      return res.status(400).json({
        success: false,
        error: '请提供密码',
      })
    }

    const strength = validatePasswordStrength(password)

    res.json({
      success: true,
      data: strength,
    })
  } catch (error) {
    console.error('Password strength check error:', error)
    res.status(500).json({
      success: false,
      error: '密码强度检查失败',
    })
  }
})

// 获取登录统计（管理员功能）
router.get('/login-stats', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    // 这里可以添加管理员权限检查
    const days = parseInt(req.query.days as string) || 7
    const stats = await LoginAttemptModel.getLoginStats(days)

    res.json({
      success: true,
      data: stats,
    })
  } catch (error) {
    console.error('Login stats error:', error)
    res.status(500).json({
      success: false,
      error: '获取登录统计失败',
    })
  }
})

// 发送邮箱验证邮件
router.post(
  '/send-verification-email',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      await EmailVerificationService.sendVerificationEmail(req.user.id)

      res.json({
        success: true,
        message: '验证邮件已发送，请检查您的邮箱',
      })
    } catch (error) {
      console.error('Send verification email error:', error)
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : '发送验证邮件失败',
      })
    }
  }
)

// 验证邮箱
router.post('/verify-email', async (req: Request, res: Response<ApiResponse>) => {
  try {
    const { token } = req.body

    if (!token) {
      return res.status(400).json({
        success: false,
        error: '验证令牌不能为空',
      })
    }

    const result = await EmailVerificationService.verifyEmail(token)

    if (result.success) {
      res.json({
        success: true,
        message: result.message,
        data: result.user,
      })
    } else {
      res.status(400).json({
        success: false,
        error: result.message,
      })
    }
  } catch (error) {
    console.error('Verify email error:', error)
    res.status(500).json({
      success: false,
      error: '邮箱验证失败',
    })
  }
})

// 重新发送验证邮件
router.post(
  '/resend-verification-email',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      await EmailVerificationService.resendVerificationEmail(req.user.id)

      res.json({
        success: true,
        message: '验证邮件已重新发送',
      })
    } catch (error) {
      console.error('Resend verification email error:', error)
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : '重新发送验证邮件失败',
      })
    }
  }
)

// 检查邮箱验证状态
router.get(
  '/email-verification-status',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const status = await EmailVerificationService.checkVerificationStatus(req.user.id)

      res.json({
        success: true,
        data: status,
      })
    } catch (error) {
      console.error('Check verification status error:', error)
      res.status(500).json({
        success: false,
        error: '检查验证状态失败',
      })
    }
  }
)

export default router
