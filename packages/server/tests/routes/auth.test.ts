import request from 'supertest'
import express from 'express'
import authRouter from '../../src/routes/auth'
import { UserModel } from '../../src/models/User'

// 创建测试应用
const app = express()
app.use(express.json())
app.use('/api/auth', authRouter)

describe('Auth Routes', () => {
  beforeEach(async () => {
    // 清理测试数据
    const { runQuery } = require('../../src/database/init')
    await runQuery('DELETE FROM users')
  })

  describe('POST /api/auth/register', () => {
    it('should register a new user successfully', async () => {
      const userData = {
        username: 'testuser',
        password: 'password123',
        nickname: 'Test User',
        email: 'test@example.com',
      }

      const response = await request(app).post('/api/auth/register').send(userData).expect(201)

      expect(response.body.success).toBe(true)
      expect(response.body.data.user.username).toBe(userData.username)
      expect(response.body.data.user.email).toBe(userData.email)
      expect(response.body.data.token).toBeDefined()
      expect(response.body.data.refreshToken).toBeDefined()
    })

    it('should return error for duplicate username', async () => {
      const userData = {
        username: 'duplicate',
        password: 'password123',
        nickname: 'First User',
      }

      // 创建第一个用户
      await request(app).post('/api/auth/register').send(userData)

      // 尝试创建重复用户名的用户
      const duplicateData = {
        username: 'duplicate',
        password: 'password456',
        nickname: 'Second User',
      }

      const response = await request(app).post('/api/auth/register').send(duplicateData).expect(400)

      expect(response.body.success).toBe(false)
      expect(response.body.message).toContain('用户名已存在')
    })

    it('should return error for invalid input', async () => {
      const invalidData = {
        username: '', // 空用户名
        password: '123', // 密码太短
      }

      const response = await request(app).post('/api/auth/register').send(invalidData).expect(400)

      expect(response.body.success).toBe(false)
    })
  })

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      // 创建测试用户
      await UserModel.create({
        username: 'logintest',
        password: 'password123',
        nickname: 'Login Test',
      })
    })

    it('should login successfully with correct credentials', async () => {
      const loginData = {
        username: 'logintest',
        password: 'password123',
      }

      const response = await request(app).post('/api/auth/login').send(loginData).expect(200)

      expect(response.body.success).toBe(true)
      expect(response.body.data.user.username).toBe(loginData.username)
      expect(response.body.data.token).toBeDefined()
      expect(response.body.data.refreshToken).toBeDefined()
    })

    it('should return error for incorrect password', async () => {
      const loginData = {
        username: 'logintest',
        password: 'wrongpassword',
      }

      const response = await request(app).post('/api/auth/login').send(loginData).expect(401)

      expect(response.body.success).toBe(false)
      expect(response.body.message).toContain('密码错误')
    })

    it('should return error for non-existent user', async () => {
      const loginData = {
        username: 'nonexistent',
        password: 'password123',
      }

      const response = await request(app).post('/api/auth/login').send(loginData).expect(404)

      expect(response.body.success).toBe(false)
      expect(response.body.message).toContain('用户不存在')
    })
  })

  describe('POST /api/auth/refresh', () => {
    let refreshToken: string

    beforeEach(async () => {
      // 创建用户并获取refresh token
      const userData = {
        username: 'refreshtest',
        password: 'password123',
        nickname: 'Refresh Test',
      }

      const registerResponse = await request(app).post('/api/auth/register').send(userData)

      refreshToken = registerResponse.body.data.refreshToken
    })

    it('should refresh token successfully', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(200)

      expect(response.body.success).toBe(true)
      expect(response.body.data.token).toBeDefined()
      expect(response.body.data.refreshToken).toBeDefined()
    })

    it('should return error for invalid refresh token', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'invalid-token' })
        .expect(401)

      expect(response.body.success).toBe(false)
    })
  })
})
