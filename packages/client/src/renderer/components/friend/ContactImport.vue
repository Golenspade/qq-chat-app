<template>
  <div class="space-y-6">
    <div>
      <h3 class="text-lg font-medium text-gray-900 mb-2">导入联系人</h3>
      <p class="text-sm text-gray-500">
        导入您的联系人，系统会自动匹配已注册的用户并推荐添加为好友
      </p>
    </div>

    <!-- 手动添加联系人 -->
    <div class="border border-gray-200 rounded-lg p-4">
      <h4 class="font-medium text-gray-900 mb-3">手动添加联系人</h4>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div>
          <Label for="contactName">姓名 *</Label>
          <Input
            id="contactName"
            v-model="newContact.name"
            placeholder="请输入联系人姓名"
            class="mt-1"
          />
        </div>
        <div>
          <Label for="contactPhone">手机号</Label>
          <Input
            id="contactPhone"
            v-model="newContact.phone"
            placeholder="请输入手机号"
            class="mt-1"
          />
        </div>
        <div>
          <Label for="contactEmail">邮箱</Label>
          <Input
            id="contactEmail"
            v-model="newContact.email"
            type="email"
            placeholder="请输入邮箱地址"
            class="mt-1"
          />
        </div>
        <div>
          <Label for="contactQq">QQ号</Label>
          <Input id="contactQq" v-model="newContact.qq" placeholder="请输入QQ号" class="mt-1" />
        </div>
      </div>

      <Button @click="addContact" :disabled="!canAddContact || isLoading" size="sm">
        <Plus class="w-4 h-4 mr-2" />
        添加联系人
      </Button>
    </div>

    <!-- 批量导入 -->
    <div class="border border-gray-200 rounded-lg p-4">
      <h4 class="font-medium text-gray-900 mb-3">批量导入</h4>

      <div class="space-y-3">
        <div>
          <Label for="contactsText">联系人列表</Label>
          <textarea
            id="contactsText"
            v-model="contactsText"
            rows="6"
            class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            placeholder="请按以下格式输入联系人信息，每行一个：
张三,13800138000,zhangsan@example.com,123456789
李四,13900139000,lisi@example.com
王五,14000140000,,987654321"
          />
          <p class="text-xs text-gray-500 mt-1">
            格式：姓名,手机号,邮箱,QQ号（用逗号分隔，邮箱和QQ号可选）
          </p>
        </div>

        <Button
          @click="importContacts"
          :disabled="!contactsText.trim() || isLoading"
          :loading="isLoading"
        >
          <Upload class="w-4 h-4 mr-2" />
          导入联系人
        </Button>
      </div>
    </div>

    <!-- 已导入的联系人 -->
    <div v-if="contacts.length > 0" class="space-y-3">
      <div class="flex items-center justify-between">
        <h4 class="font-medium text-gray-900">已导入联系人 ({{ contacts.length }})</h4>
        <div class="flex space-x-2">
          <Button variant="outline" size="sm" @click="showRegisteredOnly = !showRegisteredOnly">
            {{ showRegisteredOnly ? '显示全部' : '仅显示已注册' }}
          </Button>
          <Button variant="outline" size="sm" @click="loadContacts" :disabled="isLoading">
            <RefreshCw class="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div class="space-y-2 max-h-96 overflow-y-auto">
        <div
          v-for="contact in filteredContacts"
          :key="contact.id"
          class="flex items-center justify-between p-3 bg-white border border-gray-200 rounded-lg"
        >
          <div class="flex items-center space-x-3">
            <Avatar
              v-if="contact.registeredUser"
              :src="contact.registeredUser.avatar"
              :name="contact.registeredUser.nickname"
              size="md"
              :status="contact.registeredUser.status"
              show-status
            />
            <div class="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center" v-else>
              <User class="w-5 h-5 text-gray-500" />
            </div>

            <div>
              <div class="flex items-center space-x-2">
                <span class="font-medium text-gray-900">{{ contact.contactName }}</span>
                <span
                  v-if="contact.isRegistered"
                  class="px-2 py-1 text-xs bg-green-100 text-green-800 rounded-full"
                >
                  已注册
                </span>
              </div>
              <div class="text-sm text-gray-500 space-x-2">
                <span v-if="contact.contactPhone">{{ contact.contactPhone }}</span>
                <span v-if="contact.contactEmail">{{ contact.contactEmail }}</span>
                <span v-if="contact.contactQq">QQ: {{ contact.contactQq }}</span>
              </div>
            </div>
          </div>

          <div class="flex space-x-2">
            <Button
              v-if="contact.isRegistered && contact.registeredUser"
              size="sm"
              @click="sendFriendRequest(contact.registeredUser)"
            >
              <UserPlus class="w-4 h-4 mr-1" />
              添加好友
            </Button>
            <Button variant="outline" size="sm" @click="deleteContact(contact)">
              <Trash2 class="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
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
import { socketService } from '@/utils/socket'
import { UserContact, User } from '@shared/types'
import Avatar from '@/components/ui/Avatar.vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import { Plus, Upload, RefreshCw, User, UserPlus, Trash2 } from 'lucide-vue-next'

