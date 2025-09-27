import { defineStore } from 'pinia'
import { ref, computed, readonly } from 'vue'
import { api } from '@/utils/api'
import { socketService } from '@/utils/socket'
import { useAuthStore } from './auth'
import { useFriendsStore } from './friends'
import {
  Message,
  ChatSession,
  SendMessageRequest,
  MessageType,
  SendMessageData,
  TypingData,
} from '@shared/types'

export const useMessagesStore = defineStore('messages', () => {
  // 状态
  const chatSessions = ref<ChatSession[]>([])
  const messages = ref<Map<string, Message[]>>(new Map()) // key: sessionId, value: messages
  const currentSessionId = ref<string | null>(null)
  const typingUsers = ref<Map<string, Set<number>>>(new Map()) // key: sessionId, value: typing user IDs
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  // 计算属性
  const currentMessages = computed(() => {
    if (!currentSessionId.value) return []
    return messages.value.get(currentSessionId.value) || []
  })

  const currentSession = computed(() => {
    if (!currentSessionId.value) return null
    return chatSessions.value.find(session => session.id === currentSessionId.value) || null
  })

  const totalUnreadCount = computed(() => {
    return chatSessions.value.reduce((total, session) => total + session.unreadCount, 0)
  })

  const currentTypingUsers = computed(() => {
    if (!currentSessionId.value) return []
    const typingSet = typingUsers.value.get(currentSessionId.value)
    return typingSet ? Array.from(typingSet) : []
  })

  // 清除错误
  const clearError = () => {
    error.value = null
  }

  // 获取聊天会话列表
  const fetchChatSessions = async () => {
    try {
      isLoading.value = true
      error.value = null

      const response = await api.getChatSessions()

      if (response.success && response.data) {
        chatSessions.value = response.data
        return true
      } else {
        error.value = response.error || '获取聊天会话失败'
        return false
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '获取聊天会话失败'
      return false
    } finally {
      isLoading.value = false
    }
  }

  // 获取私聊消息历史
  const fetchPrivateMessages = async (
    userId: number,
    options?: { limit?: number; before?: string }
  ) => {
    try {
      const sessionId = `user_${userId}`

      const response = await api.getPrivateMessages(userId, options)

      if (response.success && response.data) {
        const existingMessages = messages.value.get(sessionId) || []

        if (options?.before) {
          // 加载更多历史消息（追加到前面）
          messages.value.set(sessionId, [...response.data, ...existingMessages])
        } else {
          // 初始加载或刷新
          messages.value.set(sessionId, response.data)
        }

        return response.data
      } else {
        error.value = response.error || '获取消息历史失败'
        return []
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '获取消息历史失败'
      return []
    }
  }

  // 发送消息（通过Socket.IO）
  const sendMessage = async (data: SendMessageData) => {
    try {
      if (!socketService.isConnected) {
        throw new Error('网络连接已断开')
      }

      socketService.sendMessage(data)
      return true
    } catch (err) {
      error.value = err instanceof Error ? err.message : '发送消息失败'
      return false
    }
  }

  // 发送消息（通过HTTP API，用于文件等）
  const sendMessageHttp = async (data: SendMessageRequest) => {
    try {
      const response = await api.sendMessage(data)

      if (response.success && response.data) {
        // 添加到本地消息列表
        addMessageToSession(response.data)
        return response.data
      } else {
        error.value = response.error || '发送消息失败'
        return null
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '发送消息失败'
      return null
    }
  }

  // 标记消息为已读
  const markAsRead = async (messageIds: number[]) => {
    try {
      if (socketService.isConnected) {
        socketService.markAsRead(messageIds)
      } else {
        await api.markMessagesAsRead(messageIds)
      }

      // 更新本地消息状态
      messages.value.forEach(sessionMessages => {
        sessionMessages.forEach(message => {
          if (messageIds.includes(message.id)) {
            message.isRead = true
          }
        })
      })

      // 更新会话未读数量
      updateSessionUnreadCount()

      return true
    } catch (err) {
      error.value = err instanceof Error ? err.message : '标记已读失败'
      return false
    }
  }

  // 发送正在输入状态
  const sendTyping = (data: TypingData) => {
    if (socketService.isConnected) {
      socketService.sendTyping(data)
    }
  }

  // 设置当前会话
  const setCurrentSession = async (sessionId: string) => {
    currentSessionId.value = sessionId

    // 如果是私聊，加入聊天房间
    if (sessionId.startsWith('user_')) {
      const userId = parseInt(sessionId.replace('user_', ''))

      // 若当前不存在该会话，则创建一个内存占位会话，确保能立即进入聊天界面
      if (!chatSessions.value.find(s => s.id === sessionId)) {
        const friendsStore = useFriendsStore()
        const fs = friendsStore.findFriendByUserId(userId)
        chatSessions.value.push({
          id: sessionId,
          type: 'private',
          targetId: userId,
          target: fs?.friend,
          unreadCount: 0,
          lastActiveAt: new Date().toISOString(),
        })
      }


      socketService.joinChat(userId)

      // 加载消息历史（如果还没有加载）
      if (!messages.value.has(sessionId)) {
        await fetchPrivateMessages(userId)
      }
    } else if (sessionId.startsWith('group_')) {
      const groupId = parseInt(sessionId.replace('group_', ''))
      socketService.joinRoom(`group_${groupId}`)

      // 加载群聊消息历史（如果还没有加载）
      if (!messages.value.has(sessionId)) {
        await fetchGroupMessages(groupId)
      }

      // 标记未读消息为已读
      const sessionMessages = messages.value.get(sessionId) || []
      const unreadMessageIds = sessionMessages
        .filter(msg => !msg.isRead && msg.toUserId === getCurrentUserId())
        .map(msg => msg.id)

      if (unreadMessageIds.length > 0) {
        await markAsRead(unreadMessageIds)
      }
    }
  }

  // 离开当前会话
  const leaveCurrentSession = () => {
    if (currentSessionId.value?.startsWith('user_')) {
      const userId = parseInt(currentSessionId.value.replace('user_', ''))
      socketService.leaveChat(userId)
    } else if (currentSessionId.value?.startsWith('group_')) {
      const groupId = parseInt(currentSessionId.value.replace('group_', ''))
      socketService.leaveRoom(`group_${groupId}`)
    }
    currentSessionId.value = null
  }

  // 添加消息到会话
  const addMessageToSession = (message: Message) => {
    const sessionId = message.groupId
      ? `group_${message.groupId}`
      : `user_${message.fromUserId === getCurrentUserId() ? message.toUserId : message.fromUserId}`

    const sessionMessages = messages.value.get(sessionId) || []
    sessionMessages.push(message)
    messages.value.set(sessionId, sessionMessages)

    // 更新会话信息
    updateSessionInfo(sessionId, message)
  }

  // 更新会话信息
  const updateSessionInfo = (sessionId: string, lastMessage: Message) => {
    const sessionIndex = chatSessions.value.findIndex(session => session.id === sessionId)
    if (sessionIndex > -1) {
      chatSessions.value[sessionIndex].lastMessage = lastMessage
      chatSessions.value[sessionIndex].lastActiveAt = lastMessage.createdAt

      // 如果不是当前会话且消息不是自己发送的，增加未读数量
      if (sessionId !== currentSessionId.value && lastMessage.fromUserId !== getCurrentUserId()) {
        chatSessions.value[sessionIndex].unreadCount++
      }
    }
  }

  // 更新会话未读数量
  const updateSessionUnreadCount = () => {
    chatSessions.value.forEach(session => {
      const sessionMessages = messages.value.get(session.id) || []
      session.unreadCount = sessionMessages.filter(
        msg => !msg.isRead && msg.toUserId === getCurrentUserId()
      ).length
    })
  }

  // 添加正在输入用户
  const addTypingUser = (sessionId: string, userId: number) => {
    if (!typingUsers.value.has(sessionId)) {
      typingUsers.value.set(sessionId, new Set())
    }
    typingUsers.value.get(sessionId)!.add(userId)
  }

  // 移除正在输入用户
  const removeTypingUser = (sessionId: string, userId: number) => {
    const typingSet = typingUsers.value.get(sessionId)
    if (typingSet) {
      typingSet.delete(userId)
      if (typingSet.size === 0) {
        typingUsers.value.delete(sessionId)
      }
    }
  }

  // 获取当前用户ID
  const getCurrentUserId = (): number => {
    const authStore = useAuthStore()
    return authStore.user?.id || 0
  }

  // 初始化消息系统
  const initMessages = async () => {
    await fetchChatSessions()
  }

  return {
    // 状态
    chatSessions: readonly(chatSessions),
    messages: readonly(messages),
    currentSessionId: readonly(currentSessionId),
    typingUsers: readonly(typingUsers),
    isLoading: readonly(isLoading),
    error: readonly(error),

    // 计算属性
    currentMessages,
    currentSession,
    totalUnreadCount,
    currentTypingUsers,

    // 方法
    clearError,
    fetchChatSessions,
    fetchPrivateMessages,
    sendMessage,
    sendMessageHttp,
    markAsRead,
    sendTyping,
    setCurrentSession,
    leaveCurrentSession,
    addMessageToSession,
    addTypingUser,
    removeTypingUser,
    initMessages,
  }
})
