<script setup>
// Quản lý → Ngày công (15/12/2026): phiếu xác nhận ngày công tự phát hành từ ngày 25 (job trên server), không có nút
// phát hành. Kế toán (hoặc người có quyền chấm công toàn công ty) chọn kỳ để theo dõi ai đã xác nhận, ai báo sai; phiếu
// báo sai lên đầu kèm nội dung, mở phiếu để Tổng hợp lại sau khi sửa dữ liệu.
import { computed, watch } from 'vue'
import { ChevronRight, ClipboardCheck } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { useQueryState } from '@/composables/useQueryState.js'
import { fmtDate } from '@/lib/dates.js'
import { fmtNumber, initials } from '@/lib/format.js'
import { WD_STATUS, monthLabel } from '@/lib/workdays.js'

const periods = useAsync(() => api.listWorkdayPeriods())
// Các kỳ đã có phiếu, cộng kỳ vừa kết thúc (phòng khi job chưa chạy).
const months = computed(() => {
  const p = periods.data.value
  if (!p) return []
  const list = p.periods.map((x) => x.month)
  if (!list.includes(p.latestClosed)) list.push(p.latestClosed)
  return list.sort((a, b) => b.localeCompare(a))
})
const month = useQueryState('ky', () => months.value, () => months.value[0] ?? '')
const period = useAsync(() => (month.value ? api.getWorkdayPeriod(month.value) : null), { immediate: false })
watch(month, (m) => m && period.run(), { immediate: true })

const rows = computed(() => period.data.value?.rows ?? [])
const count = (st) => rows.value.filter((r) => r.status === st).length
const GROUPS = [
  { key: 'disputed', title: 'Báo sai' },
  { key: 'pending', title: 'Chờ xác nhận' },
  { key: 'confirmed', title: 'Đã xác nhận' },
]
const groups = computed(() => GROUPS.map((g) => ({ ...g, rows: rows.value.filter((r) => r.status === g.key) })).filter((g) => g.rows.length))
const summary = computed(() => [
  count('disputed') && { key: true, text: `${count('disputed')} báo sai` },
  count('pending') && { text: `${count('pending')} chờ xác nhận` },
  count('confirmed') && { text: `${count('confirmed')} đã xác nhận` },
].filter(Boolean))
</script>

<template>
  <AppBar title="Ngày công" :back="{ name: 'manage' }" />
  <main id="main" class="page">
    <States v-if="periods.loading.value && !periods.data.value" kind="loading" />
    <States v-else-if="periods.error.value && !periods.data.value" kind="error" :error="periods.error.value" @retry="periods.run" />
    <template v-else-if="periods.data.value">
      <div class="field pick">
        <label class="field__label" for="ky">Kỳ lương</label>
        <select id="ky" v-model="month" class="select num">
          <option v-for="m in months" :key="m" :value="m">Tháng {{ monthLabel(m) }}</option>
        </select>
        <span v-if="period.data.value" class="field__hint num">
          Từ {{ fmtDate(period.data.value.from) }} đến hết {{ fmtDate(period.data.value.to) }}. Phiếu tự phát hành ngày 25, kỳ tới vào {{ fmtDate(periods.data.value.nextPublish) }}.
        </span>
      </div>

      <States v-if="period.loading.value && !period.data.value" kind="loading" :rows="3" />
      <States v-else-if="period.error.value && !period.data.value" kind="error" :error="period.error.value" @retry="period.run" />
      <States
        v-else-if="period.data.value && !rows.length"
        :icon="ClipboardCheck"
        title="Kỳ này chưa có phiếu"
        text="Phiếu tự phát hành lúc 00:30 ngày 25, tổng hợp từ bảng công và đơn nghỉ đã duyệt. Mỗi người nhận thông báo để xác nhận hoặc báo sai."
      />
      <template v-else-if="rows.length">
        <p class="meta num chips-meta"><template v-for="(m, i) in summary" :key="i"><template v-if="i"> · </template><strong v-if="m.key">{{ m.text }}</strong><template v-else>{{ m.text }}</template></template></p>
        <section v-for="g in groups" :key="g.key" class="grp" :aria-labelledby="`g-${g.key}`">
          <h2 :id="`g-${g.key}`" class="grp__title">{{ g.title }}</h2>
          <div class="group">
            <RouterLink v-for="r in g.rows" :key="r.id" :to="{ name: 'workday', params: { id: r.id } }" class="item">
              <span class="avatar" aria-hidden="true">{{ initials(r.employee.name) }}</span>
              <span class="item__title">{{ r.employee.name }}</span>
              <StatusChip v-if="g.key === 'disputed'" :tone="WD_STATUS.disputed.tone" :label="WD_STATUS.disputed.label" />
              <ChevronRight v-else :size="20" class="row__chev item__end" aria-hidden="true" />
              <span class="item__line num">Công {{ fmtNumber(r.worked) }}/{{ fmtNumber(r.standard) }}<template v-if="r.leave"> · nghỉ {{ fmtNumber(r.leave) }} ngày</template><template v-if="r.employee.department"> · {{ r.employee.department }}</template></span>
              <span v-if="r.note" class="item__meta note">{{ r.note }}</span>
            </RouterLink>
          </div>
        </section>
      </template>
    </template>
  </main>
</template>

<style scoped>
.pick { margin-block-end: 16px; }
.grp + .grp { margin-block-start: 20px; }
.grp__title { font-size: var(--fs-group); line-height: var(--lh-group); font-weight: 600; padding-inline: 4px; margin-block-end: 8px; }
.note { color: var(--ink); white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
