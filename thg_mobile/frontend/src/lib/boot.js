// Mở app: hỏi server ai đang đăng nhập. Chưa hỏi được (mất mạng, máy chủ lỗi) khác với chưa đăng nhập: khi đó giữ
// session.bootError để App.vue hiện màn lỗi có nút Thử lại, không đưa về màn đăng nhập (31/12/2026).
import { api } from '@/api/index.js'
import { session } from '@/stores/session.js'
import { claimDrafts } from '@/composables/useFormGuard.js'

export async function loadSession() {
  try {
    session.me = await api.getSession()
    session.bootError = null
    session.ready = true
    if (session.me) claimDrafts(session.me.id)
  } catch (e) {
    session.me = null
    session.bootError = e
  }
}

// Đường dẫn trong app của URL đang mở, bỏ phần base (/thg/) để router không ghép base hai lần.
/* global __ROUTER_BASE__ */
export const openedPath = () => '/' + location.pathname.slice(__ROUTER_BASE__.length) + location.search

export const networkError = () => Object.assign(new Error('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'), { name: 'NetworkError' })
