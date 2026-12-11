// Tài khoản đăng nhập gần nhất trên máy này: lần sau chỉ hỏi mật khẩu (người dùng chốt 11/12/2026).
// Chỉ lưu email và tên hiển thị, không bao giờ lưu mật khẩu. Bấm "Đổi tài khoản" (nút X) là xóa.
const KEY = 'thg-last-user'

export function getLastUser() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return v && typeof v.email === 'string' && v.email ? v : null
  } catch {
    return null
  }
}
export function setLastUser(email, name = '') {
  try { localStorage.setItem(KEY, JSON.stringify({ email, name })) } catch { /* bộ nhớ đầy hoặc bị chặn: bỏ qua */ }
}
export function clearLastUser() {
  try { localStorage.removeItem(KEY) } catch { /* bỏ qua */ }
}
