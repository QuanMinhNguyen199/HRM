// Quy tắc giờ công của THG (chốt ngày 11/12/2026):
// - Làm 8 tiếng, nghỉ trưa 1,5 tiếng (tự trừ, không cần chấm) nên cần có mặt 9,5 tiếng kể từ giờ vào.
// - Giờ vào tính sớm nhất từ 08:00. Vào 08:00 thì đủ công lúc 17:30, vào 09:00 thì 18:30.
// - Vào sau 09:00 là chấm công muộn. Giờ ra muộn nhất cần có là 18:30; làm thêm không được cộng.
// - Mỗi kỳ lương (25 tháng trước – 24 tháng này) có quỹ 2 giờ cho phần thiếu do vào muộn hoặc về sớm khi chưa đủ 8 tiếng. Dùng hết thì phần thiếu
//   sau đó bị phạt theo quy định công ty (app chỉ báo, không tính tiền phạt).
// Server tính lại đúng quy tắc này trong api.py (_work_day).
import { pd } from './dates.js'

export const LATE_ALLOWANCE_MIN = 120
export const DAY_START = 8 * 60
export const LATE_AFTER = 9 * 60
export const LUNCH_MIN = 90
export const WORK_MIN = 8 * 60

const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
const toHhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
export const requiredOutLabel = (day) => `${day.requiredOut}${day.requiredOutDayOffset ? ` (+${day.requiredOutDayOffset} ngày)` : ''}`

// Một ngày làm việc tại văn phòng. inTime/outTime dạng 'HH:MM' hoặc null.
// Trả: giờ cần ra để đủ công, số phút vào muộn, về sớm, và phần thiếu trừ vào quỹ (= muộn + sớm).
export function workDay(inTime, outTime) {
  if (!inTime) return { requiredOut: null, requiredOutDayOffset: 0, late: 0, early: 0, short: 0 }
  const start = Math.max(toMin(inTime), DAY_START)
  const late = Math.max(0, start - LATE_AFTER)
  const requiredEnd = Math.min(start, LATE_AFTER) + WORK_MIN + LUNCH_MIN
  const requiredOut = toHhmm(requiredEnd % 1440), requiredOutDayOffset = Math.floor(requiredEnd / 1440)
  if (!outTime) return { requiredOut, requiredOutDayOffset, late, early: 0, short: late }
  const early = Math.max(0, requiredEnd - toMin(outTime))
  return { requiredOut, requiredOutDayOffset, late, early, short: late + early }
}

// ---------- Nghỉ nửa ngày (quy định THG xác nhận ngày 11/12/2026) ----------
// Buổi sáng 08:00–12:00, nghỉ trưa 12:00–13:30, buổi chiều 13:30–18:00. Mỗi đơn nửa ngày tính 0,5 ngày phép
// dù hai khung dài khác nhau. Server lưu buổi ở trường thg_half_day_session của Leave Application ('Sáng', 'Chiều'),
// app dùng 'am', 'pm'. Đơn cũ chưa có buổi: session null, hiện "Chưa xác định buổi", không tự đoán.
export const HALF_SESSIONS = {
  am: { label: 'Buổi sáng', off: 'Nghỉ sáng', from: '08:00', to: '12:00' },
  pm: { label: 'Buổi chiều', off: 'Nghỉ chiều', from: '13:30', to: '18:00' }, // đổi từ 18:30 ngày 22/12/2026
}
// Dấu nối chữ (U+2060) sau gạch nối để khung giờ không bị tách thành "08:00–" và "12:00" khi xuống dòng.
export const halfFrame = (session) => (HALF_SESSIONS[session] ? `${HALF_SESSIONS[session].from}–\u2060${HALF_SESSIONS[session].to}` : '')
// "Nghỉ buổi sáng · 08:00–12:00" hoặc "Nghỉ nửa ngày · Chưa xác định buổi".
export function halfText(session) {
  const s = HALF_SESSIONS[session]
  return s ? `Nghỉ ${s.label.toLowerCase()} · ${halfFrame(session)}` : 'Nghỉ nửa ngày · Chưa xác định buổi'
}
// "Nghỉ sáng", "Nghỉ chiều", "Nghỉ nửa ngày": nhãn ngắn trên bảng công.
export const halfOff = (session) => HALF_SESSIONS[session]?.off ?? 'Nghỉ nửa ngày'
// Buổi phải làm khi nghỉ nửa ngày: nghỉ sáng thì làm chiều và ngược lại. Chỉ dùng cho mốc nhắc và nhóm trên bảng
// công, không dùng để tính muộn, sớm (cách tính giờ buổi còn lại chưa chốt).
export const halfWork = (session) => HALF_SESSIONS[session === 'am' ? 'pm' : session === 'pm' ? 'am' : ''] ?? null

