// Service worker của THG Nội bộ.
// - Trang (navigate): lấy từ mạng trước, mất mạng thì trả app shell đã lưu để app vẫn mở được.
// - File tĩnh cùng origin (JS, CSS, font, icon): trả bản đã lưu ngay, cập nhật ngầm.
// - API (/api/): không bao giờ lưu cache. Dữ liệu nhân sự chỉ đọc trực tiếp từ server.
const VERSION = 'thg-v4' // v4: all business events, generic lock-screen content
const SHELL = `${VERSION}-shell`
const STATIC = `${VERSION}-static`
const scope = new URL(self.registration.scope)
const shellUrl = scope.pathname // "/" hoặc "/thg/"

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.add(new Request(shellUrl, { cache: 'reload' }))).catch(() => {}))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/private/')) return

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Chỉ lưu trang của app làm shell. Trang .html khác (preview.html, 404.html trên GitHub Pages) thì không.
          if (res.ok && !url.pathname.endsWith('.html')) caches.open(SHELL).then((c) => c.put(shellUrl, res.clone()))
          return res
        })
        .catch(() => caches.match(shellUrl).then((r) => r ?? Response.error())),
    )
    return
  }

  event.respondWith(
    caches.open(STATIC).then(async (cache) => {
      const cached = await cache.match(req)
      const network = fetch(req)
        .then((res) => {
          if (res.ok && res.type === 'basic') cache.put(req, res.clone())
          return res
        })
        .catch(() => cached ?? Response.error())
      return cached ?? network
    }),
  )
})

// Thông báo đẩy từ server (nhắc chấm công, giờ bị Phòng Nhân sự sửa…). Payload JSON: { title, body, url, tag, icon }.
// Trên Frappe, service worker được phục vụ qua API nên server gửi kèm đường dẫn icon; bản tĩnh lấy icon cạnh app.
self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data?.json() ?? {} } catch { data = { body: event.data?.text() ?? '' } }
  // Time-limited reminders (lunch cutoff) must not surface after the action is locked.
  if (data.expiresAt && Date.now() >= Date.parse(data.expiresAt)) return
  const icon = data.icon || `${shellUrl}icons/icon-192.png`
  event.waitUntil(
    Promise.all([self.registration.showNotification('THG Nội bộ', {
      // Also protect devices receiving a payload queued before the server privacy fix.
      body: 'Bạn có thông báo mới. Mở app để xem chi tiết.',
      tag: data.tag || 'thg',
      renotify: true,
      // Mẫu rung gợi ý cho Android; máy có thể bỏ qua theo cài đặt thông báo. iPhone tự quyết định rung.
      vibrate: [200, 100, 200],
      icon,
      badge: icon,
      data: { url: data.url || shellUrl },
    }), self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      wins.forEach((win) => win.postMessage({ type: 'thg-notification' }))
    })]),
  )
})

// Bấm thông báo: đưa cửa sổ app đang mở lên trước và chuyển tới trang liên quan, chưa mở thì mở mới.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const requested = new URL(event.notification.data?.url || shellUrl, scope)
  const target = requested.origin === scope.origin && requested.pathname.startsWith(scope.pathname) ? requested.href : scope.href
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const win = wins.find((c) => c.url.startsWith(scope.href))
      if (win) {
        await win.focus()
        if ('navigate' in win) return win.navigate(target).catch(() => self.clients.openWindow(target))
        return null
      }
      return self.clients.openWindow(target)
    })(),
  )
})
