<template>
  <div class="flex flex-col h-full">
    <!-- 聊天头部 -->
    <div class="h-16 bg-white border-b border-gray-200 flex items-center px-6">
      <div v-if="messagesStore.currentSession" class="flex items-center space-x-3">
        <!-- 头像 -->
        <div
          class="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white font-semibold"
        >
          {{ getTargetName()?.charAt(0).toUpperCase() }}
        </div>

        <!-- 用户信息 -->
        <div>
          <h2 class="text-lg font-semibold text-gray-900">
            {{ getTargetName() }}
          </h2>
          <div class="flex items-center space-x-2">
            <div
              v-if="getTargetUser()"
              :class="['w-2 h-2 rounded-full', getStatusColor(getTargetUser()!.status)]"
            />
            <span class="text-sm text-gray-500">{{ getStatusText() }}</span>
          </div>
        </div>
      </div>

      <div v-else class="flex items-center">
        <MessageCircle class="h-6 w-6 text-gray-400 mr-3" />
        <h2 class="text-lg font-semibold text-gray-900">选择一个聊天</h2>
      </div>
    </div>

    <!-- 聊天内容区域 -->
    <div class="flex-1 min-h-0 overflow-hidden">
      <div
        v-if="!messagesStore.currentSession"
        class="h-full flex items-center justify-center text-gray-500"
      >
        <div class="text-center">
          <MessageCircle class="h-16 w-16 mx-auto mb-4 text-gray-300" />
          <h3 class="text-lg font-semibold mb-2">开始聊天</h3>
          <p>选择一个联系人开始对话</p>
        </div>
      </div>

      <div v-else class="h-full min-h-0 flex flex-col">
        <!-- 消息列表 -->
        <MessageList
          :messages="messagesStore.currentMessages"
          :loading="messagesStore.isLoading"
          @load-more="handleLoadMore"
          @reply-message="handleReplyFromList"
          @forward-message="handleForwardFromList"
          @recall-message="handleRecallFromList"
        />

        <!-- 回复预览条 -->
        <div
          v-if="replyToMessage"
          class="px-4 py-2 bg-yellow-50 border-t border-b border-yellow-200 text-sm flex items-center justify-between"
        >
          <div class="truncate mr-2">
            回复：<span class="font-medium">{{
              replyToMessage.fromUser?.nickname || replyToMessage.fromUserId
            }}</span>
            <span class="opacity-70 ml-2 truncate">{{ replyToMessage.content }}</span>
          </div>
          <button class="text-yellow-700 hover:text-yellow-900" @click="cancelReply">取消</button>
        </div>

        <!-- 正在输入提示 -->
        <div
          v-if="messagesStore.currentTypingUsers.length > 0"
          class="px-4 py-2 text-sm text-gray-500"
        >
          <div class="flex items-center space-x-2">
            <div class="flex space-x-1">
              <div
                class="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                style="animation-delay: 0ms"
              ></div>
              <div
                class="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                style="animation-delay: 150ms"
              ></div>
              <div
                class="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                style="animation-delay: 300ms"
              ></div>
            </div>
            <span>{{ getTypingText() }}</span>
          </div>
        </div>

        <!-- 消息输入框 -->
        <MessageInput @send="handleSendMessage" @typing="handleTyping" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useMessagesStore } from '@/stores/messages'
import { useFriendsStore } from '@/stores/friends'
import { useAuthStore } from '@/stores/auth'
import { UserStatus, MessageType } from '@shared/types'
import MessageList from './MessageList.vue'
import MessageInput from './MessageInput.vue'
import { MessageCircle } from 'lucide-vue-next'
import { api } from '@/utils/api'
import { Message } from '@shared/types'
import { useToast } from '@/composables/useToast'

const { error: showError, success: showSuccess } = useToast()

// 回复状态
const replyToMessage = ref<Message | null>(null)
const handleReplyFromList = (message: Message) => {
  replyToMessage.value = message
}
const cancelReply = () => {
  replyToMessage.value = null
}

// 转发（简单占位实现：直接转发到当前会话目标）
const handleForwardFromList = async (message: Message) => {
  try {
    const session = messagesStore.currentSession
    if (!session) return

    if (session.type === 'private') {
      const res = await api.forwardMessage(message.id, { toUserIds: [session.targetId] })
      if (res.success) showSuccess('已转发')
      else showError(res.error || '转发失败')
    } else {
      const res = await api.forwardMessage(message.id, { groupIds: [session.targetId] })
      if (res.success) showSuccess('已转发')
      else showError(res.error || '转发失败')
    }
  } catch (e) {
    showError(e instanceof Error ? e.message : '转发失败')
  }
}

