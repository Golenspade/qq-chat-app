import { defineStore } from 'pinia'
import { ref, computed, readonly } from 'vue'
import { api } from '@/utils/api'
import { User, LoginRequest, RegisterRequest, UserStatus } from '@shared/types'

export const useAuthStore = defineStore('auth', () => {
  // 状态
  const user = ref<User | null>(null)
  const token = ref<string | null>(localStorage.getItem('auth_token'))
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  // 计算属性
  const isAuthenticated = computed(() => !!user.value && !!token.value)
  const isOnline = computed(() => user.value?.status === UserStatus.ONLINE)

  // 清除错误
  const clearError = () => {
    error.value = null
  }

  // 设置用户信息
  const setUser = (userData: User) => {
    user.value = userData
  }

  // 设置token
  const setToken = (accessToken: string, refreshToken?: string, expiresIn?: number) => {
    token.value = accessToken
    localStorage.setItem('auth_token', accessToken) // 兼容旧版本
    api.setToken(accessToken, refreshToken, expiresIn)
  }

  // 清除认证信息
  const clearAuth = () => {
    user.value = null
    token.value = null
    localStorage.removeItem('auth_token')
    api.clearToken()
  }

  // 登录
  const login = async (credentials: LoginRequest) => {
    try {
      isLoading.value = true
      error.value = null

      const response = await api.login(credentials)

      if (response.success && response.data) {
        setUser(response.data.user)
        setToken(response.data.accessToken, response.data.refreshToken, response.data.expiresIn)
        return true
      } else {
        error.value = response.error || '登录失败'
        return false
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '登录失败'
      return false
    } finally {
      isLoading.value = false
    }
  }

  // 注册
  const register = async (userData: RegisterRequest) => {
    try {
      isLoading.value = true
      error.value = null

      const response = await api.register(userData)

      if (response.success && response.data) {
        setUser(response.data.user)
        setToken(response.data.accessToken, response.data.refreshToken, response.data.expiresIn)
        return true
      } else {
        error.value = response.error || '注册失败'
        return false
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '注册失败'
      return false
    } finally {
      isLoading.value = false
    }
  }

  // 登出
  const logout = async () => {
    try {
      isLoading.value = true

      if (isAuthenticated.value) {
        await api.logout()
      }
    } catch (err) {
      console.error('Logout error:', err)
    } finally {
      clearAuth()
      isLoading.value = false
    }
  }

  // 获取当前用户信息
  const fetchCurrentUser = async () => {
    try {
      if (!token.value) {
        return false
      }

      isLoading.value = true
      api.setToken(token.value)

      const response = await api.getCurrentUser()

      if (response.success && response.data) {
        setUser(response.data)
        return true
      } else {
        clearAuth()
        return false
      }
    } catch (err) {
      console.error('Fetch user error:', err)
      clearAuth()
      return false
    } finally {
      isLoading.value = false
    }
  }

  // 更新用户状态
  const updateStatus = async (status: UserStatus) => {
    try {
      const response = await api.updateUserStatus(status)

      if (response.success && user.value) {
        user.value.status = status
        return true
      }
      return false
    } catch (err) {
      console.error('Update status error:', err)
      return false
    }
  }

  // 更新用户资料
  const updateProfile = async (data: { nickname?: string; avatar?: string }) => {
    try {
      isLoading.value = true

      const response = await api.updateUserProfile(data)

      if (response.success && response.data) {
        setUser(response.data)
        return true
      } else {
        error.value = response.error || '更新失败'
        return false
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '更新失败'
      return false
    } finally {
      isLoading.value = false
    }
  }

  // 刷新token
  const refreshToken = async () => {
    try {
      if (!api.hasRefreshToken()) {
        return false
      }

      const response = await api.refreshTokenManually()

      if (response.success && response.data) {
        setToken(response.data.accessToken, response.data.refreshToken, response.data.expiresIn)
        return true
      }
      return false
    } catch (err) {
      console.error('Refresh token error:', err)
      clearAuth()
      return false
    }
  }

  // 获取Token状态
  const getTokenStatus = async () => {
    try {
      const response = await api.getTokenStatus()
      return response.success ? response.data : null
    } catch (err) {
      return null
    }
  }

  // 登出所有设备
  const logoutAll = async (): Promise<boolean> => {
    try {
      const response = await api.logoutAll()
      clearAuth()
      return response.success
    } catch (err) {
      clearAuth()
      return false
    }
  }

  // 初始化认证状态
  const initAuth = async () => {
    if (token.value) {
      await fetchCurrentUser()
    }
  }

  return {
    // 状态
    user: readonly(user),
    token: readonly(token),
    isLoading: readonly(isLoading),
    error: readonly(error),

    // 计算属性
    isAuthenticated,
    isOnline,

    // 方法
    clearError,
    login,
    register,
    logout,
    fetchCurrentUser,
    updateStatus,
    updateProfile,
    refreshToken,
    getTokenStatus,
    logoutAll,
    initAuth,
  }
})
