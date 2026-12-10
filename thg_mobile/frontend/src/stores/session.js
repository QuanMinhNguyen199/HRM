import { reactive, ref } from 'vue'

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
