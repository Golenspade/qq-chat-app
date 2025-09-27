<template>
  <div :class="avatarClasses" :style="avatarStyles" @click="$emit('click')">
    <!-- 实际头像 -->
    <img
      v-if="src && !imageError"
      :src="src"
      :alt="alt"
      class="w-full h-full object-cover"
      @error="handleImageError"
      @load="handleImageLoad"
    />

    <!-- 首字母占位符 -->
    <div
      v-else
      class="w-full h-full flex items-center justify-center text-white font-medium"
      :style="{ backgroundColor: placeholderColor, fontSize: placeholderFontSize }"
    >
      {{ placeholder }}
    </div>

    <!-- 状态指示器 -->
    <div v-if="showStatus && status !== undefined" :class="statusClasses" :title="statusText" />

    <!-- 在线状态点 -->
    <div
      v-if="showOnline && isOnline"
      class="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 border-2 border-white rounded-full"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { UserStatus } from '@shared/types'

interface Props {
  src?: string
  alt?: string
  name?: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'
  shape?: 'circle' | 'square' | 'rounded'
  status?: UserStatus
  showStatus?: boolean
  showOnline?: boolean
  clickable?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  alt: '头像',
  name: '',
  size: 'md',
  shape: 'circle',
  showStatus: false,
  showOnline: false,
  clickable: false,
})

const emit = defineEmits<{
  click: []
}>()

const imageError = ref(false)

// 头像尺寸映射
const sizeMap = {
  xs: 'w-6 h-6',
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
  xl: 'w-16 h-16',
  '2xl': 'w-20 h-20',
}

// 形状映射
const shapeMap = {
  circle: 'rounded-full',
  square: 'rounded-none',
  rounded: 'rounded-lg',
}

// 头像样式类
const avatarClasses = computed(() => [
  'relative inline-block overflow-hidden bg-gray-300 flex-shrink-0',
  sizeMap[props.size],
  shapeMap[props.shape],
  {
    'cursor-pointer hover:opacity-80 transition-opacity': props.clickable,
  },
])

// 头像样式
const avatarStyles = computed(() => ({}))

// 首字母占位符
const placeholder = computed(() => {
  if (!props.name) return '?'

  // 提取中文姓名的最后一个字，或英文姓名的首字母
  const name = props.name.trim()
  if (/[\u4e00-\u9fa5]/.test(name)) {
    // 中文名取最后一个字
    return name.slice(-1)
  } else {
    // 英文名取首字母
    return name.charAt(0).toUpperCase()
  }
})

// 占位符颜色（基于名字生成）
const placeholderColor = computed(() => {
  if (!props.name) return '#9CA3AF'

  const colors = [
    '#EF4444',
    '#F97316',
    '#F59E0B',
    '#EAB308',
    '#84CC16',
    '#22C55E',
    '#10B981',
    '#14B8A6',
    '#06B6D4',
    '#0EA5E9',
    '#3B82F6',
    '#6366F1',
    '#8B5CF6',
    '#A855F7',
    '#D946EF',
    '#EC4899',
  ]

  let hash = 0
  for (let i = 0; i < props.name.length; i++) {
    hash = props.name.charCodeAt(i) + ((hash << 5) - hash)
  }

  return colors[Math.abs(hash) % colors.length]
})

// 占位符字体大小
const placeholderFontSize = computed(() => {
  const fontSizeMap = {
    xs: '10px',
    sm: '12px',
    md: '14px',
    lg: '16px',
    xl: '20px',
    '2xl': '24px',
  }
  return fontSizeMap[props.size]
})

// 是否在线
const isOnline = computed(() => {
  return props.status === UserStatus.ONLINE
})

// 状态指示器样式
const statusClasses = computed(() => {
  const baseClasses = 'absolute bottom-0 right-0 w-3 h-3 border-2 border-white rounded-full'

  switch (props.status) {
    case UserStatus.ONLINE:
      return `${baseClasses} bg-green-500`
    case UserStatus.BUSY:
      return `${baseClasses} bg-red-500`
    case UserStatus.AWAY:
      return `${baseClasses} bg-yellow-500`
    case UserStatus.OFFLINE:
    default:
      return `${baseClasses} bg-gray-400`
  }
})

// 状态文本
const statusText = computed(() => {
  switch (props.status) {
    case UserStatus.ONLINE:
      return '在线'
    case UserStatus.BUSY:
      return '忙碌'
    case UserStatus.AWAY:
      return '离开'
    case UserStatus.OFFLINE:
    default:
      return '离线'
  }
})

// 处理图片加载错误
const handleImageError = () => {
  imageError.value = true
}

// 处理图片加载成功
const handleImageLoad = () => {
  imageError.value = false
}
</script>

<style scoped>
/* 确保头像容器的宽高比 */
.avatar-container {
  aspect-ratio: 1;
}
</style>
