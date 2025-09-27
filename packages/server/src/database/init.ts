import sqlite3 from 'sqlite3'
import { promisify } from 'util'
import path from 'path'
import fs from 'fs'
import { logger } from '../utils/logger'

// 数据库路径
const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../../database/chat.db')
const DB_DIR = path.dirname(DB_PATH)

// 创建数据库连接
let db: sqlite3.Database

export function getDatabase(): sqlite3.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.')
  }
  return db
}

// 初始化数据库
export async function initDatabase(): Promise<void> {
  try {
    // 确保数据库目录存在
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true })
    }

    // 创建数据库连接
    db = new sqlite3.Database(DB_PATH)
    
    // 启用外键约束
    await runQuery('PRAGMA foreign_keys = ON')
    
    // 创建表
    await createTables()
    
    logger.info('✅ Database initialized successfully')
  } catch (error) {
    logger.error('❌ Database initialization failed:', error)
    throw error
  }
}

// 创建数据表
async function createTables(): Promise<void> {
  // 用户表
  await runQuery(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username VARCHAR(50) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      nickname VARCHAR(100) NOT NULL,
      email VARCHAR(255) DEFAULT NULL,
      email_verified BOOLEAN DEFAULT FALSE,
      email_verification_token VARCHAR(255) DEFAULT NULL,
      email_verification_expires DATETIME DEFAULT NULL,
      avatar TEXT DEFAULT NULL,
      status INTEGER DEFAULT 1,
      last_online_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      reset_token VARCHAR(255) DEFAULT NULL,
      reset_token_expires DATETIME DEFAULT NULL,
      refresh_token VARCHAR(500) DEFAULT NULL,
      refresh_token_expires DATETIME DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `)

  // 好友关系表
  await runQuery(`
    CREATE TABLE IF NOT EXISTS friendships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      friend_id INTEGER NOT NULL,
      status INTEGER DEFAULT 0,
      group_name VARCHAR(50) DEFAULT '我的好友',
      message TEXT DEFAULT NULL,
      remark VARCHAR(100) DEFAULT NULL,
      verification_question TEXT DEFAULT NULL,
      verification_answer TEXT DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (friend_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, friend_id)
    )
  `)

  // 群组表
  await runQuery(`
    CREATE TABLE IF NOT EXISTS groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name VARCHAR(100) NOT NULL,
      description TEXT DEFAULT NULL,
      owner_id INTEGER NOT NULL,
      avatar TEXT DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `)

  // 群组成员表
  await runQuery(`
    CREATE TABLE IF NOT EXISTS group_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      role INTEGER DEFAULT 0,
      joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(group_id, user_id)
    )
  `)

  // 消息表
  await runQuery(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_user_id INTEGER NOT NULL,
      to_user_id INTEGER DEFAULT NULL,
      group_id INTEGER DEFAULT NULL,
      content TEXT NOT NULL,
      message_type INTEGER DEFAULT 1,
      file_url TEXT DEFAULT NULL,
      file_name TEXT DEFAULT NULL,
      file_size INTEGER DEFAULT NULL,
      is_read BOOLEAN DEFAULT FALSE,
      is_recalled BOOLEAN DEFAULT FALSE,
      recalled_at DATETIME DEFAULT NULL,
      recalled_by INTEGER DEFAULT NULL,
      reply_to_id INTEGER DEFAULT NULL,
      forward_from_id INTEGER DEFAULT NULL,
      mentioned_user_ids TEXT DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (to_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
      FOREIGN KEY (recalled_by) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (reply_to_id) REFERENCES messages(id) ON DELETE SET NULL,
      FOREIGN KEY (forward_from_id) REFERENCES messages(id) ON DELETE SET NULL,
      CHECK ((to_user_id IS NOT NULL AND group_id IS NULL) OR (to_user_id IS NULL AND group_id IS NOT NULL))
    )
  `)

  // 好友验证问题表
  await runQuery(`
    CREATE TABLE IF NOT EXISTS friend_verification_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      is_active BOOLEAN DEFAULT TRUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `)

  // 好友推荐表
  await runQuery(`
    CREATE TABLE IF NOT EXISTS friend_recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      recommended_user_id INTEGER NOT NULL,
      reason VARCHAR(100) DEFAULT NULL,
      mutual_friends_count INTEGER DEFAULT 0,
      score REAL DEFAULT 0.0,
      is_dismissed BOOLEAN DEFAULT FALSE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (recommended_user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, recommended_user_id)
    )
  `)

  // 用户联系人导入表
  await runQuery(`
    CREATE TABLE IF NOT EXISTS user_contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      contact_name VARCHAR(100) NOT NULL,
      contact_phone VARCHAR(20) DEFAULT NULL,
      contact_email VARCHAR(255) DEFAULT NULL,
      contact_qq VARCHAR(20) DEFAULT NULL,
      is_registered BOOLEAN DEFAULT FALSE,
      registered_user_id INTEGER DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (registered_user_id) REFERENCES users(id) ON DELETE SET NULL
    )
  `)

  // 登录尝试记录表
  await runQuery(`
    CREATE TABLE IF NOT EXISTS login_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER DEFAULT NULL,
      username VARCHAR(50) NOT NULL,
      ip_address VARCHAR(45) NOT NULL,
      user_agent TEXT DEFAULT NULL,
      success BOOLEAN NOT NULL,
      failure_reason VARCHAR(255) DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    )
  `)

  // 群组设置表
  await runQuery(`
    CREATE TABLE IF NOT EXISTS group_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER NOT NULL UNIQUE,
      allow_member_invite BOOLEAN DEFAULT TRUE,
      require_approval_to_join BOOLEAN DEFAULT FALSE,
      mute_all_members BOOLEAN DEFAULT FALSE,
      allow_member_change_info BOOLEAN DEFAULT FALSE,
      max_members INTEGER DEFAULT 500,
      announcement TEXT DEFAULT NULL,
      announcement_updated_at DATETIME DEFAULT NULL,
      announcement_updated_by INTEGER DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
      FOREIGN KEY (announcement_updated_by) REFERENCES users(id) ON DELETE SET NULL
    )
  `)

  // 群组加入申请表
  await runQuery(`
    CREATE TABLE IF NOT EXISTS group_join_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      message TEXT DEFAULT NULL,
      status VARCHAR(20) DEFAULT 'pending',
      reviewed_by INTEGER DEFAULT NULL,
      reviewed_at DATETIME DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
      UNIQUE(group_id, user_id)
    )
  `)

  // 群组邀请表
  await runQuery(`
    CREATE TABLE IF NOT EXISTS group_invitations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER NOT NULL,
      inviter_id INTEGER NOT NULL,
      invitee_id INTEGER NOT NULL,
      message TEXT DEFAULT NULL,
      status VARCHAR(20) DEFAULT 'pending',
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
      FOREIGN KEY (inviter_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (invitee_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(group_id, invitee_id, status)
    )
  `)

  // 群组操作日志表
  await runQuery(`
    CREATE TABLE IF NOT EXISTS group_operation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER NOT NULL,
      operator_id INTEGER NOT NULL,
      target_user_id INTEGER DEFAULT NULL,
      operation VARCHAR(50) NOT NULL,
      details TEXT DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
      FOREIGN KEY (operator_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE SET NULL
    )
  `)

  // 创建索引
  await runQuery('CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_friendships_user_id ON friendships(user_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_friendships_friend_id ON friendships(friend_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_friendships_status ON friendships(status)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_friend_verification_user_id ON friend_verification_questions(user_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_friend_recommendations_user_id ON friend_recommendations(user_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_user_contacts_user_id ON user_contacts(user_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_login_attempts_username ON login_attempts(username)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_login_attempts_ip ON login_attempts(ip_address)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_login_attempts_created_at ON login_attempts(created_at)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_group_settings_group_id ON group_settings(group_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_group_join_requests_group_id ON group_join_requests(group_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_group_join_requests_user_id ON group_join_requests(user_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_group_join_requests_status ON group_join_requests(status)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_group_invitations_group_id ON group_invitations(group_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_group_invitations_invitee_id ON group_invitations(invitee_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_group_invitations_status ON group_invitations(status)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_group_operation_logs_group_id ON group_operation_logs(group_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_messages_from_user ON messages(from_user_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_messages_to_user ON messages(to_user_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_messages_group ON messages(group_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_messages_reply_to ON messages(reply_to_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_messages_forward_from ON messages(forward_from_id)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_messages_recalled ON messages(is_recalled)')
  await runQuery('CREATE INDEX IF NOT EXISTS idx_messages_content_search ON messages(content)')

  logger.info('✅ Database tables created successfully')
}

// 执行SQL查询的辅助函数
export function runQuery(sql: string, params: any[] = []): Promise<any> {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) {
        reject(err)
      } else {
        resolve({ id: this.lastID, changes: this.changes })
      }
    })
  })
}

// 查询单行数据
export function getQuery(sql: string, params: any[] = []): Promise<any> {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        reject(err)
      } else {
        resolve(row)
      }
    })
  })
}

// 查询多行数据
export function allQuery(sql: string, params: any[] = []): Promise<any[]> {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        reject(err)
      } else {
        resolve(rows || [])
      }
    })
  })
}

// 关闭数据库连接
export function closeDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (db) {
      db.close((err) => {
        if (err) {
          reject(err)
        } else {
          logger.info('✅ Database connection closed')
          resolve()
        }
      })
    } else {
      resolve()
    }
  })
}
