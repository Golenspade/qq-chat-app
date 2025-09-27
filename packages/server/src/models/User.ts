import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import { runQuery, getQuery, allQuery } from '../database/init'
import { User, UserStatus } from '@shared/types'

export class UserModel {
  // 创建用户
  static async create(userData: {
    username: string
    password: string
    nickname: string
    email?: string
    avatar?: string
  }): Promise<User> {
    const { username, password, nickname, email, avatar } = userData

    // 检查用户名是否已存在
    const existingUser = await this.findByUsername(username)
    if (existingUser) {
      throw new Error('用户名已存在')
    }

    // 如果提供了邮箱，检查邮箱是否已存在
    if (email) {
      const existingEmail = await this.findByEmail(email)
      if (existingEmail) {
        throw new Error('邮箱已被使用')
      }
    }

    // 加密密码
    const saltRounds = 10
    const hashedPassword = await bcrypt.hash(password, saltRounds)

    // 插入用户数据
    const result = await runQuery(
      `INSERT INTO users (username, password, nickname, email, avatar, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [username, hashedPassword, nickname, email || null, avatar || null, UserStatus.OFFLINE]
    )

    // 返回创建的用户（不包含密码）
    const user = await this.findById(result.id)
    if (!user) {
      throw new Error('用户创建失败')
    }

    return user
  }

  // 根据ID查找用户
  static async findById(id: number): Promise<User | null> {
    const row = await getQuery(
      'SELECT id, username, nickname, email, avatar, status, last_online_at, created_at FROM users WHERE id = ?',
      [id]
    )

    if (!row) {
      return null
    }

    return {
      id: row.id,
      username: row.username,
      nickname: row.nickname,
      email: row.email,
      avatar: row.avatar,
      status: row.status,
      lastOnlineAt: row.last_online_at,
      createdAt: row.created_at,
    }
  }

  // 根据用户名查找用户
  static async findByUsername(username: string): Promise<User | null> {
    const row = await getQuery(
      'SELECT id, username, nickname, email, avatar, status, last_online_at, created_at FROM users WHERE username = ?',
      [username]
    )

    if (!row) {
      return null
    }

    return {
      id: row.id,
      username: row.username,
      nickname: row.nickname,
      email: row.email,
      avatar: row.avatar,
      status: row.status,
      lastOnlineAt: row.last_online_at,
      createdAt: row.created_at,
    }
  }

  // 根据邮箱查找用户
  static async findByEmail(email: string): Promise<User | null> {
    const row = await getQuery(
      'SELECT id, username, nickname, email, avatar, status, last_online_at, created_at FROM users WHERE email = ?',
      [email]
    )

    if (!row) {
      return null
    }

    return {
      id: row.id,
      username: row.username,
      nickname: row.nickname,
      email: row.email,
      avatar: row.avatar,
      status: row.status,
      lastOnlineAt: row.last_online_at,
      createdAt: row.created_at,
    }
  }

  // 根据用户名查找用户（包含密码，用于登录验证）
  static async findByUsernameWithPassword(
    username: string
  ): Promise<(User & { password: string }) | null> {
    const row = await getQuery(
      'SELECT id, username, password, nickname, avatar, status, last_online_at, created_at FROM users WHERE username = ?',
      [username]
    )

    if (!row) {
      return null
    }

    return {
      id: row.id,
      username: row.username,
      password: row.password,
      nickname: row.nickname,
      avatar: row.avatar,
      status: row.status,
      lastOnlineAt: row.last_online_at,
      createdAt: row.created_at,
    }
  }

  // 验证密码
  static async verifyPassword(plainPassword: string, hashedPassword: string): Promise<boolean> {
    return bcrypt.compare(plainPassword, hashedPassword)
  }

  // 更新用户状态
  static async updateStatus(userId: number, status: UserStatus): Promise<void> {
    const updateFields = ['status = ?', 'updated_at = CURRENT_TIMESTAMP']
    const params = [status]

    // 如果状态变为离线，更新最后上线时间
    if (status === UserStatus.OFFLINE) {
      updateFields.push('last_online_at = CURRENT_TIMESTAMP')
    }

    params.push(userId)

    await runQuery(`UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`, params)
  }

  // 更新最后在线时间
  static async updateLastOnline(userId: number): Promise<void> {
    await runQuery(
      'UPDATE users SET last_online_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [userId]
    )
  }

  // 更新用户信息
  static async update(
    userId: number,
    updateData: {
      nickname?: string
      avatar?: string
    }
  ): Promise<User | null> {
    const { nickname, avatar } = updateData
    const updates: string[] = []
    const params: any[] = []

    if (nickname !== undefined) {
      updates.push('nickname = ?')
      params.push(nickname)
    }

    if (avatar !== undefined) {
      updates.push('avatar = ?')
      params.push(avatar)
    }

    if (updates.length === 0) {
      return this.findById(userId)
    }

    updates.push('updated_at = CURRENT_TIMESTAMP')
    params.push(userId)

    await runQuery(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params)

    return this.findById(userId)
  }

  // 搜索用户
  static async search(query: string, excludeUserId?: number): Promise<User[]> {
    let sql = `
      SELECT id, username, nickname, avatar, status, last_online_at, created_at
      FROM users
      WHERE (username LIKE ? OR nickname LIKE ?)
    `
    const params: any[] = [`%${query}%`, `%${query}%`]

    if (excludeUserId) {
      sql += ' AND id != ?'
      params.push(excludeUserId)
    }

    sql += ' ORDER BY username LIMIT 20'

    const rows = await allQuery(sql, params)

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

  // 获取在线用户列表
  static async getOnlineUsers(): Promise<User[]> {
    const rows = await allQuery(
      `SELECT id, username, nickname, avatar, status, created_at 
       FROM users 
       WHERE status != ? 
       ORDER BY username`,
      [UserStatus.OFFLINE]
    )

    return rows.map(row => ({
      id: row.id,
      username: row.username,
      nickname: row.nickname,
      avatar: row.avatar,
      status: row.status,
      createdAt: row.created_at,
    }))
  }

  // 删除用户
  static async delete(userId: number): Promise<void> {
    await runQuery('DELETE FROM users WHERE id = ?', [userId])
  }

  // 更改密码
  static async changePassword(userId: number, newPassword: string): Promise<void> {
    const saltRounds = 10
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds)

    await runQuery('UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
      hashedPassword,
      userId,
    ])
  }

  // 生成密码重置令牌
  static async generateResetToken(email: string): Promise<string | null> {
    const user = await this.findByEmail(email)
    if (!user) {
      return null
    }

    // 生成随机令牌
    const token = crypto.randomBytes(32).toString('hex')
    const expires = new Date(Date.now() + 3600000) // 1小时后过期

    await runQuery(
      'UPDATE users SET reset_token = ?, reset_token_expires = ?, updated_at = CURRENT_TIMESTAMP WHERE email = ?',
      [token, expires.toISOString(), email]
    )

    return token
  }

  // 验证重置令牌
  static async verifyResetToken(token: string): Promise<User | null> {
    const row = await getQuery(
      `SELECT id, username, nickname, email, avatar, status, last_online_at, created_at, reset_token_expires
       FROM users
       WHERE reset_token = ? AND reset_token_expires > CURRENT_TIMESTAMP`,
      [token]
    )

    if (!row) {
      return null
    }

    return {
      id: row.id,
      username: row.username,
      nickname: row.nickname,
      email: row.email,
      avatar: row.avatar,
      status: row.status,
      lastOnlineAt: row.last_online_at,
      createdAt: row.created_at,
    }
  }

  // 重置密码
  static async resetPassword(token: string, newPassword: string): Promise<boolean> {
    const user = await this.verifyResetToken(token)
    if (!user) {
      return false
    }

    const saltRounds = 10
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds)

    await runQuery(
      `UPDATE users
       SET password = ?, reset_token = NULL, reset_token_expires = NULL, updated_at = CURRENT_TIMESTAMP
       WHERE reset_token = ?`,
      [hashedPassword, token]
    )

    return true
  }

  // 清除重置令牌
  static async clearResetToken(userId: number): Promise<void> {
    await runQuery(
      'UPDATE users SET reset_token = NULL, reset_token_expires = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [userId]
    )
  }

  // 保存刷新令牌
  static async saveRefreshToken(userId: number, refreshToken: string): Promise<void> {
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7天后过期

    await runQuery(
      'UPDATE users SET refresh_token = ?, refresh_token_expires = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [refreshToken, expires.toISOString(), userId]
    )
  }

  // 验证刷新令牌
  static async verifyRefreshToken(refreshToken: string): Promise<User | null> {
    const row = await getQuery(
      `SELECT id, username, nickname, email, avatar, status, last_online_at, created_at
       FROM users
       WHERE refresh_token = ? AND refresh_token_expires > CURRENT_TIMESTAMP`,
      [refreshToken]
    )

    if (!row) {
      return null
    }

    return {
      id: row.id,
      username: row.username,
      nickname: row.nickname,
      email: row.email,
      avatar: row.avatar,
      status: row.status,
      lastOnlineAt: row.last_online_at,
      createdAt: row.created_at,
    }
  }

  // 清除刷新令牌
  static async clearRefreshToken(userId: number): Promise<void> {
    await runQuery(
      'UPDATE users SET refresh_token = NULL, refresh_token_expires = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [userId]
    )
  }

  // 清除用户所有刷新令牌（用于登出所有设备）
  static async clearAllRefreshTokens(userId: number): Promise<void> {
    await runQuery(
      'UPDATE users SET refresh_token = NULL, refresh_token_expires = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [userId]
    )
  }

  // 清除过期的刷新令牌（定期清理）
  static async clearExpiredRefreshTokens(): Promise<void> {
    await runQuery(
      'UPDATE users SET refresh_token = NULL, refresh_token_expires = NULL, updated_at = CURRENT_TIMESTAMP WHERE refresh_token_expires <= CURRENT_TIMESTAMP'
    )
  }

  // 生成邮箱验证令牌
  static async generateEmailVerificationToken(userId: number): Promise<string> {
    const token = crypto.randomBytes(32).toString('hex')
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24小时后过期

    await runQuery(
      'UPDATE users SET email_verification_token = ?, email_verification_expires = ? WHERE id = ?',
      [token, expiresAt.toISOString(), userId]
    )

    return token
  }

  // 验证邮箱令牌
  static async verifyEmailToken(token: string): Promise<User | null> {
    const row = await getQuery(
      `SELECT * FROM users
       WHERE email_verification_token = ?
       AND email_verification_expires > datetime('now')`,
      [token]
    )

    if (!row) {
      return null
    }

    // 标记邮箱为已验证，清除验证令牌
    await runQuery(
      `UPDATE users
       SET email_verified = TRUE,
           email_verification_token = NULL,
           email_verification_expires = NULL
       WHERE id = ?`,
      [row.id]
    )

    return {
      id: row.id,
      username: row.username,
      nickname: row.nickname,
      email: row.email,
      avatar: row.avatar,
      status: row.status,
      lastOnlineAt: row.last_online_at,
      createdAt: row.created_at,
    }
  }

  // 检查邮箱是否已验证
  static async isEmailVerified(userId: number): Promise<boolean> {
    const row = await getQuery('SELECT email_verified FROM users WHERE id = ?', [userId])

    return row?.email_verified === 1
  }

  // 重新发送验证邮件
  static async resendEmailVerification(userId: number): Promise<string | null> {
    const user = await this.findById(userId)
    if (!user || !user.email) {
      return null
    }

    // 检查是否已经验证
    if (await this.isEmailVerified(userId)) {
      throw new Error('邮箱已经验证过了')
    }

    // 生成新的验证令牌
    return await this.generateEmailVerificationToken(userId)
  }

  // 更新邮箱地址
  static async updateEmail(userId: number, email: string): Promise<void> {
    await runQuery(
      `UPDATE users
       SET email = ?,
           email_verified = FALSE,
           email_verification_token = NULL,
           email_verification_expires = NULL
       WHERE id = ?`,
      [email, userId]
    )
  }
}
