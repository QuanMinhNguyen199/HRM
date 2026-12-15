<script setup>
// Chấm công của nhiều người: trưởng bộ phận xem bộ phận mình (scope 'team'), Phòng Nhân sự xem toàn công ty
// (scope 'company', lọc theo bộ phận, bấm một dòng để sửa giờ).
// Một màn cuộn: theo ngày (đi muộn, chưa chấm công, về sớm hoặc thiếu giờ ra), rồi quỹ đi muộn của tháng chứa ngày đó.
// Trạng thái nói một lần ở tiêu đề nhóm; dòng chỉ ghi giờ và số phút (CLAUDE.md, trang nhiều thông tin, mục 4).
import { computed, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, CircleCheck } from '@/lib/icons.js'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import AdjustSheet from '@/components/AdjustSheet.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { todayStr, fmtDate, fmtDateLong, fmtMonth, prevWorkingDay, nextWorkingDay, isWeekend } from '@/lib/dates.js'
import { fmtDuration, initials } from '@/lib/format.js'
import { isHalfStatus, halfOff, halfFrame, requiredOutLabel } from '@/lib/attendance.js'

const props = defineProps({
  scope: { type: String, default: 'team' }, // 'team' | 'company'
  canEdit: { type: Boolean, default: false },
})

const today = todayStr()
const date = ref(isWeekend(today) ? prevWorkingDay(today) : today)
const department = ref('')
const day = useAsync(() => api.getAttendanceDay({ date: date.value, scope: props.scope, department: department.value }))
const month = useAsync(() => api.getAttendanceMonth({ month: date.value.slice(0, 7), scope: props.scope, department: department.value }))
watch([date, department], ([d], [prevD, prevDep]) => {
  day.run()
  if (d.slice(0, 7) !== prevD.slice(0, 7) || department.value !== prevDep) month.run()
})
const departments = ref([])
watch(day.data, (v) => { if (v?.departments?.length) departments.value = v.departments })

const step = (dir) => { date.value = dir < 0 ? prevWorkingDay(date.value) : nextWorkingDay(date.value) }
const canNext = computed(() => nextWorkingDay(date.value) <= today)
const isToday = computed(() => date.value === today)

const GROUPS = [
  { key: 'late', title: 'Đi muộn' },
  { key: 'absent', title: 'Chưa chấm công' },
  { key: 'short', title: 'Về sớm, thiếu giờ ra' },
]
const rows = computed(() => day.data.value?.rows ?? [])
const groups = computed(() => GROUPS.map((g) => ({ ...g, rows: rows.value.filter((r) => r.group === g.key) })).filter((g) => g.rows.length))
const rest = computed(() => rows.value.filter((r) => ['ok', 'off', 'waiting'].includes(r.group)))
const waiting = computed(() => rows.value.filter((r) => r.group === 'waiting').length)
// Dòng tóm tắt dưới "Những người còn lại": ai có mặt, làm từ xa, nghỉ (thay khối số "Hôm nay" cũ ở tab Bộ phận).
const restLine = computed(() => {
  const c = (f) => rest.value.filter(f).length
  return [
    [c((r) => r.group === 'ok'), 'có mặt'],
    [c((r) => r.group === 'waiting'), 'chưa tới giờ tính muộn'],
    [c((r) => r.status === 'wfh'), 'làm từ xa'],
    [c((r) => r.group === 'off' && r.status !== 'wfh' && r.status !== 'holiday'), 'nghỉ phép'],
    [c((r) => r.status === 'holiday'), 'nghỉ theo lịch'],
  ].filter(([n]) => n).map(([n, t]) => `${n} ${t}`).join(' · ')
})
const summary = computed(() => {
  const n = (k) => rows.value.filter((r) => r.group === k).length
  const parts = []
  if (n('late')) parts.push(`${n('late')} đi muộn`)
  if (n('absent')) parts.push(`${n('absent')} chưa chấm công`)
  if (n('short')) parts.push(`${n('short')} về sớm hoặc thiếu giờ ra`)
  return parts.join(' · ')
})

