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
const GROUPS = [
  { key: 'disputed', title: 'Báo sai' },
  { key: 'pending', title: 'Chờ xác nhận' },
  { key: 'confirmed', title: 'Đã xác nhận' },
]
const groups = computed(() => GROUPS.map((g) => ({ ...g, rows: rows.value.filter((r) => r.status === g.key) })).filter((g) => g.rows.length))
// Số phiếu của nhóm nằm cạnh tiêu đề nhóm (16/12/2026), không còn dòng tóm tắt riêng lặp lại tên nhóm.
// Công chỉ ghi khi chưa đủ công chuẩn; đủ công thì dòng không nhắc.
const workLine = (r) => [
  r.worked !== r.standard && `Công ${fmtNumber(r.worked)}/${fmtNumber(r.standard)}`,
  r.leave && `nghỉ ${fmtNumber(r.leave)} ngày`,
  r.employee.department,
].filter(Boolean).join(' · ')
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
      </div>

      <States v-if="period.loading.value && !period.data.value" kind="loading" :rows="3" />
      <States v-else-if="period.error.value && !period.data.value" kind="error" :error="period.error.value" @retry="period.run" />
      <States
        v-else-if="period.data.value && !rows.length"
        :icon="ClipboardCheck"
        title="Kỳ này chưa có phiếu"
        text="Phiếu tự phát hành lúc 00:30 ngày 25 từ bảng công và đơn nghỉ đã duyệt, rồi báo mỗi người xác nhận hoặc báo sai."
      />
      <template v-else-if="rows.length">
        <section v-for="g in groups" :key="g.key" class="grp" :aria-labelledby="`g-${g.key}`">
          <h2 :id="`g-${g.key}`" class="grp__title grp__title--count">{{ g.title }} <span class="meta num">{{ g.rows.length }} phiếu</span></h2>
          <div class="group">
            <RouterLink v-for="r in g.rows" :key="r.id" :to="{ name: 'workday', params: { id: r.id } }" class="item">
              <span class="avatar" aria-hidden="true">{{ initials(r.employee.name) }}</span>
              <span class="item__title">{{ r.employee.name }}</span>
              <StatusChip v-if="g.key === 'disputed'" :tone="WD_STATUS.disputed.tone" :label="WD_STATUS.disputed.label" />
              <ChevronRight v-else :size="20" class="row__chev item__end" aria-hidden="true" />
              <span v-if="workLine(r)" class="item__line num">{{ workLine(r) }}</span>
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
.grp__title--count { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.note { color: var(--ink); white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
