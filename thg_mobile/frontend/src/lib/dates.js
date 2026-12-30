// Ngày theo lịch (ngày nghỉ, ngày công) dùng Temporal.PlainDate, không dùng Date,
// để không bị lệch ngày theo múi giờ. Thời điểm (lúc gửi đơn, lúc duyệt) dùng Temporal.Instant.
// Temporal được nạp sẵn trong main.js (polyfill khi trình duyệt chưa hỗ trợ, ví dụ Safari).

export const TZ = 'Asia/Bangkok'
const T = () => globalThis.Temporal
const pad = (n) => String(n).padStart(2, '0')
const WEEKDAY = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const WEEKDAY_LONG = ['', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật']

export const today = () => T().Now.plainDateISO(TZ)
export const todayStr = () => today().toString()
export const nowIso = () => T().Now.instant().toString()
export const pd = (s) => T().PlainDate.from(s)
export const addDays = (s, n) => pd(s).add({ days: n }).toString()
export const compareDates = (a, b) => T().PlainDate.compare(pd(a), pd(b))
export const isWeekend = (s) => pd(s).dayOfWeek >= 6
// Số phút đã qua trong ngày theo giờ Việt Nam (so với 9:00, giờ đủ công…).
export const nowMinutes = () => { const t = T().Now.plainTimeISO(TZ); return t.hour * 60 + t.minute }
// Ngày làm việc (T2–T6) gần nhất trước ngày `s`.
export function prevWorkingDay(s) {
  let d = addDays(s, -1)
  while (isWeekend(d)) d = addDays(d, -1)
  return d
}
// Bây giờ (giờ Việt Nam) đã qua `hour` giờ của ngày `s` chưa. Dùng cho hạn báo nghỉ đột xuất.
export const isPastHour = (s, hour) => T().PlainDateTime.compare(T().Now.plainDateTimeISO(TZ), pd(s).toPlainDateTime({ hour })) > 0
// Ngày làm việc (T2–T6) đầu tiên sau ngày `s`. Lịch nghỉ lễ chính thức do Frappe HR tính.
export function nextWorkingDay(s) {
  let d = addDays(s, 1)
  while (isWeekend(d)) d = addDays(d, 1)
  return d
}

// Số trong ô lịch: chỉ ghi ngày, riêng mùng 1 kèm tháng để thấy chỗ sang tháng mới ("30", "1/12", "2").
export function calDay(s) {
  const d = pd(s)
  return d.day === 1 ? `1/${d.month}` : String(d.day)
}

export function fmtDate(s) {
  if (!s) return ''
  const d = pd(s)
  return `${pad(d.day)}/${pad(d.month)}/${d.year}`
}

export function fmtDateShort(s) {
  const d = pd(s)
  return `${WEEKDAY[d.dayOfWeek]}, ${pad(d.day)}/${pad(d.month)}`
}

export function fmtDateLong(s) {
  const d = pd(s)
  return `${WEEKDAY_LONG[d.dayOfWeek]}, ${pad(d.day)}/${pad(d.month)}/${d.year}`
}

// "Tháng 01/2027" (hai chữ số, như phiếu ngày công, thông báo và Excel): kỳ lương gọi theo tháng của ngày kết thúc kỳ.
export function fmtMonth(s) {
  const d = pd(s)
  // Khoảng trắng không ngắt: "Tháng" không bị tách khỏi số khi chữ to.
  return `Tháng\u00A0${pad(d.month)}/${d.year}`
}

export function fmtRange(a, b) {
  if (!b || a === b) return fmtDate(a)
  const x = pd(a)
  const y = pd(b)
  if (x.year === y.year) return `${pad(x.day)}/${pad(x.month)} – ${pad(y.day)}/${pad(y.month)}/${y.year}`
  return `${fmtDate(a)} – ${fmtDate(b)}`
}

// Số ngày làm việc (T2–T6) trong khoảng, tính cả hai đầu.
// Chỉ để ước tính trên app; số chính thức do Frappe HR tính theo Holiday List của THG.
export function workingDaysBetween(a, b) {
  if (!a || !b || compareDates(a, b) > 0) return 0
  let n = 0
  let d = pd(a)
  const end = pd(b)
  while (T().PlainDate.compare(d, end) <= 0) {
    if (d.dayOfWeek <= 5) n++
    d = d.add({ days: 1 })
  }
  return n
}

export function minutesBetween(from, to) {
  if (!from || !to) return 0
  const a = T().PlainTime.from(from)
  const b = T().PlainTime.from(to)
  const diff = a.until(b, { largestUnit: 'minute' }).minutes
  return Math.max(0, diff)
}

export function fmtTime(isoOrTime) {
  if (!isoOrTime) return '—'
  if (/^\d{2}:\d{2}/.test(isoOrTime)) return isoOrTime.slice(0, 5)
  const z = T().Instant.from(isoOrTime).toZonedDateTimeISO(TZ)
  return `${pad(z.hour)}:${pad(z.minute)}`
}

export function fmtDateTime(iso) {
  const z = T().Instant.from(iso).toZonedDateTimeISO(TZ)
  return `${pad(z.hour)}:${pad(z.minute)} · ${pad(z.day)}/${pad(z.month)}/${z.year}`
}

export function instantToDate(iso) {
  return T().Instant.from(iso).toZonedDateTimeISO(TZ).toPlainDate().toString()
}

const rtf = new Intl.RelativeTimeFormat('vi', { numeric: 'auto' })
// Trả chữ thường ("hôm qua", "3 giờ trước") để ghép giữa câu: "Gửi hôm qua".
// Intl viết hoa "Hôm qua"; dòng nào bắt đầu bằng mốc thời gian thì tự viết hoa chữ đầu.
export function relativeTime(iso) {
  return relativeTimeRaw(iso).toLocaleLowerCase('vi')
}
function relativeTimeRaw(iso) {
  const then = T().Instant.from(iso)
  const now = T().Now.instant()
  const mins = Math.round(then.since(now, { largestUnit: 'minute' }).total('minute'))
  const abs = Math.abs(mins)
  if (abs < 1) return 'vừa xong'
  if (abs < 60) return rtf.format(mins, 'minute')
  const hours = Math.round(mins / 60)
  if (Math.abs(hours) < 24) return rtf.format(hours, 'hour')
  const days = Math.round(hours / 24)
  if (Math.abs(days) < 7) return rtf.format(days, 'day')
  return fmtDate(instantToDate(iso))
}

// Mốc thời gian lùi từ hiện tại, dùng cho dữ liệu minh họa.
export function instantAgo({ days = 0, hours = 0, minutes = 0 } = {}) {
  return T().Now.instant().subtract({ hours: days * 24 + hours, minutes }).toString()
}

export function greeting() {
  const h = T().Now.zonedDateTimeISO(TZ).hour
  if (h < 11) return 'Chào buổi sáng'
  if (h < 14) return 'Chào buổi trưa'
  if (h < 18) return 'Chào buổi chiều'
  return 'Chào buổi tối'
}

// Giờ hẹn (ví dụ lịch phỏng vấn) lưu dạng 'YYYY-MM-DDTHH:MM' theo giờ Việt Nam, giống giá trị của <input type="datetime-local">.
// Việt Nam không đổi giờ theo mùa nên không có giờ bị bỏ qua hay lặp lại.
export function fmtPlainDateTime(s) {
  const [d, t] = s.split('T')
  return `${t.slice(0, 5)}, ${fmtDateLong(d)}`
}
export function nowLocalInput() {
  return T().Now.plainDateTimeISO(TZ).toString().slice(0, 16)
}
// Lịch hẹn gắn với giờ Việt Nam: so thời điểm thật (ZonedDateTime → Instant) với bây giờ.
export function isFutureLocal(s) {
  const at = T().PlainDateTime.from(s).toZonedDateTime(TZ).toInstant()
  return T().Instant.compare(at, T().Now.instant()) > 0
}
