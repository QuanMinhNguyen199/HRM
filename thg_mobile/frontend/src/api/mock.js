// Adapter dữ liệu minh họa. Cùng giao diện hàm với frappe.js.
// Trạng thái lưu trong localStorage để thao tác (gửi đơn, duyệt, nhận xét) còn sau khi tải lại trang.
import { buildDemo, DEMO_HOLIDAY_NAMES, DEMO_HOLIDAYS } from '@/data/demo.js'
import w49 from '@/data/newsletter-w49.js'
import { jobs as seedJobs } from '@/data/jobs.js'
import { buildAssets } from '@/data/assets.js'
import { weightedScore } from '@/data/appraisal.js'
import { todayStr, nowIso, addDays, fmtPlainDateTime, isFutureLocal, nowMinutes, isWeekend, compareDates, pd, prevWorkingDay } from '@/lib/dates.js'
import { EMAIL_TEMPLATES, renderTemplate } from '@/data/emailTemplates.js'
import { LATE_ALLOWANCE_MIN, classifyDay, weekendDay, isHalfStatus, halfWork } from '@/lib/attendance.js'
import { REQUEST_KINDS } from '@/lib/requests.js'
import { POLICY, advanceBlockers, fullDayOnly, seniorityOf } from '@/lib/leavePolicy.js'
import { isInterviewSlot } from '@/lib/slots.js'
import { FEATURES } from '@/lib/features.js'
import { noticeOf, RES_REASONS, RES_PENDING, CLEARANCE_DEFAULT, EXIT_OPEN } from '@/lib/resignation.js'
import { APP_ROLES, PERMS, permsFor } from '@/lib/permissions.js'
import { currentPayMonth, shiftMonth } from '@/lib/workdays.js'
import { nextThreeWeekdays, teamLeaveDays } from '@/lib/teamLeave.js'
import { LUNCH_REMINDER_TITLE, lunchReminderBody, lunchReminderDue } from '@/lib/lunchReminder.js'

const KEY = 'thg-demo-v49' // v49: tài sản mẫu có máy đã thu hồi. v48: đơn mẫu và giờ chấm công mẫu không còn trùng ngày, trái nhau. v47: chấm công mẫu đủ kỳ lương trước và kỳ đang chạy. v46: chữ thông báo mẫu giống server. v45: tài khoản Nhân viên hôm nay ra sớm 40 phút. v44: tài khoản Nhân viên hết quỹ đi muộn, hôm nay vào muộn 12 phút. v43: Ban Giám đốc duyệt đơn của trưởng bộ phận, thêm đơn mẫu của trưởng phòng. v42: phiếu ngày công báo sai mẫu là của tài khoản nhân viên thử. v41: bước đầu của hồ sơ ứng tuyển là Phòng Nhân sự thêm hồ sơ. v40: trưởng bộ phận và Ban Giám đốc không ghi chú khi xử lý hồ sơ ứng tuyển. v39: Ban Giám đốc duyệt hồ sơ ứng tuyển, Phòng Nhân sự gửi thư. v37: loại nghỉ việc riêng có lương (personal) chỉ nghỉ cả ngày. v36: tạo lại sau lần v35 lưu nhầm dữ liệu cũ. v35: lịch sử đề nghị minh họa do Ban Giám đốc duyệt. v34: Ban Giám đốc duyệt đề nghị tuyển dụng, Phòng Nhân sự đăng tin. v33: CV mẫu để xem CV trong app. v32: đơn từ, chấm công, thông báo riêng từng tài khoản thử. v31: bỏ bước Ban Giám đốc duyệt đề nghị tuyển dụng. v30: số dư phép riêng từng tài khoản thử, nhân viên đã hết phép để thử tạm ứng. v29: ra ngoài chỉ xác nhận việc công ty. v28: ngày lễ dương lịch cố định 2026–2027. v27: Trang chủ chỉ hiện cơm trưa hôm nay. v26: cơm trưa tính từ 25/10. v25: cơm trưa xem theo kỳ lương. v24: cơm trưa, mục tiêu (Goal) và % KRA. v23: giới tính trong hồ sơ, đánh giá bỏ KRA và mục tiêu tự đặt. v22: bỏ phiếu khảo sát nghỉ việc. v21: bỏ câu trả lời khảo sát và đơn có chữ ký điền sẵn trong đơn mẫu, bỏ bước ghi kết quả phỏng vấn. v20: phỏng vấn nghỉ việc, phép thâm niên (trưởng bộ phận minh họa hơn 5 năm). v19: duyệt đơn sửa giờ là chốt giờ luôn. v18: Phòng Nhân sự duyệt đơn sửa giờ vào – ra, bỏ đơn đổi ca. v17: ngày lễ minh họa, kỳ nghỉ thiếu phép tách hai đơn. v16: bỏ tài khoản Kế toán, HR Executive làm luôn kế toán. v15: quyền theo tính năng, Ban Giám đốc quản lý nhân viên, không chấm công, duyệt cuối đề nghị tuyển dụng. v14: đơn xin nghỉ việc, tài khoản Ban Giám đốc và Kế toán, Quản lý dạng menu. v13: loại nghỉ "Nghỉ có phép", nghỉ nửa ngày thiếu giờ ra. v12: nghỉ nửa ngày theo buổi sáng/chiều. v11: chấm công toàn công ty, HR sửa giờ, nhắc chấm công. v10: v10: ca hành chính không kèm giờ. v9: giờ làm 8:00–9:00 đủ 9,5 tiếng, email ứng viên. v8: trưởng bộ phận chỉ gửi ý kiến, quỹ đi muộn. v7: hồ sơ ứng tuyển. v5–v6: loại nghỉ mới, phiếu lương, đánh giá theo cấp
const SESSION_KEY = 'thg-demo-session'
const memory = { pageImages: new Map(), drafts: new Map() } // ảnh trang PDF và bản nháp chỉ giữ trong bộ nhớ (quá lớn cho localStorage)

let state = load()

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw)
      if (s.builtOn === todayStr()) return s
    }
  } catch {}
  const s = { builtOn: todayStr(), ...buildDemo() }
  save(s)
  return s
}
function save(s = state) {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch {}
}

class NetworkError extends Error {
  constructor() { super('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'); this.name = 'NetworkError' }
}
const clone = (v) => structuredClone(v)
async function delay(min = 220, max = 480) {
  await new Promise((r) => setTimeout(r, min + Math.random() * (max - min)))
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new NetworkError()
}

const balanceOf = (t) => (t.allocated == null ? null : t.allocated - t.used - t.pending)
const annualType = () => state.leaveTypes.find((t) => t.role === 'annual')
// Phép năm của tài khoản đang đăng nhập: đã tích lũy, quỹ năm, đang nợ (đã dùng hoặc chờ duyệt vượt số tích lũy).
// batch: các kỳ nghỉ gửi cùng một lần không tính là "nợ cũ" của nhau.
function annualSummary(batch) {
  const t = annualType()
  if (!t) return null
  const sameBatch = batch
    ? state.myRequests.filter((r) => r.kind === 'leave' && r.status === 'open' && r.fields.batch === batch && r.fields.leaveType === t.name).reduce((n, r) => n + leaveDays(r.fields), 0)
    : 0
  const debt = Math.max(0, Math.round((t.used + t.pending - sameBatch - t.allocated) * 100) / 100)
  // Quỹ năm = phép cơ bản + 1 ngày mỗi 5 năm thâm niên (như _annual_info trong api.py).
  const seniority = seniorityOf(state.me.dateOfJoining)
  const base = state.annualInfo.quota
  return { ...state.annualInfo, quota: base + seniority.days, baseQuota: base, seniority, accrued: t.allocated, used: t.used, pending: t.pending, debt }
}
const leaveDays = (f) => f.deductDays ?? f.totalDays
const allRequests = () => [...state.myRequests, ...state.approvals]
// Vai trò người duyệt, như _approver_role trên server.
const approverRole = (r) => (r.kind === 'checkin' ? 'hr' : !r.approver ? '' : r.approver === state.personas.director?.name ? 'director' : 'manager')
const requestOut = (r) => clone({ ...r, approverRole: approverRole(r) })

// ---------- Phiên đăng nhập ----------
// Mới mở app (chưa đăng nhập lần nào, đã đăng xuất hoặc vừa đặt lại dữ liệu) thì vào màn đăng nhập, như bản Frappe.
export async function getSession() {
  await delay(120, 200)
  if (localStorage.getItem(SESSION_KEY) !== 'in') return null
  return meOut()
}
// Tài khoản minh họa hiện trên màn đăng nhập.
export const demoAccounts = () =>
  ['staff', 'manager', 'director', 'hr'].filter((key) => state.personas[key]).map((key) => ({ key, email: state.personas[key].email, name: state.personas[key].name, designation: state.personas[key].designation }))
export async function login(usr, pwd) {
  await delay(400, 700)
  if (!usr || !pwd) throw new Error('Nhập email và mật khẩu')
  const key = Object.keys(state.personas).find((k) => state.personas[k].email === usr.toLowerCase()) ?? 'manager'
  // Số dư phép theo từng tài khoản thử: cất bộ của người đang dùng, lấy bộ của người mới (chưa có thì dùng bộ chung).
  state.balances ??= {}
  if (state.me?.id && state.me.id !== state.personas[key].id) {
    const next = state.personas[key].id
    state.balances[state.me.id] = state.leaveTypes
    state.leaveTypes = state.balances[next] ?? structuredClone(state.balances['*'] ?? state.leaveTypes)
    // Đơn từ (23/12/2026): một danh sách chung cho cả công ty, chia lại theo người đăng nhập. Đơn của tôi = đơn mình gửi;
    // đơn người khác nằm ở danh sách duyệt. Trước đây mọi tài khoản thử dùng chung đơn của trưởng bộ phận minh họa.
    const all = [...state.myRequests, ...state.approvals]
    state.myRequests = all.filter((r) => r.employeeId === next)
    state.approvals = all.filter((r) => r.employeeId !== next)
    // Chấm công cá nhân: cất giờ của người đang dùng vào log chung, lấy giờ của người mới từ đó.
    state.companyLogs ??= {}
    state.companyLogs[state.me.id] = state.attendance
    state.attendance = structuredClone(state.companyLogs[next] ?? [])
  }
  // Số ngày chờ duyệt của từng loại nghỉ khớp với đơn đang chờ của chính người này (23/12/2026).
  for (const t of state.leaveTypes) {
    if (t.allocated == null) continue
    t.pending = state.myRequests.filter((r) => r.kind === 'leave' && r.status === 'open' && r.fields.leaveType === t.name).reduce((n, r) => n + leaveDays(r.fields), 0)
  }
  state.me = state.personas[key]
  save()
  localStorage.setItem(SESSION_KEY, 'in')
  return meOut()
}
const can = (role) => state.me.roles.includes(role)
// Quyền theo tính năng (14/12/2026): vai trò cho sẵn một bộ quyền, Ban Giám đốc bật/tắt riêng cho từng người.
const dirOf = (id) => state.directory?.find((e) => e.id === id)
const hasReportsOf = (id) => !!state.directory?.some((e) => e.reportsTo === id)
const perm = (key) => permsFor(state.me.roles, dirOf(state.me.id)?.overrides).includes(key)
function requirePerm(key, message = 'Bạn không có quyền làm việc này') {
  if (!perm(key)) throw new Error(message)
}
// Ban Giám đốc không chấm công: không bảng công, không nhắc, không tính đi muộn.
const tracked = (roles = state.me.roles) => !roles.includes('director')
const meOut = () => clone({ ...state.me, perms: permsFor(state.me.roles, dirOf(state.me.id)?.overrides), attendanceTracked: tracked() })
// Dữ liệu demo: mọi phiếu nhận xét đều giao cho trưởng bộ phận, nên tài khoản khác không thấy.
const myTasks = () => (can('manager') ? state.appraisal.tasks : [])
const myDone = () => (can('manager') ? state.appraisal.done : [])
// Thông báo duyệt đơn và giao nhận xét chỉ gửi cho trưởng bộ phận.
const MANAGER_KINDS = new Set(['approval', 'appraisal'])
// Tin tuyển dụng chỉ dành cho Phòng Nhân sự và trưởng bộ phận (chốt ngày 11/12/2026).
const canSeeJobs = () => can('hr') || can('manager') || can('director') || perm('jobs.manage')
// Thông báo có `recipient` chỉ gửi cho đúng người đó (ví dụ trưởng bộ phận xem hồ sơ ứng tuyển).
// Ban Giám đốc tạm thời không gửi đơn, không chấm công: không nhận kết quả đơn của mình hay nhắc chấm công.
const OWN_KINDS = new Set(['result', 'reminder', 'attendance'])
function demoNotify(recipients, kind, title, body, to, event) {
  for (const recipient of new Set(recipients.filter(Boolean))) {
    const id = `event:${event}:${recipient}`
    if (state.notifications.some((n) => n.id === id)) continue
    state.notifications.unshift({ id, kind, title, body, to, recipient, read: false, at: nowIso() })
  }
}
// Người duyệt đơn của tài khoản đang dùng (như _request_approver trong api.py): quản lý trực tiếp, nhưng Ban Giám đốc
// chỉ duyệt đơn của trưởng bộ phận. Nhân viên báo cáo thẳng cho Ban Giám đốc thì chưa có người duyệt.
const isDirectorName = (name) => !!state.directory?.some((e) => e.name === name && e.roles.includes('director'))
const lineApprover = () => (isDirectorName(state.me.reportsTo) && !can('manager') ? '' : state.me.reportsTo)
function needApprover() {
  if (!lineApprover() && isDirectorName(state.me.reportsTo)) throw new Error('Hồ sơ của bạn chưa có trưởng bộ phận để duyệt đơn. Nhờ Phòng Nhân sự gắn trưởng bộ phận rồi gửi lại.')
}
function requestWatchers(r) {
  const manager = dirOf(r.employeeId)?.reportsTo
  return [dirOf(manager)?.name ?? state.me.reportsTo ?? state.personas.manager?.name,
    r.kind === 'checkin' ? state.personas.hr?.name : null]
}
// Demo jobs run only while the app is opened/refreshed, never as a background scheduler.
function maybePendingReminder() {
  const minute = nowMinutes()
  const slot = minute >= 16 * 60 && minute < 17 * 60 ? 16 : minute >= 11 * 60 && minute < 12 * 60 ? 11 : null
  if (!slot) return
  const count = approvalRows().filter((r) => r.status === 'open' && r.employeeId !== state.me.id).length
  if (!count) return
  demoNotify([state.me.name], 'approval', `Bạn có ${count} đơn chờ duyệt`, 'Mở Duyệt đơn để xem danh sách.',
    { name: 'manage-approvals' }, `pending-summary:${todayStr()}:${slot}`)
  save()
}
const myNotifications = () => {
  maybeLunchReminder()
  maybePendingReminder()
  return state.notifications.filter((n) => !n.id.startsWith('event:pending:')
    && (n.recipient ? n.recipient === state.me.name : (can('manager') || !MANAGER_KINDS.has(n.kind)) && (n.kind !== 'job' || canSeeJobs()))
    && !(can('director') && OWN_KINDS.has(n.kind)))
}
function requireRole(role, message = 'Bạn không có quyền làm việc này') {
  if (!can(role)) throw new Error(message)
}
export async function logout() {
  await delay(100, 200)
  localStorage.removeItem(SESSION_KEY)
}
export function resetDemo() {
  localStorage.removeItem(KEY)
  localStorage.removeItem(SESSION_KEY)
  memory.pageImages.clear()
  state = load()
}

// ---------- Trang chủ ----------
export async function getHome() {
  await delay()
  const annual = state.leaveTypes[0]
  const upcoming = state.myRequests
    .filter((r) => r.kind === 'leave' && r.status === 'approved' && (r.fields.from ?? r.fields.date) >= todayStr())
    .sort((a, b) => (a.fields.from ?? a.fields.date).localeCompare(b.fields.from ?? b.fields.date))[0]
  const todayRow = state.attendance.find((a) => a.date === todayStr())
  const today = !tracked() ? null : isWeekend(todayStr()) ? weekendRow(state.me.id, todayStr())
    : todayRow ? dayOut(withAdjustment(state.me.id, todayRow)) : null
  const { days, ...late } = lateAllowance()
  return clone({
    attendanceTracked: tracked(),
    late: tracked() ? late : null,
    annual: { name: annual.name, remaining: Math.max(0, balanceOf(annual)), allocated: annual.allocated, used: annual.used, pending: annual.pending, quota: annualSummary().quota,
      // Đã tạm ứng: phép đã dùng/chờ duyệt vượt số tích lũy (như api.py), tối đa 1, làm tròn 0,5.
      advanced: Math.min(POLICY.advanceMax, Math.round(Math.max(0, annual.used + annual.pending - annual.allocated) * 2) / 2) },
    compOff: { name: state.leaveTypes[1].name, remaining: balanceOf(state.leaveTypes[1]) },
    today,
    upcomingLeave: upcoming ?? null,
    approvalsPending: approvalRows().filter((r) => r.status === 'open').length,
    // Tạm hoãn không tính là việc cần làm. Ban Giám đốc đếm đề nghị đã qua Phòng Nhân sự.
    requisitionsPending: state.requisitions.filter((r) => reqCanDecide(r)).length,
    applicantsNew: perm('applicants.manage') ? (state.applicants ?? []).filter((a) => ['new', 'approved', 'declined'].includes(a.stage)).length : 0,
    applicantsToDecide: perm('applicants.decide') ? (state.applicants ?? []).filter((a) => a.stage === 'reviewed').length : 0,
    applicantsToReview: visibleApplicants().filter((a) => applicantOut(a).canReview).length,
    feedbackPending: myTasks().filter((t) => t.status === 'pending').length,
    resignationsPending: resList().filter((r) => resCanView(r) && r.employee.id !== state.me.id && resCanDecide(r)).length,
    // Việc sau khi duyệt (15/12/2026): mục bàn giao người này phải kiểm, đề nghị tuyển dụng chờ đăng tin.
    lunchToday: lunchToday(),
    workdaysPending: (wdAutoPublish(), wdList()).filter((w) => w.employee.id === state.me.id && w.status === 'pending').length,
    workdaysDisputed: wdCanPublish() ? wdList().filter((w) => w.status === 'disputed').length : 0,
    clearanceMine: resList().filter(resCanView).map(resOut).reduce((n, r) => n + r.myClearanceLeft, 0),
    requisitionsUnposted: perm('jobs.manage') ? state.requisitions.filter((r) => r.status === 'approved' && !r.jobId).length : 0,
    exitToSchedule: can('hr') ? resList().filter((r) => r.status === 'approved' && r.exit?.status === 'todo' && r.employee.id !== state.me.id).length : 0,
    latestIssue: issueSummary(allIssues()[0]),
    latestJobs: canSeeJobs() ? (await listJobsInternal()).slice(0, 2) : [],
    unread: myNotifications().filter((n) => !n.read).length,
  })
}

