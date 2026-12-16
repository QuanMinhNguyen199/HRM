<script setup>
// Quản lý → Cơm trưa (15/12/2026): Phòng Nhân sự, Kế toán.
// - Theo ngày: số suất để đặt cơm (chốt lúc 10:20), người ăn theo bộ phận; chip "Không ăn" xem người không ăn kèm lý do.
// - Theo kỳ lương: số suất và tiền trừ lương từng người (25 tháng trước – 24 tháng này), nút Excel trên thanh tiêu đề.
//   Ngày 25 server tự ghi thành Additional Salary cùng lúc phát hành phiếu ngày công.
import { computed, ref, watch } from 'vue'
import { FileXls, ForkKnife, LoaderCircle } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import Segmented from '@/components/Segmented.vue'
import DateInput from '@/components/DateInput.vue'
import FilterChips from '@/components/FilterChips.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { useQueryState } from '@/composables/useQueryState.js'
import { fmtDate, fmtDateLong, fmtDateTime, todayStr, addDays } from '@/lib/dates.js'
import { fmtMoney, initials } from '@/lib/format.js'
import { currentPayMonth, monthLabel, shiftMonth } from '@/lib/workdays.js'
import { reasonLabel } from '@/lib/lunch.js'

const view = useQueryState('xem', ['day', 'period'], 'day')
const options = [{ value: 'day', label: 'Theo ngày' }, { value: 'period', label: 'Theo kỳ lương' }]

// ----- Theo ngày -----
const dayDate = ref(todayStr())
const { data: dayData, error: dayError, loading: dayLoading, run: loadDay } = useAsync(() => api.getLunchDay(dayDate.value), { immediate: false })
watch([view, dayDate], ([v]) => v === 'day' && loadDay(), { immediate: true })
// Xem người ăn (để đặt cơm) hoặc người không ăn (tự bỏ ăn, hay tự tính không ăn vì nghỉ, làm từ xa…).
const who = useQueryState('ai', ['eat', 'skip'], 'eat')
const whoOptions = [{ value: 'eat', label: 'Có ăn' }, { value: 'skip', label: 'Không ăn' }]
const people = computed(() => (who.value === 'eat' ? dayData.value?.eaters : dayData.value?.skippers) ?? [])
const groups = computed(() => {
  const map = {}
  for (const e of people.value) (map[e.department || 'Chưa có bộ phận'] ??= []).push(e)
  return Object.entries(map).map(([name, list]) => ({ name, people: list }))
})
const skipWhy = (p) => (p.reason === 'skip' ? 'Tự bỏ ăn' : reasonLabel(p.reason))

