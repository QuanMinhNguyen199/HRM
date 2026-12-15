// Việc đang chờ theo từng mục của Quản lý, tính từ get_home. Menu Quản lý (chấm đỏ cạnh tên mục) và chấm trên
// tab Quản lý cùng dùng hàm này, nên tab có chấm khi và chỉ khi một mục trong menu có chấm.
// Chỉ tính mục mà người đó thấy trong menu (ví dụ phiếu nhận xét chỉ tính với trưởng bộ phận).
import { hasRole, allowed, can } from '@/stores/session.js'
import { FEATURES } from '@/lib/features.js'

export const HIRING_ACCESS = ['manager', 'director', 'requisitions.decide', 'applicants.manage', 'jobs.manage']

export function manageTodo(d) {
  const manager = hasRole('manager')
  return {
    approvals: manager || can('attendance.company') ? d.approvalsPending ?? 0 : 0,
    appraisal: manager ? d.feedbackPending ?? 0 : 0,
    hiring: allowed(HIRING_ACCESS) ? (d.requisitionsPending ?? 0) + (d.requisitionsUnposted ?? 0) + (d.applicantsNew ?? 0) + (d.applicantsToReview ?? 0) : 0,
    // Đơn chờ duyệt, người nghỉ chưa được hẹn phỏng vấn, mục bàn giao người này phải kiểm (Kế toán cũng có).
    // Phiếu ngày công bị báo sai: việc của người phát hành.
    workdays: allowed(['attendance.company', 'accounts']) ? d.workdaysDisputed ?? 0 : 0,
    resignations: FEATURES.resignation && allowed(['manager', 'hr', 'director', 'accounts']) ? (d.resignationsPending ?? 0) + (d.exitToSchedule ?? 0) + (d.clearanceMine ?? 0) : 0,
  }
}
// Người xem có duyệt được đề nghị tuyển dụng ở bước hiện tại không. Server trả `canDecide`; server cũ (chưa có
// bước Ban Giám đốc) không trả thì suy theo quyền như trước: Phòng Nhân sự duyệt đề nghị đang mở hoặc tạm hoãn.
export const reqCanDecide = (r) => r?.canDecide ?? (
  (['open', 'on_hold'].includes(r?.status) && can('requisitions.decide')) || (r?.status === 'pending_director' && hasRole('director')))

export const manageTodoTotal = (d) => Object.values(manageTodo(d)).reduce((a, b) => a + b, 0)
