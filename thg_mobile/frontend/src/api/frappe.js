// Adapter nối Frappe HR thật qua các API whitelisted trong thg_mobile/api.py.
// Mỗi hàm trả về đúng hình dạng dữ liệu như mock.js, nên giao diện không phải đổi.
// CHƯA chạy thử với instance của THG: cần kiểm tra trên dev-hrm trước khi dùng.

class ApiError extends Error {
  constructor(message, status) { super(message); this.name = status === 0 ? 'NetworkError' : 'ApiError'; this.status = status }
}

function csrfToken() {
  return window.csrf_token && window.csrf_token !== '{{ csrf_token }}' ? window.csrf_token : ''
}

function serverMessage(body) {
  try {
    if (body?._server_messages) {
      const msgs = JSON.parse(body._server_messages).map((m) => JSON.parse(m).message)
      return msgs.join(' ').replace(/<[^>]+>/g, '')
    }
  } catch {}
  return body?.exception?.split(':').slice(1).join(':').trim() || ''
}

async function request(path, { method = 'POST', body, form } = {}) {
  let res
  try {
    res = await fetch(path, {
      method,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(form ? {} : { 'Content-Type': 'application/json' }),
        'X-Frappe-CSRF-Token': csrfToken(),
      },
      body: form ?? (body ? JSON.stringify(body) : undefined),
    })
  } catch {
    throw new ApiError('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.', 0)
  }
  let data = null
  try { data = await res.json() } catch {}
  if (res.status === 401 || res.status === 403) {
    const err = new ApiError(serverMessage(data) || 'Phiên đăng nhập đã hết, hãy đăng nhập lại', res.status)
    err.auth = true
    throw err
  }
  if (!res.ok) throw new ApiError(serverMessage(data) || 'Máy chủ gặp lỗi. Thử lại sau ít phút.', res.status)
  return data?.message
}

const call = (fn, args) => request(`/api/method/thg_mobile.api.${fn}`, { body: args ?? {} })
const outingCall = (fn, args) => request(`/api/method/thg_mobile.outings.${fn}`, { body: args ?? {} })
export const listOutings = (manage = false) => outingCall('list_outings', { manage: manage ? 1 : 0 })
// Giờ ra ngoài lấy từ máy quét mặt; nhân viên chỉ ghi mục đích, nội dung, lý do.
export const updateOuting = (id, fields) => outingCall('update_outing', { name: id, fields })
export const reviewOuting = (id, decision, note, modified) => outingCall('review_outing', { name: id, decision, note, modified })
export const reviewOutings = (items, decision = 'approved', note = '') => outingCall('review_outings', { items, decision, note })

export async function getSession() {
  try { return await call('get_session') } catch (e) { if (e.auth) return null; throw e }
}
export const login = (usr, pwd) => request('/api/method/login', { body: { usr, pwd } }).then(() => call('get_session'))
// Đăng nhập Keycloak (16/12/2026): mở trang đăng nhập của Frappe, nơi Social Login Key Keycloak hiện nút đăng nhập; đăng nhập
// xong Frappe đưa người dùng về lại đúng màn đang mở trong app (redirect-to). Trang ngoài, app không vẽ.
export function ssoLogin(next = '/') {
  const back = __ROUTER_BASE__.replace(/\/$/, '') + next
  location.assign(`/login?redirect-to=${encodeURIComponent(back)}`)
}
export const logout = () => request('/api/method/logout', { method: 'GET' })
export const resetDemo = () => {}

export const getHome = () => call('get_home')
export const getLeaveBalances = () => call('get_leave_balances')
export const getFormOptions = () => call('get_form_options')
export const listMyRequests = () => call('list_my_requests')
export const getRequest = (id) => call('get_request', { name: id })
export const createRequest = (kind, fields) => call('create_request', { kind, fields })
// Kỳ nghỉ thiếu phép: hai đơn (phép năm + không lương) tạo trong cùng một request, lỗi thì không đơn nào được tạo.
export const createLeaveSplit = (fields) => call('create_leave_split', { fields })
export const cancelRequest = (id) => call('cancel_request', { name: id })
// Giấy tờ đính kèm đơn (giấy chứng nhận bệnh viện). File riêng tư; server gắn vào Leave Application sau khi tạo đơn.
export async function uploadAttachment(file) {
  const form = new FormData()
  form.append('file', file, file.name)
  form.append('is_private', '1')
  form.append('folder', 'Home/Attachments')
  const uploaded = await request('/api/method/upload_file', { form })
  return { name: uploaded.file_name ?? file.name, url: uploaded.file_url }
}

