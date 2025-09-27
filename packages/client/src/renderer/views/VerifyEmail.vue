<template>
  <div class="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
    <div class="max-w-md w-full space-y-8">
      <Card class="p-8">
        <div class="text-center">
          <!-- 加载状态 -->
          <div v-if="isLoading" class="space-y-4">
            <div
              class="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto"
            >
              <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
            <h2 class="text-2xl font-bold text-gray-900">验证中...</h2>
            <p class="text-gray-600">正在验证您的邮箱地址</p>
          </div>

          <!-- 成功状态 -->
          <div v-else-if="verificationResult?.success" class="space-y-4">
            <div
              class="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto"
            >
              <CheckCircle class="w-8 h-8 text-green-600" />
            </div>
            <h2 class="text-2xl font-bold text-gray-900">验证成功！</h2>
            <p class="text-gray-600">{{ verificationResult.message }}</p>

            <div class="space-y-3 mt-6">
              <Button @click="goToChat" class="w-full"> 进入聊天 </Button>
              <Button @click="goToLogin" variant="outline" class="w-full"> 返回登录 </Button>
            </div>
          </div>

          <!-- 失败状态 -->
          <div v-else class="space-y-4">
            <div class="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
              <XCircle class="w-8 h-8 text-red-600" />
            </div>
            <h2 class="text-2xl font-bold text-gray-900">验证失败</h2>
            <p class="text-gray-600">
              {{ verificationResult?.message || '验证链接无效或已过期' }}
            </p>

            <div class="space-y-3 mt-6">
              <Button @click="requestNewVerification" variant="outline" class="w-full">
                重新发送验证邮件
              </Button>
              <Button @click="goToLogin" variant="ghost" class="w-full"> 返回登录 </Button>
            </div>
          </div>
        </div>

        <!-- 错误提示 -->
        <div v-if="error" class="mt-4 bg-red-50 border border-red-200 rounded-md p-3">
          <p class="text-sm text-red-600">{{ error }}</p>
        </div>
      </Card>

      <!-- 帮助信息 -->
      <div class="text-center text-sm text-gray-500">
        <p>
          如果您遇到问题，请
          <a href="mailto:support@example.com" class="text-blue-600 hover:text-blue-500">
            联系客服
          </a>
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import { api } from '@/utils/api'
import Card from '@/components/ui/Card.vue'
import Button from '@/components/ui/Button.vue'
import { CheckCircle, XCircle } from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { success: showSuccess, error: showError } = useToast()

const isLoading = ref(true)
const error = ref<string | null>(null)
const verificationResult = ref<{
  success: boolean
  message: string
  user?: any
} | null>(null)

// 验证邮箱
const verifyEmail = async (token: string) => {
  try {
    isLoading.value = true
    error.value = null

    const response = await api.post('/auth/verify-email', { token })

    verificationResult.value = {
      success: response.success,
      message: response.message || (response.success ? '验证成功' : '验证失败'),
      user: response.data,
    }

    if (response.success) {
      showSuccess('邮箱验证成功！')

      // 如果用户已登录，更新用户信息
      if (authStore.isAuthenticated) {
        await authStore.refreshUserInfo()
      }
    }
  } catch (err) {
    console.error('Email verification error:', err)
    verificationResult.value = {
      success: false,
      message: err instanceof Error ? err.message : '验证失败，请重试',
    }
  } finally {
    isLoading.value = false
  }
}

// 请求新的验证邮件
const requestNewVerification = async () => {
  try {
    if (!authStore.isAuthenticated) {
      showError('请先登录')
      router.push('/login')
      return
    }

    const response = await api.post('/auth/resend-verification-email')

    if (response.success) {
      showSuccess('验证邮件已重新发送，请检查您的邮箱')
    } else {
      showError(response.error || '发送失败')
    }
  } catch (err) {
    showError(err instanceof Error ? err.message : '发送失败')
  }
}

// 跳转到聊天页面
const goToChat = () => {
  router.push('/chat')
}

// 跳转到登录页面
const goToLogin = () => {
  router.push('/login')
}

onMounted(() => {
  const token = route.query.token as string

  if (!token) {
    verificationResult.value = {
      success: false,
      message: '缺少验证令牌',
    }
    isLoading.value = false
    return
  }

  verifyEmail(token)
})
</script>
