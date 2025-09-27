<template>
  <div
    class="bg-white border border-gray-200 rounded-lg shadow-lg p-4 w-80 max-h-96 overflow-y-auto"
  >
    <!-- 分类标签 -->
    <div class="flex space-x-2 mb-4 border-b border-gray-100 pb-2">
      <button
        v-for="category in categories"
        :key="category.name"
        :class="[
          'px-3 py-1 rounded text-sm transition-colors',
          selectedCategory === category.name
            ? 'bg-blue-100 text-blue-600'
            : 'text-gray-600 hover:bg-gray-100',
        ]"
        @click="selectedCategory = category.name"
      >
        {{ category.label }}
      </button>
    </div>

    <!-- 表情网格 -->
    <div class="grid grid-cols-8 gap-2">
      <button
        v-for="emoji in currentEmojis"
        :key="emoji.char"
        class="w-8 h-8 flex items-center justify-center text-xl hover:bg-gray-100 rounded transition-colors"
        :title="emoji.name"
        @click="selectEmoji(emoji)"
      >
        {{ emoji.char }}
      </button>
    </div>

    <!-- 最近使用 -->
    <div v-if="recentEmojis.length > 0" class="mt-4 pt-4 border-t border-gray-100">
      <h4 class="text-sm text-gray-600 mb-2">最近使用</h4>
      <div class="grid grid-cols-8 gap-2">
        <button
          v-for="emoji in recentEmojis"
          :key="emoji.char"
          class="w-8 h-8 flex items-center justify-center text-xl hover:bg-gray-100 rounded transition-colors"
          :title="emoji.name"
          @click="selectEmoji(emoji)"
        >
          {{ emoji.char }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'

interface Emoji {
  char: string
  name: string
  category: string
}

interface EmojiCategory {
  name: string
  label: string
  emojis: Emoji[]
}

const emit = defineEmits<{
  select: [emoji: string]
}>()

const selectedCategory = ref('smileys')
const recentEmojis = ref<Emoji[]>([])

// 表情分类数据
const categories: EmojiCategory[] = [
  {
    name: 'smileys',
    label: '😀',
    emojis: [
      { char: '😀', name: '开心', category: 'smileys' },
      { char: '😃', name: '大笑', category: 'smileys' },
      { char: '😄', name: '笑眯眯', category: 'smileys' },
      { char: '😁', name: '咧嘴笑', category: 'smileys' },
      { char: '😆', name: '眯眼笑', category: 'smileys' },
      { char: '😅', name: '苦笑', category: 'smileys' },
      { char: '😂', name: '笑哭', category: 'smileys' },
      { char: '🤣', name: '捧腹大笑', category: 'smileys' },
      { char: '😊', name: '微笑', category: 'smileys' },
      { char: '😇', name: '天使', category: 'smileys' },
      { char: '🙂', name: '轻微笑', category: 'smileys' },
      { char: '🙃', name: '倒脸', category: 'smileys' },
      { char: '😉', name: '眨眼', category: 'smileys' },
      { char: '😌', name: '安心', category: 'smileys' },
      { char: '😍', name: '花痴', category: 'smileys' },
      { char: '🥰', name: '爱心眼', category: 'smileys' },
      { char: '😘', name: '飞吻', category: 'smileys' },
      { char: '😗', name: '亲吻', category: 'smileys' },
      { char: '😙', name: '微笑亲吻', category: 'smileys' },
      { char: '😚', name: '闭眼亲吻', category: 'smileys' },
      { char: '😋', name: '美味', category: 'smileys' },
      { char: '😛', name: '吐舌', category: 'smileys' },
      { char: '😝', name: '眯眼吐舌', category: 'smileys' },
      { char: '😜', name: '眨眼吐舌', category: 'smileys' },
      { char: '🤪', name: '疯狂', category: 'smileys' },
      { char: '🤨', name: '挑眉', category: 'smileys' },
      { char: '🧐', name: '单片眼镜', category: 'smileys' },
      { char: '🤓', name: '书呆子', category: 'smileys' },
      { char: '😎', name: '墨镜', category: 'smileys' },
      { char: '🤩', name: '星星眼', category: 'smileys' },
      { char: '🥳', name: '派对', category: 'smileys' },
      { char: '😏', name: '得意', category: 'smileys' },
    ],
  },
  {
    name: 'gestures',
    label: '👋',
    emojis: [
      { char: '👋', name: '挥手', category: 'gestures' },
      { char: '🤚', name: '举手背', category: 'gestures' },
      { char: '🖐️', name: '张开手', category: 'gestures' },
      { char: '✋', name: '举手', category: 'gestures' },
      { char: '🖖', name: '瓦肯礼', category: 'gestures' },
      { char: '👌', name: 'OK', category: 'gestures' },
      { char: '🤏', name: '捏', category: 'gestures' },
      { char: '✌️', name: '胜利', category: 'gestures' },
      { char: '🤞', name: '交叉手指', category: 'gestures' },
      { char: '🤟', name: '爱你', category: 'gestures' },
      { char: '🤘', name: '摇滚', category: 'gestures' },
      { char: '🤙', name: '打电话', category: 'gestures' },
      { char: '👈', name: '左指', category: 'gestures' },
      { char: '👉', name: '右指', category: 'gestures' },
      { char: '👆', name: '上指', category: 'gestures' },
      { char: '🖕', name: '中指', category: 'gestures' },
      { char: '👇', name: '下指', category: 'gestures' },
      { char: '☝️', name: '食指', category: 'gestures' },
      { char: '👍', name: '赞', category: 'gestures' },
      { char: '👎', name: '踩', category: 'gestures' },
      { char: '✊', name: '拳头', category: 'gestures' },
      { char: '👊', name: '碰拳', category: 'gestures' },
      { char: '🤛', name: '左拳', category: 'gestures' },
      { char: '🤜', name: '右拳', category: 'gestures' },
      { char: '👏', name: '鼓掌', category: 'gestures' },
      { char: '🙌', name: '举双手', category: 'gestures' },
      { char: '👐', name: '张开双手', category: 'gestures' },
      { char: '🤲', name: '捧手', category: 'gestures' },
      { char: '🤝', name: '握手', category: 'gestures' },
      { char: '🙏', name: '祈祷', category: 'gestures' },
    ],
  },
  {
    name: 'hearts',
    label: '❤️',
    emojis: [
      { char: '❤️', name: '红心', category: 'hearts' },
      { char: '🧡', name: '橙心', category: 'hearts' },
      { char: '💛', name: '黄心', category: 'hearts' },
      { char: '💚', name: '绿心', category: 'hearts' },
      { char: '💙', name: '蓝心', category: 'hearts' },
      { char: '💜', name: '紫心', category: 'hearts' },
      { char: '🖤', name: '黑心', category: 'hearts' },
      { char: '🤍', name: '白心', category: 'hearts' },
      { char: '🤎', name: '棕心', category: 'hearts' },
      { char: '💔', name: '心碎', category: 'hearts' },
      { char: '❣️', name: '心叹号', category: 'hearts' },
      { char: '💕', name: '两颗心', category: 'hearts' },
      { char: '💞', name: '旋转心', category: 'hearts' },
      { char: '💓', name: '心跳', category: 'hearts' },
      { char: '💗', name: '成长心', category: 'hearts' },
      { char: '💖', name: '闪亮心', category: 'hearts' },
      { char: '💘', name: '丘比特箭', category: 'hearts' },
      { char: '💝', name: '心礼物', category: 'hearts' },
      { char: '💟', name: '心装饰', category: 'hearts' },
    ],
  },
  {
    name: 'animals',
    label: '🐶',
    emojis: [
      { char: '🐶', name: '狗脸', category: 'animals' },
      { char: '🐱', name: '猫脸', category: 'animals' },
      { char: '🐭', name: '鼠脸', category: 'animals' },
      { char: '🐹', name: '仓鼠脸', category: 'animals' },
      { char: '🐰', name: '兔脸', category: 'animals' },
      { char: '🦊', name: '狐狸脸', category: 'animals' },
      { char: '🐻', name: '熊脸', category: 'animals' },
      { char: '🐼', name: '熊猫脸', category: 'animals' },
      { char: '🐨', name: '考拉脸', category: 'animals' },
      { char: '🐯', name: '老虎脸', category: 'animals' },
      { char: '🦁', name: '狮子脸', category: 'animals' },
      { char: '🐮', name: '牛脸', category: 'animals' },
      { char: '🐷', name: '猪脸', category: 'animals' },
      { char: '🐽', name: '猪鼻', category: 'animals' },
      { char: '🐸', name: '青蛙脸', category: 'animals' },
      { char: '🐵', name: '猴脸', category: 'animals' },
      { char: '🙈', name: '非礼勿视', category: 'animals' },
      { char: '🙉', name: '非礼勿听', category: 'animals' },
      { char: '🙊', name: '非礼勿言', category: 'animals' },
      { char: '🐒', name: '猴子', category: 'animals' },
      { char: '🐔', name: '鸡', category: 'animals' },
      { char: '🐧', name: '企鹅', category: 'animals' },
      { char: '🐦', name: '鸟', category: 'animals' },
      { char: '🐤', name: '小鸡', category: 'animals' },
      { char: '🐣', name: '破壳小鸡', category: 'animals' },
      { char: '🐥', name: '小鸭', category: 'animals' },
      { char: '🦆', name: '鸭子', category: 'animals' },
      { char: '🦅', name: '老鹰', category: 'animals' },
      { char: '🦉', name: '猫头鹰', category: 'animals' },
      { char: '🦇', name: '蝙蝠', category: 'animals' },
    ],
  },
]

// 当前分类的表情
const currentEmojis = computed(() => {
  const category = categories.find(cat => cat.name === selectedCategory.value)
  return category?.emojis || []
})

// 选择表情
const selectEmoji = (emoji: Emoji) => {
  // 添加到最近使用
  const existingIndex = recentEmojis.value.findIndex(e => e.char === emoji.char)
  if (existingIndex > -1) {
    recentEmojis.value.splice(existingIndex, 1)
  }
  recentEmojis.value.unshift(emoji)

  // 限制最近使用的数量
  if (recentEmojis.value.length > 16) {
    recentEmojis.value = recentEmojis.value.slice(0, 16)
  }

  // 保存到本地存储
  localStorage.setItem('recent-emojis', JSON.stringify(recentEmojis.value))

  // 发送选择事件
  emit('select', emoji.char)
}

// 加载最近使用的表情
onMounted(() => {
  const saved = localStorage.getItem('recent-emojis')
  if (saved) {
    try {
      recentEmojis.value = JSON.parse(saved)
    } catch (error) {
      console.error('Failed to load recent emojis:', error)
    }
  }
})
</script>