export const listApprovals = () => call('list_approvals')
// Cơm trưa: mặc định có ăn, đổi trước 10:20 cùng ngày; Phòng Nhân sự, Kế toán xem số suất theo ngày và theo kỳ.
export const getLunch = (month) => call('get_lunch', month ? { month } : {})
export const setLunchDays = (dates, eat, month) => call('set_lunch_days', { dates, eat: eat ? 1 : 0, ...(month ? { month } : {}) })
export const getLunchDay = (date) => call('get_lunch_day', { date })
export const getLunchPeriod = (month) => call('get_lunch_period', { month })
export const setLunchFor = (employee, date, eat) => call('set_lunch_for', { employee, date, eat: eat ? 1 : 0 })

// Mục tiêu (Goal của Frappe HR): trưởng bộ phận giao theo KRA, hai phía cập nhật tiến độ.
export const getMemberAppraisal = (employee) => call('get_member_appraisal', { employee })
export const saveGoal = (fields) => call('save_goal', { fields })
export const updateGoalProgress = (id, progress) => call('update_goal_progress', { name: id, progress })
export const deleteGoal = (id) => call('delete_goal', { name: id })
// % từng KRA cho riêng một người (Appraisal → bảng KRA), tổng 100%. weights: { tên KRA: % }.
export const saveKraWeights = (employee, weights) => call('save_kra_weights', { employee, weights })

// Phiếu xác nhận ngày công theo kỳ lương (25 tháng trước – 24 tháng này). month: "YYYY-MM" của ngày 24.
export const listWorkdays = () => call('list_workdays')
export const getWorkday = (id) => call('get_workday', { name: id })
export const respondWorkday = (id, decision, note) => call('respond_workday', { name: id, decision, note })
export const listWorkdayPeriods = () => call('list_workday_periods')
export const getWorkdayPeriod = (month) => call('get_workday_period', { month })
export const publishWorkdays = (month, employee) => call('publish_workdays', { month, employee })

// Đơn xin nghỉ việc (THG Resignation Request). Đơn có chữ ký tải lên bằng uploadAttachment rồi gửi letterUrl.
export const getResignationOptions = () => call('get_resignation_options')
export const createResignation = (fields) => call('create_resignation', { fields })
export const listResignations = () => call('list_resignations')
export const getResignation = (id) => call('get_resignation', { name: id })
export const decideResignation = (id, decision, note) => call('decide_resignation', { name: id, decision, note })
export const withdrawResignation = (id) => call('withdraw_resignation', { name: id })
export const updateClearance = (id, key, status, note) => call('update_clearance', { name: id, key, status, note })
// Phỏng vấn nghỉ việc: Phòng Nhân sự hẹn và đổi lịch (mốc 30 phút).
export const scheduleExitInterview = (id, at, place) => call('schedule_exit_interview', { name: id, at, place })
// Quản lý nhân viên (Ban Giám đốc): vai trò, người quản lý, bộ phận, quyền bật/tắt riêng.
// changes: { roles?: string[], reportsTo?: string, department?: string, overrides?: { key: true | false | null } }
export const listEmployees = () => call('list_employees')
export const getEmployeeAdmin = (id) => call('get_employee_admin', { name: id })
export const updateEmployeeAdmin = (id, changes) => call('update_employee_admin', { name: id, changes })
// times: chỉ khi duyệt đơn sửa giờ vào – ra, giờ Phòng Nhân sự đã chốt { in, out, reason }.
// Duyệt hoặc từ chối nhiều đơn một lần; trả { done: [id], failed: [{ id, error }] }.
export const decideRequests = (ids, decision, note) => call('decide_requests', { names: ids, decision, note })
export const decideRequest = (id, decision, note, times = null) =>
  call('decide_request', { name: id, decision, note, ...(times ? { times: JSON.stringify(times) } : {}) })
export const getTeam = () => call('get_team')
export const getTeamLeaveOutlook = () => call('get_team_leave_outlook')

export const getEmployee = () => call('get_employee')
export const getAttendance = () => call('get_attendance')
export const getHolidays = (year) => call('get_holidays', year ? { year } : {})
export const getLateAllowance = () => call('get_late_allowance')
// Chấm công bộ phận (trưởng bộ phận) và toàn công ty (Phòng Nhân sự). Phòng Nhân sự sửa giờ bằng bản ghi điều chỉnh.
export const getAttendanceRow = (employee, date) => call('get_attendance_row', { employee, date })
export const getAttendanceDay = ({ date, scope = 'team', department = '' } = {}) => call('get_attendance_day', { date, scope, department })
export const getAttendanceMonth = ({ month, scope = 'team', department = '' } = {}) => call('get_attendance_month', { month, scope, department })
export const getAttendanceExport = ({ month, department = '' } = {}) => call('get_attendance_export', { month, department })
// `in` là từ khóa của Python nên server nhận time_in, time_out.
export const adjustAttendance = ({ employee, date, in: tin, out: tout, reason }) =>
  call('adjust_attendance', { employee, date, time_in: tin, time_out: tout || '', reason })
