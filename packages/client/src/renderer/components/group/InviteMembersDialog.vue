<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50"
    @click="$emit('close')"
  >
    <Card class="w-full max-w-md p-6" @click.stop>
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-xl font-semibold">邀请成员</h2>
        <Button variant="ghost" size="icon" @click="$emit('close')">
          <X class="h-4 w-4" />
        </Button>
      </div>

      <div class="space-y-4">
        <!-- 群组信息 -->
        <div class="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
          <div
            class="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center text-white font-semibold"
          >
            {{ group?.name.charAt(0).toUpperCase() }}
          </div>
          <div>
            <h3 class="font-medium">{{ group?.name }}</h3>
            <p class="text-sm text-gray-500">{{ memberCount }} 名成员</p>
          </div>
        </div>

        <!-- 搜索好友 -->
        <div>
          <Label>选择要邀请的好友</Label>
          <div class="relative mt-1">
            <Search
              class="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400"
            />
            <Input v-model="searchQuery" placeholder="搜索好友..." class="pl-10" />
          </div>
        </div>

        <!-- 好友列表 -->
        <div class="max-h-60 overflow-y-auto border border-gray-200 rounded-lg">
          <div v-if="availableFriends.length === 0" class="p-4 text-center text-gray-500">
            <Users class="h-8 w-8 mx-auto mb-2 text-gray-300" />
            <p class="text-sm">{{ searchQuery ? '没有找到匹配的好友' : '没有可邀请的好友' }}</p>
          </div>

          <div v-else class="space-y-1 p-2">
            <div
              v-for="friend in availableFriends"
              :key="friend.friendId"
              class="flex items-center justify-between p-2 hover:bg-gray-50 rounded"
            >
              <div class="flex items-center space-x-3">
                <div
                  class="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-semibold"
                >
                  {{ friend.friend?.nickname?.charAt(0).toUpperCase() }}
                </div>
                <div>
                  <p class="text-sm font-medium">{{ friend.friend?.nickname }}</p>
                  <p class="text-xs text-gray-500">@{{ friend.friend?.username }}</p>
                </div>
              </div>

              <input
                type="checkbox"
                :value="friend.friendId"
                v-model="selectedFriends"
                class="text-blue-600"
              />
            </div>
          </div>
        </div>

        <!-- 已选择的好友 -->
        <div v-if="selectedFriends.length > 0" class="space-y-2">
          <Label>已选择 {{ selectedFriends.length }} 位好友</Label>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="friendId in selectedFriends"
              :key="friendId"
              class="inline-flex items-center px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full"
            >
              {{ getFriendName(friendId) }}
              <button
                @click="removeFriend(friendId)"
                class="ml-1 text-blue-600 hover:text-blue-800"
              >
                <X class="h-3 w-3" />
              </button>
            </span>
          </div>
        </div>

        <!-- 错误信息 -->
        <div v-if="error" class="text-sm text-red-600 bg-red-50 p-3 rounded-md">
          {{ error }}
        </div>

        <!-- 操作按钮 -->
        <div class="flex justify-end space-x-2 pt-4">
          <Button variant="outline" @click="$emit('close')" :disabled="isLoading"> 取消 </Button>
          <Button @click="handleInvite" :disabled="selectedFriends.length === 0 || isLoading">
            {{ isLoading ? '邀请中...' : `邀请 ${selectedFriends.length} 位好友` }}
          </Button>
        </div>
      </div>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useGroupsStore } from '@/stores/groups'
import { useFriendsStore } from '@/stores/friends'
import { Group } from '@shared/types'
import Card from '@/components/ui/Card.vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import { X, Search, Users } from 'lucide-vue-next'

// Props
const props = defineProps<{
  group: Group | null
}>()

// 事件
const emit = defineEmits<{
  close: []
  invited: []
}>()

const groupsStore = useGroupsStore()
const friendsStore = useFriendsStore()

const searchQuery = ref('')
const selectedFriends = ref<number[]>([])
const isLoading = ref(false)
const error = ref<string | null>(null)

// 计算属性
const memberCount = computed(() => props.group?.members?.length || 0)

const memberIds = computed(() => {
  return new Set(props.group?.members?.map(member => member.userId) || [])
})

const availableFriends = computed(() => {
  // 过滤掉已经是群组成员的好友
  const friends = friendsStore.friends.filter(
    friendship => !memberIds.value.has(friendship.friendId)
  )

  // 根据搜索条件过滤
  if (!searchQuery.value.trim()) {
    return friends
  }

  return friendsStore
    .searchFriends(searchQuery.value)
    .filter(friendship => !memberIds.value.has(friendship.friendId))
})

// 方法
const getFriendName = (friendId: number) => {
  const friend = friendsStore.friends.find(f => f.friendId === friendId)
  return friend?.friend?.nickname || friend?.friend?.username || '未知用户'
}

const removeFriend = (friendId: number) => {
  selectedFriends.value = selectedFriends.value.filter(id => id !== friendId)
}

const handleInvite = async () => {
  if (!props.group || selectedFriends.value.length === 0) return

  try {
    isLoading.value = true
    error.value = null

    const result = await groupsStore.inviteToGroup(props.group.id, selectedFriends.value)

    if (result) {
      emit('invited')
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '邀请失败'
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  // 确保好友列表已加载
  if (friendsStore.friends.length === 0) {
    friendsStore.fetchFriends()
  }
})
</script>
