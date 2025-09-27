import { runQuery, getQuery, allQuery } from '../database/init'
import { LoginAttempt } from '@shared/types'

export class LoginAttemptModel {
  // 记录登录尝试
  static async recordAttempt(
    username: string,
    ipAddress: string,
    userAgent: string,
    success: boolean,
    userId?: number,
    failureReason?: string
  ): Promise<LoginAttempt> {
    const result = await runQuery(
      `INSERT INTO login_attempts (user_id, username, ip_address, user_agent, success, failure_reason)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId || null, username, ipAddress, userAgent, success, failureReason || null]
    )

    const attempt = await this.findById(result.id)
    if (!attempt) {
      throw new Error('创建登录记录失败')
    }

    return attempt
  }

  // 根据ID查找登录尝试
  static async findById(id: number): Promise<LoginAttempt | null> {
    const row = await getQuery('SELECT * FROM login_attempts WHERE id = ?', [id])

    if (!row) {
      return null
    }

    return this.mapRowToAttempt(row)
  }

  // 获取用户的登录尝试历史
  static async getUserAttempts(userId: number, limit: number = 50): Promise<LoginAttempt[]> {
    const rows = await allQuery(
      'SELECT * FROM login_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
      [userId, limit]
    )

    return rows.map(row => this.mapRowToAttempt(row))
  }

  // 获取IP地址的登录尝试
  static async getIpAttempts(ipAddress: string, limit: number = 50): Promise<LoginAttempt[]> {
    const rows = await allQuery(
      'SELECT * FROM login_attempts WHERE ip_address = ? ORDER BY created_at DESC LIMIT ?',
      [ipAddress, limit]
    )

    return rows.map(row => this.mapRowToAttempt(row))
  }

  // 检查用户是否被锁定
  static async isUserLocked(
    username: string,
    maxAttempts: number = 5,
    lockoutMinutes: number = 15
  ): Promise<boolean> {
    const cutoffTime = new Date(Date.now() - lockoutMinutes * 60 * 1000).toISOString()

    const row = await getQuery(
      `SELECT COUNT(*) as failed_count
       FROM login_attempts 
       WHERE username = ? AND success = FALSE AND created_at > ?`,
      [username, cutoffTime]
    )

    return row.failed_count >= maxAttempts
  }

  // 检查IP是否被锁定
  static async isIpLocked(
    ipAddress: string,
    maxAttempts: number = 10,
    lockoutMinutes: number = 30
  ): Promise<boolean> {
    const cutoffTime = new Date(Date.now() - lockoutMinutes * 60 * 1000).toISOString()

    const row = await getQuery(
      `SELECT COUNT(*) as failed_count
       FROM login_attempts 
       WHERE ip_address = ? AND success = FALSE AND created_at > ?`,
      [ipAddress, cutoffTime]
    )

    return row.failed_count >= maxAttempts
  }

  // 获取用户剩余锁定时间
  static async getUserLockoutTime(username: string, lockoutMinutes: number = 15): Promise<number> {
    const cutoffTime = new Date(Date.now() - lockoutMinutes * 60 * 1000).toISOString()

    const row = await getQuery(
      `SELECT MAX(created_at) as last_failed_at
       FROM login_attempts 
       WHERE username = ? AND success = FALSE AND created_at > ?`,
      [username, cutoffTime]
    )

    if (!row.last_failed_at) {
      return 0
    }

    const lastFailedTime = new Date(row.last_failed_at).getTime()
    const unlockTime = lastFailedTime + lockoutMinutes * 60 * 1000
    const remainingTime = Math.max(0, unlockTime - Date.now())

    return Math.ceil(remainingTime / 1000) // 返回秒数
  }

  // 清除用户的失败记录（成功登录后）
  static async clearUserFailures(username: string): Promise<void> {
    await runQuery('DELETE FROM login_attempts WHERE username = ? AND success = FALSE', [username])
  }

  // 获取登录统计
  static async getLoginStats(days: number = 7): Promise<{
    totalAttempts: number
    successfulLogins: number
    failedAttempts: number
    uniqueUsers: number
    uniqueIps: number
  }> {
    const cutoffTime = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()

    const stats = await getQuery(
      `SELECT 
         COUNT(*) as total_attempts,
         SUM(CASE WHEN success = TRUE THEN 1 ELSE 0 END) as successful_logins,
         SUM(CASE WHEN success = FALSE THEN 1 ELSE 0 END) as failed_attempts,
         COUNT(DISTINCT username) as unique_users,
         COUNT(DISTINCT ip_address) as unique_ips
       FROM login_attempts 
       WHERE created_at > ?`,
      [cutoffTime]
    )

    return {
      totalAttempts: stats.total_attempts || 0,
      successfulLogins: stats.successful_logins || 0,
      failedAttempts: stats.failed_attempts || 0,
      uniqueUsers: stats.unique_users || 0,
      uniqueIps: stats.unique_ips || 0,
    }
  }

  // 清理旧记录
  static async cleanupOldAttempts(daysToKeep: number = 30): Promise<void> {
    const cutoffTime = new Date(Date.now() - daysToKeep * 24 * 60 * 60 * 1000).toISOString()

    await runQuery('DELETE FROM login_attempts WHERE created_at < ?', [cutoffTime])
  }

  // 映射数据库行到LoginAttempt对象
  private static mapRowToAttempt(row: any): LoginAttempt {
    return {
      id: row.id,
      userId: row.user_id,
      username: row.username,
      ipAddress: row.ip_address,
      userAgent: row.user_agent,
      success: row.success,
      failureReason: row.failure_reason,
      createdAt: row.created_at,
    }
  }
}
