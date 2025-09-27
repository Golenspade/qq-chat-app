import { runQuery, getQuery, allQuery } from '../database/init'

export interface GroupOperationLog {
  id: number
  groupId: number
  operatorId: number
  targetUserId?: number
  operation: string
  details?: string
  createdAt: string
}

export class GroupOperationLogModel {
  // 记录群组操作
  static async log(
    groupId: number,
    operatorId: number,
    operation: string,
    details?: string,
    targetUserId?: number
  ): Promise<GroupOperationLog> {
    const result = await runQuery(
      `INSERT INTO group_operation_logs (group_id, operator_id, target_user_id, operation, details)
       VALUES (?, ?, ?, ?, ?)`,
      [groupId, operatorId, targetUserId || null, operation, details || null]
    )

    const log = await this.findById(result.id)
    if (!log) {
      throw new Error('记录操作日志失败')
    }

    return log
  }

  // 根据ID查找日志
  static async findById(id: number): Promise<GroupOperationLog | null> {
    const row = await getQuery('SELECT * FROM group_operation_logs WHERE id = ?', [id])

    if (!row) {
      return null
    }

    return this.mapRowToLog(row)
  }

  // 获取群组操作日志
  static async getGroupLogs(
    groupId: number,
    limit: number = 50,
    offset: number = 0
  ): Promise<GroupOperationLog[]> {
    const rows = await allQuery(
      `SELECT * FROM group_operation_logs 
       WHERE group_id = ? 
       ORDER BY created_at DESC 
       LIMIT ? OFFSET ?`,
      [groupId, limit, offset]
    )

    return rows.map(row => this.mapRowToLog(row))
  }

  // 获取用户操作日志
  static async getUserLogs(
    operatorId: number,
    limit: number = 50,
    offset: number = 0
  ): Promise<GroupOperationLog[]> {
    const rows = await allQuery(
      `SELECT * FROM group_operation_logs 
       WHERE operator_id = ? 
       ORDER BY created_at DESC 
       LIMIT ? OFFSET ?`,
      [operatorId, limit, offset]
    )

    return rows.map(row => this.mapRowToLog(row))
  }

  // 获取特定操作的日志
  static async getOperationLogs(
    groupId: number,
    operation: string,
    limit: number = 50
  ): Promise<GroupOperationLog[]> {
    const rows = await allQuery(
      `SELECT * FROM group_operation_logs 
       WHERE group_id = ? AND operation = ? 
       ORDER BY created_at DESC 
       LIMIT ?`,
      [groupId, operation, limit]
    )

    return rows.map(row => this.mapRowToLog(row))
  }

  // 删除群组的所有日志
  static async deleteGroupLogs(groupId: number): Promise<void> {
    await runQuery('DELETE FROM group_operation_logs WHERE group_id = ?', [groupId])
  }

  // 清理旧日志（保留指定天数）
  static async cleanupOldLogs(daysToKeep: number = 90): Promise<void> {
    const cutoffDate = new Date(Date.now() - daysToKeep * 24 * 60 * 60 * 1000).toISOString()

    await runQuery('DELETE FROM group_operation_logs WHERE created_at < ?', [cutoffDate])
  }

  // 映射数据库行到GroupOperationLog对象
  private static mapRowToLog(row: any): GroupOperationLog {
    return {
      id: row.id,
      groupId: row.group_id,
      operatorId: row.operator_id,
      targetUserId: row.target_user_id,
      operation: row.operation,
      details: row.details,
      createdAt: row.created_at,
    }
  }
}
