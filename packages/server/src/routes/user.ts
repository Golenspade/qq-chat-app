import { Router, Request, Response } from 'express'
import { UserModel } from '../models/User'
import { authenticateToken } from '../middleware/auth'
import { ApiResponse, UserStatus } from '@shared/types'

const router = Router()

// 获取用户信息
router.get('/:id', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    const userId = parseInt(req.params.id)

    if (isNaN(userId)) {
      return res.status(400).json({
        success: false,
        error: '无效的用户ID',
      })
    }

    const user = await UserModel.findById(userId)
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
    console.error('Get user error:', error)
    res.status(500).json({
      success: false,
      error: '获取用户信息失败',
    })
  }
})

// 搜索用户
router.get(
  '/search/:query',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const query = req.params.query.trim()

      if (!query || query.length < 2) {
        return res.status(400).json({
          success: false,
          error: '搜索关键词至少2个字符',
        })
      }

      const users = await UserModel.search(query, req.user?.id)

      res.json({
        success: true,
        data: users,
      })
    } catch (error) {
      console.error('Search users error:', error)
      res.status(500).json({
        success: false,
        error: '搜索用户失败',
      })
    }
  }
)

// 更新用户状态
router.patch('/status', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const { status } = req.body

    if (typeof status !== 'number' || !Object.values(UserStatus).includes(status)) {
      return res.status(400).json({
        success: false,
        error: '无效的用户状态',
      })
    }

    await UserModel.updateStatus(req.user.id, status)

    res.json({
      success: true,
      message: '状态更新成功',
    })
  } catch (error) {
    console.error('Update status error:', error)
    res.status(500).json({
      success: false,
      error: '更新状态失败',
    })
  }
})

// 更新用户信息
router.patch('/profile', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const { nickname, avatar } = req.body

    // 验证昵称
    if (nickname !== undefined) {
      if (
        typeof nickname !== 'string' ||
        nickname.trim().length < 1 ||
        nickname.trim().length > 50
      ) {
        return res.status(400).json({
          success: false,
          error: '昵称长度必须在1-50个字符之间',
        })
      }
    }

    const updatedUser = await UserModel.update(req.user.id, {
      nickname: nickname?.trim(),
      avatar,
    })

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        error: '用户不存在',
      })
    }

    res.json({
      success: true,
      data: updatedUser,
      message: '用户信息更新成功',
    })
  } catch (error) {
    console.error('Update profile error:', error)
    res.status(500).json({
      success: false,
      error: '更新用户信息失败',
    })
  }
})

export default router
