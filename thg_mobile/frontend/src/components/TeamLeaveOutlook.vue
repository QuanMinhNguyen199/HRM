<script setup>
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { todayStr, addDays, fmtDateShort, fmtDate } from '@/lib/dates.js'
import { halfOff } from '@/lib/attendance.js'
import States from '@/components/States.vue'
import { ChevronDown } from '@/lib/icons.js'
import { computed } from 'vue'
const { data, loading, error, run } = useAsync(() => api.getTeamLeaveOutlook())
// Không ngày nào có người nghỉ: một dòng thay cho nhiều dòng "Không ai nghỉ" (16/12/2026).
const days = computed(() => data.value?.days ?? [])
const nobody = computed(() => days.value.every((d) => !d.people.length))
function dayLabel(date) {
  const today = todayStr()
  if (date === today) return `Hôm nay · ${fmtDate(date)}`
  if (date === addDays(today, 1)) return `Ngày mai · ${fmtDate(date)}`
  if (date === addDays(today, 2)) return `Ngày kia · ${fmtDate(date)}`
  return fmtDateShort(date)
}
const leaveLabel = (p) => p.leaves.map((l) => `${l.half ? halfOff(l.session) : 'Cả ngày'} · ${l.leaveType}`).join('; ')
</script>

<template>
  <section class="leave-outlook" aria-labelledby="leave-outlook-title">
    <h2 id="leave-outlook-title" class="section__title">Nghỉ phép sắp tới</h2>
    <States v-if="loading && !data" kind="loading" :rows="3" />
    <States v-else-if="error" kind="error" :error="error" @retry="run" />
    <p v-else-if="data && nobody" class="meta num leave-outlook__hint">{{ days.length }} ngày làm việc tới không ai nghỉ · chỉ tính đơn đã duyệt</p>
    <template v-else-if="data">
    <p class="meta num leave-outlook__hint">{{ days.length }} ngày làm việc tới · chỉ tính đơn đã duyệt</p>
    <div class="group">
      <template v-for="day in days" :key="day.date">
        <details v-if="day.people.length" class="leave-outlook__day" :open="day.date === todayStr()">
          <summary class="leave-outlook__summary"><ChevronDown :size="16" class="leave-outlook__chevron" aria-hidden="true" /><span>{{ dayLabel(day.date) }}</span><span class="meta">{{ day.people.length }} người nghỉ</span></summary>
          <ul class="leave-outlook__people" role="list">
            <li v-for="p in day.people" :key="p.id"><p class="leave-outlook__name">{{ p.name }}</p><p class="meta">{{ leaveLabel(p) }}</p></li>
          </ul>
        </details>
        <div v-else class="leave-outlook__day leave-outlook__summary"><span>{{ dayLabel(day.date) }}</span><span class="meta">Không ai nghỉ</span></div>
      </template>
    </div>
    </template>
  </section>
</template>

<style scoped>
.leave-outlook { margin-block: 8px 28px; }
.leave-outlook__hint { padding-inline: 4px; margin-block: -4px 8px; }
.leave-outlook__day + .leave-outlook__day { border-block-start: 1px solid var(--hairline); }
.leave-outlook__summary { min-block-size: var(--target-size); padding: 12px 16px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; }
summary.leave-outlook__summary { cursor: pointer; list-style: none; }
summary.leave-outlook__summary::-webkit-details-marker { display: none; }
.leave-outlook__chevron { flex: none; transform: rotate(-90deg); }
details[open] > summary .leave-outlook__chevron { transform: none; }
.leave-outlook__summary > span:first-of-type { flex: 1; }
.leave-outlook__people { list-style: none; padding: 0 16px 12px; margin: 0; display: grid; gap: 10px; }
.leave-outlook__name { font-weight: 600; }
</style>