// Phân loại một ngày trên bảng công. Server làm đúng như vậy trong api.py (_day_item).
// a: { date, in, out, status?: 'leave' | 'wfh' (Attendance đã đánh dấu hoặc đơn công tác/WFH đã duyệt), mark?: 'Half Day' }
// leave: đơn nghỉ phủ ngày này, { approved: { kind: 'full' | 'half', session }, pending: { kind, session } }.
// - Chỉ đơn ĐÃ DUYỆT mới miễn giờ. Nghỉ nửa ngày đã duyệt: hiện giờ thực tế, không tính muộn, sớm, không trừ quỹ.
//   Cách tính giờ của buổi còn lại chưa được THG chốt, nên app không tự đặt quy tắc cho buổi đó.
// - Đơn đang chờ duyệt không miễn gì: ngày vẫn tính như ngày làm đủ, chỉ kèm pendingLeave để hiện ghi chú.
// - Attendance "Half Day" không có đơn nửa ngày đã duyệt: không coi là nghỉ có phép, tính như ngày làm đủ, kèm halfMark.
export function classifyDay(a, leave = {}, today = '') {
  const ap = leave.approved ?? null
  const out = {
    ...a, lateMinutes: 0, earlyMinutes: 0, shortMinutes: 0, requiredOut: null, requiredOutDayOffset: 0,
    half: null, pendingLeave: ap ? null : leave.pending ?? null, halfMark: false, halfGap: null,
  }
  if (a.status === 'wfh') return { ...out, status: 'wfh' }
  if (a.status === 'leave' || ap?.kind === 'full') return { ...out, status: 'leave' }
  if (ap?.kind === 'half') {
    const session = ap.session ?? null
    // Ngày đã qua mà thiếu log của buổi phải làm: 'none' không có giờ vào – ra, 'out' thiếu giờ ra.
    // Chỉ báo thiếu dữ liệu để gửi đơn sửa giờ, không tính muộn, sớm.
    const gap = today && a.date < today ? (!a.in ? 'none' : !a.out ? 'out' : null) : null
    return { ...out, status: session ? `half_${session}` : 'half', half: { session }, halfGap: gap }
  }
  out.halfMark = a.mark === 'Half Day'
  if (!a.in) return { ...out, status: 'absent' }
  const w = workDay(a.in, a.out)
  // Hôm nay chưa chấm ra: đang trong ngày làm, chưa tính đủ công hay thiếu giờ.
  const status = w.late ? 'late' : w.early ? 'early' : a.out ? 'present' : a.date === today ? 'working' : 'incomplete'
  return { ...out, status, lateMinutes: w.late, earlyMinutes: w.early, shortMinutes: w.short, requiredOut: w.requiredOut,
    requiredOutDayOffset: w.requiredOutDayOffset }
}
// Thứ Bảy, Chủ nhật trên bảng công (người dùng chốt 25/12/2026): thứ Bảy tự ghi làm từ xa, Chủ nhật nghỉ. Có dữ liệu
// thật thì theo dữ liệu: giờ chấm công ('weekend'), ngày lễ, nghỉ phép thứ Bảy. Không tính muộn, sớm, không trừ quỹ.
// Server làm giống trong api.py (_weekend_item).
export function weekendDay(a, leave = {}, holiday = null) {
  const status = a.in || a.out ? 'weekend' : holiday ? 'holiday' : pd(a.date).dayOfWeek === 7 ? 'off'
    : leave.approved?.kind === 'full' ? 'leave' : 'wfh'
  return { ...a, status, holiday, weekend: true, lateMinutes: 0, earlyMinutes: 0, shortMinutes: 0, requiredOut: null,
    requiredOutDayOffset: 0, half: null, pendingLeave: null, pendingFix: null, halfMark: false, halfGap: null }
}
export const isHalfStatus = (s) => s === 'half' || s === 'half_am' || s === 'half_pm'
