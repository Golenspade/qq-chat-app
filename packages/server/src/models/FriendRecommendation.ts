import { runQuery, getQuery, allQuery } from '../database/init'
import { FriendRecommendation, User, FriendshipStatus } from '@shared/types'

export class FriendRecommendationModel {
  // 生成好友推荐
  static async generateRecommendations(userId: number): Promise<void> {
    // 清除旧的推荐
    await runQuery(
      'DELETE FROM friend_recommendations WHERE user_id = ? AND created_at < datetime("now", "-7 days")',
      [userId]
    )

    // 基于共同好友的推荐
    await this.generateMutualFriendsRecommendations(userId)

    // 基于相似兴趣的推荐（这里简化为随机推荐）
    await this.generateRandomRecommendations(userId)
  }

  // 基于共同好友生成推荐
  private static async generateMutualFriendsRecommendations(userId: number): Promise<void> {
    const query = `
      INSERT OR IGNORE INTO friend_recommendations (user_id, recommended_user_id, reason, mutual_friends_count, score)
      SELECT 
        ? as user_id,
        f2.friend_id as recommended_user_id,
        '共同好友' as reason,
        COUNT(*) as mutual_friends_count,
        COUNT(*) * 0.8 as score
      FROM friendships f1
      JOIN friendships f2 ON f1.friend_id = f2.user_id
      WHERE f1.user_id = ? 
        AND f1.status = ?
        AND f2.status = ?
        AND f2.friend_id != ?
        AND f2.friend_id NOT IN (
          SELECT friend_id FROM friendships 
          WHERE user_id = ? AND status IN (?, ?)
        )
        AND f2.friend_id NOT IN (
          SELECT recommended_user_id FROM friend_recommendations 
          WHERE user_id = ? AND is_dismissed = TRUE
        )
      GROUP BY f2.friend_id
      HAVING COUNT(*) >= 2
    `

    await runQuery(query, [
      userId,
      userId,
      FriendshipStatus.ACCEPTED,
      FriendshipStatus.ACCEPTED,
      userId,
      userId,
      FriendshipStatus.ACCEPTED,
      FriendshipStatus.BLOCKED,
      userId,
    ])
  }

  // 生成随机推荐
  private static async generateRandomRecommendations(userId: number): Promise<void> {
    const query = `
      INSERT OR IGNORE INTO friend_recommendations (user_id, recommended_user_id, reason, mutual_friends_count, score)
      SELECT 
        ? as user_id,
        u.id as recommended_user_id,
        '可能认识的人' as reason,
        0 as mutual_friends_count,
        0.3 as score
      FROM users u
      WHERE u.id != ?
        AND u.id NOT IN (
          SELECT friend_id FROM friendships 
          WHERE user_id = ? AND status IN (?, ?)
        )
        AND u.id NOT IN (
          SELECT recommended_user_id FROM friend_recommendations 
          WHERE user_id = ? AND is_dismissed = TRUE
        )
        AND u.created_at > datetime("now", "-30 days")
      ORDER BY RANDOM()
      LIMIT 5
    `

    await runQuery(query, [
      userId,
      userId,
      userId,
      FriendshipStatus.ACCEPTED,
      FriendshipStatus.BLOCKED,
      userId,
    ])
  }

  // 获取用户的好友推荐
  static async getRecommendations(userId: number): Promise<FriendRecommendation[]> {
    const rows = await allQuery(
      `
      SELECT 
        fr.id, fr.user_id, fr.recommended_user_id, fr.reason, 
        fr.mutual_friends_count, fr.score, fr.is_dismissed, fr.created_at,
        u.id as rec_user_id, u.username as rec_username, 
        u.nickname as rec_nickname, u.avatar as rec_avatar, 
        u.status as rec_status, u.last_online_at as rec_last_online_at,
        u.created_at as rec_created_at
      FROM friend_recommendations fr
      JOIN users u ON fr.recommended_user_id = u.id
      WHERE fr.user_id = ? AND fr.is_dismissed = FALSE
      ORDER BY fr.score DESC, fr.created_at DESC
      LIMIT 20
    `,
      [userId]
    )

    const recommendations: FriendRecommendation[] = []

    for (const row of rows) {
      const recommendation: FriendRecommendation = {
        id: row.id,
        userId: row.user_id,
        recommendedUserId: row.recommended_user_id,
        reason: row.reason,
        mutualFriendsCount: row.mutual_friends_count,
        score: row.score,
        isDismissed: row.is_dismissed,
        createdAt: row.created_at,
        recommendedUser: {
          id: row.rec_user_id,
          username: row.rec_username,
          nickname: row.rec_nickname,
          avatar: row.rec_avatar,
          status: row.rec_status,
          lastOnlineAt: row.rec_last_online_at,
          createdAt: row.rec_created_at,
        },
      }

      // 获取共同好友列表
      if (row.mutual_friends_count > 0) {
        recommendation.mutualFriends = await this.getMutualFriends(userId, row.recommended_user_id)
      }

      recommendations.push(recommendation)
    }

    return recommendations
  }

  // 获取共同好友
  static async getMutualFriends(userId: number, targetUserId: number): Promise<User[]> {
    const rows = await allQuery(
      `
      SELECT DISTINCT u.id, u.username, u.nickname, u.avatar, u.status, u.last_online_at, u.created_at
      FROM users u
      JOIN friendships f1 ON u.id = f1.friend_id
      JOIN friendships f2 ON u.id = f2.friend_id
      WHERE f1.user_id = ? AND f1.status = ?
        AND f2.user_id = ? AND f2.status = ?
      ORDER BY u.nickname
    `,
      [userId, FriendshipStatus.ACCEPTED, targetUserId, FriendshipStatus.ACCEPTED]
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

  // 忽略推荐
  static async dismissRecommendation(userId: number, recommendationId: number): Promise<void> {
    await runQuery(
      'UPDATE friend_recommendations SET is_dismissed = TRUE WHERE id = ? AND user_id = ?',
      [recommendationId, userId]
    )
  }

  // 根据ID查找推荐
  static async findById(id: number): Promise<FriendRecommendation | null> {
    const row = await getQuery('SELECT * FROM friend_recommendations WHERE id = ?', [id])

    if (!row) {
      return null
    }

    return {
      id: row.id,
      userId: row.user_id,
      recommendedUserId: row.recommended_user_id,
      reason: row.reason,
      mutualFriendsCount: row.mutual_friends_count,
      score: row.score,
      isDismissed: row.is_dismissed,
      createdAt: row.created_at,
    }
  }

  // 清理过期推荐
  static async cleanupExpiredRecommendations(): Promise<void> {
    await runQuery(
      'DELETE FROM friend_recommendations WHERE created_at < datetime("now", "-30 days")'
    )
  }
}
