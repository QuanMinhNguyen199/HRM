<script setup>
// Form chung cho đơn Công tác/WFH, Đổi ca, Sửa giờ vào – ra và Làm thêm giờ.
import { computed, reactive, ref, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { LoaderCircle, CircleAlert, RotateCcw } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import DateInput from '@/components/DateInput.vue'
import { finishTo } from '@/lib/nav.js'
import States from '@/components/States.vue'
import Segmented from '@/components/Segmented.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { useFormGuard } from '@/composables/useFormGuard.js'
import { REQUEST_KINDS } from '@/lib/requests.js'
import { todayStr, compareDates, minutesBetween, workingDaysBetween } from '@/lib/dates.js'
import { fmtDuration, fmtNumber } from '@/lib/format.js'

const route = useRoute()
const router = useRouter()
const kind = route.params.kind
const conf = REQUEST_KINDS[kind]
if (kind === 'leave') router.replace({ name: 'leave-new' })
else if (!conf) router.replace('/khong-tim-thay')

const { data: opts, error: optsError, loading, run } = useAsync(() => api.getFormOptions())

const INITIAL = {
  wfh: () => ({ reasonType: 'Work From Home', from: '', to: '', reason: '' }),
  shift: () => ({ shiftType: '', from: '', to: '', reason: '' }),
  checkin: () => ({ date: '', timeIn: '', timeOut: '', reason: '' }),
  ot: () => ({ date: todayStr(), fromTime: '18:00', toTime: '20:00', reason: '' }),
}
const form = reactive(INITIAL[kind]?.() ?? {})
const blank = JSON.stringify(INITIAL[kind]?.() ?? {})
const isDirty = () => JSON.stringify(form) !== blank
const guard = useFormGuard(`draft-${kind}`, form, { isDirty })

const REASON_HINT = {
  wfh: 'Ví dụ: làm việc tại văn phòng khách hàng, nội dung công việc.',
  shift: 'Ví dụ: phối hợp với đối tác ở múi giờ khác.',
  checkin: 'Ví dụ: quên chấm công ra, máy chấm công lỗi.',
  ot: 'Công việc cần làm ngoài giờ.',
}

const submitted = ref(false)
const busy = ref(false)
const serverError = ref('')
const errors = reactive({})
const err = (k) => (submitted.value ? errors[k] : '')
const clearErr = (k) => delete errors[k]

const otMinutes = computed(() => minutesBetween(form.fromTime, form.toTime))
const rangeDays = computed(() => (form.from ? workingDaysBetween(form.from, form.to || form.from) : 0))
const usesRange = kind === 'wfh' || kind === 'shift'

function onFromChange() {
  if (!form.to || compareDates(form.to, form.from) < 0) form.to = form.from
  clearErr('from')
}

function validate() {
  for (const k of Object.keys(errors)) delete errors[k]
  if (usesRange) {
    if (!form.from) errors.from = 'Chọn ngày bắt đầu.'
    else if (form.to && compareDates(form.to, form.from) < 0) errors.to = 'Ngày kết thúc phải sau ngày bắt đầu.'
  }
  if (kind === 'shift' && !form.shiftType) errors.shiftType = 'Chọn ca muốn đổi sang.'
  if (kind === 'checkin') {
    if (!form.date) errors.date = 'Chọn ngày cần sửa.'
    else if (compareDates(form.date, todayStr()) > 0) errors.date = 'Chỉ sửa được giờ của hôm nay hoặc ngày đã qua.'
    if (!form.timeIn && !form.timeOut) errors.timeIn = 'Nhập ít nhất giờ vào hoặc giờ ra.'
    else if (form.timeIn && form.timeOut && minutesBetween(form.timeIn, form.timeOut) <= 0) errors.timeOut = 'Giờ ra phải sau giờ vào.'
  }
  if (kind === 'ot') {
    if (!form.date) errors.date = 'Chọn ngày làm thêm.'
    if (otMinutes.value <= 0) errors.toTime = 'Giờ kết thúc phải sau giờ bắt đầu.'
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
    const fields = { ...form, reason: form.reason.trim() }
    if (usesRange && !fields.to) fields.to = fields.from
    if (kind === 'ot') fields.minutes = otMinutes.value
    const r = await api.createRequest(kind, fields)
    guard.done()
    toast(`Đã gửi ${conf.title.charAt(0).toLowerCase()}${conf.title.slice(1)}`, 'success')
    finishTo(router, { name: 'request', params: { id: r.id } })
  } catch (e) {
    serverError.value = e.message
    await nextTick()
    document.getElementById('server-error')?.focus()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AppBar :title="conf ? conf.title : 'Đơn'" :back="{ name: 'requests' }" />
  <main id="main" class="page page--with-action">
    <States v-if="loading && !opts" kind="loading" :rows="3" />
    <States v-else-if="optsError && !opts" kind="error" :error="optsError" @retry="run" />

    <form v-else-if="opts && conf" id="req-form" novalidate class="stack" @submit.prevent="submit">
      <p v-if="guard.restored.value" class="notice notice--info">
        <RotateCcw :size="18" aria-hidden="true" /> Đã khôi phục đơn bạn đang soạn dở.
      </p>

      <div class="form-card">
        <!-- Công tác / WFH -->
        <div v-if="kind === 'wfh'" class="field">
          <span class="field__label">Hình thức</span>
          <Segmented v-model="form.reasonType" legend="Hình thức" :options="[{ value: 'Work From Home', label: 'Làm từ xa' }, { value: 'On Duty', label: 'Công tác' }]" />
        </div>

        <!-- Đổi ca -->
        <div v-if="kind === 'shift'" class="field">
          <label class="field__label" for="shiftType">Đổi sang ca <span class="field__req" aria-hidden="true">*</span></label>
          <select id="shiftType" v-model="form.shiftType" class="select" required :aria-invalid="!!err('shiftType') || undefined" aria-describedby="shiftType-help shiftType-err" @change="clearErr('shiftType')">
            <option value="" disabled>Chọn ca</option>
            <option v-for="s in opts.shiftTypes" :key="s" :value="s">{{ s }}</option>
          </select>
          <span id="shiftType-help" class="field__hint">Ca hiện tại theo hồ sơ của bạn sẽ được thay trong khoảng ngày đã chọn.</span>
          <span v-if="err('shiftType')" id="shiftType-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('shiftType') }}</span>
        </div>

        <!-- Khoảng ngày (WFH, đổi ca) -->
        <template v-if="usesRange">
          <div class="field-row">
            <div class="field">
              <label class="field__label" for="from">Từ ngày <span class="field__req" aria-hidden="true">*</span></label>
              <DateInput id="from" v-model="form.from" type="date" required :aria-invalid="!!err('from') || undefined" aria-describedby="from-err" @change="onFromChange" />
            </div>
            <div class="field">
              <label class="field__label" for="to">Đến hết ngày</label>
              <DateInput id="to" v-model="form.to" type="date" :min="form.from || undefined" :aria-invalid="!!err('to') || undefined" aria-describedby="to-err" @change="clearErr('to')" />
            </div>
          </div>
          <span v-if="err('from')" id="from-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('from') }}</span>
          <span v-if="err('to')" id="to-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('to') }}</span>
          <p v-if="rangeDays" class="meta num" aria-live="polite">{{ fmtNumber(rangeDays) }} ngày làm việc</p>
        </template>

        <!-- Sửa giờ vào – ra -->
        <template v-if="kind === 'checkin'">
          <div class="field">
            <label class="field__label" for="date">Ngày cần sửa <span class="field__req" aria-hidden="true">*</span></label>
            <DateInput id="date" v-model="form.date" type="date" :max="todayStr()" required :aria-invalid="!!err('date') || undefined" aria-describedby="date-err" @change="clearErr('date')" />
            <span v-if="err('date')" id="date-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('date') }}</span>
          </div>
          <div class="field-row">
            <div class="field">
              <label class="field__label" for="timeIn">Giờ vào đúng</label>
              <input id="timeIn" v-model="form.timeIn" type="time" class="input" :aria-invalid="!!err('timeIn') || undefined" aria-describedby="time-help timeIn-err" @change="clearErr('timeIn')" />
            </div>
            <div class="field">
              <label class="field__label" for="timeOut">Giờ ra đúng</label>
              <input id="timeOut" v-model="form.timeOut" type="time" class="input" :aria-invalid="!!err('timeOut') || undefined" aria-describedby="time-help timeOut-err" @change="clearErr('timeOut')" />
            </div>
          </div>
          <span id="time-help" class="field__hint">Để trống ô nào không cần sửa.</span>
          <span v-if="err('timeIn')" id="timeIn-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('timeIn') }}</span>
          <span v-if="err('timeOut')" id="timeOut-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('timeOut') }}</span>
        </template>

        <!-- Làm thêm giờ -->
        <template v-if="kind === 'ot'">
          <div class="field">
            <label class="field__label" for="date">Ngày làm thêm <span class="field__req" aria-hidden="true">*</span></label>
            <DateInput id="date" v-model="form.date" type="date" required :aria-invalid="!!err('date') || undefined" aria-describedby="date-err" @change="clearErr('date')" />
            <span v-if="err('date')" id="date-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('date') }}</span>
          </div>
          <div class="field-row">
            <div class="field">
              <label class="field__label" for="fromTime">Từ giờ</label>
              <input id="fromTime" v-model="form.fromTime" type="time" class="input" step="900" />
            </div>
            <div class="field">
              <label class="field__label" for="toTime">Đến giờ</label>
              <input id="toTime" v-model="form.toTime" type="time" class="input" step="900" :aria-invalid="!!err('toTime') || undefined" aria-describedby="toTime-err" @change="clearErr('toTime')" />
            </div>
          </div>
          <span v-if="err('toTime')" id="toTime-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('toTime') }}</span>
          <p class="meta num" aria-live="polite">Tổng: {{ fmtDuration(otMinutes) }}</p>
        </template>
      </div>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="reason">Lý do <span class="field__req" aria-hidden="true">*</span></label>
          <textarea id="reason" v-model="form.reason" class="textarea" rows="3" maxlength="500" required :aria-invalid="!!err('reason') || undefined" aria-describedby="reason-help reason-err" @input="clearErr('reason')" />
          <span id="reason-help" class="field__hint">{{ REASON_HINT[kind] }}</span>
          <span v-if="err('reason')" id="reason-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('reason') }}</span>
        </div>
        <dl class="kv">
          <dt>Người duyệt</dt>
          <dd>{{ opts.approver || 'Chưa đặt người duyệt, Phòng Nhân sự xử lý' }}</dd>
        </dl>
      </div>

      <p v-if="serverError" id="server-error" class="notice notice--error" role="alert" tabindex="-1">
        <CircleAlert :size="18" aria-hidden="true" />{{ serverError }}
      </p>
    </form>
  </main>

  <div v-if="opts && conf" class="action-bar" v-bar-height="'--action-space'">
    <button type="submit" form="req-form" class="btn btn--primary btn--block" :disabled="busy">
      <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
      {{ busy ? 'Đang gửi…' : conf.verb }}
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
</style>
