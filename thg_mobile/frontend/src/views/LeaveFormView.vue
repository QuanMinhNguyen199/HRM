<script setup>
import { computed, reactive, ref, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Trash2, LoaderCircle, CircleAlert, Info, RotateCcw } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import { finishTo } from '@/lib/nav.js'
import States from '@/components/States.vue'
import Segmented from '@/components/Segmented.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { useFormGuard } from '@/composables/useFormGuard.js'
import { todayStr, addDays, workingDaysBetween, compareDates, minutesBetween, isWeekend } from '@/lib/dates.js'
import { fmtNumber, fmtDuration } from '@/lib/format.js'

const router = useRouter()
const { data: opts, error: optsError, loading, run } = useAsync(() => api.getFormOptions())

const blankPeriod = () => ({ from: '', to: '', halfDay: false, date: '', fromTime: '08:30', toTime: '12:00' })
const form = reactive({ leaveType: '', mode: 'full', periods: [blankPeriod()], reason: '' })
const isDirty = () => !!(form.leaveType || form.reason || form.periods.some((p) => p.from || p.date))
const guard = useFormGuard('draft-leave', form, { isDirty })

const submitted = ref(false)
const busy = ref(false)
const serverError = ref('')
const errors = reactive({})

const selectedType = computed(() => opts.value?.leaveTypes.find((t) => t.name === form.leaveType))
const typeHint = computed(() => {
  const t = selectedType.value
  if (!t) return 'Chọn loại nghỉ để xem số ngày còn lại.'
  if (t.remaining != null) return `Còn ${fmtNumber(t.remaining)} ngày, đã trừ các đơn đang chờ duyệt.`
  return 'Loại nghỉ này không trừ vào quỹ phép năm.'
})
const WORK_MINUTES = 8 * 60

function periodDays(p) {
  if (form.mode === 'hours') return minutesBetween(p.fromTime, p.toTime) / WORK_MINUTES
  const n = workingDaysBetween(p.from, p.to || p.from)
  return p.halfDay && n === 1 ? 0.5 : n
}
const totalDays = computed(() => Math.round(form.periods.reduce((n, p) => n + periodDays(p), 0) * 100) / 100)
const totalMinutes = computed(() => form.periods.reduce((n, p) => n + minutesBetween(p.fromTime, p.toTime), 0))
const overBalance = computed(() => selectedType.value?.remaining != null && totalDays.value > selectedType.value.remaining)

function addPeriod() {
  const last = form.periods.at(-1)
  const p = blankPeriod()
  if (form.mode === 'full' && (last.to || last.from)) p.from = p.to = addDays(last.to || last.from, 1)
  form.periods.push(p)
  nextTick(() => document.getElementById(`p${form.periods.length - 1}-from`)?.focus())
}
function removePeriod(i) {
  form.periods.splice(i, 1)
}
function onFromChange(p) {
  if (!p.to || compareDates(p.to, p.from) < 0) p.to = p.from
}

function validate() {
  for (const k of Object.keys(errors)) delete errors[k]
  if (!form.leaveType) errors.leaveType = 'Chọn loại nghỉ.'
  form.periods.forEach((p, i) => {
    if (form.mode === 'full') {
      if (!p.from) errors[`p${i}-from`] = 'Chọn ngày bắt đầu.'
      else if (p.to && compareDates(p.to, p.from) < 0) errors[`p${i}-to`] = 'Ngày kết thúc phải sau ngày bắt đầu.'
      else if (workingDaysBetween(p.from, p.to || p.from) === 0) errors[`p${i}-from`] = 'Khoảng ngày này chỉ có Thứ Bảy, Chủ Nhật.'
    } else {
      if (!p.date) errors[`p${i}-date`] = 'Chọn ngày nghỉ.'
      else if (isWeekend(p.date)) errors[`p${i}-date`] = 'Ngày này là cuối tuần.'
      if (minutesBetween(p.fromTime, p.toTime) <= 0) errors[`p${i}-toTime`] = 'Giờ kết thúc phải sau giờ bắt đầu.'
    }
  })
  // Các kỳ nghỉ không được chồng nhau.
  if (form.mode === 'full') {
    const sorted = form.periods.map((p, i) => ({ ...p, i, to: p.to || p.from })).filter((p) => p.from).sort((a, b) => a.from.localeCompare(b.from))
    for (let k = 1; k < sorted.length; k++) {
      if (compareDates(sorted[k].from, sorted[k - 1].to) <= 0) errors[`p${sorted[k].i}-from`] = 'Kỳ nghỉ này trùng với một kỳ khác.'
    }
  }
  if (!form.reason.trim()) errors.reason = 'Nhập lý do để người duyệt nắm thông tin.'
  return Object.keys(errors)
}

