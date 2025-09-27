import {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  ApiResponse,
  User,
  Friendship,
  SendFriendRequestData,
  HandleFriendRequestData,
  Message,
  SendMessageRequest,
  GetMessagesRequest,
  MarkAsReadRequest,
  ChatSession,
  Group,
  GroupMember,
  RefreshTokenRequest,
  TokenStatusResponse,
} from '@shared/types'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

class ApiClient {
  private baseURL: string
  private refreshPromise: Promise<boolean> | null = null

  constructor(baseURL: string) {
    this.baseURL = baseURL
  }

  // 获取访问令牌
  private getToken(): string | null {
    return localStorage.getItem('accessToken') || localStorage.getItem('auth_token')
  }

  // 获取刷新令牌
  private getRefreshToken(): string | null {
    return localStorage.getItem('refreshToken')
  }

  // 设置令牌
  setToken(accessToken: string, refreshToken?: string, expiresIn?: number) {
    localStorage.setItem('auth_token', accessToken) // 兼容旧版本
    localStorage.setItem('accessToken', accessToken)

    if (refreshToken) {
      localStorage.setItem('refreshToken', refreshToken)
    }

    if (expiresIn) {
      const expiresAt = Date.now() + expiresIn
      localStorage.setItem('tokenExpiresAt', expiresAt.toString())
    }
  }

  // 清除令牌
  clearToken() {
    localStorage.removeItem('auth_token')
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('tokenExpiresAt')
  }

  // 检查令牌是否即将过期
  private isTokenExpiringSoon(): boolean {
    const expiresAt = localStorage.getItem('tokenExpiresAt')
    if (!expiresAt) return false

    const expirationTime = parseInt(expiresAt)
    const now = Date.now()
    const fiveMinutes = 5 * 60 * 1000

    return expirationTime - now <= fiveMinutes
  }

  // 刷新令牌
  private async refreshToken(): Promise<boolean> {
    // 如果已经有刷新请求在进行中，等待它完成
    if (this.refreshPromise) {
      return this.refreshPromise
    }

    const refreshToken = this.getRefreshToken()
    if (!refreshToken) {
      return false
    }

    this.refreshPromise = this.performTokenRefresh(refreshToken)
    const result = await this.refreshPromise
    this.refreshPromise = null

    return result
  }

