import { runQuery, getQuery, allQuery } from '../database/init'
import {
  GroupSettings,
  UpdateGroupSettingsRequest,
  UpdateGroupAnnouncementRequest,
} from '@shared/types'

export class GroupSettingsModel {
  // 创建群组设置（群组创建时自动调用）
  static async create(groupId: number): Promise<GroupSettings> {
    const result = await runQuery(`INSERT INTO group_settings (group_id) VALUES (?)`, [groupId])

    const settings = await this.findByGroupId(groupId)
    if (!settings) {
      throw new Error('创建群组设置失败')
    }

    return settings
  }

  // 根据群组ID获取设置
  static async findByGroupId(groupId: number): Promise<GroupSettings | null> {
    const row = await getQuery('SELECT * FROM group_settings WHERE group_id = ?', [groupId])

    if (!row) {
      return null
    }

    return this.mapRowToSettings(row)
  }

  // 更新群组设置
  static async updateSettings(
    groupId: number,
    updates: UpdateGroupSettingsRequest
  ): Promise<GroupSettings> {
    const setClause = []
    const values = []

    if (updates.allowMemberInvite !== undefined) {
      setClause.push('allow_member_invite = ?')
      values.push(updates.allowMemberInvite)
    }

    if (updates.requireApprovalToJoin !== undefined) {
      setClause.push('require_approval_to_join = ?')
      values.push(updates.requireApprovalToJoin)
    }

    if (updates.muteAllMembers !== undefined) {
      setClause.push('mute_all_members = ?')
      values.push(updates.muteAllMembers)
    }

    if (updates.allowMemberChangeInfo !== undefined) {
      setClause.push('allow_member_change_info = ?')
      values.push(updates.allowMemberChangeInfo)
    }

    if (updates.maxMembers !== undefined) {
      setClause.push('max_members = ?')
      values.push(updates.maxMembers)
    }

    if (setClause.length === 0) {
      throw new Error('没有要更新的设置')
    }

    setClause.push('updated_at = CURRENT_TIMESTAMP')
    values.push(groupId)

    await runQuery(`UPDATE group_settings SET ${setClause.join(', ')} WHERE group_id = ?`, values)

    const settings = await this.findByGroupId(groupId)
    if (!settings) {
      throw new Error('更新群组设置失败')
    }

    return settings
  }

  // 更新群公告
  static async updateAnnouncement(
    groupId: number,
    announcement: string,
    updatedBy: number
  ): Promise<GroupSettings> {
    await runQuery(
      `UPDATE group_settings 
       SET announcement = ?, 
           announcement_updated_at = CURRENT_TIMESTAMP, 
           announcement_updated_by = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE group_id = ?`,
      [announcement, updatedBy, groupId]
    )

    const settings = await this.findByGroupId(groupId)
    if (!settings) {
      throw new Error('更新群公告失败')
    }

    return settings
  }

  // 清除群公告
  static async clearAnnouncement(groupId: number): Promise<GroupSettings> {
    await runQuery(
      `UPDATE group_settings 
       SET announcement = NULL, 
           announcement_updated_at = NULL, 
           announcement_updated_by = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE group_id = ?`,
      [groupId]
    )

    const settings = await this.findByGroupId(groupId)
    if (!settings) {
      throw new Error('清除群公告失败')
    }

    return settings
  }

  // 检查是否允许成员邀请
  static async canMemberInvite(groupId: number): Promise<boolean> {
    const row = await getQuery(
      'SELECT allow_member_invite FROM group_settings WHERE group_id = ?',
      [groupId]
    )

    return row?.allow_member_invite === 1
  }

  // 检查是否需要审批加入
  static async requiresApproval(groupId: number): Promise<boolean> {
    const row = await getQuery(
      'SELECT require_approval_to_join FROM group_settings WHERE group_id = ?',
      [groupId]
    )

    return row?.require_approval_to_join === 1
  }

  // 检查是否全员禁言
  static async isAllMembersMuted(groupId: number): Promise<boolean> {
    const row = await getQuery('SELECT mute_all_members FROM group_settings WHERE group_id = ?', [
      groupId,
    ])

    return row?.mute_all_members === 1
  }

  // 检查是否允许成员修改群信息
  static async canMemberChangeInfo(groupId: number): Promise<boolean> {
    const row = await getQuery(
      'SELECT allow_member_change_info FROM group_settings WHERE group_id = ?',
      [groupId]
    )

    return row?.allow_member_change_info === 1
  }

  // 获取最大成员数
  static async getMaxMembers(groupId: number): Promise<number> {
    const row = await getQuery('SELECT max_members FROM group_settings WHERE group_id = ?', [
      groupId,
    ])

    return row?.max_members || 500
  }

  // 删除群组设置
  static async deleteByGroupId(groupId: number): Promise<void> {
    await runQuery('DELETE FROM group_settings WHERE group_id = ?', [groupId])
  }

  // 映射数据库行到GroupSettings对象
  private static mapRowToSettings(row: any): GroupSettings {
    return {
      id: row.id,
      groupId: row.group_id,
      allowMemberInvite: row.allow_member_invite === 1,
      requireApprovalToJoin: row.require_approval_to_join === 1,
      muteAllMembers: row.mute_all_members === 1,
      allowMemberChangeInfo: row.allow_member_change_info === 1,
      maxMembers: row.max_members,
      announcement: row.announcement,
      announcementUpdatedAt: row.announcement_updated_at,
      announcementUpdatedBy: row.announcement_updated_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }
}
