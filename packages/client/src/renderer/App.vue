<template>
  <div id="app" class="h-screen overflow-y-auto">
    <router-view />
    <TokenMonitor />
    <Toast :toasts="toasts" @remove="removeToast" />
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import TokenMonitor from '@/components/auth/TokenMonitor.vue'
import Toast from '@/components/ui/Toast.vue'

const authStore = useAuthStore()
const { toasts, removeToast } = useToast()

onMounted(async () => {
  // 初始化认证状态
  await authStore.initAuth()
})
</script>

<style>
/* 全局样式已在 globals.css 中定义 */
</style>
