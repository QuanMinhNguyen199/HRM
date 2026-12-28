import { CalendarDays, Laptop, Clock, Timer } from '@/lib/icons.js'
import { ADVANCE_TYPE } from '@/lib/leavePolicy.js'
import { fmtRange, fmtDate, todayStr } from './dates.js'
import { fmtNumber, fmtDuration } from './format.js'
import { halfText, halfFrame, HALF_SESSIONS } from './attendance.js'

// Loại đơn trong app và doctype Frappe HR tương ứng.
// THG Checkin Correction và THG Overtime Request là doctype đề xuất trong thg_mobile (chưa có trong Frappe HR chuẩn).
// Không có đơn đổi ca: THG không có chính sách làm ngoài giờ hành chính, làm thêm gửi đơn OT (người dùng chốt 14/12/2026).
export const REQUEST_KINDS = {
  leave: { key: 'leave', desc: 'Cả ngày hoặc nửa ngày', title: 'Đơn nghỉ phép', label: 'Nghỉ phép', verb: 'Gửi đơn nghỉ', icon: CalendarDays, doctype: 'Leave Application', route: 'leave-new' },
  wfh: { key: 'wfh', title: 'Đơn công tác / làm từ xa', label: 'Công tác / Làm từ xa', verb: 'Gửi đơn', icon: Laptop, doctype: 'Attendance Request', route: 'request-new' },
  checkin: { key: 'checkin', desc: 'Quên chấm công hoặc máy chấm công lỗi', title: 'Đơn sửa giờ vào – ra', label: 'Sửa giờ vào – ra', verb: 'Gửi đơn sửa giờ', icon: Clock, doctype: 'THG Checkin Correction', route: 'request-new' },
  ot: { key: 'ot', title: 'Đơn làm thêm giờ (OT)', label: 'Làm thêm giờ (OT)', verb: 'Gửi đơn OT', icon: Timer, doctype: 'THG Overtime Request', route: 'request-new' },
}
export const KIND_LIST = Object.values(REQUEST_KINDS)

export const STATUS = {
  open: { label: 'Chờ duyệt', tone: 'pending' },
  approved: { label: 'Đã duyệt', tone: 'approved' },
  rejected: { label: 'Từ chối', tone: 'rejected' },
  cancelled: { label: 'Đã hủy', tone: 'neutral' },
  // Chỉ dùng cho đề nghị tuyển dụng (On Hold, Filled của Job Requisition).
  on_hold: { label: 'Tạm hoãn', tone: 'hold' },
  filled: { label: 'Đã tuyển đủ', tone: 'approved' },
}

// Quá trình xử lý của đơn từ, cùng cách ghi với tuyển dụng và nghỉ việc: "<Vai trò> <việc>", đang chờ thì "Chờ <vai trò> <việc>"
// (người dùng chốt 28/12/2026). Vai trò do server trả (approverRole); đơn chưa có người duyệt thì chỉ ghi việc.
const APPROVER = { manager: 'Trưởng bộ phận', director: 'Ban Giám đốc', hr: 'Phòng Nhân sự' }
export function requestSteps(r) {
  const who = APPROVER[r.approverRole]
  const steps = {
    submitted: { label: 'Gửi đơn', tone: 'info' },
    approved: { label: who ? `${who} duyệt` : 'Duyệt đơn', tone: 'approved' },
    rejected: { label: who ? `${who} từ chối` : 'Từ chối đơn', tone: 'rejected' },
    cancelled: { label: 'Hủy đơn', tone: 'neutral' },
  }
  const items = r.history.map((h) => ({ ...h, ...steps[h.action] }))
  if (r.status === 'open') {
    const wait = r.approverRole === 'manager' ? 'trưởng bộ phận' : who
    // Đơn của cả phòng chỉ ghi vai trò; đơn gửi đích danh một người thì ghi thêm tên. Mọi tài khoản thấy giống nhau.
    items.push({ pending: true, label: wait ? `Chờ ${wait} duyệt` : STATUS.open.label, by: r.approverRole === 'hr' ? '' : r.approver })
  }
  return items
}

