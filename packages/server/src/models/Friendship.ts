import { runQuery, getQuery, allQuery } from '../database/init'
import {
  Friendship,
  FriendshipStatus,
  User,
  FriendVerificationQuestion,
  FriendRecommendation,
  UserContact,
} from '@shared/types'

export class FriendshipModel {
  // 发送好友请求
  static async sendRequest(data: {
    userId: number
    friendId: number
    message?: string
    groupName?: string
  }): Promise<Friendship> {
    const { userId, friendId, message, groupName } = data

    // 检查是否已经是好友或已发送请求
    const existingFriendship = await this.findByUserIds(userId, friendId)
    if (existingFriendship) {
      if (existingFriendship.status === FriendshipStatus.ACCEPTED) {
        throw new Error('已经是好友关系')
      } else if (existingFriendship.status === FriendshipStatus.PENDING) {
        throw new Error('已发送好友请求，请等待对方回应')
      } else if (existingFriendship.status === FriendshipStatus.BLOCKED) {
        throw new Error('无法发送好友请求')
      }
    }

    // 检查反向关系（对方是否已经发送请求给我）
    const reverseFriendship = await this.findByUserIds(friendId, userId)
    if (reverseFriendship && reverseFriendship.status === FriendshipStatus.PENDING) {
      // 如果对方已经发送请求给我，直接接受
      return this.acceptRequest(reverseFriendship.id, userId, groupName)
    }

    // 创建新的好友请求
    const result = await runQuery(
      `INSERT INTO friendships (user_id, friend_id, status, group_name, message) 
       VALUES (?, ?, ?, ?, ?)`,
      [userId, friendId, FriendshipStatus.PENDING, groupName || '我的好友', message]
    )

    const friendship = await this.findById(result.id)
    if (!friendship) {
      throw new Error('创建好友请求失败')
    }

    return friendship
  }

  // 接受好友请求
  static async acceptRequest(
    friendshipId: number,
    currentUserId: number,
    groupName?: string
  ): Promise<Friendship> {
    const friendship = await this.findById(friendshipId)
    if (!friendship) {
      throw new Error('好友请求不存在')
    }

    if (friendship.friendId !== currentUserId) {
      throw new Error('无权限操作此好友请求')
    }

    if (friendship.status !== FriendshipStatus.PENDING) {
      throw new Error('好友请求状态无效')
    }

    // 更新请求状态为已接受
    await runQuery(
      'UPDATE friendships SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [FriendshipStatus.ACCEPTED, friendshipId]
    )

    // 创建反向好友关系
    await runQuery(
      `INSERT INTO friendships (user_id, friend_id, status, group_name) 
       VALUES (?, ?, ?, ?)`,
      [currentUserId, friendship.userId, FriendshipStatus.ACCEPTED, groupName || '我的好友']
    )

    const updatedFriendship = await this.findById(friendshipId)
    if (!updatedFriendship) {
      throw new Error('接受好友请求失败')
    }

    return updatedFriendship
  }

  // 拒绝好友请求
  static async rejectRequest(friendshipId: number, currentUserId: number): Promise<void> {
    const friendship = await this.findById(friendshipId)
    if (!friendship) {
      throw new Error('好友请求不存在')
    }

    if (friendship.friendId !== currentUserId) {
      throw new Error('无权限操作此好友请求')
    }

    if (friendship.status !== FriendshipStatus.PENDING) {
      throw new Error('好友请求状态无效')
    }

    // 删除好友请求
    await runQuery('DELETE FROM friendships WHERE id = ?', [friendshipId])
  }

  // 删除好友
  static async removeFriend(userId: number, friendId: number): Promise<void> {
    // 删除双向好友关系
    await runQuery(
      'DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)',
      [userId, friendId, friendId, userId]
    )
  }

  // 获取好友列表
  static async getFriends(userId: number): Promise<Friendship[]> {
    const rows = await allQuery(
      `
      SELECT 
        f.id, f.user_id, f.friend_id, f.status, f.group_name, f.message,
        f.created_at, f.updated_at,
        u.id as friend_user_id, u.username as friend_username, 
        u.nickname as friend_nickname, u.avatar as friend_avatar, 
        u.status as friend_status, u.last_online_at as friend_last_online_at,
        u.created_at as friend_created_at
      FROM friendships f
      JOIN users u ON f.friend_id = u.id
      WHERE f.user_id = ? AND f.status = ?
      ORDER BY f.group_name, u.nickname
    `,
      [userId, FriendshipStatus.ACCEPTED]
    )

    return rows.map(row => ({
      id: row.id,
      userId: row.user_id,
      friendId: row.friend_id,
      status: row.status,
      groupName: row.group_name,
      message: row.message,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      friend: {
        id: row.friend_user_id,
        username: row.friend_username,
        nickname: row.friend_nickname,
        avatar: row.friend_avatar,
        status: row.friend_status,
        lastOnlineAt: row.friend_last_online_at,
        createdAt: row.friend_created_at,
      },
    }))
  }

