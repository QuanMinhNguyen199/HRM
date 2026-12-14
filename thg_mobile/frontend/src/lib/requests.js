import { CalendarDays, Laptop, Repeat, Clock, Timer } from '@/lib/icons.js'
import { fmtRange, fmtDate } from './dates.js'
import { fmtNumber, fmtDuration } from './format.js'
import { halfText, HALF_SESSIONS } from './attendance.js'

// Loại đơn trong app và doctype Frappe HR tương ứng.
// THG Checkin Correction và THG Overtime Request là doctype đề xuất trong thg_mobile (chưa có trong Frappe HR chuẩn).
export const REQUEST_KINDS = {
  leave: { key: 'leave', desc: 'Cả ngày hoặc nửa ngày, nhiều kỳ nghỉ', title: 'Đơn nghỉ phép', label: 'Nghỉ phép', verb: 'Gửi đơn nghỉ', icon: CalendarDays, doctype: 'Leave Application', route: 'leave-new' },
  wfh: { key: 'wfh', desc: 'Làm việc từ xa hoặc đi công tác', title: 'Đơn công tác / WFH', label: 'Công tác / WFH', verb: 'Gửi đơn', icon: Laptop, doctype: 'Attendance Request', route: 'request-new' },
  shift: { key: 'shift', desc: 'Đăng ký ca khác trong một khoảng ngày', title: 'Đơn đổi ca', label: 'Đổi ca', verb: 'Gửi đơn đổi ca', icon: Repeat, doctype: 'Shift Request', route: 'request-new' },
  checkin: { key: 'checkin', desc: 'Quên chấm công hoặc máy chấm công lỗi', title: 'Đơn sửa giờ vào – ra', label: 'Sửa giờ vào – ra', verb: 'Gửi đơn sửa giờ', icon: Clock, doctype: 'THG Checkin Correction', route: 'request-new' },
  ot: { key: 'ot', desc: 'Đăng ký giờ làm ngoài ca', title: 'Đơn làm thêm giờ (OT)', label: 'Làm thêm giờ (OT)', verb: 'Gửi đơn OT', icon: Timer, doctype: 'THG Overtime Request', route: 'request-new' },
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
  pending_director: { label: 'Chờ Ban Giám đốc', tone: 'pending' },
}

// Một dòng tóm tắt nội dung đơn, dùng trong danh sách.
export function requestSummary(r) {
  const f = r.fields
  switch (r.kind) {
    case 'leave': {
      const days = fmtNumber(f.totalDays)
      // Đánh dấu ngắn các trường hợp người duyệt cần để ý (chính sách THG): đột xuất, báo muộn, tạm ứng.
      const tag = f.late ? ' · đột xuất, báo muộn' : f.notice === 'sudden' ? ' · đột xuất' : f.advanceDays ? ` · tạm ứng ${fmtNumber(f.advanceDays)} ngày` : ''
      if (f.mode === 'hours') return `${f.leaveType} · ${fmtDate(f.date)} · ${f.fromTime}–${f.toTime}${tag}`
      if (f.halfDay) return `${f.leaveType} · ${leaveWhen(f)}${tag}`
      return `${f.leaveType} · ${fmtRange(f.from, f.to)} · ${days} ngày${tag}`
    }
    case 'wfh':
      return `${f.reasonType === 'On Duty' ? 'Công tác' : 'Làm việc từ xa'} · ${fmtRange(f.from, f.to)}`
    case 'shift':
      return `${f.shiftType} · ${fmtRange(f.from, f.to)}`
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
      const tag = f.late ? 'đột xuất, báo muộn' : f.notice === 'sudden' ? 'đột xuất' : f.advanceDays ? `tạm ứng ${fmtNumber(f.advanceDays)} ngày` : ''
      const when = f.mode === 'hours'
        ? `${fmtDate(f.date)} · ${f.fromTime}–${f.toTime}`
        : f.halfDay ? leaveWhenShort(f) : `${fmtRange(f.from, f.to)} · ${fmtNumber(f.totalDays)} ngày`
      return { when, detail: [f.leaveType, tag].filter(Boolean).join(' · ') }
    }
    case 'wfh':
      return { when: fmtRange(f.from, f.to), detail: f.reasonType === 'On Duty' ? 'Công tác' : 'Làm việc từ xa' }
    case 'shift':
      return { when: fmtRange(f.from, f.to), detail: f.shiftType }
    case 'checkin':
      return { when: `${fmtDate(f.date)} · vào ${f.timeIn || '—'} · ra ${f.timeOut || '—'}`, detail: '' }
    case 'ot':
      return { when: `${fmtDate(f.date)} · ${f.fromTime}–${f.toTime} · ${fmtDuration(f.minutes)}`, detail: '' }
    default:
      return { when: '', detail: '' }
  }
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
  // Đơn nhiều ngày có một nửa ngày (chỉ tạo được trong Desk): ghi khoảng ngày rồi nói ngày nghỉ nửa.
  if (f.to && f.to !== f.from) {
    const which = f.halfDaySession ? halfText(f.halfDaySession).split(' · ')[0].toLowerCase() : 'nửa ngày, chưa xác định buổi'
    return `${fmtRange(f.from, f.to)} · ${fmtNumber(f.totalDays)}\u00A0ngày · ${fmtDate(f.halfDayDate ?? f.from)} ${which}`
  }
  const [what, frame] = halfText(f.halfDaySession).split(' · ')
  return f.halfDaySession
    ? `${what} · ${fmtDate(f.from)} · ${frame} · ${fmtNumber(f.totalDays)}\u00A0ngày`
    : `${what} · ${frame} · ${fmtDate(f.from)} · ${fmtNumber(f.totalDays)}\u00A0ngày`
}
