<template>
  <Card class="w-full max-w-md mx-auto">
    <div class="space-y-6">
      <!-- 标题 -->
      <div class="text-center">
        <div
          class="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4"
        >
          <Mail class="w-8 h-8 text-blue-600" />
        </div>
        <h2 class="text-2xl font-bold text-gray-900">验证您的邮箱</h2>
        <p class="text-gray-600 mt-2">
          我们已向 <span class="font-medium">{{ email }}</span> 发送了验证邮件
        </p>
      </div>

      <!-- 状态显示 -->
      <div v-if="verificationStatus" class="text-center">
        <div
          v-if="verificationStatus.isVerified"
          class="bg-green-50 border border-green-200 rounded-lg p-4"
        >
          <CheckCircle class="w-8 h-8 text-green-600 mx-auto mb-2" />
          <p class="text-green-800 font-medium">邮箱已验证</p>
          <p class="text-green-600 text-sm mt-1">您的邮箱地址已成功验证</p>
        </div>

        <div v-else class="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <AlertCircle class="w-8 h-8 text-yellow-600 mx-auto mb-2" />
          <p class="text-yellow-800 font-medium">邮箱未验证</p>
          <p class="text-yellow-600 text-sm mt-1">请检查您的邮箱并点击验证链接</p>
        </div>
      </div>

      <!-- 操作按钮 -->
      <div class="space-y-3">
        <Button
          v-if="
            verificationStatus && !verificationStatus.isVerified && verificationStatus.canResend
          "
          @click="resendVerificationEmail"
          :disabled="isLoading || cooldownTime > 0"
          :loading="isLoading"
          class="w-full"
        >
          <span v-if="cooldownTime > 0"> 重新发送 ({{ cooldownTime }}s) </span>
          <span v-else> 重新发送验证邮件 </span>
        </Button>

        <Button
          @click="checkVerificationStatus"
          variant="outline"
          :disabled="isLoading"
          class="w-full"
        >
          <RefreshCw class="w-4 h-4 mr-2" />
          检查验证状态
        </Button>

        <Button @click="$emit('skip')" variant="ghost" class="w-full text-gray-600">
          稍后验证
        </Button>
      </div>

      <!-- 帮助信息 -->
      <div class="bg-gray-50 rounded-lg p-4 text-sm text-gray-600">
        <h4 class="font-medium text-gray-900 mb-2">没有收到邮件？</h4>
        <ul class="space-y-1 text-sm">
          <li>• 检查垃圾邮件文件夹</li>
          <li>• 确认邮箱地址是否正确</li>
          <li>• 等待几分钟后重试</li>
          <li>• 点击"重新发送验证邮件"</li>
        </ul>
      </div>

      <!-- 错误提示 -->
      <div v-if="error" class="bg-red-50 border border-red-200 rounded-md p-3">
        <p class="text-sm text-red-600">{{ error }}</p>
      </div>

      <!-- 成功提示 -->
      <div v-if="success" class="bg-green-50 border border-green-200 rounded-md p-3">
        <p class="text-sm text-green-600">{{ success }}</p>
      </div>
    </div>
  </Card>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { api } from '@/utils/api'
import { useToast } from '@/composables/useToast'
import Card from '@/components/ui/Card.vue'
import Button from '@/components/ui/Button.vue'
import { Mail, CheckCircle, AlertCircle, RefreshCw } from 'lucide-vue-next'

interface Props {
  email: string
}

const props = defineProps<Props>()

const emit = defineEmits<{
  verified: []
  skip: []
}>()

const { success: showSuccess, error: showError } = useToast()

const verificationStatus = ref<{
  isVerified: boolean
  email?: string
  canResend: boolean
} | null>(null)

const isLoading = ref(false)
const error = ref<string | null>(null)
const success = ref<string | null>(null)
const cooldownTime = ref(0)

let cooldownTimer: NodeJS.Timeout | null = null

// 清除消息
const clearMessages = () => {
  error.value = null
  success.value = null
}

// 检查验证状态
const checkVerificationStatus = async () => {
  try {
    isLoading.value = true
    clearMessages()

    const response = await api.get('/auth/email-verification-status')

    if (response.success) {
      verificationStatus.value = response.data

      if (response.data.isVerified) {
        success.value = '邮箱验证成功！'
        showSuccess('邮箱验证成功！')
        emit('verified')
      }
    } else {
      error.value = response.error || '检查验证状态失败'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '检查验证状态失败'
  } finally {
    isLoading.value = false
  }
}

// 重新发送验证邮件
const resendVerificationEmail = async () => {
  try {
    isLoading.value = true
    clearMessages()

    const response = await api.post('/auth/resend-verification-email')

    if (response.success) {
      success.value = '验证邮件已重新发送，请检查您的邮箱'
      showSuccess('验证邮件已重新发送')

      // 开始冷却时间
      startCooldown()
    } else {
      error.value = response.error || '重新发送失败'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '重新发送失败'
  } finally {
    isLoading.value = false
  }
}

// 开始冷却时间
const startCooldown = () => {
  cooldownTime.value = 60 // 60秒冷却

  cooldownTimer = setInterval(() => {
    cooldownTime.value--

    if (cooldownTime.value <= 0) {
      clearInterval(cooldownTimer!)
      cooldownTimer = null
    }
  }, 1000)
}

// 清理定时器
const cleanup = () => {
  if (cooldownTimer) {
    clearInterval(cooldownTimer)
    cooldownTimer = null
  }
}

onMounted(() => {
  checkVerificationStatus()
})

onUnmounted(() => {
  cleanup()
})
</script>
