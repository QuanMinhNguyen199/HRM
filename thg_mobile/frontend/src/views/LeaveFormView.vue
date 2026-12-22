<script setup>
import { computed, reactive, ref, nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Trash2, LoaderCircle, CircleAlert, Info, RotateCcw, FileUp, FileText } from '@/lib/icons.js'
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
import { todayStr, addDays, compareDates, isWeekend, fmtDate, fmtRange, fmtMonth } from '@/lib/dates.js'
import { planLeave, suddenDeadline, needsCertificate, isLate, POLICY, advanceCap, advanceMonth, ADVANCE_TYPE } from '@/lib/leavePolicy.js'
import { fmtNumber } from '@/lib/format.js'
import { HALF_SESSIONS, halfFrame } from '@/lib/attendance.js'
import { leaveWhen } from '@/lib/requests.js'
import { FEATURES } from '@/lib/features.js'

const router = useRouter()
const { data: opts, error: optsError, loading, run } = useAsync(() => api.getFormOptions())

// Chỉ nghỉ cả ngày hoặc nửa ngày (THG chốt ngày 11/12/2026, bỏ nghỉ theo giờ).
// session: buổi nghỉ của kỳ nửa ngày, 'am' (08:00–12:00) hoặc 'pm' (13:30–18:00). Bắt buộc khi nghỉ nửa ngày.
const blankPeriod = () => ({ from: '', to: '', date: '', session: '' })
const SESSION_OPTIONS = Object.entries(HALF_SESSIONS).map(([value, s]) => ({ value, label: s.label, frame: halfFrame(value) }))
// Một kỳ nửa ngày dạng chữ: "Nghỉ buổi sáng · 15/12/2026 · 08:00–12:00 · 0,5 ngày".
const halfLabel = (p) => leaveWhen({ halfDay: true, halfDaySession: p.session || null, from: p.date, totalDays: 0.5 })
// handover: người nhận việc gấp.
const form = reactive({ leaveType: '', mode: 'full', periods: [blankPeriod()], reason: '', handover: '' })
const isDirty = () => !!(form.leaveType || form.reason || form.periods.some((p) => p.from || p.date))
const guard = useFormGuard('draft-leave', form, { isDirty })
// Bản nháp cũ có thể còn hình thức 'Theo giờ' đã bỏ.
watch(() => form.mode, (m) => { if (m !== 'full' && m !== 'half') form.mode = 'full' }, { immediate: true })
// Đang tắt nhiều kỳ (lib/features.js): bản nháp cũ có nhiều kỳ thì chỉ giữ kỳ đầu.
watch(() => form.periods.length, (n) => { if (!FEATURES.leavePeriods && n > 1) form.periods.splice(1) }, { immediate: true })

const submitted = ref(false)
const busy = ref(false)
const serverError = ref('')
const errors = reactive({})