  // 获取待处理的好友请求
  static async getPendingRequests(userId: number): Promise<Friendship[]> {
    const rows = await allQuery(
      `
      SELECT 
        f.id, f.user_id, f.friend_id, f.status, f.group_name, f.message,
        f.created_at, f.updated_at,
        u.id as friend_user_id, u.username as friend_username, 
        u.nickname as friend_nickname, u.avatar as friend_avatar, 
        u.status as friend_status, u.last_online_at as friend_last_online_at,
        u.created_at as friend_created_at
      FROM friendships f
      JOIN users u ON f.user_id = u.id
      WHERE f.friend_id = ? AND f.status = ?
      ORDER BY f.created_at DESC
    `,
      [userId, FriendshipStatus.PENDING]
    )

    return rows.map(row => ({
      id: row.id,
      userId: row.user_id,
      friendId: row.friend_id,
      status: row.status,
      groupName: row.group_name,
      message: row.message,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      friend: {
        id: row.friend_user_id,
        username: row.friend_username,
        nickname: row.friend_nickname,
        avatar: row.friend_avatar,
        status: row.friend_status,
        lastOnlineAt: row.friend_last_online_at,
        createdAt: row.friend_created_at,
      },
    }))
  }

  // 根据ID查找好友关系
  static async findById(id: number): Promise<Friendship | null> {
    const row = await getQuery('SELECT * FROM friendships WHERE id = ?', [id])

    if (!row) {
      return null
    }

    return {
      id: row.id,
      userId: row.user_id,
      friendId: row.friend_id,
      status: row.status,
      groupName: row.group_name,
      message: row.message,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }

  // 根据用户ID查找好友关系
  static async findByUserIds(userId: number, friendId: number): Promise<Friendship | null> {
    const row = await getQuery('SELECT * FROM friendships WHERE user_id = ? AND friend_id = ?', [
      userId,
      friendId,
    ])

    if (!row) {
      return null
    }

    return {
      id: row.id,
      userId: row.user_id,
      friendId: row.friend_id,
      status: row.status,
      groupName: row.group_name,
      message: row.message,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }

  // 检查是否为好友
  static async areFriends(userId: number, friendId: number): Promise<boolean> {
    const friendship = await this.findByUserIds(userId, friendId)
    return friendship?.status === FriendshipStatus.ACCEPTED
  }

  // 更新好友分组
  static async updateGroup(userId: number, friendId: number, groupName: string): Promise<void> {
    await runQuery(
      'UPDATE friendships SET group_name = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND friend_id = ?',
      [groupName, userId, friendId]
    )
  }

  // 获取好友分组列表
  static async getFriendGroups(userId: number): Promise<string[]> {
    const rows = await allQuery(
      'SELECT DISTINCT group_name FROM friendships WHERE user_id = ? AND status = ? ORDER BY group_name',
      [userId, FriendshipStatus.ACCEPTED]
    )

    return rows.map(row => row.group_name)
  }

  // 更新好友备注
  static async updateRemark(userId: number, friendId: number, remark: string): Promise<void> {
    await runQuery(
      'UPDATE friendships SET remark = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND friend_id = ? AND status = ?',
      [remark, userId, friendId, FriendshipStatus.ACCEPTED]
    )
  }

  // 拉黑好友
  static async blockFriend(userId: number, friendId: number): Promise<void> {
    // 更新双向关系为拉黑状态
    await runQuery(
      'UPDATE friendships SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)',
      [FriendshipStatus.BLOCKED, userId, friendId, friendId, userId]
    )
  }

  // 解除拉黑
  static async unblockFriend(userId: number, friendId: number): Promise<void> {
    // 删除拉黑关系，需要重新添加好友
    await runQuery(
      'DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)',
      [userId, friendId, friendId, userId]
    )
  }

  // 批量删除好友
  static async batchRemoveFriends(userId: number, friendIds: number[]): Promise<void> {
    if (friendIds.length === 0) return

    const placeholders = friendIds.map(() => '?').join(',')
    const params = [userId, ...friendIds, userId, ...friendIds]

    await runQuery(
      `DELETE FROM friendships
       WHERE (user_id = ? AND friend_id IN (${placeholders}))
       OR (user_id IN (${placeholders}) AND friend_id = ?)`,
      params
    )
  }

  // 批量移动好友到分组
  static async batchMoveToGroup(
    userId: number,
    friendIds: number[],
    groupName: string
  ): Promise<void> {
    if (friendIds.length === 0) return

    const placeholders = friendIds.map(() => '?').join(',')
    const params = [groupName, userId, ...friendIds]

    await runQuery(
      `UPDATE friendships
       SET group_name = ?, updated_at = CURRENT_TIMESTAMP
       WHERE user_id = ? AND friend_id IN (${placeholders}) AND status = ?`,
      [...params, FriendshipStatus.ACCEPTED]
    )
  }

  // 批量拉黑好友
  static async batchBlockFriends(userId: number, friendIds: number[]): Promise<void> {
    if (friendIds.length === 0) return

    const placeholders = friendIds.map(() => '?').join(',')
    const params = [FriendshipStatus.BLOCKED, userId, ...friendIds, userId, ...friendIds]

    await runQuery(
      `UPDATE friendships
       SET status = ?, updated_at = CURRENT_TIMESTAMP
       WHERE (user_id = ? AND friend_id IN (${placeholders}))
       OR (user_id IN (${placeholders}) AND friend_id = ?)`,
      params
    )
  }

  // 获取被拉黑的用户列表
  static async getBlockedUsers(userId: number): Promise<User[]> {
    const rows = await allQuery(
      `
      SELECT u.id, u.username, u.nickname, u.avatar, u.status, u.last_online_at, u.created_at
      FROM friendships f
      JOIN users u ON f.friend_id = u.id
      WHERE f.user_id = ? AND f.status = ?
      ORDER BY f.updated_at DESC
    `,
      [userId, FriendshipStatus.BLOCKED]
    )

    return rows.map(row => ({
      id: row.id,
      username: row.username,
      nickname: row.nickname,
      avatar: row.avatar,
      status: row.status,
      lastOnlineAt: row.last_online_at,
      createdAt: row.created_at,
    }))
  }
}
