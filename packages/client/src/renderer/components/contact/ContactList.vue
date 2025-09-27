<template>
  <div class="h-full flex flex-col">
    <!-- 搜索框 -->
    <div class="p-4 border-b border-gray-200">
      <div class="relative">
        <Search class="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input v-model="searchQuery" placeholder="搜索好友..." class="pl-10" />
      </div>
    </div>

    <!-- 好友请求提示 -->
    <div
      v-if="friendsStore.pendingRequestsCount > 0"
      class="p-3 bg-blue-50 border-b border-gray-200"
    >
      <div class="flex items-center justify-between">
        <div class="flex items-center space-x-2">
          <UserPlus class="h-4 w-4 text-blue-600" />
          <span class="text-sm text-blue-800">
            {{ friendsStore.pendingRequestsCount }} 个好友请求
          </span>
        </div>
        <Button variant="ghost" size="sm" @click="showRequests = !showRequests">
          {{ showRequests ? '隐藏' : '查看' }}
        </Button>
      </div>
    </div>

    <!-- 好友请求列表 -->
    <div
      v-if="showRequests && friendsStore.friendRequests.length > 0"
      class="border-b border-gray-200"
    >
      <div class="p-3">
        <h4 class="text-sm font-semibold text-gray-700 mb-2">好友请求</h4>
        <div class="space-y-2">
          <div
            v-for="request in friendsStore.friendRequests"
            :key="request.id"
            class="flex items-center justify-between p-2 bg-gray-50 rounded-lg"
          >
            <div class="flex items-center space-x-3">
              <div
                class="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-semibold"
              >
                {{ request.friend?.nickname?.charAt(0).toUpperCase() }}
              </div>
              <div>
                <p class="text-sm font-medium">{{ request.friend?.nickname }}</p>
                <p class="text-xs text-gray-500">@{{ request.friend?.username }}</p>
                <p v-if="request.message" class="text-xs text-gray-600 mt-1">
                  {{ request.message }}
                </p>
              </div>
            </div>
            <div class="flex space-x-1">
              <Button size="sm" @click="handleRequest(request.id, true)"> 接受 </Button>
              <Button variant="outline" size="sm" @click="handleRequest(request.id, false)">
                拒绝
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 好友列表 -->
    <div class="flex-1 overflow-y-auto">
      <div v-if="filteredFriends.length === 0" class="p-6 text-center text-gray-500">
        <Users class="h-12 w-12 mx-auto mb-3 text-gray-300" />
        <p>{{ searchQuery ? '没有找到匹配的好友' : '暂无好友' }}</p>
        <Button
          v-if="!searchQuery"
          variant="outline"
          size="sm"
          class="mt-3"
          @click="$emit('add-friend')"
        >
          添加好友
        </Button>
      </div>

      <div v-else>
        <div v-for="(groupFriends, groupName) in groupedFriends" :key="groupName" class="mb-4">
          <div class="px-4 py-2 bg-gray-50 border-b border-gray-100">
            <h4 class="text-sm font-semibold text-gray-700">
              {{ groupName }} ({{ groupFriends.length }})
            </h4>
          </div>
          <div class="space-y-1">
            <ContactItem
              v-for="friendship in groupFriends"
              :key="friendship.id"
              :friendship="friendship"
              @click="$emit('select-friend', friendship)"
              @remove="handleRemoveFriend"
              @update-group="handleUpdateGroup"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useFriendsStore } from '@/stores/friends'
import { Friendship } from '@shared/types'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import ContactItem from './ContactItem.vue'
import { Search, UserPlus, Users } from 'lucide-vue-next'

// 事件定义
defineEmits<{
  'select-friend': [friendship: Friendship]
  'add-friend': []
}>()

const friendsStore = useFriendsStore()

const searchQuery = ref('')
const showRequests = ref(false)

// 计算属性
const filteredFriends = computed(() => {
  if (!searchQuery.value.trim()) {
    return friendsStore.friends
  }
  return friendsStore.searchFriends(searchQuery.value)
})

const groupedFriends = computed(() => {
  const grouped: Record<string, Friendship[]> = {}

  filteredFriends.value.forEach(friendship => {
    const groupName = friendship.groupName || '我的好友'
    if (!grouped[groupName]) {
      grouped[groupName] = []
    }
    grouped[groupName].push(friendship)
  })

  return grouped
})

// 方法
const handleRequest = async (requestId: number, accept: boolean) => {
  const success = await friendsStore.handleFriendRequest(requestId, accept)
  if (success && accept) {
    // 接受请求后可能需要刷新界面
  }
}

const handleRemoveFriend = async (friendId: number) => {
  if (confirm('确定要删除这个好友吗？')) {
    await friendsStore.removeFriend(friendId)
  }
}

const handleUpdateGroup = async (friendId: number, groupName: string) => {
  await friendsStore.updateFriendGroup(friendId, groupName)
}

onMounted(() => {
  friendsStore.initFriends()
})
</script>
