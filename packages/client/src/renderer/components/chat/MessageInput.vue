<template>
  <div class="bg-white border-t border-gray-200 p-4">
    <!-- 工具栏 -->
    <div class="flex items-center space-x-2 mb-3">
      <Button variant="ghost" size="sm" @click="showEmojiPicker = !showEmojiPicker">
        <Smile class="h-4 w-4" />
      </Button>

      <Button variant="ghost" size="sm" @click="selectFile">
        <Paperclip class="h-4 w-4" />
      </Button>

      <Button variant="ghost" size="sm" @click="selectImage">
        <Image class="h-4 w-4" />
      </Button>

      <input ref="fileInput" type="file" class="hidden" @change="handleFileSelect" />

      <input
        ref="imageInput"
        type="file"
        accept="image/*"
        class="hidden"
        @change="handleImageSelect"
      />
    </div>

    <!-- 输入区域 -->
    <div class="flex space-x-2">
      <div class="flex-1">
        <textarea
          ref="textInput"
          v-model="messageText"
          placeholder="输入消息..."
          class="w-full px-3 py-2 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          rows="1"
          @keydown="handleKeyDown"
          @input="handleInput"
          @focus="handleFocus"
          @blur="handleBlur"
        />
      </div>

      <Button @click="sendMessage" :disabled="!canSend" class="px-6"> 发送 </Button>
    </div>

    <!-- 表情选择器 -->
    <div v-if="showEmojiPicker" class="absolute bottom-full left-0 mb-2 z-10">
      <EmojiPicker @select="insertEmoji" />
    </div>

    <!-- 文件预览 -->
    <div v-if="selectedFile" class="mt-3 p-3 bg-gray-50 rounded-lg">
      <div class="flex items-center justify-between">
        <div class="flex items-center space-x-3">
          <div v-if="isImage(selectedFile)" class="w-12 h-12 bg-gray-200 rounded overflow-hidden">
            <img :src="filePreviewUrl" alt="预览" class="w-full h-full object-cover" />
          </div>
          <div v-else class="w-12 h-12 bg-blue-100 rounded flex items-center justify-center">
            <FileText class="h-6 w-6 text-blue-600" />
          </div>

          <div>
            <div class="text-sm font-medium">{{ selectedFile.name }}</div>
            <div class="text-xs text-gray-500">{{ formatFileSize(selectedFile.size) }}</div>
          </div>
        </div>

        <Button variant="ghost" size="sm" @click="clearSelectedFile">
          <X class="h-4 w-4" />
        </Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import Button from '@/components/ui/Button.vue'
import EmojiPicker from './EmojiPicker.vue'
import { Smile, Paperclip, Image, FileText, X } from 'lucide-vue-next'

// 事件
const emit = defineEmits<{
  send: [content: string, file?: File]
  typing: [isTyping: boolean]
}>()

const messageText = ref('')
const selectedFile = ref<File | null>(null)
const filePreviewUrl = ref('')
const showEmojiPicker = ref(false)
const isTyping = ref(false)
const typingTimer = ref<number | null>(null)

const textInput = ref<HTMLTextAreaElement>()
const fileInput = ref<HTMLInputElement>()
const imageInput = ref<HTMLInputElement>()

// 计算属性
const canSend = computed(() => {
  return (messageText.value.trim().length > 0 || selectedFile.value) && !isUploading.value
})

const isUploading = ref(false)

// 方法
const handleKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    sendMessage()
  }
}

const handleInput = () => {
  // 自动调整文本框高度
  nextTick(() => {
    if (textInput.value) {
      textInput.value.style.height = 'auto'
      textInput.value.style.height = Math.min(textInput.value.scrollHeight, 120) + 'px'
    }
  })

  // 发送正在输入状态
  if (!isTyping.value) {
    isTyping.value = true
    emit('typing', true)
  }

  // 清除之前的定时器
  if (typingTimer.value) {
    clearTimeout(typingTimer.value)
  }

  // 设置新的定时器，1秒后停止输入状态
  typingTimer.value = window.setTimeout(() => {
    isTyping.value = false
    emit('typing', false)
  }, 1000)
}

const handleFocus = () => {
  showEmojiPicker.value = false
}

const handleBlur = () => {
  // 延迟停止输入状态，避免频繁切换
  setTimeout(() => {
    if (isTyping.value) {
      isTyping.value = false
      emit('typing', false)
    }
  }, 1000)
}

const sendMessage = async () => {
  if (!canSend.value) return

  const content = messageText.value.trim()
  const file = selectedFile.value

  if (!content && !file) return

  try {
    isUploading.value = true

    // 发送消息
    emit('send', content, file || undefined)

    // 清空输入
    messageText.value = ''
    clearSelectedFile()

    // 重置文本框高度
    if (textInput.value) {
      textInput.value.style.height = 'auto'
    }

    // 停止输入状态
    if (isTyping.value) {
      isTyping.value = false
      emit('typing', false)
    }
  } catch (error) {
    console.error('发送消息失败:', error)
  } finally {
    isUploading.value = false
  }
}

const selectFile = () => {
  fileInput.value?.click()
}

const selectImage = () => {
  imageInput.value?.click()
}

const handleFileSelect = (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) {
    setSelectedFile(file)
  }
  target.value = '' // 清空input，允许选择同一文件
}

const handleImageSelect = (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) {
    setSelectedFile(file)
  }
  target.value = '' // 清空input，允许选择同一文件
}

const setSelectedFile = (file: File) => {
  selectedFile.value = file

  // 如果是图片，生成预览URL
  if (isImage(file)) {
    filePreviewUrl.value = URL.createObjectURL(file)
  }
}

const clearSelectedFile = () => {
  if (filePreviewUrl.value) {
    URL.revokeObjectURL(filePreviewUrl.value)
    filePreviewUrl.value = ''
  }
  selectedFile.value = null
}

const isImage = (file: File): boolean => {
  return file.type.startsWith('image/')
}

const formatFileSize = (bytes: number): string => {
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + ' ' + sizes[i]
}

const insertEmoji = (emoji: string) => {
  const cursorPos = textInput.value?.selectionStart || 0
  const textBefore = messageText.value.substring(0, cursorPos)
  const textAfter = messageText.value.substring(cursorPos)

  messageText.value = textBefore + emoji + textAfter

  // 设置光标位置
  nextTick(() => {
    if (textInput.value) {
      textInput.value.selectionStart = textInput.value.selectionEnd = cursorPos + emoji.length
      textInput.value.focus()
    }
  })

  showEmojiPicker.value = false
}

// 点击外部关闭表情选择器
const handleClickOutside = (event: Event) => {
  const target = event.target as HTMLElement
  if (!target.closest('.emoji-picker') && !target.closest('[data-emoji-trigger]')) {
    showEmojiPicker.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)

  // 清理定时器
  if (typingTimer.value) {
    clearTimeout(typingTimer.value)
  }

  // 清理文件预览URL
  if (filePreviewUrl.value) {
    URL.revokeObjectURL(filePreviewUrl.value)
  }
})
</script>
