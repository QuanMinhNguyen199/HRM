<script setup>
// Lương (15/12/2026): một danh sách theo kỳ lương, gộp phiếu xác nhận ngày công (tự phát hành ngày 25) và phiếu lương
// (hiện khi Phòng Nhân sự đã gửi email phiếu trên Frappe). Mở một kỳ: phiếu ngày công, rồi phiếu lương của kỳ đó.
// Kỳ chỉ có phiếu lương (trước khi có phiếu ngày công) mở thẳng phiếu lương. Đã ẩn mục "Chưa có trên app".
import { computed } from 'vue'
import { ChevronRight, FileText } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtNumber } from '@/lib/format.js'
import { WD_STATUS, monthLabel } from '@/lib/workdays.js'

const { data, error, loading, run } = useAsync(async () => {
  const [workdays, slips] = await Promise.all([api.listWorkdays(), api.listPayslips()])
  return { workdays, slips }
})
// Ghép theo tháng của ngày kết thúc kỳ.
const periods = computed(() => {
  const d = data.value
  if (!d) return []
  const map = {}
  for (const w of d.workdays) (map[w.to.slice(0, 7)] ??= { month: w.to.slice(0, 7) }).workday = w
  for (const s of d.slips) (map[s.to.slice(0, 7)] ??= { month: s.to.slice(0, 7) }).slip = s
  return Object.values(map).sort((a, b) => b.month.localeCompare(a.month))
})
const linkOf = (p) => (p.workday ? { name: 'workday', params: { id: p.workday.id } } : { name: 'payslip', params: { id: p.slip.id } })
const lineOf = (p) => [
  p.workday && `Công ${fmtNumber(p.workday.worked)}/${fmtNumber(p.workday.standard)}`,
  p.slip ? 'Có phiếu lương' : 'Chưa có phiếu lương',
].filter(Boolean).join(' · ')
</script>

<template>
  <AppBar title="Lương" :back="{ name: 'profile' }" />
  <main id="main" class="page">
    <States v-if="loading && !data" kind="loading" :rows="3" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
    <States
      v-else-if="data && !periods.length"
      :icon="FileText"
      title="Chưa có kỳ lương nào"
      text="Phiếu ngày công tự phát hành ngày 25 hằng tháng. Phiếu lương hiện sau khi Phòng Nhân sự gửi email."
    />
    <section v-else-if="data" aria-labelledby="ky-h">
      <h2 id="ky-h" class="visually-hidden">Các kỳ lương</h2>
      <div class="group">
        <RouterLink v-for="p in periods" :key="p.month" :to="linkOf(p)" class="item">
          <span class="row__icon" aria-hidden="true"><FileText :size="20" /></span>
          <span class="item__title">Kỳ lương tháng {{ monthLabel(p.month) }}</span>
          <StatusChip v-if="p.workday" :tone="WD_STATUS[p.workday.status].tone" :label="WD_STATUS[p.workday.status].label" />
          <ChevronRight v-else :size="20" class="row__chev item__end" aria-hidden="true" />
          <span class="item__line num">{{ lineOf(p) }}</span>
        </RouterLink>
      </div>
    </section>
  </main>
</template>
