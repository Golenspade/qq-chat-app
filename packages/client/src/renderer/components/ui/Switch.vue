<template>
  <button
    :class="switchClasses"
    :disabled="disabled"
    @click="toggle"
    type="button"
    role="switch"
    :aria-checked="modelValue"
  >
    <span
      :class="thumbClasses"
      class="pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform ring-0 transition ease-in-out duration-200"
    />
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  modelValue: boolean
  disabled?: boolean
  size?: 'sm' | 'md' | 'lg'
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  size: 'md',
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const toggle = () => {
  if (!props.disabled) {
    emit('update:modelValue', !props.modelValue)
  }
}

const switchClasses = computed(() => {
  const baseClasses =
    'relative inline-flex flex-shrink-0 border-2 border-transparent rounded-full cursor-pointer transition-colors ease-in-out duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500'

  const sizeClasses = {
    sm: 'h-5 w-9',
    md: 'h-6 w-11',
    lg: 'h-7 w-14',
  }

  const stateClasses = props.modelValue ? 'bg-blue-600' : 'bg-gray-200'

  const disabledClasses = props.disabled ? 'opacity-50 cursor-not-allowed' : ''

  return [baseClasses, sizeClasses[props.size], stateClasses, disabledClasses]
    .filter(Boolean)
    .join(' ')
})

const thumbClasses = computed(() => {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-5 w-5',
    lg: 'h-6 w-6',
  }

  const positionClasses = props.modelValue
    ? {
        sm: 'translate-x-4',
        md: 'translate-x-5',
        lg: 'translate-x-7',
      }[props.size]
    : 'translate-x-0'

  return [sizeClasses[props.size], positionClasses].filter(Boolean).join(' ')
})
</script>
