<script setup>
import { computed } from 'vue'
import { formatOutingSeconds, outingSeconds, OUTING_LIMIT_SECONDS } from '@/lib/outings.js'
const props = defineProps({ row: { type: Object, required: true }, now: { type: String, required: true }, dense: Boolean })
const seconds = computed(() => outingSeconds(props.row, props.now))
const over = computed(() => props.row.kind === 'personal' && seconds.value > OUTING_LIMIT_SECONDS)
</script>

<template>
  <div class="outing-timer" :class="{ 'outing-timer--over': over, 'outing-timer--dense': dense }">
    <div class="outing-timer__line">
      <span class="outing-timer__value num" role="timer" aria-live="off" :aria-label="`${row.end ? 'Tổng thời gian' : 'Đang ra ngoài'}: ${Math.floor(seconds / 60)} phút ${seconds % 60} giây`">{{ formatOutingSeconds(seconds) }}</span>
      <span v-if="row.kind === 'personal' || !dense" class="outing-timer__limit">{{ row.kind === 'personal' ? 'Tối đa 20 phút' : 'Việc công ty · Không tính ngưỡng 20 phút' }}</span>
    </div>
    <p v-if="over" class="outing-timer__over num">Vượt ngưỡng {{ formatOutingSeconds(seconds - OUTING_LIMIT_SECONDS) }}</p>
  </div>
</template>

<style scoped>
.outing-timer { display: grid; gap: 4px; }
.outing-timer__line { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 12px; }
.outing-timer__value { font-size: var(--fs-stat); line-height: var(--lh-stat); font-weight: 600; }
.outing-timer__limit { color: var(--text-2); font-size: var(--fs-meta); }
.outing-timer--over, .outing-timer--over .outing-timer__limit { color: var(--rejected-text); }
.outing-timer__over { font-size: var(--fs-meta); font-weight: 600; }
.outing-timer--dense .outing-timer__value { font-size: var(--fs-body); line-height: var(--lh-body); }
</style>
