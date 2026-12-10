<script setup>
// Trạng thái đơn: chấm màu + chữ. Chữ luôn có nên không chỉ dựa vào màu.
import { computed } from 'vue'
import { STATUS } from '@/lib/requests.js'

const props = defineProps({
  status: { type: String, default: '' },
  tone: { type: String, default: '' },
  label: { type: String, default: '' },
})
const conf = computed(() => {
  const s = STATUS[props.status]
  return { tone: props.tone || s?.tone || 'neutral', label: props.label || s?.label || props.status }
})
</script>

<template>
  <span class="chip" :class="`chip--${conf.tone}`">{{ conf.label }}</span>
</template>
