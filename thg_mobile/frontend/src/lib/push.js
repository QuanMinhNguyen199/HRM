// Thông báo đẩy cho nhắc chấm công.
// - Chỉ xin quyền khi người dùng tự bật nhắc (gọi từ sự kiện bấm), không hỏi lúc mở app.
// - iPhone: chỉ có Push API khi app đã được cài vào màn hình chính (iOS 16.4 trở lên). Rung do máy quyết định.
// - Android: thông báo rung theo cài đặt thông báo của máy; `vibrate` là mẫu rung gợi ý, máy có thể bỏ qua.
// Không có Push API thì nhắc vẫn hiện trong trung tâm thông báo của app.

export const VIBRATE = [200, 100, 200]
const ICON = `${import.meta.env.BASE_URL}icons/icon-192.png`

// 'push': nhận được thông báo đẩy. 'no-push': trình duyệt có thông báo nhưng không có Push API (iPhone chưa cài app).
// 'none': không hỗ trợ thông báo.
export function pushSupport() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'none'
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return 'no-push'
  return 'push'
}

export const permission = () => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)

export async function requestPermission() {
  if (typeof Notification === 'undefined') return 'unsupported'
  if (Notification.permission !== 'default') return Notification.permission
  return Notification.requestPermission()
}

function keyBytes(base64url) {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4)
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

// Service worker chỉ đăng ký ở bản build; bản dev không có nên trả null thay vì chờ mãi.
async function registration() {
  if (!('serviceWorker' in navigator)) return null
  return (await navigator.serviceWorker.getRegistration()) ?? null
}

export async function currentSubscription() {
  const reg = await registration()
  return (await reg?.pushManager?.getSubscription())?.toJSON() ?? null
}

// Đăng ký nhận thông báo đẩy. Trả subscription dạng JSON để gửi lên server, hoặc null nếu không đăng ký được.
export async function subscribe(vapidPublicKey) {
  if (!vapidPublicKey || pushSupport() !== 'push' || permission() !== 'granted') return null
  const reg = await registration()
  if (!reg) return null
  const existing = await reg.pushManager.getSubscription()
  const sub = existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(vapidPublicKey) }))
  return sub.toJSON()
}

export async function unsubscribe() {
  const reg = await registration()
  const sub = await reg?.pushManager?.getSubscription()
  await sub?.unsubscribe()
}

// Thông báo hệ thống ngay trên máy, cùng nội dung và mẫu rung như thông báo đẩy của server.
// Dùng cho bản minh họa ("Thử nhắc"). Trả false khi không hiện được (chưa cho phép, trình duyệt không hỗ trợ).
export async function showLocal({ title, body, url }) {
  if (permission() !== 'granted') return false
  const reg = await registration()
  if (reg) {
    await reg.showNotification(title, { body, tag: 'thg-reminder', renotify: true, vibrate: VIBRATE, icon: ICON, badge: ICON, data: { url } })
    return true
  }
  try {
    // Thông báo không qua service worker không nhận mẫu rung; rung riêng khi trình duyệt cho phép.
    new Notification(title, { body, tag: 'thg-reminder', icon: ICON })
    navigator.vibrate?.(VIBRATE)
    return true
  } catch {
    return false
  }
}
