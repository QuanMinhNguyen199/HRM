// Service worker của THG Nội bộ.
// - Trang (navigate): lấy từ mạng trước, mất mạng thì trả app shell đã lưu để app vẫn mở được.
// - File tĩnh cùng origin (JS, CSS, font, icon): trả bản đã lưu ngay, cập nhật ngầm.
// - API (/api/): không bao giờ lưu cache. Dữ liệu nhân sự chỉ đọc trực tiếp từ server.
const VERSION = 'thg-v2'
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
