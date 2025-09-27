<template>
  <div
    class="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100"
  >
    <Card class="w-full max-w-md p-8">
      <div class="text-center mb-8">
        <h1 class="text-3xl font-bold text-gray-900 mb-2">忘记密码</h1>
        <p class="text-gray-600">输入您的邮箱地址，我们将发送重置链接</p>
      </div>

      <form @submit.prevent="handleSubmit" class="space-y-6">
        <div>
          <Label for="email">邮箱地址</Label>
          <Input
            id="email"
            v-model="email"
            type="email"
            placeholder="请输入您的邮箱地址"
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
          {{ isLoading ? '发送中...' : '发送重置邮件' }}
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
import { ref, computed } from 'vue'
import { api } from '@/utils/api'
import Card from '@/components/ui/Card.vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'

const email = ref('')
const isLoading = ref(false)
const error = ref<string | null>(null)
const success = ref<string | null>(null)

const isFormValid = computed(() => {
  return email.value.trim().length > 0 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())
})

const handleSubmit = async () => {
  if (!isFormValid.value) return

  try {
    isLoading.value = true
    error.value = null
    success.value = null

    const response = await api.forgotPassword(email.value.trim())

    if (response.success) {
      success.value = response.message || '重置邮件已发送，请检查您的邮箱'
      email.value = ''
    } else {
      error.value = response.error || '发送失败，请稍后重试'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '网络错误，请稍后重试'
  } finally {
    isLoading.value = false
  }
}
</script>