// Phép năm chỉ dành cho người đã ký hợp đồng chính thức (chính sách THG).
// "Nghỉ tạm ứng phép" là loại riêng ngay sau phép năm (người dùng chốt 22/12/2026): ứng phép của tháng sau, tối đa 1 ngày;
// nghỉ dài hơn thì phần còn lại là nghỉ không lương. Frappe HR không có loại này: đơn gửi đi là phép năm kèm nhãn tạm ứng.
// Nghỉ có phép chỉ dùng phép đã tích lũy, không tự hỏi tạm ứng nữa.
const leaveTypes = computed(() => {
  const list = (opts.value?.leaveTypes ?? []).filter((t) => t.role !== 'annual' || opts.value.annual?.official !== false)
  const i = list.findIndex((t) => t.role === 'annual')
  if (!FEATURES.leaveAdvance || i < 0) return list
  const advance = { name: ADVANCE_TYPE, role: 'advance', remaining: null, includeHoliday: list[i].includeHoliday }
  return [...list.slice(0, i + 1), advance, ...list.slice(i + 1)]
})
const selectedType = computed(() => leaveTypes.value.find((t) => t.name === form.leaveType))
const annualType = computed(() => leaveTypes.value.find((t) => t.role === 'annual'))
const isAdvance = computed(() => selectedType.value?.role === 'advance')
const advanceMonthLabel = computed(() => fmtMonth(`${advanceMonth()}-01`).toLowerCase())
// Tạm ứng được bao nhiêu ngày, hoặc vì sao chưa được: còn nợ, hết quỹ năm, còn phép (dùng Nghỉ có phép trước).
// later: số ngày sẽ ứng được sau khi dùng hết phép còn lại, để Nghỉ có phép gợi ý đúng loại cho những ngày sau.
const advanceInfo = computed(() => {
  const t = annualType.value
  const a = opts.value?.annual
  if (!t || !a) return { days: 0, later: 0, kind: 'unknown', why: 'chưa đọc được số phép năm của bạn' }
  const left = Math.max(0, t.remaining ?? 0)
  if (a.debt > 0) return { days: 0, later: 0, kind: 'debt', why: `bạn còn nợ ${fmtNumber(a.debt)} ngày phép đã ứng, chưa được bù` }
  const room = Math.floor((a.quota - a.used - a.pending - left) * 2 + 1e-9) / 2
  const later = Math.max(0, Math.min(advanceCap(a), room))
  if (later <= 0) return { days: 0, later: 0, kind: 'quota', why: `đã hết quỹ ${a.quota} ngày phép của năm` }
  if (left >= 0.5) return { days: 0, later, kind: 'hasLeave', left, why: `bạn còn ${fmtNumber(left)} ngày phép, dùng Nghỉ có phép trước, hết phép mới tạm ứng` }
  return { days: later, later, why: '' }
})
// Chọn Nghỉ tạm ứng phép mà chưa ứng được: ẩn phần còn lại của form (người dùng 22/12/2026), chỉ để lý do và một nút
// chuyển sang loại dùng được. Ngày, lý do đã nhập vẫn giữ trong form, chuyển loại là thấy lại.
const advanceBlocked = computed(() => isAdvance.value && !!advanceInfo.value.why)
const blockedText = computed(() => {
  const v = advanceInfo.value
  if (v.kind === 'hasLeave') return `Bạn còn ${fmtNumber(v.left)} ngày phép. Dùng Nghỉ có phép trước, hết phép mới tạm ứng được.`
  if (v.kind === 'debt') return `Bạn còn nợ ${fmtNumber(opts.value.annual.debt)} ngày phép đã ứng, chưa được bù nên chưa tạm ứng tiếp được.`
  if (v.kind === 'quota') return `Bạn đã dùng hết quỹ ${opts.value.annual.quota} ngày phép của năm nên không tạm ứng được.`
  return 'Chưa đọc được số phép năm của bạn. Tải lại trang hoặc liên hệ Phòng Nhân sự.'
})
const blockedSwitch = computed(() => (advanceInfo.value.kind === 'hasLeave' ? annualType.value?.name : advanceInfo.value.kind === 'unknown' ? '' : unpaidType.value))
async function switchType(name) {
  form.leaveType = name
  clearErr('leaveType')
  await nextTick()
  document.getElementById('leaveType')?.focus()
}
// Dòng gợi ý dưới Loại nghỉ: nói trước khi chọn ngày.
const typeHint = computed(() => {
  const t = selectedType.value
  if (t?.role === 'annual' && t.remaining != null) {
    const left = `Còn ${fmtNumber(Math.max(0, t.remaining))} ngày phép.`
    // Hết phép (dưới nửa ngày): chỉ luôn sang loại dùng được, khỏi phải chọn ngày rồi mới thấy lỗi.
    return t.remaining < 0.5 ? `${left} Hết phép thì gửi đơn ${afterAnnual.value}.` : left
  }
  if (!isAdvance.value) return ''
  const v = advanceInfo.value
  if (v.why) return ''
  // Hai điều cần biết trước khi chọn ngày: ứng bao nhiêu, trả bằng cách nào. Nghỉ quá số ngày ứng thì thông báo phía dưới
  // và Thông tin đơn nói phần không lương, nên không nhắc ở đây (người dùng 22/12/2026: gợi ý quá dài).
  return `Ứng tối đa ${fmtNumber(v.days)} ngày từ phép ${advanceMonthLabel.value}. Tháng đó bạn sẽ không được cộng phép.`
})
const unpaidType = computed(() => leaveTypes.value.find((t) => t.role === 'lwp')?.name ?? '')

// Giấy chứng nhận của bệnh viện: bắt buộc với loại nghỉ role 'sick'. File chỉ giữ trong bộ nhớ, không lưu vào bản nháp.
const CERT_MAX = 10 * 1024 * 1024
const cert = ref(null)
const needsCert = computed(() => needsCertificate(selectedType.value?.role))
const certSize = computed(() => (cert.value ? `${fmtNumber(Math.max(0.1, Math.round(cert.value.size / 1024 / 102.4) / 10))} MB` : ''))
function onCertChange(e) {
  const f = e.target.files?.[0]
  e.target.value = ''
  if (!f) return
  if (!(f.type.startsWith('image/') || f.type === 'application/pdf' || /\.pdf$/i.test(f.name))) {
    errors.cert = 'Chỉ nhận ảnh hoặc file PDF.'
    submitted.value = true
    return
  }
  if (f.size > CERT_MAX) {
    errors.cert = 'File quá 10 MB. Chụp lại hoặc nén file.'
    submitted.value = true
    return
  }
  cert.value = f
  clearErr('cert')
}
function removeCert() {
  cert.value = null
  nextTick(() => document.getElementById('cert')?.focus())
}

// Ngày không tính nghỉ: cuối tuần và ngày lễ trong Holiday List của người gửi (server trả về), như Frappe HR đếm.
// Loại nghỉ tính cả ngày lễ (Include Holiday trên Frappe HR) thì đếm mọi ngày.
const holidays = computed(() => new Set(opts.value?.holidays ?? []))
const isHoliday = (d) => holidays.value.has(d)
const isOff = (d) => !selectedType.value?.includeHoliday && (isWeekend(d) || isHoliday(d))
// Ngày nghỉ của một kỳ, để đếm số ngày và tách kỳ thành phần dùng phép và phần không lương.
function workDates(from, to) {
  const out = []
  if (!from) return out
  for (let d = from; compareDates(d, to || from) <= 0; d = addDays(d, 1)) if (!isOff(d)) out.push(d)
  return out
}
// Ngày lễ rơi vào một kỳ (không tính cuối tuần), để ghi rõ vì sao số ngày ít hơn.
function holidaysIn(from, to) {
  const out = []
  if (!from || selectedType.value?.includeHoliday) return out
  for (let d = from; compareDates(d, to || from) <= 0; d = addDays(d, 1)) if (isHoliday(d) && !isWeekend(d)) out.push(d)
  return out
}
const nextWork = (d) => { let x = addDays(d, 1); while (isOff(x)) x = addDays(x, 1); return x }
function periodDays(p) {
  if (form.mode === 'half') return p.date && !isOff(p.date) ? 0.5 : 0
  return workDates(p.from, p.to || p.from).length
}
const totalDays = computed(() => Math.round(form.periods.reduce((n, p) => n + periodDays(p), 0) * 100) / 100)
const overBalance = computed(() => !['annual', 'advance'].includes(selectedType.value?.role) && selectedType.value?.remaining != null && totalDays.value > selectedType.value.remaining)

