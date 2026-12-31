import { createRouter, createWebHistory } from 'vue-router'
import { FEATURES } from '@/lib/features.js'
import { networkError } from '@/lib/boot.js'
import { cancelRestore, whenScrollable } from '@/lib/restoreScroll.js'
import { session, toast, allowed, attendanceTracked, canRequestHiring, filesRequests } from '@/stores/session.js'
import { MANAGE_ACCESS } from '@/lib/permissions.js'
// Mục Tuyển dụng: trưởng bộ phận, Ban Giám đốc (duyệt cuối đề nghị) và người có quyền tuyển dụng.
import { HIRING_ACCESS } from '@/lib/manageTodo.js'

/* global __ROUTER_BASE__ */
const tab = (name) => ({ tab: name })
const section = () => import('@/views/ManageSectionView.vue')

const OLD_TABS = { approvals: 'manage-approvals', team: 'manage-team', appraisal: 'manage-appraisal', attendance: 'manage-attendance', hiring: 'manage-hiring' }
function fromOldTab(to) {
  const { tab: old, ...query } = to.query
  return OLD_TABS[old] ? { name: OLD_TABS[old], query, replace: true } : true
}
// Tin tuyển dụng chuyển từ Tin tức sang Quản lý → Tuyển dụng → Tin đăng (16/12/2026). Link cũ /tin-tuc?tab=jobs
// mở phần Tin đăng; người không có mục Tuyển dụng thì ở lại Tin tức (chỉ còn bản tin).
function fromJobsTab(to) {
  const { tab: old, ...query } = to.query
  if (old !== 'jobs') return true
  return allowed(HIRING_ACCESS) ? { name: 'manage-hiring', query: { xem: 'tin-dang' }, replace: true } : { name: 'news', query, replace: true }
}