// Sửa sai trước khi trả lương (16/12/2026): Phòng Nhân sự / Kế toán đổi có ăn / không ăn của một người, kể cả ngày đã
// chốt. Ngày tự tính không ăn (lễ, nghỉ, làm từ xa, công tác) không sửa ở đây. Server ghi người sửa, báo cho nhân viên,
// và nếu kỳ đã phát hành phiếu ngày công thì cập nhật luôn số suất và khoản trừ lương.
const editable = (p) => !p.reason || p.reason === 'skip'
// Nhiều lần sửa chạy cùng lúc (bấm nhanh nhiều người) có thể trả về lệch thứ tự: chỉ cập nhật màn khi lần cuối xong,
// và nếu đã có lần chạy song song thì tải lại dữ liệu ngày một lần cho chắc.
const saving = ref(new Set())
let overlapped = false
async function setEat(p, el) {
  const eat = el.checked
  if (saving.value.size) overlapped = true
  saving.value.add(p.id)
  let res = null
  try {
    res = await api.setLunchFor(p.id, dayData.value.date, eat)
  } catch (e) {
    toast(e.message, 'error', { key: 'lunch-edit' })
  }
  saving.value.delete(p.id)
  if (res) {
    // Phản hồi = dữ liệu ngày (như get_lunch_day) kèm employee, eat, published, synced.
    const { employee: _e, eat: _x, published, synced, ...day } = res
    const what = `${p.name}: ${eat ? 'có ăn' : 'không ăn'} ngày ${fmtDate(day.date).slice(0, 5)}.`
    toast(published ? `${what} ${synced ? 'Đã cập nhật phiếu ngày công.' : 'Chưa cập nhật được tiền trừ, thử lại.'}` : what,
      published && !synced ? 'error' : 'success',
      { key: 'lunch-edit', action: { label: 'Hoàn tác', run: () => undoEat(p, day.date, !eat) } })
    if (!saving.value.size && !overlapped) dayData.value = day
  }
  if (!saving.value.size && overlapped) { overlapped = false; await loadDay() }
  // Dữ liệu không đổi (lỗi) thì Vue không vẽ lại công tắc: đặt lại theo danh sách mới.
  el.checked = !!dayData.value?.eaters.some((x) => x.id === p.id)
}
async function undoEat(p, date, eat) {
  try {
    const { employee: _e, eat: _x, published: _p, synced: _s, ...day } = await api.setLunchFor(p.id, date, eat)
    if (dayData.value?.date === date) dayData.value = day
    toast('Đã hoàn tác.', 'success', { key: 'lunch-edit' })
  } catch (e) {
    toast(e.message, 'error', { key: 'lunch-edit' })
  }
}

// ----- Theo kỳ lương: kỳ đang chạy và 5 kỳ trước -----
const current = currentPayMonth()
const months = Array.from({ length: 6 }, (_, i) => shiftMonth(current, -i))
const month = useQueryState('ky', months, current)
const { data: periodData, error: periodError, loading: periodLoading, run: loadPeriod } = useAsync(() => api.getLunchPeriod(month.value), { immediate: false })
watch([view, month], ([v]) => v === 'period' && loadPeriod(), { immediate: true })
const eaters = computed(() => (periodData.value?.rows ?? []).filter((r) => r.count))

