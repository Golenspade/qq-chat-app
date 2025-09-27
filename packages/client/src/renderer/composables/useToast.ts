import { ref } from 'vue'
import type { Toast, ToastAction } from '@/components/ui/Toast.vue'

const toasts = ref<Toast[]>([])

let toastIdCounter = 0

export function useToast() {
  // 生成唯一ID
  const generateId = () => `toast-${++toastIdCounter}-${Date.now()}`

  // 添加Toast
  const addToast = (options: Omit<Toast, 'id'>) => {
    const id = generateId()
    const toast: Toast = {
      id,
      duration: 5000, // 默认5秒
      ...options,
    }

    toasts.value.push(toast)

    // 自动移除（如果设置了duration）
    if (toast.duration && toast.duration > 0) {
      setTimeout(() => {
        removeToast(id)
      }, toast.duration)
    }

    return id
  }

  // 移除Toast
  const removeToast = (id: string) => {
    const index = toasts.value.findIndex(toast => toast.id === id)
    if (index > -1) {
      toasts.value.splice(index, 1)
    }
  }

  // 清除所有Toast
  const clearToasts = () => {
    toasts.value = []
  }

  // 便捷方法
  const success = (message: string, title?: string, actions?: ToastAction[]) => {
    return addToast({
      type: 'success',
      title,
      message,
      actions,
    })
  }

  const error = (message: string, title?: string, actions?: ToastAction[]) => {
    return addToast({
      type: 'error',
      title,
      message,
      duration: 0, // 错误消息不自动消失
      actions,
    })
  }

  const warning = (message: string, title?: string, actions?: ToastAction[]) => {
    return addToast({
      type: 'warning',
      title,
      message,
      actions,
    })
  }

  const info = (message: string, title?: string, actions?: ToastAction[]) => {
    return addToast({
      type: 'info',
      title,
      message,
      actions,
    })
  }

  // 消息发送失败的专用方法
  const messageError = (message: string, retryHandler?: () => void) => {
    const actions: ToastAction[] = []

    if (retryHandler) {
      actions.push({
        label: '重试',
        primary: true,
        handler: retryHandler,
      })
    }

    return error(message, '消息发送失败', actions)
  }

  return {
    toasts,
    addToast,
    removeToast,
    clearToasts,
    success,
    error,
    warning,
    info,
    messageError,
  }
}