const routes = [
  { path: '/dang-nhap', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { public: true } },

  { path: '/', name: 'home', component: () => import('@/views/HomeView.vue'), meta: tab('home') },
  { path: '/thong-bao', name: 'notifications', component: () => import('@/views/NotificationsView.vue') },

  { path: '/don-tu', name: 'requests', component: () => import('@/views/RequestsView.vue'), meta: tab('requests') },
  { path: '/don-tu/tao-moi', name: 'request-pick', component: () => import('@/views/RequestPickView.vue') },
  { path: '/don-tu/nghi-phep/moi', name: 'leave-new', component: () => import('@/views/LeaveFormView.vue') },
  { path: '/don-tu/:kind/moi', name: 'request-new', component: () => import('@/views/RequestFormView.vue') },
  { path: '/don-tu/so-du-phep', name: 'balances', component: () => import('@/views/BalancesView.vue') },
  { path: '/don-tu/:id', name: 'request', component: () => import('@/views/RequestDetailView.vue') },

  // Quản lý là menu; mỗi mục một màn (14/12/2026). Link cũ dạng /quan-ly?tab=… chuyển sang màn của mục đó.
  { path: '/quan-ly', name: 'manage', component: () => import('@/views/ManageView.vue'), meta: { ...tab('manage'), role: MANAGE_ACCESS }, beforeEnter: fromOldTab },
  { path: '/quan-ly/duyet-don', name: 'manage-approvals', component: section, meta: { section: 'approvals', role: ['manager', 'director', 'attendance.company'] } },
  { path: '/quan-ly/bo-phan', name: 'manage-team', component: section, meta: { section: 'team', role: 'manager' } },
  { path: '/quan-ly/danh-gia', name: 'manage-appraisal', component: section, meta: { section: 'appraisal', role: 'manager' } },
  // Một người trong nhóm: mục tiêu (Goal) và nhận xét (15/12/2026).
  { path: '/quan-ly/danh-gia/:id', name: 'member-appraisal', component: () => import('@/views/MemberAppraisalView.vue'), meta: { role: ['manager', 'hr'] } },
  { path: '/quan-ly/cham-cong', name: 'manage-attendance', component: section, meta: { section: 'attendance', role: 'attendance.company' } },
  { path: '/quan-ly/tuyen-dung', name: 'manage-hiring', component: section, meta: { section: 'hiring', role: HIRING_ACCESS } },
  // Đơn xin nghỉ việc (14/12/2026): danh sách cho người duyệt và Kế toán; chi tiết mở được cho cả người gửi.
  { path: '/quan-ly/nghi-viec', name: 'manage-resignations', component: () => import('@/views/ResignationListView.vue'), meta: { role: ['manager', 'hr', 'director', 'accounts'], feature: 'resignation' } },
  { path: '/nghi-viec/:id', name: 'resignation', component: () => import('@/views/ResignationDetailView.vue'), meta: { feature: 'resignation' } },
  { path: '/don-tu/nghi-viec/moi', name: 'resignation-new', component: () => import('@/views/ResignationFormView.vue'), meta: { feature: 'resignation' } },
  { path: '/quan-ly/de-nghi-tuyen-dung/moi', name: 'requisition-new', component: () => import('@/views/RequisitionFormView.vue'), meta: { role: 'manager' } },
  // Phòng Nhân sự (jobs.manage) mở đề nghị để đăng tin sau khi Ban Giám đốc duyệt (24/12/2026).
  { path: '/quan-ly/de-nghi-tuyen-dung/:id', name: 'requisition', component: () => import('@/views/RequisitionDetailView.vue'), meta: { role: ['manager', 'director', 'requisitions.decide', 'jobs.manage'] } },
  // Danh sách hồ sơ nằm ở Quản lý → Tuyển dụng → Hồ sơ ứng tuyển; đường dẫn này giữ lại cho link cũ và lối tắt.
  { path: '/quan-ly/ung-vien', name: 'applicants', redirect: (to) => ({ name: 'manage-hiring', query: { ...to.query, xem: 'ho-so' } }) },
  { path: '/quan-ly/ung-vien/moi', name: 'applicant-new', component: () => import('@/views/ApplicantFormView.vue'), meta: { role: 'applicants.manage' } },
  { path: '/quan-ly/ung-vien/:id', name: 'applicant', component: () => import('@/views/ApplicantDetailView.vue'), meta: { role: ['manager', 'applicants.manage', 'applicants.decide'] } },
  // Ban Giám đốc quản lý nhân viên: vai trò, người quản lý, bộ phận, quyền theo tính năng (14/12/2026).
  { path: '/quan-ly/nhan-vien', name: 'manage-employees', component: () => import('@/views/EmployeeAdminListView.vue'), meta: { role: 'employees.manage' } },
  { path: '/quan-ly/nhan-vien/:id', name: 'employee-admin', component: () => import('@/views/EmployeeAdminView.vue'), meta: { role: 'employees.manage' } },
  // Tài sản (29/12/2026): Phòng Nhân sự tìm theo mã, thêm, cấp, thu hồi. Dùng chung dữ liệu với THG Asset trong Desk.
  { path: '/quan-ly/tai-san', name: 'manage-assets', component: () => import('@/views/AssetAdminListView.vue'), meta: { role: 'assets.manage' } },
  { path: '/quan-ly/tai-san/moi', name: 'asset-new', component: () => import('@/views/AssetFormView.vue'), meta: { role: 'assets.manage' } },
  { path: '/quan-ly/tai-san/:id', name: 'asset', component: () => import('@/views/AssetAdminView.vue'), meta: { role: 'assets.manage' } },
  { path: '/quan-ly/tai-san/:id/sua', name: 'asset-edit', component: () => import('@/views/AssetFormView.vue'), meta: { role: 'assets.manage' } },
  { path: '/quan-ly/don/:id', name: 'approval-detail', component: () => import('@/views/RequestDetailView.vue'), meta: { role: ['manager', 'director', 'attendance.company'] } },

  { path: '/danh-gia', name: 'appraisal', component: () => import('@/views/AppraisalView.vue') },
  { path: '/danh-gia/tu-danh-gia', name: 'self-appraisal', component: () => import('@/views/SelfAppraisalView.vue') },
  { path: '/danh-gia/nhan-xet/:id', name: 'feedback', component: () => import('@/views/FeedbackView.vue') },

  { path: '/tin-tuc', name: 'news', component: () => import('@/views/NewsView.vue'), meta: tab('news'), beforeEnter: fromJobsTab },
  { path: '/tin-tuc/ban-tin/:id', name: 'issue', component: () => import('@/views/IssueView.vue') },
  { path: '/tin-tuc/ban-tin/:id/:article', name: 'article', component: () => import('@/views/ArticleView.vue') },
  { path: '/tin-tuc/ban-tin/dang', name: 'issue-upload', component: () => import('@/views/IssueUploadView.vue'), meta: { role: 'news.publish' } },
  // Tin tuyển dụng: danh sách ở Quản lý → Tuyển dụng → Tin đăng (?xem=tin-dang); đường dẫn chi tiết giữ nguyên cho link cũ, thông báo.
  { path: '/tin-tuc/tuyen-dung/moi', name: 'job-new', component: () => import('@/views/JobEditView.vue'), meta: { role: 'jobs.manage' } },
  { path: '/tin-tuc/tuyen-dung/:id/sua', name: 'job-edit', component: () => import('@/views/JobEditView.vue'), meta: { role: 'jobs.manage' } },
  { path: '/tin-tuc/tuyen-dung/:id', name: 'job', component: () => import('@/views/JobView.vue'), meta: { role: ['manager', 'hr', 'director', 'jobs.manage'] } },

  { path: '/ca-nhan', name: 'profile', component: () => import('@/views/ProfileView.vue'), meta: tab('profile') },
  { path: '/ca-nhan/ho-so', name: 'employee', component: () => import('@/views/EmployeeView.vue') },
  { path: '/ca-nhan/cham-cong', name: 'attendance', component: () => import('@/views/AttendanceView.vue'), meta: { tracked: true } },
  { path: '/ca-nhan/nghi-le', name: 'holidays', component: () => import('@/views/HolidaysView.vue') },
  { path: '/ca-nhan/tai-san', name: 'assets', component: () => import('@/views/AssetsView.vue') },
  { path: '/ca-nhan/luong', name: 'pay', component: () => import('@/views/PayView.vue') },
  { path: '/ca-nhan/luong/:id', name: 'payslip', component: () => import('@/views/PayslipView.vue') },
  // Cơm trưa (15/12/2026): mọi tài khoản đăng ký; Phòng Nhân sự, Kế toán xem số suất.
  { path: '/com-trua', name: 'lunch', component: () => import('@/views/LunchView.vue') },
  { path: '/quan-ly/com-trua', name: 'manage-lunch', component: () => import('@/views/LunchAdminView.vue'), meta: { role: ['hr', 'accounts'] } },
  // Phiếu xác nhận ngày công (15/12/2026): người có phiếu, và Kế toán (server kiểm quyền).
  { path: '/ngay-cong/:id', name: 'workday', component: () => import('@/views/WorkdayView.vue') },
  { path: '/quan-ly/ngay-cong', name: 'manage-workdays', component: () => import('@/views/WorkdayAdminView.vue'), meta: { role: ['attendance.company', 'accounts'] } },

  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('@/views/NotFoundView.vue') },
]

