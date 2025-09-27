<template>
  <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div class="bg-white rounded-lg shadow-xl w-full max-w-md">
      <!-- 标题栏 -->
      <div class="flex items-center justify-between p-6 border-b border-gray-200">
        <h2 class="text-xl font-semibold text-red-600">解散群组</h2>
        <button @click="$emit('close')" class="text-gray-400 hover:text-gray-600 transition-colors">
          <X class="w-6 h-6" />
        </button>
      </div>

      <!-- 内容区域 -->
      <div class="p-6 space-y-6">
        <!-- 警告提示 -->
        <div class="bg-red-50 border border-red-200 rounded-lg p-4">
          <div class="flex items-start">
            <AlertTriangle class="w-5 h-5 text-red-600 mt-0.5 mr-3 flex-shrink-0" />
            <div>
              <h3 class="font-medium text-red-800">危险操作</h3>
              <p class="text-sm text-red-700 mt-1">
                解散群组后，所有成员将被移除，群组聊天记录将被保留但无法继续使用。此操作不可撤销。
              </p>
            </div>
          </div>
        </div>

        <!-- 群组信息 -->
        <div class="bg-gray-50 rounded-lg p-4">
          <h4 class="font-medium text-gray-900 mb-2">即将解散的群组</h4>
          <div class="flex items-center space-x-3">
            <div
              class="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center text-white font-semibold"
            >
              {{ group.name.charAt(0).toUpperCase() }}
            </div>
            <div>
              <p class="font-medium text-gray-900">{{ group.name }}</p>
              <p class="text-sm text-gray-500">{{ memberCount }} 名成员</p>
            </div>
          </div>
        </div>

        <!-- 解散原因 -->
        <div>
          <Label for="reason">解散原因（可选）</Label>
          <textarea
            id="reason"
            v-model="reason"
            rows="3"
            placeholder="请输入解散原因，将通知所有成员"
            :disabled="isLoading"
            class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
          />
        </div>

        <!-- 通知选项 -->
        <div class="flex items-center space-x-3">
          <input
            id="notifyMembers"
            v-model="notifyMembers"
            type="checkbox"
            class="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            :disabled="isLoading"
          />
          <Label for="notifyMembers" class="cursor-pointer"> 通知所有成员群组解散原因 </Label>
        </div>

        <!-- 确认输入 -->
        <div>
          <Label for="confirmation">确认解散</Label>
          <Input
            id="confirmation"
            v-model="confirmationText"
            placeholder="请输入群组名称以确认解散"
            :disabled="isLoading"
            class="mt-1"
          />
          <p class="text-sm text-gray-500 mt-1">请输入群组名称"{{ group.name }}"来确认解散操作</p>
        </div>

        <!-- 错误提示 -->
        <div v-if="error" class="bg-red-50 border border-red-200 rounded-md p-3">
          <p class="text-sm text-red-600">{{ error }}</p>
        </div>
      </div>

      <!-- 底部操作栏 -->
      <div class="flex items-center justify-end space-x-3 p-6 border-t border-gray-200 bg-gray-50">
        <Button @click="$emit('close')" variant="outline" :disabled="isLoading"> 取消 </Button>
        <Button
          @click="dismissGroup"
          :disabled="!canDismiss || isLoading"
          :loading="isLoading"
          class="bg-red-600 hover:bg-red-700 text-white"
        >
          确认解散
        </Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { api } from '@/utils/api'
import { useToast } from '@/composables/useToast'
import { Group } from '@shared/types'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import { X, AlertTriangle } from 'lucide-vue-next'

interface Props {
  group: Group
}

const props = defineProps<Props>()

const emit = defineEmits<{
  close: []
  dismissed: []
}>()

const { success: showSuccess, error: showError } = useToast()

const isLoading = ref(false)
const reason = ref('')
const notifyMembers = ref(true)
const confirmationText = ref('')
const error = ref<string | null>(null)
const memberCount = ref(0)

// 是否可以解散
const canDismiss = computed(() => {
  return confirmationText.value === props.group.name && !isLoading.value
})

// 加载群组统计信息
const loadGroupStats = async () => {
  try {
    const response = await api.get(`/group-management/${props.group.id}/stats`)

    if (response.success) {
      memberCount.value = response.data.memberCount || 0
    }
  } catch (err) {
    console.error('Load group stats error:', err)
  }
}

// 解散群组
const dismissGroup = async () => {
  if (!canDismiss.value) return

  try {
    isLoading.value = true
    error.value = null

    const response = await api.delete(`/group-management/${props.group.id}`, {
      reason: reason.value.trim() || undefined,
      notifyMembers: notifyMembers.value,
    })

    if (response.success) {
      showSuccess('群组已解散')
      emit('dismissed')
      emit('close')
    } else {
      error.value = response.error || '解散失败'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '解散失败'
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  loadGroupStats()
})
</script>