  // 执行令牌刷新
  private async performTokenRefresh(refreshToken: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseURL}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
      })

      if (!response.ok) {
        return false
      }

      const data = await response.json()
      if (data.success) {
        this.setToken(data.data.accessToken, data.data.refreshToken, data.data.expiresIn)
        return true
      }

      return false
    } catch (error) {
      console.error('Token refresh failed:', error)
      return false
    }
  }

  // 获取请求头
  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    }

    const token = this.getToken()
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }

    return headers
  }

  // 通用请求方法
  async request<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
    // 检查是否需要刷新令牌
    if (this.getToken() && this.isTokenExpiringSoon()) {
      const refreshed = await this.refreshToken()
      if (!refreshed) {
        // 刷新失败，清除令牌
        this.clearToken()
        throw new Error('Token refresh failed')
      }
    }

    const url = `${this.baseURL}${endpoint}`

    // 为 FormData 请求移除默认的 JSON Content-Type，让浏览器自动设置 multipart 边界
    const baseHeaders: Record<string, any> = { ...this.getHeaders() }
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
    if (isFormData) {
      delete baseHeaders['Content-Type']
      delete baseHeaders['content-type']
    }
    let response = await fetch(url, {
      ...options,
      headers: {
        ...baseHeaders,
        ...options.headers,
      },
    })

    // 如果返回401且有刷新令牌，尝试刷新
    if (response.status === 401 && this.getRefreshToken()) {
      const refreshed = await this.refreshToken()
      if (refreshed) {
        // 重新发送请求
        response = await fetch(url, {
          ...options,
          headers: {
            ...this.getHeaders(),
            ...options.headers,
          },
        })
      } else {
        // 刷新失败，清除令牌
        this.clearToken()
      }
    }

    if (!response.ok) {
      if (response.status === 401) {
        // Token过期或无效，清除本地token
        this.clearToken()
        throw new Error('认证失败，请重新登录')
      }

      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.error || `HTTP ${response.status}`)
    }

    return response.json()
  }

  // GET请求
  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'GET' })
  }

  // POST请求
  async post<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  // PUT请求
  async put<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  // PATCH请求
  async patch<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  // DELETE请求
  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'DELETE' })
  }

  // 认证相关API
  async login(credentials: LoginRequest): Promise<ApiResponse<LoginResponse>> {
    const response = await this.post<LoginResponse>('/auth/login', credentials)

    if (response.success && response.data) {
      this.setToken(response.data.accessToken, response.data.refreshToken, response.data.expiresIn)
    }

    return response
  }

  async register(userData: RegisterRequest): Promise<ApiResponse<LoginResponse>> {
    const response = await this.post<LoginResponse>('/auth/register', userData)

    if (response.success && response.data) {
      this.setToken(response.data.accessToken, response.data.refreshToken, response.data.expiresIn)
    }

    return response
  }

  async logout(): Promise<ApiResponse> {
    const response = await this.post('/auth/logout')
    this.clearToken()
    return response
  }

  async getCurrentUser(): Promise<ApiResponse<User>> {
    return this.get<User>('/auth/me')
  }


  // 用户相关API
  async getUser(userId: number): Promise<ApiResponse<User>> {
    return this.get<User>(`/users/${userId}`)
  }

  async searchUsers(query: string): Promise<ApiResponse<User[]>> {
    return this.get<User[]>(`/users/search/${encodeURIComponent(query)}`)
  }

  async updateUserStatus(status: number): Promise<ApiResponse> {
    return this.patch('/users/status', { status })
  }

  async updateUserProfile(data: {
    nickname?: string
    avatar?: string
  }): Promise<ApiResponse<User>> {
    return this.patch<User>('/users/profile', data)
  }

  // 好友相关API
  async getFriends(): Promise<ApiResponse<Friendship[]>> {
    return this.get<Friendship[]>('/friends')
  }

  async getFriendRequests(): Promise<ApiResponse<Friendship[]>> {
    return this.get<Friendship[]>('/friends/requests')
  }

  async sendFriendRequest(data: SendFriendRequestData): Promise<ApiResponse<Friendship>> {
    return this.post<Friendship>('/friends/request', data)
  }

  async handleFriendRequest(
    requestId: number,
    data: HandleFriendRequestData
  ): Promise<ApiResponse<Friendship | void>> {
    return this.post<Friendship | void>(`/friends/request/${requestId}/handle`, data)
  }

  async removeFriend(friendId: number): Promise<ApiResponse> {
    return this.delete(`/friends/${friendId}`)
  }

  async updateFriendGroup(friendId: number, groupName: string): Promise<ApiResponse> {
    return this.patch(`/friends/${friendId}/group`, { groupName })
  }

  async getFriendGroups(): Promise<ApiResponse<string[]>> {
    return this.get<string[]>('/friends/groups')
  }

  // 消息相关API
  async getChatSessions(): Promise<ApiResponse<ChatSession[]>> {
    return this.get<ChatSession[]>('/messages/sessions')
  }

  async getPrivateMessages(
    userId: number,
    options?: GetMessagesRequest
  ): Promise<ApiResponse<Message[]>> {
    const params = new URLSearchParams()
    if (options?.limit) params.append('limit', options.limit.toString())
    if (options?.before) params.append('before', options.before)

    const query = params.toString()
    return this.get<Message[]>(`/messages/private/${userId}${query ? `?${query}` : ''}`)
  }

  async sendMessage(data: SendMessageRequest): Promise<ApiResponse<Message>> {
    return this.post<Message>('/messages', data)
  }

  async markMessagesAsRead(messageIds: number[]): Promise<ApiResponse> {
    return this.patch('/messages/read', { messageIds })
  }

  async getUnreadCount(fromUserId?: number): Promise<ApiResponse<{ count: number }>> {
    const params = fromUserId ? `?fromUserId=${fromUserId}` : ''
    return this.get<{ count: number }>(`/messages/unread-count${params}`)
  }

  async deleteMessage(messageId: number): Promise<ApiResponse> {
    return this.delete(`/messages/${messageId}`)
  }

  async recallMessage(messageId: number, reason?: string): Promise<ApiResponse> {
    return this.post(`/messages/${messageId}/recall`, reason ? { reason } : undefined)
  }

  async forwardMessage(
    messageId: number,
    payload: { toUserIds?: number[]; groupIds?: number[]; content?: string }
  ): Promise<ApiResponse<Message[]>> {
    return this.post<Message[]>(`/messages/${messageId}/forward`, payload)
  }

  async uploadFileDetailed(
    file: File
  ): Promise<ApiResponse<{ fileUrl: string; originalName: string; size: number }>> {
    const formData = new FormData()
    formData.append('file', file)

    return this.request<{ fileUrl: string; originalName: string; size: number }>('/upload/file', {
      method: 'POST',
      body: formData,
      // 不设置 Content-Type，让浏览器自动设置 multipart/form-data
      headers: {},
    })
  }

  async getGroupMessages(
    groupId: number,
    options?: GetMessagesRequest
  ): Promise<ApiResponse<Message[]>> {
    const params = new URLSearchParams()
    if (options?.limit) params.append('limit', options.limit.toString())
    if (options?.before) params.append('before', options.before)

    const query = params.toString()
    return this.get<Message[]>(`/messages/group/${groupId}${query ? `?${query}` : ''}`)
  }

  // 群组相关API
  async createGroup(data: {
    name: string
    description?: string
    avatar?: string
  }): Promise<ApiResponse<Group>> {
    return this.post<Group>('/groups', data)
  }

  async getGroups(): Promise<ApiResponse<Group[]>> {
    return this.get<Group[]>('/groups')
  }

  async getGroup(groupId: number): Promise<ApiResponse<Group>> {
    return this.get<Group>(`/groups/${groupId}`)
  }

  async joinGroup(groupId: number): Promise<ApiResponse<GroupMember>> {
    return this.post<GroupMember>(`/groups/${groupId}/join`)
  }

  async leaveGroup(groupId: number): Promise<ApiResponse> {
    return this.post(`/groups/${groupId}/leave`)
  }

  async inviteToGroup(groupId: number, userIds: number[]): Promise<ApiResponse> {
    return this.post(`/groups/${groupId}/invite`, { userIds })
  }

  async removeGroupMember(groupId: number, userId: number): Promise<ApiResponse> {
    return this.delete(`/groups/${groupId}/members/${userId}`)
  }

  // 密码重置相关API
  async forgotPassword(email: string): Promise<ApiResponse> {
    return this.post('/auth/forgot-password', { email })
  }

  async resetPassword(token: string, newPassword: string): Promise<ApiResponse> {
    return this.post('/auth/reset-password', { token, newPassword })
  }

  async verifyResetToken(token: string): Promise<ApiResponse> {
    return this.get(`/auth/verify-reset-token/${token}`)
  }

  // 文件上传相关API
  async uploadAvatar(file: File): Promise<ApiResponse> {
    const formData = new FormData()
    formData.append('avatar', file)

    return this.request('/upload/avatar', {
      method: 'POST',
      body: formData,
      // 不设置Content-Type，让浏览器自动设置multipart/form-data
      headers: {
        Authorization: `Bearer ${this.getToken()}`,
      },
    })
  }

  async uploadFile(file: File): Promise<ApiResponse> {
    const formData = new FormData()
    formData.append('file', file)

    return this.request('/upload/file', {
      method: 'POST',
      body: formData,
      headers: {
        Authorization: `Bearer ${this.getToken()}`,
      },
    })
  }

  async deleteFile(filename: string, type: 'avatar' | 'file' = 'file'): Promise<ApiResponse> {
    return this.delete(`/upload/file/${filename}?type=${type}`)
  }

  async getFileInfo(filename: string, type: 'avatar' | 'file' = 'file'): Promise<ApiResponse> {
    return this.get(`/upload/file/${filename}/info?type=${type}`)
  }

  // Token相关API
  async refreshTokenManually(): Promise<ApiResponse> {
    const refreshToken = this.getRefreshToken()
    if (!refreshToken) {
      throw new Error('No refresh token available')
    }
    return this.post('/auth/refresh', { refreshToken })
  }

  async getTokenStatus(): Promise<ApiResponse<TokenStatusResponse>> {
    return this.get<TokenStatusResponse>('/auth/token/status')
  }

  async logoutAll(): Promise<ApiResponse> {
    return this.post('/auth/logout-all')
  }

  // 检查Token状态
  isTokenValid(): boolean {
    return !!this.getToken()
  }

  hasRefreshToken(): boolean {
    return !!this.getRefreshToken()
  }

  getTokenExpirationTime(): number | null {
    const expiresAt = localStorage.getItem('tokenExpiresAt')
    return expiresAt ? parseInt(expiresAt) : null
  }

  isTokenExpiring(): boolean {
    return this.isTokenExpiringSoon()
  }
}

// 创建API客户端实例
export const api = new ApiClient(API_BASE_URL)

// 导出类型
export type { ApiResponse }