// Áp chính sách cho từng kỳ nghỉ, theo thứ tự ngày: đột xuất, báo muộn (trừ x1,5), tạm ứng hay nghỉ không lương.
const periodStart = (p) => (form.mode === 'full' ? p.from : p.date)
const plan = computed(() => {
  const t = selectedType.value
  const periods = form.periods
    .map((p, i) => ({ i, start: periodStart(p), days: Math.round(periodDays(p) * 100) / 100 }))
    .filter((p) => p.start && p.days > 0)
    .sort((a, b) => a.start.localeCompare(b.start))
  // Chưa tạm ứng được (còn phép, còn nợ, hết quỹ): không tính gì, lỗi đã nói ở ô Loại nghỉ.
  if (t?.role === 'advance' && advanceInfo.value.why) return planLeave({ role: 'other', periods })
  if (t?.role === 'advance') {
    // Tạm ứng: coi số ngày được ứng như số phép còn lại; phần vượt là nghỉ không lương (tách đơn như phép năm thiếu phép).
    const p = planLeave({ role: 'annual', remaining: advanceInfo.value.days, annual: opts.value?.annual, periods, choice: 'unpaid', allowAdvance: false })
    for (const r of p.rows) if (!r.unpaid) r.advance = r.deduct
    return p
  }
  return planLeave({ role: t?.role, remaining: t?.remaining, annual: opts.value?.annual, periods, choice: 'unpaid', allowAdvance: false })
})
// Tóm tắt cuối form chỉ hiện khi đã chọn ít nhất một ngày (form trống thì "Tổng cộng 0 ngày" không nói gì).
const hasDate = computed(() => form.periods.some((p) => periodStart(p)))
const rowOf = (i) => plan.value.rows.find((r) => r.i === i)
const suddenRows = computed(() => plan.value.rows.filter((r) => r.notice === 'sudden'))
const lateRows = computed(() => plan.value.rows.filter((r) => r.late))
const afterRows = computed(() => plan.value.rows.some((r) => r.notice === 'after'))
const annualDeduct = computed(() => plan.value.rows.filter((r) => !r.unpaid).reduce((n, r) => n + r.deduct, 0))
const unpaidDays = computed(() => Math.round(plan.value.rows.reduce((n, r) => n + (r.unpaidDays || 0), 0) * 100) / 100)
const advanceDays = computed(() => Math.round(plan.value.rows.reduce((n, r) => n + (r.advance || 0), 0) * 100) / 100)
// Số đơn sẽ tạo trên Frappe HR: kỳ bị tách thành hai đơn (phép năm hoặc tạm ứng + không lương).
const appCount = computed(() => form.periods.reduce((n, _, i) => n + (rowOf(i)?.split ? 2 : 1), 0))
let sentApps = 0 // số đơn đã tạo qua các lần gửi, cho thông báo cuối
// Nghỉ có phép: ô "Đến hết ngày" chỉ cho chọn tới ngày còn đủ phép, để mỗi đơn nằm trong số phép còn lại; những ngày sau
// nhân viên gửi thêm đơn Nghỉ tạm ứng phép hoặc Nghỉ không lương, trưởng bộ phận duyệt từng đơn (15/12 và 22/12/2026).
// Báo muộn (x1,5) thì mỗi ngày nghỉ tốn 1,5 ngày phép. Phép lẻ nửa ngày dùng hình thức Nửa ngày.
const annualCap = computed(() => selectedType.value?.role === 'annual' && selectedType.value.remaining != null)
const capFactor = (from) => (isLate(from, 'annual') ? POLICY.latePenalty : 1)
function maxTo(p) {
  if (!annualCap.value || !p.from) return null
  const days = Math.floor(selectedType.value.remaining / capFactor(p.from) + 1e-9)
  if (days < 1) return null
  let n = 0
  let last = null
  for (let d = p.from, i = 0; n < days && i < 400; d = addDays(d, 1), i++) if (!isOff(d)) { n++; last = d }
  return last
}
// Không đủ phép cho kỳ đang chọn (còn dưới 1 ngày khi nghỉ cả ngày, dưới nửa ngày khi nghỉ nửa ngày): chặn gửi.
// Ngày kết thúc vượt mức đã báo ngay dưới ô ngày, nên không báo lần nữa ở đây.
const overCap = computed(() => form.mode === 'full' && form.periods.some((p) => maxTo(p) && p.to && compareDates(p.to, maxTo(p)) > 0))
const shortBlocked = computed(() => selectedType.value?.role === 'annual' && plan.value.short > 0 && !overCap.value)
// Sau Nghỉ có phép, gợi ý loại nào cho những ngày còn lại.
const afterAnnual = computed(() => (FEATURES.leaveAdvance && advanceInfo.value.later > 0 ? `${ADVANCE_TYPE} (tối đa ${fmtNumber(advanceInfo.value.later)} ngày) hoặc ${unpaidType.value || 'Nghỉ không lương'}` : unpaidType.value || 'Nghỉ không lương'))

