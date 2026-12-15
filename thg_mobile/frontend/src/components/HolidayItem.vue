<script setup>
// Một kỳ nghỉ lễ (get_holidays): tên, ngày (hoặc khoảng ngày) và số ngày; kỳ sắp tới ghi còn bao nhiêu ngày.
import { computed } from 'vue'
import { Flag } from '@/lib/icons.js'
import { fmtDateShort, fmtRange, pd } from '@/lib/dates.js'

const props = defineProps({ period: { type: Object, required: true }, today: { type: String, required: true } })
const p = computed(() => props.period)
const past = computed(() => p.value.to < props.today)
const when = computed(() => (p.value.from === p.value.to
  ? `${fmtDateShort(p.value.from)}/${p.value.from.slice(0, 4)}`
  : fmtRange(p.value.from, p.value.to)) + ` · ${p.value.days} ngày`)
const left = computed(() => {
  if (past.value) return ''
  if (p.value.from <= props.today) return 'Đang nghỉ'
  const n = pd(props.today).until(pd(p.value.from)).days
  return n === 1 ? 'Ngày mai' : `Còn ${n} ngày`
})
</script>

<template>
  <div class="item holiday" :class="{ 'is-past': past }">
    <span class="row__icon" aria-hidden="true"><Flag :size="20" /></span>
    <span class="item__title">{{ p.name }}</span>
    <span v-if="left" class="item__end holiday__left num">{{ left }}</span>
    <span class="item__line num">{{ when }}</span>
  </div>
</template>

<style scoped>
.holiday__left { font-size: var(--fs-meta); line-height: var(--lh-meta); font-weight: 600; color: var(--text-2); white-space: nowrap; }
.holiday.is-past .item__title, .holiday.is-past .item__line { color: var(--text-3); }
.holiday.is-past .row__icon { opacity: 0.6; }
</style>