// Xuất Excel cả kỳ cho Kế toán (mỗi nhân viên một dòng, kể cả 0 suất). Tạo file ngay trên máy, không qua server.
const exporting = ref(false)
const exportLabel = computed(() => (exporting.value ? 'Đang tạo file Excel' : `Tải Excel tiền ăn trưa kỳ lương tháng ${monthLabel(month.value)}`))
async function exportPeriod() {
  const selected = periodData.value
  if (exporting.value || periodLoading.value || periodError.value || selected?.month !== month.value) return
  exporting.value = true
  try {
    // Tải phần dựng file khi cần, không làm nặng màn.
    const { downloadLunchExport, lunchFileName } = await import('@/lib/lunchExport.js')
    const how = await downloadLunchExport(selected)
    if (how !== 'cancelled') toast(`Đã tạo file ${lunchFileName(selected)}.`, 'success')
  } catch (e) {
    toast(`Chưa tạo được file. ${e.message ?? ''}`.trim(), 'error')
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <AppBar title="Cơm trưa" :back="{ name: 'manage' }">
    <!-- Xuất Excel ở thanh trên như màn Chấm công công ty; chỉ có ở Theo kỳ lương. -->
    <template v-if="view === 'period' && periodData" #actions>
      <button type="button" class="bar-action bar-action--excel" :disabled="exporting || periodLoading || !!periodError || periodData.month !== month" :aria-busy="exporting"
        :aria-label="exportLabel" :title="exportLabel" @click="exportPeriod">
        <LoaderCircle v-if="exporting" :size="24" class="spin" aria-hidden="true" />
        <FileXls v-else :size="24" aria-hidden="true" />
      </button>
    </template>
  </AppBar>
  <main id="main" class="page">
    <Segmented v-model="view" :options="options" legend="Cách xem" class="switch" />

    <template v-if="view === 'day'">
      <div class="field pick">
        <label class="field__label" for="ngay">Ngày</label>
        <DateInput id="ngay" v-model="dayDate" type="date" :max="addDays(todayStr(), 13)" />
      </div>
      <States v-if="dayLoading && !dayData" kind="loading" :rows="3" />
      <States v-else-if="dayError && !dayData" kind="error" :error="dayError" @retry="loadDay" />
      <template v-else-if="dayData">
        <States v-if="!dayData.workday" :icon="ForkKnife" title="Ngày nghỉ cuối tuần" text="Cơm trưa chỉ đăng ký thứ Hai – thứ Sáu." />
        <template v-else>
          <section class="card sum" aria-labelledby="day-title">
            <h2 id="day-title" class="meta">{{ fmtDateLong(dayData.date) }}</h2>
            <p class="sum__value num"><strong>{{ dayData.count }}</strong> suất</p>
            <p class="meta num">
              <strong v-if="dayData.locked">Đã chốt lúc {{ dayData.cutoff }}.</strong>
              <template v-else>Chốt lúc {{ dayData.cutoff }}, nhân viên còn đổi được tới lúc đó.</template>
              {{ dayData.skip }} người không ăn.
            </p>
          </section>
          <FilterChips v-model="who" :options="whoOptions" legend="Xem danh sách" class="who" />
          <p class="meta hint">Sửa sai cho nhân viên bằng công tắc; nhân viên được báo, khoản trừ lương cập nhật theo.</p>
          <!-- Danh sách trống thì để trống (người dùng 16/12/2026); số người không ăn đã có ở thẻ tổng phía trên. -->
          <section v-for="g in groups" :key="g.name" class="grp" :aria-label="g.name">
            <h2 class="grp__title">{{ g.name }} <span class="meta num">{{ g.people.length }} {{ who === 'eat' ? 'suất' : 'người' }}</span></h2>
            <ul class="group people">
              <li v-for="p in g.people" :key="p.id" class="row">
                <span class="avatar" aria-hidden="true">{{ initials(p.name) }}</span>
                <label class="row__body" :for="editable(p) ? `eat-${p.id}` : undefined">
                  <span class="row__title">{{ p.name }}</span>
                  <span v-if="who === 'skip'" class="row__sub">{{ skipWhy(p) }}</span>
                  <span v-if="p.edited" class="meta num">Sửa bởi {{ p.edited.by }}<template v-if="p.edited.on"> · {{ fmtDateTime(p.edited.on) }}</template></span>
                </label>
                <input v-if="editable(p)" :id="`eat-${p.id}`" type="checkbox" switch role="switch" class="toggle-switch"
                       :checked="who === 'eat'" :disabled="saving.has(p.id)" :aria-label="`${p.name}: có ăn`" @change="setEat(p, $event.target)" />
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
        <span v-if="periodData" class="field__hint num">Từ {{ fmtDate(periodData.from) }} đến hết {{ fmtDate(periodData.to) }}<template v-if="!periodData.closed">, đang chạy: chỉ tính ngày đã chốt</template>.</span>
      </div>
      <States v-if="periodLoading && !periodData" kind="loading" :rows="3" />
      <States v-else-if="periodError && !periodData" kind="error" :error="periodError" @retry="loadPeriod" />
      <template v-else-if="periodData">
        <section class="card sum" aria-labelledby="p-title">
          <h2 id="p-title" class="meta">Tổng kỳ lương tháng {{ monthLabel(periodData.month) }}</h2>
          <p class="sum__value num"><strong>{{ periodData.total }}</strong> suất</p>
          <p class="meta num">
            Công ty hỗ trợ {{ fmtMoney(periodData.total * periodData.price.company) }}
          </p>
          <p v-if="!periodData.billing" class="notice notice--info">Chưa đặt ngày bắt đầu tính tiền ăn ("thg_lunch_start" trong site_config), nên chưa tính suất nào.</p>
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
.who { margin-block-end: 8px; }
.hint { margin-block-end: 12px; padding-inline: 4px; }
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
