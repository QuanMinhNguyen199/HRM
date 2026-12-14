<script setup>
// Phòng Nhân sự sửa giờ chấm công của một người trong một ngày.
// Log máy giữ nguyên; server lưu một bản ghi điều chỉnh (giờ mới, lý do, người sửa) và báo cho người được sửa.
// Trước khi lưu, sheet cho xem số phút muộn/sớm và quỹ tháng sau khi sửa, theo cùng quy tắc giờ công (lib/attendance.js).
// Ngày có đơn sửa giờ vào – ra đang chờ: sheet chuyển sang "duyệt đơn và chốt giờ". Giờ điền sẵn theo đơn, Phòng Nhân sự
// đối chiếu log máy, sửa nếu cần rồi lưu một lần: đơn được duyệt và giờ được sửa cùng lúc (người dùng chốt 14/12/2026).
import { computed, nextTick, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { CircleAlert, LoaderCircle, Info } from '@/lib/icons.js'
import BottomSheet from '@/components/BottomSheet.vue'
import TimeInput from '@/components/TimeInput.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { workDay, LATE_ALLOWANCE_MIN, isHalfStatus, halfOff } from '@/lib/attendance.js'
import { fmtDateLong, fmtMonth, relativeTime } from '@/lib/dates.js'
import { fmtDuration, initials } from '@/lib/format.js'

const emit = defineEmits(['saved', 'approved'])
const route = useRoute()
const sheet = ref(null)
const row = ref(null)
// Đơn sửa giờ đang duyệt cùng lần sửa này (null: Phòng Nhân sự tự sửa).
const req = ref(null)
const reqFailed = ref(false)
const form = reactive({ in: '', out: '', reason: '' })
const errors = reactive({ in: '', out: '', reason: '' })
// Chữ gõ trong ô giờ không đọc được (TimeInput báo khi rời ô).
const bad = reactive({ in: false, out: false })
const BAD_TIME = 'Chưa hiểu giờ này. Gõ số như 830, 8:30 hoặc 17:30.'
function onBad(k, v) {
  bad[k] = v
  if (v) errors[k] = BAD_TIME
  else if (errors[k] === BAD_TIME) errors[k] = ''
}
const busy = ref(false)
const failure = ref('')
// Bản nháp theo người và ngày: lỡ đóng sheet rồi mở lại thì không mất chữ đã nhập.
const drafts = new Map()
const keyOf = (r) => `${r.employee.id}|${r.date}`

function show(r, request, initial) {
  if (row.value) drafts.set(keyOf(row.value), { ...form })
  row.value = r
  req.value = request
  Object.assign(form, drafts.get(keyOf(r)) ?? initial)
  Object.assign(errors, { in: '', out: '', reason: '' })
  Object.assign(bad, { in: false, out: false })
  failure.value = ''
  sheet.value.open()
}
// Mở từ bảng công. Ngày có đơn sửa giờ đang chờ thì duyệt đơn đó luôn, không sửa tay riêng.
async function open(r) {
  reqFailed.value = false
  if (r.pendingFix) {
    try {
      const x = await api.getRequest(r.pendingFix)
      if (x.status === 'open' && x.canDecide) return openForRequest(r, x)
    } catch {
      reqFailed.value = true
    }
  }
  show(r, null, { in: r.in ?? '', out: r.out ?? '', reason: '' })
}
// Mở từ đơn: giờ trong đơn điền sẵn, ô nhân viên để trống thì giữ giờ đang tính.
function openForRequest(r, x) {
  reqFailed.value = false
  show(r, x, { in: x.fields.timeIn || r.in || '', out: x.fields.timeOut || r.out || '', reason: `Theo đơn ${x.id}: ${x.fields.reason}` })
}
function onClose() {
  if (row.value) drafts.set(keyOf(row.value), { ...form })
}
defineExpose({ open, openForRequest })
const reqAsked = computed(() => req.value && `Vào ${req.value.fields.timeIn || 'giữ nguyên'} · Ra ${req.value.fields.timeOut || 'giữ nguyên'}`)
// Đang ở chính màn chi tiết của đơn này thì không cần link mở đơn.
const reqLink = computed(() => req.value && !(route.name === 'approval-detail' && route.params.id === req.value.id))

const machine = computed(() => {
  const m = row.value?.machine
  if (!m || (!m.in && !m.out)) return 'Không có log máy trong ngày này'
  return `Vào ${m.in ?? '—'} · Ra ${m.out ?? '—'}`
})
// Xem trước: phần thiếu trong ngày sau khi sửa và quỹ còn lại của tháng (bỏ phần thiếu cũ của ngày này).
const preview = computed(() => {
  const r = row.value
  if (!r || !form.in || (form.out && form.out <= form.in)) return null
  // Nghỉ nửa ngày đã duyệt: ngày này không tính muộn, sớm (lib/attendance.js, classifyDay).
  const w = isHalfStatus(r.status) ? { late: 0, early: 0, short: 0 } : workDay(form.in, form.out || null)
  const monthTotal = Math.max(0, (r.monthShort ?? 0) - (r.shortMinutes ?? 0) + w.short)
  return {
    late: w.late, early: w.early,
    left: Math.max(0, LATE_ALLOWANCE_MIN - monthTotal),
    over: Math.max(0, monthTotal - LATE_ALLOWANCE_MIN),
    leftBefore: Math.max(0, LATE_ALLOWANCE_MIN - (r.monthShort ?? 0)),
  }
})
const changed = computed(() => row.value && (form.in !== (row.value.in ?? '') || form.out !== (row.value.out ?? '')))

async function save() {
  Object.assign(errors, { in: '', out: '', reason: '' })
  failure.value = ''
  if (bad.in) errors.in = BAD_TIME
  else if (!form.in) errors.in = 'Nhập giờ vào.'
  if (bad.out) errors.out = BAD_TIME
  else if (form.out && form.in && form.out <= form.in) errors.out = 'Giờ ra phải sau giờ vào.'
  if (!form.reason.trim()) errors.reason = 'Nhập lý do sửa. Người này sẽ thấy lý do trong thông báo.'
  // Duyệt đơn thì giờ có thể trùng giờ đang tính (vd. máy đã có giờ đúng): vẫn duyệt được.
  if (!req.value && !errors.in && !errors.out && !errors.reason && !changed.value) errors.in = 'Giờ chưa thay đổi so với hiện tại.'
  const first = ['in', 'out', 'reason'].find((k) => errors[k])
  if (first) {
    await nextTick()
    document.getElementById(`adj-${first}`)?.focus()
    return
  }
  busy.value = true
  try {
    const r = row.value
    if (req.value) {
      const done = await api.decideRequest(req.value.id, 'approved', '', { in: form.in, out: form.out || null, reason: form.reason.trim() })
      drafts.delete(keyOf(r))
      row.value = null
      req.value = null
      sheet.value.close()
      toast(`Đã duyệt đơn và chốt giờ cho ${r.employee.name}.`, 'success')
      emit('approved', done)
      emit('saved')
      return
    }
    const updated = await api.adjustAttendance({ employee: r.employee.id, date: r.date, in: form.in, out: form.out || null, reason: form.reason.trim() })
    drafts.delete(keyOf(r))
    row.value = null
    sheet.value.close()
    toast(`Đã sửa giờ của ${r.employee.name} và báo cho người này.`, 'success')
    emit('saved', updated)
  } catch (e) {
    failure.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <BottomSheet ref="sheet" :title="req ? 'Duyệt đơn và chốt giờ' : 'Sửa giờ chấm công'" @close="onClose">
    <form v-if="row" id="adj-form" class="adj" novalidate @submit.prevent="save">
      <div class="who">
        <span class="avatar" aria-hidden="true">{{ initials(row.employee.name) }}</span>
        <span class="who__body">
          <span class="who__name">{{ row.employee.name }}</span>
          <span class="who__sub num">{{ fmtDateLong(row.date) }}</span>
        </span>
      </div>

      <div v-if="req" class="asked">
        <p class="machine__label">Nhân viên đề nghị · đơn {{ req.id }}</p>
        <p class="asked__time num">{{ reqAsked }}</p>
        <p class="asked__reason">{{ req.fields.reason }}</p>
        <RouterLink v-if="reqLink" :to="{ name: 'approval-detail', params: { id: req.id } }" class="asked__link">Xem đơn, hoặc từ chối</RouterLink>
      </div>
      <p v-else-if="reqFailed" class="notice notice--info">
        <Info :size="18" aria-hidden="true" />
        <span>Ngày này có đơn sửa giờ {{ row.pendingFix }} đang chờ nhưng chưa tải được. Sửa tay ở đây thì đơn vẫn chờ duyệt.</span>
      </p>
      <p class="machine num"><span class="machine__label">Log máy chấm công</span>{{ machine }}</p>
      <p v-if="row.adjusted" class="notice notice--info">
        <Info :size="18" aria-hidden="true" />
        <span>Đã sửa lần trước bởi {{ row.adjusted.by }}, {{ relativeTime(row.adjusted.at) }}. Lý do: {{ row.adjusted.reason }}</span>
      </p>

      <div class="field-row">
        <div class="field">
          <label class="field__label" for="adj-in">Giờ vào <span class="field__req" aria-hidden="true">*</span></label>
          <TimeInput id="adj-in" v-model="form.in" required enterkeyhint="next"
                     :aria-invalid="!!errors.in" :aria-describedby="errors.in ? 'adj-in-err adj-time-hint' : 'adj-time-hint'"
                     @update:invalid="onBad('in', $event)" />
        </div>
        <div class="field">
          <label class="field__label" for="adj-out">Giờ ra</label>
          <TimeInput id="adj-out" v-model="form.out" :after="form.in" enterkeyhint="next"
                     :aria-invalid="!!errors.out" :aria-describedby="errors.out ? 'adj-out-err adj-time-hint' : 'adj-time-hint'"
                     @update:invalid="onBad('out', $event)" />
        </div>
      </div>
      <p v-if="errors.in" id="adj-in-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ errors.in }}</p>
      <p v-if="errors.out" id="adj-out-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ errors.out }}</p>
      <p id="adj-time-hint" class="field__hint">Chỉ cần gõ số, ví dụ 830 hoặc 5:30. App tự hiểu sáng hay chiều. Để trống giờ ra nếu người này chưa về.</p>

      <div class="field">
        <label class="field__label" for="adj-reason">Lý do sửa <span class="field__req" aria-hidden="true">*</span></label>
        <textarea id="adj-reason" v-model="form.reason" class="textarea" maxlength="280" rows="2" required
                  :aria-invalid="!!errors.reason" :aria-describedby="errors.reason ? 'adj-reason-err' : 'adj-reason-hint'"
                  placeholder="Ví dụ: Máy chấm công tầng 3 lỗi sáng nay, đã đối chiếu camera" />
        <p v-if="errors.reason" id="adj-reason-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ errors.reason }}</p>
        <p v-else id="adj-reason-hint" class="field__hint">{{ req ? 'Người gửi đơn sẽ thấy giờ đã chốt và lý do này.' : 'Người được sửa sẽ thấy lý do này.' }} Log máy vẫn được giữ lại.</p>
      </div>

      <div class="after" aria-live="polite">
        <p class="after__label">Sau khi sửa</p>
        <p v-if="!preview" class="after__text">Nhập giờ vào để xem kết quả.</p>
        <template v-else>
          <p class="after__text num">
            <template v-if="row.half">{{ halfOff(row.half.session) }} đã duyệt: ngày này không tính đi muộn, về sớm</template>
            <template v-else-if="!preview.late && !preview.early">Không đi muộn, không về sớm</template>
            <template v-else>
              <template v-if="preview.late">Vào muộn {{ preview.late }} phút</template><template v-if="preview.late && preview.early">, </template><template v-if="preview.early">{{ preview.late ? 'về' : 'Về' }} sớm {{ preview.early }} phút</template>
            </template>
          </p>
          <p class="after__meta num">
            Quỹ {{ fmtMonth(row.date).toLowerCase() }}:
            <strong v-if="preview.over">hết quỹ, vượt {{ fmtDuration(preview.over) }}</strong>
            <strong v-else>còn {{ fmtDuration(preview.left) }}</strong>
            (trước khi sửa còn {{ fmtDuration(preview.leftBefore) }})
          </p>
        </template>
      </div>

      <p v-if="failure" class="notice notice--error" role="alert"><CircleAlert :size="18" aria-hidden="true" />{{ failure }}</p>
    </form>

    <template #footer>
      <button type="submit" form="adj-form" class="btn btn--primary btn--block" :disabled="busy">
        <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
        {{ busy ? 'Đang lưu…' : req ? 'Duyệt đơn và lưu giờ' : 'Lưu giờ đã sửa' }}
      </button>
    </template>
  </BottomSheet>
</template>

<style scoped>
.adj { display: grid; gap: 14px; }
.who { display: flex; align-items: center; gap: 12px; }
.who__body { display: grid; min-inline-size: 0; }
.who__name { font-weight: 600; line-height: var(--lh-row); overflow-wrap: break-word; }
.who__sub { color: var(--text-2); font-size: var(--fs-row-sub); line-height: var(--lh-row-sub); }
.machine { display: grid; gap: 2px; padding: 12px 14px; border-radius: var(--r-md); background: var(--surface); font-weight: 500; }
.machine__label { font-size: var(--fs-meta); line-height: var(--lh-meta); color: var(--text-3); font-weight: 500; }
.asked { display: grid; gap: 2px; padding: 12px 14px; border-radius: var(--r-md); border: 1px solid var(--hairline-strong); }
.asked__time { font-weight: 600; }
.asked__reason { color: var(--text-2); font-size: var(--fs-row-sub); line-height: var(--lh-row-sub); overflow-wrap: break-word; }
.asked__link { justify-self: start; display: inline-flex; align-items: center; min-block-size: var(--target-size); color: var(--ink); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
.after { display: grid; gap: 2px; padding: 12px 14px; border-radius: var(--r-md); border: 1px solid var(--hairline-strong); }
.after__label { font-size: var(--fs-meta); line-height: var(--lh-meta); color: var(--text-3); font-weight: 500; }
.after__text { font-weight: 600; }
.after__meta { font-size: var(--fs-row-sub); line-height: var(--lh-row-sub); color: var(--text-2); }
</style>
