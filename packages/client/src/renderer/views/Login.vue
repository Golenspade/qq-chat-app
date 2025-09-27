<template>
  <div
    class="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 overflow-y-auto p-4"
  >
    <Card class="w-full max-w-md p-8 space-y-6">
      <div class="text-center space-y-2">
        <h1 class="text-3xl font-bold text-gray-900">QQ Chat</h1>
        <p class="text-gray-600">登录到你的账户</p>
      </div>

      <form @submit.prevent="handleLogin" class="space-y-4">
        <div class="space-y-2">
          <Label for="username">用户名</Label>
          <Input
            id="username"
            v-model="form.username"
            type="text"
            placeholder="请输入用户名"
            required
            :disabled="authStore.isLoading"
          />
        </div>

        <div class="space-y-2">
          <Label for="password">密码</Label>
          <Input
            id="password"
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            required
            :disabled="authStore.isLoading"
          />
        </div>

        <div v-if="authStore.error" class="text-sm text-red-600 bg-red-50 p-3 rounded-md">
          {{ authStore.error }}
        </div>

        <Button
          type="submit"
          class="w-full"
          :disabled="authStore.isLoading || !form.username || !form.password"
        >
          <span v-if="authStore.isLoading">登录中...</span>
          <span v-else>登录</span>
        </Button>
      </form>

      <div class="text-center space-y-3">
        <div>
          <router-link to="/forgot-password" class="text-sm text-blue-600 hover:text-blue-500">
            忘记密码？
          </router-link>
        </div>
        <div>
          <p class="text-sm text-gray-600">
            还没有账户？
            <router-link to="/register" class="text-blue-600 hover:text-blue-500 font-medium">
              立即注册
            </router-link>
          </p>
        </div>
      </div>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import Card from '@/components/ui/Card.vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'

const router = useRouter()
const authStore = useAuthStore()

const form = ref({
  username: '',
  password: '',
})

const handleLogin = async () => {
  authStore.clearError()

  const success = await authStore.login({
    username: form.value.username.trim(),
    password: form.value.password,
  })

  if (success) {
    router.push('/chat')
  }
}

onMounted(() => {
  // 如果已经登录，直接跳转到聊天页面
  if (authStore.isAuthenticated) {
    router.push('/chat')
  }
})
</script>
