<template>
  <div
    :class="[
      'flex w-full items-end gap-2 group',
      isOwn ? 'justify-end' : 'justify-start',
    ]"
    :data-message-id="message.id"
  >
    <!-- 头像 -->
    <div
      v-if="!isOwn"
      class="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-semibold flex-shrink-0"
    >
      {{ message.fromUser?.nickname?.charAt(0).toUpperCase() || 'U' }}
    </div>

    <!-- 消息内容 -->
    <div :class="['max-w-full flex flex-col', isOwn ? 'items-end' : 'items-start']">
      <!-- 发送者名称（非自己的消息） -->
      <div v-if="!isOwn && showSenderName" class="text-xs text-gray-500 mb-1 px-1">
        {{ message.fromUser?.nickname || message.fromUser?.username }}
      </div>

      <!-- 消息气泡 -->
      <!-- 引用/转发预览（如有）-->
      <div v-if="message.replyToMessage || message.forwardFromMessage" class="mb-1 text-[11px] px-2 py-1 rounded bg-black/5 dark:bg-white/10 text-gray-600 dark:text-gray-300 max-w-full break-words">
        <template v-if="message.replyToMessage">
          <span class="opacity-70 mr-1">回复</span>
          <span class="font-medium">{{ message.replyToMessage.fromUser?.nickname || message.replyToMessage.fromUserId }}</span>
          <span class="opacity-70">：{{ message.replyToMessage.content?.slice(0, 60) }}</span>
        </template>
        <template v-else>
          <span class="opacity-70 mr-1">转发</span>
          <span class="opacity-70">来自</span>
          <span class="font-medium ml-1">{{ message.forwardFromMessage?.fromUser?.nickname || message.forwardFromMessage?.fromUserId }}</span>
        </template>
      </div>

      <div
        :class="[
          'message-bubble break-words whitespace-pre-wrap',
          isOwn
            ? 'sent ml-auto bg-primary text-primary-foreground'
            : 'received mr-auto bg-muted text-muted-foreground',
        ]"
        @contextmenu.prevent="showContextMenu = true"
      >
        <!-- 文本/系统/撤回 文案 -->
        <template v-if="message.isRecalled">
          <div class="text-sm text-gray-500 italic">[已撤回]</div>
        </template>
        <div v-else-if="message.messageType === MessageType.TEXT" class="break-words break-all whitespace-pre-wrap leading-relaxed">
          {{ message.content }}
        </div>
        <div v-else-if="message.messageType === MessageType.SYSTEM" class="text-xs text-gray-500 italic">{{ message.content }}</div>

        <!-- 图片消息 -->
        <div v-else-if="message.messageType === MessageType.IMAGE" class="space-y-2">
          <template v-if="message.fileUrl">
            <img
              :src="message.fileUrl"
              :alt="message.fileName"
              class="max-w-full h-auto rounded-md cursor-pointer object-contain"
              @click="showImagePreview = true"
            />
            <div v-if="message.content" class="text-xs opacity-80 leading-relaxed">
              {{ message.content }}
            </div>
          </template>
          <template v-else>
            <div class="text-xs opacity-80 leading-relaxed">{{ message.content || '[图片]' }}</div>
          </template>
        </div>

        <!-- 文件消息 -->
        <div v-else-if="message.messageType === MessageType.FILE" class="space-y-2">
          <div class="flex items-center space-x-2 p-2 rounded-md bg-background/70 text-foreground">
            <FileText class="h-5 w-5 opacity-80" />
            <div class="flex-1 min-w-0">
              <div class="text-sm font-medium truncate">{{ message.fileName }}</div>
              <div class="text-xs opacity-70">{{ formatFileSize(message.fileSize) }}</div>
            </div>
            <button class="px-2 py-1 text-xs rounded hover:bg-black/5 dark:hover:bg-white/10" @click="downloadFile">
              <Download class="h-4 w-4" />
            </button>
          </div>
          <div v-if="message.content" class="text-xs opacity-80 leading-relaxed">
            {{ message.content }}
          </div>
        </div>

        <!-- 系统消息 -->
        <div v-else-if="message.messageType === MessageType.SYSTEM" class="text-sm italic">
          {{ message.content }}
        </div>
      </div>

      <!-- 元信息（时间/已读） -->
      <div
        :class="[
          'flex items-center gap-1 mt-1 text-[11px] leading-none text-gray-500 dark:text-gray-400',
          isOwn ? 'justify-end' : 'justify-start',
        ]"
      >
        <span>{{ formatTime(message.createdAt) }}</span>
        <div v-if="isOwn" class="flex items-center gap-1">
          <Check v-if="message.isRead" class="h-3 w-3 text-blue-500" />
          <CheckCheck v-else class="h-3 w-3 text-gray-400" />
        </div>
      </div>
    </div>

    <!-- 右键菜单 -->
    <div v-if="showContextMenu" class="fixed inset-0 z-50" @click="showContextMenu = false">
      <div
        class="absolute bg-white rounded-lg shadow-lg border border-gray-200 py-2 min-w-[120px]"
        :style="{ top: menuPosition.y + 'px', left: menuPosition.x + 'px' }"
        @click.stop
      >
        <button
          class="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center space-x-2"
          @click="copyMessage"
        >
          <Copy class="h-4 w-4" />
          <span>复制</span>
        </button>

        <button
          class="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center space-x-2"
          @click="replyMessage"
        >
          <Reply class="h-4 w-4" />
          <span>回复</span>
        </button>

        <button
          class="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center space-x-2"
          @click="forwardMessage"
        >
          <Forward class="h-4 w-4" />
          <span>转发</span>
        </button>

        <button
          v-if="isOwn && canRecall"
          class="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 text-orange-600 flex items-center space-x-2"
          @click="recallMessage"
        >
          <Undo class="h-4 w-4" />
          <span>撤回</span>
        </button>

        <button
          v-if="isOwn"
          class="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 text-red-600 flex items-center space-x-2"
          @click="deleteMessage"
        >
          <Trash2 class="h-4 w-4" />
          <span>删除</span>
        </button>
      </div>
    </div>

    <!-- 图片预览 -->
    <div
      v-if="showImagePreview"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75"
      @click="showImagePreview = false"
    >
      <img
        :src="message.fileUrl"
        :alt="message.fileName"
        class="max-w-full max-h-full object-contain"
        @click.stop
      />
      <button
        class="absolute top-4 right-4 text-white hover:text-gray-300"
        @click="showImagePreview = false"
      >
        <X class="h-8 w-8" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { Message, MessageType } from '@shared/types'
