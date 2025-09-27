<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50"
    @click="$emit('close')"
  >
    <Card class="w-full max-w-md p-6" @click.stop>
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-xl font-semibold">创建群组</h2>
        <Button variant="ghost" size="icon" @click="$emit('close')">
          <X class="h-4 w-4" />
        </Button>
      </div>

      <form @submit.prevent="handleSubmit" class="space-y-4">
        <!-- 群组名称 -->
        <div>
          <Label for="name">群组名称 *</Label>
          <Input
            id="name"
            v-model="form.name"
            placeholder="请输入群组名称"
            required
            :disabled="isLoading"
            class="mt-1"
          />
          <p class="text-xs text-gray-500 mt-1">1-100个字符</p>
        </div>

        <!-- 群组描述 -->
        <div>
          <Label for="description">群组描述</Label>
          <textarea
            id="description"
            v-model="form.description"
            placeholder="请输入群组描述（可选）"
            rows="3"
            :disabled="isLoading"
            class="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
          />
          <p class="text-xs text-gray-500 mt-1">最多200个字符</p>
        </div>

        <!-- 群组头像 -->
        <div>
          <Label>群组头像</Label>
          <div class="mt-2 flex items-center space-x-4">
            <!-- 头像预览 -->
            <div class="w-16 h-16 rounded-lg overflow-hidden flex-shrink-0">
              <img
                v-if="avatarPreview || form.avatar"
                :src="avatarPreview || form.avatar"
                alt="群组头像"
                class="w-full h-full object-cover"
              />
              <div
                v-else
                class="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-semibold text-xl"
              >
                {{ form.name ? form.name.charAt(0).toUpperCase() : 'G' }}
              </div>
            </div>

            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                @click="selectAvatar"
                :disabled="isLoading || isUploadingAvatar"
                :loading="isUploadingAvatar"
              >
                {{ isUploadingAvatar ? '上传中...' : '选择头像' }}
              </Button>
              <p class="text-xs text-gray-500 mt-1">支持 JPG、PNG 格式，最大5MB</p>
            </div>
          </div>
          <input
            ref="avatarInput"
            type="file"
            accept="image/*"
            class="hidden"
            @change="handleAvatarSelect"
          />
        </div>

        <!-- 错误信息 -->
        <div v-if="error" class="text-sm text-red-600 bg-red-50 p-3 rounded-md">
          {{ error }}
        </div>

        <!-- 操作按钮 -->
        <div class="flex justify-end space-x-2 pt-4">
          <Button type="button" variant="outline" @click="$emit('close')" :disabled="isLoading">
            取消
          </Button>
          <Button type="submit" :disabled="!isFormValid || isLoading">
            {{ isLoading ? '创建中...' : '创建群组' }}
          </Button>
        </div>
      </form>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useGroupsStore } from '@/stores/groups'
import { useToast } from '@/composables/useToast'
import { api } from '@/utils/api'
import { Group } from '@shared/types'
import Card from '@/components/ui/Card.vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import { X } from 'lucide-vue-next'

// 事件
const emit = defineEmits<{
  close: []
  created: [group: Group]
}>()

const groupsStore = useGroupsStore()
const { error: showError, success: showSuccess } = useToast()

const form = ref({
  name: '',
  description: '',
  avatar: '',
})

const isLoading = ref(false)
const error = ref<string | null>(null)
const avatarInput = ref<HTMLInputElement>()
const avatarPreview = ref<string>('')
const isUploadingAvatar = ref(false)

// 计算属性
const isFormValid = computed(() => {
  return (
    form.value.name.trim().length > 0 &&
    form.value.name.trim().length <= 100 &&
    form.value.description.length <= 200
  )
})

// 方法
const selectAvatar = () => {
  avatarInput.value?.click()
}

const handleAvatarSelect = async (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]

  if (!file) return

  // 验证文件类型
  if (!file.type.startsWith('image/')) {
    showError('请选择图片文件')
    target.value = ''
    return
  }

  // 验证文件大小 (5MB)
  if (file.size > 5 * 1024 * 1024) {
    showError('图片大小不能超过5MB')
    target.value = ''
    return
  }

  try {
    isUploadingAvatar.value = true

    // 创建预览
    const reader = new FileReader()
    reader.onload = e => {
      avatarPreview.value = e.target?.result as string
    }
    reader.readAsDataURL(file)

    // 上传文件
    const response = await api.uploadAvatar(file)

    if (response.success && response.data?.url) {
      form.value.avatar = response.data.url
      showSuccess('头像上传成功')
    } else {
      showError(response.error || '头像上传失败')
      avatarPreview.value = ''
    }
  } catch (error) {
    console.error('Avatar upload error:', error)
    showError('头像上传失败，请重试')
    avatarPreview.value = ''
  } finally {
    isUploadingAvatar.value = false
    target.value = '' // 清空input，允许选择同一文件
  }
}

const handleSubmit = async () => {
  if (!isFormValid.value) return

  try {
    isLoading.value = true
    error.value = null

    const group = await groupsStore.createGroup({
      name: form.value.name.trim(),
      description: form.value.description.trim() || undefined,
      avatar: form.value.avatar || undefined,
    })

    if (group) {
      emit('created', group)
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '创建群组失败'
  } finally {
    isLoading.value = false
  }
}
</script>
