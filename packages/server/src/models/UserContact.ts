import { runQuery, getQuery, allQuery } from '../database/init'
import { UserContact, User } from '@shared/types'

export class UserContactModel {
  // 导入联系人
  static async importContacts(
    userId: number,
    contacts: {
      name: string
      phone?: string
      email?: string
      qq?: string
    }[]
  ): Promise<UserContact[]> {
    const importedContacts: UserContact[] = []

    for (const contact of contacts) {
      // 检查是否已存在
      const existing = await this.findByUserAndContact(userId, contact)
      if (existing) {
        continue
      }

      // 检查联系人是否已注册
      const registeredUser = await this.findRegisteredUser(contact)

      const result = await runQuery(
        `INSERT INTO user_contacts (user_id, contact_name, contact_phone, contact_email, contact_qq, is_registered, registered_user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          contact.name,
          contact.phone || null,
          contact.email || null,
          contact.qq || null,
          !!registeredUser,
          registeredUser?.id || null,
        ]
      )

      const importedContact = await this.findById(result.id)
      if (importedContact) {
        importedContacts.push(importedContact)
      }
    }

    return importedContacts
  }

  // 查找已注册的用户
  private static async findRegisteredUser(contact: {
    phone?: string
    email?: string
    qq?: string
  }): Promise<User | null> {
    let query = 'SELECT * FROM users WHERE '
    const conditions: string[] = []
    const params: any[] = []

    if (contact.email) {
      conditions.push('email = ?')
      params.push(contact.email)
    }

    if (contact.qq) {
      conditions.push('username = ?')
      params.push(contact.qq)
    }

    if (conditions.length === 0) {
      return null
    }

    query += conditions.join(' OR ')

    const row = await getQuery(query, params)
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

  // 查找用户的联系人
  static async findByUserAndContact(
    userId: number,
    contact: {
      name: string
      phone?: string
      email?: string
      qq?: string
    }
  ): Promise<UserContact | null> {
    let query = 'SELECT * FROM user_contacts WHERE user_id = ? AND ('
    const conditions: string[] = []
    const params: any[] = [userId]

    conditions.push('contact_name = ?')
    params.push(contact.name)

    if (contact.phone) {
      conditions.push('contact_phone = ?')
      params.push(contact.phone)
    }

    if (contact.email) {
      conditions.push('contact_email = ?')
      params.push(contact.email)
    }

    if (contact.qq) {
      conditions.push('contact_qq = ?')
      params.push(contact.qq)
    }

    query += conditions.join(' OR ') + ')'

    const row = await getQuery(query, params)
    if (!row) {
      return null
    }

    return this.mapRowToContact(row)
  }

  // 获取用户的所有联系人
  static async getUserContacts(userId: number): Promise<UserContact[]> {
    const rows = await allQuery(
      `
      SELECT 
        uc.*,
        u.id as reg_user_id, u.username as reg_username, 
        u.nickname as reg_nickname, u.avatar as reg_avatar, 
        u.status as reg_status, u.last_online_at as reg_last_online_at,
        u.created_at as reg_created_at
      FROM user_contacts uc
      LEFT JOIN users u ON uc.registered_user_id = u.id
      WHERE uc.user_id = ?
      ORDER BY uc.is_registered DESC, uc.contact_name
    `,
      [userId]
    )

    return rows.map(row => {
      const contact = this.mapRowToContact(row)

      if (row.reg_user_id) {
        contact.registeredUser = {
          id: row.reg_user_id,
          username: row.reg_username,
          nickname: row.reg_nickname,
          avatar: row.reg_avatar,
          status: row.reg_status,
          lastOnlineAt: row.reg_last_online_at,
          createdAt: row.reg_created_at,
        }
      }

      return contact
    })
  }

  // 获取已注册的联系人
  static async getRegisteredContacts(userId: number): Promise<UserContact[]> {
    const contacts = await this.getUserContacts(userId)
    return contacts.filter(contact => contact.isRegistered && contact.registeredUser)
  }

  // 根据ID查找联系人
  static async findById(id: number): Promise<UserContact | null> {
    const row = await getQuery('SELECT * FROM user_contacts WHERE id = ?', [id])

    if (!row) {
      return null
    }

    return this.mapRowToContact(row)
  }

  // 删除联系人
  static async deleteContact(userId: number, contactId: number): Promise<void> {
    await runQuery('DELETE FROM user_contacts WHERE id = ? AND user_id = ?', [contactId, userId])
  }

  // 批量删除联系人
  static async batchDeleteContacts(userId: number, contactIds: number[]): Promise<void> {
    if (contactIds.length === 0) return

    const placeholders = contactIds.map(() => '?').join(',')
    await runQuery(`DELETE FROM user_contacts WHERE user_id = ? AND id IN (${placeholders})`, [
      userId,
      ...contactIds,
    ])
  }

  // 更新联系人注册状态
  static async updateRegistrationStatus(): Promise<void> {
    // 更新邮箱匹配的联系人
    await runQuery(`
      UPDATE user_contacts 
      SET is_registered = TRUE, registered_user_id = (
        SELECT id FROM users WHERE email = user_contacts.contact_email
      )
      WHERE contact_email IS NOT NULL 
        AND EXISTS (SELECT 1 FROM users WHERE email = user_contacts.contact_email)
    `)

    // 更新QQ号匹配的联系人
    await runQuery(`
      UPDATE user_contacts 
      SET is_registered = TRUE, registered_user_id = (
        SELECT id FROM users WHERE username = user_contacts.contact_qq
      )
      WHERE contact_qq IS NOT NULL 
        AND EXISTS (SELECT 1 FROM users WHERE username = user_contacts.contact_qq)
    `)
  }

  // 搜索用户
  static async searchUsers(
    query: string,
    searchType: 'username' | 'qq' | 'email' | 'phone'
  ): Promise<User[]> {
    let sqlQuery = ''
    let params: any[] = []

    switch (searchType) {
      case 'username':
      case 'qq':
        sqlQuery = 'SELECT * FROM users WHERE username LIKE ? ORDER BY username LIMIT 20'
        params = [`%${query}%`]
        break
      case 'email':
        sqlQuery = 'SELECT * FROM users WHERE email = ? LIMIT 1'
        params = [query]
        break
      default:
        return []
    }

    const rows = await allQuery(sqlQuery, params)

    return rows.map(row => ({
      id: row.id,
      username: row.username,
      nickname: row.nickname,
      email: row.email,
      avatar: row.avatar,
      status: row.status,
      lastOnlineAt: row.last_online_at,
      createdAt: row.created_at,
    }))
  }

  // 映射数据库行到联系人对象
  private static mapRowToContact(row: any): UserContact {
    return {
      id: row.id,
      userId: row.user_id,
      contactName: row.contact_name,
      contactPhone: row.contact_phone,
      contactEmail: row.contact_email,
      contactQq: row.contact_qq,
      isRegistered: row.is_registered,
      registeredUserId: row.registered_user_id,
      createdAt: row.created_at,
    }
  }
}
