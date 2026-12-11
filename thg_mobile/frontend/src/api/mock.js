// Adapter dữ liệu minh họa. Cùng giao diện hàm với frappe.js.
// Trạng thái lưu trong localStorage để thao tác (gửi đơn, duyệt, nhận xét) còn sau khi tải lại trang.
import { buildDemo } from '@/data/demo.js'
import w49 from '@/data/newsletter-w49.js'
import { jobs as seedJobs } from '@/data/jobs.js'
import { weightedScore } from '@/data/appraisal.js'
import { todayStr, nowIso, addDays } from '@/lib/dates.js'
import { REQUEST_KINDS } from '@/lib/requests.js'
import { advanceBlockers } from '@/lib/leavePolicy.js'

const KEY = 'thg-demo-v6' // v5: nghỉ có giấy chứng nhận bệnh viện, nghỉ thai sản, phiếu lương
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
  constructor() { super('Không có kết nối mạng.'); this.name = 'NetworkError' }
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
  return { ...state.annualInfo, accrued: t.allocated, used: t.used, pending: t.pending, debt }
}
const leaveDays = (f) => f.deductDays ?? f.totalDays
const allRequests = () => [...state.myRequests, ...state.approvals]

// ---------- Phiên đăng nhập ----------
export async function getSession() {
  await delay(120, 200)
  if (localStorage.getItem(SESSION_KEY) === 'out') return null
  return clone(state.me)
}
// Tài khoản minh họa hiện trên màn đăng nhập.
export const demoAccounts = () =>
  ['staff', 'manager', 'hr'].map((key) => ({ key, email: state.personas[key].email, name: state.personas[key].name }))
export async function login(usr, pwd) {
  await delay(400, 700)
  if (!usr || !pwd) throw new Error('Nhập email và mật khẩu.')
  const key = Object.keys(state.personas).find((k) => state.personas[k].email === usr.toLowerCase()) ?? 'manager'
  state.me = state.personas[key]
  save()
  localStorage.removeItem(SESSION_KEY)
  return clone(state.me)
}
const can = (role) => state.me.roles.includes(role)
// Dữ liệu demo: mọi phiếu nhận xét đều giao cho trưởng bộ phận, nên tài khoản khác không thấy.
const myTasks = () => (can('manager') ? state.appraisal.tasks : [])
const myDone = () => (can('manager') ? state.appraisal.done : [])
// Thông báo duyệt đơn và giao nhận xét chỉ gửi cho trưởng bộ phận.
const MANAGER_KINDS = new Set(['approval', 'appraisal'])
const myNotifications = () => state.notifications.filter((n) => can('manager') || !MANAGER_KINDS.has(n.kind))
function requireRole(role, message = 'Bạn không có quyền thực hiện thao tác này.') {
  if (!can(role)) throw new Error(message)
}
export async function logout() {
  await delay(100, 200)
  localStorage.setItem(SESSION_KEY, 'out')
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
    .filter((r) => r.kind === 'leave' && r.status !== 'rejected' && r.status !== 'cancelled' && (r.fields.from ?? r.fields.date) >= todayStr())
    .sort((a, b) => (a.fields.from ?? a.fields.date).localeCompare(b.fields.from ?? b.fields.date))[0]
  const today = state.attendance.find((a) => a.date === todayStr()) ?? null
  return clone({
    annual: { name: annual.name, remaining: Math.max(0, balanceOf(annual)), allocated: annual.allocated, used: annual.used, pending: annual.pending, quota: state.annualInfo.quota },
    compOff: { name: state.leaveTypes[1].name, remaining: balanceOf(state.leaveTypes[1]) },
    today,
    myOpen: state.myRequests.filter((r) => r.status === 'open'),
    upcomingLeave: upcoming ?? null,
    approvalsPending: can('manager') ? state.approvals.filter((r) => r.status === 'open').length : 0,
    requisitionsPending: can('hr') ? state.requisitions.filter((r) => r.status === 'open').length : 0, // Tạm hoãn không tính là việc cần làm
    feedbackPending: myTasks().filter((t) => t.status === 'pending').length,
    latestIssue: issueSummary(allIssues()[0]),
    latestJobs: (await listJobsInternal()).slice(0, 2),
    unread: myNotifications().filter((n) => !n.read).length,
  })
}

