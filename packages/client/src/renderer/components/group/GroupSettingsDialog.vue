<template>
  <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div class="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
      <!-- 标题栏 -->
      <div class="flex items-center justify-between p-6 border-b border-gray-200">
        <h2 class="text-xl font-semibold text-gray-900">群组设置</h2>
        <button @click="$emit('close')" class="text-gray-400 hover:text-gray-600 transition-colors">
          <X class="w-6 h-6" />
        </button>
      </div>

      <!-- 内容区域 -->
      <div class="overflow-y-auto max-h-[calc(90vh-120px)]">
        <div class="p-6 space-y-8">
          <!-- 基本信息 -->
          <div class="space-y-4">
            <h3 class="text-lg font-medium text-gray-900">基本信息</h3>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label for="groupName">群组名称</Label>
                <Input
                  id="groupName"
                  v-model="groupInfo.name"
                  placeholder="请输入群组名称"
                  :disabled="!canEditInfo || isLoading"
                  class="mt-1"
                />
              </div>

              <div>
                <Label for="maxMembers">最大成员数</Label>
                <Input
                  id="maxMembers"
                  v-model.number="settings.maxMembers"
                  type="number"
                  min="2"
                  max="2000"
                  :disabled="!isAdminOrOwner || isLoading"
                  class="mt-1"
                />
              </div>
            </div>

            <div>
              <Label for="groupDescription">群组描述</Label>
              <textarea
                id="groupDescription"
                v-model="groupInfo.description"
                rows="3"
                placeholder="请输入群组描述"
                :disabled="!canEditInfo || isLoading"
                class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
              />
            </div>
          </div>

          <!-- 群公告 -->
          <div class="space-y-4">
            <h3 class="text-lg font-medium text-gray-900">群公告</h3>

            <div>
              <Label for="announcement">公告内容</Label>
              <textarea
                id="announcement"
                v-model="announcement"
                rows="4"
                placeholder="请输入群公告内容"
                :disabled="!isAdminOrOwner || isLoading"
                class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
              />
              <p class="text-sm text-gray-500 mt-1">最多1000个字符</p>
            </div>

            <div v-if="isAdminOrOwner" class="flex space-x-3">
              <Button
                @click="updateAnnouncement"
                :disabled="isLoading"
                :loading="isLoading"
                size="sm"
              >
                更新公告
              </Button>
              <Button @click="clearAnnouncement" variant="outline" :disabled="isLoading" size="sm">
                清除公告
              </Button>
            </div>
          </div>

          <!-- 权限设置 -->
          <div v-if="isAdminOrOwner" class="space-y-4">
            <h3 class="text-lg font-medium text-gray-900">权限设置</h3>

            <div class="space-y-4">
              <div class="flex items-center justify-between">
                <div>
                  <h4 class="font-medium text-gray-900">允许成员邀请</h4>
                  <p class="text-sm text-gray-500">允许普通成员邀请新成员加入群组</p>
                </div>
                <Switch v-model="settings.allowMemberInvite" :disabled="isLoading" />
              </div>

              <div class="flex items-center justify-between">
                <div>
                  <h4 class="font-medium text-gray-900">加入需要审批</h4>
                  <p class="text-sm text-gray-500">新成员加入需要管理员审批</p>
                </div>
                <Switch v-model="settings.requireApprovalToJoin" :disabled="isLoading" />
              </div>

              <div class="flex items-center justify-between">
                <div>
                  <h4 class="font-medium text-gray-900">全员禁言</h4>
                  <p class="text-sm text-gray-500">禁止普通成员发送消息</p>
                </div>
                <Switch v-model="settings.muteAllMembers" :disabled="isLoading" />
              </div>

              <div class="flex items-center justify-between">
                <div>
                  <h4 class="font-medium text-gray-900">允许成员修改群信息</h4>
                  <p class="text-sm text-gray-500">允许普通成员修改群名称和描述</p>
                </div>
                <Switch v-model="settings.allowMemberChangeInfo" :disabled="isLoading" />
              </div>
            </div>
          </div>

          <!-- 危险操作 -->
          <div v-if="isOwner" class="space-y-4">
            <h3 class="text-lg font-medium text-red-600">危险操作</h3>

            <div class="bg-red-50 border border-red-200 rounded-lg p-4 space-y-4">
              <div>
                <h4 class="font-medium text-red-900">转让群主</h4>
                <p class="text-sm text-red-700 mb-3">将群主身份转让给其他成员</p>
                <Button
                  @click="showTransferDialog = true"
                  variant="outline"
                  class="border-red-300 text-red-700 hover:bg-red-50"
                  size="sm"
                >
                  转让群主
                </Button>
              </div>

              <div>
                <h4 class="font-medium text-red-900">解散群组</h4>
                <p class="text-sm text-red-700 mb-3">永久删除群组，此操作不可恢复</p>
                <Button
                  @click="showDismissDialog = true"
                  variant="outline"
                  class="border-red-300 text-red-700 hover:bg-red-50"
                  size="sm"
                >
                  解散群组
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 底部操作栏 -->
      <div class="flex items-center justify-end space-x-3 p-6 border-t border-gray-200 bg-gray-50">
        <Button @click="$emit('close')" variant="outline" :disabled="isLoading"> 取消 </Button>
        <Button @click="saveSettings" :disabled="isLoading" :loading="isLoading"> 保存设置 </Button>
      </div>
    </div>

    <!-- 转让群主对话框 -->
    <TransferOwnershipDialog
      v-if="showTransferDialog"
      :group="group"
      @close="showTransferDialog = false"
      @transferred="handleOwnershipTransferred"
    />

    <!-- 解散群组对话框 -->
    <DismissGroupDialog
      v-if="showDismissDialog"
      :group="group"
      @close="showDismissDialog = false"
      @dismissed="handleGroupDismissed"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { api } from '@/utils/api'