// Tên loại nghỉ hiện trên app. Đơn ứng trọn phép (nhãn [Tạm Ứng Phép] bằng số ngày trừ phép) là "Nghỉ tạm ứng phép";
// đơn cũ chỉ ứng một phần vẫn hiện tên loại gốc kèm "tạm ứng n ngày".
export const isAdvanceLeave = (f) => f.advanceDays > 0 && f.advanceDays + 1e-9 >= (f.deductDays ?? f.totalDays)
export const leaveTypeLabel = (f) => (isAdvanceLeave(f) ? ADVANCE_TYPE : f.leaveType)
const advanceTag = (f) => (f.advanceDays && !isAdvanceLeave(f) ? `tạm ứng ${fmtNumber(f.advanceDays)} ngày` : '')

// Một dòng tóm tắt nội dung đơn, dùng trong danh sách.
export function requestSummary(r) {
  const f = r.fields
  switch (r.kind) {
    case 'leave': {
      const days = fmtNumber(f.totalDays)
      // Đánh dấu ngắn các trường hợp người duyệt cần để ý (chính sách THG): đột xuất, báo muộn, tạm ứng.
      const tag = (f.late ? ' · đột xuất, báo muộn' : f.notice === 'sudden' ? ' · đột xuất' : advanceTag(f) ? ` · ${advanceTag(f)}` : '') + (f.pairId ? ' · kỳ nghỉ tách 2 đơn' : '')
      const type = leaveTypeLabel(f)
      if (f.mode === 'hours') return `${type} · ${fmtDate(f.date)} · ${f.fromTime}–${f.toTime}${tag}`
      if (f.halfDay) return `${type} · ${leaveWhen(f)}${tag}`
      return `${type} · ${fmtRange(f.from, f.to)} · ${days} ngày${tag}`
    }
    case 'wfh':
      return `${f.reasonType === 'On Duty' ? 'Công tác' : 'Làm từ xa'} · ${fmtRange(f.from, f.to)}`
    case 'checkin':
      return `${fmtDate(f.date)} · vào ${f.timeIn || '—'} · ra ${f.timeOut || '—'}`
    case 'ot':
      return `${fmtDate(f.date)} · ${f.fromTime}–${f.toTime} · ${fmtDuration(f.minutes)}`
    default:
      return ''
  }
}

// Tách nội dung đơn thành hai dòng cho danh sách: dòng thời gian (ngày/giờ và thời lượng)
// và dòng chi tiết (loại nghỉ, lý do, ghi chú cần để ý). Dòng thời gian không bị icon và trạng thái chèn ép.
export function requestParts(r) {
  const f = r.fields
  switch (r.kind) {
    case 'leave': {
      const tag = f.late ? 'đột xuất, báo muộn' : f.notice === 'sudden' ? 'đột xuất' : advanceTag(f)
      // Kỳ nghỉ thiếu phép tách thành phép năm + không lương: người duyệt thấy hai đơn là một kỳ.
      const pair = f.pairId ? 'kỳ nghỉ tách 2 đơn' : ''
      const when = f.mode === 'hours'
        ? `${fmtDate(f.date)} · ${f.fromTime}–${f.toTime}`
        : f.halfDay ? leaveWhenShort(f) : `${fmtRange(f.from, f.to)} · ${fmtNumber(f.totalDays)} ngày`
      return { when, detail: [leaveTypeLabel(f), tag, pair].filter(Boolean).join(' · ') }
    }
    case 'wfh':
      return { when: fmtRange(f.from, f.to), detail: f.reasonType === 'On Duty' ? 'Công tác' : 'Làm từ xa' }
    case 'checkin':
      return { when: `${fmtDate(f.date)} · vào ${f.timeIn || '—'} · ra ${f.timeOut || '—'}`, detail: '' }
    case 'ot':
      return { when: `${fmtDate(f.date)} · ${f.fromTime}–${f.toTime} · ${fmtDuration(f.minutes)}`, detail: '' }
    default:
      return { when: '', detail: '' }
  }
}

// Dòng đơn trong danh sách của chính mình: tiêu đề là tên loại đơn ("Nghỉ phép", "Công tác / Làm từ xa"…) cho đồng bộ
// giữa các loại. Loại nghỉ cụ thể chỉ hiện trong chi tiết đơn (người dùng chốt 24/12/2026); dòng chi tiết của đơn
// nghỉ chỉ còn ghi chú cần để ý (đột xuất, tạm ứng, tách 2 đơn).
export function requestRow(r) {
  const { when, detail } = requestParts(r)
  const title = REQUEST_KINDS[r.kind].label
  if (r.kind !== 'leave' || !r.fields.leaveType) return { title, when, detail }
  const type = leaveTypeLabel(r.fields)
  const rest = detail.split(' · ').filter((s) => s && s !== type).join(' · ')
  return { title, when, detail: rest }
}

