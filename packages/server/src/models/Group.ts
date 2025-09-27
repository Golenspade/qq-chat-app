import { runQuery, getQuery, allQuery } from '../database/init'
import { Group, GroupMember, GroupRole, User, UpdateGroupInfoRequest } from '@shared/types'
import { GroupSettingsModel } from './GroupSettings'
import { GroupOperationLogModel } from './GroupOperationLog'

export class GroupModel {
  // 创建群组
  static async create(data: {
    name: string
    description?: string
    ownerId: number
    avatar?: string
  }): Promise<Group> {
    const { name, description, ownerId, avatar } = data

    // 验证群组名称
    if (!name || name.trim().length === 0) {
      throw new Error('群组名称不能为空')
    }

    if (name.trim().length > 100) {
      throw new Error('群组名称不能超过100个字符')
    }

    // 创建群组
    const result = await runQuery(
      `INSERT INTO groups (name, description, owner_id, avatar) 
       VALUES (?, ?, ?, ?)`,
      [name.trim(), description?.trim() || null, ownerId, avatar || null]
    )

    // 将创建者添加为群主
    await runQuery(
      `INSERT INTO group_members (group_id, user_id, role)
       VALUES (?, ?, ?)`,
      [result.id, ownerId, GroupRole.OWNER]
    )

    // 创建群组设置
    await GroupSettingsModel.create(result.id)

    // 记录群组创建日志
    await GroupOperationLogModel.log(result.id, ownerId, 'create_group', `创建群组: ${name}`)

    const group = await this.findById(result.id)
    if (!group) {
      throw new Error('群组创建失败')
    }

    return group
  }

  // 根据ID查找群组
  static async findById(id: number): Promise<Group | null> {
    const row = await getQuery(
      `
      SELECT g.*, u.username as owner_username, u.nickname as owner_nickname
      FROM groups g
      LEFT JOIN users u ON g.owner_id = u.id
      WHERE g.id = ?
    `,
      [id]
    )

    if (!row) {
      return null
    }

    return {
      id: row.id,
      name: row.name,
      description: row.description,
      ownerId: row.owner_id,
      createdAt: row.created_at,
    } as Group
  }

  // 获取群组详细信息（包含成员）
  static async findByIdWithMembers(id: number): Promise<Group | null> {
    const group = await this.findById(id)
    if (!group) {
      return null
    }

    const members = await this.getMembers(id)
    group.members = members

    return group
  }

  // 获取用户创建的群组
  static async getOwnedGroups(userId: number): Promise<Group[]> {
    const rows = await allQuery(
      `
      SELECT g.*
      FROM groups g
      WHERE g.owner_id = ?
      ORDER BY g.created_at DESC
    `,
      [userId]
    )

    return rows.map(
      row =>
        ({
          id: row.id,
          name: row.name,
          description: row.description,
          ownerId: row.owner_id,
          createdAt: row.created_at,
        }) as Group
    )
  }

  // 获取用户加入的群组
  static async getJoinedGroups(userId: number): Promise<Group[]> {
    const rows = await allQuery(
      `
      SELECT g.*, gm.role, gm.joined_at
      FROM groups g
      JOIN group_members gm ON g.id = gm.group_id
      WHERE gm.user_id = ?
      ORDER BY gm.joined_at DESC
    `,
      [userId]
    )

    return rows.map(
      row =>
        ({
          id: row.id,
          name: row.name,
          description: row.description,
          ownerId: row.owner_id,
          createdAt: row.created_at,
        }) as Group
    )
  }