// ---------- Nghỉ phép & đơn từ ----------
export async function getLeaveBalances() {
  await delay()
  const a = annualSummary()
  return clone(state.leaveTypes.map((t) => (t.role === 'annual' ? { ...t, remaining: Math.max(0, balanceOf(t)), quota: a.quota, baseQuota: a.baseQuota, seniority: a.seniority, debt: a.debt } : { ...t, remaining: balanceOf(t) })))
}
export async function getFormOptions() {
  await delay(120, 220)
  return clone({
    // Nghỉ thai sản chỉ dành cho nữ (như get_form_options trong api.py).
    leaveTypes: state.leaveTypes.filter((t) => t.role !== 'maternity' || isFemale()).map((t) => ({ name: t.name, role: t.role, remaining: t.allocated == null ? null : Math.max(0, balanceOf(t)) })),
    annual: annualSummary(),
    holidays: DEMO_HOLIDAYS,
    approver: lineApprover(),
    managerApprover: lineApprover(), // người duyệt Công tác / Làm từ xa (trưởng bộ phận trực tiếp)
  })
}
const isFemale = () => ['female', 'nữ'].includes((state.me.gender ?? '').toLowerCase())
// Ngày lễ minh họa (Holiday List trên Frappe HR). Chỉ ghi ngày cố định, không đoán lịch nghỉ Tết của THG.
const offDay = (d) => isWeekend(d) || DEMO_HOLIDAYS.includes(d)
// Bản minh họa dùng chung một bộ "đơn của tôi"; người không chấm công (Ban Giám đốc) không có đơn ghi vào bảng công.
const myRequestsList = () => (tracked() ? state.myRequests : state.myRequests.filter((r) => r.kind === 'leave'))
export async function listMyRequests() {
  await delay()
  return clone([...myRequestsList()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
}
export async function getRequest(id) {
  await delay()
  const r = allRequests().find((x) => x.id === id)
  if (!r) throw new Error('Không tìm thấy đơn, có thể đơn đã bị xóa')
  // Bản minh họa dùng chung một bộ "đơn của tôi" cho mọi tài khoản thử, nên xét theo danh sách chứ không theo mã nhân viên.
  const mine = state.myRequests.includes(r)
  return { ...requestOut(r), mine, canDecide: !mine && r.status === 'open' && decides(r) }
}
export async function createRequest(kind, fields) {
  await delay(500, 800)
  if (!REQUEST_KINDS[kind]) throw new Error('Loại đơn không hợp lệ')
  if (can('director')) throw new Error('Tài khoản Ban Giám đốc tạm chưa gửi đơn trên app')
  if (kind !== 'checkin') needApprover()
  if (kind === 'leave') checkLeave(fields)
  if (kind === 'leave' && fullDayOnly(state.leaveTypes.find((t) => t.name === fields.leaveType)?.role) && fields.halfDay) {
    throw new Error(`${fields.leaveType} chỉ nghỉ cả ngày, không nghỉ nửa ngày`)
  }
  if (kind === 'leave' && state.leaveTypes.find((t) => t.name === fields.leaveType)?.role === 'maternity' && !isFemale()) {
    throw new Error('Nghỉ thai sản chỉ dành cho nhân viên nữ. Hồ sơ chưa ghi giới tính thì liên hệ Phòng Nhân sự.')
  }
  if (kind === 'checkin') {
    const t = correctionTimes(state.me.id, fields)
    if (!t.in) throw new Error('Máy chấm công không có giờ vào của ngày này. Nhập cả giờ vào đúng.')
    if (t.out && t.out <= t.in) {
      throw new Error(fields.timeIn && fields.timeOut ? 'Giờ ra phải sau giờ vào.'
        : `Giờ ra phải sau giờ vào. Ngày này đang tính vào ${t.in}, ra ${t.out}: nhập đủ cả hai giờ đúng.`)
    }
  }
  const r = addRequest(kind, fields)
  save()
  return requestOut(r)
}
// Kiểm tra một đơn nghỉ như Frappe HR. others: đơn cùng lần gửi chưa lưu, cũng tính khi xét trùng ngày.
function checkLeave(fields, others = []) {
  const t = state.leaveTypes.find((x) => x.name === fields.leaveType)
  const days = leaveDays(fields)
  const advance = fields.advanceDays ?? 0
  if (t?.role === 'sick' && !fields.certificate?.url) throw new Error('Đính kèm giấy chứng nhận của bệnh viện (ảnh hoặc PDF)')
  if (fields.halfDay && !['am', 'pm'].includes(fields.halfDaySession)) throw new Error('Chọn nghỉ buổi sáng hay buổi chiều')
  // Như Frappe HR: không nhận đơn trùng ngày với đơn nghỉ đang chờ hoặc đã duyệt. Ngoại lệ: hai đơn nửa ngày khác buổi
  // trên cùng một ngày, khi một đơn kết thúc và đơn kia bắt đầu ở ngày đó (kỳ thiếu phép tách thành phép năm + không lương).
  const halfOn = (f) => (f.halfDay ? f.halfDayDate ?? f.from : null)
  const halvesOk = (x) => halfOn(x) && halfOn(x) === halfOn(fields) && x.halfDaySession !== fields.halfDaySession
    && (x.to === fields.from || x.from === fields.to)
  const existing = [...state.myRequests, ...others.map((f) => ({ kind: 'leave', status: 'open', fields: f }))]
  const clash = existing.find((x) => x.kind === 'leave' && ['open', 'approved'].includes(x.status) && x.fields.from <= fields.to && fields.from <= x.fields.to && !halvesOk(x.fields))
  if (clash) throw new Error(`Bạn đã có đơn nghỉ trùng ngày ${clash.fields.from.split('-').reverse().join('/')} (${clash.status === 'open' ? 'đang chờ duyệt' : 'đã duyệt'})`)
  if (advance > 0) {
    // Kiểm tra lại điều kiện tạm ứng phép như server.
    const blockers = t?.role === 'annual' ? advanceBlockers(annualSummary(fields.batch), days, advance) : ['chỉ phép năm mới được tạm ứng']
    // Nghỉ tạm ứng phép chỉ dùng khi đã hết phép (22/12/2026): còn từ nửa ngày phép thì dùng Nghỉ có phép trước.
    const left = t?.role === 'annual' ? balanceOf(t) : 0
    if (!blockers.length && left >= 0.5 - 1e-9) blockers.push(`bạn còn ${String(left).replace('.', ',')} ngày phép, dùng Nghỉ có phép trước`)
    if (blockers.length) throw new Error(`Không tạm ứng được phép: ${blockers[0]}`)
  } else if (t?.allocated != null && days > balanceOf(t) + 1e-9) {
    throw new Error(`Số ngày xin nghỉ (${days}) vượt số ngày ${t.name} còn lại (${Math.max(0, balanceOf(t))}). Chọn tạm ứng phép hoặc nghỉ không lương.`)
  }
}
function addRequest(kind, fields, announce = true) {
  if (kind === 'leave') {
    const t = state.leaveTypes.find((x) => x.name === fields.leaveType)
    if (t?.allocated != null) t.pending += leaveDays(fields)
  }
  const r = {
    id: `DEMO-${kind.toUpperCase()}-${Date.now().toString(36)}`,
    kind,
    employeeId: state.me.id,
    employeeName: state.me.name,
    designation: state.me.designation,
    status: 'open',
    createdAt: nowIso(),
    approver: kind === 'checkin' ? 'Phòng Nhân sự' : lineApprover(),
    fields,
    history: [{ at: nowIso(), by: state.me.name, action: 'submitted' }],
  }
  state.myRequests.unshift(r)
  if (announce) demoNotify(requestWatchers(r), 'approval', 'Có đơn mới chờ duyệt', '', { name: 'request', params: { id: r.id } }, `request:${r.id}`)
  return r
}
// Kỳ nghỉ phép năm thiếu phép: hai đơn (phép năm + không lương), lưu cùng lúc hoặc không lưu đơn nào, như
// create_leave_split trên server. advance: phần đầu là Nghỉ tạm ứng phép (tối đa 1 ngày) thay cho phép còn lại.
export async function createLeaveSplit(fields) {
  await delay(500, 800)
  if (can('director')) throw new Error('Tài khoản Ban Giám đốc tạm chưa gửi đơn trên app')
  needApprover()
  const t = state.leaveTypes.find((x) => x.name === fields.leaveType)
  const lwp = state.leaveTypes.find((x) => x.role === 'lwp')
  if (t?.role !== 'annual') throw new Error('Chỉ kỳ nghỉ phép năm mới tách được thành phép năm và nghỉ không lương')
  if (!lwp) throw new Error('Không tìm thấy loại Nghỉ không lương trên Frappe HR. Liên hệ Phòng Nhân sự.')
  const work = []
  for (let d = fields.from; compareDates(d, fields.to) <= 0; d = addDays(d, 1)) if (!offDay(d)) work.push(d)
  const label = `${fields.from.split('-').reverse().join('/')} – ${fields.to.split('-').reverse().join('/')}`
  if (fields.totalDays != null && Math.abs(fields.totalDays - work.length) > 1e-9) {
    throw new Error(`Kỳ nghỉ ${label} có ${work.length} ngày làm việc theo Frappe HR, form tính ${String(fields.totalDays).replace('.', ',')} ngày. Chưa gửi đơn nào. Tải lại form rồi gửi lại.`)
  }
  const paid = fields.paidDays
  if (!(paid > 0) || paid >= work.length || paid * 2 !== Math.floor(paid * 2)) throw new Error(`Số ngày dùng phép của kỳ ${label} không hợp lệ. Tải lại form rồi gửi lại.`)
  const factor = fields.late ? 1.5 : 1
  const left = Math.max(0, balanceOf(t))
  if (!fields.advance && paid * factor > left + 1e-9) throw new Error(`Số dư phép năm vừa đổi, còn ${String(left).replace('.', ',')} ngày. Chưa gửi đơn nào. Kiểm tra form rồi gửi lại.`)
  const k = Math.floor(paid)
  const [a, u] = paid === k
    ? [{ from: work[0], to: work[k - 1], halfDay: false }, { from: work[k], to: work.at(-1), halfDay: false }]
    : [{ from: work[0], to: work[k], halfDay: true, halfDayDate: work[k], halfDaySession: 'am' }, { from: work[k], to: work.at(-1), halfDay: true, halfDayDate: work[k], halfDaySession: 'pm' }]
  const { paidDays, totalDays, late, advance, ...common } = fields
  const deduct = Math.round(paid * factor * 100) / 100
  const annual = { ...common, ...a, mode: 'full', leaveType: t.name, totalDays: paid, deductDays: deduct, advanceDays: advance ? deduct : undefined, late: late || undefined }
  const unpaid = { ...common, ...u, mode: 'full', leaveType: lwp.name, totalDays: Math.round((work.length - paid) * 100) / 100, convertedFrom: t.name, deductDays: undefined, late: undefined }
  unpaid.deductDays = unpaid.totalDays
  checkLeave(annual)
  checkLeave(unpaid, [annual])
  const ra = addRequest('leave', annual, false)
  const ru = addRequest('leave', unpaid, false)
  ra.id += '-A'
  ru.id += '-B'
  ra.fields.pairId = ru.id
  ru.fields.pairId = ra.id
  for (const r of [ra, ru]) demoNotify(requestWatchers(r), 'approval', 'Có đơn mới chờ duyệt', '', { name: 'request', params: { id: r.id } }, `request:${r.id}`)
  save()
  return clone([ra, ru])
}
// Bản minh họa: file chỉ giữ trong bộ nhớ của tab, tải lại trang thì mất bản xem.
export async function uploadAttachment(file) {
  await delay(300, 600)
  // Ảnh nhỏ (chữ ký vẽ trên app) lưu dạng data URL để còn sau khi tải lại trang; file lớn chỉ giữ trong phiên.
  if (file.type.startsWith('image/') && file.size < 300 * 1024) {
    const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file) })
    return { name: file.name, url }
  }
  const url = URL.createObjectURL(file)
  memory.attachments ??= new Set()
  memory.attachments.add(url)
  return { name: file.name, url }
}
export async function cancelRequest(id) {
  await delay()
  const r = state.myRequests.find((x) => x.id === id)
  if (!r || r.status !== 'open') throw new Error('Chỉ hủy được đơn của bạn đang chờ duyệt')
  // Kỳ nghỉ đã tách thành hai đơn: hủy cả đơn đi cùng nếu còn chờ duyệt.
  const pair = r.fields.pairId && state.myRequests.find((x) => x.id === r.fields.pairId && x.status === 'open')
  for (const x of [r, pair].filter(Boolean)) {
    x.status = 'cancelled'
    x.history.push({ at: nowIso(), by: state.me.name, action: 'cancelled' })
    demoNotify([...requestWatchers(x), state.personas.hr?.name], 'info', 'Đơn đã bị hủy', '',
      { name: 'request', params: { id: x.id } }, `cancel:${x.id}`)
    if (x.kind === 'leave') {
      const t = state.leaveTypes.find((y) => y.name === x.fields.leaveType)
      if (t?.allocated != null) t.pending = Math.max(0, t.pending - leaveDays(x.fields))
    }
  }
  save()
  return requestOut(r)
}

