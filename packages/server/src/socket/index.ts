import { Server, Socket } from 'socket.io'
import { verifyToken } from '../utils/jwt'
import { UserModel } from '../models/User'
import { MessageModel } from '../models/Message'
import { FriendshipModel } from '../models/Friendship'
import { GroupModel } from '../models/Group'
import { UserStatus, SendMessageData, TypingData, MessageType } from '@shared/types'
import { logger } from '../utils/logger'

interface AuthenticatedSocket extends Socket {
  userId?: number
  username?: string
}

// 在线用户管理
const onlineUsers = new Map<number, string>() // userId -> socketId

export function setupSocketHandlers(io: Server) {
  // Socket.IO 身份验证中间件
  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token

      if (!token) {
        return next(new Error('缺少访问令牌'))
      }

      const payload = verifyToken(token)
      const user = await UserModel.findById(payload.userId)

      if (!user) {
        return next(new Error('用户不存在'))
      }

      socket.userId = user.id
      socket.username = user.username

      next()
    } catch (error) {
      next(new Error('身份验证失败'))
    }
  })

  io.on('connection', (socket: AuthenticatedSocket) => {
    logger.info(`✅ User ${socket.username} connected (${socket.id})`)

    // 用户上线
    handleUserJoin(socket)

    // 用户离线
    socket.on('disconnect', () => {
      handleUserLeave(socket)
    })

    // 发送消息
    socket.on('message:send', data => {
      handleSendMessage(socket, data)
    })

    // 正在输入
    socket.on('message:typing', data => {
      handleTyping(socket, data)
    })

    // 标记消息为已读
    socket.on('message:read', async data => {
      await handleMarkAsRead(socket, data)
    })

    // 加入房间（用于群聊）
    socket.on('room:join', roomId => {
      socket.join(roomId)
      logger.info(`User ${socket.username} joined room ${roomId}`)
    })

    // 离开房间
    socket.on('room:leave', roomId => {
      socket.leave(roomId)
      logger.info(`User ${socket.username} left room ${roomId}`)
    })

    // 加入私聊房间（用于接收消息）
    socket.on('chat:join', targetUserId => {
      const roomId = `private_${Math.min(socket.userId!, targetUserId)}_${Math.max(socket.userId!, targetUserId)}`
      socket.join(roomId)
      logger.info(`User ${socket.username} joined private chat room ${roomId}`)
    })

    // 离开私聊房间
    socket.on('chat:leave', targetUserId => {
      const roomId = `private_${Math.min(socket.userId!, targetUserId)}_${Math.max(socket.userId!, targetUserId)}`
      socket.leave(roomId)
      logger.info(`User ${socket.username} left private chat room ${roomId}`)
    })

    // 监听用户状态变更
    socket.on('user:changeStatus', data => {
      handleStatusChange(socket, data)
    })

    // 好友相关事件
    socket.on('friend:sendRequest', data => {
      handleFriendRequest(socket, data)
    })

    socket.on('friend:requestHandled', data => {
      handleFriendRequestResult(socket, data)
    })

    socket.on('friend:removed', data => {
      handleFriendRemoved(socket, data)
    })

    socket.on('friend:blocked', data => {
      handleFriendBlocked(socket, data)
    })
  })

  // 处理用户上线
  async function handleUserJoin(socket: AuthenticatedSocket) {
    if (!socket.userId) return

    try {
      // 更新用户状态为在线，并更新最后在线时间
      await UserModel.updateStatus(socket.userId, UserStatus.ONLINE)
      await UserModel.updateLastOnline(socket.userId)

      // 记录在线用户
      onlineUsers.set(socket.userId, socket.id)

      // 通知好友该用户上线
      await broadcastToFriends(socket.userId, 'user:online', {
        userId: socket.userId,
        status: UserStatus.ONLINE,
        lastOnlineAt: new Date().toISOString(),
      })

      logger.info(`📱 User ${socket.username} is now online`)
    } catch (error) {
      logger.error('Error handling user join:', error)
    }
  }

  // 处理用户离线
  async function handleUserLeave(socket: AuthenticatedSocket) {
    if (!socket.userId) return

    try {
      // 更新用户状态为离线，并更新最后在线时间
      await UserModel.updateStatus(socket.userId, UserStatus.OFFLINE)
      await UserModel.updateLastOnline(socket.userId)

      // 移除在线用户记录
      onlineUsers.delete(socket.userId)

      // 通知好友该用户离线
      await broadcastToFriends(socket.userId, 'user:offline', {
        userId: socket.userId,
        status: UserStatus.OFFLINE,
        lastOnlineAt: new Date().toISOString(),
      })

      logger.info(`📴 User ${socket.username} is now offline`)
    } catch (error) {
      logger.error('Error handling user leave:', error)
    }
  }

  // 处理用户状态变更
  async function handleStatusChange(socket: AuthenticatedSocket, data: { status: UserStatus }) {
    if (!socket.userId) return

    try {
      const { status } = data

      // 验证状态值
      if (!Object.values(UserStatus).includes(status)) {
        socket.emit('error', { message: '无效的状态值' })
        return
      }

      // 更新用户状态
      await UserModel.updateStatus(socket.userId, status)

      // 如果状态变为在线，更新最后在线时间
      if (status === UserStatus.ONLINE) {
        await UserModel.updateLastOnline(socket.userId)
      }

      // 通知好友状态变更
      await broadcastToFriends(socket.userId, 'user:statusChanged', {
        userId: socket.userId,
        status,
        lastOnlineAt: new Date().toISOString(),
      })

      // 确认状态变更
      socket.emit('user:statusChanged', {
        userId: socket.userId,
        status,
        lastOnlineAt: new Date().toISOString(),
      })

      logger.info(`🔄 User ${socket.username} changed status to ${status}`)
    } catch (error) {
      logger.error('Error handling status change:', error)
      socket.emit('error', { message: '状态更新失败' })
    }
  }

  // 处理发送消息
  async function handleSendMessage(socket: AuthenticatedSocket, data: SendMessageData) {
    if (!socket.userId) return

    try {
      const { toUserId, groupId, content, messageType = MessageType.TEXT } = data

      // 验证消息内容
      if (!content || content.trim().length === 0) {
        socket.emit('message:error', { error: '消息内容不能为空' })
        return
      }

      // 验证目标
      if (!toUserId && !groupId) {
        socket.emit('message:error', { error: '必须指定接收者或群组' })
        return
      }

      // 如果是私聊，检查好友关系
      if (toUserId) {
        const areFriends = await FriendshipModel.areFriends(socket.userId, toUserId)
        if (!areFriends) {
          socket.emit('message:error', { error: '只能与好友聊天' })
          return
        }
      }

      // 如果是群聊，检查群组成员关系
      if (groupId) {
        const isMember = await GroupModel.isMember(groupId, socket.userId)
        if (!isMember) {
          socket.emit('message:error', { error: '您不是该群组成员' })
          return
        }
      }

      // 创建消息
      const message = await MessageModel.create({
        fromUserId: socket.userId,
        toUserId,
        groupId,
        content: content.trim(),
        messageType,
      })

      // 发送给发送者确认
      socket.emit('message:sent', message)

      // 发送给接收者
      if (toUserId) {
        // 私聊消息
        const sent = sendToUser(toUserId, 'message:receive', message)
        if (!sent) {
          logger.info(`User ${toUserId} is offline, message stored`)
        }
      } else if (groupId) {
        // 群聊消息
        sendToRoom(`group_${groupId}`, 'message:receive', message)
      }

      logger.info(
        `📨 Message sent from ${socket.username} to ${toUserId ? `user ${toUserId}` : `group ${groupId}`}`
      )
    } catch (error) {
      logger.error('Send message error:', error)
      socket.emit('message:error', {
        error: error instanceof Error ? error.message : '发送消息失败',
      })
    }
  }

  // 处理正在输入
  function handleTyping(socket: AuthenticatedSocket, data: TypingData) {
    if (!socket.userId) return

    const { toUserId, groupId, isTyping } = data

    // 转发正在输入状态
    if (toUserId) {
      // 私聊正在输入
      sendToUser(toUserId, isTyping ? 'message:typing:start' : 'message:typing:stop', {
        fromUserId: socket.userId,
        toUserId,
      })
    } else if (groupId) {
      // 群聊正在输入
      socket
        .to(`group_${groupId}`)
        .emit(isTyping ? 'message:typing:start' : 'message:typing:stop', {
          fromUserId: socket.userId,
          groupId,
        })
    }

    logger.info(
      `⌨️ User ${socket.username} is ${isTyping ? 'typing' : 'stopped typing'} to ${toUserId ? `user ${toUserId}` : `group ${groupId}`}`
    )
  }

  // 处理标记消息为已读
  async function handleMarkAsRead(socket: AuthenticatedSocket, data: { messageIds: number[] }) {
    if (!socket.userId) return

    try {
      const { messageIds } = data

      if (!Array.isArray(messageIds) || messageIds.length === 0) {
        socket.emit('message:error', { error: '无效的消息ID列表' })
        return
      }

      await MessageModel.markAsRead(messageIds, socket.userId)

      // 通知发送者消息已被读取
      for (const messageId of messageIds) {
        const message = await MessageModel.findById(messageId)
        if (message && message.fromUserId) {
          sendToUser(message.fromUserId, 'message:read', {
            messageId,
            readBy: socket.userId,
            readAt: new Date().toISOString(),
          })
        }
      }

      socket.emit('message:read:success', { messageIds })
      logger.info(`📖 User ${socket.username} marked ${messageIds.length} messages as read`)
    } catch (error) {
      logger.error('Mark as read error:', error)
      socket.emit('message:error', {
        error: error instanceof Error ? error.message : '标记已读失败',
      })
    }
  }

  // 获取在线用户列表
  function getOnlineUserIds(): number[] {
    return Array.from(onlineUsers.keys())
  }

  // 向特定用户发送消息
  function sendToUser(userId: number, event: string, data: any) {
    const socketId = onlineUsers.get(userId)
    if (socketId) {
      io.to(socketId).emit(event, data)
      return true
    }
    return false
  }

  // 向房间发送消息
  function sendToRoom(roomId: string, event: string, data: any) {
    io.to(roomId).emit(event, data)
  }

  // 向用户的好友广播消息
  async function broadcastToFriends(userId: number, event: string, data: any) {
    try {
      const friends = await FriendshipModel.getFriends(userId)

      for (const friendship of friends) {
        const friendId = friendship.friend?.id
        if (friendId) {
          sendToUser(friendId, event, data)
        }
      }
    } catch (error) {
      logger.error('Error broadcasting to friends:', error)
    }
  }

  // 处理好友申请通知
  async function handleFriendRequest(
    socket: AuthenticatedSocket,
    data: { friendId: number; message?: string }
  ) {
    try {
      if (!socket.userId) return

      // 通知目标用户收到好友申请
      const sent = sendToUser(data.friendId, 'friend:requestReceived', {
        fromUserId: socket.userId,
        fromUsername: socket.username,
        message: data.message,
        timestamp: new Date().toISOString(),
      })

      if (sent) {
        logger.info(
          `📬 Friend request notification sent from ${socket.username} to user ${data.friendId}`
        )
      }
    } catch (error) {
      logger.error('Send friend request notification error:', error)
    }
  }

  // 处理好友申请结果通知
  async function handleFriendRequestResult(
    socket: AuthenticatedSocket,
    data: { friendId: number; accepted: boolean }
  ) {
    try {
      if (!socket.userId) return

      // 通知申请者好友申请结果
      sendToUser(data.friendId, 'friend:requestResult', {
        fromUserId: socket.userId,
        fromUsername: socket.username,
        accepted: data.accepted,
        timestamp: new Date().toISOString(),
      })

      // 如果接受了好友申请，双方都收到好友上线通知
      if (data.accepted) {
        sendToUser(data.friendId, 'friend:added', {
          userId: socket.userId,
          username: socket.username,
          timestamp: new Date().toISOString(),
        })

        sendToUser(socket.userId, 'friend:added', {
          userId: data.friendId,
          timestamp: new Date().toISOString(),
        })

        logger.info(
          `🤝 Friend relationship established between ${socket.username} and user ${data.friendId}`
        )
      }
    } catch (error) {
      logger.error('Handle friend request result notification error:', error)
    }
  }

  // 处理好友删除通知
  async function handleFriendRemoved(socket: AuthenticatedSocket, data: { friendId: number }) {
    try {
      if (!socket.userId) return

      // 通知被删除的好友
      sendToUser(data.friendId, 'friend:removed', {
        fromUserId: socket.userId,
        fromUsername: socket.username,
        timestamp: new Date().toISOString(),
      })

      logger.info(`💔 Friend removed: ${socket.username} removed user ${data.friendId}`)
    } catch (error) {
      logger.error('Friend removed notification error:', error)
    }
  }

  // 处理好友拉黑通知
  async function handleFriendBlocked(socket: AuthenticatedSocket, data: { friendId: number }) {
    try {
      if (!socket.userId) return

      // 通知被拉黑的用户（可选，根据产品需求）
      sendToUser(data.friendId, 'friend:blocked', {
        fromUserId: socket.userId,
        timestamp: new Date().toISOString(),
      })

      logger.info(`🚫 Friend blocked: ${socket.username} blocked user ${data.friendId}`)
    } catch (error) {
      logger.error('Friend blocked notification error:', error)
    }
  }

  return {
    getOnlineUserIds,
    sendToUser,
    sendToRoom,
    broadcastToFriends,
  }
}
