import { defineStore } from 'pinia'
import { ref, computed, readonly } from 'vue'
import { api } from '@/utils/api'
import { Friendship, User, SendFriendRequestData, HandleFriendRequestData } from '@shared/types'

export const useFriendsStore = defineStore('friends', () => {
  // 状态
  const friends = ref<Friendship[]>([])
  const friendRequests = ref<Friendship[]>([])
  const friendGroups = ref<string[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  // 计算属性
  const friendsGrouped = computed(() => {
    const grouped: Record<string, Friendship[]> = {}

    friends.value.forEach(friendship => {
      const groupName = friendship.groupName || '我的好友'
      if (!grouped[groupName]) {
        grouped[groupName] = []
      }
      grouped[groupName].push(friendship)
    })

    return grouped
  })

  const onlineFriends = computed(() => {
    return friends.value.filter(
      friendship => friendship.friend && friendship.friend.status !== 0 // 0 = OFFLINE
    )
  })

  const pendingRequestsCount = computed(() => friendRequests.value.length)

  // 清除错误
  const clearError = () => {
    error.value = null
  }

  // 获取好友列表
  const fetchFriends = async () => {
    try {
      isLoading.value = true
      error.value = null

      const response = await api.getFriends()

      if (response.success && response.data) {
        friends.value = response.data
        return true
      } else {
        error.value = response.error || '获取好友列表失败'
        return false
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '获取好友列表失败'
      return false
    } finally {
      isLoading.value = false
    }
  }

  // 获取好友请求
  const fetchFriendRequests = async () => {
    try {
      const response = await api.getFriendRequests()

      if (response.success && response.data) {
        friendRequests.value = response.data
        return true
      } else {
        error.value = response.error || '获取好友请求失败'
        return false
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '获取好友请求失败'
      return false
    }
  }

  // 获取好友分组
  const fetchFriendGroups = async () => {
    try {
      const response = await api.getFriendGroups()

      if (response.success && response.data) {
        friendGroups.value = response.data
        return true
      }
      return false
    } catch (err) {
      console.error('获取好友分组失败:', err)
      return false
    }
  }

  // 发送好友请求
  const sendFriendRequest = async (data: SendFriendRequestData) => {
    try {
      isLoading.value = true
      error.value = null

      const response = await api.sendFriendRequest(data)

      if (response.success) {
        return true
      } else {
        error.value = response.error || '发送好友请求失败'
        return false
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '发送好友请求失败'
      return false
    } finally {
      isLoading.value = false
    }
  }

  // 处理好友请求
  const handleFriendRequest = async (requestId: number, accept: boolean, groupName?: string) => {
    try {
      isLoading.value = true
      error.value = null

      const response = await api.handleFriendRequest(requestId, {
        friendshipId: requestId,
        accept,
        groupName,
      })

      if (response.success) {
        // 从待处理列表中移除
        const acceptedReq = friendRequests.value.find(req => req.id === requestId)
        friendRequests.value = friendRequests.value.filter(req => req.id !== requestId)

        // 如果接受了请求，刷新好友列表
        if (accept) {
          await fetchFriends()

          // 自动发送招呼消息，促使后端创建会话
          try {
            const toUserId = acceptedReq?.friendId
            if (toUserId) {
              await api.sendMessage({
                toUserId,
                content: '我们已经是好友了，开始聊天吧！',
                // messageType 省略，默认 TEXT
              })
            }
          } catch (e) {
            console.warn('自动招呼消息发送失败（忽略）：', e)
          }
        }

        return true
      } else {
        error.value = response.error || '处理好友请求失败'
        return false
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '处理好友请求失败'
      return false
    } finally {
      isLoading.value = false
    }
  }

  // 删除好友
  const removeFriend = async (friendId: number) => {
    try {
      isLoading.value = true
      error.value = null

      const response = await api.removeFriend(friendId)

      if (response.success) {
        // 从好友列表中移除
        friends.value = friends.value.filter(friendship => friendship.friendId !== friendId)
        return true
      } else {
        error.value = response.error || '删除好友失败'
        return false
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '删除好友失败'
      return false
    } finally {
      isLoading.value = false
    }
  }

  // 更新好友分组
  const updateFriendGroup = async (friendId: number, groupName: string) => {
    try {
      const response = await api.updateFriendGroup(friendId, groupName)

      if (response.success) {
        // 更新本地数据
        const friendship = friends.value.find(f => f.friendId === friendId)
        if (friendship) {
          friendship.groupName = groupName
        }

        // 刷新分组列表
        await fetchFriendGroups()
        return true
      } else {
        error.value = response.error || '更新分组失败'
        return false
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '更新分组失败'
      return false
    }
  }

  // 根据用户ID查找好友
  const findFriendByUserId = (userId: number): Friendship | undefined => {
    return friends.value.find(friendship => friendship.friendId === userId)
  }

  // 检查是否为好友
  const isFriend = (userId: number): boolean => {
    return !!findFriendByUserId(userId)
  }

  // 搜索好友
  const searchFriends = (query: string): Friendship[] => {
    if (!query.trim()) {
      return friends.value
    }

    const lowerQuery = query.toLowerCase()
    return friends.value.filter(friendship => {
      const friend = friendship.friend
      if (!friend) return false

      return (
        friend.username.toLowerCase().includes(lowerQuery) ||
        friend.nickname.toLowerCase().includes(lowerQuery)
      )
    })
  }

  // 更新好友状态
  const updateFriendStatus = (userId: number, status: UserStatus, lastOnlineAt?: string) => {
    const friendship = findFriendByUserId(userId)
    if (friendship && friendship.friend) {
      friendship.friend.status = status
      if (lastOnlineAt) {
        friendship.friend.lastOnlineAt = lastOnlineAt
      }
    }
  }

  // 初始化好友数据
  const initFriends = async () => {
    await Promise.all([fetchFriends(), fetchFriendRequests(), fetchFriendGroups()])
  }

  return {
    // 状态
    friends: readonly(friends),
    friendRequests: readonly(friendRequests),
    friendGroups: readonly(friendGroups),
    isLoading: readonly(isLoading),
    error: readonly(error),

    // 计算属性
    friendsGrouped,
    onlineFriends,
    pendingRequestsCount,

    // 方法
    clearError,
    fetchFriends,
    fetchFriendRequests,
    fetchFriendGroups,
    sendFriendRequest,
    handleFriendRequest,
    removeFriend,
    updateFriendGroup,
    updateFriendStatus,
    findFriendByUserId,
    isFriend,
    searchFriends,
    initFriends,
  }
})