// Ngày đi làm lại: ngày làm việc sau kỳ nghỉ cuối (nghỉ nửa ngày thì vẫn đi làm buổi còn lại).
const backOn = computed(() => {
  if (form.mode !== 'full') return ''
  const last = form.periods.map((p) => p.to || p.from).filter(Boolean).sort().at(-1)
  return last ? nextWork(last) : ''
})

function addPeriod() {
  const last = form.periods.at(-1)
  const p = blankPeriod()
  if (form.mode === 'full' && (last.to || last.from)) p.from = p.to = addDays(last.to || last.from, 1)
  if (form.mode === 'half' && last.date) p.date = nextWork(last.date)
  form.periods.push(p)
  nextTick(() => document.getElementById(`p${form.periods.length - 1}-from`)?.focus())
}
function removePeriod(i) {
  form.periods.splice(i, 1)
}
function onFromChange(p) {
  if (!p.to || compareDates(p.to, p.from) < 0) p.to = p.from
  const cap = maxTo(p)
  if (cap && compareDates(p.to, cap) > 0) p.to = cap
}

function validate() {
  for (const k of Object.keys(errors)) delete errors[k]
  if (!form.leaveType) errors.leaveType = 'Chọn loại nghỉ.'
  // Frappe HR từ chối đơn vượt số dư của loại nghỉ có giới hạn (trừ phép năm, đã có tạm ứng/nghỉ không lương ở dưới).
  else if (overBalance.value) errors.leaveType = `Vượt số ngày ${form.leaveType} còn lại (${fmtNumber(selectedType.value.remaining)} ngày). Giảm số ngày nghỉ hoặc chọn loại nghỉ khác.`
  const dates = []
  form.periods.forEach((p, i) => {
    if (form.mode === 'full') {
      if (!p.from) errors[`p${i}-from`] = 'Chọn ngày bắt đầu.'
      else if (p.to && compareDates(p.to, p.from) < 0) errors[`p${i}-to`] = 'Ngày kết thúc phải sau ngày bắt đầu.'
      else if (maxTo(p) && p.to && compareDates(p.to, maxTo(p)) > 0) errors[`p${i}-to`] = `Phép năm chỉ đủ đến hết ${fmtDate(maxTo(p))}. Ngày sau đó gửi thêm đơn ${afterAnnual.value}.`
      else if (!workDates(p.from, p.to || p.from).length) errors[`p${i}-from`] = 'Khoảng ngày này chỉ có ngày cuối tuần hoặc ngày lễ.'
    } else {
      if (!p.date) errors[`p${i}-date`] = 'Chọn ngày nghỉ.'
      else if (isOff(p.date)) errors[`p${i}-date`] = isWeekend(p.date) ? 'Ngày này là cuối tuần.' : 'Ngày này là ngày lễ.'
      else if (dates.includes(p.date)) errors[`p${i}-date`] = 'Ngày này đã có trong một kỳ nghỉ khác. Nghỉ cả hai buổi thì chọn hình thức Cả ngày.'
      dates.push(p.date)
      if (!HALF_SESSIONS[p.session]) errors[`p${i}-session`] = 'Chọn buổi sáng hoặc buổi chiều.'
    }
  })
  // Các kỳ nghỉ không được chồng nhau.
  if (form.mode === 'full') {
    const sorted = form.periods.map((p, i) => ({ ...p, i, to: p.to || p.from })).filter((p) => p.from).sort((a, b) => a.from.localeCompare(b.from))
    for (let k = 1; k < sorted.length; k++) {
      if (compareDates(sorted[k].from, sorted[k - 1].to) <= 0) errors[`p${sorted[k].i}-from`] = 'Kỳ nghỉ này trùng với một kỳ khác.'
    }
  }
  if (isAdvance.value && advanceInfo.value.why) errors.leaveType = `Chưa tạm ứng được: ${advanceInfo.value.why}.`
  if (shortBlocked.value) errors.choice = `Còn ${fmtNumber(selectedType.value.remaining)} ngày phép năm, không đủ cho kỳ này. Đổi hình thức hoặc ngày, hoặc gửi đơn ${afterAnnual.value}.`
  if (!shortBlocked.value && plan.value.rows.some((r) => r.unpaidDays > 0) && !unpaidType.value) errors.choice = 'Không tìm thấy loại Nghỉ không lương trên Frappe HR. Liên hệ Phòng Nhân sự.'
  if (needsCert.value && !cert.value) errors.cert = 'Đính kèm giấy chứng nhận của bệnh viện.'
  if (!form.reason.trim()) errors.reason = 'Nhập lý do.'
  return Object.keys(errors)
}