const allowance = computed(() => month.data.value?.allowance ?? 120)
const leftOf = (r) => Math.max(0, allowance.value - (r.monthShort ?? 0))
function line(r) {
  // holiday: ngày nghỉ trong lịch nghỉ của công ty (Holiday List trên Frappe). Bản minh họa không có ngày này.
  if (r.group === 'off') return r.status === 'wfh' ? 'Làm từ xa' : r.status === 'holiday' ? 'Ngày nghỉ theo lịch công ty' : 'Nghỉ phép'
  const parts = []
  if (r.personalOutingMinutes && r.requiredOut) parts.push(`việc riêng ${fmtDuration(r.personalOutingMinutes)}${r.out ? `, đủ công ${requiredOutLabel(r)}` : ''}`)
  // Nghỉ nửa ngày đã duyệt: ghi buổi nghỉ và giờ thực tế, không ghi số phút muộn, sớm.
  if (isHalfStatus(r.status)) {
    parts.push(r.half?.session ? `${halfOff(r.half.session)} ${halfFrame(r.half.session)}` : 'Nghỉ nửa ngày, chưa xác định buổi')
    parts.push(r.in ? `Vào ${r.in}` : 'chưa có giờ vào')
    if (r.out) parts.push(`Ra ${r.out}`)
    else if (r.in && r.group === 'short') parts.push('thiếu giờ ra')
    if (r.pendingFix) parts.push('đơn sửa giờ chờ duyệt')
    return parts.join(' · ')
  }
  if (!r.in) parts.push(isToday.value ? 'Chưa có giờ vào' : 'Không có giờ vào')
  else {
    parts.push(`Vào ${r.in}`)
    if (r.out) parts.push(`Ra ${r.out}`)
    if (r.lateMinutes) parts.push(`muộn ${r.lateMinutes} phút`)
    if (r.earlyMinutes) parts.push(`về sớm ${r.earlyMinutes} phút`)
    if (!r.out) parts.push(isToday.value ? (r.group === 'short' ? `chưa chấm ra, đủ công ${requiredOutLabel(r)}` : `đủ công lúc ${requiredOutLabel(r)}`) : 'thiếu giờ ra')
  }
  // Đơn đang chờ không miễn giờ, chỉ ghi chú để người xem biết.
  if (r.pendingFix) parts.push('đơn sửa giờ chờ duyệt')
  if (r.pendingLeave) parts.push(r.pendingLeave.kind === 'full' ? 'đơn nghỉ chờ duyệt' : `đơn ${halfOff(r.pendingLeave.session).toLowerCase()} chờ duyệt`)
  if (r.halfMark) parts.push('bảng công ghi nửa ngày, chưa có đơn')
  return parts.join(' · ')
}
const subOf = (r) => (props.scope === 'company' ? r.employee.department : r.employee.designation)

// Quỹ tháng: người hết quỹ lên đầu, rồi người dùng nhiều. Chỉ liệt kê người đã dùng quỹ.
const FIRST = 5
const showAll = ref(false)
const used = computed(() => (month.data.value?.rows ?? []).filter((r) => r.total > 0).sort((a, b) => b.total - a.total))
const shown = computed(() => (showAll.value ? used.value : used.value.slice(0, FIRST)))
const overCount = computed(() => used.value.filter((r) => r.over).length)
const monthLine = (r) => (r.over ? `Vượt quỹ ${fmtDuration(r.over)}` : `Đã dùng ${fmtDuration(r.used)}, còn ${fmtDuration(allowance.value - r.used)}`)
function monthMeta(r) {
  const parts = []
  if (r.lateDays) parts.push(`muộn ${r.lateDays} lần`)
  if (r.earlyDays) parts.push(`về sớm ${r.earlyDays} lần`)
  if (r.incompleteDays) parts.push(`${r.incompleteDays} ngày thiếu giờ ra`)
  return parts.join(' · ')
}

// Xuất Excel cả tháng (chỉ màn toàn công ty, tức Phòng Nhân sự). Theo bộ phận đang lọc.
const hasIssues = computed(() => (month.data.value?.rows ?? []).some((r) => r.total > 0 || r.incompleteDays > 0))
const exporting = ref(false)
const exportError = ref('')
const monthLabel = computed(() => `${date.value.slice(5, 7)}/${date.value.slice(0, 4)}`)
// Nút tải nằm ở thanh trên của màn (ManageSectionView); tên nút nói rõ tháng và phạm vi vì nút chỉ có icon.
const canExport = computed(() => props.scope === 'company' && hasIssues.value)
const exportLabel = computed(() => (exporting.value ? 'Đang tạo file Excel' : `Tải Excel chấm công tháng ${monthLabel.value}, ${department.value ? `bộ phận ${department.value}` : 'toàn công ty'}${date.value.slice(0, 7) === today.slice(0, 7) ? ', tính đến hôm nay' : ''}`))
async function exportMonth() {
  exporting.value = true
  exportError.value = ''
  try {
    const data = await api.getAttendanceExport({ month: date.value.slice(0, 7), department: department.value })
    // Tải phần dựng file khi cần, không làm nặng màn chấm công.
    const { downloadAttendanceExport, exportFileName } = await import('@/lib/attendanceExport.js')
    const how = await downloadAttendanceExport(data)
    if (how !== 'cancelled') toast(`Đã tạo file ${exportFileName(data)}.`, 'success')
  } catch (e) {
    exportError.value = `Chưa tạo được file. ${e.message ?? ''}`.trim()
  } finally {
    exporting.value = false
  }
}

