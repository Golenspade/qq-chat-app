<template>
  <div class="h-full flex flex-col">
    <!-- 搜索和操作栏 -->
    <div class="p-4 border-b border-gray-200">
      <div class="flex space-x-2 mb-3">
        <div class="relative flex-1">
          <Search
            class="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400"
          />
          <Input v-model="searchQuery" placeholder="搜索群组..." class="pl-10" />
        </div>
        <Button @click="showCreateDialog = true">
          <Plus class="h-4 w-4 mr-2" />
          创建群组
        </Button>
      </div>
    </div>

    <!-- 群组列表 -->
    <div class="flex-1 overflow-y-auto">
      <div v-if="filteredGroups.length === 0" class="p-6 text-center text-gray-500">
        <Users class="h-12 w-12 mx-auto mb-3 text-gray-300" />
        <p>{{ searchQuery ? '没有找到匹配的群组' : '暂无群组' }}</p>
        <Button
          v-if="!searchQuery"
          variant="outline"
          size="sm"
          class="mt-3"
          @click="showCreateDialog = true"
        >
          创建第一个群组
        </Button>
      </div>

      <div v-else class="space-y-1 p-2">
        <GroupItem
          v-for="group in filteredGroups"
          :key="group.id"
          :group="group"
          @click="$emit('select-group', group)"
          @leave="handleLeaveGroup"
          @invite="handleInviteToGroup"
          @manage="handleManageGroup"
        />
      </div>
    </div>

    <!-- 创建群组对话框 -->
    <CreateGroupDialog
      v-if="showCreateDialog"
      @close="showCreateDialog = false"
      @created="handleGroupCreated"
    />

    <!-- 邀请成员对话框 -->
    <InviteMembersDialog
      v-if="showInviteDialog"
      :group="selectedGroupForInvite"
      @close="showInviteDialog = false"
      @invited="handleMembersInvited"
    />

    <!-- 群组设置对话框 -->
    <GroupSettingsDialog
      v-if="showSettingsDialog"
      :group="selectedGroupForSettings!"
      :user-role="getUserRole(selectedGroupForSettings!)"
      @close="showSettingsDialog = false"
      @updated="handleGroupUpdated"
      @dismissed="handleGroupDismissed"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useGroupsStore } from '@/stores/groups'
import { Group, GroupRole } from '@shared/types'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import GroupItem from './GroupItem.vue'
import CreateGroupDialog from './CreateGroupDialog.vue'
import InviteMembersDialog from './InviteMembersDialog.vue'
import GroupSettingsDialog from './GroupSettingsDialog.vue'
import { Search, Plus, Users } from 'lucide-vue-next'

// 事件定义
defineEmits<{
  'select-group': [group: Group]
}>()

const groupsStore = useGroupsStore()

const searchQuery = ref('')
const showCreateDialog = ref(false)
const showInviteDialog = ref(false)
const selectedGroupForInvite = ref<Group | null>(null)
const showSettingsDialog = ref(false)
const selectedGroupForSettings = ref<Group | null>(null)

// 计算属性
const filteredGroups = computed(() => {
  if (!searchQuery.value.trim()) {
    return groupsStore.groups
  }
  return groupsStore.searchGroups(searchQuery.value)
})

// 方法
const handleLeaveGroup = async (groupId: number) => {
  if (confirm('确定要退出这个群组吗？')) {
    await groupsStore.leaveGroup(groupId)
  }
}

const handleInviteToGroup = (group: Group) => {
  selectedGroupForInvite.value = group
  showInviteDialog.value = true
}

const handleGroupCreated = (group: Group) => {
  showCreateDialog.value = false
  // 群组已经在store中更新，这里可以做额外处理
}

const handleMembersInvited = () => {
  showInviteDialog.value = false
  selectedGroupForInvite.value = null
}

const handleManageGroup = (group: Group) => {
  selectedGroupForSettings.value = group
  showSettingsDialog.value = true
}

const handleGroupUpdated = (group: Group) => {
  // 群组信息已更新，刷新store
  groupsStore.updateGroup(group)
}

const handleGroupDismissed = () => {
  showSettingsDialog.value = false
  selectedGroupForSettings.value = null
  // 刷新群组列表
  groupsStore.initGroups()
}

// 获取用户在群组中的角色
const getUserRole = (group: Group) => {
  return groupsStore.getUserRoleInGroup(group.id) || GroupRole.MEMBER
}

onMounted(() => {
  groupsStore.initGroups()
})
</script>