// Gửi nhiều kỳ là nhiều lần gọi API. Nếu lỗi giữa chừng: các kỳ đã gửi được bỏ khỏi form và liệt kê ở đầu,
// lần gửi lại chỉ gửi các kỳ còn lại, dùng lại mã lô và file đã tải lên, nên không tạo đơn trùng.
const sentPeriods = ref([])
let batchId = ''
let uploaded = null
const periodLabel = (p) => (form.mode === 'full' ? fmtRange(p.from, p.to || p.from) : halfLabel(p))
// Các kỳ đã chọn ngày, cho phần "Thông tin đơn". Chỉ một kỳ thì dòng Tổng cộng ngay dưới đã nói số ngày,
// nên dòng kỳ chỉ ghi khoảng ngày; nhiều kỳ thì mỗi dòng giữ số ngày để đối chiếu với tổng.
const recapPeriods = computed(() => {
  const list = form.periods.filter((p) => (form.mode === 'full' ? p.from : p.date))
  return list.map((p) => (form.mode === 'full'
    ? fmtRange(p.from, p.to || p.from) + (form.periods.length > 1 ? ` · ${fmtNumber(periodDays(p))} ngày` : '')
    : halfLabel(p)))
})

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
  const done = []
  try {
    batchId ||= `b-${Date.now().toString(36)}` // các kỳ gửi cùng lần, để kiểm tra "nợ phép cũ" không tính lẫn nhau
    // Tải giấy chứng nhận lên một lần, các kỳ nghỉ cùng dùng file đó.
    if (needsCert.value && uploaded?.file !== cert.value) uploaded = { file: cert.value, url: await api.uploadAttachment(cert.value) }
    const certificate = needsCert.value ? uploaded.url : undefined
    const common = () => ({ reason: form.reason.trim(), handover: form.handover.trim() || undefined, certificate, batch: batchId })
    // Tạm ứng gửi lên là phép năm kèm số ngày ứng; Frappe HR không có loại "Nghỉ tạm ứng phép".
    const sentType = isAdvance.value ? annualType.value.name : form.leaveType
    const unpaidPolicy = (totalDays) => ({ leaveType: unpaidType.value, convertedFrom: sentType, deductDays: totalDays })
    for (const [i, p] of form.periods.entries()) {
      const row = rowOf(i)
      const notice = row?.notice ?? 'planned'
      if (row?.split) {
        // Thiếu phép: phần đầu kỳ dùng hết phép còn lại, phần sau là nghỉ không lương (quy định 14/12/2026).
        // Server tách kỳ theo lịch nghỉ của Frappe HR và tạo hai đơn trong một lần gọi: lỗi thì không đơn nào được tạo.
        const to = p.to || p.from
        await api.createLeaveSplit({ leaveType: annualType.value.name, from: p.from, to, totalDays: periodDays(p), paidDays: row.paidDays, late: row.late || undefined, advance: isAdvance.value || undefined, notice, ...common() })
        sentApps += 2
      } else {
        const base = form.mode === 'full'
          ? { mode: 'full', from: p.from, to: p.to || p.from, halfDay: false, totalDays: periodDays(p) }
          : { mode: 'full', from: p.date, to: p.date, halfDay: true, halfDaySession: p.session, totalDays: 0.5 }
        const policy = row?.unpaid
          ? unpaidPolicy(base.totalDays)
          : { leaveType: sentType, deductDays: row?.deduct ?? base.totalDays, advanceDays: row?.advance || undefined, late: row?.late || undefined }
        await api.createRequest('leave', { ...base, ...policy, notice, ...common() })
        sentApps++
      }
      done.push(i)
      sentPeriods.value.push(periodLabel(p))
    }
    const total = sentApps
    sentApps = 0
    guard.done()
    sentPeriods.value = []
    batchId = ''
    uploaded = null
    toast(total > 1 ? `Đã gửi ${total} đơn nghỉ phép` : 'Đã gửi đơn nghỉ phép', 'success')
    finishTo(router, { name: 'requests' })
  } catch (e) {
    if (done.length) form.periods = form.periods.filter((_, i) => !done.includes(i))
    run() // số dư có thể đã đổi (các kỳ vừa gửi, hoặc đơn khác vừa được duyệt, hủy)
    serverError.value = e.message
    await nextTick()
    document.getElementById(sentPeriods.value.length ? 'partial' : 'server-error')?.focus()
  } finally {
    busy.value = false
  }
}

const err = (k) => (submitted.value ? errors[k] : '')
function clearErr(k) { delete errors[k] }
</script>