  // 获取群组成员
  static async getMembers(groupId: number): Promise<GroupMember[]> {
    const rows = await allQuery(
      `
      SELECT 
        gm.id, gm.group_id, gm.user_id, gm.role, gm.joined_at,
        u.id as user_id, u.username, u.nickname, u.avatar, 
        u.status, u.last_online_at, u.created_at as user_created_at
      FROM group_members gm
      JOIN users u ON gm.user_id = u.id
      WHERE gm.group_id = ?
      ORDER BY gm.role DESC, gm.joined_at ASC
    `,
      [groupId]
    )

    return rows.map(row => ({
      id: row.id,
      groupId: row.group_id,
      userId: row.user_id,
      role: row.role,
      joinedAt: row.joined_at,
      user: {
        id: row.user_id,
        username: row.username,
        nickname: row.nickname,
        avatar: row.avatar,
        status: row.status,
        lastOnlineAt: row.last_online_at,
        createdAt: row.user_created_at,
      },
    }))
  }

  // 检查用户是否为群组成员
  static async isMember(groupId: number, userId: number): Promise<boolean> {
    const row = await getQuery('SELECT id FROM group_members WHERE group_id = ? AND user_id = ?', [
      groupId,
      userId,
    ])
    return !!row
  }

  // 获取用户在群组中的角色
  static async getUserRole(groupId: number, userId: number): Promise<GroupRole | null> {
    const row = await getQuery(
      'SELECT role FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, userId]
    )
    return row ? row.role : null
  }

  // 添加成员到群组
  static async addMember(
    groupId: number,
    userId: number,
    role: GroupRole = GroupRole.MEMBER
  ): Promise<GroupMember> {
    // 检查是否已经是成员
    const isMember = await this.isMember(groupId, userId)
    if (isMember) {
      throw new Error('用户已经是群组成员')
    }

    // 添加成员
    const result = await runQuery(
      `INSERT INTO group_members (group_id, user_id, role) 
       VALUES (?, ?, ?)`,
      [groupId, userId, role]
    )

    // 获取成员信息
    const memberRow = await getQuery(
      `
      SELECT 
        gm.id, gm.group_id, gm.user_id, gm.role, gm.joined_at,
        u.id as user_id, u.username, u.nickname, u.avatar, 
        u.status, u.last_online_at, u.created_at as user_created_at
      FROM group_members gm
      JOIN users u ON gm.user_id = u.id
      WHERE gm.id = ?
    `,
      [result.id]
    )

    if (!memberRow) {
      throw new Error('添加成员失败')
    }

    return {
      id: memberRow.id,
      groupId: memberRow.group_id,
      userId: memberRow.user_id,
      role: memberRow.role,
      joinedAt: memberRow.joined_at,
      user: {
        id: memberRow.user_id,
        username: memberRow.username,
        nickname: memberRow.nickname,
        avatar: memberRow.avatar,
        status: memberRow.status,
        lastOnlineAt: memberRow.last_online_at,
        createdAt: memberRow.user_created_at,
      },
    }
  }

  // 从群组移除成员
  static async removeMember(groupId: number, userId: number): Promise<void> {
    // 检查是否为群主
    const role = await this.getUserRole(groupId, userId)
    if (role === GroupRole.OWNER) {
      throw new Error('不能移除群主')
    }

    await runQuery('DELETE FROM group_members WHERE group_id = ? AND user_id = ?', [
      groupId,
      userId,
    ])
  }

  // 更新成员角色
  static async updateMemberRole(
    groupId: number,
    userId: number,
    newRole: GroupRole
  ): Promise<void> {
    // 检查是否为群主
    const currentRole = await this.getUserRole(groupId, userId)
    if (currentRole === GroupRole.OWNER) {
      throw new Error('不能修改群主角色')
    }

    await runQuery('UPDATE group_members SET role = ? WHERE group_id = ? AND user_id = ?', [
      newRole,
      groupId,
      userId,
    ])
  }

