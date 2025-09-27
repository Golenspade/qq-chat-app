<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50"
    @click="$emit('close')"
  >
    <Card class="w-full max-w-md p-6" @click.stop>
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-xl font-semibold">添加好友</h2>
        <Button variant="ghost" size="icon" @click="$emit('close')">
          <X class="h-4 w-4" />
        </Button>
      </div>

      <!-- 搜索用户 -->
      <div class="space-y-4">
        <div>
          <Label for="search">搜索用户</Label>
          <div class="flex space-x-2 mt-1">
            <Input
              id="search"
              v-model="searchQuery"
              placeholder="输入用户名或昵称"
              @keyup.enter="searchUsers"
            />
            <Button @click="searchUsers" :disabled="!searchQuery.trim() || isSearching">
              <Search class="h-4 w-4" />
            </Button>
          </div>
        </div>

        <!-- 搜索结果 -->
        <div v-if="searchResults.length > 0" class="space-y-2">
          <h3 class="text-sm font-semibold text-gray-700">搜索结果</h3>
          <div class="max-h-60 overflow-y-auto space-y-2">
            <div
              v-for="user in searchResults"
              :key="user.id"
              class="flex items-center justify-between p-3 border border-gray-200 rounded-lg"
            >
              <div class="flex items-center space-x-3">
                <div
                  class="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white font-semibold"
                >
                  {{ user.nickname.charAt(0).toUpperCase() }}
                </div>
                <div>
                  <p class="font-medium">{{ user.nickname }}</p>
                  <p class="text-sm text-gray-500">@{{ user.username }}</p>
                  <div class="flex items-center space-x-1 mt-1">
                    <div :class="['w-2 h-2 rounded-full', getStatusColor(user.status)]" />
                    <span class="text-xs text-gray-500">{{ getStatusText(user.status) }}</span>
                  </div>
                </div>
              </div>

              <div>
                <Button
                  v-if="!friendsStore.isFriend(user.id)"
                  size="sm"
                  @click="selectUser(user)"
                  :disabled="selectedUser?.id === user.id"
                >
                  {{ selectedUser?.id === user.id ? '已选择' : '添加' }}
                </Button>
                <span v-else class="text-sm text-gray-500">已是好友</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 没有搜索结果 -->
        <div v-else-if="hasSearched && !isSearching" class="text-center py-8 text-gray-500">
          <Users class="h-12 w-12 mx-auto mb-3 text-gray-300" />
          <p>没有找到匹配的用户</p>
        </div>

        <!-- 发送好友请求表单 -->
        <div v-if="selectedUser" class="border-t pt-4">
          <h3 class="text-sm font-semibold text-gray-700 mb-3">发送好友请求</h3>

          <div class="space-y-3">
            <div>
              <Label for="message">验证消息（可选）</Label>
              <Input id="message" v-model="requestMessage" placeholder="我是..." class="mt-1" />
            </div>

            <div>
              <Label for="group">添加到分组</Label>
              <select
                id="group"
                v-model="selectedGroup"
                class="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option v-for="group in friendGroups" :key="group" :value="group">
                  {{ group }}
                </option>
              </select>
            </div>

            <div>
              <Label for="newGroup">或创建新分组</Label>
              <Input
                id="newGroup"
                v-model="newGroupName"
                placeholder="输入新分组名称"
                class="mt-1"
              />
            </div>
          </div>

          <div class="flex justify-end space-x-2 mt-4">
            <Button variant="outline" @click="clearSelection"> 取消 </Button>
            <Button @click="sendRequest" :disabled="isSending">
              {{ isSending ? '发送中...' : '发送请求' }}
            </Button>
          </div>
        </div>

        <!-- 错误信息 -->
        <div v-if="error" class="text-sm text-red-600 bg-red-50 p-3 rounded-md">
          {{ error }}
        </div>
      </div>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { useFriendsStore } from '@/stores/friends'
import { api } from '@/utils/api'
import { User, UserStatus } from '@shared/types'
import Card from '@/components/ui/Card.vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import { X, Search, Users } from 'lucide-vue-next'

// 事件
defineEmits<{
  close: []
}>()

const authStore = useAuthStore()
const friendsStore = useFriendsStore()

const searchQuery = ref('')
const searchResults = ref<User[]>([])
const selectedUser = ref<User | null>(null)
const requestMessage = ref('')
const selectedGroup = ref('我的好友')
const newGroupName = ref('')
const isSearching = ref(false)
const isSending = ref(false)
const hasSearched = ref(false)
const error = ref<string | null>(null)

// 计算属性
const friendGroups = computed(() => {
  const groups = ['我的好友', ...friendsStore.friendGroups]
  return [...new Set(groups)] // 去重
})

// 方法
const searchUsers = async () => {
  if (!searchQuery.value.trim()) return

  try {
    isSearching.value = true
    error.value = null
    hasSearched.value = true

    const response = await api.searchUsers(searchQuery.value.trim())

    if (response.success && response.data) {
      searchResults.value = response.data
    } else {
      error.value = response.error || '搜索失败'
      searchResults.value = []
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '搜索失败'
    searchResults.value = []
  } finally {
    isSearching.value = false
  }
}

const selectUser = (user: User) => {
  selectedUser.value = user
  requestMessage.value = `我是 ${authStore.user?.nickname}`
}

const clearSelection = () => {
  selectedUser.value = null
  requestMessage.value = ''
  newGroupName.value = ''
  selectedGroup.value = '我的好友'
}

const sendRequest = async () => {
  if (!selectedUser.value) return

  try {
    isSending.value = true
    error.value = null

    const groupName = newGroupName.value.trim() || selectedGroup.value

    const success = await friendsStore.sendFriendRequest({
      friendId: selectedUser.value.id,
      message: requestMessage.value.trim() || undefined,
      groupName,
    })

    if (success) {
      // 清除选择并关闭对话框
      clearSelection()
      // 可以显示成功消息或直接关闭
      // $emit('close')
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '发送请求失败'
  } finally {
    isSending.value = false
  }
}

const getStatusColor = (status: UserStatus) => {
  switch (status) {
    case UserStatus.ONLINE:
      return 'bg-green-500'
    case UserStatus.AWAY:
      return 'bg-yellow-500'
    case UserStatus.BUSY:
      return 'bg-red-500'
    default:
      return 'bg-gray-400'
  }
}

const getStatusText = (status: UserStatus) => {
  switch (status) {
    case UserStatus.ONLINE:
      return '在线'
    case UserStatus.AWAY:
      return '离开'
    case UserStatus.BUSY:
      return '忙碌'
    default:
      return '离线'
  }
}

onMounted(() => {
  // 初始化好友分组数据
  friendsStore.fetchFriendGroups()
})
</script>