async function submit() {
  submitted.value = true
  serverError.value = ''
  const bad = validate()
  if (bad.length) {
    await nextTick()
    document.getElementById(bad[0])?.focus()
    return
  }
  busy.value = true
  try {
    for (const p of form.periods) {
      const fields = form.mode === 'full'
        ? { leaveType: form.leaveType, mode: 'full', from: p.from, to: p.to || p.from, halfDay: p.halfDay && p.from === (p.to || p.from), totalDays: periodDays(p), reason: form.reason.trim() }
        : { leaveType: form.leaveType, mode: 'hours', date: p.date, fromTime: p.fromTime, toTime: p.toTime, totalDays: Math.round(periodDays(p) * 100) / 100, reason: form.reason.trim() }
      await api.createRequest('leave', fields)
    }
    guard.done()
    toast(form.periods.length > 1 ? `Đã gửi ${form.periods.length} đơn nghỉ phép` : 'Đã gửi đơn nghỉ phép', 'success')
    finishTo(router, { name: 'requests' })
  } catch (e) {
    serverError.value = e.message
    await nextTick()
    document.getElementById('server-error')?.focus()
  } finally {
    busy.value = false
  }
}

const err = (k) => (submitted.value ? errors[k] : '')
function clearErr(k) { delete errors[k] }
</script>

