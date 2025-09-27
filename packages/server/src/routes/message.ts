import { Router, Request, Response } from 'express'
import { authenticateToken } from '../middleware/auth'
import { MessageModel } from '../models/Message'
import { FriendshipModel } from '../models/Friendship'
import { GroupModel } from '../models/Group'
import {
  ApiResponse,
  SendMessageRequest,
  GetMessagesRequest,
  MarkAsReadRequest,
  RecallMessageRequest,
  ForwardMessageRequest,
  MessageSearchRequest,
  MessageType,
} from '@shared/types'

const router = Router()

// 获取聊天会话列表
router.get('/sessions', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const sessions = await MessageModel.getChatSessions(req.user.id)

    // 为每个会话添加未读消息数量和最新消息
    const sessionsWithDetails = await Promise.all(
      sessions.map(async session => {
        const unreadCount = await MessageModel.getUnreadCount(req.user!.id, session.targetId)
        const lastMessage = await MessageModel.getLatestMessage(req.user!.id, session.targetId)

        return {
          ...session,
          unreadCount,
          lastMessage,
        }
      })
    )

    res.json({
      success: true,
      data: sessionsWithDetails,
    })
  } catch (error) {
    console.error('Get chat sessions error:', error)
    res.status(500).json({
      success: false,
      error: '获取聊天会话失败',
    })
  }
})

// 获取私聊消息历史
router.get(
  '/private/:userId',
  authenticateToken,
  async (req: Request<{ userId: string }, ApiResponse, {}, GetMessagesRequest>, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const targetUserId = parseInt(req.params.userId)
      if (isNaN(targetUserId)) {
        return res.status(400).json({
          success: false,
          error: '无效的用户ID',
        })
      }

      // 检查是否为好友关系
      const areFriends = await FriendshipModel.areFriends(req.user.id, targetUserId)
      if (!areFriends) {
        return res.status(403).json({
          success: false,
          error: '只能与好友聊天',
        })
      }

      const { limit = 50, before } = req.query
      const messages = await MessageModel.getPrivateMessages(req.user.id, targetUserId, {
        limit: parseInt(limit as string) || 50,
        before: before ? parseInt(before as string) : undefined,
      })

      res.json({
        success: true,
        data: messages,
      })
    } catch (error) {
      console.error('Get private messages error:', error)
      res.status(500).json({
        success: false,
        error: '获取消息历史失败',
      })
    }
  }
)

// 获取群聊消息历史
router.get(
  '/group/:groupId',
  authenticateToken,
  async (req: Request<{ groupId: string }, ApiResponse, {}, GetMessagesRequest>, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const groupId = parseInt(req.params.groupId)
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

      const { limit = 50, before } = req.query
      const messages = await MessageModel.getGroupMessages(groupId, {
        limit: parseInt(limit as string) || 50,
        before: before ? parseInt(before as string) : undefined,
      })

      res.json({
        success: true,
        data: messages,
      })
    } catch (error) {
      console.error('Get group messages error:', error)
      res.status(500).json({
        success: false,
        error: '获取群聊消息失败',
      })
    }
  }
)

// 发送消息（HTTP API，主要用于文件消息等）
router.post(
  '/',
  authenticateToken,
  async (req: Request<{}, ApiResponse, SendMessageRequest>, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const {
        toUserId,
        groupId,
        content,
        messageType = MessageType.TEXT,
        fileUrl,
        fileName,
        fileSize,
        replyToId,
        mentionedUserIds,
      } = req.body

      if (!content || content.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: '消息内容不能为空',
        })
      }

      if (!toUserId && !groupId) {
        return res.status(400).json({
          success: false,
          error: '必须指定接收者或群组',
        })
      }

      // 如果是私聊，检查好友关系
      if (toUserId) {
        const areFriends = await FriendshipModel.areFriends(req.user.id, toUserId)
        if (!areFriends) {
          return res.status(403).json({
            success: false,
            error: '只能与好友聊天',
          })
        }
      }

      // 如果是群聊，检查群组成员关系
      if (groupId) {
        const isMember = await GroupModel.isMember(groupId, req.user.id)
        if (!isMember) {
          return res.status(403).json({
            success: false,
            error: '您不是该群组成员',
          })
        }
      }

      const message = await MessageModel.create({
        fromUserId: req.user.id,
        toUserId,
        groupId,
        content: content.trim(),
        messageType,
        fileUrl,
        fileName,
        fileSize,
        replyToId,
        mentionedUserIds,
      })

      res.status(201).json({
        success: true,
        data: message,
        message: '消息发送成功',
      })

      // 通过 Socket.IO 广播给接收方/群成员，与 Socket 发送保持一致
      try {
        const io = req.app.get('io')
        if (toUserId) {
          const roomId = `private_${Math.min(req.user.id, toUserId)}_${Math.max(req.user.id, toUserId)}`
          io.to(roomId).emit('message:receive', message)
        } else if (groupId) {
          io.to(`group_${groupId}`).emit('message:receive', message)
        }
      } catch (e) {
        console.warn('Broadcast message over HTTP-send failed:', e)
      }
    } catch (error) {
      console.error('Send message error:', error)
      res.status(500).json({
        success: false,
        error: '发送消息失败',
      })
    }
  }
)

