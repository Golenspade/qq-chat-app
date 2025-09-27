<template>
  <div class="h-screen flex bg-gray-100">
    <!-- 侧边栏 -->
    <div class="w-80 bg-white border-r border-gray-200 flex flex-col">
      <!-- 用户信息 -->
      <div class="p-4 border-b border-gray-200">
        <div class="flex items-center space-x-3">
          <div
            class="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white font-semibold"
          >
            {{ authStore.user?.nickname?.charAt(0).toUpperCase() }}
          </div>
          <div class="flex-1">
            <h3 class="font-semibold text-gray-900">{{ authStore.user?.nickname }}</h3>
            <p class="text-sm text-gray-500">@{{ authStore.user?.username }}</p>
          </div>
          <Button variant="ghost" size="icon" @click="handleLogout">
            <LogOut class="h-4 w-4" />
          </Button>
        </div>
      </div>

      <!-- 标签页切换 -->
      <div class="border-b border-gray-200">
        <div class="flex">
          <button
            :class="[
              'flex-1 py-3 px-4 text-sm font-medium border-b-2 transition-colors',
              activeTab === 'friends'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700',
            ]"
            @click="activeTab = 'friends'"
          >
            好友
          </button>
          <button
            :class="[
              'flex-1 py-3 px-4 text-sm font-medium border-b-2 transition-colors',
              activeTab === 'groups'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700',
            ]"
            @click="activeTab = 'groups'"
          >
            群组
          </button>
        </div>
      </div>

      <!-- 内容区域 -->
      <div class="flex-1 overflow-y-auto">
        <ContactList
          v-if="activeTab === 'friends'"
          @select-friend="handleSelectFriend"
          @add-friend="showAddFriend = true"
        />

        <GroupList v-if="activeTab === 'groups'" @select-group="handleSelectGroup" />
      </div>
    </div>

    <!-- 主聊天区域 -->
    <div class="flex-1 flex flex-col">
      <ChatWindow />
    </div>

    <!-- 添加好友对话框 -->
    <AddFriend v-if="showAddFriend" @close="showAddFriend = false" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useFriendsStore } from '@/stores/friends'
import { useGroupsStore } from '@/stores/groups'
import { useMessagesStore } from '@/stores/messages'
import { useToast } from '@/composables/useToast'
import { socketService } from '@/utils/socket'
import { Friendship, Group, UserStatus } from '@shared/types'
import Button from '@/components/ui/Button.vue'
import ContactList from '@/components/contact/ContactList.vue'
import GroupList from '@/components/group/GroupList.vue'
import AddFriend from '@/components/contact/AddFriend.vue'
import ChatWindow from '@/components/chat/ChatWindow.vue'
import { LogOut } from 'lucide-vue-next'

const router = useRouter()
const authStore = useAuthStore()
const friendsStore = useFriendsStore()
const groupsStore = useGroupsStore()
const messagesStore = useMessagesStore()
const { error: showError, messageError } = useToast()

const activeTab = ref<'friends' | 'groups'>('friends')
const showAddFriend = ref(false)

const handleLogout = async () => {
  await authStore.logout()
  router.push('/login')
}

const handleSelectFriend = async (friendship: Friendship) => {
  // 设置当前聊天会话
  const sessionId = `user_${friendship.friendId}`
  await messagesStore.setCurrentSession(sessionId)
}

const handleSelectGroup = async (group: Group) => {
  // 设置当前群聊会话
  const sessionId = `group_${group.id}`
  await messagesStore.setCurrentSession(sessionId)
}

onMounted(async () => {
  // 确保用户已登录
  if (!authStore.isAuthenticated) {
    router.push('/login')
    return
  }

  try {
    // 连接Socket.IO
    const token = localStorage.getItem('auth_token')
    if (token) {
      await socketService.connect(token)

      // 设置Socket.IO事件监听
      setupSocketListeners()
    }

    // 初始化数据
    await Promise.all([
      friendsStore.initFriends(),
      groupsStore.initGroups(),
      messagesStore.initMessages(),
    ])

    console.log('Chat page loaded for user:', authStore.user?.username)
  } catch (error) {
    console.error('初始化聊天失败:', error)
    showError('初始化聊天失败，请刷新页面重试', '连接错误')
  }
})

onUnmounted(() => {
  // 断开Socket.IO连接
  socketService.disconnect()

  // 离开当前会话
  messagesStore.leaveCurrentSession()
})

// 设置Socket.IO事件监听
const setupSocketListeners = () => {
  // 接收消息
  socketService.on('message:receive', message => {
    messagesStore.addMessageToSession(message)
  })

  // 消息发送成功
  socketService.on('message:sent', message => {
    messagesStore.addMessageToSession(message)
  })

  // 消息发送失败
  socketService.on('message:error', error => {
    console.error('消息发送失败:', error)
    messageError(error.message || '消息发送失败，请检查网络连接', () => {
      // 重试逻辑可以在这里实现
      console.log('用户点击重试')
    })
  })

  // 正在输入状态
  socketService.on('message:typing:start', data => {
    const sessionId = data.groupId ? `group_${data.groupId}` : `user_${data.fromUserId}`
    messagesStore.addTypingUser(sessionId, data.fromUserId!)
  })

  socketService.on('message:typing:stop', data => {
    const sessionId = data.groupId ? `group_${data.groupId}` : `user_${data.fromUserId}`
    messagesStore.removeTypingUser(sessionId, data.fromUserId!)
  })

  // 用户状态变化
  socketService.on('user:online', data => {
    console.log('用户上线:', data.userId)
    friendsStore.updateFriendStatus(data.userId, UserStatus.ONLINE, data.lastOnlineAt)
  })

  socketService.on('user:offline', data => {
    console.log('用户离线:', data.userId)
    friendsStore.updateFriendStatus(data.userId, UserStatus.OFFLINE, data.lastOnlineAt)
  })

  socketService.on('user:statusChanged', data => {
    console.log('用户状态变化:', data.userId, data.status)
    friendsStore.updateFriendStatus(data.userId, data.status, data.lastOnlineAt)
  })
}
</script>
