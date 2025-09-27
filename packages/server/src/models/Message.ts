import { runQuery, getQuery, allQuery } from '../database/init'
import { Message, MessageType, User } from '@shared/types'

export class MessageModel {
  // 发送消息
  static async create(data: {
    fromUserId: number
    toUserId?: number
    groupId?: number
    content: string
    messageType?: MessageType
    fileUrl?: string
    fileName?: string
    fileSize?: number
    replyToId?: number
    forwardFromId?: number
    mentionedUserIds?: number[]
  }): Promise<Message> {
    const {
      fromUserId,
      toUserId,
      groupId,
      content,
      messageType = MessageType.TEXT,
      fileUrl,
      fileName,
      fileSize,
      replyToId,
      forwardFromId,
      mentionedUserIds,
    } = data

    // 验证消息目标
    if (!toUserId && !groupId) {
      throw new Error('消息必须指定接收者或群组')
    }

    if (toUserId && groupId) {
      throw new Error('消息不能同时指定接收者和群组')
    }

    // 插入消息
    const result = await runQuery(
      `INSERT INTO messages (
        from_user_id, to_user_id, group_id, content, message_type,
        file_url, file_name, file_size, is_read, reply_to_id, forward_from_id, mentioned_user_ids
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        fromUserId,
        toUserId || null,
        groupId || null,
        content,
        messageType,
        fileUrl || null,
        fileName || null,
        fileSize || null,
        false,
        replyToId || null,
        forwardFromId || null,
        mentionedUserIds ? JSON.stringify(mentionedUserIds) : null,
      ]
    )

    const message = await this.findById(result.id)
    if (!message) {
      throw new Error('消息创建失败')
    }

    return message
  }

  // 根据ID查找消息
  static async findById(id: number): Promise<Message | null> {
    const row = await getQuery(
      `
      SELECT 
        m.*,
        fu.id as from_user_id, fu.username as from_username, 
        fu.nickname as from_nickname, fu.avatar as from_avatar,
        fu.status as from_status, fu.last_online_at as from_last_online_at,
        fu.created_at as from_created_at,
        tu.id as to_user_id, tu.username as to_username,
        tu.nickname as to_nickname, tu.avatar as to_avatar,
        tu.status as to_status, tu.last_online_at as to_last_online_at,
        tu.created_at as to_created_at
      FROM messages m
      LEFT JOIN users fu ON m.from_user_id = fu.id
      LEFT JOIN users tu ON m.to_user_id = tu.id
      WHERE m.id = ?
    `,
      [id]
    )

    if (!row) {
      return null
    }

    return this.mapRowToMessage(row)
  }

  // 获取私聊消息历史
  static async getPrivateMessages(
    userId1: number,
    userId2: number,
    options: {
      limit?: number
      before?: number // 消息ID
      after?: number // 消息ID
    } = {}
  ): Promise<Message[]> {
    const { limit = 50, before, after } = options

    let sql = `
      SELECT 
        m.*,
        fu.id as from_user_id, fu.username as from_username, 
        fu.nickname as from_nickname, fu.avatar as from_avatar,
        fu.status as from_status, fu.last_online_at as from_last_online_at,
        fu.created_at as from_created_at,
        tu.id as to_user_id, tu.username as to_username,
        tu.nickname as to_nickname, tu.avatar as to_avatar,
        tu.status as to_status, tu.last_online_at as to_last_online_at,
        tu.created_at as to_created_at
      FROM messages m
      LEFT JOIN users fu ON m.from_user_id = fu.id
      LEFT JOIN users tu ON m.to_user_id = tu.id
      WHERE (
        (m.from_user_id = ? AND m.to_user_id = ?) OR 
        (m.from_user_id = ? AND m.to_user_id = ?)
      )
    `

    const params = [userId1, userId2, userId2, userId1]

    if (before) {
      sql += ' AND m.id < ?'
      params.push(before)
    }

    if (after) {
      sql += ' AND m.id > ?'
      params.push(after)
    }

    sql += ' ORDER BY m.created_at DESC LIMIT ?'
    params.push(limit)

    const rows = await allQuery(sql, params)
    return rows.map(row => this.mapRowToMessage(row)).reverse()
  }

  // 获取群聊消息历史
  static async getGroupMessages(
    groupId: number,
    options: {
      limit?: number
      before?: number
      after?: number
    } = {}
  ): Promise<Message[]> {
    const { limit = 50, before, after } = options

    let sql = `
      SELECT 
        m.*,
        fu.id as from_user_id, fu.username as from_username, 
        fu.nickname as from_nickname, fu.avatar as from_avatar,
        fu.status as from_status, fu.last_online_at as from_last_online_at,
        fu.created_at as from_created_at
      FROM messages m
      LEFT JOIN users fu ON m.from_user_id = fu.id
      WHERE m.group_id = ?
    `

    const params = [groupId]

    if (before) {
      sql += ' AND m.id < ?'
      params.push(before)
    }

    if (after) {
      sql += ' AND m.id > ?'
      params.push(after)
    }

    sql += ' ORDER BY m.created_at DESC LIMIT ?'
    params.push(limit)

    const rows = await allQuery(sql, params)
    return rows.map(row => this.mapRowToMessage(row)).reverse()
  }

  // 标记消息为已读
  static async markAsRead(messageIds: number[], userId: number): Promise<void> {
    if (messageIds.length === 0) return

    const placeholders = messageIds.map(() => '?').join(',')
    await runQuery(
      `UPDATE messages SET is_read = TRUE 
       WHERE id IN (${placeholders}) AND to_user_id = ?`,
      [...messageIds, userId]
    )
  }

  // 获取未读消息数量
  static async getUnreadCount(userId: number, fromUserId?: number): Promise<number> {
    let sql = 'SELECT COUNT(*) as count FROM messages WHERE to_user_id = ? AND is_read = FALSE'
    const params = [userId]

    if (fromUserId) {
      sql += ' AND from_user_id = ?'
      params.push(fromUserId)
    }

    const row = await getQuery(sql, params)
    return row?.count || 0
  }

  // 获取最新消息（用于会话列表）
  static async getLatestMessage(userId1: number, userId2: number): Promise<Message | null> {
    const row = await getQuery(
      `
      SELECT 
        m.*,
        fu.id as from_user_id, fu.username as from_username, 
        fu.nickname as from_nickname, fu.avatar as from_avatar,
        fu.status as from_status, fu.last_online_at as from_last_online_at,
        fu.created_at as from_created_at,
        tu.id as to_user_id, tu.username as to_username,
        tu.nickname as to_nickname, tu.avatar as to_avatar,
        tu.status as to_status, tu.last_online_at as to_last_online_at,
        tu.created_at as to_created_at
      FROM messages m
      LEFT JOIN users fu ON m.from_user_id = fu.id
      LEFT JOIN users tu ON m.to_user_id = tu.id
      WHERE (
        (m.from_user_id = ? AND m.to_user_id = ?) OR 
        (m.from_user_id = ? AND m.to_user_id = ?)
      )
      ORDER BY m.created_at DESC
      LIMIT 1
    `,
      [userId1, userId2, userId2, userId1]
    )

    if (!row) {
      return null
    }

    return this.mapRowToMessage(row)
  }

  // 删除消息
  static async delete(messageId: number, userId: number): Promise<void> {
    // 只允许删除自己发送的消息
    await runQuery('DELETE FROM messages WHERE id = ? AND from_user_id = ?', [messageId, userId])
  }

  // 获取用户的所有聊天会话
  static async getChatSessions(userId: number): Promise<any[]> {
    // 获取私聊会话
    const privateChats = await allQuery(
      `
      SELECT DISTINCT
        CASE 
          WHEN m.from_user_id = ? THEN m.to_user_id 
          ELSE m.from_user_id 
        END as other_user_id,
        u.username, u.nickname, u.avatar, u.status, u.last_online_at,
        MAX(m.created_at) as last_active_at
      FROM messages m
      JOIN users u ON (
        CASE 
          WHEN m.from_user_id = ? THEN m.to_user_id = u.id
          ELSE m.from_user_id = u.id
        END
      )
      WHERE m.from_user_id = ? OR m.to_user_id = ?
      GROUP BY other_user_id
      ORDER BY last_active_at DESC
    `,
      [userId, userId, userId, userId]
    )

    return privateChats.map(chat => ({
      id: `user_${chat.other_user_id}`,
      type: 'private',
      targetId: chat.other_user_id,
      target: {
        id: chat.other_user_id,
        username: chat.username,
        nickname: chat.nickname,
        avatar: chat.avatar,
        status: chat.status,
        lastOnlineAt: chat.last_online_at,
      },
      lastActiveAt: chat.last_active_at,
    }))
  }

  // 辅助方法：将数据库行映射为Message对象
  private static mapRowToMessage(row: any): Message {
    const message: Message = {
      id: row.id,
      fromUserId: row.from_user_id,
      toUserId: row.to_user_id,
      groupId: row.group_id,
      content: row.content,
      messageType: row.message_type,
      fileUrl: row.file_url,
      fileName: row.file_name,
      fileSize: row.file_size,
      isRead: Boolean(row.is_read),
      isRecalled: Boolean(row.is_recalled),
      recalledAt: row.recalled_at,
      recalledBy: row.recalled_by,
      replyToId: row.reply_to_id,
      forwardFromId: row.forward_from_id,
      mentionedUserIds: row.mentioned_user_ids ? JSON.parse(row.mentioned_user_ids) : undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }

    // 添加发送者信息
    if (row.from_user_id) {
      message.fromUser = {
        id: row.from_user_id,
        username: row.from_username,
        nickname: row.from_nickname,
        avatar: row.from_avatar,
        status: row.from_status,
        lastOnlineAt: row.from_last_online_at,
        createdAt: row.from_created_at,
      }
    }

    // 添加接收者信息（私聊）
    if (row.to_user_id) {
      message.toUser = {
        id: row.to_user_id,
        username: row.to_username,
        nickname: row.to_nickname,
        avatar: row.to_avatar,
        status: row.to_status,
        lastOnlineAt: row.to_last_online_at,
        createdAt: row.to_created_at,
      }
    }

    return message
  }

  // 撤回消息
  static async recallMessage(messageId: number, userId: number, reason?: string): Promise<boolean> {
    // 检查消息是否存在
    const message = await this.findById(messageId)
    if (!message) {
      throw new Error('消息不存在')
    }

    // 检查权限（只有发送者可以撤回，或者群主/管理员可以撤回群消息）
    if (message.fromUserId !== userId) {
      // 如果是群消息，检查是否为群主或管理员
      if (message.groupId) {
        const { GroupModel } = await import('./Group')
        const isAdminOrOwner = await GroupModel.isAdminOrOwner(message.groupId, userId)
        if (!isAdminOrOwner) {
          throw new Error('只有消息发送者或群管理员可以撤回消息')
        }
      } else {
        throw new Error('只有消息发送者可以撤回消息')
      }
    }

    // 检查时间限制（2分钟内可以撤回）
    const messageTime = new Date(message.createdAt).getTime()
    const currentTime = Date.now()
    const timeDiff = currentTime - messageTime
    const twoMinutes = 2 * 60 * 1000

    if (timeDiff > twoMinutes && message.fromUserId === userId) {
      throw new Error('消息发送超过2分钟，无法撤回')
    }

    // 更新消息状态
    await runQuery(
      `UPDATE messages
       SET is_recalled = TRUE, recalled_at = CURRENT_TIMESTAMP, recalled_by = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [userId, messageId]
    )

    return true
  }