<template>
  <AppBar title="Đơn nghỉ phép" :back="{ name: 'requests' }" />
  <main id="main" class="page page--with-action">
    <States v-if="loading && !opts" kind="loading" :rows="3" />
    <States v-else-if="optsError && !opts" kind="error" :error="optsError" @retry="run" />

    <form v-else-if="opts" id="leave-form" novalidate class="stack" aria-labelledby="leave-h" @submit.prevent="submit">
      <h2 id="leave-h" class="visually-hidden">Thông tin đơn nghỉ</h2>

      <p v-if="guard.restored.value" class="notice notice--info">
        <RotateCcw :size="18" aria-hidden="true" /> Đã khôi phục đơn bạn đang soạn dở.
      </p>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="leaveType">Loại nghỉ <span class="field__req" aria-hidden="true">*</span></label>
          <select id="leaveType" v-model="form.leaveType" class="select" required :aria-invalid="!!err('leaveType') || undefined" aria-describedby="leaveType-help leaveType-err" @change="clearErr('leaveType')">
            <option value="" disabled>Chọn loại nghỉ</option>
            <option v-for="t in opts.leaveTypes" :key="t.name" :value="t.name">
              {{ t.name }}
            </option>
          </select>
          <!-- Số dư nằm ở dòng gợi ý, không gắn vào tên loại nghỉ (quy tắc DESIGN.md). -->
          <span id="leaveType-help" class="field__hint num">{{ typeHint }}</span>
          <span v-if="err('leaveType')" id="leaveType-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('leaveType') }}</span>
        </div>

        <div class="field">
          <span class="field__label" id="mode-label">Hình thức nghỉ</span>
          <Segmented v-model="form.mode" legend="Hình thức nghỉ" :options="[{ value: 'full', label: 'Cả ngày' }, { value: 'hours', label: 'Theo giờ' }]" />
        </div>
      </div>

      <fieldset v-for="(p, i) in form.periods" :key="i" class="form-card period">
        <legend class="period__legend">
          <span>Kỳ nghỉ {{ form.periods.length > 1 ? i + 1 : '' }}</span>
          <button v-if="form.periods.length > 1" type="button" class="btn btn--ghost btn--sm" :aria-label="`Xóa kỳ nghỉ ${i + 1}`" @click="removePeriod(i)">
            <Trash2 :size="18" aria-hidden="true" /> Xóa
          </button>
        </legend>

        <template v-if="form.mode === 'full'">
          <div class="field-row">
            <div class="field">
              <label class="field__label" :for="`p${i}-from`">Từ ngày</label>
              <input :id="`p${i}-from`" v-model="p.from" type="date" class="input" :min="addDays(todayStr(), -30)" required :aria-invalid="!!err(`p${i}-from`) || undefined" :aria-describedby="`p${i}-from-err`" @change="onFromChange(p); clearErr(`p${i}-from`)" />
            </div>
            <div class="field">
              <label class="field__label" :for="`p${i}-to`">Đến hết ngày</label>
              <input :id="`p${i}-to`" v-model="p.to" type="date" class="input" :min="p.from || undefined" :aria-invalid="!!err(`p${i}-to`) || undefined" :aria-describedby="`p${i}-to-err`" @change="clearErr(`p${i}-to`)" />
            </div>
          </div>
          <span v-if="err(`p${i}-from`)" :id="`p${i}-from-err`" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err(`p${i}-from`) }}</span>
          <span v-if="err(`p${i}-to`)" :id="`p${i}-to-err`" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err(`p${i}-to`) }}</span>
          <label v-if="p.from && (!p.to || p.to === p.from)" class="check">
            <input v-model="p.halfDay" type="checkbox" /> Chỉ nghỉ nửa ngày
          </label>
        </template>

        <template v-else>
          <div class="field">
            <label class="field__label" :for="`p${i}-date`">Ngày nghỉ</label>
            <input :id="`p${i}-date`" v-model="p.date" type="date" class="input" required :aria-invalid="!!err(`p${i}-date`) || undefined" :aria-describedby="`p${i}-date-err`" @change="clearErr(`p${i}-date`)" />
            <span v-if="err(`p${i}-date`)" :id="`p${i}-date-err`" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err(`p${i}-date`) }}</span>
          </div>
          <div class="field-row">
            <div class="field">
              <label class="field__label" :for="`p${i}-fromTime`">Từ giờ</label>
              <input :id="`p${i}-fromTime`" v-model="p.fromTime" type="time" class="input" step="900" />
            </div>
            <div class="field">
              <label class="field__label" :for="`p${i}-toTime`">Đến giờ</label>
              <input :id="`p${i}-toTime`" v-model="p.toTime" type="time" class="input" step="900" :aria-invalid="!!err(`p${i}-toTime`) || undefined" :aria-describedby="`p${i}-toTime-err`" @change="clearErr(`p${i}-toTime`)" />
            </div>
          </div>
          <span v-if="err(`p${i}-toTime`)" :id="`p${i}-toTime-err`" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err(`p${i}-toTime`) }}</span>
        </template>

        <p class="meta num" aria-live="polite">
          <template v-if="form.mode === 'full' && p.from">{{ fmtNumber(periodDays(p)) }} ngày làm việc</template>
          <template v-else-if="form.mode === 'hours'">{{ fmtDuration(minutesBetween(p.fromTime, p.toTime)) }}</template>
        </p>
      </fieldset>

      <button type="button" class="btn btn--secondary btn--block" @click="addPeriod">
        <Plus :size="20" aria-hidden="true" /> Thêm kỳ nghỉ
      </button>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="reason">Lý do <span class="field__req" aria-hidden="true">*</span></label>
          <textarea id="reason" v-model="form.reason" class="textarea" rows="3" maxlength="500" required :aria-invalid="!!err('reason') || undefined" aria-describedby="reason-err" @input="clearErr('reason')" />
          <span v-if="err('reason')" id="reason-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('reason') }}</span>
        </div>
        <dl class="kv summary">
          <dt>Tổng thời gian nghỉ</dt>
          <dd class="num">
            <template v-if="form.mode === 'full'">{{ fmtNumber(totalDays) }} ngày</template>
            <template v-else>{{ fmtDuration(totalMinutes) }} ({{ fmtNumber(totalDays) }} ngày)</template>
          </dd>
          <dt>Người duyệt</dt>
          <dd>{{ opts.approver }}</dd>
        </dl>
        <p v-if="overBalance" class="notice notice--warn">
          <CircleAlert :size="18" aria-hidden="true" />
          Vượt số ngày {{ form.leaveType }} còn lại ({{ fmtNumber(selectedType.remaining) }} ngày). Đơn sẽ bị từ chối nếu gửi.
        </p>
        <p class="meta"><Info :size="14" aria-hidden="true" style="vertical-align: -2px" /> Số ngày trên app là ước tính theo T2–T6. Frappe HR tính chính thức theo lịch nghỉ lễ của công ty.</p>
      </div>

      <p v-if="serverError" id="server-error" class="notice notice--error" role="alert" tabindex="-1">
        <CircleAlert :size="18" aria-hidden="true" />{{ serverError }}
      </p>
    </form>
  </main>

  <div v-if="opts" class="action-bar" v-bar-height="'--action-space'">
    <button type="submit" form="leave-form" class="btn btn--primary btn--block" :disabled="busy">
      <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
      {{ busy ? 'Đang gửi…' : form.periods.length > 1 ? `Gửi ${form.periods.length} đơn nghỉ` : 'Gửi đơn nghỉ' }}
    </button>
  </div>

  <BottomSheet :ref="(el) => (guard.confirmSheet.value = el)" title="Bỏ đơn đang soạn?">
    <p class="lead">Nội dung bạn đã nhập sẽ bị xóa.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--danger" @click="guard.discard">Bỏ đơn</button>
        <button type="button" class="btn btn--secondary" autofocus @click="guard.keepEditing">Tiếp tục soạn</button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.stack { display: grid; gap: 12px; }
.period__legend { display: flex; align-items: center; justify-content: space-between; inline-size: 100%; font-weight: 600; min-block-size: 40px; }
.period { padding-block-start: 8px; }
.check { display: inline-flex; align-items: center; gap: 10px; font-weight: 600; min-block-size: var(--target-size); cursor: pointer; }
.check input { inline-size: 20px; block-size: 20px; }
.summary { padding: 0; }
.summary dd { font-weight: 600; }
</style>