const FILING_ROUTES = new Set(['requests', 'request-pick', 'leave-new', 'request-new', 'balances', 'resignation-new'])
export const router = createRouter({
  history: createWebHistory(__ROUTER_BASE__),
  routes,
  scrollBehavior(to, from, saved) {
    if (saved) return whenScrollable(saved)
    cancelRestore()
    if (to.hash) return { el: to.hash }
    return { top: 0 }
  },
})

router.beforeEach((to) => {
  if (!session.ready) return true
  if (session.expired && !to.meta.public) return { name: 'login', query: { next: to.fullPath } }
  if (!to.meta.public && !session.me) return { name: 'login', query: { next: to.fullPath } }
  if (to.name === 'login' && session.me && !session.expired) return { name: 'home' }
  if (to.meta.role && !allowed(to.meta.role)) return { name: 'home' }
  if (to.name === 'requisition-new' && !canRequestHiring()) return { name: 'home' }
  // Chức năng đang tắt (lib/features.js): mở link trực tiếp hoặc từ thông báo cũ thì về Trang chủ.
  if (to.meta.feature && !FEATURES[to.meta.feature]) return { name: 'home' }
  // Ban Giám đốc không bị chấm công: không có bảng công cá nhân.
  if (to.meta.tracked && session.me && !attendanceTracked()) return { name: 'home' }
  // Người không chấm công chỉ gửi đơn nghỉ phép và đơn xin nghỉ việc; các đơn ghi vào bảng công thì quay về chọn loại đơn.
  if (to.name === 'request-new' && session.me && !attendanceTracked()) return { name: 'request-pick' }
  // Ban Giám đốc tạm thời không gửi đơn (14/12/2026): các màn tạo đơn, danh sách đơn, số dư phép quay về Trang chủ.
  if (FILING_ROUTES.has(to.name) && session.me && !filesRequests()) return { name: 'home' }
  return true
})

// Màn được tải khi mở lần đầu. Tải hỏng thì trước đây chạm vào không có gì xảy ra (31/12/2026):
// - không tới được máy chủ: báo mất mạng, ở lại màn đang xem;
// - tới được: app vừa có bản mới, file của bản cũ đã bị xóa. Mở lại trang ở đúng màn cần tới để lấy bản mới; chỉ tự mở lại
//   một lần trong 30 giây để không lặp mãi.
const CHUNK_ERROR = /dynamically imported module|importing a module script|unable to preload/i
const RELOADED = 'thg-chunk-reload'
router.onError(async (err, to) => {
  if (!CHUNK_ERROR.test(err?.message ?? '')) return
  const opening = !router.currentRoute.value.matched.length
  const online = navigator.onLine && await fetch(__ROUTER_BASE__, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8000) })
    .then((r) => r.ok, () => false)
  if (!online) {
    if (opening) session.bootError = networkError()
    else toast('Không có kết nối mạng, chưa mở được màn này.', 'error', { key: 'chunk' })
    return
  }
  let last = 0
  try { last = Number(sessionStorage.getItem(RELOADED)) } catch {}
  if (Date.now() - last > 30000) {
    try { sessionStorage.setItem(RELOADED, String(Date.now())) } catch {}
    location.assign(router.resolve(to.fullPath).href)
  } else if (opening) session.bootError = new Error('Chưa mở được màn này. Thử lại sau ít phút.')
  else toast('Chưa mở được màn này. Thử lại sau ít phút.', 'error', { key: 'chunk' })
})

// Đã mở được một màn thì bỏ màn lỗi lúc khởi động. Chưa hỏi được phiên (ready = false) thì vẫn giữ.
router.afterEach((_to, _from, failure) => { if (!failure && session.ready) session.bootError = null })