import Button from '@/components/ui/Button.vue'
import {
  FileText,
  Download,
  Check,
  CheckCheck,
  Copy,
  Trash2,
  X,
  Reply,
  Forward,
  Undo,
} from 'lucide-vue-next'

// Props
const props = defineProps<{
  message: Message
  isOwn: boolean
  showSenderName?: boolean
}>()

// 事件
const emit = defineEmits<{
  delete: [messageId: number]
  reply: [message: Message]
  forward: [message: Message]
  recall: [messageId: number]
}>()

const showContextMenu = ref(false)
const showImagePreview = ref(false)
const menuPosition = ref({ x: 0, y: 0 })

// 计算属性
const MessageType = computed(() => ({
  TEXT: 1,
  IMAGE: 2,
  FILE: 3,
  SYSTEM: 4,
}))

// 是否可以撤回（2分钟内）
const canRecall = computed(() => {
  if (props.message.isRecalled) return false

  const messageTime = new Date(props.message.createdAt).getTime()
  const currentTime = Date.now()
  const timeDiff = currentTime - messageTime
  const twoMinutes = 2 * 60 * 1000

  return timeDiff <= twoMinutes
})

// 方法
const formatTime = (timestamp: string): string => {
  const date = new Date(timestamp)
  return date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

const formatFileSize = (bytes?: number): string => {
  if (!bytes) return '未知大小'

  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + ' ' + sizes[i]
}

const copyMessage = async () => {
  try {
    await navigator.clipboard.writeText(props.message.content)
    showContextMenu.value = false
  } catch (err) {
    console.error('复制失败:', err)
  }
}

const deleteMessage = () => {
  if (confirm('确定要删除这条消息吗？')) {
    emit('delete', props.message.id)
  }
  showContextMenu.value = false
}

const replyMessage = () => {
  showContextMenu.value = false
  emit('reply', props.message)
}

const forwardMessage = () => {
  showContextMenu.value = false
  emit('forward', props.message)
}

const recallMessage = () => {
  showContextMenu.value = false
  emit('recall', props.message.id)
}

const downloadFile = () => {
  if (props.message.fileUrl) {
    const link = document.createElement('a')
    link.href = props.message.fileUrl
    link.download = props.message.fileName || 'file'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }
}

// 处理右键菜单位置
const handleContextMenu = (event: MouseEvent) => {
  menuPosition.value = {
    x: event.clientX,
    y: event.clientY,
  }
}

onMounted(() => {
  document.addEventListener('contextmenu', handleContextMenu)
})

onUnmounted(() => {
  document.removeEventListener('contextmenu', handleContextMenu)
})
</script>
