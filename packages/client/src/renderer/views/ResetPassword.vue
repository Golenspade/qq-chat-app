<template>
  <div
    class="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100"
  >
    <Card class="w-full max-w-md p-8">
      <div class="text-center mb-8">
        <h1 class="text-3xl font-bold text-gray-900 mb-2">重置密码</h1>
        <p v-if="userInfo" class="text-gray-600">为 {{ userInfo.email }} 设置新密码</p>
      </div>

      <div v-if="!tokenValid" class="text-center">
        <div class="text-red-600 mb-4">
          <svg class="w-16 h-16 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
            />
          </svg>
          <p class="text-lg font-medium">重置链接无效或已过期</p>
          <p class="text-sm text-gray-500 mt-2">请重新申请密码重置</p>
        </div>
        <router-link to="/forgot-password">
          <Button>重新申请</Button>
        </router-link>
      </div>

      <form v-else @submit.prevent="handleSubmit" class="space-y-6">
        <div>
          <Label for="password">新密码</Label>
          <Input
            id="password"
            v-model="password"
            type="password"
            placeholder="请输入新密码"
            required
            :disabled="isLoading"
            class="mt-1"
          />
          <p class="text-xs text-gray-500 mt-1">密码长度至少6个字符</p>
        </div>

        <div>
          <Label for="confirmPassword">确认密码</Label>
          <Input
            id="confirmPassword"
            v-model="confirmPassword"
            type="password"
            placeholder="请再次输入新密码"
            required
            :disabled="isLoading"
            class="mt-1"
          />
        </div>

        <div v-if="error" class="text-sm text-red-600 bg-red-50 p-3 rounded-md">
          {{ error }}
        </div>

        <div v-if="success" class="text-sm text-green-600 bg-green-50 p-3 rounded-md">
          {{ success }}
        </div>

        <Button type="submit" class="w-full" :disabled="!isFormValid || isLoading">
          {{ isLoading ? '重置中...' : '重置密码' }}
        </Button>

        <div class="text-center">
          <router-link to="/login" class="text-sm text-blue-600 hover:text-blue-500">
            返回登录
          </router-link>
        </div>
      </form>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '@/utils/api'
import Card from '@/components/ui/Card.vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'

const route = useRoute()
const router = useRouter()

const token = ref('')
const password = ref('')
const confirmPassword = ref('')
const isLoading = ref(false)
const error = ref<string | null>(null)
const success = ref<string | null>(null)
const tokenValid = ref(false)
const userInfo = ref<{ email: string; username: string } | null>(null)

const isFormValid = computed(() => {
  return password.value.length >= 6 && password.value === confirmPassword.value
})

const verifyToken = async () => {
  try {
    const response = await api.verifyResetToken(token.value)

    if (response.success) {
      tokenValid.value = true
      userInfo.value = response.data
    } else {
      tokenValid.value = false
      error.value = response.error || '重置链接无效'
    }
  } catch (err) {
    tokenValid.value = false
    error.value = '验证失败，请稍后重试'
  }
}

const handleSubmit = async () => {
  if (!isFormValid.value) return

  try {
    isLoading.value = true
    error.value = null
    success.value = null

    const response = await api.resetPassword(token.value, password.value)

    if (response.success) {
      success.value = response.message || '密码重置成功'

      // 3秒后跳转到登录页
      setTimeout(() => {
        router.push('/login')
      }, 3000)
    } else {
      error.value = response.error || '重置失败，请稍后重试'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '网络错误，请稍后重试'
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  token.value = (route.query.token as string) || ''

  if (!token.value) {
    tokenValid.value = false
    error.value = '缺少重置令牌'
    return
  }

  verifyToken()
})
</script>
