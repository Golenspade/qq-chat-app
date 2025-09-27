<template>
  <div
    class="flex items-center p-3 hover:bg-gray-50 cursor-pointer group rounded-lg"
    @click="$emit('click')"
    @contextmenu.prevent="showContextMenu = true"
  >
    <!-- 群组头像 -->
    <div
      class="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center text-white font-semibold text-lg"
    >
      {{ group.name.charAt(0).toUpperCase() }}
    </div>

    <!-- 群组信息 -->
    <div class="flex-1 ml-3 min-w-0">
      <div class="flex items-center justify-between">
        <h4 class="text-sm font-medium text-gray-900 truncate">
          {{ group.name }}
        </h4>
        <div class="flex items-center space-x-1 text-xs text-gray-500">
          <Users class="h-3 w-3" />
          <span>{{ memberCount }}</span>
        </div>
      </div>

      <p v-if="group.description" class="text-xs text-gray-500 truncate mt-1">
        {{ group.description }}
      </p>

      <div class="flex items-center justify-between mt-1">
        <div class="flex items-center space-x-2">
          <span
            v-if="userRole"
            class="text-xs px-2 py-1 rounded-full"
            :class="getRoleStyle(userRole)"
          >
            {{ getRoleText(userRole) }}
          </span>
        </div>

        <span class="text-xs text-gray-400">
          {{ formatDate(group.createdAt) }}
        </span>
      </div>
    </div>

    <!-- 操作按钮 -->
    <div class="opacity-0 group-hover:opacity-100 transition-opacity">
      <Button variant="ghost" size="icon" @click.stop="showContextMenu = true">
        <MoreVertical class="h-4 w-4" />
      </Button>
    </div>

    <!-- 右键菜单 -->
    <div v-if="showContextMenu" class="fixed inset-0 z-50" @click="showContextMenu = false">
      <div
        class="absolute bg-white rounded-lg shadow-lg border border-gray-200 py-2 min-w-[150px]"
        :style="{ top: menuPosition.y + 'px', left: menuPosition.x + 'px' }"
        @click.stop
      >
        <button
          class="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center space-x-2"
          @click="openGroupChat"
        >
          <MessageCircle class="h-4 w-4" />
          <span>打开群聊</span>
        </button>

        <button
          v-if="canInvite"
          class="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center space-x-2"
          @click="inviteMembers"
        >
          <UserPlus class="h-4 w-4" />
          <span>邀请成员</span>
        </button>

        <button
          v-if="canManage"
          class="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center space-x-2"
          @click="manageGroup"
        >
          <Settings class="h-4 w-4" />
          <span>群组设置</span>
        </button>

        <hr v-if="canLeave" class="my-1" />

        <button
          v-if="canLeave"
          class="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 text-red-600 flex items-center space-x-2"
          @click="leaveGroup"
        >
          <LogOut class="h-4 w-4" />
          <span>{{ isOwner ? '解散群组' : '退出群组' }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useGroupsStore } from '@/stores/groups'
import { useAuthStore } from '@/stores/auth'
import { Group, GroupRole } from '@shared/types'
import Button from '@/components/ui/Button.vue'
import { MoreVertical, MessageCircle, UserPlus, Settings, LogOut, Users } from 'lucide-vue-next'

// Props
const props = defineProps<{
  group: Group
}>()

// 事件
const emit = defineEmits<{
  click: []
  leave: [groupId: number]
  invite: [group: Group]
  manage: [group: Group]
}>()

const groupsStore = useGroupsStore()
const authStore = useAuthStore()

const showContextMenu = ref(false)
const menuPosition = ref({ x: 0, y: 0 })

// 计算属性
const memberCount = computed(() => props.group.members?.length || 0)

const userRole = computed(() => {
  return groupsStore.getUserRoleInGroup(props.group.id, authStore.user?.id)
})

const isOwner = computed(() => {
  return userRole.value === GroupRole.OWNER
})

const isAdmin = computed(() => {
  return userRole.value === GroupRole.OWNER || userRole.value === GroupRole.ADMIN
})

const canInvite = computed(() => {
  // 所有成员都可以邀请
  return !!userRole.value
})

const canManage = computed(() => {
  // 只有群主和管理员可以管理
  return isAdmin.value
})

const canLeave = computed(() => {
  // 所有成员都可以退出，但群主需要先转让或解散
  return !!userRole.value
})

// 方法
const getRoleStyle = (role: GroupRole) => {
  switch (role) {
    case GroupRole.OWNER:
      return 'bg-red-100 text-red-800'
    case GroupRole.ADMIN:
      return 'bg-blue-100 text-blue-800'
    default:
      return 'bg-gray-100 text-gray-800'
  }
}

const getRoleText = (role: GroupRole) => {
  switch (role) {
    case GroupRole.OWNER:
      return '群主'
    case GroupRole.ADMIN:
      return '管理员'
    default:
      return '成员'
  }
}

const formatDate = (dateString: string) => {
  const date = new Date(dateString)
  const now = new Date()
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))

  if (diffDays === 0) {
    return '今天'
  } else if (diffDays === 1) {
    return '昨天'
  } else if (diffDays < 7) {
    return `${diffDays}天前`
  } else {
    return date.toLocaleDateString()
  }
}

const openGroupChat = () => {
  showContextMenu.value = false
  emit('click')
}

const inviteMembers = () => {
  showContextMenu.value = false
  emit('invite', props.group)
}

const manageGroup = () => {
  showContextMenu.value = false
  emit('manage', props.group)
}

const leaveGroup = () => {
  showContextMenu.value = false
  emit('leave', props.group.id)
}

// 处理右键菜单位置
const handleContextMenu = (event: MouseEvent) => {
  menuPosition.value = {
    x: event.clientX,
    y: event.clientY,
  }
}

onMounted(() => {
  document.addEventListener('contextmenu', handleContextMenu)
})

onUnmounted(() => {
  document.removeEventListener('contextmenu', handleContextMenu)
})
</script>