const sheet = ref(null)
function edit(r) { sheet.value.open(r) }
function onSaved() { day.run(); month.run() }
defineExpose({ canExport, exporting, exportLabel, exportMonth })
</script>

<template>
  <div class="board">
    <p v-if="exportError" class="notice notice--error export-error" role="alert">{{ exportError }}</p>
    <div v-if="scope === 'company' && departments.length" class="field dept">
      <label class="field__label" for="att-dept">Bộ phận</label>
      <select id="att-dept" v-model="department" class="select">
        <option value="">Tất cả bộ phận</option>
        <option v-for="d in departments" :key="d" :value="d">{{ d }}</option>
      </select>
    </div>

    <!-- Theo ngày -->
    <section aria-labelledby="att-day">
      <div class="stepper">
        <button type="button" class="icon-btn" aria-label="Ngày làm việc trước" @click="step(-1)">
          <ChevronLeft :size="20" aria-hidden="true" />
        </button>
        <h2 id="att-day" class="stepper__title num" aria-live="polite">
          {{ isToday ? `Hôm nay, ${fmtDate(date)}` : fmtDateLong(date) }}
        </h2>
        <button type="button" class="icon-btn" aria-label="Ngày làm việc sau" :disabled="!canNext" @click="step(1)">
          <ChevronRight :size="20" aria-hidden="true" />
        </button>
      </div>

      <States v-if="day.loading.value && !day.data.value" kind="loading" :rows="3" />
      <States v-else-if="day.error.value" kind="error" :error="day.error.value" @retry="day.run" />
      <template v-else-if="day.data.value">
        <!-- Ngày không có ai bất thường: chỉ một câu (khối .calm bên dưới), dòng tóm tắt này không nhắc lại. -->
        <p v-if="!rows.length || summary || (isToday && waiting)" class="meta chips-meta num">
          <template v-if="!rows.length">Chưa có ai trong danh sách.</template>
          <template v-else-if="summary"><strong>{{ summary }}</strong> trên {{ rows.length }} người</template>
          <template v-if="isToday && waiting"><br v-if="!rows.length || summary" />{{ waiting }} người chưa chấm vào, trước 9:00 chưa tính muộn.</template>
        </p>

        <section v-for="g in groups" :key="g.key" class="grp" :aria-labelledby="`grp-${g.key}`">
          <h3 :id="`grp-${g.key}`" class="grp__title">{{ g.title }}</h3>
          <div class="group">
            <component :is="canEdit ? 'button' : 'div'" v-for="r in g.rows" :key="r.employee.id" :type="canEdit ? 'button' : undefined" class="item" :class="{ 'item--btn': canEdit }" @click="canEdit && edit(r)">
              <span class="avatar" aria-hidden="true">{{ initials(r.employee.name) }}</span>
              <span class="item__title">{{ r.employee.name }}</span>
              <StatusChip v-if="r.adjusted" tone="neutral" label="Đã sửa" />
              <ChevronRight v-else-if="canEdit" :size="20" class="row__chev item__end" aria-hidden="true" />
              <span class="item__line">{{ subOf(r) }}</span>
              <span class="item__meta num">
                <strong>{{ line(r) }}</strong><template v-if="r.monthShort"> · quỹ tháng {{ r.monthShort >= allowance ? 'đã hết' : `còn ${fmtDuration(leftOf(r))}` }}</template>
              </span>
              <span v-if="canEdit" class="visually-hidden">, sửa giờ</span>
            </component>
          </div>
        </section>

        <p v-if="rows.length && !groups.length" class="calm"><CircleCheck :size="20" aria-hidden="true" /><span class="num">Không ai đi muộn, vắng không phép hay thiếu giờ ra trong {{ rows.length }} người.</span></p>

        <!-- Những người còn lại: thu gọn. Phòng Nhân sự vẫn mở ra để sửa giờ của bất kỳ ai trong ngày. -->
        <details v-if="rest.length" class="rest">
          <summary class="rest__sum">
            <span class="rest__text"><span class="rest__title">Những người còn lại</span><span v-if="restLine" class="rest__meta num">{{ restLine }}</span></span>
          </summary>
          <div class="group">
            <component :is="canEdit && r.group !== 'off' ? 'button' : 'div'" v-for="r in rest" :key="r.employee.id" :type="canEdit && r.group !== 'off' ? 'button' : undefined" class="item" :class="{ 'item--btn': canEdit && r.group !== 'off' }" @click="canEdit && r.group !== 'off' && edit(r)">
              <span class="avatar" aria-hidden="true">{{ initials(r.employee.name) }}</span>
              <span class="item__title">{{ r.employee.name }}</span>
              <StatusChip v-if="r.adjusted" tone="neutral" label="Đã sửa" />
              <span class="item__line">{{ subOf(r) }}</span>
              <span class="item__meta num">{{ line(r) }}</span>
            </component>
          </div>
        </details>
      </template>
    </section>

    <!-- Quỹ đi muộn của tháng -->
    <section class="section" aria-labelledby="att-month">
      <h2 id="att-month" class="section__title">Quỹ đi muộn {{ fmtMonth(`${date.slice(0, 7)}-01`).toLowerCase() }}</h2>
      <States v-if="month.loading.value && !month.data.value" kind="loading" :rows="2" />
      <States v-else-if="month.error.value" kind="error" :error="month.error.value" @retry="month.run" />
      <template v-else-if="month.data.value">
        <p v-if="used.length" class="meta chips-meta num">
          <strong v-if="overCount">{{ overCount }} người đã hết quỹ</strong><template v-if="overCount">, </template>{{ used.length }} người đã dùng quỹ.
        </p>
        <p v-if="!used.length" class="calm"><CircleCheck :size="20" aria-hidden="true" />Tháng này chưa ai dùng quỹ.</p>
        <div v-else class="group">
          <div v-for="r in shown" :key="r.employee.id" class="item">
            <span class="avatar" aria-hidden="true">{{ initials(r.employee.name) }}</span>
            <span class="item__title">{{ r.employee.name }}</span>
            <StatusChip v-if="r.over" tone="rejected" label="Hết quỹ" />
            <span class="item__line">{{ subOf(r) }}</span>
            <span class="item__meta num"><strong>{{ monthLine(r) }}</strong><template v-if="monthMeta(r)"> · {{ monthMeta(r) }}</template></span>
          </div>
          <button v-if="used.length > FIRST" type="button" class="more" :aria-expanded="showAll" @click="showAll = !showAll">
            {{ showAll ? 'Thu gọn' : `Xem cả ${used.length} người` }}
          </button>
        </div>
      </template>
    </section>

    <AdjustSheet v-if="canEdit" ref="sheet" @saved="onSaved" />
  </div>
