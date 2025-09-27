import { Router, Request, Response } from 'express'
import { GroupModel } from '../models/Group'
import { GroupSettingsModel } from '../models/GroupSettings'
import { GroupOperationLogModel } from '../models/GroupOperationLog'
import { authenticateToken } from '../middleware/auth'
import {
  ApiResponse,
  UpdateGroupInfoRequest,
  UpdateGroupSettingsRequest,
  UpdateGroupAnnouncementRequest,
  TransferOwnershipRequest,
  DismissGroupRequest,
  GroupMemberAction,
} from '@shared/types'

const router = Router()

// 获取群组设置
router.get(
  '/:groupId/settings',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const groupId = parseInt(req.params.groupId)
      const userId = req.user!.id

      // 检查用户是否为群成员
      const isMember = await GroupModel.isMember(groupId, userId)
      if (!isMember) {
        return res.status(403).json({
          success: false,
          error: '您不是该群组成员',
        })
      }

      const settings = await GroupSettingsModel.findByGroupId(groupId)
      if (!settings) {
        return res.status(404).json({
          success: false,
          error: '群组设置不存在',
        })
      }

      res.json({
        success: true,
        data: settings,
      })
    } catch (error) {
      console.error('Get group settings error:', error)
      res.status(500).json({
        success: false,
        error: '获取群组设置失败',
      })
    }
  }
)

// 更新群组设置
router.put(
  '/:groupId/settings',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const groupId = parseInt(req.params.groupId)
      const userId = req.user!.id
      const updates: UpdateGroupSettingsRequest = req.body

      // 检查用户是否为群主或管理员
      const isAdminOrOwner = await GroupModel.isAdminOrOwner(groupId, userId)
      if (!isAdminOrOwner) {
        return res.status(403).json({
          success: false,
          error: '只有群主或管理员可以修改群组设置',
        })
      }

      const settings = await GroupSettingsModel.updateSettings(groupId, updates)

      // 记录操作日志
      const details = Object.entries(updates)
        .filter(([_, value]) => value !== undefined)
        .map(([key, value]) => `${key}: ${value}`)
        .join(', ')

      await GroupOperationLogModel.log(
        groupId,
        userId,
        'update_settings',
        `更新群组设置: ${details}`
      )

      res.json({
        success: true,
        data: settings,
        message: '群组设置更新成功',
      })
    } catch (error) {
      console.error('Update group settings error:', error)
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : '更新群组设置失败',
      })
    }
  }
)

// 更新群组信息
router.put(
  '/:groupId/info',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const groupId = parseInt(req.params.groupId)
      const userId = req.user!.id
      const updates: UpdateGroupInfoRequest = req.body

      // 检查权限
      const isOwner = await GroupModel.isOwner(groupId, userId)
      const canMemberChangeInfo = await GroupSettingsModel.canMemberChangeInfo(groupId)
      const isMember = await GroupModel.isMember(groupId, userId)

      if (!isOwner && !(canMemberChangeInfo && isMember)) {
        return res.status(403).json({
          success: false,
          error: '没有权限修改群组信息',
        })
      }

      const group = await GroupModel.updateInfo(groupId, updates, userId)

      res.json({
        success: true,
        data: group,
        message: '群组信息更新成功',
      })
    } catch (error) {
      console.error('Update group info error:', error)
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : '更新群组信息失败',
      })
    }
  }
)

// 更新群公告
router.put(
  '/:groupId/announcement',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const groupId = parseInt(req.params.groupId)
      const userId = req.user!.id
      const { announcement }: UpdateGroupAnnouncementRequest = req.body

      // 检查用户是否为群主或管理员
      const isAdminOrOwner = await GroupModel.isAdminOrOwner(groupId, userId)
      if (!isAdminOrOwner) {
        return res.status(403).json({
          success: false,
          error: '只有群主或管理员可以修改群公告',
        })
      }

      if (!announcement || announcement.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: '群公告不能为空',
        })
      }

      if (announcement.length > 1000) {
        return res.status(400).json({
          success: false,
          error: '群公告不能超过1000个字符',
        })
      }

      const settings = await GroupSettingsModel.updateAnnouncement(
        groupId,
        announcement.trim(),
        userId
      )

      // 记录操作日志
      await GroupOperationLogModel.log(
        groupId,
        userId,
        'update_announcement',
        `更新群公告: ${announcement.substring(0, 50)}${announcement.length > 50 ? '...' : ''}`
      )

      res.json({
        success: true,
        data: settings,
        message: '群公告更新成功',
      })
    } catch (error) {
      console.error('Update group announcement error:', error)
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : '更新群公告失败',
      })
    }
  }
)

