import '@fontsource-variable/manrope'
import './styles/base.css'

// iPhone và iPad dùng font hệ thống (SF Pro); Android và máy khác dùng Manrope.
// iPadOS báo là "MacIntel" nên phân biệt bằng màn cảm ứng.
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
document.documentElement.dataset.platform = isIOS ? 'ios' : 'other'

// Temporal: dùng bản gốc nếu trình duyệt có (Chrome, Firefox), nạp polyfill khi thiếu (Safari).
if (!globalThis.Temporal) {
  const { Temporal } = await import('temporal-polyfill')
  globalThis.Temporal = Temporal
}

const { createApp } = await import('vue')
const { default: App } = await import('./App.vue')
const { router } = await import('./router.js')
const { session } = await import('./stores/session.js')
const { api } = await import('./api/index.js')

try {
  session.me = await api.getSession()
} catch {
  session.me = null
}
session.ready = true

const { initTheme } = await import('./lib/theme.js')
initTheme() // sáng/tối theo máy hoặc theo lựa chọn ở Cá nhân
const app = createApp(App)
const { vBarHeight } = await import('./lib/barHeight.js')
const { setDraftNotifier } = await import('./composables/useFormGuard.js')
const { toast } = await import('./stores/session.js')
setDraftNotifier((message) => toast(message, 'info', { key: 'draft-restored' }))
app.directive('bar-height', vBarHeight)
// Mặc định cho icon Phosphor (lib/icons.js): 24px, độ đậm regular. Component tự đặt size khi cần.
app.provide('size', 24)
app.provide('weight', 'regular')
app.use(router)
// Áp quy tắc đăng nhập cho URL mở đầu tiên.
/* global __ROUTER_BASE__, __DATA_MODE__ */
if (!session.me && !location.pathname.endsWith('/dang-nhap')) {
  // Bỏ phần base (/thg/) để router không ghép base hai lần khi quay lại.
  const next = '/' + location.pathname.slice(__ROUTER_BASE__.length) + location.search
  router.replace({ name: 'login', query: next && next !== '/' ? { next } : {} })
}
await router.isReady()
app.mount('#app')

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  // Trên Frappe, file tĩnh nằm dưới /assets/ nên service worker được phục vụ qua API kèm header
  // Service-Worker-Allowed để điều khiển được /thg/.
  const swUrl = __DATA_MODE__ === 'frappe' ? '/api/method/thg_mobile.api.service_worker' : `${__ROUTER_BASE__}sw.js`
  navigator.serviceWorker.register(swUrl, { scope: __ROUTER_BASE__ }).then(async () => {
    if (!session.me) return
    const { currentSubscription } = await import('./lib/push.js')
    const subscription = await currentSubscription()
    if (subscription) await api.registerPush(subscription)
  }).catch(() => {})
}
