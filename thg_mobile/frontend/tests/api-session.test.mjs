// Adapter Frappe: hết phiên khác với không có quyền, mất mạng khác với hết phiên, và lệnh ghi quá giờ phải nhắc kiểm tra lại.
import test from 'node:test'
import assert from 'node:assert/strict'

globalThis.window = {}
globalThis.__ROUTER_BASE__ = '/thg/'
const api = await import('../src/api/frappe.js')
const { onSessionExpired } = await import('../src/lib/sessionExpiry.js')

const json = (status, body = {}) => new Response(JSON.stringify(body), { status })
function server(routes) {
  const calls = []
  globalThis.fetch = async (path, options) => {
    const name = path.split('.').at(-1)
    calls.push(name)
    return (routes[name] ?? routes['*'])(options)
  }
  return calls
}
let expired = 0
onSessionExpired(() => { expired++ })
test.beforeEach(() => { expired = 0 })

test('hết phiên: báo một lần hỏi lại dù nhiều lệnh cùng lỗi', async () => {
  const calls = server({ '*': () => json(403) })
  const all = await Promise.allSettled([api.getHome(), api.listMyRequests(), api.getTeam()])
  assert.ok(all.every((r) => r.reason.message.startsWith('Phiên đăng nhập đã hết')))
  assert.equal(calls.filter((c) => c === 'get_session').length, 1)
  assert.ok(expired >= 1)
})

test('còn phiên nhưng không có quyền: không đưa về đăng nhập, giữ câu của server', async () => {
  server({
    get_session: () => json(200, { message: { id: 'E1' } }),
    '*': () => json(403, { _server_messages: JSON.stringify([JSON.stringify({ message: 'Bạn không có quyền làm việc này' })]) }),
  })
  await assert.rejects(api.getTeam(), { message: 'Bạn không có quyền làm việc này' })
  assert.equal(expired, 0)
})

test('mở app: chưa đăng nhập trả null, mất mạng thì ném lỗi mạng', async () => {
  server({ '*': () => json(401) })
  assert.equal(await api.getSession(), null)
  server({ '*': () => { throw new TypeError('Failed to fetch') } })
  await assert.rejects(api.getSession(), { name: 'NetworkError' })
  assert.equal(expired, 0)
})

test('quá giờ: lệnh ghi nhắc kiểm tra lại, lệnh đọc báo lỗi mạng', async () => {
  const slow = () => { throw new DOMException('timeout', 'TimeoutError') }
  server({ '*': slow })
  await assert.rejects(api.createRequest('ot', {}), /có thể đã được ghi nhận/)
  await assert.rejects(api.getHome(), /Không kết nối được máy chủ/)
})

test('quá giờ khi đang đọc nội dung trả về không bị coi là thành công', async () => {
  server({ '*': () => ({ status: 200, ok: true, json: async () => { throw new DOMException('timeout', 'TimeoutError') } }) })
  await assert.rejects(api.createRequest('ot', {}), /có thể đã được ghi nhận/)
})

test('mọi lệnh gửi đi đều có giới hạn thời gian', async () => {
  let signal
  server({ '*': (o) => { signal = o.signal; return json(200, { message: {} }) } })
  await api.createRequest('ot', {})
  assert.ok(signal instanceof AbortSignal)
})
