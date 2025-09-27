<template>
  <div class="flex-1 overflow-y-auto p-4 space-y-3 sm:space-y-4" ref="scrollContainer" @scroll="handleScroll">
    <!-- 加载更多按钮 -->
    <div v-if="canLoadMore" class="text-center">
      <Button variant="ghost" size="sm" @click="$emit('load-more')" :disabled="loading">
        {{ loading ? '加载中...' : '加载更多消息' }}
      </Button>
    </div>

    <!-- 消息列表 -->
    <div v-for="(message, index) in messages" :key="message.id" class="space-y-2">
      <!-- 时间分隔线 -->
      <div v-if="shouldShowTimeLabel(message, index)" class="text-center">
        <span class="text-[11px] text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
          {{ formatMessageTime(message.createdAt) }}
        </span>
      </div>

      <!-- 消息项 -->
      <MessageItem
        :message="message"
        :is-own="message.fromUserId === currentUserId"
        @delete="handleDeleteMessage"
        @reply="handleReplyMessage"
        @forward="handleForwardMessage"
        @recall="handleRecallMessage"
      />
    </div>

    <!-- 空状态 -->
    <div v-if="messages.length === 0 && !loading" class="text-center py-12 text-gray-500">
      <MessageCircle class="h-12 w-12 mx-auto mb-3 text-gray-300" />
      <p>还没有消息，开始聊天吧！</p>
    </div>

    <!-- 加载状态 -->
    <div v-if="loading && messages.length === 0" class="text-center py-12">
      <div class="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      <p class="mt-2 text-gray-500">加载消息中...</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, watch, onMounted } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { Message } from '@shared/types'
import Button from '@/components/ui/Button.vue'
import MessageItem from './MessageItem.vue'
import { MessageCircle } from 'lucide-vue-next'

// Props
const props = defineProps<{
  messages: Message[]
  loading?: boolean
  canLoadMore?: boolean
}>()

// 事件
const emit = defineEmits<{
  'load-more': []
  'delete-message': [messageId: number]
  'reply-message': [message: Message]
  'forward-message': [message: Message]
  'recall-message': [messageId: number]
}>()

// 透传事件到父组件（ChatWindow）
const emitReply = (message: Message) => emit('reply-message', message)
const emitForward = (message: Message) => emit('forward-message', message)
const emitRecall = (messageId: number) => emit('recall-message', messageId)

const handleReplyMessage = (message: Message) => emitReply(message)
const handleForwardMessage = (message: Message) => emitForward(message)
const handleRecallMessage = (messageId: number) => emitRecall(messageId)

const authStore = useAuthStore()
const scrollContainer = ref<HTMLElement>()

// 计算属性
const currentUserId = computed(() => authStore.user?.id || 0)

// 方法
const shouldShowTimeLabel = (message: Message, index: number): boolean => {
  if (index === 0) return true

  const prevMessage = props.messages[index - 1]
  const currentTime = new Date(message.createdAt)
  const prevTime = new Date(prevMessage.createdAt)

  // 如果时间间隔超过5分钟，显示时间标签
  const timeDiff = currentTime.getTime() - prevTime.getTime()
  return timeDiff > 5 * 60 * 1000 // 5分钟
}

const formatMessageTime = (timestamp: string): string => {
  const date = new Date(timestamp)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000)
  const messageDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())

  if (messageDate.getTime() === today.getTime()) {
    return date.toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
    })
  } else if (messageDate.getTime() === yesterday.getTime()) {
    return (
      '昨天 ' +
      date.toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    )
  } else if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } else {
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }
}

const handleDeleteMessage = (messageId: number) => {
  emit('delete-message', messageId)
}

const handleScroll = () => {
  // 滚动到顶部时触发加载更多
  if (!scrollContainer.value) return

  const { scrollTop } = scrollContainer.value
  if (scrollTop === 0 && props.canLoadMore && !props.loading) {
    emit('load-more')
  }
}

const scrollToBottom = (smooth = true) => {
  if (!scrollContainer.value) return

  nextTick(() => {
    scrollContainer.value!.scrollTo({
      top: scrollContainer.value!.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto',
    })
  })
}

const scrollToMessage = (messageId: number) => {
  const messageElement = document.querySelector(`[data-message-id="${messageId}"]`)
  if (messageElement) {
    messageElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
}

// 监听消息变化，自动滚动到底部
watch(
  () => props.messages.length,
  (newLength, oldLength) => {
    if (newLength > oldLength) {
      // 新消息时滚动到底部
      scrollToBottom()
    }
  },
  { flush: 'post' }
)

// 组件挂载时滚动到底部
onMounted(() => {
  scrollToBottom(false)
})

// 暴露方法给父组件
defineExpose({
  scrollToBottom,
  scrollToMessage,
})
</script>

<style scoped>
/* 自定义滚动条样式 */
.overflow-y-auto::-webkit-scrollbar {
  width: 6px;
}

.overflow-y-auto::-webkit-scrollbar-track {
  background: transparent;
}

.overflow-y-auto::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 3px;
}

.overflow-y-auto::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 0, 0, 0.3);
}
</style>