<template>
  <AppBar title="Đơn nghỉ phép" :back="{ name: 'requests' }" />
  <main id="main" class="page" :class="{ 'page--with-action': !advanceBlocked }">
    <States v-if="loading && !opts" kind="loading" :rows="3" />
    <States v-else-if="optsError && !opts" kind="error" :error="optsError" @retry="run" />

    <form v-else-if="opts" id="leave-form" novalidate class="stack" aria-labelledby="leave-h" @submit.prevent="submit">
      <h2 id="leave-h" class="visually-hidden">Thông tin đơn nghỉ</h2>

      <div v-if="sentPeriods.length" id="partial" class="notice notice--warn" role="alert" tabindex="-1">
        <CircleAlert :size="18" aria-hidden="true" />
        <span>
          Đã gửi <span class="num">{{ sentPeriods.length }}</span> kỳ: <span class="num">{{ sentPeriods.join('; ') }}</span>.
          Các kỳ bên dưới chưa gửi được. Bấm Gửi lại để gửi tiếp, kỳ đã gửi không bị gửi trùng.
        </span>
      </div>

      <p v-if="guard.restored.value" class="notice notice--info">
        <RotateCcw :size="18" aria-hidden="true" /> Đã khôi phục đơn bạn đang soạn dở.
      </p>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="leaveType">Loại nghỉ <span class="field__req" aria-hidden="true">*</span></label>
          <select id="leaveType" v-model="form.leaveType" class="select" required :aria-invalid="!!err('leaveType') || undefined" aria-describedby="leaveType-err leaveType-hint" @change="clearErr('leaveType')">
            <option value="" disabled>Chọn loại nghỉ</option>
            <option v-for="t in leaveTypes" :key="t.name" :value="t.name">
              {{ t.name }}
            </option>
          </select>
          <p v-if="typeHint" id="leaveType-hint" class="field__hint num">{{ typeHint }}</p>
          <template v-if="advanceBlocked">
            <p id="leaveType-hint" class="notice notice--warn num" role="status">
              <CircleAlert :size="18" aria-hidden="true" /><span>{{ blockedText }}</span>
            </p>
            <button v-if="blockedSwitch" type="button" class="btn btn--secondary btn--block" @click="switchType(blockedSwitch)">Chuyển sang {{ blockedSwitch }}</button>
          </template>
          <span v-if="err('leaveType')" id="leaveType-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('leaveType') }}</span>
        </div>

        <div v-if="!advanceBlocked" class="field">
          <span class="field__label" id="mode-label">Hình thức nghỉ</span>
          <Segmented v-model="form.mode" legend="Hình thức nghỉ" :options="[{ value: 'full', label: 'Cả ngày' }, { value: 'half', label: 'Nửa ngày' }]" />
        </div>
      </div>

      <!-- Chưa tạm ứng được thì ẩn từ đây tới hết form, kể cả nút gửi. -->
      <template v-if="!advanceBlocked">
      <fieldset v-for="(p, i) in form.periods" :key="i" class="form-card period">
        <legend class="period__legend">
          <!-- Một kỳ: "Thời gian nghỉ", khớp nhãn "Thời gian" ở chi tiết đơn và không lẫn với kỳ lương, kỳ đánh giá.
               Nhiều kỳ (FEATURES.leavePeriods) mới đánh số "Kỳ nghỉ 1, 2…" (người dùng chốt 22/12/2026). -->
          <span>{{ form.periods.length > 1 ? `Kỳ nghỉ ${i + 1}` : 'Thời gian nghỉ' }}</span>
          <button v-if="form.periods.length > 1" type="button" class="btn btn--ghost btn--sm" :aria-label="`Xóa kỳ nghỉ ${i + 1}`" @click="removePeriod(i)">
            <Trash2 :size="18" aria-hidden="true" /> Xóa
          </button>
        </legend>

        <template v-if="form.mode === 'full'">
          <div class="field-row">
            <div class="field">
              <label class="field__label" :for="`p${i}-from`">Từ ngày <span class="field__req" aria-hidden="true">*</span></label>
              <DateInput :id="`p${i}-from`" v-model="p.from" type="date" :min="addDays(todayStr(), -30)" required :aria-invalid="!!err(`p${i}-from`) || undefined" :aria-describedby="`p${i}-from-err`" @change="onFromChange(p); clearErr(`p${i}-from`)" />
            </div>
            <div class="field">
              <label class="field__label" :for="`p${i}-to`">Đến hết ngày</label>
              <DateInput :id="`p${i}-to`" v-model="p.to" type="date" :min="p.from || undefined" :max="maxTo(p) || undefined" :aria-invalid="!!err(`p${i}-to`) || undefined" :aria-describedby="`p${i}-to-err`" @change="clearErr(`p${i}-to`)" />
            </div>
          </div>
          <span v-if="err(`p${i}-from`)" :id="`p${i}-from-err`" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err(`p${i}-from`) }}</span>
          <!-- Phép năm: nói rõ ngày cuối còn đủ phép và cách xin những ngày sau. -->

          <span v-if="err(`p${i}-to`)" :id="`p${i}-to-err`" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err(`p${i}-to`) }}</span>
        </template>

        <template v-else>
          <div class="field">
            <label class="field__label" :for="`p${i}-date`">Ngày nghỉ <span class="field__req" aria-hidden="true">*</span></label>
            <DateInput :id="`p${i}-date`" v-model="p.date" type="date" required :aria-invalid="!!err(`p${i}-date`) || undefined" :aria-describedby="`p${i}-date-err`" @change="clearErr(`p${i}-date`)" />
            <span v-if="err(`p${i}-date`)" :id="`p${i}-date-err`" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err(`p${i}-date`) }}</span>
          </div>
          <!-- Buổi nghỉ: bắt buộc, khung giờ hiện ngay trong lựa chọn (quy định THG 11/12/2026). -->
          <fieldset class="session" :aria-describedby="err(`p${i}-session`) ? `p${i}-session-err` : undefined">
            <legend class="field__label session__legend">Buổi nghỉ <span class="field__req" aria-hidden="true">*</span></legend>
            <label v-for="(o, k) in SESSION_OPTIONS" :key="o.value" class="option">
              <input :id="k === 0 ? `p${i}-session` : undefined" v-model="p.session" type="radio" :name="`p${i}-session`" :value="o.value" class="radio-dot" required
                     :aria-invalid="!!err(`p${i}-session`) || undefined" @change="clearErr(`p${i}-session`)" />
              <span>
                <span class="option__title">{{ o.label }}</span>
                <span class="option__desc num">{{ o.frame }}</span>
              </span>
            </label>
            <span v-if="err(`p${i}-session`)" :id="`p${i}-session-err`" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err(`p${i}-session`) }}</span>
          </fieldset>
        </template>

      </fieldset>

      <button v-if="FEATURES.leavePeriods" type="button" class="btn btn--secondary btn--block" @click="addPeriod">
        <Plus :size="20" aria-hidden="true" /> Thêm kỳ nghỉ
      </button>

      <!-- Nghỉ đột xuất: hạn báo và mức trừ khi báo muộn (chính sách THG). -->
      <p v-for="r in lateRows.filter((x) => !x.unpaid)" :key="`late-${r.i}`" class="notice notice--warn" role="status">
        <CircleAlert :size="18" aria-hidden="true" />
        <span>Kỳ nghỉ {{ fmtDate(r.start) }} báo muộn (hạn 08:00 ngày {{ fmtDate(suddenDeadline(r.start)) }}). Khi duyệt trừ x{{ POLICY.latePenalty.toString().replace('.', ',') }}: <span class="num">{{ fmtNumber(r.paidDays) }}</span> ngày nghỉ thành <span class="num">{{ fmtNumber(r.deduct) }}</span> ngày phép.</span>
      </p>
      <p v-if="suddenRows.length && suddenRows.length > lateRows.length" class="notice notice--info">
        <Info :size="18" aria-hidden="true" />
        <span>Nghỉ từ hôm nay trở về trước là nghỉ đột xuất, cần báo trước 08:00 ngày hôm sau<template v-if="selectedType?.role === 'annual'">. Báo muộn hơn thì trừ x{{ POLICY.latePenalty.toString().replace('.', ',') }} số ngày nghỉ</template>.</span>
      </p>
      <p v-if="afterRows" class="notice notice--info">
        <Info :size="18" aria-hidden="true" />
        <span>{{ form.leaveType }} gửi được sau khi nghỉ, không tính là nghỉ đột xuất.</span>
      </p>

      <!-- Nghỉ có phép không đủ phép cho kỳ này: đổi ngày, hoặc gửi đơn tạm ứng / không lương cho những ngày sau. -->
      <p v-if="shortBlocked" id="choice" class="notice notice--warn" role="status" tabindex="-1">
        <CircleAlert :size="18" aria-hidden="true" />
        <span>Còn <span class="num">{{ fmtNumber(selectedType.remaining) }}</span> ngày phép năm, không đủ cho kỳ này. Đổi hình thức hoặc ngày, hoặc gửi đơn {{ afterAnnual }}.</span>
      </p>
      <!-- Nghỉ tạm ứng phép dài hơn số ngày được ứng: phần còn lại tự thành đơn nghỉ không lương đi kèm. -->
      <p v-else-if="isAdvance && advanceDays > 0 && unpaidDays > 0" class="notice notice--info" role="status">
        <Info :size="18" aria-hidden="true" />
        <span>Ứng <span class="num">{{ fmtNumber(advanceDays) }}</span> ngày phép {{ advanceMonthLabel }}. <span class="num">{{ fmtNumber(unpaidDays) }}</span> ngày còn lại gửi thành đơn {{ unpaidType || 'Nghỉ không lương' }} riêng, cùng người duyệt.</span>
      </p>
      <span v-if="err('choice') && !shortBlocked" id="choice" class="field__error" tabindex="-1"><CircleAlert :size="16" aria-hidden="true" />{{ err('choice') }}</span>

      <!-- Giấy chứng nhận của bệnh viện: ảnh chụp hoặc PDF, bắt buộc. -->
      <div v-if="needsCert" class="form-card">
        <div class="field">
          <span id="cert-label" class="field__label">Giấy chứng nhận của bệnh viện <span class="field__req" aria-hidden="true">*</span></span>
          <div v-if="cert" class="cert">
            <FileText :size="22" aria-hidden="true" class="cert__icon" />
            <span class="cert__text">
              <span class="cert__name">{{ cert.name }}</span>
              <span class="meta num">{{ certSize }}</span>
            </span>
            <button id="cert" type="button" class="btn btn--ghost btn--sm" :aria-label="`Bỏ file ${cert.name}`" @click="removeCert">
              <Trash2 :size="18" aria-hidden="true" /> Bỏ
            </button>
          </div>
          <label v-else class="drop" :class="{ 'is-invalid': err('cert') }">
            <FileUp :size="24" aria-hidden="true" />
            <span class="drop__title">Chụp ảnh hoặc chọn file</span>
            <input id="cert" type="file" accept="image/*,application/pdf,.pdf" class="visually-hidden" aria-labelledby="cert-label" :aria-invalid="!!err('cert') || undefined" aria-describedby="cert-err" @change="onCertChange" />
          </label>
          <span v-if="err('cert')" id="cert-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('cert') }}</span>
        </div>
      </div>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="reason">Lý do <span class="field__req" aria-hidden="true">*</span></label>
          <textarea id="reason" v-model="form.reason" class="textarea" rows="3" maxlength="500" required :aria-invalid="!!err('reason') || undefined" aria-describedby="reason-err" @input="clearErr('reason')" />
          <span v-if="err('reason')" id="reason-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('reason') }}</span>
        </div>
        <div class="field">
          <label class="field__label" for="handover">Người nhận bàn giao việc gấp</label>
          <input id="handover" v-model="form.handover" class="input" maxlength="140" />
        </div>
      </div>

      <!-- Tóm tắt hệ quả trước khi gửi: tổng ngày nghỉ, phần trừ phép năm, tạm ứng, nghỉ không lương. -->
      <section v-if="hasDate" class="form-card recap" aria-labelledby="recap-h">
        <h3 id="recap-h" class="card-legend">Thông tin đơn</h3>
        <!-- Từng kỳ nghỉ viết đủ một dòng, gồm buổi và khung giờ khi nghỉ nửa ngày. -->
        <ul v-if="recapPeriods.length" class="recap__periods num" aria-label="Các kỳ nghỉ sẽ gửi">
          <li v-for="(t, k) in recapPeriods" :key="k">{{ t }}</li>
        </ul>
        <dl class="kv summary">
          <dt>Tổng cộng</dt>
          <dd class="num">{{ fmtNumber(totalDays) }} ngày<template v-if="form.periods.length > 1">, {{ form.periods.length }} kỳ</template></dd>
          <template v-if="selectedType?.role === 'annual' && annualDeduct > 0">
            <dt>Trừ phép năm</dt>
            <dd class="num">{{ fmtNumber(annualDeduct) }} ngày</dd>
          </template>
          <template v-if="isAdvance && advanceDays > 0">
            <dt>Tạm ứng</dt>
            <dd class="num">{{ fmtNumber(advanceDays) }} ngày phép {{ advanceMonthLabel }}</dd>
          </template>
          <!-- Chỉ Nghỉ tạm ứng phép tự tách phần không lương; Nghỉ có phép vượt số phép bị chặn ở trên, không tách. -->
          <template v-if="isAdvance && unpaidDays > 0">
            <dt>Nghỉ không lương</dt>
            <dd class="num">{{ fmtNumber(unpaidDays) }} ngày</dd>
          </template>
          <template v-if="backOn">
            <dt>Đi làm lại</dt>
            <dd class="num">{{ fmtDate(backOn) }}</dd>
          </template>
          <dt>Người duyệt</dt>
          <!-- Không có người duyệt (vd. Ban Giám đốc không có quản lý trực tiếp): nói rõ thay vì để trống. -->
          <dd>{{ opts.approver || 'Chưa đặt người duyệt. Liên hệ Phòng Nhân sự' }}</dd>
        </dl>
        <p v-if="overBalance" class="notice notice--warn">
          <CircleAlert :size="18" aria-hidden="true" />
          <span>Vượt số ngày {{ form.leaveType }} còn lại ({{ fmtNumber(selectedType.remaining) }} ngày). Giảm số ngày nghỉ hoặc chọn loại nghỉ khác.</span>
        </p>

      </section>

      </template>

      <p v-if="serverError" id="server-error" class="notice notice--error" role="alert" tabindex="-1">
        <CircleAlert :size="18" aria-hidden="true" />{{ serverError }}
      </p>
    </form>
  </main>

  <div v-if="opts && !advanceBlocked" class="action-bar" v-bar-height="'--action-space'">
    <button type="submit" form="leave-form" class="btn btn--primary btn--block" :disabled="busy">
      <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
      {{ busy ? 'Đang gửi…' : sentPeriods.length ? `Gửi lại ${form.periods.length > 1 ? `${form.periods.length} kỳ còn lại` : 'kỳ còn lại'}` : appCount > 1 ? `Gửi ${appCount} đơn nghỉ` : 'Gửi đơn nghỉ' }}
    </button>
  </div>

  <BottomSheet :ref="(el) => (guard.confirmSheet.value = el)" @close="guard.keepEditing" title="Bỏ đơn đang soạn?">
    <p class="lead">Nội dung bạn đã nhập sẽ bị xóa.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--danger" @click="guard.discard">Bỏ đơn</button>
        <button type="button" class="btn btn--secondary" autofocus @click="guard.keepEditing">Soạn tiếp</button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.field__hint { font-size: var(--fs-hint); line-height: var(--lh-hint); color: var(--text-2); padding-inline: 2px; }
