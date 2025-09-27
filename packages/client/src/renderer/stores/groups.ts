import { defineStore } from 'pinia'
import { ref, computed, readonly } from 'vue'
import { api } from '@/utils/api'
import { useAuthStore } from '@/stores/auth'
import { Group, GroupMember, GroupRole } from '@shared/types'

export const useGroupsStore = defineStore('groups', () => {
  // 状态
  const groups = ref<Group[]>([])
  const currentGroup = ref<Group | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  // 计算属性
  const ownedGroups = computed(() => {
    return groups.value.filter(group =>
      group.members?.some(
        member => member.userId === getCurrentUserId() && member.role === GroupRole.OWNER
      )
    )
  })

  const joinedGroups = computed(() => {
    return groups.value.filter(group =>
      group.members?.some(member => member.userId === getCurrentUserId())
    )
  })

  // 清除错误
  const clearError = () => {
    error.value = null
  }

  // 获取群组列表
  const fetchGroups = async () => {
    try {
      isLoading.value = true
      error.value = null

      const response = await api.getGroups()

      if (response.success && response.data) {
        groups.value = response.data
        return true
      } else {
        error.value = response.error || '获取群组列表失败'
        return false
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '获取群组列表失败'
      return false
    } finally {
      isLoading.value = false
    }
  }

  // 获取群组详细信息
  const fetchGroupDetails = async (groupId: number) => {
    try {
      const response = await api.getGroup(groupId)

      if (response.success && response.data) {
        // 更新本地群组信息
        const index = groups.value.findIndex(g => g.id === groupId)
        if (index > -1) {
          groups.value[index] = response.data
        } else {
          groups.value.push(response.data)
        }

        return response.data
      } else {
        error.value = response.error || '获取群组信息失败'
        return null
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '获取群组信息失败'
      return null
    }
  }

  // 创建群组
  const createGroup = async (data: { name: string; description?: string; avatar?: string }) => {
    try {
      isLoading.value = true
      error.value = null

      const response = await api.createGroup(data)

      if (response.success && response.data) {
        // 获取完整的群组信息（包含成员）
        const fullGroup = await fetchGroupDetails(response.data.id)
        if (fullGroup) {
          groups.value.unshift(fullGroup)
        }
        return response.data
      } else {
        error.value = response.error || '创建群组失败'
        return null
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '创建群组失败'
      return null
    } finally {
      isLoading.value = false
    }
  }

  // 加入群组
  const joinGroup = async (groupId: number) => {
    try {
      isLoading.value = true
      error.value = null

      const response = await api.joinGroup(groupId)

      if (response.success) {
        // 刷新群组信息
        await fetchGroupDetails(groupId)
        return true
      } else {
        error.value = response.error || '加入群组失败'
        return false
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '加入群组失败'
      return false
    } finally {
      isLoading.value = false
    }
  }

  // 退出群组
  const leaveGroup = async (groupId: number) => {
    try {
      isLoading.value = true
      error.value = null

      const response = await api.leaveGroup(groupId)

      if (response.success) {
        // 从本地列表中移除
        groups.value = groups.value.filter(g => g.id !== groupId)

        // 如果是当前群组，清除当前群组
        if (currentGroup.value?.id === groupId) {
          currentGroup.value = null
        }

        return true
      } else {
        error.value = response.error || '退出群组失败'
        return false
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '退出群组失败'
      return false
    } finally {
      isLoading.value = false
    }
  }

  // 邀请用户加入群组
  const inviteToGroup = async (groupId: number, userIds: number[]) => {
    try {
      const response = await api.inviteToGroup(groupId, userIds)

      if (response.success) {
        // 刷新群组信息
        await fetchGroupDetails(groupId)
        return response.data
      } else {
        error.value = response.error || '邀请失败'
        return null
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '邀请失败'
      return null
    }
  }

  // 移除群组成员
  const removeGroupMember = async (groupId: number, userId: number) => {
    try {
      const response = await api.removeGroupMember(groupId, userId)

      if (response.success) {
        // 刷新群组信息
        await fetchGroupDetails(groupId)
        return true
      } else {
        error.value = response.error || '移除成员失败'
        return false
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '移除成员失败'
      return false
    }
  }

  // 设置当前群组
  const setCurrentGroup = (group: Group | null) => {
    currentGroup.value = group
  }

  // 根据ID查找群组
  const findGroupById = (groupId: number): Group | undefined => {
    return groups.value.find(group => group.id === groupId)
  }

  // 检查用户是否为群组成员
  const isGroupMember = (groupId: number, userId?: number): boolean => {
    const group = findGroupById(groupId)
    const targetUserId = userId || getCurrentUserId()

    return !!group?.members?.some(member => member.userId === targetUserId)
  }

  // 获取用户在群组中的角色
  const getUserRoleInGroup = (groupId: number, userId?: number): GroupRole | null => {
    const group = findGroupById(groupId)
    const targetUserId = userId || getCurrentUserId()

    const member = group?.members?.find(member => member.userId === targetUserId)
    return member?.role || null
  }

  // 检查用户是否为群主
  const isGroupOwner = (groupId: number, userId?: number): boolean => {
    return getUserRoleInGroup(groupId, userId) === GroupRole.OWNER
  }

  // 检查用户是否为管理员或群主
  const isGroupAdmin = (groupId: number, userId?: number): boolean => {
    const role = getUserRoleInGroup(groupId, userId)
    return role === GroupRole.OWNER || role === GroupRole.ADMIN
  }

  // 搜索群组
  const searchGroups = (query: string): Group[] => {
    if (!query.trim()) {
      return groups.value
    }

    const lowerQuery = query.toLowerCase()
    return groups.value.filter(
      group =>
        group.name.toLowerCase().includes(lowerQuery) ||
        (group.description && group.description.toLowerCase().includes(lowerQuery))
    )
  }

  // 获取当前用户ID
  const getCurrentUserId = (): number => {
    const authStore = useAuthStore()
    return authStore.user?.id || 0
  }

  // 更新群组信息
  const updateGroup = (updatedGroup: Group) => {
    const index = groups.value.findIndex(group => group.id === updatedGroup.id)
    if (index !== -1) {
      groups.value[index] = updatedGroup
    }

    // 如果是当前群组，也更新当前群组
    if (currentGroup.value?.id === updatedGroup.id) {
      currentGroup.value = updatedGroup
    }
  }

  // 初始化群组数据
  const initGroups = async () => {
    await fetchGroups()
  }

  return {
    // 状态
    groups: readonly(groups),
    currentGroup: readonly(currentGroup),
    isLoading: readonly(isLoading),
    error: readonly(error),

    // 计算属性
    ownedGroups,
    joinedGroups,

    // 方法
    clearError,
    fetchGroups,
    fetchGroupDetails,
    createGroup,
    joinGroup,
    leaveGroup,
    inviteToGroup,
    removeGroupMember,
    setCurrentGroup,
    findGroupById,
    isGroupMember,
    getUserRoleInGroup,
    isGroupOwner,
    isGroupAdmin,
    updateGroup,
    searchGroups,
    initGroups,
  }
})
