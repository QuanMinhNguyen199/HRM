import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const code = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')
function worker() {
  const handlers = {}, shown = [], opened = [], messages = []
  const self = {
    registration: { scope: 'https://thg.example/thg/', showNotification: async (...args) => shown.push(args) },
    location: { origin: 'https://thg.example' },
    clients: { matchAll: async () => [{ url: 'https://thg.example/thg/', postMessage: (m) => messages.push(m) }], openWindow: async (url) => opened.push(url) },
    addEventListener: (kind, fn) => { handlers[kind] = fn },
  }
  vm.runInNewContext(code, { self, URL, Date, caches: {} })
  const push = async (data) => { let pending; handlers.push({ data: { json: () => data }, waitUntil: (p) => { pending = p } }); await pending }
  return { self, handlers, shown, opened, messages, push }
}

test('lock screen never exposes sensitive legacy payloads; open app is told to refresh unread count', async () => {
  const w = worker()
  await w.push({ title: 'Applicant name / salary', body: 'Medical leave reason', url: '/thg/don-tu/REQ-1' })
  assert.equal(w.shown[0][0], 'THG Nội bộ')
  assert.equal(w.shown[0][1].body, 'Bạn có thông báo mới. Mở app để xem chi tiết.')
  assert.equal(w.shown[0][1].data.url, '/thg/don-tu/REQ-1')
  assert.equal(w.messages[0].type, 'thg-notification')
})

test('expired reminders never reach the lock screen', async () => {
  const w = worker()
  await w.push({ expiresAt: '2000-01-01T10:20:00+07:00' })
  assert.equal(w.shown.length, 0)
})

test('notification click uses the document URL and rejects off-site URLs', async () => {
  for (const [url, expected] of [['/thg/ngay-cong/NC-1?thong_bao=N1', 'https://thg.example/thg/ngay-cong/NC-1?thong_bao=N1'],
                                 ['https://other.example', 'https://thg.example/thg/']]) {
    const w = worker()
    w.self.clients.matchAll = async () => []
    let pending
    w.handlers.notificationclick({ notification: { close() {}, data: { url } }, waitUntil: (p) => { pending = p } })
    await pending
    assert.equal(w.opened[0], expected)
  }
})
