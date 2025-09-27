import { Router, Request, Response } from 'express'
import { authenticateToken } from '../middleware/auth'
import { GroupModel } from '../models/Group'
import { FriendshipModel } from '../models/Friendship'
import { ApiResponse, GroupRole } from '@shared/types'

const router = Router()

// 创建群组
router.post('/', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const { name, description, avatar } = req.body

    if (!name || typeof name !== 'string') {
      return res.status(400).json({
        success: false,
        error: '群组名称是必填项',
      })
    }

    const group = await GroupModel.create({
      name,
      description,
      ownerId: req.user.id,
      avatar,
    })

    res.status(201).json({
      success: true,
      data: group,
      message: '群组创建成功',
    })
  } catch (error) {
    console.error('Create group error:', error)
    res.status(400).json({
      success: false,
      error: error instanceof Error ? error.message : '创建群组失败',
    })
  }
})

// 获取用户的群组列表
router.get('/', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const groups = await GroupModel.getJoinedGroups(req.user.id)

    res.json({
      success: true,
      data: groups,
    })
  } catch (error) {
    console.error('Get groups error:', error)
    res.status(500).json({
      success: false,
      error: '获取群组列表失败',
    })
  }
})

// 获取群组详细信息
router.get('/:id', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const groupId = parseInt(req.params.id)
    if (isNaN(groupId)) {
      return res.status(400).json({
        success: false,
        error: '无效的群组ID',
      })
    }

    // 检查是否为群组成员
    const isMember = await GroupModel.isMember(groupId, req.user.id)
    if (!isMember) {
      return res.status(403).json({
        success: false,
        error: '您不是该群组成员',
      })
    }

    const group = await GroupModel.findByIdWithMembers(groupId)
    if (!group) {
      return res.status(404).json({
        success: false,
        error: '群组不存在',
      })
    }

    res.json({
      success: true,
      data: group,
    })
  } catch (error) {
    console.error('Get group error:', error)
    res.status(500).json({
      success: false,
      error: '获取群组信息失败',
    })
  }
})

// 加入群组
router.post('/:id/join', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const groupId = parseInt(req.params.id)
    if (isNaN(groupId)) {
      return res.status(400).json({
        success: false,
        error: '无效的群组ID',
      })
    }

    // 检查群组是否存在
    const group = await GroupModel.findById(groupId)
    if (!group) {
      return res.status(404).json({
        success: false,
        error: '群组不存在',
      })
    }

    // 检查是否已经是成员
    const isMember = await GroupModel.isMember(groupId, req.user.id)
    if (isMember) {
      return res.status(400).json({
        success: false,
        error: '您已经是该群组成员',
      })
    }

    const member = await GroupModel.addMember(groupId, req.user.id)

    res.json({
      success: true,
      data: member,
      message: '加入群组成功',
    })
  } catch (error) {
    console.error('Join group error:', error)
    res.status(400).json({
      success: false,
      error: error instanceof Error ? error.message : '加入群组失败',
    })
  }
})

// 退出群组
router.post('/:id/leave', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const groupId = parseInt(req.params.id)
    if (isNaN(groupId)) {
      return res.status(400).json({
        success: false,
        error: '无效的群组ID',
      })
    }

    // 检查是否为群组成员
    const isMember = await GroupModel.isMember(groupId, req.user.id)
    if (!isMember) {
      return res.status(400).json({
        success: false,
        error: '您不是该群组成员',
      })
    }

    // 检查是否为群主
    const role = await GroupModel.getUserRole(groupId, req.user.id)
    if (role === GroupRole.OWNER) {
      return res.status(400).json({
        success: false,
        error: '群主不能退出群组，请先转让群主或解散群组',
      })
    }

    await GroupModel.removeMember(groupId, req.user.id)

    res.json({
      success: true,
      message: '退出群组成功',
    })
  } catch (error) {
    console.error('Leave group error:', error)
    res.status(500).json({
      success: false,
      error: '退出群组失败',
    })
  }
})

// 邀请好友加入群组
router.post('/:id/invite', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const groupId = parseInt(req.params.id)
    const { userIds } = req.body

    if (isNaN(groupId)) {
      return res.status(400).json({
        success: false,
        error: '无效的群组ID',
      })
    }

    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: '请选择要邀请的用户',
      })
    }

    // 检查是否为群组成员
    const isMember = await GroupModel.isMember(groupId, req.user.id)
    if (!isMember) {
      return res.status(403).json({
        success: false,
        error: '您不是该群组成员',
      })
    }

    const results = []
    for (const userId of userIds) {
      try {
        // 检查是否为好友关系
        const areFriends = await FriendshipModel.areFriends(req.user.id, userId)
        if (!areFriends) {
          results.push({ userId, success: false, error: '只能邀请好友加入群组' })
          continue
        }

        // 检查是否已经是成员
        const isAlreadyMember = await GroupModel.isMember(groupId, userId)
        if (isAlreadyMember) {
          results.push({ userId, success: false, error: '用户已经是群组成员' })
          continue
        }

        const member = await GroupModel.addMember(groupId, userId)
        results.push({ userId, success: true, data: member })
      } catch (error) {
        results.push({
          userId,
          success: false,
          error: error instanceof Error ? error.message : '邀请失败',
        })
      }
    }

    res.json({
      success: true,
      data: results,
      message: '邀请处理完成',
    })
  } catch (error) {
    console.error('Invite to group error:', error)
    res.status(500).json({
      success: false,
      error: '邀请失败',
    })
  }
})

// 移除群组成员（仅群主和管理员）
router.delete(
  '/:id/members/:userId',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const groupId = parseInt(req.params.id)
      const targetUserId = parseInt(req.params.userId)

      if (isNaN(groupId) || isNaN(targetUserId)) {
        return res.status(400).json({
          success: false,
          error: '无效的参数',
        })
      }

      // 检查操作者权限
      const operatorRole = await GroupModel.getUserRole(groupId, req.user.id)
      if (operatorRole !== GroupRole.OWNER && operatorRole !== GroupRole.ADMIN) {
        return res.status(403).json({
          success: false,
          error: '只有群主和管理员可以移除成员',
        })
      }

      // 检查目标用户角色
      const targetRole = await GroupModel.getUserRole(groupId, targetUserId)
      if (targetRole === GroupRole.OWNER) {
        return res.status(400).json({
          success: false,
          error: '不能移除群主',
        })
      }

      // 管理员不能移除其他管理员
      if (operatorRole === GroupRole.ADMIN && targetRole === GroupRole.ADMIN) {
        return res.status(403).json({
          success: false,
          error: '管理员不能移除其他管理员',
        })
      }

      await GroupModel.removeMember(groupId, targetUserId)

      res.json({
        success: true,
        message: '成员移除成功',
      })
    } catch (error) {
      console.error('Remove member error:', error)
      res.status(500).json({
        success: false,
        error: '移除成员失败',
      })
    }
  }
)

export default router
