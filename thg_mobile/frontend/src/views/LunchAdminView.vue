<script setup>
// Quản lý → Cơm trưa (15/12/2026): Phòng Nhân sự, Kế toán.
// - Theo ngày: số suất để đặt cơm (chốt lúc 10:20), người ăn theo bộ phận.
// - Theo kỳ lương: số suất và tiền trừ lương từng người (25 tháng trước – 24 tháng này). Ngày 25 server tự ghi thành
//   Additional Salary cùng lúc phát hành phiếu ngày công.
import { computed, ref, watch } from 'vue'
import { ForkKnife } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import Segmented from '@/components/Segmented.vue'
import DateInput from '@/components/DateInput.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { useQueryState } from '@/composables/useQueryState.js'
import { fmtDate, fmtDateLong, todayStr, addDays, pd } from '@/lib/dates.js'
import { fmtMoney, initials } from '@/lib/format.js'
import { monthLabel } from '@/lib/workdays.js'

const view = useQueryState('xem', ['day', 'period'], 'day')
const options = [{ value: 'day', label: 'Theo ngày' }, { value: 'period', label: 'Theo kỳ lương' }]

// ----- Theo ngày -----
const dayDate = ref(todayStr())
const day = useAsync(() => api.getLunchDay(dayDate.value), { immediate: false })
watch([view, dayDate], ([v]) => v === 'day' && day.run(), { immediate: true })
const groups = computed(() => {
  const map = {}
  for (const e of day.data.value?.eaters ?? []) (map[e.department || 'Chưa có bộ phận'] ??= []).push(e)
  return Object.entries(map).map(([name, people]) => ({ name, people }))
})

// ----- Theo kỳ lương: kỳ đang chạy và 5 kỳ trước -----
const t = todayStr()
const current = Number(t.slice(8, 10)) > 24 ? pd(t).add({ months: 1 }).toString().slice(0, 7) : t.slice(0, 7)
const months = Array.from({ length: 6 }, (_, i) => pd(`${current}-01`).subtract({ months: i }).toString().slice(0, 7))
const month = useQueryState('ky', months, current)
const period = useAsync(() => api.getLunchPeriod(month.value), { immediate: false })
watch([view, month], ([v]) => v === 'period' && period.run(), { immediate: true })
const eaters = computed(() => (period.data.value?.rows ?? []).filter((r) => r.count))
</script>

<template>
  <AppBar title="Cơm trưa" :back="{ name: 'manage' }" />
  <main id="main" class="page">
    <Segmented v-model="view" :options="options" legend="Cách xem" class="switch" />

    <template v-if="view === 'day'">
      <div class="field pick">
        <label class="field__label" for="ngay">Ngày</label>
        <DateInput id="ngay" v-model="dayDate" type="date" :max="addDays(todayStr(), 13)" />
      </div>
      <States v-if="day.loading.value && !day.data.value" kind="loading" :rows="3" />
      <States v-else-if="day.error.value && !day.data.value" kind="error" :error="day.error.value" @retry="day.run" />
      <template v-else-if="day.data.value">
        <States v-if="!day.data.value.workday" :icon="ForkKnife" title="Ngày nghỉ cuối tuần" text="Cơm trưa chỉ đăng ký thứ Hai – thứ Sáu." />
        <template v-else>
          <section class="card sum" aria-labelledby="day-title">
            <h2 id="day-title" class="meta">{{ fmtDateLong(day.data.value.date) }}</h2>
            <p class="sum__value num"><strong>{{ day.data.value.count }}</strong> suất</p>
            <p class="meta num">
              <strong v-if="day.data.value.locked">Đã chốt lúc {{ day.data.value.cutoff }}.</strong>
              <template v-else>Chốt lúc {{ day.data.value.cutoff }}, nhân viên còn đổi được tới lúc đó.</template>
              {{ day.data.value.skip }} người không ăn.
            </p>
          </section>
          <section v-for="g in groups" :key="g.name" class="grp" :aria-label="g.name">
            <h2 class="grp__title">{{ g.name }} <span class="meta num">{{ g.people.length }} suất</span></h2>
            <ul class="group people">
              <li v-for="p in g.people" :key="p.id" class="row">
                <span class="avatar" aria-hidden="true">{{ initials(p.name) }}</span>
                <span class="row__body"><span class="row__title">{{ p.name }}</span></span>
              </li>
            </ul>
          </section>
        </template>
      </template>
    </template>

    <template v-else>
      <div class="field pick">
        <label class="field__label" for="ky">Kỳ lương</label>
        <select id="ky" v-model="month" class="select num">
          <option v-for="m in months" :key="m" :value="m">Tháng {{ monthLabel(m) }}</option>
        </select>
        <span v-if="period.data.value" class="field__hint num">Từ {{ fmtDate(period.data.value.from) }} đến hết {{ fmtDate(period.data.value.to) }}<template v-if="!period.data.value.closed">, đang chạy: chỉ tính ngày đã chốt</template>.</span>
      </div>
      <States v-if="period.loading.value && !period.data.value" kind="loading" :rows="3" />
      <States v-else-if="period.error.value && !period.data.value" kind="error" :error="period.error.value" @retry="period.run" />
      <template v-else-if="period.data.value">
        <section class="card sum" aria-labelledby="p-title">
          <h2 id="p-title" class="meta">Tổng kỳ lương tháng {{ monthLabel(period.data.value.month) }}</h2>
          <p class="sum__value num"><strong>{{ period.data.value.total }}</strong> suất</p>
          <p class="meta num">
            Nhân viên trả {{ fmtMoney(period.data.value.total * period.data.value.price.employee) }} (trừ lương) ·
            công ty hỗ trợ {{ fmtMoney(period.data.value.total * period.data.value.price.company) }}
          </p>
          <p v-if="!period.data.value.billing" class="notice notice--info">Chưa đặt ngày bắt đầu tính tiền ăn ("thg_lunch_start" trong site_config), nên chưa tính suất nào.</p>
        </section>
        <States v-if="!eaters.length" :icon="ForkKnife" title="Chưa có suất nào trong kỳ" />
        <ul v-else class="group people">
          <li v-for="r in eaters" :key="r.id" class="row">
            <span class="avatar" aria-hidden="true">{{ initials(r.name) }}</span>
            <span class="row__body">
              <span class="row__title">{{ r.name }}</span>
              <span class="row__sub">{{ r.department }}</span>
            </span>
            <span class="num amt"><strong>{{ r.count }}</strong> suất<br /><span class="meta">{{ fmtMoney(r.amount) }}</span></span>
          </li>
        </ul>
      </template>
    </template>
  </main>
</template>

<style scoped>
.switch { margin-block-end: 16px; }
.pick { margin-block-end: 12px; }
.card { background: var(--surface); border-radius: var(--r-lg); box-shadow: var(--shadow-card); }
.sum { padding: 16px; display: grid; gap: 4px; margin-block-end: 16px; }
.sum__value { font-size: var(--fs-group); line-height: var(--lh-group); }
.sum__value strong { font-size: var(--fs-stat); font-weight: 600; }
.sum .notice { margin-block-start: 8px; }
.grp + .grp { margin-block-start: 16px; }
.grp__title { font-size: var(--fs-group); line-height: var(--lh-group); font-weight: 600; padding-inline: 4px; margin-block-end: 8px; display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.people { list-style: none; margin: 0; padding: 0; }
.amt { text-align: end; white-space: nowrap; }
</style>