// Nhắc chấm công: lựa chọn của từng người, công tắc chung của công ty và khóa VAPID công khai cho thông báo đẩy.
export const getReminderSettings = () => call('get_reminder_settings')
export const setReminder = ({ enabled, subscription = null }) => call('set_reminder', { enabled: enabled ? 1 : 0, subscription })
export const setLunchReminder = ({ enabled, subscription = null }) => call('set_lunch_reminder', { enabled: enabled ? 1 : 0, subscription })
export const listPayslips = () => call('list_payslips')
export const getPayslip = (id) => call('get_payslip', { name: id })

export const getTeamAppraisals = () => call('get_team_appraisals')
export const getAppraisal = () => call('get_appraisal')
export const saveSelfAppraisal = (ratings, reflection) => call('save_self_appraisal', { ratings, reflection })
export const getFeedbackTask = (id) => call('get_feedback_task', { name: id })
export const submitFeedback = (id, ratings, comment) => call('submit_feedback', { name: id, ratings, comment })

export const listIssues = () => call('list_issues')
export const getIssue = (id) => call('get_issue', { name: id })
// Bản tin: Phòng Nhân sự tải PDF lên, server tách thành từng bài (thg_mobile.api.create_issue_from_pdf).
export async function uploadIssuePdf(file, { title, onStage } = {}) {
  if (file.type && file.type !== 'application/pdf') throw new Error('Chỉ nhận file PDF')
  onStage?.('uploading')
  const form = new FormData()
  form.append('file', file, file.name)
  form.append('is_private', '1')
  form.append('folder', 'Home/Attachments')
  const uploaded = await request('/api/method/upload_file', { form })
  onStage?.('structuring')
  return call('create_issue_from_pdf', { file_url: uploaded.file_url, title: title ?? '' })
}
export const publishIssue = (id, { title, exclude = [] } = {}) => call('publish_issue', { name: id, title: title ?? '', exclude })
export const discardIssue = (id) => call('discard_issue', { name: id })

// Tin tuyển dụng: Phòng Nhân sự tạo và sửa bằng form, không đọc từ PDF.
export const listJobs = () => call('list_jobs')
export const getJob = (id) => call('get_job', { name: id })
export const getJobFormOptions = () => call('get_job_form_options')
export const createJob = (data) => call('create_job', { data })
export const updateJob = (id, data) => call('update_job', { name: id, data })
export const unpublishJob = (id) => call('unpublish_job', { name: id })

// Đề nghị tuyển dụng (Job Requisition của Frappe HR).
export const listRequisitions = () => call('list_requisitions')
export const getRequisition = (id) => call('get_requisition', { name: id })
export const createRequisition = (fields) => call('create_requisition', { fields })
export const decideRequisition = (id, decision, note) => call('decide_requisition', { name: id, decision, note })
export const cancelRequisition = (id) => call('cancel_requisition', { name: id })
export const markRequisitionFilled = (id, { unpublish = true } = {}) => call('mark_requisition_filled', { name: id, unpublish: unpublish ? 1 : 0 })

// Hồ sơ ứng tuyển (Job Applicant). CV tải lên bằng uploadAttachment (file riêng tư) rồi gửi kèm createApplicant.
export const listApplicants = ({ job } = {}) => call('list_applicants', job ? { job } : {})
export const getApplicant = (id) => call('get_applicant', { name: id })
export const createApplicant = (fields) => call('create_applicant', { fields })
// Mời phỏng vấn kèm `interview = { at: 'YYYY-MM-DDTHH:MM', place }`. Server gửi email cho ứng viên và báo trưởng bộ phận.
export const decideApplicant = (id, decision, note, interview = null) => call('decide_applicant', { name: id, decision, note, interview })
export const previewApplicantEmail = (id, decision, interview = null) => call('preview_applicant_email', { name: id, decision, interview })

export const listNotifications = () => call('list_notifications')
export const markNotificationRead = (id) => call('mark_notification_read', { name: id })
export const markAllRead = () => call('mark_all_read')

export const isDemo = false