// 标记消息为已读
router.patch(
  '/read',
  authenticateToken,
  async (req: Request<{}, ApiResponse, MarkAsReadRequest>, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const { messageIds } = req.body

      if (!Array.isArray(messageIds) || messageIds.length === 0) {
        return res.status(400).json({
          success: false,
          error: '无效的消息ID列表',
        })
      }

      await MessageModel.markAsRead(messageIds, req.user.id)

      res.json({
        success: true,
        message: '消息已标记为已读',
      })
    } catch (error) {
      console.error('Mark messages as read error:', error)
      res.status(500).json({
        success: false,
        error: '标记消息失败',
      })
    }
  }
)

// 获取未读消息数量
router.get('/unread-count', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const { fromUserId } = req.query
    const count = await MessageModel.getUnreadCount(
      req.user.id,
      fromUserId ? parseInt(fromUserId as string) : undefined
    )

    res.json({
      success: true,
      data: { count },
    })
  } catch (error) {
    console.error('Get unread count error:', error)
    res.status(500).json({
      success: false,
      error: '获取未读消息数量失败',
    })
  }
})

// 删除消息
router.delete('/:id', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const messageId = parseInt(req.params.id)
    if (isNaN(messageId)) {
      return res.status(400).json({
        success: false,
        error: '无效的消息ID',
      })
    }

    await MessageModel.delete(messageId, req.user.id)

    res.json({
      success: true,
      message: '消息删除成功',
    })
  } catch (error) {
    console.error('Delete message error:', error)
    res.status(500).json({
      success: false,
      error: '删除消息失败',
    })
  }
})

// 撤回消息
router.post(
  '/:messageId/recall',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const messageId = parseInt(req.params.messageId)
      const { reason }: RecallMessageRequest = req.body

      await MessageModel.recallMessage(messageId, req.user.id, reason)

      res.json({
        success: true,
        message: '消息已撤回',
      })
    } catch (error) {
      console.error('Recall message error:', error)
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : '撤回消息失败',
      })
    }
  }
)

// 转发消息
router.post(
  '/:messageId/forward',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const messageId = parseInt(req.params.messageId)
      const { toUserIds, groupIds, content }: ForwardMessageRequest = req.body

      // 构建转发目标
      const targets: { toUserId?: number; groupId?: number }[] = []

      if (toUserIds) {
        targets.push(...toUserIds.map(userId => ({ toUserId: userId })))
      }

      if (groupIds) {
        targets.push(...groupIds.map(groupId => ({ groupId })))
      }

      if (targets.length === 0) {
        return res.status(400).json({
          success: false,
          error: '请选择转发目标',
        })
      }

      const forwardedMessages = await MessageModel.forwardMessage(
        messageId,
        req.user.id,
        targets,
        content
      )

      res.json({
        success: true,
        data: forwardedMessages,
        message: `消息已转发到${targets.length}个会话`,
      })
    } catch (error) {
      console.error('Forward message error:', error)
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : '转发消息失败',
      })
    }
  }
)

// 搜索消息
router.get('/search', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const { keyword, sessionType, sessionId, startDate, endDate, messageType, limit, offset } =
      req.query as any

    if (!keyword || keyword.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: '请输入搜索关键词',
      })
    }

    const result = await MessageModel.searchMessages({
      keyword: keyword.trim(),
      userId: req.user.id,
      sessionType,
      sessionId: sessionId ? parseInt(sessionId) : undefined,
      startDate,
      endDate,
      messageType: messageType ? parseInt(messageType) : undefined,
      limit: limit ? parseInt(limit) : 20,
      offset: offset ? parseInt(offset) : 0,
    })

    res.json({
      success: true,
      data: {
        messages: result.messages,
        total: result.total,
        hasMore: result.messages.length === (limit ? parseInt(limit) : 20),
      },
    })
  } catch (error) {
    console.error('Search messages error:', error)
    res.status(500).json({
      success: false,
      error: '搜索消息失败',
    })
  }
})

// 获取消息详情（包含回复和转发信息）
router.get(
  '/:messageId/details',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const messageId = parseInt(req.params.messageId)
      const message = await MessageModel.getMessageWithRelations(messageId)

      if (!message) {
        return res.status(404).json({
          success: false,
          error: '消息不存在',
        })
      }

      // 检查权限
      const hasAccess =
        message.fromUserId === req.user.id ||
        message.toUserId === req.user.id ||
        (message.groupId && (await GroupModel.isMember(message.groupId, req.user.id)))

      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          error: '无权访问此消息',
        })
      }

      res.json({
        success: true,
        data: message,
      })
    } catch (error) {
      console.error('Get message details error:', error)
      res.status(500).json({
        success: false,
        error: '获取消息详情失败',
      })
    }
  }
)

export default router
