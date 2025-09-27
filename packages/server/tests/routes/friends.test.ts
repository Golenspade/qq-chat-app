import request from 'supertest'
import express from 'express'
import jwt from 'jsonwebtoken'
import friendsRouter from '../../src/routes/friend'
import { UserModel } from '../../src/models/User'
import { authenticateToken } from '../../src/middleware/auth'

// 创建测试应用
const app = express()
app.use(express.json())
app.use('/api/friends', authenticateToken, friendsRouter)

describe('Friends Routes', () => {
  let user1: any, user2: any, user3: any
  let user1Token: string, user2Token: string

  beforeEach(async () => {
    // 清理测试数据
    const { runQuery } = require('../../src/database/init')
    await runQuery('DELETE FROM friendships')
    await runQuery('DELETE FROM users')

    // 创建测试用户
    user1 = await UserModel.create({
      username: 'user1',
      password: 'password123',
      nickname: 'User 1',
    })

    user2 = await UserModel.create({
      username: 'user2',
      password: 'password123',
      nickname: 'User 2',
    })

    user3 = await UserModel.create({
      username: 'user3',
      password: 'password123',
      nickname: 'User 3',
    })

    // 生成JWT tokens
    user1Token = jwt.sign({ userId: user1.id }, process.env.JWT_SECRET || 'test-secret')
    user2Token = jwt.sign({ userId: user2.id }, process.env.JWT_SECRET || 'test-secret')
  })

  describe('POST /api/friends/request', () => {
    it('should send friend request successfully', async () => {
      const requestData = {
        targetUserId: user2.id,
        message: "Let's be friends!",
      }

      const response = await request(app)
        .post('/api/friends/request')
        .set('Authorization', `Bearer ${user1Token}`)
        .send(requestData)
        .expect(201)

      expect(response.body.success).toBe(true)
      expect(response.body.data.targetUserId).toBe(user2.id)
      expect(response.body.data.message).toBe(requestData.message)
    })

    it('should return error when sending request to self', async () => {
      const requestData = {
        targetUserId: user1.id,
        message: 'Self request',
      }

      const response = await request(app)
        .post('/api/friends/request')
        .set('Authorization', `Bearer ${user1Token}`)
        .send(requestData)
        .expect(400)

      expect(response.body.success).toBe(false)
    })

    it('should return error for non-existent user', async () => {
      const requestData = {
        targetUserId: 99999,
        message: 'Request to non-existent user',
      }

      const response = await request(app)
        .post('/api/friends/request')
        .set('Authorization', `Bearer ${user1Token}`)
        .send(requestData)
        .expect(404)

      expect(response.body.success).toBe(false)
    })
  })

  describe('GET /api/friends', () => {
    beforeEach(async () => {
      // 创建好友关系
      const { runQuery } = require('../../src/database/init')
      await runQuery(
        'INSERT INTO friendships (requester_id, addressee_id, status, created_at) VALUES (?, ?, ?, ?)',
        [user1.id, user2.id, 'ACCEPTED', new Date().toISOString()]
      )
    })

    it('should get friends list successfully', async () => {
      const response = await request(app)
        .get('/api/friends')
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(200)

      expect(response.body.success).toBe(true)
      expect(response.body.data).toHaveLength(1)
      expect(response.body.data[0].friend.id).toBe(user2.id)
    })
  })

  describe('GET /api/friends/requests', () => {
    beforeEach(async () => {
      // 创建好友请求
      const { runQuery } = require('../../src/database/init')
      await runQuery(
        'INSERT INTO friendships (requester_id, addressee_id, status, message, created_at) VALUES (?, ?, ?, ?, ?)',
        [user1.id, user2.id, 'PENDING', 'Friend request message', new Date().toISOString()]
      )
    })

    it('should get pending friend requests', async () => {
      const response = await request(app)
        .get('/api/friends/requests')
        .set('Authorization', `Bearer ${user2Token}`)
        .expect(200)

      expect(response.body.success).toBe(true)
      expect(response.body.data).toHaveLength(1)
      expect(response.body.data[0].requester.id).toBe(user1.id)
      expect(response.body.data[0].message).toBe('Friend request message')
    })
  })

  describe('POST /api/friends/accept/:requestId', () => {
    let requestId: number

    beforeEach(async () => {
      // 创建好友请求
      const { runQuery } = require('../../src/database/init')
      const result = await runQuery(
        'INSERT INTO friendships (requester_id, addressee_id, status, created_at) VALUES (?, ?, ?, ?)',
        [user1.id, user2.id, 'PENDING', new Date().toISOString()]
      )
      requestId = result.id
    })

    it('should accept friend request successfully', async () => {
      const response = await request(app)
        .post(`/api/friends/accept/${requestId}`)
        .set('Authorization', `Bearer ${user2Token}`)
        .expect(200)

      expect(response.body.success).toBe(true)
    })

    it('should return error for non-existent request', async () => {
      const response = await request(app)
        .post('/api/friends/accept/99999')
        .set('Authorization', `Bearer ${user2Token}`)
        .expect(404)

      expect(response.body.success).toBe(false)
    })
  })

  describe('POST /api/friends/reject/:requestId', () => {
    let requestId: number

    beforeEach(async () => {
      // 创建好友请求
      const { runQuery } = require('../../src/database/init')
      const result = await runQuery(
        'INSERT INTO friendships (requester_id, addressee_id, status, created_at) VALUES (?, ?, ?, ?)',
        [user1.id, user2.id, 'PENDING', new Date().toISOString()]
      )
      requestId = result.id
    })

    it('should reject friend request successfully', async () => {
      const response = await request(app)
        .post(`/api/friends/reject/${requestId}`)
        .set('Authorization', `Bearer ${user2Token}`)
        .expect(200)

      expect(response.body.success).toBe(true)
    })
  })

  describe('DELETE /api/friends/:friendId', () => {
    beforeEach(async () => {
      // 创建好友关系
      const { runQuery } = require('../../src/database/init')
      await runQuery(
        'INSERT INTO friendships (requester_id, addressee_id, status, created_at) VALUES (?, ?, ?, ?)',
        [user1.id, user2.id, 'ACCEPTED', new Date().toISOString()]
      )
    })

    it('should delete friend successfully', async () => {
      const response = await request(app)
        .delete(`/api/friends/${user2.id}`)
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(200)

      expect(response.body.success).toBe(true)
    })

    it('should return error for non-existent friend', async () => {
      const response = await request(app)
        .delete('/api/friends/99999')
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(404)

      expect(response.body.success).toBe(false)
    })
  })

  describe('GET /api/friends/search', () => {
    it('should search users successfully', async () => {
      const response = await request(app)
        .get('/api/friends/search?query=user')
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(200)

      expect(response.body.success).toBe(true)
      expect(response.body.data.length).toBeGreaterThan(0)
      // Should not include the searching user
      expect(response.body.data.find((u: any) => u.id === user1.id)).toBeUndefined()
    })

    it('should return empty array for no matches', async () => {
      const response = await request(app)
        .get('/api/friends/search?query=nonexistent')
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(200)

      expect(response.body.success).toBe(true)
      expect(response.body.data).toHaveLength(0)
    })
  })
})