</template>

<style scoped>
.dept { margin-block-end: 16px; }
.export-error { margin-block-end: 16px; }
.stepper { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-block-end: 4px; }
.stepper__title { font-size: var(--fs-group); font-weight: 600; line-height: var(--lh-group); text-align: center; text-wrap: balance; }
.grp { margin-block-start: 16px; }
.grp__title { font-size: var(--fs-label); font-weight: 600; line-height: var(--lh-label); color: var(--text-2); margin-block-end: 8px; padding-inline: 4px; }
.item--btn { inline-size: 100%; border: 0; background: none; font: inherit; color: inherit; text-align: start; cursor: pointer; }
@media (hover: hover) { .item--btn:hover { background: var(--interactive-soft); } }
.item--btn:active { background: var(--interactive-hover); }
.calm { display: flex; align-items: center; gap: 8px; margin-block-start: 12px; padding: 14px 16px; border-radius: var(--r-lg); background: var(--surface); color: var(--text-2); }
.calm svg { flex: none; color: var(--approved-text, var(--text-2)); }
.rest { margin-block-start: 16px; }
.rest__sum {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; min-block-size: var(--target-size);
  padding: 8px 4px; font-weight: 600; cursor: pointer; list-style: none;
}
.rest__sum::-webkit-details-marker { display: none; }
.rest__sum::after { content: ''; inline-size: 8px; block-size: 8px; border: solid var(--text-3); border-width: 0 2px 2px 0; transform: rotate(45deg); margin-inline-end: 6px; transition: transform var(--dur) var(--ease-out); }
.rest[open] .rest__sum::after { transform: rotate(-135deg); }
.rest__text { display: grid; gap: 2px; }
.rest__meta { font-weight: 400; font-size: var(--fs-meta); line-height: var(--lh-meta); color: var(--text-2); }
.more {
  display: flex; align-items: center; justify-content: center; inline-size: 100%;
  min-block-size: var(--target-size); padding: 4px 12px; border: 0; border-radius: calc(var(--r-lg) - 4px);
  background: transparent; color: var(--ink); font: inherit; font-size: var(--fs-label); font-weight: 600; cursor: pointer;
  border-block-start: 1px solid var(--hairline); border-start-start-radius: 0; border-start-end-radius: 0;
}
@media (hover: hover) { .more:hover { background: var(--interactive-soft); } }
</style>
