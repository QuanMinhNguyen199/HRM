// Phiên đăng nhập hết khi đang dùng app: api/frappe.js phát hiện, main.js gắn việc cần làm (đưa về màn đăng nhập).
// Tách riêng để adapter không phải import router hay store.
let handler = null
export function onSessionExpired(fn) { handler = fn }
export function sessionExpired() { handler?.() }
