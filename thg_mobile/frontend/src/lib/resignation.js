// Đơn xin nghỉ việc (chốt với người dùng ngày 14/12/2026). Server làm đúng như vậy trong api.py (_notice, RES_*).
// - Duyệt ba bước: trưởng bộ phận (người quản lý trực tiếp) → Phòng Nhân sự → Ban Giám đốc.
// - Thời hạn báo trước theo loại hợp đồng trên hồ sơ (Employee.thg_contract_type), theo Bộ luật Lao động 2019:
//   Điều 35 khoản 1 (45 ngày, 30 ngày, 3 ngày làm việc) và Điều 27 (thử việc không cần báo trước).
//   Báo trước thiếu vẫn gửi được, đơn có cờ để người duyệt thấy. Ngày làm việc chỉ trừ T7, CN, chưa trừ ngày lễ.
import { pd } from './dates.js'

export const RES_REASONS = ['Lương thưởng', 'Môi trường làm việc', 'Định hướng cá nhân', 'Lý do gia đình', 'Sức khỏe', 'Học tập', 'Khác']

export const CONTRACT_NOTICE = {
  'Không xác định thời hạn': { required: 45, unit: 'days' },
  'Xác định thời hạn 12–36 tháng': { required: 30, unit: 'days' },
  'Dưới 12 tháng': { required: 3, unit: 'workdays' },
  'Thử việc': { required: 0, unit: 'days' },
}
export const unitText = (unit) => (unit === 'workdays' ? 'ngày làm việc' : 'ngày')

// Số ngày đã báo trước từ hôm nộp (from) tới ngày làm việc cuối (to), và có đủ so với quy định không.
export function noticeOf(contract, from, to) {
  const rule = CONTRACT_NOTICE[contract] ?? null
  const unit = rule?.unit ?? 'days'
  if (!to || to < from) return { contract: contract || '', required: rule?.required ?? null, unit, given: null, short: false }
  const a = pd(from)
  const b = pd(to)
  let given = 0
  if (unit === 'workdays') {
    for (let d = a.add({ days: 1 }); globalThis.Temporal.PlainDate.compare(d, b) <= 0; d = d.add({ days: 1 })) if (d.dayOfWeek <= 5) given++
  } else given = a.until(b, { largestUnit: 'days' }).days
  return { contract: contract || '', required: rule?.required ?? null, unit, given, short: rule != null && given < rule.required }
}

// Ngày làm việc cuối sớm nhất để đủ báo trước (theo ngày lịch; ngày làm việc thì bỏ T7, CN).
export function earliestLastDay(contract, from) {
  const rule = CONTRACT_NOTICE[contract]
  if (!rule) return ''
  let d = pd(from)
  if (rule.unit === 'workdays') {
    let n = 0
    while (n < rule.required) { d = d.add({ days: 1 }); if (d.dayOfWeek <= 5) n++ }
  } else d = d.add({ days: rule.required })
  return d.toString()
}

export const RES_STATUS = {
  pending_manager: { label: 'Chờ trưởng bộ phận duyệt', tone: 'pending' },
  pending_hr: { label: 'Chờ Phòng Nhân sự duyệt', tone: 'pending' },
  pending_director: { label: 'Chờ Ban Giám đốc duyệt', tone: 'pending' },
  approved: { label: 'Đã duyệt', tone: 'approved' },
  rejected: { label: 'Từ chối', tone: 'rejected' },
  withdrawn: { label: 'Đã rút', tone: 'neutral' },
}
export const RES_PENDING = ['pending_manager', 'pending_hr', 'pending_director']
export const RES_STEPS = [
  { status: 'pending_manager', action: 'approved_manager', who: 'Trưởng bộ phận' },
  { status: 'pending_hr', action: 'approved_hr', who: 'Phòng Nhân sự' },
  { status: 'pending_director', action: 'approved_director', who: 'Ban Giám đốc' },
]
export const RES_ACTION = {
  submitted: 'Nhân viên gửi đơn',
  approved_manager: 'Trưởng bộ phận duyệt',
  approved_hr: 'Phòng Nhân sự duyệt',
  approved_director: 'Ban Giám đốc duyệt',
  rejected: 'Từ chối',
  withdrawn: 'Nhân viên rút đơn',
}
// Vai trò của người từ chối: bước kế sau bước duyệt gần nhất. Đơn không qua trưởng bộ phận thì bắt đầu ở Phòng Nhân sự.
export function resRejectedBy(history, hasManagerStep) {
  const done = history.map((h) => h.action)
  if (done.includes('approved_hr')) return 'Ban Giám đốc'
  return done.includes('approved_manager') || !hasManagerStep ? 'Phòng Nhân sự' : 'Trưởng bộ phận'
}
// Bàn giao tài sản, tài chính sau khi duyệt. Mục mẫu theo ví dụ của người dùng; Phòng Nhân sự sửa được trong Desk.
export const CLEARANCE_DEFAULT = [
  { key: 'laptop', label: 'Laptop và thiết bị', owner: 'hr' },
  { key: 'card', label: 'Thẻ từ, thẻ nhân viên', owner: 'hr' },
  { key: 'advance', label: 'Tạm ứng chưa hoàn', owner: 'accounts' },
  { key: 'expense', label: 'Công nợ, chi phí chưa quyết toán', owner: 'accounts' },
]
export const CLEARANCE_OWNER = { hr: 'Phòng Nhân sự', accounts: 'Kế toán' }
export const CLEARANCE_STATUS = {
  pending: { label: 'Chưa xong', tone: 'pending' },
  done: { label: 'Đã xong', tone: 'approved' },
  na: { label: 'Không áp dụng', tone: 'neutral' },
}

// Tên loại hợp đồng để hiển thị: giữ "12–36" trên một dòng (dấu gạch ngang là chỗ trình duyệt hay bẻ dòng).
export const contractText = (c) => (c || '').replace('–', '\u2060–\u2060')
// Giá trị báo trước không kèm chữ "Báo trước", cho ô nhãn–giá trị.
export function noticeValue(n) {
  if (!n || n.given == null) return ''
  if (n.required === 0) return 'Thử việc, không cần'
  return n.required == null ? `${n.given} ngày` : `${n.given}/${n.required} ${unitText(n.unit)}`
}

// "Báo trước 20/45 ngày" cho dòng meta và chi tiết; null khi hồ sơ chưa có loại hợp đồng.
export function noticeText(n) {
  if (!n || n.required == null) return n?.given != null ? `Báo trước ${n.given} ngày, chưa rõ quy định` : ''
  if (n.required === 0) return 'Thử việc, không cần báo trước'
  return `Báo trước ${n.given}/${n.required} ${unitText(n.unit)}`
}

// Phỏng vấn nghỉ việc (exit interview), thêm ngày 15/12/2026. Mở khi Ban Giám đốc duyệt đơn, chạy song song với bàn
// giao. Phòng Nhân sự hẹn và đổi lịch theo mốc 30 phút; qua giờ hẹn thì tính là đã phỏng vấn (không có bước ghi kết
// quả, không có phiếu khảo sát). Người nghỉ xem lịch hẹn; trưởng bộ phận, Kế toán không thấy phần này. Server làm đúng
// như vậy trong api.py (EXIT_*).
export const EXIT_STATUS = {
  todo: { label: 'Chưa hẹn', tone: 'pending' },
  scheduled: { label: 'Đã hẹn', tone: 'info' },
  done: { label: 'Đã phỏng vấn', tone: 'approved' }, // suy ra khi giờ hẹn đã qua
}
export const EXIT_OPEN = ['todo', 'scheduled']
