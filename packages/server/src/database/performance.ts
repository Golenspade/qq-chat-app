import { logger } from '../utils/logger'
import { runQuery, allQuery } from './init'

// 数据库性能监控和优化工具
export class DatabasePerformance {
  private static queryStats = new Map<string, {
    count: number
    totalTime: number
    avgTime: number
    maxTime: number
    minTime: number
  }>()

  // 监控查询性能
  static async monitorQuery<T>(
    sql: string,
    params: any[] = [],
    queryFn: (sql: string, params: any[]) => Promise<T>
  ): Promise<T> {
    const start = Date.now()
    const queryKey = this.normalizeQuery(sql)

    try {
      const result = await queryFn(sql, params)
      const duration = Date.now() - start

      // 记录查询统计
      this.updateQueryStats(queryKey, duration)

      // 记录慢查询
      if (duration > 1000) { // 超过1秒的查询
        logger.warn('Slow query detected', {
          sql: sql.substring(0, 200),
          params,
          duration: `${duration}ms`,
        })
      }

      logger.dbQuery(sql, params, duration)
      return result
    } catch (error) {
      const duration = Date.now() - start
      logger.error('Query failed', {
        sql: sql.substring(0, 200),
        params,
        duration: `${duration}ms`,
        error: error.message,
      })
      throw error
    }
  }

  // 标准化查询语句（用于统计）
  private static normalizeQuery(sql: string): string {
    return sql
      .replace(/\s+/g, ' ')
      .replace(/\?/g, '?')
      .replace(/\d+/g, 'N')
      .replace(/'[^']*'/g, "'STRING'")
      .trim()
      .toLowerCase()
  }

  // 更新查询统计
  private static updateQueryStats(queryKey: string, duration: number) {
    const stats = this.queryStats.get(queryKey) || {
      count: 0,
      totalTime: 0,
      avgTime: 0,
      maxTime: 0,
      minTime: Infinity,
    }

    stats.count++
    stats.totalTime += duration
    stats.avgTime = stats.totalTime / stats.count
    stats.maxTime = Math.max(stats.maxTime, duration)
    stats.minTime = Math.min(stats.minTime, duration)

    this.queryStats.set(queryKey, stats)
  }

  // 获取查询统计报告
  static getPerformanceReport() {
    const report = Array.from(this.queryStats.entries())
      .map(([query, stats]) => ({
        query: query.substring(0, 100),
        ...stats,
      }))
      .sort((a, b) => b.totalTime - a.totalTime)

    return {
      totalQueries: Array.from(this.queryStats.values()).reduce((sum, stats) => sum + stats.count, 0),
      slowestQueries: report.slice(0, 10),
      mostFrequentQueries: report.sort((a, b) => b.count - a.count).slice(0, 10),
    }
  }

  // 创建索引建议
  static async analyzeIndexes() {
    const suggestions: string[] = []

    try {
      // 检查常用查询的索引
      const commonQueries = [
        { table: 'users', columns: ['username'], reason: '用户登录查询' },
        { table: 'users', columns: ['email'], reason: '邮箱查询' },
        { table: 'messages', columns: ['from_user_id', 'to_user_id'], reason: '私聊消息查询' },
        { table: 'messages', columns: ['group_id'], reason: '群聊消息查询' },
        { table: 'messages', columns: ['created_at'], reason: '消息时间排序' },
        { table: 'friendships', columns: ['requester_id', 'addressee_id'], reason: '好友关系查询' },
        { table: 'group_members', columns: ['group_id', 'user_id'], reason: '群成员查询' },
      ]

      for (const query of commonQueries) {
        const indexExists = await this.checkIndexExists(query.table, query.columns)
        if (!indexExists) {
          const indexName = `idx_${query.table}_${query.columns.join('_')}`
          suggestions.push(
            `CREATE INDEX ${indexName} ON ${query.table} (${query.columns.join(', ')}) -- ${query.reason}`
          )
        }
      }

      // 检查复合索引
      const compositeIndexes = [
        {
          table: 'messages',
          columns: ['from_user_id', 'to_user_id', 'created_at'],
          reason: '私聊消息分页查询',
        },
        {
          table: 'messages',
          columns: ['group_id', 'created_at'],
          reason: '群聊消息分页查询',
        },
        {
          table: 'friendships',
          columns: ['requester_id', 'status'],
          reason: '好友请求状态查询',
        },
      ]

      for (const index of compositeIndexes) {
        const indexExists = await this.checkIndexExists(index.table, index.columns)
        if (!indexExists) {
          const indexName = `idx_${index.table}_${index.columns.join('_')}`
          suggestions.push(
            `CREATE INDEX ${indexName} ON ${index.table} (${index.columns.join(', ')}) -- ${index.reason}`
          )
        }
      }

    } catch (error) {
      logger.error('Failed to analyze indexes', { error: error.message })
    }

    return suggestions
  }

  // 检查索引是否存在
  private static async checkIndexExists(table: string, columns: string[]): Promise<boolean> {
    try {
      const indexes = await allQuery(
        `SELECT name, sql FROM sqlite_master WHERE type = 'index' AND tbl_name = ?`,
        [table]
      )

      return indexes.some((index: any) => {
        if (!index.sql) return false
        const indexColumns = this.extractColumnsFromIndexSQL(index.sql)
        return this.arraysEqual(indexColumns, columns)
      })
    } catch (error) {
      return false
    }
  }

  // 从索引SQL中提取列名
  private static extractColumnsFromIndexSQL(sql: string): string[] {
    const match = sql.match(/\(([^)]+)\)/)
    if (!match) return []
    
    return match[1]
      .split(',')
      .map(col => col.trim().toLowerCase())
  }

  // 比较数组是否相等
  private static arraysEqual(a: string[], b: string[]): boolean {
    if (a.length !== b.length) return false
    return a.every((val, index) => val === b[index])
  }

  // 优化数据库配置
  static async optimizeDatabase() {
    const optimizations = [
      'PRAGMA journal_mode = WAL',
      'PRAGMA synchronous = NORMAL',
      'PRAGMA cache_size = 10000',
      'PRAGMA temp_store = MEMORY',
      'PRAGMA mmap_size = 268435456', // 256MB
    ]

    for (const pragma of optimizations) {
      try {
        await runQuery(pragma)
        logger.info(`Applied database optimization: ${pragma}`)
      } catch (error) {
        logger.warn(`Failed to apply optimization: ${pragma}`, { error: error.message })
      }
    }
  }

  // 分析表大小和统计信息
  static async analyzeTableStats() {
    try {
      const tables = await allQuery(
        `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`
      )

      const stats = []
      for (const table of tables) {
        const count = await allQuery(`SELECT COUNT(*) as count FROM ${table.name}`)
        const size = await allQuery(`SELECT SUM(pgsize) as size FROM dbstat WHERE name = ?`, [table.name])
        
        stats.push({
          table: table.name,
          rowCount: count[0]?.count || 0,
          sizeBytes: size[0]?.size || 0,
        })
      }

      return stats.sort((a, b) => b.sizeBytes - a.sizeBytes)
    } catch (error) {
      logger.error('Failed to analyze table stats', { error: error.message })
      return []
    }
  }

  // 清理统计数据
  static clearStats() {
    this.queryStats.clear()
    logger.info('Database performance stats cleared')
  }
}

// 包装数据库查询函数以添加性能监控
export const monitoredRunQuery = (sql: string, params: any[] = []) =>
  DatabasePerformance.monitorQuery(sql, params, runQuery)

export const monitoredAllQuery = (sql: string, params: any[] = []) =>
  DatabasePerformance.monitorQuery(sql, params, allQuery)