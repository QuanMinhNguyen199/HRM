<script setup>
import { computed } from 'vue'
import { Clock } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDateShort, todayStr, minutesBetween } from '@/lib/dates.js'
import { fmtDuration } from '@/lib/format.js'

const { data, error, loading, run } = useAsync(() => api.getAttendance())

const STATUS = {
  present: { label: 'Đủ công', tone: 'approved' },
  late: { label: 'Đi muộn', tone: 'warning' }, // không dùng màu "chờ duyệt" cho một vi phạm giờ giấc
  wfh: { label: 'Làm từ xa', tone: 'info' },
  absent: { label: 'Vắng', tone: 'rejected' },
  leave: { label: 'Nghỉ phép', tone: 'neutral' },
}
const summary = computed(() => {
  const list = data.value ?? []
  return {
    days: list.length,
    late: list.filter((a) => a.status === 'late').length,
    wfh: list.filter((a) => a.status === 'wfh').length,
  }
})
</script>

<template>
  <AppBar title="Chấm công" :back="{ name: 'profile' }" />
  <main id="main" class="page">
    <States v-if="loading && !data" kind="loading" :rows="6" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
    <States v-else-if="!data?.length" :icon="Clock" title="Chưa có dữ liệu chấm công" text="Giờ vào – ra từ máy chấm công sẽ hiện ở đây." />
    <template v-else>
      <dl class="tiles">
        <div class="tile"><dt>Ngày công</dt><dd class="num">{{ summary.days }}</dd></div>
        <div class="tile"><dt>Đi muộn</dt><dd class="num">{{ summary.late }}</dd></div>
        <div class="tile"><dt>Làm từ xa</dt><dd class="num">{{ summary.wfh }}</dd></div>
      </dl>
      <p class="meta range">30 ngày gần nhất, không tính T7 và CN.</p>

      <div class="group">
        <div v-for="a in data" :key="a.date" class="row day">
          <span class="row__body">
            <span class="row__title num">{{ fmtDateShort(a.date) }}<template v-if="a.date === todayStr()"> · Hôm nay</template></span>
            <span class="row__sub num">
              Vào {{ a.in ?? '—' }} · Ra {{ a.out ?? (a.date === todayStr() ? 'chưa chấm' : '—') }}
              <template v-if="a.in && a.out"> · {{ fmtDuration(minutesBetween(a.in, a.out)) }}</template>
            </span>
          </span>
          <StatusChip :tone="STATUS[a.status].tone" :label="STATUS[a.status].label" />
        </div>
      </div>

      <RouterLink :to="{ name: 'request-new', params: { kind: 'checkin' } }" class="btn btn--secondary btn--block fix">Giờ chấm công bị sai? Gửi đơn sửa giờ</RouterLink>
    </template>
  </main>
</template>

<style scoped>
.tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0; }
.tile { box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-md); padding: 10px 12px; }
.tile dt { font-size: var(--fs-meta); color: var(--text-2); line-height: var(--lh-meta); }
.tile dd { margin: 2px 0 0; font-size: var(--fs-stat); font-weight: 600; line-height: var(--lh-stat); }
.range { padding: 8px 4px 12px; }
.fix { margin-block-start: 16px; text-wrap: balance; text-align: center; }
</style>
