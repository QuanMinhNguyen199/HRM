<script setup>
// Một kỳ nghỉ lễ (get_holidays): tên, ngày (hoặc khoảng ngày) và số ngày; kỳ sắp tới ghi còn bao nhiêu ngày.
import { computed } from 'vue'
import { Flag } from '@/lib/icons.js'
import { fmtDateShort, fmtRange, pd } from '@/lib/dates.js'

const props = defineProps({ period: { type: Object, required: true }, today: { type: String, required: true } })
const past = computed(() => props.period.to < props.today)
const when = computed(() => {
  const { from, to, days } = props.period
  return `${from === to ? `${fmtDateShort(from)}/${from.slice(0, 4)}` : fmtRange(from, to)} · ${days} ngày`
})
const left = computed(() => {
  const { from } = props.period
  if (past.value) return ''
  if (from <= props.today) return 'Đang nghỉ'
  const n = pd(props.today).until(pd(from)).days
  return n === 1 ? 'Ngày mai' : `Còn ${n} ngày`
})
</script>

<template>
  <div class="item holiday" :class="{ 'is-past': past }">
    <span class="row__icon" aria-hidden="true"><Flag :size="20" /></span>
    <span class="item__title">{{ period.name }}</span>
    <span v-if="left" class="item__end holiday__left num">{{ left }}</span>
    <span class="item__line num">{{ when }}</span>
  </div>
</template>

<style scoped>
.holiday__left { font-size: var(--fs-meta); line-height: var(--lh-meta); font-weight: 600; color: var(--text-2); white-space: nowrap; }
.holiday.is-past .item__title, .holiday.is-past .item__line { color: var(--text-3); }
.holiday.is-past .row__icon { opacity: 0.6; }
</style>