const newContact = ref({
  name: '',
  phone: '',
  email: '',
  qq: '',
})

const contactsText = ref('')
const contacts = ref<UserContact[]>([])
const showRegisteredOnly = ref(false)
const isLoading = ref(false)
const error = ref<string | null>(null)
const success = ref<string | null>(null)

const canAddContact = computed(() => {
  return newContact.value.name.trim().length > 0
})

const filteredContacts = computed(() => {
  if (showRegisteredOnly.value) {
    return contacts.value.filter(contact => contact.isRegistered)
  }
  return contacts.value
})

// 清除提示信息
const clearMessages = () => {
  error.value = null
  success.value = null
}

// 添加单个联系人
const addContact = async () => {
  if (!canAddContact.value) return

  clearMessages()

  try {
    const response = await api.post('/friends/contacts/import', {
      contacts: [newContact.value],
    })

    if (response.success) {
      success.value = '联系人添加成功'
      newContact.value = { name: '', phone: '', email: '', qq: '' }
      loadContacts()
    } else {
      error.value = response.error || '添加失败'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '添加失败'
  }
}

// 批量导入联系人
const importContacts = async () => {
  if (!contactsText.value.trim()) return

  clearMessages()

  try {
    isLoading.value = true

    // 解析联系人文本
    const lines = contactsText.value.trim().split('\n')
    const contactsToImport = []

    for (const line of lines) {
      const parts = line.split(',').map(part => part.trim())
      if (parts.length >= 1 && parts[0]) {
        contactsToImport.push({
          name: parts[0],
          phone: parts[1] || undefined,
          email: parts[2] || undefined,
          qq: parts[3] || undefined,
        })
      }
    }

    if (contactsToImport.length === 0) {
      error.value = '没有有效的联系人数据'
      return
    }

    const response = await api.post('/friends/contacts/import', {
      contacts: contactsToImport,
    })

    if (response.success) {
      success.value = response.message || `成功导入 ${contactsToImport.length} 个联系人`
      contactsText.value = ''
      loadContacts()
    } else {
      error.value = response.error || '导入失败'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '导入失败'
  } finally {
    isLoading.value = false
  }
}

// 加载联系人列表
const loadContacts = async () => {
  try {
    const response = await api.get('/friends/contacts')

    if (response.success) {
      contacts.value = response.data || []
    } else {
      error.value = response.error || '加载联系人失败'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载联系人失败'
  }
}

// 发送好友申请
const sendFriendRequest = async (user: User) => {
  try {
    const response = await api.post('/friends/request', {
      friendId: user.id,
      message: '通过联系人导入添加您为好友',
    })

    if (response.success) {
      socketService.sendFriendRequest(user.id, '通过联系人导入添加您为好友')
      success.value = `已向 ${user.nickname} 发送好友申请`
    } else {
      error.value = response.error || '发送好友申请失败'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '发送好友申请失败'
  }
}

// 删除联系人
const deleteContact = async (contact: UserContact) => {
  try {
    const response = await api.delete(`/friends/contacts/${contact.id}`)

    if (response.success) {
      contacts.value = contacts.value.filter(c => c.id !== contact.id)
      success.value = '联系人已删除'
    } else {
      error.value = response.error || '删除失败'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '删除失败'
  }
}

onMounted(() => {
  loadContacts()
})
</script>
