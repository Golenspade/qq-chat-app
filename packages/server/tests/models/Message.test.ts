import { MessageModel } from '../../src/models/Message'
import { UserModel } from '../../src/models/User'
import { MessageType } from '@shared/types'

describe('MessageModel', () => {
  let user1: any, user2: any

  beforeEach(async () => {
    // 清理测试数据
    const { runQuery } = require('../../src/database/init')
    await runQuery('DELETE FROM messages')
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
  })

  describe('create', () => {
    it('should create a private message successfully', async () => {
      const messageData = {
        fromUserId: user1.id,
        toUserId: user2.id,
        content: 'Hello, this is a test message',
        messageType: MessageType.TEXT,
      }

      const message = await MessageModel.create(messageData)

      expect(message).toBeDefined()
      expect(message.content).toBe(messageData.content)
      expect(message.messageType).toBe(MessageType.TEXT)
      expect(message.fromUser!.id).toBe(user1.id)
      expect(message.toUser?.id).toBe(user2.id)
      expect(message.groupId).toBeNull()
      expect(message.isRead).toBe(false)
      expect(message.createdAt).toBeDefined()
    })

    it('should create a group message successfully', async () => {
      // 首先创建一个群组
      const { runQuery } = require('../../src/database/init')
      const groupResult = await runQuery(
        'INSERT INTO groups (name, description, creator_id) VALUES (?, ?, ?)',
        ['Test Group', 'A test group', user1.id]
      )

      const messageData = {
        fromUserId: user1.id,
        groupId: groupResult.id,
        content: 'Hello group!',
        messageType: MessageType.TEXT,
      }

      const message = await MessageModel.create(messageData)

      expect(message).toBeDefined()
      expect(message.content).toBe(messageData.content)
      expect(message.fromUser!.id).toBe(user1.id)
      expect(message.groupId).toBe(groupResult.id)
      expect(message.toUser).toBeNull()
    })

    it('should create a file message with metadata', async () => {
      const messageData = {
        fromUserId: user1.id,
        toUserId: user2.id,
        content: 'Sending a file',
        messageType: MessageType.FILE,
        fileUrl: '/uploads/test-file.pdf',
        fileName: 'test-file.pdf',
        fileSize: 1024000,
      }

      const message = await MessageModel.create(messageData)

      expect(message).toBeDefined()
      expect(message.messageType).toBe(MessageType.FILE)
      expect(message.fileUrl).toBe(messageData.fileUrl)
      expect(message.fileName).toBe(messageData.fileName)
      expect(message.fileSize).toBe(messageData.fileSize)
    })

    it('should throw error if no recipient specified', async () => {
      const messageData = {
        fromUserId: user1.id,
        content: 'Message with no recipient',
      }

      await expect(MessageModel.create(messageData)).rejects.toThrow('消息必须指定接收者或群组')
    })

    it('should throw error if both recipient and group specified', async () => {
      const messageData = {
        fromUserId: user1.id,
        toUserId: user2.id,
        groupId: 1,
        content: 'Message with both recipient and group',
      }

      await expect(MessageModel.create(messageData)).rejects.toThrow('消息不能同时指定接收者和群组')
    })

    it('should handle mentioned users in group messages', async () => {
      // 创建群组
      const { runQuery } = require('../../src/database/init')
      const groupResult = await runQuery(
        'INSERT INTO groups (name, description, creator_id) VALUES (?, ?, ?)',
        ['Mention Group', 'A group for mentions', user1.id]
      )

      const messageData = {
        fromUserId: user1.id,
        groupId: groupResult.id,
        content: '@user2 Hello there!',
        messageType: MessageType.TEXT,
        mentionedUserIds: [user2.id],
      }

      const message = await MessageModel.create(messageData)

      expect(message).toBeDefined()
      expect(message.mentionedUserIds).toEqual([user2.id])
    })
  })

  describe('findById', () => {
    it('should find message by id with user details', async () => {
      const messageData = {
        fromUserId: user1.id,
        toUserId: user2.id,
        content: 'Find me by ID',
      }

      const createdMessage = await MessageModel.create(messageData)
      const foundMessage = await MessageModel.findById(createdMessage.id)

      expect(foundMessage).toBeDefined()
      expect(foundMessage!.id).toBe(createdMessage.id)
      expect(foundMessage!.content).toBe(messageData.content)
      expect(foundMessage!.fromUser!.username).toBe(user1.username)
      expect(foundMessage!.toUser?.username).toBe(user2.username)
    })

    it('should return null for non-existent message', async () => {
      const message = await MessageModel.findById(99999)
      expect(message).toBeNull()
    })
  })

  describe('getPrivateMessages', () => {
    beforeEach(async () => {
      // 创建一些测试消息
      await MessageModel.create({
        fromUserId: user1.id,
        toUserId: user2.id,
        content: 'Message 1 from user1 to user2',
      })

      await MessageModel.create({
        fromUserId: user2.id,
        toUserId: user1.id,
        content: 'Message 2 from user2 to user1',
      })

      await MessageModel.create({
        fromUserId: user1.id,
        toUserId: user2.id,
        content: 'Message 3 from user1 to user2',
      })
    })

    it('should get private messages between two users', async () => {
      const messages = await MessageModel.getPrivateMessages(user1.id, user2.id, { limit: 10 })

      expect(messages).toHaveLength(3)
      expect(messages[0].content).toBe('Message 1 from user1 to user2') // Oldest first after reverse
      expect(messages[1].content).toBe('Message 2 from user2 to user1')
      expect(messages[2].content).toBe('Message 3 from user1 to user2')
    })

    it('should respect limit parameter', async () => {
      const messages = await MessageModel.getPrivateMessages(user1.id, user2.id, { limit: 2 })

      expect(messages).toHaveLength(2)
      // Should get the 2 most recent messages, then reverse them
      expect(messages[0].content).toBe('Message 2 from user2 to user1')
      expect(messages[1].content).toBe('Message 3 from user1 to user2')
    })
  })

  describe('markAsRead', () => {
    it('should mark message as read', async () => {
      const messageData = {
        fromUserId: user1.id,
        toUserId: user2.id,
        content: 'Mark me as read',
      }

      const message = await MessageModel.create(messageData)
      expect(message.isRead).toBe(false)

      await MessageModel.markAsRead([message.id], user2.id)

      const updatedMessage = await MessageModel.findById(message.id)
      expect(updatedMessage!.isRead).toBe(true)
    })
  })

  describe('getUnreadCount', () => {
    beforeEach(async () => {
      // 创建一些已读和未读消息
      const message1 = await MessageModel.create({
        fromUserId: user1.id,
        toUserId: user2.id,
        content: 'Unread message 1',
      })

      const message2 = await MessageModel.create({
        fromUserId: user1.id,
        toUserId: user2.id,
        content: 'Unread message 2',
      })

      const message3 = await MessageModel.create({
        fromUserId: user1.id,
        toUserId: user2.id,
        content: 'Read message',
      })

      // 标记一条消息为已读
      await MessageModel.markAsRead([message3.id], user2.id)
    })

    it('should get correct unread count', async () => {
      const unreadCount = await MessageModel.getUnreadCount(user2.id, user1.id)
      expect(unreadCount).toBe(2)
    })

    it('should return 0 for no unread messages', async () => {
      const unreadCount = await MessageModel.getUnreadCount(user1.id, user2.id)
      expect(unreadCount).toBe(0)
    })
  })
})
