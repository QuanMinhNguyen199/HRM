import { reactive, ref } from 'vue'
import { permsFor } from '@/lib/permissions.js'

export const session = reactive({
  me: null,
  ready: false,
  bootError: null, // chưa hỏi được phiên lúc mở app (lib/boot.js)
  expired: false, // phiên hết khi đang dùng: router đưa mọi màn về đăng nhập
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
// Duyệt đơn: trưởng bộ phận duyệt đơn của nhân viên, Ban Giám đốc duyệt đơn của trưởng bộ phận (người dùng 28/12/2026).
// Đơn sửa giờ vào – ra theo quyền attendance.company (Phòng Nhân sự).
export const decidesRequests = () => hasAnyRole(['manager', 'director'])
// Gửi đề nghị tuyển dụng: trưởng bộ phận. Ban Giám đốc chỉ duyệt, kể cả khi có người báo cáo trực tiếp (người dùng 25/12/2026).
export const canRequestHiring = () => hasRole('manager') && !hasRole('director') && !can('requisitions.decide')
// Danh sách vai trò hoặc quyền: chuỗi có dấu chấm là quyền. Dùng cho route.meta.role và chỗ mở cho nhiều nhóm.
export const allowed = (list) => [].concat(list).some((x) => (x.includes('.') ? can(x) : hasRole(x)))

// Thông báo nổi. Chống bấm liên tục (15/12/2026): thông báo cùng `key` (mặc định: cùng nội dung và loại) thay chỗ
// thông báo cũ và tính lại giờ tắt, không chồng thêm; cùng lúc hiện tối đa TOAST_MAX cái, bỏ cái cũ nhất.
// `action` ({ label, run }): một nút lối tắt (vd. Hoàn tác) cho việc vẫn làm được ở chỗ khác trên màn. Thông báo có nút
// hiện lâu hơn (`duration`) và không tự ẩn khi đang được chạm, rê chuột hoặc giữ focus (ToastHost gọi pause/resume).
export const toasts = ref([])
const TOAST_MAX = 2
const TOAST_MS = 3000 // 24/12/2026: 4 giây còn lâu (người dùng); thông báo có nút giữ TOAST_ACTION_MS
const TOAST_ACTION_MS = 10000
const toastTimers = new Map()
const clearTimer = (id) => { clearTimeout(toastTimers.get(id)); toastTimers.delete(id) }
const arm = (t) => {
  clearTimer(t.id)
  toastTimers.set(t.id, setTimeout(() => dismissToast(t.id), t.duration))
}
export function toast(message, tone = 'info', { key, action, duration } = {}) {
  key ??= `${tone}:${message}`
  const old = toasts.value.find((t) => t.key === key)
  const id = old?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const item = { id, key, message, tone, action: action ?? null, duration: duration ?? (action ? TOAST_ACTION_MS : TOAST_MS) }
  const next = old ? toasts.value.map((t) => (t.id === id ? item : t)) : [...toasts.value, item]
  next.slice(0, -TOAST_MAX).forEach((t) => clearTimer(t.id))
  toasts.value = next.slice(-TOAST_MAX)
  arm(item)
}
export function dismissToast(id) {
  clearTimer(id)
  toasts.value = toasts.value.filter((t) => t.id !== id)
}
export const pauseToast = clearTimer
export function resumeToast(id) { const t = toasts.value.find((x) => x.id === id); if (t) arm(t) }

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => (session.online = true))
  window.addEventListener('offline', () => (session.online = false))
}
