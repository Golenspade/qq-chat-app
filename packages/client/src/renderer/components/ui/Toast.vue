<template>
  <Teleport to="body">
    <div class="fixed top-4 right-4 z-50 space-y-2">
      <TransitionGroup name="toast" tag="div" class="space-y-2">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          :class="toastClasses(toast.type)"
          class="min-w-80 max-w-md p-4 rounded-lg shadow-lg border flex items-start space-x-3"
        >
          <!-- 图标 -->
          <div class="flex-shrink-0">
            <CheckCircle v-if="toast.type === 'success'" class="w-5 h-5" />
            <AlertCircle v-else-if="toast.type === 'error'" class="w-5 h-5" />
            <AlertTriangle v-else-if="toast.type === 'warning'" class="w-5 h-5" />
            <Info v-else class="w-5 h-5" />
          </div>

          <!-- 内容 -->
          <div class="flex-1 min-w-0">
            <p v-if="toast.title" class="font-medium text-sm">{{ toast.title }}</p>
            <p class="text-sm" :class="{ 'mt-1': toast.title }">{{ toast.message }}</p>

            <!-- 操作按钮 -->
            <div v-if="toast.actions && toast.actions.length > 0" class="mt-3 flex space-x-2">
              <button
                v-for="action in toast.actions"
                :key="action.label"
                @click="handleAction(toast, action)"
                class="text-xs px-3 py-1 rounded border hover:bg-opacity-80 transition-colors"
                :class="
                  action.primary
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-gray-700 border-gray-300'
                "
              >
                {{ action.label }}
              </button>
            </div>
          </div>

          <!-- 关闭按钮 -->
          <button
            @click="removeToast(toast.id)"
            class="flex-shrink-0 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X class="w-4 h-4" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { CheckCircle, AlertCircle, AlertTriangle, Info, X } from 'lucide-vue-next'

export interface ToastAction {
  label: string
  primary?: boolean
  handler: () => void
}

export interface Toast {
  id: string
  type: 'success' | 'error' | 'warning' | 'info'
  title?: string
  message: string
  duration?: number
  actions?: ToastAction[]
}

interface Props {
  toasts: Toast[]
}

const props = defineProps<Props>()

const emit = defineEmits<{
  remove: [id: string]
}>()

// Toast样式类
const toastClasses = (type: Toast['type']) => {
  const baseClasses = 'bg-white'

  switch (type) {
    case 'success':
      return `${baseClasses} border-green-200 text-green-800`
    case 'error':
      return `${baseClasses} border-red-200 text-red-800`
    case 'warning':
      return `${baseClasses} border-yellow-200 text-yellow-800`
    case 'info':
    default:
      return `${baseClasses} border-blue-200 text-blue-800`
  }
}

// 移除Toast
const removeToast = (id: string) => {
  emit('remove', id)
}

// 处理操作按钮点击
const handleAction = (toast: Toast, action: ToastAction) => {
  action.handler()
  removeToast(toast.id)
}
</script>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(100%);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(100%);
}

.toast-move {
  transition: transform 0.3s ease;
}
</style>