// 清除群公告
router.delete(
  '/:groupId/announcement',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const groupId = parseInt(req.params.groupId)
      const userId = req.user!.id

      // 检查用户是否为群主或管理员
      const isAdminOrOwner = await GroupModel.isAdminOrOwner(groupId, userId)
      if (!isAdminOrOwner) {
        return res.status(403).json({
          success: false,
          error: '只有群主或管理员可以清除群公告',
        })
      }

      const settings = await GroupSettingsModel.clearAnnouncement(groupId)

      // 记录操作日志
      await GroupOperationLogModel.log(groupId, userId, 'clear_announcement', '清除群公告')

      res.json({
        success: true,
        data: settings,
        message: '群公告已清除',
      })
    } catch (error) {
      console.error('Clear group announcement error:', error)
      res.status(500).json({
        success: false,
        error: '清除群公告失败',
      })
    }
  }
)

// 转让群主
router.post(
  '/:groupId/transfer-ownership',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const groupId = parseInt(req.params.groupId)
      const userId = req.user!.id
      const { newOwnerId, reason }: TransferOwnershipRequest = req.body

      // 检查用户是否为群主
      const isOwner = await GroupModel.isOwner(groupId, userId)
      if (!isOwner) {
        return res.status(403).json({
          success: false,
          error: '只有群主可以转让群主身份',
        })
      }

      // 检查新群主是否为群成员
      const isMember = await GroupModel.isMember(groupId, newOwnerId)
      if (!isMember) {
        return res.status(400).json({
          success: false,
          error: '新群主必须是群组成员',
        })
      }

      if (newOwnerId === userId) {
        return res.status(400).json({
          success: false,
          error: '不能转让给自己',
        })
      }

      await GroupModel.transferOwnership(groupId, userId, newOwnerId)

      res.json({
        success: true,
        message: '群主转让成功',
      })
    } catch (error) {
      console.error('Transfer ownership error:', error)
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : '转让群主失败',
      })
    }
  }
)

// 解散群组
router.delete('/:groupId', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    const groupId = parseInt(req.params.groupId)
    const userId = req.user!.id
    const { reason, notifyMembers }: DismissGroupRequest = req.body

    // 检查用户是否为群主
    const isOwner = await GroupModel.isOwner(groupId, userId)
    if (!isOwner) {
      return res.status(403).json({
        success: false,
        error: '只有群主可以解散群组',
      })
    }

    // 获取群组信息用于通知
    const group = await GroupModel.findById(groupId)
    if (!group) {
      return res.status(404).json({
        success: false,
        error: '群组不存在',
      })
    }

    // 如果需要通知成员，先获取成员列表
    let members = []
    if (notifyMembers) {
      members = await GroupModel.getMembers(groupId)
    }

    // 解散群组
    await GroupModel.dismiss(groupId, userId, reason)

    // TODO: 这里可以添加通知成员的逻辑
    // if (notifyMembers && members.length > 0) {
    //   await notifyGroupDismissal(members, group, reason)
    // }

    res.json({
      success: true,
      message: '群组已解散',
    })
  } catch (error) {
    console.error('Dismiss group error:', error)
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : '解散群组失败',
    })
  }
})

// 获取群组统计信息
router.get(
  '/:groupId/stats',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const groupId = parseInt(req.params.groupId)
      const userId = req.user!.id

      // 检查用户是否为群成员
      const isMember = await GroupModel.isMember(groupId, userId)
      if (!isMember) {
        return res.status(403).json({
          success: false,
          error: '您不是该群组成员',
        })
      }

      const stats = await GroupModel.getGroupStats(groupId)

      res.json({
        success: true,
        data: stats,
      })
    } catch (error) {
      console.error('Get group stats error:', error)
      res.status(500).json({
        success: false,
        error: '获取群组统计失败',
      })
    }
  }
)

// 获取群组操作日志
router.get(
  '/:groupId/logs',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const groupId = parseInt(req.params.groupId)
      const userId = req.user!.id
      const limit = parseInt(req.query.limit as string) || 50
      const offset = parseInt(req.query.offset as string) || 0

      // 检查用户是否为群主或管理员
      const isAdminOrOwner = await GroupModel.isAdminOrOwner(groupId, userId)
      if (!isAdminOrOwner) {
        return res.status(403).json({
          success: false,
          error: '只有群主或管理员可以查看操作日志',
        })
      }

      const logs = await GroupOperationLogModel.getGroupLogs(groupId, limit, offset)

      res.json({
        success: true,
        data: logs,
      })
    } catch (error) {
      console.error('Get group logs error:', error)
      res.status(500).json({
        success: false,
        error: '获取操作日志失败',
      })
    }
  }
)

export default router