  // 转发消息
  static async forwardMessage(
    originalMessageId: number,
    fromUserId: number,
    targets: { toUserId?: number; groupId?: number }[],
    content?: string
  ): Promise<Message[]> {
    // 检查原消息是否存在
    const originalMessage = await this.findById(originalMessageId)
    if (!originalMessage) {
      throw new Error('原消息不存在')
    }

    // 检查原消息是否已被撤回
    if (originalMessage.isRecalled) {
      throw new Error('已撤回的消息无法转发')
    }

    const forwardedMessages: Message[] = []

    for (const target of targets) {
      // 构建转发消息内容
      let forwardContent = `[转发] ${originalMessage.content}`
      if (content) {
        forwardContent = `${content}\n\n${forwardContent}`
      }

      // 创建转发消息
      const forwardedMessage = await this.create({
        fromUserId,
        toUserId: target.toUserId,
        groupId: target.groupId,
        content: forwardContent,
        messageType: MessageType.FORWARD,
        forwardFromId: originalMessageId,
      })

      forwardedMessages.push(forwardedMessage)
    }

    return forwardedMessages
  }

  // 搜索消息
  static async searchMessages(params: {
    keyword: string
    userId: number
    sessionType?: 'private' | 'group'
    sessionId?: number
    startDate?: string
    endDate?: string
    messageType?: MessageType
    limit?: number
    offset?: number
  }): Promise<{ messages: Message[]; total: number }> {
    const {
      keyword,
      userId,
      sessionType,
      sessionId,
      startDate,
      endDate,
      messageType,
      limit = 20,
      offset = 0,
    } = params

    let whereClause = `WHERE (m.from_user_id = ? OR m.to_user_id = ? OR EXISTS (
      SELECT 1 FROM group_members gm WHERE gm.group_id = m.group_id AND gm.user_id = ?
    )) AND m.is_recalled = FALSE`

    const queryParams: any[] = [userId, userId, userId]

    // 关键词搜索
    if (keyword) {
      whereClause += ` AND m.content LIKE ?`
      queryParams.push(`%${keyword}%`)
    }

    // 会话类型过滤
    if (sessionType === 'private') {
      whereClause += ` AND m.group_id IS NULL`
      if (sessionId) {
        whereClause += ` AND (m.to_user_id = ? OR m.from_user_id = ?)`
        queryParams.push(sessionId, sessionId)
      }
    } else if (sessionType === 'group') {
      whereClause += ` AND m.group_id IS NOT NULL`
      if (sessionId) {
        whereClause += ` AND m.group_id = ?`
        queryParams.push(sessionId)
      }
    }

    // 时间范围过滤
    if (startDate) {
      whereClause += ` AND m.created_at >= ?`
      queryParams.push(startDate)
    }
    if (endDate) {
      whereClause += ` AND m.created_at <= ?`
      queryParams.push(endDate)
    }

    // 消息类型过滤
    if (messageType !== undefined) {
      whereClause += ` AND m.message_type = ?`
      queryParams.push(messageType)
    }

    // 获取总数
    const countQuery = `
      SELECT COUNT(*) as total
      FROM messages m
      ${whereClause}
    `
    const countResult = await getQuery(countQuery, queryParams)
    const total = countResult?.total || 0

    // 获取消息列表
    const messagesQuery = `
      SELECT
        m.*,
        fu.username as from_username, fu.nickname as from_nickname, fu.avatar as from_avatar,
        fu.status as from_status, fu.last_online_at as from_last_online_at, fu.created_at as from_created_at,
        tu.username as to_username, tu.nickname as to_nickname, tu.avatar as to_avatar,
        tu.status as to_status, tu.last_online_at as to_last_online_at, tu.created_at as to_created_at
      FROM messages m
      LEFT JOIN users fu ON m.from_user_id = fu.id
      LEFT JOIN users tu ON m.to_user_id = tu.id
      ${whereClause}
      ORDER BY m.created_at DESC
      LIMIT ? OFFSET ?
    `

    const rows = await allQuery(messagesQuery, [...queryParams, limit, offset])
    const messages = rows.map(row => this.mapRowToMessage(row))

    return { messages, total }
  }

