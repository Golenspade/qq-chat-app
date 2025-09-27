<template>
  <div
    class="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 overflow-y-auto p-4"
  >
    <Card class="w-full max-w-md p-8 space-y-6">
      <div class="text-center space-y-2">
        <h1 class="text-3xl font-bold text-gray-900">QQ Chat</h1>
        <p class="text-gray-600">创建你的账户</p>
      </div>

      <form @submit.prevent="handleRegister" class="space-y-4">
        <div class="space-y-2">
          <Label for="username">用户名</Label>
          <Input
            id="username"
            v-model="form.username"
            type="text"
            placeholder="3-20个字符"
            required
            :disabled="authStore.isLoading"
          />
          <p class="text-xs text-gray-500">用户名将作为你的登录凭证</p>
        </div>

        <div class="space-y-2">
          <Label for="nickname">昵称</Label>
          <Input
            id="nickname"
            v-model="form.nickname"
            type="text"
            placeholder="请输入昵称"
            required
            :disabled="authStore.isLoading"
          />
        </div>

        <div class="space-y-2">
          <Label for="email">邮箱地址（可选）</Label>
          <Input
            id="email"
            v-model="form.email"
            type="email"
            placeholder="请输入邮箱地址"
            :disabled="authStore.isLoading"
          />
          <p class="text-xs text-gray-500">用于密码重置和接收通知</p>
        </div>

        <div class="space-y-2">
          <Label for="password">密码</Label>
          <Input
            id="password"
            v-model="form.password"
            type="password"
            placeholder="至少8个字符，包含大小写字母和数字"
            required
            :disabled="authStore.isLoading"
          />
        </div>

        <!-- 密码强度指示器 -->
        <PasswordStrength
          :password="form.password"
          :show-suggestion="true"
          @password-change="handlePasswordChange"
        />

        <div class="space-y-2">
          <Label for="confirmPassword">确认密码</Label>
          <Input
            id="confirmPassword"
            v-model="form.confirmPassword"
            type="password"
            placeholder="请再次输入密码"
            required
            :disabled="authStore.isLoading"
          />
        </div>

        <div v-if="validationError" class="text-sm text-red-600 bg-red-50 p-3 rounded-md">
          {{ validationError }}
        </div>

        <div v-if="authStore.error" class="text-sm text-red-600 bg-red-50 p-3 rounded-md">
          {{ authStore.error }}
        </div>

        <button type="submit" class="w-full h-10 px-4 py-2 rounded-md bg-blue-600 text-white font-medium disabled:opacity-50 disabled:pointer-events-none" :disabled="authStore.isLoading">
          <span v-if="authStore.isLoading">注册中...</span>
          <span v-else>注册</span>
        </button>
      </form>

      <div class="text-center">
        <p class="text-sm text-gray-600">
          已有账户？
          <router-link to="/login" class="text-blue-600 hover:text-blue-500 font-medium">
            立即登录
          </router-link>
        </p>
      </div>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import Card from '@/components/ui/Card.vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import PasswordStrength from '@/components/ui/PasswordStrength.vue'

const router = useRouter()
const authStore = useAuthStore()

const form = ref({
  username: '',
  nickname: '',
  email: '',
  password: '',
  confirmPassword: '',
})

const validationError = computed(() => {
  if (
    !form.value.username ||
    !form.value.nickname ||
    !form.value.password ||
    !form.value.confirmPassword
  ) {
    return null
  }

  if (form.value.username.length < 3 || form.value.username.length > 20) {
    return '用户名长度必须在3-20个字符之间'
  }

  if (form.value.nickname.length < 1 || form.value.nickname.length > 50) {
    return '昵称长度必须在1-50个字符之间'
  }

  // 验证邮箱格式（如果提供了邮箱）
  if (form.value.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.value.email)) {
    return '邮箱格式不正确'
  }

  // 与服务端一致的密码强度校验（至少8位，含大小写字母和数字）
  if (form.value.password.length < 8) {
    return '密码长度至少8个字符'
  }
  if (!/[a-z]/.test(form.value.password)) {
    return '密码需包含小写字母'
  }
  if (!/[A-Z]/.test(form.value.password)) {
    return '密码需包含大写字母'
  }
  if (!/[0-9]/.test(form.value.password)) {
    return '密码需包含数字'
  }

  if (form.value.password !== form.value.confirmPassword) {
    return '两次输入的密码不一致'
  }

  return null
})

const isFormValid = computed(() => {
  return (
    form.value.username &&
    form.value.nickname &&
    form.value.password &&
    form.value.confirmPassword &&
    !validationError.value
  )
})

const handleRegister = async () => {
  if (validationError.value) {
    return
  }

  authStore.clearError()

  const success = await authStore.register({
    username: form.value.username.trim(),
    nickname: form.value.nickname.trim(),
    email: form.value.email.trim() || undefined,
    password: form.value.password,
  })

  if (success) {
    router.push('/chat')
  }
}

// 处理密码建议选择
const handlePasswordChange = (newPassword: string) => {
  form.value.password = newPassword
  // 不再自动同步确认密码，避免误触后直接注册
}

onMounted(() => {
  // 如果已经登录，直接跳转到聊天页面
  if (authStore.isAuthenticated) {
    router.push('/chat')
  }
})
</script>
