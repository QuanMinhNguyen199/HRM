import { getCurrentScope, onScopeDispose, ref, shallowRef } from 'vue'
import { dismissToast, session, toast, toasts } from '@/stores/session.js'

let seq = 0

// Tải dữ liệu kèm trạng thái đang tải / lỗi / thử lại cho mỗi màn.
// Các màn chỉ hiện khối lỗi khi chưa có gì để xem. Tải lại hỏng mà màn vẫn còn dữ liệu cũ thì báo bằng thông báo nổi có
// nút Thử lại, để người dùng không tưởng đó là dữ liệu mới. `staleNotice: false`: màn tự báo lỗi của nó.
export function useAsync(fn, { immediate = true, staleNotice = true } = {}) {
  const data = shallowRef(null)
  const error = ref(null)
  const loading = ref(false)
  const key = `stale-${++seq}`
  let token = 0
  let left = false // đã rời màn: không báo cho màn khác
  const clearNotice = () => { const t = toasts.value.find((x) => x.key === key); if (t) dismissToast(t.id) }
  if (getCurrentScope()) onScopeDispose(() => { left = true; clearNotice() })

  async function run(...args) {
    const mine = ++token
    loading.value = true
    error.value = null
    try {
      const result = await fn(...args)
      if (mine === token) { data.value = result; clearNotice() }
      return result
    } catch (e) {
      if (mine !== token) return
      error.value = e
      if (staleNotice && data.value != null && !left && !session.expired) {
        toast('Chưa tải được dữ liệu mới', 'error', { key, action: { label: 'Thử lại', run: () => run(...args) } })
      }
    } finally {
      if (mine === token) loading.value = false
    }
  }
  if (immediate) run()
  return { data, error, loading, run }
}
