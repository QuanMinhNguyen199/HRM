import { createRouter, createWebHistory } from 'vue-router'
import { session, hasAnyRole } from '@/stores/session.js'

/* global __ROUTER_BASE__ */
const tab = (name) => ({ tab: name })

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

  { path: '/quan-ly', name: 'manage', component: () => import('@/views/ManageView.vue'), meta: { ...tab('manage'), role: ['manager', 'hr'] } },
  { path: '/quan-ly/de-nghi-tuyen-dung/moi', name: 'requisition-new', component: () => import('@/views/RequisitionFormView.vue'), meta: { role: 'manager' } },
  { path: '/quan-ly/de-nghi-tuyen-dung/:id', name: 'requisition', component: () => import('@/views/RequisitionDetailView.vue'), meta: { role: ['manager', 'hr'] } },
  // Danh sách hồ sơ nằm trong tab Quản lý → Tuyển dụng → Hồ sơ ứng tuyển; đường dẫn này giữ lại cho link cũ và lối tắt.
  { path: '/quan-ly/ung-vien', name: 'applicants', redirect: (to) => ({ name: 'manage', query: { ...to.query, tab: 'hiring', xem: 'ho-so' } }) },
  { path: '/quan-ly/ung-vien/moi', name: 'applicant-new', component: () => import('@/views/ApplicantFormView.vue'), meta: { role: 'hr' } },
  { path: '/quan-ly/ung-vien/:id', name: 'applicant', component: () => import('@/views/ApplicantDetailView.vue'), meta: { role: ['manager', 'hr'] } },
  { path: '/quan-ly/don/:id', name: 'approval-detail', component: () => import('@/views/RequestDetailView.vue'), meta: { role: 'manager' } },

  { path: '/danh-gia', name: 'appraisal', component: () => import('@/views/AppraisalView.vue') },
  { path: '/danh-gia/tu-danh-gia', name: 'self-appraisal', component: () => import('@/views/SelfAppraisalView.vue') },
  { path: '/danh-gia/nhan-xet/:id', name: 'feedback', component: () => import('@/views/FeedbackView.vue') },

  { path: '/tin-tuc', name: 'news', component: () => import('@/views/NewsView.vue'), meta: tab('news') },
  { path: '/tin-tuc/ban-tin/:id', name: 'issue', component: () => import('@/views/IssueView.vue') },
  { path: '/tin-tuc/ban-tin/:id/:article', name: 'article', component: () => import('@/views/ArticleView.vue') },
  { path: '/tin-tuc/ban-tin/dang', name: 'issue-upload', component: () => import('@/views/IssueUploadView.vue'), meta: { role: 'hr' } },
  { path: '/tin-tuc/tuyen-dung/moi', name: 'job-new', component: () => import('@/views/JobEditView.vue'), meta: { role: 'hr' } },
  { path: '/tin-tuc/tuyen-dung/:id/sua', name: 'job-edit', component: () => import('@/views/JobEditView.vue'), meta: { role: 'hr' } },
  { path: '/tin-tuc/tuyen-dung/:id', name: 'job', component: () => import('@/views/JobView.vue'), meta: { role: ['manager', 'hr'] } },

  { path: '/ca-nhan', name: 'profile', component: () => import('@/views/ProfileView.vue'), meta: tab('profile') },
  { path: '/ca-nhan/ho-so', name: 'employee', component: () => import('@/views/EmployeeView.vue') },
  { path: '/ca-nhan/cham-cong', name: 'attendance', component: () => import('@/views/AttendanceView.vue') },
  { path: '/ca-nhan/luong', name: 'pay', component: () => import('@/views/PayView.vue') },
  { path: '/ca-nhan/luong/:id', name: 'payslip', component: () => import('@/views/PayslipView.vue') },

  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('@/views/NotFoundView.vue') },
]

export const router = createRouter({
  history: createWebHistory(__ROUTER_BASE__),
  routes,
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    if (to.hash) return { el: to.hash }
    return { top: 0 }
  },
})

router.beforeEach((to) => {
  if (!session.ready) return true
  if (!to.meta.public && !session.me) return { name: 'login', query: { next: to.fullPath } }
  if (to.name === 'login' && session.me) return { name: 'home' }
  if (to.meta.role && !hasAnyRole(to.meta.role)) return { name: 'home' }
  return true
})