// ---------- Quản lý ----------
// Đơn sửa giờ vào – ra do Phòng Nhân sự (quyền attendance.company) duyệt, các đơn khác do trưởng bộ phận (14/12/2026),
// đơn của trưởng bộ phận do Ban Giám đốc (28/12/2026).
const decidesKind = (kind) => (kind === 'checkin' ? perm('attendance.company') : can('manager') || can('director'))
// Đơn sửa giờ: Phòng Nhân sự duyệt cả công ty. Đơn khác: chỉ đơn mà người này là người duyệt (đơn của người báo cáo trực
// tiếp), để đơn của tài khoản thử khác (vd. Phòng Nhân sự, duyệt bởi quản lý riêng) không lọt vào (23/12/2026).
const decides = (r) => decidesKind(r.kind) && (r.kind === 'checkin' || r.approver === state.me.name)
const approvalRows = () => state.approvals.filter(decides)
export async function listApprovals() {
  await delay()
  if (!can('manager') && !can('director') && !perm('attendance.company')) throw new Error('Bạn không có quyền làm việc này')
  const sorted = [...approvalRows()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return clone({ pending: sorted.filter((r) => r.status === 'open'), processed: sorted.filter((r) => r.status !== 'open') })
}
export async function decideRequest(id, decision, note = '') {
  await delay(400, 700)
  const r = state.approvals.find((x) => x.id === id)
  if (!r) throw new Error('Không tìm thấy đơn')
  if (!decidesKind(r.kind)) throw new Error(r.kind === 'checkin' ? 'Đơn sửa giờ vào – ra do Phòng Nhân sự duyệt' : 'Bạn không có quyền làm việc này')
  if (!decides(r)) throw new Error('Đơn này không chờ bạn duyệt')
  if (r.status !== 'open') throw new Error('Đơn này đã được xử lý')
  if (decision === 'rejected' && !note.trim()) throw new Error('Nhập lý do từ chối để người gửi biết cần sửa gì')
  // Đơn sửa giờ: duyệt là sửa giờ luôn, theo đúng giờ và lý do trong đơn; Phòng Nhân sự không nhập giờ (28/12/2026).
  // Kiểm tra giờ trước, lỗi thì đơn vẫn chờ.
  let fix = null
  if (r.kind === 'checkin' && decision === 'approved') {
    const t = correctionTimes(r.employeeId, r.fields)
    if (!t.in) throw new Error('Đơn chưa có giờ vào và máy chấm công cũng không có. Từ chối để nhân viên gửi lại đơn có đủ giờ.')
    fix = { employee: r.employeeId, date: r.fields.date, ...t, reason: `Theo đơn ${r.id}: ${r.fields.reason}`, request: r.id }
    if (!personOf(fix.employee)) throw new Error('Không tìm thấy nhân viên này')
    if (fix.date > todayStr()) throw new Error('Chỉ sửa được giờ hôm nay hoặc ngày đã qua')
    if (!HHMM.test(fix.in) || (fix.out && !HHMM.test(fix.out))) throw new Error('Giờ vào – ra không hợp lệ')
    if (fix.out && fix.out <= fix.in) throw new Error('Giờ ra phải sau giờ vào')
    // Người gửi xem lại giờ đã chốt trong chi tiết đơn.
    note = note.trim() || `Giờ đã chốt: vào ${fix.in}${fix.out ? `, ra ${fix.out}` : ''}`
  }
  // Kỳ nghỉ đã tách: duyệt hoặc từ chối cả hai đơn cùng lúc.
  const pair = r.fields.pairId && state.approvals.find((x) => x.id === r.fields.pairId && x.status === 'open')
  for (const x of [r, pair].filter(Boolean)) {
    x.status = decision
    x.history.push({ at: nowIso(), by: state.me.name, action: decision, note: note.trim() || undefined })
    if (!(fix && x.kind === 'checkin')) demoNotify([x.employeeName], 'result',
      decision === 'approved' ? 'Đơn đã được duyệt' : 'Đơn bị từ chối', note.trim(),
      { name: 'request', params: { id: x.id } }, `decision:${x.id}:${decision}`)
    state.notifications = state.notifications.filter((n) => !(n.to?.params?.id === x.id && n.kind === 'approval'))
  }
  if (r.kind === 'checkin') r.approver = state.me.name
  if (fix) applyAdjustment(fix)
  save()
  return requestOut(r)
}
// Duyệt hoặc từ chối nhiều đơn một lần (như decide_requests trong api.py): đơn lỗi báo lại, đơn khác vẫn xử lý.
export async function decideRequests(ids, decision, note = '') {
  if (!ids?.length) throw new Error('Chọn ít nhất một đơn')
  if (decision === 'rejected' && !note.trim()) throw new Error('Nhập lý do từ chối để người gửi biết cần sửa gì')
  const done = []
  const failed = []
  for (const id of ids.slice(0, 100)) {
    try {
      if (state.approvals.find((x) => x.id === id)?.kind === 'checkin') throw new Error('Mở đơn sửa giờ vào – ra để xem giờ rồi duyệt')
      await decideRequest(id, decision, note)
      done.push(id)
    } catch (e) {
      failed.push({ id, error: e.message })
    }
  }
  return clone({ done, failed })
}
export async function getTeam() {
  await delay()
  // Người chưa ký hợp đồng chính thức không có phép năm (remaining = null). Như remaining_leaves của Frappe: chỉ trừ đơn đã duyệt.
  return clone({ today: state.teamToday, leave: state.teamLeave.map((m) => ({ ...m, remaining: m.official === false ? null : m.allocated - m.used })) })
}
export async function getTeamLeaveOutlook() {
  await delay()
  if (!can('manager') && !hasReportsOf(state.me.id)) throw new Error('Bạn không có quyền xem nghỉ phép của nhóm')
  const employees = (state.directory ?? []).filter((e) => e.reportsTo === state.me.id)
  return { days: teamLeaveDays(nextThreeWeekdays(), employees, allRequests()) }
}

// ---------- Cá nhân ----------
export async function getEmployee() {
  await delay()
  return meOut()
}
// Phiếu lương: chỉ các phiếu đã gửi email (bản minh họa: mọi phiếu đều đã gửi).
export async function listPayslips() {
  await delay()
  return clone((state.payslips ?? []).map(({ id, from, to, emailedAt }) => ({ id, from, to, emailedAt })))
}
// ---------- Tài sản ----------
// Cùng quy tắc với THGAsset (thg_asset.py): mỗi mã một người giữ, ngừng dùng thì không cấp, ngày không ở tương lai.
const assetList = () => (state.assets ??= buildAssets(state.directory))
const assetRow = ({ id, name, status, holder, holderId, issuedOn }) => ({ id, name, status, holder, holderId, issuedOn })
export async function listMyAssets() {
  await delay()
  const mine = assetList().filter((a) => a.holderId === state.me.id).sort((a, b) => b.issuedOn.localeCompare(a.issuedOn))
    .map(({ id, name, description, issuedOn }) => ({ id, name, description, issuedOn, returnedOn: null }))
  // Đã thu hồi: mỗi tài sản một dòng, theo lượt giữ gần nhất của mình; đang giữ lại thì chỉ có dòng ở trên.
  const back = assetList().filter((a) => a.holderId !== state.me.id).flatMap(({ id, name, description, history }) => {
    const turn = history.findLast((h) => h.employeeId === state.me.id && h.returnedOn)
    return turn ? [{ id, name, description, issuedOn: turn.issuedOn, returnedOn: turn.returnedOn }] : []
  }).sort((a, b) => b.returnedOn.localeCompare(a.returnedOn))
  return [...mine, ...back]
}
function assetOf(id) {
  requirePerm('assets.manage', 'Bạn chưa được cấp quyền quản lý tài sản')
  const a = assetList().find((x) => x.id === id)
  if (!a) throw new Error(`Không tìm thấy tài sản ${id}`)
  return a
}
export async function listAssets() {
  requirePerm('assets.manage', 'Bạn chưa được cấp quyền quản lý tài sản')
  await delay()
  return assetList().map(assetRow).sort((a, b) => a.id.localeCompare(b.id))
}
export async function getAsset(id) {
  await delay()
  return clone(assetOf(id))
}
export async function listAssetPeople() {
  requirePerm('assets.manage', 'Bạn chưa được cấp quyền quản lý tài sản')
  await delay()
  return state.directory.map(({ id, name, department }) => ({ id, name, department: department || '' })).sort((a, b) => a.name.localeCompare(b.name, 'vi'))
}
export async function createAsset({ code, name, description }) {
  requirePerm('assets.manage', 'Bạn chưa được cấp quyền quản lý tài sản')
  await delay()
  const id = code?.trim()
  if (!id || !name?.trim()) throw new Error('Nhập mã và tên tài sản')
  if (assetList().some((a) => a.id.toLowerCase() === id.toLowerCase())) throw new Error(`Mã ${id} đã có. Mỗi mã chỉ dùng cho một tài sản.`)
  const a = { id, name: name.trim(), description: description?.trim() ?? '', status: 'available', holder: '', holderId: '', issuedOn: null, history: [] }
  assetList().push(a)
  save()
  return clone(a)
}
export async function updateAsset(id, { name, description, disabled }) {
  await delay()
  const a = assetOf(id)
  if (!name?.trim()) throw new Error('Nhập tên tài sản')
  if (disabled && a.holderId) throw new Error(`${a.id} đang do ${a.holder} giữ. Thu hồi trước khi ngừng dùng.`)
  Object.assign(a, { name: name.trim(), description: description?.trim() ?? '', status: disabled ? 'retired' : a.holderId ? 'issued' : 'available' })
  save()
  return clone(a)
}
export async function issueAsset(id, { employee, issuedOn, note }) {
  await delay()
  const a = assetOf(id)
  if (a.status === 'retired') throw new Error(`${a.id} đã ngừng dùng nên không cấp được.`)
  if (a.holderId) throw new Error(`${a.id} đang do ${a.holder} giữ. Thu hồi trước khi cấp cho người khác.`)
  const person = dirOf(employee)
  if (!person) throw new Error(`Không tìm thấy nhân viên ${employee}.`)
  const date = issuedOn || todayStr()
  if (date > todayStr()) throw new Error('Ngày cấp không được sau hôm nay.')
  const last = a.history.map((h) => h.returnedOn).filter(Boolean).sort().at(-1)
  if (last && date < last) throw new Error(`Ngày cấp không được trước lần thu hồi gần nhất (${last.split('-').reverse().join('/')}).`)
  Object.assign(a, { status: 'issued', holder: person.name, holderId: person.id, issuedOn: date })
  a.history.push({ employeeId: person.id, employee: person.name, issuedOn: date, issuedBy: state.me.name, issueNote: note?.trim() ?? '', returnedOn: null, returnedBy: '', returnNote: '' })
  save()
  return clone(a)
}
export async function returnAsset(id, { returnedOn, note }) {
  await delay()
  const a = assetOf(id)
  if (!a.holderId) throw new Error(`${a.id} chưa cấp cho ai.`)
  const date = returnedOn || todayStr()
  if (date > todayStr()) throw new Error('Ngày thu hồi không được sau hôm nay.')
  if (date < a.issuedOn) throw new Error(`Ngày thu hồi không được trước ngày cấp (${a.issuedOn.split('-').reverse().join('/')}).`)
  Object.assign(a.history.at(-1), { returnedOn: date, returnedBy: state.me.name, returnNote: note?.trim() ?? '' })
  Object.assign(a, { status: 'available', holder: '', holderId: '', issuedOn: null })
  save()
  return clone(a)
}
export async function getPayslip(id) {
  await delay()
  const p = (state.payslips ?? []).find((x) => x.id === id)
  if (!p) throw new Error('Không tìm thấy phiếu lương này')
  return clone(p)
}
// Giờ công theo quy tắc THG (lib/attendance.js). Nghỉ phép, làm từ xa không tính vào quỹ.
// Đơn nghỉ phủ một ngày của một người: đơn đã duyệt (miễn giờ) và đơn đang chờ (chỉ để ghi chú).
// Bản minh họa dùng chung "đơn của tôi" cho mọi tài khoản thử, nên người đang đăng nhập đọc từ myRequests.
function leaveOn(id, date) {
  const list = id === state.me.id ? state.myRequests : state.approvals.filter((r) => r.employeeId === id)
  const pick = (status) => {
    const r = list.find((x) => x.kind === 'leave' && x.status === status && x.fields.from <= date && date <= (x.fields.to ?? x.fields.from))
    if (!r) return null
    // Đơn nhiều ngày có một nửa ngày: chỉ ngày halfDayDate là nửa ngày, các ngày khác nghỉ cả ngày.
    return r.fields.halfDay && (r.fields.halfDayDate ?? r.fields.from) === date ? { kind: 'half', session: r.fields.halfDaySession ?? null, id: r.id } : { kind: 'full', id: r.id }
  }
  return { approved: pick('approved'), pending: pick('open') }
}
// Trạng thái một ngày theo quy tắc giờ công và đơn nghỉ (lib/attendance.js, classifyDay).
function dayOut(a, id = state.me.id) {
  return classifyDay(a, leaveOn(id, a.date), todayStr())
}
// Một thứ Bảy hoặc Chủ nhật trên bảng công (lib/attendance.js, weekendDay).
function weekendRow(id, date) {
  const raw = logsOf(id).find((a) => a.date === date) ?? { date, in: null, out: null }
  return weekendDay(withAdjustment(id, raw), leaveOn(id, date), DEMO_HOLIDAYS.includes(date) ? DEMO_HOLIDAY_NAMES[date] ?? 'Ngày lễ' : null)
}
// Quỹ đi muộn reset theo kỳ lương (25 tháng trước – 24 tháng này; month = tháng kết thúc kỳ), giống api.py.
function lateAllowance() {
  const month = currentPayMonth()
  const [from] = wdPeriod(month)
  const days = state.attendance.filter((a) => a.date >= from && a.date <= todayStr()).map((a) => dayOut(withAdjustment(state.me.id, a)))
    .filter((d) => d.shortMinutes > 0).map((d) => ({ date: d.date, minutes: d.shortMinutes, late: d.lateMinutes, early: d.earlyMinutes }))
  const total = days.reduce((n, d) => n + d.minutes, 0)
  return { month, allowance: LATE_ALLOWANCE_MIN, total, used: Math.min(total, LATE_ALLOWANCE_MIN), over: Math.max(0, total - LATE_ALLOWANCE_MIN), days }
}
export async function getLateAllowance() {
  await delay()
  if (!tracked()) return { month: currentPayMonth(), allowance: 0, total: 0, used: 0, over: 0, days: [] }
  return clone(lateAllowance())
}
// Như get_holidays trong api.py: ngày lễ trong năm, ngày liền nhau cùng tên gộp thành một kỳ.
export async function getHolidays(year) {
  await delay()
  year = Number(year) || Number(todayStr().slice(0, 4))
  const periods = []
  for (const d of DEMO_HOLIDAYS.filter((x) => x.startsWith(`${year}-`)).sort()) {
    const name = DEMO_HOLIDAY_NAMES[d]
    const last = periods.at(-1)
    if (last && last.name === name && pd(last.to).until(pd(d)).days <= 3) { last.to = d; last.days += 1 }
    else periods.push({ from: d, to: d, name, days: 1 })
  }
  return clone({ year, today: todayStr(), periods })
}
export async function getAttendance() {
  await delay()
  if (!tracked()) return []
  // Như api.py: trọn kỳ lương trước và kỳ đang chạy tới hôm nay, thêm ngày lễ kèm tên và cuối tuần
  // (thứ Bảy tự ghi làm từ xa, Chủ nhật nghỉ).
  const start = wdPeriod(shiftMonth(currentPayMonth(), -1))[0]
  const hol = DEMO_HOLIDAYS.filter((d) => d >= start && d <= todayStr() && pd(d).dayOfWeek <= 5)
    .map((d) => ({ date: d, status: 'holiday', holiday: DEMO_HOLIDAY_NAMES[d] ?? 'Ngày lễ', in: null, out: null, machine: { in: null, out: null },
      adjusted: null, pendingFix: null, lateMinutes: 0, earlyMinutes: 0, shortMinutes: 0, requiredOut: null }))
  const rows = state.attendance.filter((a) => a.date >= start && !isWeekend(a.date)).map((a) => dayOut(withAdjustment(state.me.id, a)))
  const weekends = []
  for (let d = start; d <= todayStr(); d = addDays(d, 1)) if (isWeekend(d)) weekends.push(weekendRow(state.me.id, d))
  return clone([...rows, ...hol, ...weekends].sort((a, b) => (a.date < b.date ? 1 : -1)))
}

// ---------- Cơm trưa ----------
// Như api.py (get_lunch, set_lunch_days…): mặc định có ăn thứ Hai – thứ Sáu, cuối tuần không ăn trừ khi tự đăng ký; tự tính không ăn ngày lễ, ngày nghỉ cả ngày
// đã duyệt, ngày làm từ xa hoặc công tác đã duyệt; đổi tới 10:20 cùng ngày. Bản minh họa tính tiền từ 25/10/2026 (đủ hai kỳ)
// (trên server là "thg_lunch_start" trong site_config).
const LUNCH = { meal: 50000, company: 35000, employee: 15000, cutoff: '10:20', start: '2026-10-25' }
const LUNCH_PRICE = { meal: LUNCH.meal, company: LUNCH.company, employee: LUNCH.employee }
const lunchChoice = () => (state.lunch ??= {})
const lunchLocked = (d) => d < todayStr() || (d === todayStr() && nowMinutes() >= 10 * 60 + 20)
function lunchReason(id, d) {
  if (d < LUNCH.start) return 'before'
  if (DEMO_HOLIDAYS.includes(d)) return 'holiday'
  const ap = leaveOn(id, d).approved
  if (ap?.kind === 'full') return 'leave'
  const reqs = id === state.me.id ? state.myRequests : state.approvals.filter((r) => r.employeeId === id)
  const ar = reqs.find((r) => r.kind === 'wfh' && r.status === 'approved' && r.fields.from <= d && d <= (r.fields.to ?? r.fields.from))
  if (ar) return ar.fields.reasonType === 'On Duty' ? 'duty' : 'wfh'
  return null
}
function lunchDays(id, start, end) {
  const out = []
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const reason = lunchReason(id, d)
    const weekend = pd(d).dayOfWeek > 5
    out.push({ date: d, eat: reason ? false : lunchChoice()[id]?.[d] ?? !weekend, reason, locked: lunchLocked(d), weekend })
  }
  return out
}
// Như _lunch_today trong api.py: hôm nay kèm giờ chốt; cuối tuần chỉ có khi đã đăng ký ăn.
function lunchToday() {
  const r = lunchDays(state.me.id, todayStr(), todayStr())[0]
  return r && (r.eat || !r.weekend) ? { ...r, cutoff: LUNCH.cutoff } : null
}
// Demo: generate when opened/refreshed during the reminder window. Frappe runs this on its scheduler.
function maybeLunchReminder() {
  const date = todayStr()
  if (state.lunchReminder?.enabled === false || lunchChoice()[state.me.id]?.[date] === false) return
  if (!lunchReminderDue(date, nowMinutes(), LUNCH.cutoff, lunchReason(state.me.id, date))) return
  const id = `lunch-reminder:${state.me.id}:${date}`
  if (state.notifications.some((n) => n.id === id)) return
  state.notifications.unshift({ id, kind: 'lunch', recipient: state.me.name, read: false, at: nowIso(),
    title: LUNCH_REMINDER_TITLE, body: lunchReminderBody(LUNCH.cutoff), to: { name: 'lunch' } })
  save()
}
const lunchCount = (id, start, end) => lunchDays(id, start, end).filter((r) => r.eat && r.locked).length
const currentPeriod = () => wdPeriod(currentPayMonth())
function lunchOut(month) {
  const current = currentPeriod()[1].slice(0, 7)
  month ||= current
  if (month > shiftMonth(current, 1)) throw new Error('Chỉ đăng ký được tới kỳ lương kế tiếp')
  const [from, to] = wdPeriod(month)
  const days = lunchDays(state.me.id, from, to)
  return {
    month, current, last: shiftMonth(current, 1), from, to, days, today: todayStr(), cutoff: LUNCH.cutoff, billing: true, start: LUNCH.start,
    price: LUNCH_PRICE,
    done: days.filter((r) => r.eat && r.locked).length, planned: days.filter((r) => r.eat && !r.locked).length,
  }
}
export async function getLunch(month) {
  await delay()
  return clone(lunchOut(month))
}
export async function setLunchDays(dates, eat, month) {
  await delay(150, 300)
  if (!dates?.length) throw new Error('Chọn ngày')
  const sorted = [...dates].sort()
  const rows = Object.fromEntries(lunchDays(state.me.id, sorted[0], sorted.at(-1)).map((r) => [r.date, r]))
  const changed = []
  const skipped = []
  for (const d of dates) {
    const r = rows[d]
    if (!r || r.locked || r.reason) { skipped.push(d); continue }
    const mine = (lunchChoice()[state.me.id] ??= {})
    if (!!eat !== r.weekend) delete mine[d] // về mặc định
    else mine[d] = !!eat
    changed.push(d)
  }
  save()
  return clone({ changed, skipped, ...lunchOut(month) })
}
const lunchCanView = () => can('hr') || can('accounts')
export async function getLunchDay(date = todayStr()) {
  await delay()
  if (!lunchCanView()) throw new Error('Bạn không có quyền làm việc này')
  const eaters = []
  const skippers = []
  for (const p of state.roster ?? []) {
    const r = lunchDays(p.id, date, date)[0]
    if (!r) continue
    const person = { id: p.id, name: p.name, department: p.department ?? '', edited: state.lunchEdits?.[p.id]?.[date] ?? null }
    if (r.eat) eaters.push(person)
    else skippers.push({ ...person, reason: r.reason ?? (r.weekend ? 'off' : 'skip') })
  }
  const byDept = (a, b) => a.department.localeCompare(b.department, 'vi') || a.name.localeCompare(b.name, 'vi')
  eaters.sort(byDept)
  skippers.sort(byDept)
  return clone({ date, workday: pd(date).dayOfWeek <= 5, locked: lunchLocked(date), cutoff: LUNCH.cutoff, count: eaters.length, skip: skippers.length, eaters, skippers })
}
// Như set_lunch_for trong api.py: Phòng Nhân sự / Kế toán sửa ngày ăn của một người, ghi người sửa; kỳ đã có phiếu
// ngày công thì cập nhật số suất và tiền trừ trên phiếu.
export async function setLunchFor(employee, date, eat) {
  await delay(150, 300)
  if (!lunchCanView()) throw new Error('Bạn không có quyền làm việc này')
  const r = lunchDays(employee, date, date)[0]
  if (r.reason) throw new Error('Ngày này tự tính không ăn (lễ, nghỉ, làm từ xa, công tác). Muốn đổi thì sửa đơn hoặc lịch nghỉ lễ.')
  ;(lunchChoice()[employee] ??= {})[date] = !!eat
  ;((state.lunchEdits ??= {})[employee] ??= {})[date] = { by: state.me.name, on: nowIso() }
  const [from, to] = wdPeriod(Number(date.slice(8, 10)) > 24 ? shiftMonth(date.slice(0, 7), 1) : date.slice(0, 7))
  const wd = wdList().find((w) => w.employee.id === employee && w.to === to)
  if (wd) { const n = lunchCount(employee, from, to); Object.assign(wd, { lunchCount: n, lunchAmount: n * LUNCH.employee }) }
  if (r.eat !== !!eat) demoNotify([dirOf(employee)?.name ?? personOf(employee)?.name], 'lunch',
    `Cơm trưa ngày ${date.split('-').reverse().join('/')} đổi thành ${eat ? 'có ăn' : 'không ăn'}`, 'Phòng Nhân sự / Kế toán đã sửa giúp bạn',
    { name: 'lunch', query: { ky: to.slice(0, 7) } }, `lunch-edit:${employee}:${date}:${nowIso()}`)
  save()
  return { employee, date, eat: !!eat, published: !!wd, synced: !!wd, ...(await getLunchDay(date)) }
}
export async function getLunchPeriod(month) {
  await delay()
  if (!lunchCanView()) throw new Error('Bạn không có quyền làm việc này')
  const [from, to] = month ? wdPeriod(month) : currentPeriod()
  // Như api.py: dấu từng ngày cho file Excel: 1 = có ăn, 0 = không ăn (mọi lý do), trống = chưa tới giờ chốt hoặc
  // cuối tuần không đăng ký.
  const mark = (r) => (r.weekend && !r.eat ? '' : r.reason ? 0 : r.locked ? (r.eat ? 1 : 0) : '')
  const holidays = new Set()
  const rows = (state.roster ?? []).map((p) => {
    const count = lunchCount(p.id, from, to)
    const days = lunchDays(p.id, from, to)
    days.forEach((r) => r.reason === 'holiday' && holidays.add(r.date))
    const marks = Object.fromEntries(days.map((r) => [r.date, mark(r)]))
    return { id: p.id, name: p.name, department: p.department ?? '', count, amount: count * LUNCH.employee, marks }
  }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi'))
  return clone({ month: to.slice(0, 7), from, to, closed: to < todayStr(), billing: true, holidays: [...holidays].sort(), rows, total: rows.reduce((n, r) => n + r.count, 0), price: LUNCH_PRICE })
}

// ---------- Xác nhận ngày công ----------
// Như api.py (auto_publish_workdays, respond_workday…): kỳ lương 25 tháng trước – 24 tháng này, tự phát hành từ ngày 25;
// nhân viên xác nhận hoặc báo sai. Thứ Bảy nửa công (hybrid tại nhà), trừ ngày lễ. Bản minh họa chỉ có log chấm công từ
// đầu tháng: ngày làm việc không có log và không có đơn nghỉ đã duyệt tạm tính là đi làm (dữ liệu minh họa, không phải quy tắc).
const WD_ORDER = { disputed: 0, pending: 1, confirmed: 2 }
const wdList = () => (state.workdays ??= [])
const wdCanPublish = () => perm('attendance.company') || can('accounts')
function wdPeriod(month) {
  const end = `${month}-24`
  return [pd(end).subtract({ months: 1 }).add({ days: 1 }).toString(), end]
}
function wdSummary(id, start, end) {
  const lwp = new Set(state.leaveTypes.filter((t) => t.role === 'lwp').map((t) => t.name))
  const reqs = id === state.me.id ? state.myRequests : state.approvals.filter((r) => r.employeeId === id)
  const s = { standard: 0, worked: 0, paid: 0, unpaid: 0, absent: 0, advance: 0, details: [] }
  for (let d = start; d <= end; d = addDays(d, 1)) {
    // Thứ Bảy: nửa công, trừ ngày lễ; đơn nghỉ cả ngày đã duyệt phủ thứ Bảy thì nửa công đó là ngày nghỉ.
    if (pd(d).dayOfWeek === 6 && !DEMO_HOLIDAYS.includes(d)) {
      s.standard += 0.5
      const ap = leaveOn(id, d).approved
      if (ap?.kind === 'full') {
        const type = reqs.find((r) => r.id === ap.id)?.fields.leaveType || ''
        const unpaid = lwp.has(type)
        s[unpaid ? 'unpaid' : 'paid'] += 0.5
        s.details.push({ date: d, days: 0.5, type, kind: unpaid ? 'unpaid' : 'paid' })
      } else s.worked += 0.5
      continue
    }
    if (offDay(d)) continue
    s.standard++
    const ap = leaveOn(id, d).approved
    const raw = logsOf(id).find((a) => a.date === d)
    const day = raw ? dayOut(withAdjustment(id, raw), id) : { status: ap ? (ap.kind === 'half' ? 'half' : 'leave') : 'present' }
    const off = day.status === 'leave' ? 1 : day.status.startsWith('half') ? 0.5 : 0
    if (off) {
      const type = (ap && reqs.find((r) => r.id === ap.id)?.fields.leaveType) || ''
      const unpaid = lwp.has(type)
      s[unpaid ? 'unpaid' : 'paid'] += off
      s.worked += 1 - off
      s.details.push({ date: d, days: off, type, kind: unpaid ? 'unpaid' : 'paid' })
    } else if (day.status === 'absent') {
      s.absent++
      s.details.push({ date: d, days: 1, type: '', kind: 'absent' })
    } else s.worked++
  }
  s.advance = reqs.filter((r) => r.kind === 'leave' && r.status === 'approved' && r.fields.from >= start && r.fields.from <= end).reduce((n, r) => n + (r.fields.advanceDays || 0), 0)
  return s
}
function wdOut(w, full = false) {
  const { details, ...rest } = w
  const out = { ...rest }
  if (full) {
    const mine = w.employee.id === state.me.id
    // Ba loại nghỉ đặc biệt có dòng riêng trong bảng Tổng hợp (như _wd_out ở api.py, 24/12/2026).
    const roleOf = new Map(state.leaveTypes.map((t) => [t.name, t.role]))
    const special = { sick: 0, maternity: 0, personal: 0 }
    for (const d of details ?? []) {
      const role = d.kind === 'paid' ? roleOf.get(d.type) : null
      if (role in special) special[role] += d.days
    }
    Object.assign(out, { details, special, mine, canRespond: mine && w.status === 'pending', canDispute: mine && w.status === 'pending' && !w.review, canReview: wdCanPublish() && !mine && w.status === 'disputed' })
  }
  return out
}
// Giả lập job tự phát hành: kỳ vừa kết thúc coi như đã phát hành lúc 00:30 ngày 25.
function wdAutoPublish() {
  const t = todayStr()
  const month = Number(t.slice(8, 10)) > 24 ? t.slice(0, 7) : pd(t).subtract({ months: 1 }).toString().slice(0, 7)
  wdPublish(month, null, `${month}-25T00:30:00+07:00`)
  wdSeedDispute(month)
}
// Bản minh họa có sẵn một phiếu báo sai để xem Phòng Nhân sự giải quyết (24/12/2026): phiếu ghi nhầm một ngày nghỉ có đơn
// đã duyệt thành nghỉ không phép. Dữ liệu gốc (đơn nghỉ) vẫn đúng, nên bấm Xác nhận sẽ ra số đúng và phiếu về Chờ xác nhận.
// Phiếu của tài khoản nhân viên thử (25/12/2026): Phòng Nhân sự xử lý xong thì đăng nhập nhân viên là thấy kết quả và lý do từ
// chối. Người đó không có ngày nghỉ phù hợp thì lấy người khác. Chỉ gieo một lần mỗi kỳ.
function wdSeedDispute(month) {
  const seeded = (state.wdDisputeSeeded ??= [])
  if (seeded.includes(month)) return
  const to = wdPeriod(month)[1]
  const staff = state.personas?.staff?.id
  const personas = new Set(Object.values(state.personas ?? {}).map((p) => p?.id).filter((x) => x !== staff))
  const rows = wdList().filter((w) => w.to === to && w.status === 'pending' && !personas.has(w.employee.id))
    .sort((a, b) => (b.employee.id === staff) - (a.employee.id === staff))
  const w = rows.find((x) => x.details.some((d) => d.kind === 'paid' && d.days === 1))
  seeded.push(month)
  if (!w) return save()
  const d = w.details.find((x) => x.kind === 'paid' && x.days === 1)
  Object.assign(d, { kind: 'absent', type: '' })
  Object.assign(w, {
    paidLeave: w.paidLeave - 1, absent: w.absent + 1, status: 'disputed', respondedOn: `${month}-26T08:15:00+07:00`,
    note: `Ngày ${d.date.slice(8, 10)}/${d.date.slice(5, 7)} đã có đơn nghỉ được duyệt, phiếu đang ghi nghỉ không phép.`,
  })
  save()
}
export async function listWorkdays() {
  await delay()
  wdAutoPublish()
  return clone(wdList().filter((w) => w.employee.id === state.me.id).sort((a, b) => b.to.localeCompare(a.to)).map((w) => wdOut(w)))
}
function wdFind(id) {
  const w = wdList().find((x) => x.id === id)
  if (!w || (w.employee.id !== state.me.id && !wdCanPublish())) throw new Error('Không tìm thấy phiếu, hoặc bạn không có quyền xem')
  return w
}
export async function getWorkday(id) {
  await delay()
  return clone(wdOut(wdFind(id), true))
}
export async function respondWorkday(id, decision, note = '') {
  await delay(300, 600)
  const w = wdFind(id)
  if (w.employee.id !== state.me.id) throw new Error('Chỉ người có phiếu này được xác nhận')
  if (w.status !== 'pending') throw new Error('Phiếu này đã được trả lời')
  if (!['confirmed', 'disputed'].includes(decision)) throw new Error('Lựa chọn không hợp lệ')
  if (decision === 'disputed' && !note.trim()) throw new Error('Ghi rõ ngày hoặc số nào chưa đúng để Phòng Nhân sự kiểm tra')
  if (decision === 'disputed' && w.review) throw new Error('Phiếu này đã báo sai một lần và Phòng Nhân sự đã xử lý. Bạn chỉ còn xác nhận phiếu.')
  Object.assign(w, { status: decision, respondedOn: nowIso(), ...(decision === 'disputed' ? { note: note.trim() } : {}) })
  if (decision === 'disputed') {
    state.notifications.unshift({ id: `n-wd-${w.id}-${Date.now().toString(36)}`, kind: 'workday', title: `${w.employee.name} báo sai phiếu ngày công kỳ ${w.to.slice(5, 7)}/${w.to.slice(0, 4)}`, body: w.note, at: nowIso(), read: false, recipient: state.personas.hr?.name, to: { name: 'workday', params: { id: w.id } } })
  }
  save()
  return clone(wdOut(w, true))
}
export async function listWorkdayPeriods() {
  await delay()
  if (!wdCanPublish()) throw new Error('Bạn không có quyền làm việc này')
  wdAutoPublish()
  const map = {}
  for (const w of wdList()) {
    const p = (map[w.to.slice(0, 7)] ??= { month: w.to.slice(0, 7), pending: 0, confirmed: 0, disputed: 0 })
    p[w.status]++
  }
  const t = todayStr()
  const latestClosed = Number(t.slice(8, 10)) > 24 ? t.slice(0, 7) : pd(t).subtract({ months: 1 }).toString().slice(0, 7)
  const running = currentPayMonth(t)
  return clone({ periods: Object.values(map).sort((a, b) => b.month.localeCompare(a.month)).slice(0, 12), latestClosed, nextPublish: `${running}-25` })
}
export async function getWorkdayPeriod(month) {
  await delay()
  if (!wdCanPublish()) throw new Error('Bạn không có quyền làm việc này')
  const [from, to] = wdPeriod(month)
  const rows = wdList().filter((w) => w.to === to).map((w) => wdOut(w))
    .sort((a, b) => WD_ORDER[a.status] - WD_ORDER[b.status] || a.employee.name.localeCompare(b.employee.name, 'vi'))
  return clone({ month, from, to, rows })
}
// Như review_workday trong api.py (25/12/2026): xác nhận báo sai thì tính lại phiếu, từ chối thì giữ số liệu và bắt buộc lý do.
// Cả hai đưa phiếu về Chờ xác nhận. Phát hành cả kỳ là job tự chạy.
export async function reviewWorkday(id, decision, reply = '') {
  await delay(500, 900)
  const w = wdFind(id)
  if (!wdCanPublish() || w.employee.id === state.me.id) throw new Error('Bạn không có quyền làm việc này')
  if (!['accepted', 'rejected'].includes(decision)) throw new Error('Lựa chọn không hợp lệ')
  if (w.status !== 'disputed') throw new Error('Phiếu này đã được xử lý')
  if (decision === 'accepted') wdPublish(w.to.slice(0, 7), w.employee.id, nowIso())
  else {
    const reason = String(reply ?? '').trim().slice(0, 500)
    if (!reason) throw new Error('Nhập lý do từ chối để nhân viên biết vì sao phiếu giữ nguyên')
    Object.assign(w, { status: 'pending', reply: reason, review: 'rejected', reviewedOn: nowIso() })
    demoNotify([w.employee.name], 'workday', `Phòng Nhân sự từ chối báo sai phiếu ngày công kỳ ${w.to.slice(5, 7)}/${w.to.slice(0, 4)}`, `Lý do: ${reason}`,
      { name: 'workday', params: { id: w.id } }, `workday:${w.id}:${w.reviewedOn}`)
  }
  save()
  return clone(wdOut(w, true))
}
const WD_FIGURES = ['standard', 'worked', 'paidLeave', 'unpaidLeave', 'absent', 'advance', 'lunchCount', 'details']
function wdPublish(month, employee, publishedOn) {
  const [from, to] = wdPeriod(month)
  if (to >= todayStr()) throw new Error('Kỳ này chưa kết thúc. Phát hành được từ ngày 25.')
  const have = new Set(wdList().filter((w) => w.to === to).map((w) => w.employee.id))
  const people = (state.roster ?? []).filter((p) => (employee ? p.id === employee : !have.has(p.id)))
  for (const p of people) {
    const s = wdSummary(p.id, from, to)
    const lunches = lunchCount(p.id, from, to)
    const values = {
      from, to, status: 'pending', publishedOn,
      standard: s.standard, worked: s.worked, leave: s.paid + s.unpaid + s.absent, paidLeave: s.paid, unpaidLeave: s.unpaid,
      absent: s.absent, advance: s.advance, details: s.details,
      lunchCount: lunches, lunchAmount: lunches * LUNCH.employee,
    }
    const old = wdList().find((w) => w.employee.id === p.id && w.to === to)
    if (old) {
      // Xác nhận báo sai mà dữ liệu gốc chưa sửa thì không gửi lại phiếu y hệt.
      if (employee && WD_FIGURES.every((k) => JSON.stringify(old[k]) === JSON.stringify(values[k]))) {
        throw new Error('Tính lại vẫn ra số cũ nên phiếu chưa gửi lại. Sửa chấm công, đơn nghỉ hoặc suất ăn trước, hoặc Từ chối kèm lý do.')
      }
      Object.assign(old, values, { reply: '', review: 'accepted', reviewedOn: publishedOn })
    } else wdList().push({ id: `DEMO-NC-${String(wdList().length + 1).padStart(4, '0')}`, employee: { id: p.id, name: p.name, department: p.department }, note: '', respondedOn: null, reply: '', review: null, reviewedOn: null, ...values })
    const published = wdList().find((w) => w.employee.id === p.id && w.to === to)
    const label = `${to.slice(5, 7)}/${to.slice(0, 4)}`
    const [title, body] = employee
      ? [`Phiếu ngày công kỳ ${label} đã được tính lại`, 'Kiểm tra và xác nhận lại ngày công']
      : [`Phiếu ngày công kỳ ${label}`, 'Kiểm tra và xác nhận ngày công']
    demoNotify([p.name], 'workday', title, body, { name: 'workday', params: { id: published.id } }, `workday:${published.id}:${publishedOn}`)
  }
  if (people.length) save()
  return people.length
}

// ---------- Chấm công của bộ phận và toàn công ty ----------
// Duyệt đơn sửa giờ tạo một bản ghi điều chỉnh riêng: log máy giữ nguyên, bản ghi mới nhất của ngày được ưu tiên khi tính.
const latestAdjustment = (emp, date) => [...(state.adjustments ?? [])].reverse().find((x) => x.employee === emp && x.date === date)
function withAdjustment(emp, a) {
  const adj = latestAdjustment(emp, a.date)
  const machine = { in: a.in ?? null, out: a.out ?? null }
  if (!adj) return { ...a, machine, adjusted: null }
  return { ...a, in: adj.in, out: adj.out, machine, adjusted: { reason: adj.reason, by: adj.by, at: adj.at, request: adj.request ?? null } }
}
// Giờ sẽ được ghi khi duyệt đơn sửa giờ: giờ trong đơn, ô để trống giữ giờ đang tính (như api.correction_times).
function correctionTimes(emp, f) {
  const now = withAdjustment(emp, logsOf(emp).find((a) => a.date === f.date) ?? { date: f.date })
  return { in: f.timeIn || now.in || null, out: f.timeOut || now.out || null }
}
// Đơn sửa giờ vào – ra đang chờ của một người trong một ngày (ghi chú trên bảng công).
const pendingFixOf = (emp, date) => state.approvals.find((r) => r.kind === 'checkin' && r.status === 'open' && r.employeeId === emp && r.fields.date === date)?.id ?? null
// Giờ của người đang đăng nhập lấy từ `attendance`; người khác lấy từ log minh họa của công ty.
const logsOf = (id) => (id === state.me.id ? state.attendance : state.companyLogs?.[id] ?? [])
const personOf = (id) => state.roster?.find((p) => p.id === id)
function boardPeople(scope, department) {
  if (scope === 'company') {
    requirePerm('attendance.company', 'Bạn chưa được cấp quyền xem chấm công toàn công ty')
    return state.roster.filter((p) => !department || p.department === department)
  }
  requireRole('manager', 'Chỉ trưởng bộ phận xem được chấm công của bộ phận')
  const ids = new Set(state.team.map((m) => m.id))
  return state.roster.filter((p) => ids.has(p.id))
}
// Các ngày của một kỳ lương (month = tháng kết thúc kỳ, 25 tháng trước – 24 tháng này) tới hôm nay: quỹ đi muộn
// tính theo kỳ này (người dùng 22/12/2026), giống _pay_bounds ở api.py.
function monthDays(id, month, until = todayStr()) {
  const [from, to] = wdPeriod(month)
  return logsOf(id).filter((a) => a.date >= from && a.date <= to && a.date <= until).map((a) => dayOut(withAdjustment(id, a), id))
}
const payMonthOf = (date) => (Number(date.slice(8, 10)) > 24 ? shiftMonth(date.slice(0, 7), 1) : date.slice(0, 7))
// Một dòng của danh sách ngày: trạng thái theo quy tắc giờ công, kèm tổng phần thiếu của tháng để xem trước khi sửa.
const hhmmToMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
// Buổi phải làm khi nghỉ nửa ngày đã bắt đầu (nghỉ sáng: 13:30, nghỉ chiều: 9:00) hoặc đã hết (18:00, 12:00). Giống api.py.
const halfStarted = (session) => (session === 'am' ? nowMinutes() >= 13 * 60 + 30 : session === 'pm' ? nowMinutes() >= 9 * 60 : false)
const halfEnded = (session) => { const w = halfWork(session); return !!w && nowMinutes() >= hhmmToMin(w.to) }
function boardRow(p, date) {
  const raw = logsOf(p.id).find((a) => a.date === date) ?? { date, in: null, out: null }
  const d = dayOut(withAdjustment(p.id, raw), p.id)
  const isToday = date === todayStr()
  let group
  if (d.status === 'leave' || d.status === 'wfh') group = 'off'
  // Nghỉ nửa ngày đã duyệt: không tính muộn, sớm. Không giờ vào: "Chưa chấm công" khi buổi phải làm đã bắt đầu.
  // Thiếu giờ ra: "Thiếu giờ" khi buổi phải làm đã hết. Chưa rõ buổi thì chỉ xét ngày đã qua.
  else if (isHalfStatus(d.status)) {
    const sn = d.half?.session
    group = !d.in ? (!isToday || halfStarted(sn) ? 'absent' : 'ok') : !d.out ? (!isToday || halfEnded(sn) ? 'short' : 'ok') : 'ok'
  }
  else if (!d.in) group = isToday && nowMinutes() < 9 * 60 ? 'waiting' : 'absent'
  else if (d.lateMinutes) group = 'late'
  else if (d.earlyMinutes) group = 'short'
  // Hôm nay chưa chấm ra: chỉ đưa vào danh sách khi đã qua giờ đủ công.
  else if (!d.out) group = !isToday || (d.requiredOut && nowMinutes() >= hhmmToMin(d.requiredOut) + 1440 * (d.requiredOutDayOffset ?? 0)) ? 'short' : 'ok'
  else group = 'ok'
  const monthShort = monthDays(p.id, payMonthOf(date)).reduce((n, x) => n + x.shortMinutes, 0)
  return { employee: p, ...d, group, monthShort, pendingFix: pendingFixOf(p.id, date) }
}
// Một người, một ngày trên bảng công: dùng khi duyệt đơn sửa giờ.
export async function getAttendanceRow(employee, date) {
  requirePerm('attendance.company', 'Bạn chưa được cấp quyền xem chấm công toàn công ty')
  await delay(150, 300)
  const p = personOf(employee)
  if (!p) throw new Error('Không tìm thấy nhân viên này')
  return clone(boardRow(p, date))
}
export async function getAttendanceDay({ date = todayStr(), scope = 'team', department = '' } = {}) {
  await delay()
  if (date > todayStr()) throw new Error('Chưa có dữ liệu ngày này')
  const people = boardPeople(scope, department)
  return clone({
    date, isToday: date === todayStr(), allowance: LATE_ALLOWANCE_MIN,
    departments: scope === 'company' ? [...new Set(state.roster.map((p) => p.department))] : [],
    rows: people.map((p) => boardRow(p, date)),
  })
}
export async function getAttendanceMonth({ month = currentPayMonth(), scope = 'team', department = '' } = {}) {
  await delay()
  const people = boardPeople(scope, department)
  const rows = people.map((p) => {
    const days = monthDays(p.id, month)
    const total = days.reduce((n, x) => n + x.shortMinutes, 0)
    return {
      employee: p, total, used: Math.min(total, LATE_ALLOWANCE_MIN), over: Math.max(0, total - LATE_ALLOWANCE_MIN),
      lateDays: days.filter((x) => x.lateMinutes).length,
      earlyDays: days.filter((x) => x.earlyMinutes).length,
      incompleteDays: days.filter((x) => x.status === 'incomplete').length,
    }
  })
  return clone({ month, allowance: LATE_ALLOWANCE_MIN, rows })
}
// Có giờ vào, thiếu giờ ra ở ngày làm việc đã qua. Giống _missing_out trong api.py.
const missingOut = (d) => !!d.in && !d.out && d.date < todayStr() && d.excused !== 'duty' && !['leave', 'wfh', 'holiday', 'weekend', 'off'].includes(d.status)
// Giờ vào – ra của mọi nhân viên từ đầu kỳ lương tới hôm nay (hoặc hết kỳ). Giống get_attendance_export trong api.py.
export async function getAttendanceExport({ month = currentPayMonth(), department = '' } = {}) {
  requirePerm('attendance.company', 'Chỉ Phòng Nhân sự xuất được file chấm công')
  await delay(300, 600)
  const [from, end] = wdPeriod(month)
  const until = end < todayStr() ? end : todayStr()
  const people = boardPeople('company', department).map((p) => {
    const logs = new Map(logsOf(p.id).map((a) => [a.date, a]))
    const days = []
    for (let date = from; date <= until; date = addDays(date, 1)) {
      const raw = withAdjustment(p.id, logs.get(date) ?? { date, in: null, out: null })
      if (isWeekend(date)) days.push(weekendRow(p.id, date))
      else if (offDay(date)) days.push({ ...raw, status: 'holiday', lateMinutes: 0, earlyMinutes: 0, shortMinutes: 0 })
      else days.push({ ...dayOut(raw, p.id), pendingFix: pendingFixOf(p.id, date) })
    }
    const total = days.reduce((n, d) => n + d.shortMinutes, 0)
    return {
      employee: p, total, left: Math.max(0, LATE_ALLOWANCE_MIN - total), over: Math.max(0, total - LATE_ALLOWANCE_MIN),
      lateDays: days.filter((d) => d.lateMinutes).length, earlyDays: days.filter((d) => d.earlyMinutes).length,
      incompleteDays: days.filter(missingOut).length,
      days: days.map(({ date, in: tin, out, status, excused, lateMinutes, earlyMinutes, half, adjusted, pendingLeave, pendingFix, halfMark }) =>
        ({ date, in: tin, out, status, excused, lateMinutes, earlyMinutes, half, adjusted, pendingLeave, pendingFix, halfMark,
          missingOut: missingOut({ date, in: tin, out, status, excused }) })),
    }
  })
  return clone({ month, from, until, department, allowance: LATE_ALLOWANCE_MIN, people })
}
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/
// Giống api._apply_adjustment. request: mã đơn sửa giờ được duyệt cùng lúc (thông báo là "đơn đã được duyệt").
function applyAdjustment({ employee, date, in: tin, out: tout, reason, request = null }) {
  const p = personOf(employee)
  if (!p) throw new Error('Không tìm thấy nhân viên này')
  if (!date || date > todayStr()) throw new Error('Chỉ sửa được giờ hôm nay hoặc ngày đã qua')
  if (!HHMM.test(tin ?? '')) throw new Error('Nhập giờ vào')
  if (tout && !HHMM.test(tout)) throw new Error('Giờ ra không hợp lệ')
  if (tout && tout <= tin) throw new Error('Giờ ra phải sau giờ vào')
  if (!reason?.trim()) throw new Error('Nhập lý do sửa giờ')
  state.adjustments = state.adjustments ?? []
  state.adjustments.push({ id: `ADJ-${Date.now().toString(36)}`, employee, date, in: tin, out: tout || null, reason: reason.trim(), by: state.me.name, at: nowIso(), request })
  const [y, m, d] = date.split('-')
  state.notifications.unshift({
    id: `n-adj-${Date.now().toString(36)}`, kind: 'attendance', recipient: p.name, read: false, at: nowIso(),
    title: request ? `Đơn sửa giờ vào – ra ${request} đã được duyệt` : 'Phòng Nhân sự đã sửa giờ chấm công của bạn',
    body: `Ngày ${d}/${m}/${y}: vào ${tin}${tout ? `, ra ${tout}` : ''}. Lý do: ${reason.trim()}`,
    to: { name: 'attendance', query: { ngay: date } },
  })
  save()
  return clone(boardRow(p, date))
}

// ---------- Nhắc chấm công ----------
// Bản minh họa: công tắc chung của công ty coi như đang bật để thử được. Trên Frappe mặc định tắt (site_config).
export async function getReminderSettings() {
  await delay(120, 240)
  return {
    enabled: !!state.reminder?.enabled, companyEnabled: true, vapidPublicKey: null,
    // Như api.py: nhắc cơm trưa mặc định bật, 20 phút trước giờ chốt.
    lunch: { enabled: state.lunchReminder?.enabled ?? true, companyEnabled: true, time: '10:00', cutoff: LUNCH.cutoff },
  }
}
export async function registerPush() { return { registered: true } }
export async function unregisterPush() { return { registered: false } }
export async function getNotificationCount() { return { unread: myNotifications().filter((n) => !n.read).length } }
export async function setLunchReminder({ enabled }) {
  await delay(200, 400)
  state.lunchReminder = { enabled: !!enabled }
  save()
  return { enabled: !!enabled }
}
export async function setReminder({ enabled }) {
  await delay(200, 400)
  state.reminder = { enabled: !!enabled }
  save()
  return { enabled: !!enabled }
}
const REMINDERS = {
  in: { title: 'Bạn chưa chấm công vào', body: 'Chấm công trước 9:00 để không bị tính đi muộn' },
  lunch: { title: 'Cơm trưa sắp chốt', body: 'Đổi cơm trưa hôm nay trước 10:20 nếu cần', to: { name: 'lunch' } },
}
// Giả lập lần nhắc của server: thêm vào trung tâm thông báo và trả nội dung để app hiện thông báo hệ thống.
export async function simulateReminder(kind = 'in') {
  await delay(150, 300)
  const r = REMINDERS[kind] ?? REMINDERS.in
  const { to = { name: 'attendance' }, ...msg } = r
  state.notifications.unshift({ id: `n-rem-${Date.now().toString(36)}`, kind: 'reminder', recipient: state.me.name, read: false, at: nowIso(), ...msg, to })
  save()
  return clone(msg)
}

// ---------- Đánh giá ----------
// Mục tiêu (Goal của Frappe HR), như api.py (save_goal, update_goal_progress…): trưởng bộ phận trực tiếp hoặc Phòng Nhân
// sự giao theo KRA của mẫu; nhân viên và trưởng bộ phận cập nhật tiến độ. Điểm mục tiêu minh họa cách Frappe tính khi
// kỳ chọn "Automated Based on Goal Progress": mỗi KRA lấy tiến độ trung bình × trọng số, quy về thang 5.
const goalList = () => (state.goals ??= [])
const goalsOf = (employee, cycle) => goalList().filter((g) => g.employee === employee && g.cycle === cycle)
const goalOut = ({ id, title, kra, progress, from, to, description }) => ({ id, title, kra, progress, from, to, description })
// Trọng số KRA của riêng từng người (Appraisal → bảng KRA), mặc định theo mẫu; trưởng bộ phận chỉnh, tổng 100%.
const krasOf = (employee, a) => {
  const w = state.kraWeights?.[`${employee}|${a.cycle}`]
  return (a.template.kras ?? []).map((k) => ({ title: k.title, weight: w?.[k.title] ?? k.weight }))
}
function goalScore(kras, goals) {
  if (!goals.length || !kras?.length) return null
  return kras.reduce((n, k) => {
    const gs = goals.filter((g) => g.kra === k.title)
    return n + (gs.length ? (gs.reduce((m, g) => m + g.progress, 0) / gs.length / 100) * 5 * (k.weight / 100) : 0)
  }, 0)
}
// Phiếu đánh giá đang mở của một người: của tôi (myAppraisal) hoặc của người trong nhóm (phiếu nhận xét được giao).
function appraisalOf(employeeId) {
  const t = [...state.appraisal.tasks, ...state.appraisal.done].find((x) => x.employee.id === employeeId)
  const task = t ? { taskId: t.id, task: t } : {}
  const own = (m) => ({ cycle: m.cycle, period: m.period, template: m.template, ...task })
  // Tài khoản mẫu: trưởng bộ phận dùng phiếu `mine`, nhân viên thường dùng `staffMine` (như myAppraisal).
  if (employeeId === state.personas.manager?.id) return own(state.appraisal.mine)
  if (employeeId === state.personas.staff?.id) return own(state.appraisal.staffMine ?? state.appraisal.mine)
  if (employeeId === state.me.id) return own(myAppraisal())
  if (t) return { cycle: t.cycle, period: { from: addDays(t.dueDate, -90), to: t.dueDate }, template: t.template, ...task }
  return null
}
const canManageGoals = (employeeId) => employeeId !== state.me.id && (can('hr') || state.roster?.some((p) => p.id === employeeId) && state.team.some((m) => m.id === employeeId) && can('manager'))
export async function getMemberAppraisal(employeeId) {
  await delay()
  if (!canManageGoals(employeeId)) throw new Error('Bạn không quản lý nhân viên này')
  const e = state.team.find((m) => m.id === employeeId) ?? personOf(employeeId)
  const out = { employee: { id: e.id, name: e.name, designation: e.designation ?? '', department: e.department ?? '' }, inCycle: false }
  const a = appraisalOf(employeeId)
  if (!a) return clone(out)
  const goals = goalsOf(employeeId, a.cycle)
  const row = (state.teamAppraisal ?? []).find((x) => x.employeeId === employeeId)
  return clone({
    ...out, inCycle: true, cycle: a.cycle, period: a.period, template: { title: a.template.title, kras: krasOf(employeeId, a) },
    goals: goals.map(goalOut), goalScore: goalScore(krasOf(employeeId, a), goals), selfDone: !!row?.selfDone,
    feedback: a.taskId ? { taskId: a.taskId, status: a.task.status } : null,
  })
}
export async function saveGoal(fields) {
  await delay(300, 600)
  const old = fields.id ? goalList().find((g) => g.id === fields.id) : null
  const employee = old?.employee ?? fields.employee
  if (!employee || !canManageGoals(employee)) throw new Error('Bạn không quản lý nhân viên này')
  const a = appraisalOf(employee)
  if (!a) throw new Error('Nhân viên này chưa có kỳ đánh giá đang mở')
  const title = (fields.title ?? '').trim()
  if (!title) throw new Error('Nhập tên mục tiêu')
  if (!krasOf(employee, a).some((k) => k.title === fields.kra)) throw new Error('Chọn KRA có trong mẫu đánh giá của nhân viên')
  const from = fields.from || a.period.from
  const to = fields.to || a.period.to
  if (to < from) throw new Error('Ngày kết thúc phải sau ngày bắt đầu')
  const values = { title: title.slice(0, 140), kra: fields.kra, description: (fields.description ?? '').trim(), from, to }
  let g = old
  if (g) Object.assign(g, values)
  else {
    g = { id: `DEMO-GOAL-${String(goalList().length + 1).padStart(3, '0')}`, employee, cycle: a.cycle, progress: 0, ...values }
    goalList().push(g)
  }
  save()
  return clone(goalOut(g))
}
export async function saveKraWeights(employee, weights) {
  await delay(250, 450)
  if (!canManageGoals(employee)) throw new Error('Bạn không quản lý nhân viên này')
  const a = appraisalOf(employee)
  if (!a) throw new Error('Nhân viên này chưa có kỳ đánh giá đang mở')
  const w = Object.fromEntries(Object.entries(weights ?? {}).map(([k, v]) => [k, Number(v) || 0]))
  if (Object.values(w).some((v) => v < 0 || v > 100)) throw new Error('Mỗi KRA từ 0 đến 100%')
  if (Math.abs(Object.values(w).reduce((n, v) => n + v, 0) - 100) > 0.01) throw new Error('Tổng % các KRA phải bằng 100%')
  if (Object.keys(w).some((k) => !(a.template.kras ?? []).some((x) => x.title === k))) throw new Error('Có KRA không thuộc phiếu đánh giá của nhân viên')
  ;(state.kraWeights ??= {})[`${employee}|${a.cycle}`] = Object.fromEntries((a.template.kras ?? []).map((k) => [k.title, w[k.title] ?? 0]))
  save()
  return clone(krasOf(employee, a))
}
function goalForEdit(id, progressOnly = false) {
  const g = goalList().find((x) => x.id === id)
  if (!g) throw new Error('Không tìm thấy mục tiêu')
  if (!(canManageGoals(g.employee) || (progressOnly && g.employee === state.me.id))) throw new Error('Bạn không có quyền với mục tiêu này')
  return g
}
export async function updateGoalProgress(id, progress) {
  await delay(250, 450)
  const g = goalForEdit(id, true)
  const p = Number(progress)
  if (!(p >= 0 && p <= 100)) throw new Error('Tiến độ từ 0 đến 100%')
  g.progress = p
  save()
  return clone(goalOut(g))
}
export async function deleteGoal(id) {
  await delay(250, 450)
  const g = goalForEdit(id)
  state.goals = goalList().filter((x) => x !== g)
  save()
  return { ok: true }
}
// Trưởng bộ phận dùng mẫu Team Lead; tài khoản khác dùng mẫu cấp Nhân viên.
const myAppraisal = () => (can('manager') ? state.appraisal.mine : state.appraisal.staffMine ?? state.appraisal.mine)
export async function getAppraisal() {
  await delay()
  const mine = myAppraisal()
  const crit = mine.template.criteria
  const feedbackAvg = mine.feedbackReceived.length
    ? mine.feedbackReceived.reduce((n, f) => n + weightedScore(crit, f.ratings), 0) / mine.feedbackReceived.length
    : null
  return clone({
    mine: {
      ...mine,
      selfScore: mine.selfRatings ? weightedScore(crit, mine.selfRatings) : null,
      goals: goalsOf(state.me.id, mine.cycle).map(goalOut),
      kras: krasOf(state.me.id, mine),
      goalScore: goalScore(krasOf(state.me.id, mine), goalsOf(state.me.id, mine.cycle)),
      canUpdateProgress: mine.status === 'open',
      feedbackAvg,
      // Kỳ còn mở thì Frappe HR chưa có điểm tổng (final_score); kỳ đã khóa thì lấy giá trị đã lưu nếu có.
      finalScore: mine.status === 'open' ? null : mine.finalScore ?? null,
    },
    tasks: myTasks(),
    done: myDone(),
  })
}
// Trưởng bộ phận xem cả nhóm trong kỳ đánh giá: mẫu theo cấp bậc, tự đánh giá, nhận xét của mình.
export async function getTeamAppraisals() {
  requireRole('manager', 'Chỉ trưởng bộ phận xem được đánh giá của nhóm')
  await delay()
  const tasks = [...state.appraisal.tasks, ...state.appraisal.done]
  const members = state.team.map((e) => {
    const row = (state.teamAppraisal ?? []).find((x) => x.employeeId === e.id)
    const t = row?.taskId ? tasks.find((x) => x.id === row.taskId) : null
    return {
      employee: e,
      inCycle: !!t,
      template: t ? { title: t.template.title, level: t.template.level ?? '' } : null,
      cycle: t?.cycle ?? null,
      dueDate: t?.dueDate ?? null,
      selfDone: !!row?.selfDone,
      goalCount: t ? goalsOf(e.id, t.cycle).length : 0,
      feedback: t ? { taskId: t.id, status: t.status, score: t.score ?? null, submittedAt: t.submittedAt ?? null } : null,
    }
  })
  // Phiếu đã gửi cho người không còn trong nhóm (đã nghỉ việc): vẫn tra được ở nhóm "Đã nhận xét" (22/12/2026).
  for (const t of myDone()) {
    if (members.some((m) => m.feedback?.taskId === t.id)) continue
    members.push({
      employee: t.employee, inCycle: true, left: true,
      template: { title: t.template.title, level: t.template.level ?? '' },
      cycle: t.cycle, dueDate: t.dueDate, selfDone: false, goalCount: 0,
      feedback: { taskId: t.id, status: 'submitted', score: t.score ?? null, submittedAt: t.submittedAt ?? null },
    })
  }
  return clone({ members })
}
export async function saveSelfAppraisal(ratings, reflection) {
  await delay(400, 700)
  myAppraisal().selfRatings = ratings
  myAppraisal().selfReflection = reflection
  save()
}
export async function getFeedbackTask(id) {
  await delay()
  const t = [...myTasks(), ...myDone()].find((x) => x.id === id)
  if (!t) throw new Error('Không tìm thấy phiếu nhận xét')
  return clone(t)
}
export async function submitFeedback(id, ratings, comment) {
  await delay(500, 800)
  const i = can('manager') ? state.appraisal.tasks.findIndex((x) => x.id === id) : -1
  if (i < 0) throw new Error('Phiếu này đã được gửi hoặc kỳ đánh giá đã khóa')
  if (!comment.trim()) throw new Error('Nhập nhận xét bằng chữ')
  const [t] = state.appraisal.tasks.splice(i, 1)
  state.appraisal.done.unshift({ ...t, status: 'submitted', ratings, comment, submittedAt: nowIso(), score: weightedScore(t.template.criteria, ratings) })
  save()
}

// ---------- Bản tin ----------
// Bản tin đăng hằng ngày từ file PDF (chỉ Phòng Nhân sự). Số W49 là bản tin mẫu có sẵn.
const allIssues = () => [...(state.issues ?? []), w49]
function issueSummary(issue) {
  const articles = issue.sections.flatMap((s) => s.articles)
  return {
    id: issue.id, title: issue.title, publisher: issue.publisher, week: issue.week ?? null, year: issue.year,
    range: issue.range ?? null, publishedOn: issue.publishedOn, summary: issue.summary,
    articleCount: articles.length,
    sectionCount: issue.sections.length,
    lead: articles[0]?.title ?? '',
    // Ba bài đầu cho mục "Trong số này" ở thẻ bản tin mới nhất, theo đúng thứ tự trong số.
    headlines: articles.slice(0, 3).map((a) => ({ id: a.id, title: a.title, source: a.source ?? '' })),
    parse: issue.parse ?? 'text',
  }
}
export async function listIssues() {
  await delay()
  return clone(allIssues().map(issueSummary))
}
export async function getIssue(id) {
  await delay()
  const issue = allIssues().find((i) => i.id === id)
  if (!issue) throw new Error('Không tìm thấy số bản tin này')
  return clone({ ...issue, pages: memory.pageImages.get(id) ?? issue.pages ?? null })
}
// Bước 1: tải PDF lên và tách bài. Kết quả là bản nháp chưa đăng, để Phòng Nhân sự xem trước.
export async function uploadIssuePdf(file, { title, onStage } = {}) {
  requirePerm('news.publish', 'Bạn chưa được cấp quyền đăng bản tin')
  if (file.type && file.type !== 'application/pdf') throw new Error('Chỉ nhận file PDF')
  if (file.size > 20 * 1024 * 1024) throw new Error('File quá 20 MB. Nén PDF hoặc tách bớt trang.')
  onStage?.('uploading')
  await delay(500, 900)
  const { parsePdf } = await import('@/lib/pdfParse.js')
  let parsed
  try {
    parsed = await parsePdf(file, { onStage })
  } catch {
    throw new Error('Không mở được PDF, có thể file hỏng hoặc có mật khẩu')
  }
  const id = `ban-tin-${todayStr()}-${Date.now().toString(36).slice(-4)}`
  // Mỗi mục trong PDF thành một bài; bản scan không có chữ thì giữ ảnh trang.
  const articles = parsed.sections.map((sec, i) => ({
    id: `bai-${i + 1}`,
    tag: '',
    title: sec.heading,
    source: '',
    lede: sec.text ?? '',
    points: sec.items ?? [],
  }))
  const draft = {
    id,
    title: title?.trim() || parsed.title,
    publisher: state.me.department,
    year: Number(todayStr().slice(0, 4)),
    summary: parsed.summary,
    classification: 'Tài liệu nội bộ',
    sourcePdf: file.name,
    parse: parsed.parse,
    numPages: parsed.numPages,
    articles,
    pages: parsed.pages ?? null,
    published: false,
  }
  memory.drafts.set(id, draft)
  return clone(draft)
}
// Bước 2: Phòng Nhân sự xác nhận. Có thể sửa tên và bỏ các mục không phải bài (lời mở đầu, mục lục).
export async function publishIssue(id, { title, exclude = [] } = {}) {
  requirePerm('news.publish', 'Bạn chưa được cấp quyền đăng bản tin')
  await delay(300, 600)
  const draft = memory.drafts.get(id)
  if (!draft) throw new Error('Bản nháp không còn. Tải PDF lên lại.')
  const articles = draft.articles.filter((a) => !exclude.includes(a.id))
  if (draft.parse === 'text' && !articles.length) throw new Error('Chọn ít nhất một bài để đăng')
  const { articles: _drop, pages, published: _p, ...rest } = draft
  const issue = {
    ...rest,
    title: title?.trim() || draft.title,
    publishedOn: todayStr(),
    sections: articles.length ? [{ id: 'trong-ngay', title: 'Tin trong ngày', articles }] : [],
    sources: [],
  }
  if (pages) memory.pageImages.set(id, pages)
  memory.drafts.delete(id)
  state.issues = [issue, ...(state.issues ?? [])]
  demoNotify(Object.values(state.personas).map((p) => p.name), 'newsletter', 'Bản tin mới đã phát hành', issue.title,
    { name: 'issue', params: { id } }, `newsletter:${id}`)
  save()
  return clone(issueSummary(issue))
}
export async function discardIssue(id) {
  requirePerm('news.publish', 'Bạn chưa được cấp quyền đăng bản tin')
  await delay(100, 200)
  memory.drafts.delete(id)
}

// ---------- Tin tuyển dụng ----------
// Phòng Nhân sự tạo và sửa tin ngay trong app bằng form. Không đăng tin tuyển dụng từ PDF.
// Trưởng bộ phận Phòng Nhân sự chọn để cho ý kiến hồ sơ của một tin. Ngoài tài khoản minh họa Lê Minh Anh,
// các tên còn lại là giả lập và không đăng nhập được.
function reviewerOptions() {
  const m = state.personas?.manager ?? state.me
  return [
    { id: m.id, name: m.name, department: m.department, designation: m.designation },
    { id: 'GEO-DEMO-41', name: 'Ngô Thanh Bình', department: 'Data Platform', designation: 'Trưởng nhóm Data Platform' },
    { id: 'GEO-DEMO-42', name: 'Đinh Hải Yến', department: 'Kinh doanh', designation: 'Trưởng phòng Kinh doanh' },
  ].filter((r) => !permNames('applicants.decide').includes(r.name)) // người duyệt không cho ý kiến, như api.py
}
const reviewerName = (id) => reviewerOptions().find((r) => r.id === id)?.name ?? null
function jobsSync() {
  const seeded = seedJobs.map((j) => ({ ...j, postedOn: addDays(todayStr(), -j.postedDaysAgo), status: 'published', uploadedBy: 'Phòng Nhân sự' }))
  const removed = new Set(state.removedJobs ?? [])
  const edits = state.jobEdits ?? {}
  return [...state.uploads, ...seeded]
    .filter((j) => !removed.has(j.id))
    .map((j) => ({ ...j, ...(edits[j.id] ?? {}) }))
}
async function listJobsInternal() {
  return jobsSync()
}
// Ban Giám đốc chỉ duyệt, không cho ý kiến, kể cả khi là người gửi đề nghị cũ (như _job_reviewer ở api.py).
const notDecider = (name) => (name && !permNames('applicants.decide').includes(name) ? name : null)
// Người cho ý kiến hồ sơ của một tin: người Phòng Nhân sự chọn trên tin, nếu không chọn thì là người gửi đề nghị tuyển dụng.
function jobReviewer(j) {
  if (!j) return null
  if (j.reviewerId && reviewerName(j.reviewerId)) return reviewerName(j.reviewerId)
  const req = state.requisitions.find((r) => r.jobId === j.id || r.id === j.requisitionId)
  return notDecider(req?.requestedBy)
}
export async function listJobs() {
  await delay()
  if (!canSeeJobs()) throw new Error('Bạn không có quyền xem tin tuyển dụng')
  return clone(await listJobsInternal())
}
export async function getJob(id) {
  await delay()
  if (!canSeeJobs()) throw new Error('Bạn không có quyền xem tin tuyển dụng')
  const j = (await listJobsInternal()).find((x) => x.id === id)
  if (!j) throw new Error('Tin tuyển dụng này đã được gỡ')
  const requisition = state.requisitions.find((r) => r.jobId === id)
  const requisitionId = requisition?.id ?? j.requisitionId ?? null
  return clone({ ...j, requisitionId, canOpenRequisition: canOpenRequisition(requisitionId), reviewerId: j.reviewerId ?? null, reviewer: jobReviewer(j) })
}
export async function getJobFormOptions() {
  await delay(120, 220)
  // Nội dung chung của các tin đã đăng, form tin mới điền sẵn. Cùng quy tắc với _section_defaults ở api.py: Cách ứng tuyển lấy
  // của tin gần nhất; Giới thiệu và Quyền lợi chỉ lấy khi ít nhất hai tin dùng cùng một nội dung (tránh chép phần viết riêng).
  const texts = (heading) => jobsSync().slice(0, 10).flatMap((j) => j.sections ?? [])
    .filter((s) => s.heading?.trim().toLowerCase() === heading).map((s) => s.text || (s.items ?? []).join('\n')).filter(Boolean)
  const shared = (heading) => texts(heading).find((t, i, all) => all.indexOf(t) !== all.lastIndexOf(t)) ?? ''
  const sectionDefaults = { intro: shared('giới thiệu'), benefits: shared('quyền lợi'), apply: texts('cách ứng tuyển')[0] ?? '' }
  return clone({ departments: state.departments, designations: state.designations, locations: state.locations, reviewers: reviewerOptions(), sectionDefaults })
}
function checkReviewer(id) {
  if (!id) throw new Error('Chọn trưởng bộ phận cho ý kiến hồ sơ')
  if (!reviewerName(id)) throw new Error('Không tìm thấy trưởng bộ phận đã chọn. Chọn lại người cho ý kiến.')
  return id
}
// Phòng Nhân sự vừa chọn người cho ý kiến: báo cho họ nếu tin đã có hồ sơ đạt vòng sàng lọc đang chờ.
function notifyNewReviewer(job, before) {
  const name = jobReviewer(job)
  if (!name || name === before) return
  const waiting = (state.applicants ?? []).filter((a) => a.jobId === job.id && a.stage === 'shortlisted').length
  if (!waiting) return
  state.notifications.unshift({
    id: `n-rv-${job.id}-${Date.now().toString(36)}`, kind: 'applicant', title: 'Hồ sơ ứng tuyển cần ý kiến của bạn',
    body: `${job.title} · ${waiting} hồ sơ đang chờ`, at: nowIso(), read: false, recipient: name, to: { name: 'applicants', query: { tin: job.id } },
  })
}
function cleanJob(data) {
  const title = data.title?.trim()
  if (!title) throw new Error('Nhập tên vị trí')
  return {
    title,
    department: data.department?.trim() ?? '',
    location: data.location?.trim() ?? '',
    positions: data.positions ? Number(data.positions) : null,
    deadline: data.deadline || '',
    summary: data.summary?.trim() ?? '',
    sections: (data.sections ?? []).filter((s) => s.heading?.trim() && (s.items?.length || s.text?.trim())),
    parse: 'text',
    reviewerId: checkReviewer(data.reviewerId),
  }
}
export async function createJob(data) {
  requirePerm('jobs.manage', 'Bạn chưa được cấp quyền đăng tin tuyển dụng')
  await delay(400, 700)
  const id = `tin-${Date.now().toString(36)}`
  const job = { id, ...cleanJob(data), postedOn: todayStr(), postedAt: nowIso(), status: 'published', uploadedBy: state.me.name, requisitionId: data.requisitionId ?? null }
  state.uploads.unshift(job)
  if (data.requisitionId) {
    const r = state.requisitions.find((x) => x.id === data.requisitionId)
    if (r) {
      r.jobId = id
      r.history.push({ at: nowIso(), by: state.me.name, action: 'posted' })
    }
  }
  save()
  return clone(job)
}
export async function updateJob(id, data) {
  requirePerm('jobs.manage', 'Bạn chưa được cấp quyền sửa tin tuyển dụng')
  await delay()
  const patch = cleanJob(data)
  const before = jobReviewer(jobsSync().find((j) => j.id === id))
  const own = state.uploads.find((j) => j.id === id)
  if (own) Object.assign(own, patch, { updatedAt: nowIso() })
  else state.jobEdits = { ...(state.jobEdits ?? {}), [id]: { ...patch, updatedAt: nowIso() } }
  notifyNewReviewer(jobsSync().find((j) => j.id === id), before)
  save()
}
export async function unpublishJob(id) {
  requirePerm('jobs.manage', 'Bạn chưa được cấp quyền gỡ tin tuyển dụng')
  await delay()
  state.removedJobs = [...(state.removedJobs ?? []), id]
  state.uploads = state.uploads.filter((j) => j.id !== id)
  // Đề nghị quay về "Đã duyệt, chưa đăng tin" để Phòng Nhân sự đăng lại nếu cần.
  for (const r of state.requisitions) if (r.jobId === id) r.jobId = null
  save()
}

// ---------- Đơn xin nghỉ việc ----------
// Trưởng bộ phận → Phòng Nhân sự → Ban Giám đốc (chốt 14/12/2026). Giống api.py (list_resignations, decide_resignation…).
const RES_NEXT = { pending_manager: 'pending_hr', pending_hr: 'pending_director', pending_director: 'approved' }
const RES_STEP_ACTION = { pending_manager: 'approved_manager', pending_hr: 'approved_hr', pending_director: 'approved_director' }
// Không tự duyệt đơn của mình.
const resCanDecide = (r) => r.employee.id !== state.me.id && (
  (r.status === 'pending_manager' && r.approverName === state.me.name) ||
  (r.status === 'pending_hr' && can('hr')) ||
  (r.status === 'pending_director' && can('director')))
// Bước trưởng bộ phận (như _res_manager_step trong api.py): bỏ khi không có người quản lý trực tiếp, hoặc người đó thuộc
// Phòng Nhân sự hay Ban Giám đốc, vì họ đã duyệt ở bước sau (lỗi 15/12/2026: trưởng bộ phận bị Ban Giám đốc duyệt hai lần).
function resManagerStep(name) {
  if (!name) return ''
  const roles = state.directory?.find((e) => e.name === name)?.roles ?? []
  return roles.includes('hr') || roles.includes('director') ? '' : name
}
const resCanClear = (owner) => can('hr') || (owner === 'accounts' && can('accounts'))
function resCanView(r) {
  if (r.employee.id === state.me.id || can('hr') || can('director')) return true
  if (can('manager') && r.approverName === state.me.name) return true
  return can('accounts') && r.status === 'approved'
}
// Phỏng vấn nghỉ việc theo người xem, như _res_exit trong api.py: người nghỉ thấy lịch và phiếu của mình, Phòng Nhân sự
// thấy hết, Ban Giám đốc chỉ thấy trạng thái và lịch; trưởng bộ phận, Kế toán không thấy.
function resExit(r) {
  const e = r.exit
  const mine = r.employee.id === state.me.id
  const hr = can('hr') && !mine
  if (!e?.status || !(mine || hr || can('director'))) return null
  // Qua giờ hẹn thì tính là đã phỏng vấn (không có bước ghi kết quả).
  const status = e.status === 'scheduled' && e.at && !isFutureLocal(e.at) ? 'done' : e.status
  const open = EXIT_OPEN.includes(status) && r.status === 'approved'
  const out = {
    status, at: e.at ?? null, place: e.place ?? '', interviewer: e.interviewer ?? '',
    canSchedule: hr && open,
  }
  return out
}
function resOut(r) {
  const notice = noticeOf(r.contractType, r.submittedOn, r.lastDay)
  const clearance = (r.clearance ?? []).map((c) => ({ ...c, canEdit: r.status === 'approved' && resCanClear(c.owner) }))
  const mine = r.employee.id === state.me.id
  const exit = resExit(r)
  return {
    ...r, notice, clearance, approver: r.approverName, exit,
    exitOpen: !!exit && EXIT_OPEN.includes(exit.status) && !mine,
    mine, canDecide: resCanDecide(r),
    canWithdraw: mine && RES_PENDING.includes(r.status),
    clearanceLeft: clearance.filter((c) => c.status === 'pending').length,
    // Mục bàn giao còn dở mà chính người xem phải kiểm; không tính đơn của mình (như api.py).
    myClearanceLeft: mine ? 0 : clearance.filter((c) => c.status === 'pending' && c.canEdit).length,
  }
}
const resClearing = (r) => r.status === 'approved' && !!(r.clearanceLeft || r.exitOpen)
const resMyTask = (r) => !!(r.canDecide || r.exit?.canSchedule || r.myClearanceLeft)
// Thông báo cho người làm bước tiếp theo (15/12/2026). recipients: tên người nhận.
function resNotify(recipients, r, title, body) {
  const at = nowIso()
  for (const recipient of new Set(recipients.filter((n) => n && n !== state.me.name))) {
    state.notifications.unshift({ id: `n-res-${r.id}-${Date.now().toString(36)}-${recipient.length}`, kind: 'resignation', title, body, at, read: false, recipient, to: { name: 'resignation', params: { id: r.id } } })
  }
}
const resList = () => (state.resignations ??= [])
const resActive = (id) => resList().find((r) => r.employee.id === id && [...RES_PENDING, 'approved'].includes(r.status))
export async function getResignationOptions() {
  await delay()
  const contract = state.me.contractType ?? ''
  const rule = noticeOf(contract, todayStr(), todayStr())
  return clone({
    contract: { label: contract, required: rule.required, unit: rule.unit },
    reasons: RES_REASONS, approvers: [resManagerStep(state.me.reportsTo), 'Phòng Nhân sự', 'Ban Giám đốc'].filter(Boolean),
    active: resActive(state.me.id)?.id ?? null, today: todayStr(),
  })
}
export async function createResignation(fields) {
  await delay(500, 800)
  if (!FEATURES.resignation) throw new Error('Chức năng xin nghỉ việc chưa mở trên app. Liên hệ Phòng Nhân sự.')
  if (can('director')) throw new Error('Tài khoản Ban Giám đốc tạm chưa gửi đơn trên app')
  if (resActive(state.me.id)) throw new Error('Bạn đã có đơn xin nghỉ việc đang xử lý hoặc đã duyệt')
  if (!fields.lastDay || fields.lastDay < todayStr()) throw new Error('Chọn ngày làm việc cuối từ hôm nay trở đi')
  if (!RES_REASONS.includes(fields.reasonCategory)) throw new Error('Chọn lý do nghỉ việc')
  if (fields.reasonCategory === 'Khác' && !fields.reasonNote?.trim()) throw new Error('Ghi rõ lý do khi chọn Khác')
  const createdAt = nowIso()
  const approverName = resManagerStep(state.me.reportsTo)
  const r = {
    id: `DEMO-NV-${String(resList().length + 1).padStart(4, '0')}`,
    status: approverName ? 'pending_manager' : 'pending_hr',
    createdAt, submittedOn: todayStr(), lastDay: fields.lastDay,
    employee: { id: state.me.id, name: state.me.name, designation: state.me.designation, department: state.me.department },
    approverName, contractType: state.me.contractType ?? '',
    reasonCategory: fields.reasonCategory, reasonNote: fields.reasonNote?.trim() ?? '',
    handoverTo: fields.handoverTo?.trim() ?? '', handoverNotes: fields.handoverNotes?.trim() ?? '',
    letter: null, signature: null, // không ký trên app (15/12/2026), nhân viên ký đơn giấy
    history: [{ at: createdAt, by: state.me.name, action: 'submitted' }], clearance: [],
  }
  resList().unshift(r)
  save()
  return clone(resOut(r))
}
export async function listResignations() {
  await delay()
  const rows = resList().filter(resCanView).map(resOut)
  const others = rows.filter((r) => !r.mine)
  const rest = others.filter((r) => !resMyTask(r))
  return clone({
    mine: rows.filter((r) => r.mine),
    todo: others.filter(resMyTask),
    open: rest.filter((r) => RES_PENDING.includes(r.status)),
    clearing: rest.filter(resClearing),
    done: rest.filter((r) => !RES_PENDING.includes(r.status) && !resClearing(r)),
  })
}
function resFind(id) {
  const r = resList().find((x) => x.id === id)
  if (!r || !resCanView(r)) throw new Error('Không tìm thấy đơn, hoặc bạn không có quyền xem')
  return r
}
export async function getResignation(id) {
  await delay()
  return clone(resOut(resFind(id)))
}
export async function decideResignation(id, decision, note = '') {
  await delay(400, 700)
  const r = resFind(id)
  if (!resCanDecide(r)) throw new Error('Đơn này không chờ bạn duyệt, hoặc đã được xử lý')
  const at = nowIso()
  if (decision === 'rejected') {
    if (!note.trim()) throw new Error('Nhập lý do từ chối để người gửi biết')
    r.status = 'rejected'
    r.history.push({ at, by: state.me.name, action: 'rejected', note: note.trim() })
  } else if (decision === 'approved') {
    r.history.push({ at, by: state.me.name, action: RES_STEP_ACTION[r.status], note: note.trim() || undefined })
    r.status = RES_NEXT[r.status]
    if (r.status === 'approved') {
      r.exit ??= { status: 'todo' }
      if (!r.clearance?.length) r.clearance = CLEARANCE_DEFAULT.map((c) => ({ ...c, status: 'pending', note: '' }))
      resNotify([state.personas.hr?.name], r, `Ban Giám đốc đã duyệt đơn nghỉ việc của ${r.employee.name}`, 'Việc tiếp theo: hẹn phỏng vấn nghỉ việc, kiểm bàn giao')
    } else {
      const next = r.status === 'pending_hr' ? state.personas.hr?.name : state.personas.director?.name
      resNotify([next], r, `Đơn xin nghỉ việc của ${r.employee.name} chờ bạn duyệt`, 'Việc tiếp theo: duyệt hoặc từ chối đơn')
    }
  } else throw new Error('Quyết định không hợp lệ')
  save()
  return clone(resOut(r))
}
export async function withdrawResignation(id) {
  await delay()
  const r = resFind(id)
  if (r.employee.id !== state.me.id) throw new Error('Chỉ người gửi được rút đơn')
  if (!RES_PENDING.includes(r.status)) throw new Error('Đơn đã duyệt xong hoặc đã đóng, không rút được trên app. Liên hệ Phòng Nhân sự.')
  r.status = 'withdrawn'
  r.history.push({ at: nowIso(), by: state.me.name, action: 'withdrawn' })
  save()
  return clone(resOut(r))
}
export async function updateClearance(id, key, status, note = '') {
  await delay(300, 500)
  const r = resFind(id)
  if (r.status !== 'approved') throw new Error('Chỉ cập nhật bàn giao khi đơn đã duyệt')
  const c = r.clearance.find((x) => x.key === key)
  if (!c) throw new Error('Không tìm thấy mục bàn giao')
  if (!resCanClear(c.owner)) throw new Error('Mục này do bộ phận khác kiểm tra')
  if (!['pending', 'done', 'na'].includes(status)) throw new Error('Trạng thái không hợp lệ')
  Object.assign(c, { status, note: note.trim(), by: state.me.name, at: nowIso() })
  save()
  return clone(resOut(r))
}
function exitFind(id, need) {
  const r = resFind(id)
  if (!resExit(r)?.[need]) throw new Error('Phỏng vấn nghỉ việc của đơn này đã đóng, hoặc bạn không có quyền với bước này')
  return r
}
export async function scheduleExitInterview(id, at, place) {
  await delay(300, 500)
  const r = exitFind(id, 'canSchedule')
  if (!at || !place?.trim()) throw new Error('Nhập thời gian và địa điểm hoặc link họp')
  if (!isFutureLocal(at.slice(0, 16))) throw new Error('Thời gian phỏng vấn phải sau hiện tại')
  if (!isInterviewSlot(at.slice(11, 16))) throw new Error('Chọn giờ theo mốc 30 phút từ 08:00 đến 17:30, trừ giờ nghỉ trưa 12:00–13:30')
  Object.assign(r.exit, { status: 'scheduled', at: at.slice(0, 16), place: place.trim().slice(0, 300), interviewer: state.me.name })
  save()
  return clone(resOut(r))
}

// ---------- Đề nghị tuyển dụng ----------
// Trưởng bộ phận gửi, Ban Giám đốc (quyền requisitions.decide) duyệt hoặc từ chối, Phòng Nhân sự (jobs.manage)
// tạo tin tuyển dụng từ đề nghị đã duyệt (người dùng chốt 24/12/2026).
const REQ_UNRESOLVED = ['open', 'on_hold']
const reqCanDecide = (r) => ['open', 'on_hold'].includes(r.status) && perm('requisitions.decide')
// Luồng tuyển dụng không có ghi chú ở bước nào (như _req_history, _applicant_history ở api.py).
const plainSteps = (history) => history.map(({ at, by, action }) => ({ at, by, action }))
const reqOut = (r) => ({ ...r, history: plainSteps(r.history), canDecide: reqCanDecide(r) })
function visibleRequisitions() {
  if (perm('requisitions.decide') || perm('jobs.manage') || can('director')) return state.requisitions
  if (can('manager')) return state.requisitions.filter((r) => r.requestedBy === state.me.name || r.department === state.me.department)
  return []
}
function canOpenRequisition(id) {
  return !!id && visibleRequisitions().some((r) => r.id === id)
}
export async function listRequisitions() {
  await delay()
  const list = [...visibleRequisitions()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  // Tạm hoãn vẫn là việc chưa xong nên nằm cùng nhóm chờ duyệt.
  const unresolved = (r) => REQ_UNRESOLVED.includes(r.status)
  return clone({ open: list.filter(unresolved).map(reqOut), processed: list.filter((r) => !unresolved(r)).map(reqOut) })
}
export async function getRequisition(id) {
  await delay()
  const r = visibleRequisitions().find((x) => x.id === id)
  if (!r) throw new Error('Không tìm thấy đề nghị, hoặc bạn không có quyền xem')
  return clone(reqOut(r))
}
export async function createRequisition(fields) {
  requireRole('manager', 'Chỉ trưởng bộ phận được gửi đề nghị tuyển dụng')
  if (can('director') || perm('requisitions.decide')) throw new Error('Ban Giám đốc duyệt đề nghị tuyển dụng, không gửi đề nghị')
  await delay(400, 700)
  if (!fields.designation || !fields.positions || !fields.reason?.trim()) throw new Error('Còn thiếu vị trí, số lượng hoặc lý do')
  const createdAt = nowIso()
  const r = {
    id: `DEMO-JR-${String(state.requisitions.length + 8).padStart(4, '0')}`,
    designation: fields.designation,
    department: state.me.department,
    positions: Number(fields.positions),
    expectedBy: fields.expectedBy || '',
    compensation: Number(fields.compensation) > 0 ? Number(fields.compensation) : null,
    reason: fields.reason.trim(),
    description: fields.description?.trim() ?? '',
    requestedBy: state.me.name,
    createdAt,
    status: 'open',
    history: [{ at: createdAt, by: state.me.name, action: 'submitted' }],
  }
  state.requisitions.unshift(r)
  demoNotify([state.personas.director?.name], 'job', 'Đề nghị tuyển dụng mới chờ Ban Giám đốc duyệt', '',
    { name: 'requisition', params: { id: r.id } }, `requisition-new:${r.id}`)
  save()
  return clone(reqOut(r))
}
export async function decideRequisition(id, decision) {
  await delay(400, 700)
  const r = state.requisitions.find((x) => x.id === id)
  if (!r) throw new Error('Không tìm thấy đề nghị')
  // Ban Giám đốc chỉ duyệt hoặc từ chối (24/12/2026); đề nghị cũ đang tạm hoãn vẫn chờ quyết định.
  if (!['approved', 'rejected'].includes(decision)) throw new Error('Quyết định không hợp lệ')
  if (!REQ_UNRESOLVED.includes(r.status)) throw new Error('Đề nghị này đã được xử lý')
  if (!reqCanDecide(r)) throw new Error('Đề nghị này không chờ bạn duyệt')
  r.status = decision
  r.history.push({ at: nowIso(), by: state.me.name, action: decision === 'approved' ? 'approved_director' : 'rejected_director' })
  const title = decision === 'rejected' ? 'Đề nghị tuyển dụng bị từ chối' : 'Ban Giám đốc đã duyệt đề nghị tuyển dụng'
  demoNotify([state.personas.hr?.name, r.requestedBy], 'job', title, '',
    { name: 'requisition', params: { id: r.id } }, `requisition:${r.id}:${decision}:${nowIso()}`)
  save()
  return clone(reqOut(r))
}
export async function cancelRequisition(id) {
  await delay()
  const r = state.requisitions.find((x) => x.id === id)
  if (!r || r.requestedBy !== state.me.name) throw new Error('Chỉ người gửi được hủy đề nghị')
  if (!REQ_UNRESOLVED.includes(r.status)) throw new Error('Chỉ hủy được đề nghị đang chờ duyệt hoặc tạm hoãn')
  r.status = 'cancelled'
  r.history.push({ at: nowIso(), by: state.me.name, action: 'cancelled' })
  save()
}
// Đã tuyển đủ người (Filled trong Frappe HR). Mặc định gỡ luôn tin tuyển dụng đang đăng.
export async function markRequisitionFilled(id, { unpublish = true } = {}) {
  requirePerm('jobs.manage', 'Bạn chưa được cấp quyền cập nhật đề nghị tuyển dụng')
  await delay(300, 600)
  const r = state.requisitions.find((x) => x.id === id)
  if (!r || r.status !== 'approved') throw new Error('Chỉ đề nghị đã duyệt mới đánh dấu tuyển đủ được')
  if (unpublish && r.jobId) {
    state.removedJobs = [...(state.removedJobs ?? []), r.jobId]
    state.uploads = state.uploads.filter((j) => j.id !== r.jobId)
    r.history.push({ at: nowIso(), by: state.me.name, action: 'unpublished' })
    r.jobId = null
  }
  r.status = 'filled'
  r.history.push({ at: nowIso(), by: state.me.name, action: 'filled' })
  save()
  return clone(r)
}

// ---------- Hồ sơ ứng tuyển (Job Applicant) ----------
// Giống api.py (người dùng chốt 25/12/2026). Phòng Nhân sự sàng lọc: Đạt vòng hồ sơ, Tạm giữ hoặc Loại. Trưởng bộ phận của vị
// trí (người gửi đề nghị, hoặc người chọn trên tin) cho ý kiến. Ban Giám đốc duyệt hoặc từ chối, rồi Phòng Nhân sự
// mời phỏng vấn (đã duyệt) hoặc gửi thư từ chối (bị từ chối).
// Bước ý kiến không bỏ qua được: tin cũ hoặc hồ sơ không gắn tin chưa có người cho ý kiến thì Phòng Nhân sự chọn khi bấm Đạt
// vòng hồ sơ (a.reviewerId). Ban Giám đốc chỉ duyệt, không cho ý kiến.
// Mọi email theo mẫu cho ứng viên đều do Phòng Nhân sự bấm gửi. Bản minh họa không gửi email thật, chỉ ghi vào
// lịch sử hồ sơ.
const reviewerOf = (a) => jobReviewer(jobsSync().find((j) => j.id === a.jobId)) ?? notDecider(state.requisitions.find((r) => r.id === a.requisitionId)?.requestedBy) ?? (a.reviewerId ? reviewerName(a.reviewerId) : null)
// Tên người có một quyền, để gửi thông báo và biết người cho ý kiến có phải người duyệt không (như _perm_users ở api.py).
const permNames = (key) => state.directory.filter((e) => permsFor(effectiveRoles(e), e.overrides).includes(key)).map((e) => e.name)
function visibleApplicants() {
  if (perm('applicants.manage') || perm('applicants.decide')) return state.applicants ?? []
  // Trưởng bộ phận thấy hồ sơ đang chờ mình và hồ sơ mình đã cho ý kiến.
  if (can('manager')) return (state.applicants ?? []).filter((a) => reviewerOf(a) === state.me.name && (a.stage === 'shortlisted' || a.opinion))
  return []
}
// Trưởng bộ phận và Ban Giám đốc không thấy email, số điện thoại: Phòng Nhân sự là đầu mối liên hệ ứng viên.
function applicantOut(a, full = false) {
  const hr = perm('applicants.manage')
  const reviewer = reviewerOf(a)
  const out = {
    id: a.id, name: a.name, jobId: a.jobId, jobTitle: a.jobTitle, stage: a.stage, source: a.source, appliedAt: a.appliedAt,
    reviewer, opinion: a.opinion ?? null, canScreen: hr && ['new', 'hold'].includes(a.stage),
    canApprove: a.stage === 'reviewed' && perm('applicants.decide'), canInvite: hr && a.stage === 'approved', canSendRejection: hr && a.stage === 'declined',
    canReview: !!reviewer && reviewer === state.me.name && a.stage === 'shortlisted',
    // Lịch phỏng vấn có cả trong danh sách (nhóm Lịch phỏng vấn), như api.py.
    interviewAt: a.interviewAt ?? null, interviewPlace: a.interviewPlace ?? '',
  }
  if (!full) return out
  return {
    ...out, referrer: a.referrer, coverLetter: a.coverLetter, cv: a.cv, history: plainSteps(a.history),
    reviewers: out.canScreen && !reviewer ? reviewerOptions() : [], jobOpen: canSeeJobs() && jobsSync().some((j) => j.id === a.jobId),
    ...(hr ? { email: a.email, phone: a.phone } : {}),
  }
}
export async function listApplicants({ job } = {}) {
  await delay()
  return clone(visibleApplicants().filter((a) => !job || a.jobId === job).sort((x, y) => y.appliedAt.localeCompare(x.appliedAt)).map((a) => applicantOut(a)))
}
export async function getApplicant(id) {
  await delay()
  const a = visibleApplicants().find((x) => x.id === id)
  if (!a) throw new Error('Không tìm thấy hồ sơ, hoặc bạn không có quyền xem')
  return clone(applicantOut(a, true))
}
export async function createApplicant(fields) {
  requirePerm('applicants.manage', 'Bạn chưa được cấp quyền thêm hồ sơ ứng tuyển')
  await delay(400, 700)
  const name = fields.name?.trim()
  const email = fields.email?.trim().toLowerCase()
  // Vị trí: tin đang đăng (jobId) hoặc tên vị trí gõ tự do (position). Tên gõ trùng tên một tin thì gắn với tin đó.
  const jobs = await listJobsInternal()
  const norm = (t = '') => t.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi')
  const position = fields.position?.trim().replace(/\s+/g, ' ').slice(0, 140) ?? ''
  if ((!fields.jobId && !position) || !name || !email || !fields.cv?.url) throw new Error('Còn thiếu vị trí, họ tên, email hoặc CV')
  if (fields.source === 'referral' && !fields.referrer?.trim()) throw new Error('Nhập tên người giới thiệu')
  const job = fields.jobId ? jobs.find((j) => j.id === fields.jobId) : jobs.find((j) => norm(j.title) === norm(position))
  if (fields.jobId && !job) throw new Error('Tin tuyển dụng này không còn đăng')
  const title = job?.title ?? position
  if ((state.applicants ?? []).some((x) => (job ? x.jobId === job.id : !x.jobId && norm(x.jobTitle) === norm(title)) && x.email === email)) throw new Error('Ứng viên đã có hồ sơ cho vị trí này')
  const at = nowIso()
  const req = job ? state.requisitions.find((r) => r.jobId === job.id) : null
  const a = {
    id: `DEMO-APP-${Date.now().toString(36)}`, name, jobId: job?.id ?? null, jobTitle: title, requisitionId: req?.id ?? job?.requisitionId ?? null,
    stage: 'new', source: fields.source || 'other', referrer: fields.source === 'referral' ? fields.referrer.trim() : '',
    email, phone: fields.phone?.trim() ?? '', coverLetter: fields.note?.trim() ?? '', appliedAt: at, cv: fields.cv,
    history: [{ at, by: state.me.name, action: 'added' }],
  }
  state.applicants = [a, ...(state.applicants ?? [])]
  save()
  return clone(applicantOut(a, true))
}
// Email gửi ứng viên khi Phòng Nhân sự mời phỏng vấn hoặc loại. Lý do loại chỉ lưu nội bộ, không vào email.
function checkInterview(interview) {
  const at = interview?.at?.trim()
  const place = interview?.place?.trim()
  if (!at || !place) throw new Error('Nhập thời gian và địa điểm phỏng vấn')
  if (!isFutureLocal(at)) throw new Error('Thời gian phỏng vấn phải sau hiện tại')
  if (!isInterviewSlot(at.slice(11, 16))) throw new Error('Chọn giờ theo mốc 30 phút từ 08:00 đến 17:30, trừ giờ nghỉ trưa 12:00–13:30')
  return { at, place }
}
function applicantEmail(a, decision, interview) {
  const tpl = EMAIL_TEMPLATES[decision]
  if (!tpl) return null
  const ctx = {
    applicant_name: a.name, job_title: a.jobTitle, company: 'THG',
    interview_time: interview?.at ? fmtPlainDateTime(interview.at) : '', interview_place: interview?.place ?? '',
  }
  return { to: a.email, subject: renderTemplate(tpl.subject, ctx), body: renderTemplate(tpl.body, ctx) }
}
export async function previewApplicantEmail(id, decision, interview = null) {
  requirePerm('applicants.manage', 'Bạn chưa được cấp quyền xem email gửi ứng viên')
  await delay(120, 220)
  const a = (state.applicants ?? []).find((x) => x.id === id)
  if (!a) throw new Error('Không tìm thấy hồ sơ')
  const mail = applicantEmail(a, decision, interview)
  if (!mail) throw new Error('Bước này không gửi email cho ứng viên')
  return clone(mail)
}
// Báo người làm bước kế tiếp, và kết quả cho người đã tham gia (như APP_NOTIFY, _applicant_recipients ở api.py).
const NOTIFY_APPLICANT = {
  shortlisted: 'Hồ sơ ứng tuyển cần ý kiến của bạn',
  reviewed: 'Hồ sơ ứng tuyển chờ Ban Giám đốc duyệt',
  approved_director: 'Ban Giám đốc đã duyệt hồ sơ ứng tuyển',
  rejected_director: 'Ban Giám đốc từ chối hồ sơ ứng tuyển',
  interview: 'Phòng Nhân sự đã mời phỏng vấn',
}
function applicantRecipients(event, a) {
  const reviewer = reviewerOf(a)
  if (event === 'shortlisted') return [reviewer]
  if (event === 'reviewed') return permNames('applicants.decide')
  return [a.opinion ? reviewer : null, ...(event === 'interview' ? [] : permNames('applicants.manage'))]
}
export async function decideApplicant(id, decision, interview = null, reviewer = null) {
  await delay(400, 700)
  const a = (state.applicants ?? []).find((x) => x.id === id)
  if (!a) throw new Error('Không tìm thấy hồ sơ')
  const v = applicantOut(a)
  let ok = false
  if (v.canScreen) ok = ['shortlisted', 'rejected'].includes(decision) || (decision === 'hold' && a.stage === 'new')
  else if (v.canReview) ok = ['fit', 'unfit'].includes(decision)
  else if (v.canApprove) ok = ['approved', 'rejected'].includes(decision)
  else if (v.canInvite) ok = decision === 'interview'
  else if (v.canSendRejection) ok = decision === 'rejected'
  if (!ok) throw new Error('Hồ sơ này đã được xử lý, hoặc bạn không có quyền với bước này')
  const picked = decision === 'shortlisted' && !reviewerOf(a) ? checkReviewer(reviewer) : null
  const slot = decision === 'interview' ? checkInterview(interview) : null
  const sendsMail = ['interview', 'rejected'].includes(decision) && !v.canApprove // Ban Giám đốc từ chối chưa gửi thư
  if (sendsMail && !a.email) throw new Error('Hồ sơ chưa có email, không gửi được thư cho ứng viên')
  const at = nowIso()
  const opinion = decision === 'fit' || decision === 'unfit'
  if (opinion) a.opinion = decision
  if (picked) a.reviewerId = picked
  a.stage = opinion ? 'reviewed' : v.canApprove && decision === 'rejected' ? 'declined' : decision
  const action = v.canApprove ? `${decision}_director` : v.canSendRejection ? 'declined' : decision
  if (slot) { a.interviewAt = slot.at; a.interviewPlace = slot.place }
  a.history.push({ at, by: state.me.name, action })
  const mail = sendsMail ? applicantEmail(a, decision, slot) : null
  if (mail) a.history.push({ at, by: state.me.name, action: 'emailed' })
  // Hồ sơ bị loại hoặc tạm giữ ngay ở vòng sàng lọc chưa qua tay ai khác nên không báo.
  const event = a.stage === 'reviewed' ? 'reviewed' : action
  if (NOTIFY_APPLICANT[event]) {
    demoNotify(applicantRecipients(event, a).filter((n) => n !== state.me.name), 'applicant', NOTIFY_APPLICANT[event], `${a.name} · ${a.jobTitle}`,
      { name: 'applicant', params: { id: a.id } }, `applicant:${a.id}:${event}:${at}`)
  }
  save()
  return clone(applicantOut(a, true))
}

// ---------- Quản lý nhân viên (Ban Giám đốc, 14/12/2026) ----------
// Đổi người quản lý trực tiếp, đổi bộ phận, bật/tắt riêng từng quyền; vai trò chỉ đọc. Giống api.py (update_employee_admin).
const ROLE_KEYS = APP_ROLES.map((r) => r.key)
const byName = (a, b) => a.name.localeCompare(b.name, 'vi')
function effectiveRoles(e) {
  const roles = new Set(['employee', ...e.roles])
  // Bản minh họa: Ban Giám đốc có người báo cáo vẫn không thành trưởng bộ phận, vì dữ liệu Bộ phận, Đánh giá mẫu là của
  // một trưởng bộ phận cụ thể. Mục Duyệt đơn đi theo vai trò Ban Giám đốc.
  if (hasReportsOf(e.id) && !roles.has('director')) roles.add('manager')
  return ['employee', ...ROLE_KEYS.filter((k) => roles.has(k))]
}
const empRow = (e) => ({ id: e.id, name: e.name, designation: e.designation, department: e.department, roles: e.roles, hasReports: hasReportsOf(e.id), hasUser: e.hasUser })
function adminOut(e) {
  const byRole = permsFor(effectiveRoles(e), {})
  const persona = Object.values(state.personas).find((p) => p.id === e.id)
  return {
    ...empRow(e),
    email: persona?.email ?? (e.hasUser ? `${e.id.toLowerCase()}@example.com` : ''),
    departmentLabel: e.department, reportsTo: e.reportsTo, reportsToName: dirOf(e.reportsTo)?.name ?? '',
    self: e.id === state.me.id, tracked: tracked(e.roles),
    perms: PERMS.map((p) => {
      const override = e.overrides[p.key] ?? null
      return { key: p.key, label: p.label, byRole: byRole.includes(p.key), override, effective: override ?? byRole.includes(p.key) }
    }),
    options: {
      departments: [...new Set([...state.departments, ...state.directory.map((d) => d.department)])].sort((a, b) => a.localeCompare(b, 'vi')).map((d) => ({ value: d, label: d })),
      managers: state.directory.filter((d) => d.id !== e.id).sort(byName).map((d) => ({ id: d.id, name: d.name })),
    },
  }
}
export async function listEmployees() {
  requirePerm('employees.manage', 'Bạn chưa được cấp quyền quản lý nhân viên')
  await delay()
  return clone([...state.directory].sort(byName).map(empRow))
}
export async function getEmployeeAdmin(id) {
  requirePerm('employees.manage', 'Bạn chưa được cấp quyền quản lý nhân viên')
  await delay()
  const e = dirOf(id)
  if (!e) throw new Error('Không tìm thấy nhân viên này')
  return clone(adminOut(e))
}
export async function updateEmployeeAdmin(id, changes = {}) {
  requirePerm('employees.manage', 'Bạn chưa được cấp quyền quản lý nhân viên')
  await delay(400, 700)
  const e = dirOf(id)
  if (!e) throw new Error('Không tìm thấy nhân viên này')
  const self = e.id === state.me.id
  const next = structuredClone(e)
  if ('roles' in changes) throw new Error('Vai trò chỉ đổi được trong Frappe Desk. Nhờ quản trị Frappe.')
  if ('reportsTo' in changes) {
    let m = changes.reportsTo || ''
    const seen = new Set()
    while (m && !seen.has(m)) {
      if (m === e.id) throw new Error('Trưởng bộ phận được chọn đang báo cáo (trực tiếp hoặc gián tiếp) cho nhân viên này. Chọn người khác.')
      seen.add(m)
      m = dirOf(m)?.reportsTo
    }
    next.reportsTo = changes.reportsTo || ''
  }
  if ('department' in changes && changes.department) next.department = changes.department
  for (const [k, v] of Object.entries(changes.overrides ?? {})) {
    if (!PERMS.some((p) => p.key === k)) continue
    if (v == null) delete next.overrides[k]
    else next.overrides[k] = !!v
  }
  if (self && next.overrides['employees.manage'] === false) throw new Error('Bạn không tự tắt quyền quản lý nhân viên của mình được')
  Object.assign(e, next)
  // Đồng bộ tài khoản minh họa: vai trò, bộ phận và người quản lý của người đó (và của phiên đang mở).
  const sync = (p) => {
    if (p?.id !== e.id) return
    p.roles = effectiveRoles(e)
    p.department = e.department
    p.reportsTo = dirOf(e.reportsTo)?.name ?? ''
  }
  Object.values(state.personas).forEach(sync)
  sync(state.me)
  // Người quản lý cũ hoặc mới cũng có thể đổi vai trò trưởng bộ phận (tự có khi có người báo cáo).
  for (const p of [...Object.values(state.personas), state.me]) {
    const d = dirOf(p.id)
    if (d && d.id !== e.id) p.roles = effectiveRoles(d)
  }
  save()
  return clone(adminOut(e))
}

// ---------- Thông báo ----------
export async function listNotifications(start = 0) {
  await delay()
  return clone([...myNotifications()].sort((a, b) => b.at.localeCompare(a.at)).slice(start, start + 50))
}
export async function markNotificationRead(id) {
  const n = state.notifications.find((x) => x.id === id)
  if (n) { n.read = true; save() }
}
export async function markAllRead() {
  await delay(150, 250)
  myNotifications().forEach((n) => (n.read = true))
  save()
}

export const isDemo = true