  // 获取消息的回复和转发信息
  static async getMessageWithRelations(messageId: number): Promise<Message | null> {
    const query = `
      SELECT
        m.*,
        fu.username as from_username, fu.nickname as from_nickname, fu.avatar as from_avatar,
        fu.status as from_status, fu.last_online_at as from_last_online_at, fu.created_at as from_created_at,
        tu.username as to_username, tu.nickname as to_nickname, tu.avatar as to_avatar,
        tu.status as to_status, tu.last_online_at as to_last_online_at, tu.created_at as to_created_at,
        rm.content as reply_content, rm.from_user_id as reply_from_user_id,
        rfu.nickname as reply_from_nickname,
        fm.content as forward_content, fm.from_user_id as forward_from_user_id,
        ffu.nickname as forward_from_nickname
      FROM messages m
      LEFT JOIN users fu ON m.from_user_id = fu.id
      LEFT JOIN users tu ON m.to_user_id = tu.id
      LEFT JOIN messages rm ON m.reply_to_id = rm.id
      LEFT JOIN users rfu ON rm.from_user_id = rfu.id
      LEFT JOIN messages fm ON m.forward_from_id = fm.id
      LEFT JOIN users ffu ON fm.from_user_id = ffu.id
      WHERE m.id = ?
    `

    const row = await getQuery(query, [messageId])
    if (!row) {
      return null
    }

    const message = this.mapRowToMessage(row)

    // 添加回复信息
    if (row.reply_content) {
      message.replyToMessage = {
        id: row.reply_to_id,
        content: row.reply_content,
        fromUserId: row.reply_from_user_id,
        fromUser: {
          id: row.reply_from_user_id,
          nickname: row.reply_from_nickname,
        },
      } as Message
    }

    // 添加转发信息
    if (row.forward_content) {
      message.forwardFromMessage = {
        id: row.forward_from_id,
        content: row.forward_content,
        fromUserId: row.forward_from_user_id,
        fromUser: {
          id: row.forward_from_user_id,
          nickname: row.forward_from_nickname,
        },
      } as Message
    }

    return message
  }
}
