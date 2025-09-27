<template>
  <div class="min-h-screen bg-gray-100 p-6">
    <div class="max-w-2xl mx-auto">
      <Card class="p-6">
        <h1 class="text-2xl font-bold mb-6">设置</h1>

        <div class="space-y-6">
          <!-- 用户信息 -->
          <div>
            <h2 class="text-lg font-semibold mb-4">个人信息</h2>
            <div class="space-y-4">
              <div>
                <Label>用户名</Label>
                <Input :value="authStore.user?.username" disabled />
              </div>
              <div>
                <Label>昵称</Label>
                <Input v-model="nickname" placeholder="请输入昵称" />
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="flex space-x-4">
            <Button @click="handleSave" :disabled="authStore.isLoading"> 保存更改 </Button>
            <Button variant="outline" @click="handleBack"> 返回 </Button>
          </div>
        </div>
      </Card>
    </div>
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

const nickname = ref('')

const handleSave = async () => {
  if (nickname.value.trim() && nickname.value !== authStore.user?.nickname) {
    await authStore.updateProfile({ nickname: nickname.value.trim() })
  }
}

const handleBack = () => {
  router.push('/chat')
}

onMounted(() => {
  if (!authStore.isAuthenticated) {
    router.push('/login')
    return
  }

  nickname.value = authStore.user?.nickname || ''
})
</script>
