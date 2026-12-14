import { reactive, ref } from 'vue'
import { permsFor } from '@/lib/permissions.js'

export const session = reactive({
  me: null,
  ready: false,
  unread: 0,
  approvalsPending: 0,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
})

export const hasRole = (role) => !!session.me?.roles?.includes(role)
// Một trong các vai trò (vd. tab Quản lý mở cho trưởng bộ phận và Phòng Nhân sự).
export const hasAnyRole = (roles) => [].concat(roles).some(hasRole)
// Quyền theo tính năng (lib/permissions.js), ví dụ can('news.publish').
// Phiên không có `perms` (phiên mở trước bản cập nhật 14/12/2026, hoặc server chưa nạp api.py mới) thì lấy quyền
// mặc định theo vai trò, để Phòng Nhân sự và các vai trò cũ giữ nguyên quyền như trước.
const permsOf = (me) => (Array.isArray(me?.perms) ? me.perms : permsFor(me?.roles ?? [], {}))
export const can = (perm) => !!session.me && permsOf(session.me).includes(perm)
// Có bị chấm công không. Thiếu trường thì suy từ vai trò: Ban Giám đốc không chấm công.
export const attendanceTracked = () => session.me?.attendanceTracked ?? !hasRole('director')
// Có gửi đơn không. Tạm thời Ban Giám đốc không gửi đơn, chỉ làm việc quản lý (người dùng 14/12/2026):
// không có tab Đơn từ, thẻ phép và đơn của mình ở Trang chủ.
export const filesRequests = () => !hasRole('director')
// Danh sách vai trò hoặc quyền: chuỗi có dấu chấm là quyền. Dùng cho route.meta.role và chỗ mở cho nhiều nhóm.
export const allowed = (list) => [].concat(list).some((x) => (x.includes('.') ? can(x) : hasRole(x)))

export const toasts = ref([])
export function toast(message, tone = 'info') {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  toasts.value = [...toasts.value, { id, message, tone }]
  setTimeout(() => dismissToast(id), 4000)
}
export function dismissToast(id) {
  toasts.value = toasts.value.filter((t) => t.id !== id)
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => (session.online = true))
  window.addEventListener('offline', () => (session.online = false))
}
