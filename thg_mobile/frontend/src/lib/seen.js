// Nhớ những đơn và đề nghị người duyệt đã mở, để màn Quản lý đánh dấu mục mới chưa xem.
// Frappe HR không lưu trạng thái "đã xem" của người duyệt nên chỉ lưu trên máy này, theo từng tài khoản.
import { reactive } from 'vue'
import { session } from '@/stores/session.js'

const PREFIX = 'thg-seen:'
const LIMIT = 300 // chỉ giữ các mục mở gần nhất, đủ cho danh sách chờ duyệt
const cache = reactive({}) // userId → Set các khóa "loại:id"

function setFor(userId) {
  if (!cache[userId]) {
    let ids = []
    try { ids = JSON.parse(localStorage.getItem(PREFIX + userId) ?? '[]') } catch {}
    cache[userId] = new Set(Array.isArray(ids) ? ids : [])
  }
  return cache[userId]
}

export function isSeen(kind, id) {
  const user = session.me?.id
  return !user || setFor(user).has(`${kind}:${id}`)
}

export function markSeen(kind, id) {
  const user = session.me?.id
  if (!user || id == null) return
  const s = setFor(user)
  const key = `${kind}:${id}`
  if (s.has(key)) return
  s.add(key)
  const list = [...s].slice(-LIMIT)
  try { localStorage.setItem(PREFIX + user, JSON.stringify(list)) } catch {}
}