  // 更新群组信息
  static async update(
    groupId: number,
    data: {
      name?: string
      description?: string
      avatar?: string
    }
  ): Promise<Group | null> {
    const { name, description, avatar } = data
    const updates: string[] = []
    const params: any[] = []

    if (name !== undefined) {
      if (name.trim().length === 0) {
        throw new Error('群组名称不能为空')
      }
      if (name.trim().length > 100) {
        throw new Error('群组名称不能超过100个字符')
      }
      updates.push('name = ?')
      params.push(name.trim())
    }

    if (description !== undefined) {
      updates.push('description = ?')
      params.push(description?.trim() || null)
    }

    if (avatar !== undefined) {
      updates.push('avatar = ?')
      params.push(avatar)
    }

    if (updates.length === 0) {
      return this.findById(groupId)
    }

    updates.push('updated_at = CURRENT_TIMESTAMP')
    params.push(groupId)

    await runQuery(`UPDATE groups SET ${updates.join(', ')} WHERE id = ?`, params)

    return this.findById(groupId)
  }

  // 删除群组
  static async delete(groupId: number): Promise<void> {
    // 删除群组会自动删除成员（外键约束）
    await runQuery('DELETE FROM groups WHERE id = ?', [groupId])
  }

  // 搜索群组
  static async search(query: string, limit: number = 20): Promise<Group[]> {
    const rows = await allQuery(
      `
      SELECT g.*
      FROM groups g
      WHERE g.name LIKE ?
      ORDER BY g.name
      LIMIT ?
    `,
      [`%${query}%`, limit]
    )

    return rows.map(row => ({
      id: row.id,
      name: row.name,
      description: row.description,
      ownerId: row.owner_id,
      avatar: row.avatar,
      createdAt: row.created_at,
    }))
  }

  // 获取群组成员数量
  static async getMemberCount(groupId: number): Promise<number> {
    const row = await getQuery('SELECT COUNT(*) as count FROM group_members WHERE group_id = ?', [
      groupId,
    ])
    return row?.count || 0
  }

  // 转让群主
  static async transferOwnership(
    groupId: number,
    currentOwnerId: number,
    newOwnerId: number
  ): Promise<void> {
    // 检查新群主是否为群组成员
    const isMember = await this.isMember(groupId, newOwnerId)
    if (!isMember) {
      throw new Error('新群主必须是群组成员')
    }

    // 检查当前用户是否为群主
    const isCurrentOwner = await this.isOwner(groupId, currentOwnerId)
    if (!isCurrentOwner) {
      throw new Error('只有群主可以转让群主身份')
    }

    // 开始事务
    await runQuery('BEGIN TRANSACTION')

    try {
      // 更新群组所有者
      await runQuery(
        'UPDATE groups SET owner_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [newOwnerId, groupId]
      )

      // 将原群主角色设为普通成员
      await runQuery('UPDATE group_members SET role = ? WHERE group_id = ? AND user_id = ?', [
        GroupRole.MEMBER,
        groupId,
        currentOwnerId,
      ])

      // 将新群主角色设为OWNER
      await runQuery('UPDATE group_members SET role = ? WHERE group_id = ? AND user_id = ?', [
        GroupRole.OWNER,
        groupId,
        newOwnerId,
      ])

      // 记录群主转让日志（在事务内）
      await runQuery(
        `INSERT INTO group_operation_logs (group_id, operator_id, target_user_id, operation, details)
         VALUES (?, ?, ?, ?, ?)`,
        [
          groupId,
          currentOwnerId,
          newOwnerId,
          'transfer_ownership',
          `将群主转让给用户 ${newOwnerId}`,
        ]
      )

      // 提交事务
      await runQuery('COMMIT')
    } catch (error) {
      // 回滚事务
      await runQuery('ROLLBACK')
      throw error
    }
  }