// ---------- Nghỉ phép & đơn từ ----------
export async function getLeaveBalances() {
  await delay()
  const a = annualSummary()
  return clone(state.leaveTypes.map((t) => (t.role === 'annual' ? { ...t, remaining: Math.max(0, balanceOf(t)), quota: a.quota, debt: a.debt } : { ...t, remaining: balanceOf(t) })))
}
export async function getFormOptions() {
  await delay(120, 220)
  return clone({
    leaveTypes: state.leaveTypes.map((t) => ({ name: t.name, role: t.role, remaining: t.allocated == null ? null : Math.max(0, balanceOf(t)) })),
    annual: annualSummary(),
    shiftTypes: state.shiftTypes,
    approver: state.me.reportsTo,
  })
}
export async function listMyRequests() {
  await delay()
  return clone([...state.myRequests].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
}
export async function getRequest(id) {
  await delay()
  const r = allRequests().find((x) => x.id === id)
  if (!r) throw new Error('Không tìm thấy đơn này. Có thể đơn đã bị xóa.')
  // Bản minh họa dùng chung một bộ "đơn của tôi" cho mọi tài khoản thử, nên xét theo danh sách chứ không theo mã nhân viên.
  const mine = state.myRequests.includes(r)
  return clone({ ...r, mine, canDecide: !mine && can('manager') && r.status === 'open' })
}
export async function createRequest(kind, fields) {
  await delay(500, 800)
  if (!REQUEST_KINDS[kind]) throw new Error('Loại đơn không hợp lệ.')
  if (kind === 'leave') {
    const t = state.leaveTypes.find((x) => x.name === fields.leaveType)
    const days = leaveDays(fields)
    const advance = fields.advanceDays ?? 0
    if (t?.role === 'sick' && !fields.certificate?.url) throw new Error('Thiếu giấy chứng nhận của bệnh viện.')
    if (advance > 0) {
      // Kiểm tra lại điều kiện tạm ứng phép như server.
      const blockers = t?.role === 'annual' ? advanceBlockers(annualSummary(fields.batch), days, advance) : ['chỉ phép năm mới được tạm ứng']
      if (blockers.length) throw new Error(`Không tạm ứng được phép: ${blockers[0]}.`)
    } else if (t?.allocated != null && days > balanceOf(t) + 1e-9) {
      throw new Error(`Số ngày xin nghỉ (${days}) vượt số ngày ${t.name} còn lại (${Math.max(0, balanceOf(t))}). Chọn tạm ứng phép hoặc nghỉ không lương.`)
    }
    if (t?.allocated != null) t.pending += days
  }
  const r = {
    id: `DEMO-${kind.toUpperCase()}-${Date.now().toString(36)}`,
    kind,
    employeeId: state.me.id,
    employeeName: state.me.name,
    designation: state.me.designation,
    status: 'open',
    createdAt: nowIso(),
    approver: state.me.reportsTo,
    fields,
    history: [{ at: nowIso(), by: state.me.name, action: 'submitted' }],
  }
  state.myRequests.unshift(r)
  save()
  return clone(r)
}
// Bản minh họa: file chỉ giữ trong bộ nhớ của tab, tải lại trang thì mất bản xem.
export async function uploadAttachment(file) {
  await delay(300, 600)
  const url = URL.createObjectURL(file)
  memory.attachments ??= new Set()
  memory.attachments.add(url)
  return { name: file.name, url }
}
export async function cancelRequest(id) {
  await delay()
  const r = state.myRequests.find((x) => x.id === id)
  if (!r || r.status !== 'open') throw new Error('Chỉ hủy được đơn đang chờ duyệt.')
  r.status = 'cancelled'
  r.history.push({ at: nowIso(), by: state.me.name, action: 'cancelled' })
  if (r.kind === 'leave') {
    const t = state.leaveTypes.find((x) => x.name === r.fields.leaveType)
    if (t?.allocated != null) t.pending = Math.max(0, t.pending - leaveDays(r.fields))
  }
  save()
  return clone(r)
}

// ---------- Quản lý ----------
export async function listApprovals() {
  await delay()
  if (!can('manager')) return { pending: [], processed: [] }
  const sorted = [...state.approvals].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return clone({ pending: sorted.filter((r) => r.status === 'open'), processed: sorted.filter((r) => r.status !== 'open') })
}
export async function decideRequest(id, decision, note = '') {
  requireRole('manager')
  await delay(400, 700)
  const r = state.approvals.find((x) => x.id === id)
  if (!r) throw new Error('Không tìm thấy đơn.')
  if (r.status !== 'open') throw new Error('Đơn này đã được xử lý trước đó.')
  if (decision === 'rejected' && !note.trim()) throw new Error('Nhập lý do từ chối để người gửi biết cần sửa gì.')
  r.status = decision
  r.history.push({ at: nowIso(), by: state.me.name, action: decision, note: note.trim() || undefined })
  state.notifications = state.notifications.filter((n) => !(n.to?.params?.id === id && n.kind === 'approval'))
  save()
  return clone(r)
}
export async function getTeam() {
  await delay()
  // Người chưa ký hợp đồng chính thức không có phép năm (remaining = null).
  return clone({ today: state.teamToday, leave: state.teamLeave.map((m) => ({ ...m, remaining: m.official === false ? null : m.allocated - m.used - m.pending })) })
}

// ---------- Cá nhân ----------
export async function getEmployee() {
  await delay()
  return clone(state.me)
}
// Phiếu lương: chỉ các phiếu đã gửi email (bản minh họa: mọi phiếu đều đã gửi).
export async function listPayslips() {
  await delay()
  return clone((state.payslips ?? []).map(({ id, from, to, emailedAt }) => ({ id, from, to, emailedAt })))
}
export async function getPayslip(id) {
  await delay()
  const p = (state.payslips ?? []).find((x) => x.id === id)
  if (!p) throw new Error('Không tìm thấy phiếu lương này.')
  return clone(p)
}
export async function getAttendance() {
  await delay()
  return clone(state.attendance)
}

// ---------- Đánh giá ----------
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
      feedbackAvg,
      goalScore: mine.goals.length ? (mine.goals.reduce((n, g) => n + g.progress, 0) / mine.goals.length / 100) * 5 : null,
    },
    tasks: myTasks(),
    done: myDone(),
  })
}
// Trưởng bộ phận xem cả nhóm trong kỳ đánh giá: mẫu theo cấp bậc, tự đánh giá, nhận xét của mình.
export async function getTeamAppraisals() {
  requireRole('manager', 'Chỉ trưởng bộ phận xem được đánh giá của nhóm.')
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
      feedback: t ? { taskId: t.id, status: t.status, score: t.score ?? null, submittedAt: t.submittedAt ?? null } : null,
    }
  })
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
  if (!t) throw new Error('Không tìm thấy phiếu nhận xét.')
  return clone(t)
}
export async function submitFeedback(id, ratings, comment) {
  await delay(500, 800)
  const i = can('manager') ? state.appraisal.tasks.findIndex((x) => x.id === id) : -1
  if (i < 0) throw new Error('Phiếu này đã được gửi hoặc kỳ đánh giá đã khóa.')
  if (!comment.trim()) throw new Error('Nhận xét bằng chữ là bắt buộc.')
  const [t] = state.appraisal.tasks.splice(i, 1)
  state.appraisal.done.unshift({ ...t, status: 'submitted', ratings, comment, submittedAt: nowIso(), score: weightedScore(t.template.criteria, ratings) })
  state.notifications = state.notifications.filter((n) => n.to?.params?.id !== id)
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
  if (!issue) throw new Error('Không tìm thấy số bản tin này.')
  return clone({ ...issue, pages: memory.pageImages.get(id) ?? issue.pages ?? null })
}
// Bước 1: tải PDF lên và tách bài. Kết quả là bản nháp chưa đăng, để Phòng Nhân sự xem trước.
export async function uploadIssuePdf(file, { title, onStage } = {}) {
  requireRole('hr', 'Chỉ Phòng Nhân sự được đăng bản tin.')
  if (file.type && file.type !== 'application/pdf') throw new Error('Chỉ nhận file PDF.')
  if (file.size > 20 * 1024 * 1024) throw new Error('File lớn hơn 20 MB. Hãy nén PDF hoặc tách bớt trang.')
  onStage?.('uploading')
  await delay(500, 900)
  const { parsePdf } = await import('@/lib/pdfParse.js')
  let parsed
  try {
    parsed = await parsePdf(file, { onStage })
  } catch {
    throw new Error('Không mở được file PDF. File có thể bị hỏng hoặc có mật khẩu.')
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
  requireRole('hr', 'Chỉ Phòng Nhân sự được đăng bản tin.')
  await delay(300, 600)
  const draft = memory.drafts.get(id)
  if (!draft) throw new Error('Bản nháp không còn. Tải file PDF lên lại.')
  const articles = draft.articles.filter((a) => !exclude.includes(a.id))
  if (draft.parse === 'text' && !articles.length) throw new Error('Chọn ít nhất một bài để đăng.')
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
  state.notifications.unshift({ id: `n-${id}`, kind: 'newsletter', title: 'Bản tin mới', body: issue.title, at: nowIso(), read: true, to: { name: 'issue', params: { id } } })
  save()
  return clone(issueSummary(issue))
}
export async function discardIssue(id) {
  requireRole('hr', 'Chỉ Phòng Nhân sự được đăng bản tin.')
  await delay(100, 200)
  memory.drafts.delete(id)
}

// ---------- Tin tuyển dụng ----------
// Phòng Nhân sự tạo và sửa tin ngay trong app bằng form. Không đăng tin tuyển dụng từ PDF.
async function listJobsInternal() {
  const seeded = seedJobs.map((j) => ({ ...j, postedOn: addDays(todayStr(), -j.postedDaysAgo), status: 'published', uploadedBy: 'Phòng Nhân sự' }))
  const removed = new Set(state.removedJobs ?? [])
  const edits = state.jobEdits ?? {}
  return [...state.uploads, ...seeded]
    .filter((j) => !removed.has(j.id))
    .map((j) => ({ ...j, ...(edits[j.id] ?? {}) }))
}
export async function listJobs() {
  await delay()
  return clone(await listJobsInternal())
}
export async function getJob(id) {
  await delay()
  const j = (await listJobsInternal()).find((x) => x.id === id)
  if (!j) throw new Error('Tin tuyển dụng này đã được gỡ.')
  const requisition = state.requisitions.find((r) => r.jobId === id)
  return clone({ ...j, requisitionId: requisition?.id ?? j.requisitionId ?? null })
}
export async function getJobFormOptions() {
  await delay(120, 220)
  return clone({ departments: state.departments, designations: state.designations, locations: state.locations })
}
function cleanJob(data) {
  const title = data.title?.trim()
  if (!title) throw new Error('Nhập tên vị trí.')
  return {
    title,
    department: data.department?.trim() ?? '',
    location: data.location?.trim() ?? '',
    positions: data.positions ? Number(data.positions) : null,
    deadline: data.deadline || '',
    summary: data.summary?.trim() ?? '',
    sections: (data.sections ?? []).filter((s) => s.heading?.trim() && (s.items?.length || s.text?.trim())),
    parse: 'text',
  }
}
export async function createJob(data) {
  requireRole('hr', 'Chỉ Phòng Nhân sự được đăng tin tuyển dụng.')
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
  state.notifications.unshift({ id: `n-${id}`, kind: 'job', title: 'Tin tuyển dụng mới', body: job.title, at: nowIso(), read: true, to: { name: 'job', params: { id } } })
  save()
  return clone(job)
}
export async function updateJob(id, data) {
  requireRole('hr', 'Chỉ Phòng Nhân sự được sửa tin tuyển dụng.')
  await delay()
  const patch = cleanJob(data)
  const own = state.uploads.find((j) => j.id === id)
  if (own) Object.assign(own, patch, { updatedAt: nowIso() })
  else state.jobEdits = { ...(state.jobEdits ?? {}), [id]: { ...patch, updatedAt: nowIso() } }
  save()
}
export async function unpublishJob(id) {
  requireRole('hr', 'Chỉ Phòng Nhân sự được gỡ tin tuyển dụng.')
  await delay()
  state.removedJobs = [...(state.removedJobs ?? []), id]
  state.uploads = state.uploads.filter((j) => j.id !== id)
  // Đề nghị quay về "Đã duyệt, chưa đăng tin" để Phòng Nhân sự đăng lại nếu cần.
  for (const r of state.requisitions) if (r.jobId === id) r.jobId = null
  save()
}

// ---------- Đề nghị tuyển dụng ----------
// Trưởng bộ phận gửi, Phòng Nhân sự duyệt hoặc từ chối, rồi tạo tin tuyển dụng từ đề nghị đã duyệt.
function visibleRequisitions() {
  if (can('hr')) return state.requisitions
  if (can('manager')) return state.requisitions.filter((r) => r.requestedBy === state.me.name || r.department === state.me.department)
  return []
}
export async function listRequisitions() {
  await delay()
  const list = [...visibleRequisitions()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  // Tạm hoãn vẫn là việc chưa xong nên nằm cùng nhóm chờ duyệt.
  const unresolved = (r) => r.status === 'open' || r.status === 'on_hold'
  return clone({ open: list.filter(unresolved), processed: list.filter((r) => !unresolved(r)) })
}
export async function getRequisition(id) {
  await delay()
  const r = visibleRequisitions().find((x) => x.id === id)
  if (!r) throw new Error('Không tìm thấy đề nghị này, hoặc bạn không có quyền xem.')
  return clone(r)
}
export async function createRequisition(fields) {
  requireRole('manager', 'Chỉ trưởng bộ phận được gửi đề nghị tuyển dụng.')
  await delay(400, 700)
  if (!fields.designation || !fields.positions || !fields.reason?.trim()) throw new Error('Còn thiếu vị trí, số lượng hoặc lý do.')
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
  save()
  return clone(r)
}
export async function decideRequisition(id, decision, note = '') {
  requireRole('hr', 'Chỉ Phòng Nhân sự được duyệt đề nghị tuyển dụng.')
  await delay(400, 700)
  const r = state.requisitions.find((x) => x.id === id)
  if (!r) throw new Error('Không tìm thấy đề nghị.')
  if (!['approved', 'rejected', 'on_hold'].includes(decision)) throw new Error('Quyết định không hợp lệ.')
  const allowed = decision === 'on_hold' ? r.status === 'open' : ['open', 'on_hold'].includes(r.status)
  if (!allowed) throw new Error('Đề nghị này đã được xử lý trước đó.')
  if (decision === 'rejected' && !note.trim()) throw new Error('Nhập lý do từ chối để trưởng bộ phận biết cần bổ sung gì.')
  r.status = decision
  r.history.push({ at: nowIso(), by: state.me.name, action: decision, note: note.trim() || undefined })
  save()
  return clone(r)
}
export async function cancelRequisition(id) {
  await delay()
  const r = state.requisitions.find((x) => x.id === id)
  if (!r || r.requestedBy !== state.me.name) throw new Error('Chỉ người gửi được hủy đề nghị.')
  if (!['open', 'on_hold'].includes(r.status)) throw new Error('Chỉ hủy được đề nghị đang chờ duyệt hoặc tạm hoãn.')
  r.status = 'cancelled'
  r.history.push({ at: nowIso(), by: state.me.name, action: 'cancelled' })
  save()
}
// Đã tuyển đủ người (Filled trong Frappe HR). Mặc định gỡ luôn tin tuyển dụng đang đăng.
export async function markRequisitionFilled(id, { unpublish = true } = {}) {
  requireRole('hr', 'Chỉ Phòng Nhân sự được cập nhật đề nghị tuyển dụng.')
  await delay(300, 600)
  const r = state.requisitions.find((x) => x.id === id)
  if (!r || r.status !== 'approved') throw new Error('Chỉ đề nghị đã duyệt mới đánh dấu đã tuyển đủ được.')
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

// ---------- Thông báo ----------
export async function listNotifications() {
  await delay()
  return clone([...myNotifications()].sort((a, b) => b.at.localeCompare(a.at)))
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
