<template>
  <div class="space-y-3">
    <!-- 密码强度指示器 -->
    <div class="space-y-2">
      <div class="flex items-center justify-between">
        <span class="text-sm font-medium text-gray-700">密码强度</span>
        <span :class="strengthTextClasses" class="text-sm font-medium">
          {{ strengthText }}
        </span>
      </div>

      <!-- 强度条 -->
      <div class="w-full bg-gray-200 rounded-full h-2">
        <div
          :class="strengthBarClasses"
          class="h-2 rounded-full transition-all duration-300"
          :style="{ width: strengthPercentage + '%' }"
        />
      </div>
    </div>

    <!-- 要求检查列表 -->
    <div class="space-y-1">
      <div class="text-sm font-medium text-gray-700 mb-2">密码要求：</div>
      <div class="space-y-1">
        <div
          v-for="(requirement, key) in requirements"
          :key="key"
          class="flex items-center space-x-2 text-sm"
        >
          <CheckCircle v-if="requirement.met" class="w-4 h-4 text-green-500" />
          <XCircle v-else class="w-4 h-4 text-gray-400" />
          <span :class="requirement.met ? 'text-green-700' : 'text-gray-600'">
            {{ requirement.text }}
          </span>
        </div>
      </div>
    </div>

    <!-- 反馈信息 -->
    <div v-if="feedback.length > 0" class="space-y-1">
      <div class="text-sm font-medium text-gray-700">建议：</div>
      <ul class="text-sm text-gray-600 space-y-1">
        <li v-for="(item, index) in feedback" :key="index" class="flex items-start space-x-2">
          <div class="w-1 h-1 bg-gray-400 rounded-full mt-2 flex-shrink-0" />
          <span>{{ item }}</span>
        </li>
      </ul>
    </div>

    <!-- 密码生成建议 -->
    <div v-if="showSuggestion && suggestedPassword" class="mt-4 p-3 bg-blue-50 rounded-lg">
      <div class="text-sm font-medium text-blue-900 mb-2">密码建议：</div>
      <div class="flex items-center space-x-2">
        <code class="text-sm bg-white px-2 py-1 rounded border text-blue-800 font-mono">
          {{ suggestedPassword }}
        </code>
        <Button
          size="sm"
          variant="outline"
          @click="useSuggestedPassword"
          class="text-blue-600 border-blue-300 hover:bg-blue-100"
        >
          使用
        </Button>
        <Button size="sm" variant="ghost" @click="generateNewSuggestion" class="text-blue-600">
          <RefreshCw class="w-4 h-4" />
        </Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CheckCircle, XCircle, RefreshCw } from 'lucide-vue-next'
import { api } from '@/utils/api'
import { PasswordStrength } from '@shared/types'
import Button from '@/components/ui/Button.vue'

interface Props {
  password: string
  showSuggestion?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showSuggestion: false,
})

const emit = defineEmits<{
  'password-change': [password: string]
}>()

const strength = ref<PasswordStrength>({
  score: 0,
  level: 'weak',
  feedback: [],
  requirements: {
    length: false,
    lowercase: false,
    uppercase: false,
    numbers: false,
    symbols: false,
  },
})

const suggestedPassword = ref<string>('')

// 计算强度百分比
const strengthPercentage = computed(() => {
  return (strength.value.score / 4) * 100
})

// 强度文本
const strengthText = computed(() => {
  const levelMap = {
    weak: '弱',
    fair: '一般',
    good: '良好',
    strong: '强',
    'very-strong': '很强',
  }
  return levelMap[strength.value.level] || '弱'
})

// 强度文本样式
const strengthTextClasses = computed(() => {
  const classMap = {
    weak: 'text-red-600',
    fair: 'text-orange-600',
    good: 'text-yellow-600',
    strong: 'text-green-600',
    'very-strong': 'text-green-700',
  }
  return classMap[strength.value.level] || 'text-red-600'
})

// 强度条样式
const strengthBarClasses = computed(() => {
  const classMap = {
    weak: 'bg-red-500',
    fair: 'bg-orange-500',
    good: 'bg-yellow-500',
    strong: 'bg-green-500',
    'very-strong': 'bg-green-600',
  }
  return classMap[strength.value.level] || 'bg-red-500'
})

// 要求列表
const requirements = computed(() => {
  return [
    {
      text: '至少8个字符',
      met: strength.value.requirements.length,
    },
    {
      text: '包含小写字母',
      met: strength.value.requirements.lowercase,
    },
    {
      text: '包含大写字母',
      met: strength.value.requirements.uppercase,
    },
    {
      text: '包含数字',
      met: strength.value.requirements.numbers,
    },
    {
      text: '包含特殊字符',
      met: strength.value.requirements.symbols,
    },
  ]
})

// 反馈信息
const feedback = computed(() => {
  return strength.value.feedback.filter(item => !item.includes('密码强度'))
})

// 检查密码强度
const checkPasswordStrength = async (password: string) => {
  if (!password) {
    strength.value = {
      score: 0,
      level: 'weak',
      feedback: [],
      requirements: {
        length: false,
        lowercase: false,
        uppercase: false,
        numbers: false,
        symbols: false,
      },
    }
    return
  }

  try {
    const response = await api.post('/auth/check-password-strength', { password })
    if (response.success && response.data) {
      strength.value = response.data
    }
  } catch (error) {
    console.error('Password strength check error:', error)
  }
}

// 生成密码建议
const generatePasswordSuggestion = () => {
  // 简单的密码生成逻辑
  const adjectives = ['Quick', 'Bright', 'Happy', 'Swift', 'Smart', 'Cool', 'Warm', 'Fresh']
  const nouns = ['Tiger', 'Eagle', 'River', 'Mountain', 'Ocean', 'Forest', 'Star', 'Moon']
  const symbols = ['!', '@', '#', '$', '%', '&', '*']

  const adjective = adjectives[Math.floor(Math.random() * adjectives.length)]
  const noun = nouns[Math.floor(Math.random() * nouns.length)]
  const number = Math.floor(Math.random() * 100)
  const symbol = symbols[Math.floor(Math.random() * symbols.length)]

  suggestedPassword.value = `${adjective}${noun}${number}${symbol}`
}

// 使用建议的密码
const useSuggestedPassword = () => {
  emit('password-change', suggestedPassword.value)
}

// 生成新建议
const generateNewSuggestion = () => {
  generatePasswordSuggestion()
}

// 监听密码变化
watch(
  () => props.password,
  newPassword => {
    checkPasswordStrength(newPassword)
  },
  { immediate: true }
)

// 初始化时生成密码建议
if (props.showSuggestion) {
  generatePasswordSuggestion()
}
</script>