// 撤回
const handleRecallFromList = async (messageId: number) => {
  try {
    const res = await api.recallMessage(messageId)
    if (res.success) {
      // 本地更新：将该消息标记为已撤回
      const list = messagesStore.currentMessages
      const msg = list.find(m => m.id === messageId)
      if (msg) {
        msg.isRecalled = true
        msg.content = '[已撤回]'
      }
      showSuccess('已撤回')
    } else {
      showError(res.error || '撤回失败')
    }
  } catch (e) {
    showError(e instanceof Error ? e.message : '撤回失败')
  }
}

const messagesStore = useMessagesStore()
const friendsStore = useFriendsStore()
const authStore = useAuthStore()

// 计算属性
const getTargetUser = () => {
  const session = messagesStore.currentSession
  if (!session || session.type !== 'private') return null
  return session.target
}

const getTargetName = () => {
  const session = messagesStore.currentSession
  if (!session) return ''

  if (session.type === 'private') {
    return session.target?.nickname || session.target?.username || '未知用户'
  } else {
    return session.target?.name || '群聊'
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

const getStatusText = () => {
  const user = getTargetUser()
  if (!user) return ''

  switch (user.status) {
    case UserStatus.ONLINE:
      return '在线'
    case UserStatus.AWAY:
      return '离开'
    case UserStatus.BUSY:
      return '忙碌'
    default:
      if (user.lastOnlineAt) {
        return formatLastOnline(user.lastOnlineAt)
      }
      return '离线'
  }
}

const getTypingText = () => {
  const typingUsers = messagesStore.currentTypingUsers
  if (typingUsers.length === 0) return ''

  if (typingUsers.length === 1) {
    const user = getTargetUser()
    return `${user?.nickname || '对方'} 正在输入...`
  } else {
    return `${typingUsers.length} 人正在输入...`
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

// 事件处理
const handleSendMessage = async (content: string, file?: File) => {
  const session = messagesStore.currentSession
  if (!session || (!content.trim() && !file)) return

  let fileUrl: string | undefined
  let fileName: string | undefined
  let fileSize: number | undefined
  let messageType = MessageType.TEXT

  // 如有文件，先上传到后端，获取真实URL
  if (file) {
    try {
      const uploadRes = await api.uploadFile(file)
      if (!uploadRes.success || !uploadRes.data) {
        showError(uploadRes.error || '文件上传失败')
        return
      }
      // 后端返回 { fileUrl, originalName, size }
      // @ts-ignore
      fileUrl = uploadRes.data.fileUrl
      fileName = file.name
      fileSize = file.size
      messageType = file.type.startsWith('image/') ? MessageType.IMAGE : MessageType.FILE
    } catch (error) {
      showError(error instanceof Error ? error.message : '文件上传失败')
      return
    }
  }

  const toUserId = session.type === 'private' ? session.targetId : undefined
  const groupId = session.type === 'group' ? session.targetId : undefined

  // 规范化文本内容：若仅文件无文本，填充占位（满足后端非空校验）
  const baseText = content.trim()
  const textContent = baseText || (file ? (messageType === MessageType.IMAGE ? '[图片]' : (fileName || '[文件]')) : '')

  // 若包含文件或处于回复态，走HTTP通道（支持扩展字段）
  if (file || replyToMessage.value) {
    await messagesStore.sendMessageHttp({
      toUserId,
      groupId,
      content: textContent,
      messageType,
      fileUrl,
      fileName,
      fileSize,
      replyToId: replyToMessage.value?.id,
    })
  } else {
    // 纯文本直走Socket通道
    await messagesStore.sendMessage({
      toUserId,
      groupId,
      content: textContent,
      messageType,
    })
  }

  // 发送完成后清理回复态
  replyToMessage.value = null
}

const handleTyping = (isTyping: boolean) => {
  const session = messagesStore.currentSession
  if (!session) return

  if (session.type === 'private') {
    messagesStore.sendTyping({
      toUserId: session.targetId,
      isTyping,
    })
  } else {
    messagesStore.sendTyping({
      groupId: session.targetId,
      isTyping,
    })
  }
}

const handleLoadMore = async () => {
  const session = messagesStore.currentSession
  if (!session || session.type !== 'private') return

  const messages = messagesStore.currentMessages
  if (messages.length === 0) return

  const oldestMessage = messages[0]
  await messagesStore.fetchPrivateMessages(session.targetId, {
    before: oldestMessage.id.toString(),
    limit: 20,
  })
}

onMounted(() => {
  // 组件挂载时的初始化逻辑
})

onUnmounted(() => {
  // 离开当前会话
  messagesStore.leaveCurrentSession()
})
</script>