// Dòng thời gian trên danh sách đơn: nửa ngày một buổi ghi "Buổi sáng · 18/12/2026 · 0,5 ngày", bỏ khung giờ
// (khung giờ của buổi cố định, có trong chi tiết đơn). Trường hợp khác giữ như leaveWhen.
function leaveWhenShort(f) {
  const s = HALF_SESSIONS[f.halfDaySession]
  if (!s || (f.to && f.to !== f.from)) return leaveWhen(f)
  return `${s.label} · ${fmtDate(f.from)} · ${fmtNumber(f.totalDays)}\u00A0ngày`
}

// Thời gian của đơn nghỉ. Nửa ngày: "Nghỉ buổi sáng · 15/12/2026 · 08:00–12:00 · 0,5 ngày";
// đơn cũ chưa có buổi: "Nghỉ nửa ngày · Chưa xác định buổi · 15/12/2026 · 0,5 ngày".
export function leaveWhen(f) {
  if (!f.halfDay) return `${fmtRange(f.from, f.to)} · ${fmtNumber(f.totalDays)}\u00A0ngày`
  // Đơn nhiều ngày có một nửa ngày (kỳ thiếu phép tách hai đơn, hoặc tạo trong Desk): ghi khoảng ngày rồi nói ngày nghỉ nửa.
  if (f.to && f.to !== f.from) {
    const which = f.halfDaySession ? halfText(f.halfDaySession).split(' · ')[0].toLowerCase() : 'nửa ngày, chưa xác định buổi'
    return `${fmtRange(f.from, f.to)} · ${fmtNumber(f.totalDays)}\u00A0ngày · ${fmtDate(f.halfDayDate ?? f.from)} ${which}`
  }
  const [what, frame] = halfText(f.halfDaySession).split(' · ')
  return f.halfDaySession
    ? `${what} · ${fmtDate(f.from)} · ${frame} · ${fmtNumber(f.totalDays)}\u00A0ngày`
    : `${what} · ${frame} · ${fmtDate(f.from)} · ${fmtNumber(f.totalDays)}\u00A0ngày`
}

// Dòng "Sắp nghỉ" ở thẻ phép Trang chủ, tách hai phần để hiện thành hai dòng:
// when: ngày hoặc buổi ("Sáng 18/12", "21/12 – 23/12"); time: khung giờ của buổi (chỉ khi nghỉ nửa ngày một buổi);
// days: số ngày; half: ngày nghỉ nửa trong đơn nhiều ngày. Ngày cùng năm hiện tại bỏ năm, khác năm thì ghi đủ.
export function upcomingLeaveParts(f, today = todayStr()) {
  const year = today.slice(0, 4)
  const d = (s) => (s.slice(0, 4) === year ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : fmtDate(s))
  // Hai đầu cùng một năm khác năm hiện tại: ghi năm một lần ở cuối ("04/01 – 05/01/2027").
  const range = (a, b) => (!b || a === b ? d(a) : `${a.slice(0, 4) === b.slice(0, 4) ? `${a.slice(8, 10)}/${a.slice(5, 7)}` : d(a)} – ${d(b)}`)
  const days = `${fmtNumber(f.totalDays)}\u00A0ngày`
  if (f.mode === 'hours') return { when: d(f.date), time: `${f.fromTime}–\u2060${f.toTime}`, days }
  const s = HALF_SESSIONS[f.halfDaySession]
  const word = s ? s.label.replace('Buổi ', '') : ''
  if (f.halfDay && (!f.to || f.to === f.from)) {
    // Buổi và ngày giữ liền một cụm (khoảng trắng không ngắt) để chữ to không tách "Sáng" khỏi "18/12".
    return { when: s ? `${word[0].toUpperCase()}${word.slice(1)}\u00A0${d(f.from)}` : `Nửa ngày\u00A0${d(f.from)}`, time: s ? halfFrame(f.halfDaySession) : '', days }
  }
  if (f.halfDay) return { when: range(f.from, f.to), time: '', days, half: `${d(f.halfDayDate ?? f.from)} nghỉ ${word || 'nửa ngày'}` }
  return { when: range(f.from, f.to), time: '', days }
}
