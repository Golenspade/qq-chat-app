<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h3 class="text-lg font-medium text-gray-900">好友验证设置</h3>
        <p class="text-sm text-gray-500">设置验证问题可以过滤恶意好友申请</p>
      </div>
      <Switch v-model="enableVerification" @update:model-value="handleToggleVerification" />
    </div>

    <div v-if="enableVerification" class="space-y-4">
      <div>
        <Label for="question">验证问题</Label>
        <Input
          id="question"
          v-model="question"
          placeholder="请输入验证问题，例如：我们在哪里认识的？"
          class="mt-1"
          :disabled="isLoading"
        />
      </div>

      <div>
        <Label for="answer">验证答案</Label>
        <Input
          id="answer"
          v-model="answer"
          placeholder="请输入验证答案"
          class="mt-1"
          :disabled="isLoading"
        />
        <p class="text-xs text-gray-500 mt-1">答案不区分大小写</p>
      </div>

      <div class="flex space-x-3">
        <Button @click="saveVerification" :disabled="!canSave || isLoading" :loading="isLoading">
          保存设置
        </Button>
        <Button variant="outline" @click="resetForm" :disabled="isLoading"> 重置 </Button>
      </div>
    </div>

    <!-- 当前设置显示 -->
    <div v-if="currentVerification && !enableVerification" class="bg-gray-50 p-4 rounded-lg">
      <h4 class="font-medium text-gray-900 mb-2">当前验证问题</h4>
      <p class="text-sm text-gray-700">{{ currentVerification.question }}</p>
      <p class="text-xs text-gray-500 mt-1">
        创建时间: {{ formatDate(currentVerification.createdAt) }}
      </p>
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
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { api } from '@/utils/api'
import { FriendVerificationQuestion } from '@shared/types'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import Switch from '@/components/ui/Switch.vue'

const enableVerification = ref(false)
const question = ref('')
const answer = ref('')
const isLoading = ref(false)
const error = ref<string | null>(null)
const success = ref<string | null>(null)
const currentVerification = ref<FriendVerificationQuestion | null>(null)

const canSave = computed(() => {
  return question.value.trim().length > 0 && answer.value.trim().length > 0
})

// 格式化日期
const formatDate = (dateStr: string) => {
  return new Date(dateStr).toLocaleString('zh-CN')
}

// 清除提示信息
const clearMessages = () => {
  error.value = null
  success.value = null
}

// 加载当前验证设置
const loadCurrentVerification = async () => {
  try {
    // 这里需要添加获取当前用户验证问题的API
    // const response = await api.getCurrentVerification()
    // if (response.success && response.data) {
    //   currentVerification.value = response.data
    //   enableVerification.value = true
    //   question.value = response.data.question
    //   answer.value = response.data.answer
    // }
  } catch (err) {
    console.error('Load verification error:', err)
  }
}

// 切换验证开关
const handleToggleVerification = async (enabled: boolean) => {
  clearMessages()

  if (!enabled) {
    // 禁用验证问题
    try {
      isLoading.value = true
      const response = await api.delete('/friends/verification')

      if (response.success) {
        success.value = '验证问题已禁用'
        currentVerification.value = null
        resetForm()
      } else {
        error.value = response.error || '禁用失败'
        enableVerification.value = true // 恢复开关状态
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : '禁用失败'
      enableVerification.value = true
    } finally {
      isLoading.value = false
    }
  }
}

// 保存验证设置
const saveVerification = async () => {
  if (!canSave.value) return

  clearMessages()

  try {
    isLoading.value = true

    const response = await api.post('/friends/verification', {
      question: question.value.trim(),
      answer: answer.value.trim(),
    })

    if (response.success) {
      success.value = '验证问题设置成功'
      currentVerification.value = response.data
    } else {
      error.value = response.error || '设置失败'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '设置失败'
  } finally {
    isLoading.value = false
  }
}

// 重置表单
const resetForm = () => {
  question.value = ''
  answer.value = ''
  clearMessages()
}

onMounted(() => {
  loadCurrentVerification()
})
</script>