.stack { display: grid; gap: 12px; }
.period__legend { display: flex; align-items: center; justify-content: space-between; inline-size: 100%; font-weight: 600; min-block-size: 40px; }
.period { padding-block-start: 8px; }
.check { display: inline-flex; align-items: center; gap: 10px; font-weight: 600; min-block-size: var(--target-size); cursor: pointer; }
.check input { inline-size: 20px; block-size: 20px; }
.summary { padding: 0; }
.recap { display: grid; gap: 10px; }
.recap__periods { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; font-weight: 600; }
.recap__periods li + li { padding-block-start: 6px; border-block-start: 1px solid var(--hairline); }
.session { display: grid; gap: 0; margin-block-start: 4px; }
.session__legend { padding-block-end: 2px; }
.summary dd { font-weight: 600; }
.option { display: grid; grid-template-columns: auto 1fr; gap: 12px; align-items: start; padding-block: 10px; min-block-size: var(--target-size); cursor: pointer; }
.option + .option { border-block-start: 1px solid var(--hairline); }
.option .radio-dot { margin-block-start: 1px; }
.option__title { display: block; font-weight: 600; }
.drop {
  display: grid; justify-items: center; gap: 4px; text-align: center;
  padding: 20px 16px; border-radius: var(--r-md);
  border: 1.5px dashed var(--control-border); background: var(--surface-2);
  color: var(--text-2); cursor: pointer;
}
.drop.is-invalid { border-color: var(--rejected-text); }
.drop:has(input:focus-visible) { outline: 3px solid var(--brand-red-ui); outline-offset: 2px; }
.drop__title { font-weight: 600; color: var(--ink); }
.cert { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: center; padding: 8px 4px 8px 12px; border-radius: var(--r-md); background: var(--surface-2); }
.cert__icon { flex: none; color: var(--text-2); }
/* Chữ phóng to thì nút Bỏ xuống dòng riêng, tên file không bị bẻ từng đoạn. */
.cert__text { flex: 1 1 10rem; display: grid; min-inline-size: 0; }
.cert .btn { margin-inline-start: auto; }
.cert__name { font-weight: 600; overflow-wrap: anywhere; }
.option__desc { display: block; color: var(--text-2); font-size: var(--fs-secondary); line-height: var(--lh-secondary); }
</style>
