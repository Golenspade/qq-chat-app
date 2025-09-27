import { io, Socket } from 'socket.io-client'
import { Message, SendMessageData, TypingData, SocketEvents } from '@shared/types'

class SocketService {
  private socket: Socket | null = null
  private token: string | null = null
  private reconnectAttempts = 0
  private maxReconnectAttempts = 5
  private reconnectDelay = 1000

  // 事件监听器
  private eventListeners: Map<string, Function[]> = new Map()

  // 连接到Socket.IO服务器
  connect(token: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.token = token

      this.socket = io('http://localhost:3000', {
        auth: {
          token,
        },
        autoConnect: true,
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: this.reconnectDelay,
      })

      // 连接成功
      this.socket.on('connect', () => {
        console.log('✅ Socket.IO connected')
        this.reconnectAttempts = 0
        this.setupEventHandlers()
        resolve()
      })

      // 连接错误
      this.socket.on('connect_error', error => {
        console.error('❌ Socket.IO connection error:', error)
        reject(error)
      })

      // 断开连接
      this.socket.on('disconnect', reason => {
        console.log('🔌 Socket.IO disconnected:', reason)
        this.emit('disconnected', reason)
      })

      // 重连尝试
      this.socket.on('reconnect_attempt', attemptNumber => {
        console.log(`🔄 Socket.IO reconnect attempt ${attemptNumber}`)
        this.reconnectAttempts = attemptNumber
      })

      // 重连成功
      this.socket.on('reconnect', attemptNumber => {
        console.log(`✅ Socket.IO reconnected after ${attemptNumber} attempts`)
        this.emit('reconnected')
      })

      // 重连失败
      this.socket.on('reconnect_failed', () => {
        console.error('❌ Socket.IO reconnection failed')
        this.emit('reconnect_failed')
      })
    })
  }

  // 断开连接
  disconnect() {
    if (this.socket) {
      this.socket.disconnect()
      this.socket = null
    }
    this.token = null
    this.eventListeners.clear()
  }

  // 设置事件处理器
  private setupEventHandlers() {
    if (!this.socket) return

    // 消息相关事件
    this.socket.on('message:receive', (message: Message) => {
      this.emit('message:receive', message)
    })

    this.socket.on('message:sent', (message: Message) => {
      this.emit('message:sent', message)
    })

    this.socket.on('message:error', (error: { error: string }) => {
      this.emit('message:error', error)
    })

    this.socket.on(
      'message:read',
      (data: { messageId: number; readBy: number; readAt: string }) => {
        this.emit('message:read', data)
      }
    )

    this.socket.on('message:read:success', (data: { messageIds: number[] }) => {
      this.emit('message:read:success', data)
    })

    // 正在输入事件
    this.socket.on('message:typing:start', (data: TypingData) => {
      this.emit('message:typing:start', data)
    })

    this.socket.on('message:typing:stop', (data: TypingData) => {
      this.emit('message:typing:stop', data)
    })

    // 用户状态事件
    this.socket.on(
      'user:online',
      (data: { userId: number; status: UserStatus; lastOnlineAt: string }) => {
        this.emit('user:online', data)
      }
    )

    this.socket.on(
      'user:offline',
      (data: { userId: number; status: UserStatus; lastOnlineAt: string }) => {
        this.emit('user:offline', data)
      }
    )

    this.socket.on(
      'user:statusChanged',
      (data: { userId: number; status: UserStatus; lastOnlineAt: string }) => {
        this.emit('user:statusChanged', data)
      }
    )

    // 好友相关事件
    this.socket.on(
      'friend:requestReceived',
      (data: { fromUserId: number; fromUsername: string; message?: string; timestamp: string }) => {
        this.emit('friend:requestReceived', data)
      }
    )

    this.socket.on(
      'friend:requestResult',
      (data: {
        fromUserId: number
        fromUsername: string
        accepted: boolean
        timestamp: string
      }) => {
        this.emit('friend:requestResult', data)
      }
    )

    this.socket.on(
      'friend:added',
      (data: { userId: number; username?: string; timestamp: string }) => {
        this.emit('friend:added', data)
      }
    )

    this.socket.on(
      'friend:removed',
      (data: { fromUserId: number; fromUsername: string; timestamp: string }) => {
        this.emit('friend:removed', data)
      }
    )

    this.socket.on('friend:blocked', (data: { fromUserId: number; timestamp: string }) => {
      this.emit('friend:blocked', data)
    })
  }

  // 发送消息
  sendMessage(data: SendMessageData) {
    if (!this.socket) {
      throw new Error('Socket not connected')
    }
    this.socket.emit('message:send', data)
  }

  // 发送正在输入状态
  sendTyping(data: TypingData) {
    if (!this.socket) return
    this.socket.emit('message:typing', data)
  }

  // 标记消息为已读
  markAsRead(messageIds: number[]) {
    if (!this.socket) return
    this.socket.emit('message:read', { messageIds })
  }

  // 更改用户状态
  changeStatus(status: UserStatus) {
    if (!this.socket) return
    this.socket.emit('user:changeStatus', { status })
  }

  // 加入聊天房间
  joinChat(targetUserId: number) {
    if (!this.socket) return
    this.socket.emit('chat:join', targetUserId)
  }

  // 离开聊天房间
  leaveChat(targetUserId: number) {
    if (!this.socket) return
    this.socket.emit('chat:leave', targetUserId)
  }

  // 加入群组房间
  joinRoom(roomId: string) {
    if (!this.socket) return
    this.socket.emit('room:join', roomId)
  }

  // 离开群组房间
  leaveRoom(roomId: string) {
    if (!this.socket) return
    this.socket.emit('room:leave', roomId)
  }

  // 好友相关方法
  sendFriendRequest(friendId: number, message?: string) {
    if (!this.socket) return
    this.socket.emit('friend:sendRequest', { friendId, message })
  }

  notifyFriendRequestHandled(friendId: number, accepted: boolean) {
    if (!this.socket) return
    this.socket.emit('friend:requestHandled', { friendId, accepted })
  }

  notifyFriendRemoved(friendId: number) {
    if (!this.socket) return
    this.socket.emit('friend:removed', { friendId })
  }

  notifyFriendBlocked(friendId: number) {
    if (!this.socket) return
    this.socket.emit('friend:blocked', { friendId })
  }

  // 事件监听
  on(event: string, callback: Function) {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, [])
    }
    this.eventListeners.get(event)!.push(callback)
  }

  // 移除事件监听
  off(event: string, callback?: Function) {
    if (!this.eventListeners.has(event)) return

    if (callback) {
      const listeners = this.eventListeners.get(event)!
      const index = listeners.indexOf(callback)
      if (index > -1) {
        listeners.splice(index, 1)
      }
    } else {
      this.eventListeners.delete(event)
    }
  }

  // 触发事件
  private emit(event: string, data?: any) {
    const listeners = this.eventListeners.get(event)
    if (listeners) {
      listeners.forEach(callback => callback(data))
    }
  }

  // 获取连接状态
  get isConnected(): boolean {
    return this.socket?.connected || false
  }

  // 获取重连次数
  get reconnectCount(): number {
    return this.reconnectAttempts
  }
}

// 创建单例实例
export const socketService = new SocketService()

// 导出类型
export type { SocketService }
