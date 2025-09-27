<template>
  <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div class="bg-white rounded-lg shadow-xl w-full max-w-md">
      <!-- 标题栏 -->
      <div class="flex items-center justify-between p-6 border-b border-gray-200">
        <h2 class="text-xl font-semibold text-gray-900">转让群主</h2>
        <button @click="$emit('close')" class="text-gray-400 hover:text-gray-600 transition-colors">
          <X class="w-6 h-6" />
        </button>
      </div>

      <!-- 内容区域 -->
      <div class="p-6 space-y-6">
        <!-- 警告提示 -->
        <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div class="flex items-start">
            <AlertTriangle class="w-5 h-5 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" />
            <div>
              <h3 class="font-medium text-yellow-800">重要提醒</h3>
              <p class="text-sm text-yellow-700 mt-1">
                转让群主后，您将失去群主权限，新群主将拥有群组的完全控制权。此操作不可撤销。
              </p>
            </div>
          </div>
        </div>

        <!-- 选择新群主 -->
        <div>
          <Label for="newOwner">选择新群主</Label>
          <select
            id="newOwner"
            v-model="selectedMemberId"
            class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            :disabled="isLoading"
          >
            <option value="">请选择新群主</option>
            <option v-for="member in eligibleMembers" :key="member.id" :value="member.user?.id">
              {{ member.user?.nickname }} (@{{ member.user?.username }})
              <span v-if="member.role === GroupRole.ADMIN"> - 管理员</span>
            </option>
          </select>
        </div>

        <!-- 转让原因 -->
        <div>
          <Label for="reason">转让原因（可选）</Label>
          <textarea
            id="reason"
            v-model="reason"
            rows="3"
            placeholder="请输入转让原因"
            :disabled="isLoading"
            class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
          />
        </div>

        <!-- 确认输入 -->
        <div>
          <Label for="confirmation">确认转让</Label>
          <Input
            id="confirmation"
            v-model="confirmationText"
            placeholder="请输入'转让群主'以确认"
            :disabled="isLoading"
            class="mt-1"
          />
          <p class="text-sm text-gray-500 mt-1">为了安全起见，请输入"转让群主"来确认此操作</p>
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
          @click="transferOwnership"
          :disabled="!canTransfer || isLoading"
          :loading="isLoading"
          class="bg-red-600 hover:bg-red-700 text-white"
        >
          确认转让
        </Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { api } from '@/utils/api'
import { useToast } from '@/composables/useToast'
import { Group, GroupMember, GroupRole } from '@shared/types'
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
  transferred: []
}>()

const { success: showSuccess, error: showError } = useToast()

const isLoading = ref(false)
const selectedMemberId = ref<number | ''>('')
const reason = ref('')
const confirmationText = ref('')
const error = ref<string | null>(null)
const members = ref<GroupMember[]>([])

// 符合条件的成员（排除当前群主）
const eligibleMembers = computed(() => {
  return members.value.filter(member => member.user?.id !== props.group.ownerId)
})

// 是否可以转让
const canTransfer = computed(() => {
  return selectedMemberId.value && confirmationText.value === '转让群主' && !isLoading.value
})

// 加载群组成员
const loadMembers = async () => {
  try {
    isLoading.value = true
    error.value = null

    const response = await api.get(`/groups/${props.group.id}/members`)

    if (response.success) {
      members.value = response.data || []
    } else {
      error.value = response.error || '加载成员列表失败'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载成员列表失败'
  } finally {
    isLoading.value = false
  }
}

// 转让群主
const transferOwnership = async () => {
  if (!canTransfer.value) return

  try {
    isLoading.value = true
    error.value = null

    const response = await api.post(`/group-management/${props.group.id}/transfer-ownership`, {
      newOwnerId: selectedMemberId.value,
      reason: reason.value.trim() || undefined,
    })

    if (response.success) {
      showSuccess('群主转让成功')
      emit('transferred')
      emit('close')
    } else {
      error.value = response.error || '转让失败'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '转让失败'
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  loadMembers()
})
</script>