import { useToast } from '@/composables/useToast'
import { Group, GroupSettings, GroupRole } from '@shared/types'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import Switch from '@/components/ui/Switch.vue'
import TransferOwnershipDialog from './TransferOwnershipDialog.vue'
import DismissGroupDialog from './DismissGroupDialog.vue'
import { X } from 'lucide-vue-next'

interface Props {
  group: Group
  userRole: GroupRole
}

const props = defineProps<Props>()

const emit = defineEmits<{
  close: []
  updated: [group: Group]
  dismissed: []
}>()

const { success: showSuccess, error: showError } = useToast()

const isLoading = ref(false)
const showTransferDialog = ref(false)
const showDismissDialog = ref(false)

const groupInfo = ref({
  name: props.group.name,
  description: props.group.description || '',
  avatar: props.group.avatar || '',
})

const settings = ref<GroupSettings>({
  id: 0,
  groupId: props.group.id,
  allowMemberInvite: true,
  requireApprovalToJoin: false,
  muteAllMembers: false,
  allowMemberChangeInfo: false,
  maxMembers: 500,
  announcement: '',
  createdAt: '',
  updatedAt: '',
})

const announcement = ref('')

// 权限检查
const isOwner = computed(() => props.userRole === GroupRole.OWNER)
const isAdmin = computed(() => props.userRole === GroupRole.ADMIN)
const isAdminOrOwner = computed(() => isOwner.value || isAdmin.value)
const canEditInfo = computed(() => {
  return (
    isOwner.value || (settings.value.allowMemberChangeInfo && props.userRole === GroupRole.MEMBER)
  )
})

// 加载群组设置
const loadSettings = async () => {
  try {
    isLoading.value = true

    const response = await api.get(`/group-management/${props.group.id}/settings`)

    if (response.success) {
      settings.value = response.data
      announcement.value = response.data.announcement || ''
    } else {
      showError(response.error || '加载群组设置失败')
    }
  } catch (error) {
    showError(error instanceof Error ? error.message : '加载群组设置失败')
  } finally {
    isLoading.value = false
  }
}

// 保存设置
const saveSettings = async () => {
  try {
    isLoading.value = true

    // 更新群组信息
    if (canEditInfo.value) {
      const infoResponse = await api.put(`/group-management/${props.group.id}/info`, {
        name: groupInfo.value.name,
        description: groupInfo.value.description,
      })

      if (!infoResponse.success) {
        showError(infoResponse.error || '更新群组信息失败')
        return
      }
    }

    // 更新群组设置
    if (isAdminOrOwner.value) {
      const settingsResponse = await api.put(`/group-management/${props.group.id}/settings`, {
        allowMemberInvite: settings.value.allowMemberInvite,
        requireApprovalToJoin: settings.value.requireApprovalToJoin,
        muteAllMembers: settings.value.muteAllMembers,
        allowMemberChangeInfo: settings.value.allowMemberChangeInfo,
        maxMembers: settings.value.maxMembers,
      })

      if (!settingsResponse.success) {
        showError(settingsResponse.error || '更新群组设置失败')
        return
      }
    }

    showSuccess('设置保存成功')
    emit('close')
  } catch (error) {
    showError(error instanceof Error ? error.message : '保存设置失败')
  } finally {
    isLoading.value = false
  }
}

// 更新群公告
const updateAnnouncement = async () => {
  if (!announcement.value.trim()) {
    showError('公告内容不能为空')
    return
  }

  try {
    isLoading.value = true

    const response = await api.put(`/group-management/${props.group.id}/announcement`, {
      announcement: announcement.value.trim(),
    })

    if (response.success) {
      showSuccess('群公告更新成功')
      settings.value = response.data
    } else {
      showError(response.error || '更新群公告失败')
    }
  } catch (error) {
    showError(error instanceof Error ? error.message : '更新群公告失败')
  } finally {
    isLoading.value = false
  }
}

// 清除群公告
const clearAnnouncement = async () => {
  try {
    isLoading.value = true

    const response = await api.delete(`/group-management/${props.group.id}/announcement`)

    if (response.success) {
      showSuccess('群公告已清除')
      announcement.value = ''
      settings.value = response.data
    } else {
      showError(response.error || '清除群公告失败')
    }
  } catch (error) {
    showError(error instanceof Error ? error.message : '清除群公告失败')
  } finally {
    isLoading.value = false
  }
}

// 处理群主转让
const handleOwnershipTransferred = () => {
  showSuccess('群主转让成功')
  emit('close')
}

// 处理群组解散
const handleGroupDismissed = () => {
  emit('dismissed')
}

onMounted(() => {
  loadSettings()
})
</script>
