<template>
  <div
    class="flex items-center p-3 hover:bg-gray-50 cursor-pointer group"
    @click="$emit('click')"
    @contextmenu.prevent="showContextMenu = true"
  >
    <!-- 头像 -->
    <div class="relative">
      <div
        class="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white font-semibold"
      >
        {{ friendship.friend?.nickname?.charAt(0).toUpperCase() }}
      </div>
      <!-- 在线状态指示器 -->
      <div
        v-if="friendship.friend"
        :class="[
          'absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white',
          getStatusColor(friendship.friend.status),
        ]"
      />
    </div>

    <!-- 用户信息 -->
    <div class="flex-1 ml-3 min-w-0">
      <div class="flex items-center justify-between">
        <h4 class="text-sm font-medium text-gray-900 truncate">
          {{ friendship.friend?.nickname }}
        </h4>
        <span v-if="friendship.friend" class="text-xs text-gray-500">
          {{ getStatusText(friendship.friend.status) }}
        </span>
      </div>
      <p class="text-xs text-gray-500 truncate">@{{ friendship.friend?.username }}</p>
      <p
        v-if="friendship.friend?.lastOnlineAt && friendship.friend.status === 0"
        class="text-xs text-gray-400"
      >
        {{ formatLastOnline(friendship.friend.lastOnlineAt) }}
      </p>
    </div>

    <!-- 操作按钮 -->
    <div class="opacity-0 group-hover:opacity-100 transition-opacity">
      <Button variant="ghost" size="icon" @click.stop="showContextMenu = true">
        <MoreVertical class="h-4 w-4" />
      </Button>
    </div>

    <!-- 右键菜单 -->
    <div v-if="showContextMenu" class="fixed inset-0 z-50" @click="showContextMenu = false">
      <div
        class="absolute bg-white rounded-lg shadow-lg border border-gray-200 py-2 min-w-[150px]"
        :style="{ top: menuPosition.y + 'px', left: menuPosition.x + 'px' }"
        @click.stop
      >
        <button
          class="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center space-x-2"
          @click="startChat"
        >
          <MessageCircle class="h-4 w-4" />
          <span>发送消息</span>
        </button>

        <button
          class="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center space-x-2"
          @click="showGroupDialog = true"
        >
          <Folder class="h-4 w-4" />
          <span>移动到分组</span>
        </button>

        <hr class="my-1" />

        <button
          class="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 text-red-600 flex items-center space-x-2"
          @click="removeFriend"
        >
          <UserMinus class="h-4 w-4" />
          <span>删除好友</span>
        </button>
      </div>
    </div>

    <!-- 分组选择对话框 -->
    <div
      v-if="showGroupDialog"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50"
      @click="showGroupDialog = false"
    >
      <div class="bg-white rounded-lg p-6 w-80" @click.stop>
        <h3 class="text-lg font-semibold mb-4">选择分组</h3>

        <div class="space-y-2 mb-4">
          <div v-for="group in friendGroups" :key="group" class="flex items-center space-x-2">
            <input
              :id="group"
              v-model="selectedGroup"
              type="radio"
              :value="group"
              class="text-blue-600"
            />
            <label :for="group" class="text-sm">{{ group }}</label>
          </div>
        </div>

        <div class="mb-4">
          <Label for="newGroup">或创建新分组</Label>
          <Input id="newGroup" v-model="newGroupName" placeholder="输入新分组名称" class="mt-1" />
        </div>

        <div class="flex justify-end space-x-2">
          <Button variant="outline" @click="showGroupDialog = false"> 取消 </Button>
          <Button @click="updateGroup"> 确定 </Button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useFriendsStore } from '@/stores/friends'
import { Friendship, UserStatus } from '@shared/types'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import { MoreVertical, MessageCircle, Folder, UserMinus } from 'lucide-vue-next'

// Props
const props = defineProps<{
  friendship: Friendship
}>()

// 事件
const emit = defineEmits<{
  click: []
  remove: [friendId: number]
  'update-group': [friendId: number, groupName: string]
}>()

const friendsStore = useFriendsStore()

const showContextMenu = ref(false)
const showGroupDialog = ref(false)
const menuPosition = ref({ x: 0, y: 0 })
const selectedGroup = ref('')
const newGroupName = ref('')

// 计算属性
const friendGroups = computed(() => friendsStore.friendGroups)

// 方法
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

const formatLastOnline = (lastOnlineAt: string) => {
  const date = new Date(lastOnlineAt)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / (1000 * 60))
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

  if (diffMins < 60) {
    return `${diffMins}分钟前在线`
  } else if (diffHours < 24) {
    return `${diffHours}小时前在线`
  } else if (diffDays < 7) {
    return `${diffDays}天前在线`
  } else {
    return date.toLocaleDateString()
  }
}

const startChat = () => {
  showContextMenu.value = false
  // TODO: 实现开始聊天功能
  console.log('开始与', props.friendship.friend?.nickname, '聊天')
}

const removeFriend = () => {
  showContextMenu.value = false
  if (props.friendship.friend) {
    emit('remove', props.friendship.friendId)
  }
}

const updateGroup = () => {
  const groupName = newGroupName.value.trim() || selectedGroup.value
  if (groupName && props.friendship.friend) {
    emit('update-group', props.friendship.friendId, groupName)
  }
  showGroupDialog.value = false
  newGroupName.value = ''
  selectedGroup.value = ''
}

// 处理右键菜单位置
const handleContextMenu = (event: MouseEvent) => {
  menuPosition.value = {
    x: event.clientX,
    y: event.clientY,
  }
}

onMounted(() => {
  selectedGroup.value = props.friendship.groupName || '我的好友'
  document.addEventListener('contextmenu', handleContextMenu)
})

onUnmounted(() => {
  document.removeEventListener('contextmenu', handleContextMenu)
})
</script>
