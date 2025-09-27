import { initDatabase } from '../src/database/init'
import path from 'path'

// 设置测试数据库
const TEST_DB_PATH = path.join(__dirname, 'test.db')

beforeAll(async () => {
  // 初始化测试数据库
  process.env.DATABASE_PATH = TEST_DB_PATH
  await initDatabase()
})

afterAll(async () => {
  // 清理测试数据库
  const fs = require('fs')
  if (fs.existsSync(TEST_DB_PATH)) {
    fs.unlinkSync(TEST_DB_PATH)
  }
})

// 全局测试配置
jest.setTimeout(10000)

// Mock console.log in tests to reduce noise
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}
