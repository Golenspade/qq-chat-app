import { UserModel } from '../../src/models/User'
import { UserStatus } from '@shared/types'
import bcrypt from 'bcryptjs'

describe('UserModel', () => {
  beforeEach(async () => {
    // 清理测试数据
    const { runQuery } = require('../../src/database/init')
    await runQuery('DELETE FROM users')
  })

  describe('create', () => {
    it('should create a new user successfully', async () => {
      const userData = {
        username: 'testuser',
        password: 'password123',
        nickname: 'Test User',
        email: 'test@example.com',
      }

      const user = await UserModel.create(userData)

      expect(user).toBeDefined()
      expect(user.username).toBe(userData.username)
      expect(user.nickname).toBe(userData.nickname)
      expect(user.email).toBe(userData.email)
      expect(user.status).toBe(UserStatus.OFFLINE)
      expect(user.id).toBeDefined()
      expect(user.createdAt).toBeDefined()
      // 确保密码不在返回的用户对象中
      expect((user as any).password).toBeUndefined()
    })

    it('should create user without email', async () => {
      const userData = {
        username: 'testuser2',
        password: 'password123',
        nickname: 'Test User 2',
      }

      const user = await UserModel.create(userData)

      expect(user).toBeDefined()
      expect(user.username).toBe(userData.username)
      expect(user.email).toBeNull()
    })

    it('should throw error if username already exists', async () => {
      const userData = {
        username: 'duplicate',
        password: 'password123',
        nickname: 'First User',
      }

      await UserModel.create(userData)

      const duplicateData = {
        username: 'duplicate',
        password: 'password456',
        nickname: 'Second User',
      }

      await expect(UserModel.create(duplicateData)).rejects.toThrow('用户名已存在')
    })

    it('should throw error if email already exists', async () => {
      const userData1 = {
        username: 'user1',
        password: 'password123',
        nickname: 'User 1',
        email: 'duplicate@example.com',
      }

      await UserModel.create(userData1)

      const userData2 = {
        username: 'user2',
        password: 'password456',
        nickname: 'User 2',
        email: 'duplicate@example.com',
      }

      await expect(UserModel.create(userData2)).rejects.toThrow('邮箱已被使用')
    })

    it('should hash the password', async () => {
      const userData = {
        username: 'hashtest',
        password: 'plainpassword',
        nickname: 'Hash Test',
      }

      await UserModel.create(userData)

      const userWithPassword = await UserModel.findByUsernameWithPassword('hashtest')
      expect(userWithPassword).toBeDefined()
      expect(userWithPassword!.password).not.toBe('plainpassword')
      expect(userWithPassword!.password.length).toBeGreaterThan(50) // bcrypt hash length
    })
  })

  describe('findById', () => {
    it('should find user by id', async () => {
      const userData = {
        username: 'findbyid',
        password: 'password123',
        nickname: 'Find By ID',
      }

      const createdUser = await UserModel.create(userData)
      const foundUser = await UserModel.findById(createdUser.id)

      expect(foundUser).toBeDefined()
      expect(foundUser!.id).toBe(createdUser.id)
      expect(foundUser!.username).toBe(userData.username)
    })

    it('should return null for non-existent id', async () => {
      const user = await UserModel.findById(99999)
      expect(user).toBeNull()
    })
  })

  describe('findByUsername', () => {
    it('should find user by username', async () => {
      const userData = {
        username: 'findbyusername',
        password: 'password123',
        nickname: 'Find By Username',
      }

      await UserModel.create(userData)
      const foundUser = await UserModel.findByUsername('findbyusername')

      expect(foundUser).toBeDefined()
      expect(foundUser!.username).toBe(userData.username)
      expect(foundUser!.nickname).toBe(userData.nickname)
    })

    it('should return null for non-existent username', async () => {
      const user = await UserModel.findByUsername('nonexistent')
      expect(user).toBeNull()
    })
  })

  describe('findByEmail', () => {
    it('should find user by email', async () => {
      const userData = {
        username: 'findbyemail',
        password: 'password123',
        nickname: 'Find By Email',
        email: 'findme@example.com',
      }

      await UserModel.create(userData)
      const foundUser = await UserModel.findByEmail('findme@example.com')

      expect(foundUser).toBeDefined()
      expect(foundUser!.email).toBe(userData.email)
      expect(foundUser!.username).toBe(userData.username)
    })

    it('should return null for non-existent email', async () => {
      const user = await UserModel.findByEmail('nonexistent@example.com')
      expect(user).toBeNull()
    })
  })

  describe('findByUsernameWithPassword', () => {
    it('should find user with password for authentication', async () => {
      const userData = {
        username: 'authtest',
        password: 'password123',
        nickname: 'Auth Test',
      }

      await UserModel.create(userData)
      const userWithPassword = await UserModel.findByUsernameWithPassword('authtest')

      expect(userWithPassword).toBeDefined()
      expect(userWithPassword!.username).toBe(userData.username)
      expect(userWithPassword!.password).toBeDefined()
      expect(userWithPassword!.password).not.toBe(userData.password) // Should be hashed
    })
  })

  describe('verifyPassword', () => {
    it('should verify correct password', async () => {
      const plainPassword = 'testpassword123'
      const hashedPassword = await bcrypt.hash(plainPassword, 10)

      const isValid = await UserModel.verifyPassword(plainPassword, hashedPassword)
      expect(isValid).toBe(true)
    })

    it('should reject incorrect password', async () => {
      const plainPassword = 'testpassword123'
      const wrongPassword = 'wrongpassword'
      const hashedPassword = await bcrypt.hash(plainPassword, 10)

      const isValid = await UserModel.verifyPassword(wrongPassword, hashedPassword)
      expect(isValid).toBe(false)
    })
  })

  describe('updateStatus', () => {
    it('should update user status', async () => {
      const userData = {
        username: 'statustest',
        password: 'password123',
        nickname: 'Status Test',
      }

      const user = await UserModel.create(userData)
      expect(user.status).toBe(UserStatus.OFFLINE)

      await UserModel.updateStatus(user.id, UserStatus.ONLINE)

      const updatedUser = await UserModel.findById(user.id)
      expect(updatedUser!.status).toBe(UserStatus.ONLINE)
    })
  })
})