  // 更新群组信息
  static async updateInfo(
    groupId: number,
    updates: UpdateGroupInfoRequest,
    operatorId: number
  ): Promise<Group> {
    const setClause = []
    const values = []

    if (updates.name !== undefined) {
      if (updates.name.trim().length === 0) {
        throw new Error('群组名称不能为空')
      }
      if (updates.name.trim().length > 100) {
        throw new Error('群组名称不能超过100个字符')
      }
      setClause.push('name = ?')
      values.push(updates.name.trim())
    }

    if (updates.description !== undefined) {
      setClause.push('description = ?')
      values.push(updates.description?.trim() || null)
    }

    if (updates.avatar !== undefined) {
      setClause.push('avatar = ?')
      values.push(updates.avatar || null)
    }

    if (setClause.length === 0) {
      throw new Error('没有要更新的信息')
    }

    setClause.push('updated_at = CURRENT_TIMESTAMP')
    values.push(groupId)

    await runQuery(`UPDATE groups SET ${setClause.join(', ')} WHERE id = ?`, values)

    // 记录更新日志
    const details = Object.entries(updates)
      .filter(([_, value]) => value !== undefined)
      .map(([key, value]) => `${key}: ${value}`)
      .join(', ')

    await GroupOperationLogModel.log(groupId, operatorId, 'update_info', `更新群组信息: ${details}`)

    const group = await this.findById(groupId)
    if (!group) {
      throw new Error('更新群组信息失败')
    }

    return group
  }

  // 解散群组
  static async dismiss(groupId: number, operatorId: number, reason?: string): Promise<void> {
    // 开始事务
    await runQuery('BEGIN TRANSACTION')

    try {
      // 记录解散日志
      await GroupOperationLogModel.log(
        groupId,
        operatorId,
        'dismiss_group',
        reason ? `解散群组，原因: ${reason}` : '解散群组'
      )

      // 删除群组成员
      await runQuery('DELETE FROM group_members WHERE group_id = ?', [groupId])

      // 删除群组消息（可选，根据业务需求）
      // await runQuery('DELETE FROM messages WHERE group_id = ?', [groupId])

      // 删除群组设置
      await GroupSettingsModel.deleteByGroupId(groupId)

      // 删除群组
      await runQuery('DELETE FROM groups WHERE id = ?', [groupId])

      // 提交事务
      await runQuery('COMMIT')
    } catch (error) {
      // 回滚事务
      await runQuery('ROLLBACK')
      throw error
    }
  }

  // 检查用户是否为群主
  static async isOwner(groupId: number, userId: number): Promise<boolean> {
    const row = await getQuery('SELECT owner_id FROM groups WHERE id = ?', [groupId])

    return row?.owner_id === userId
  }

  // 检查用户是否为管理员或群主
  static async isAdminOrOwner(groupId: number, userId: number): Promise<boolean> {
    const row = await getQuery(
      `SELECT role FROM group_members
       WHERE group_id = ? AND user_id = ? AND role IN (?, ?)`,
      [groupId, userId, GroupRole.OWNER, GroupRole.ADMIN]
    )

    return !!row
  }

  // 获取群组统计信息
  static async getGroupStats(groupId: number): Promise<{
    memberCount: number
    adminCount: number
    messageCount: number
    createdDaysAgo: number
  }> {
    // 成员数量
    const memberRow = await getQuery(
      'SELECT COUNT(*) as count FROM group_members WHERE group_id = ?',
      [groupId]
    )

    // 管理员数量
    const adminRow = await getQuery(
      `SELECT COUNT(*) as count FROM group_members
       WHERE group_id = ? AND role IN (?, ?)`,
      [groupId, GroupRole.OWNER, GroupRole.ADMIN]
    )

    // 消息数量
    const messageRow = await getQuery('SELECT COUNT(*) as count FROM messages WHERE group_id = ?', [
      groupId,
    ])

    // 创建天数
    const groupRow = await getQuery('SELECT created_at FROM groups WHERE id = ?', [groupId])

    const createdAt = new Date(groupRow?.created_at || Date.now())
    const createdDaysAgo = Math.floor((Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24))

    return {
      memberCount: memberRow?.count || 0,
      adminCount: adminRow?.count || 0,
      messageCount: messageRow?.count || 0,
      createdDaysAgo,
    }
  }
}
