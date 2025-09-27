<template>
  <div v-if="showWarning" class="fixed top-4 right-4 z-50">
    <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-4 shadow-lg max-w-sm">
      <div class="flex items-start">
        <div class="flex-shrink-0">
          <Clock class="h-5 w-5 text-yellow-400" />
        </div>
        <div class="ml-3 flex-1">
          <h3 class="text-sm font-medium text-yellow-800">会话即将过期</h3>
          <p class="mt-1 text-sm text-yellow-700">
            您的登录会话将在 {{ formatTime(remainingTime) }} 后过期
          </p>
          <div class="mt-3 flex space-x-2">
            <Button size="sm" @click="handleRefresh" :disabled="isRefreshing">
              {{ isRefreshing ? '刷新中...' : '延长会话' }}
            </Button>
            <Button variant="outline" size="sm" @click="dismissWarning"> 忽略 </Button>
          </div>
        </div>
        <div class="ml-4 flex-shrink-0">
          <button @click="dismissWarning" class="text-yellow-400 hover:text-yellow-600">
            <X class="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/utils/api'
import Button from '@/components/ui/Button.vue'
import { Clock, X } from 'lucide-vue-next'

const authStore = useAuthStore()

const showWarning = ref(false)
const remainingTime = ref(0)
const isRefreshing = ref(false)
const isDismissed = ref(false)

let checkInterval: NodeJS.Timeout | null = null
let warningTimeout: NodeJS.Timeout | null = null

// 格式化时间显示
const formatTime = (ms: number): string => {
  const minutes = Math.floor(ms / (1000 * 60))
  const seconds = Math.floor((ms % (1000 * 60)) / 1000)

  if (minutes > 0) {
    return `${minutes}分${seconds}秒`
  }
  return `${seconds}秒`
}

// 检查Token状态
const checkTokenStatus = async () => {
  if (!authStore.isAuthenticated || isDismissed.value) {
    return
  }

  try {
    const tokenStatus = await authStore.getTokenStatus()

    if (tokenStatus) {
      remainingTime.value = tokenStatus.remainingTime

      // 如果剩余时间少于5分钟，显示警告
      if (tokenStatus.isExpiringSoon && !showWarning.value) {
        showWarning.value = true

        // 设置自动刷新（剩余1分钟时）
        if (remainingTime.value <= 60000) {
          handleRefresh()
        }
      }

      // 如果Token已过期，自动尝试刷新
      if (remainingTime.value <= 0) {
        await handleRefresh()
      }
    }
  } catch (error) {
    console.error('Failed to check token status:', error)
  }
}

// 处理Token刷新
const handleRefresh = async () => {
  if (isRefreshing.value) return

  try {
    isRefreshing.value = true
    const success = await authStore.refreshToken()

    if (success) {
      showWarning.value = false
      isDismissed.value = false

      // 重新检查状态
      setTimeout(checkTokenStatus, 1000)
    } else {
      // 刷新失败，可能需要重新登录
      console.error('Token refresh failed')
    }
  } catch (error) {
    console.error('Token refresh error:', error)
  } finally {
    isRefreshing.value = false
  }
}

// 忽略警告
const dismissWarning = () => {
  showWarning.value = false
  isDismissed.value = true

  // 5分钟后重新检查
  warningTimeout = setTimeout(
    () => {
      isDismissed.value = false
    },
    5 * 60 * 1000
  )
}

// 开始监控
const startMonitoring = () => {
  // 每30秒检查一次Token状态
  checkInterval = setInterval(checkTokenStatus, 30 * 1000)

  // 立即检查一次
  checkTokenStatus()
}

// 停止监控
const stopMonitoring = () => {
  if (checkInterval) {
    clearInterval(checkInterval)
    checkInterval = null
  }

  if (warningTimeout) {
    clearTimeout(warningTimeout)
    warningTimeout = null
  }

  showWarning.value = false
  isDismissed.value = false
}

onMounted(() => {
  if (authStore.isAuthenticated) {
    startMonitoring()
  }
})

onUnmounted(() => {
  stopMonitoring()
})

// 监听认证状态变化
const unwatchAuth = authStore.$subscribe((mutation, state) => {
  if (state.isAuthenticated) {
    startMonitoring()
  } else {
    stopMonitoring()
  }
})

onUnmounted(() => {
  unwatchAuth()
})
</script>
