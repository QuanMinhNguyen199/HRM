import { onBeforeUnmount, onMounted } from 'vue'
import { nowMinutes } from '@/lib/dates.js'

// Trên điện thoại app thường mở sẵn từ sáng. Để dữ liệu theo giờ (giờ chốt cơm trưa) không cũ:
// - tải lại khi app quay lại màn hình (visibilitychange), nếu đã ẩn quá STALE_MS;
// - hẹn tải lại đúng mốc giờ (vd. 10:20) khi màn còn mở, gọi arm('HH:MM') sau mỗi lần có dữ liệu mới.
// Server vẫn là bên quyết định giờ chốt; việc này chỉ để màn hình khớp với server, không thay kiểm tra phía server.
const STALE_MS = 30_000

export function useRefreshOnReturn(refresh) {
  let timer = null
  let hiddenAt = 0
  let mark = null
  function onVisibility() {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); clearTimeout(timer); return }
    if (Date.now() - hiddenAt >= STALE_MS) refresh()
    else arm(mark)
  }
  // Hẹn tải lại vào mốc HH:MM hôm nay (giờ Việt Nam). Mốc đã qua thì bỏ hẹn.
  function arm(hhmm) {
    clearTimeout(timer)
    mark = hhmm || null
    if (!hhmm) return
    const [h, m] = hhmm.split(':').map(Number)
    const now = new Date()
    const ms = (h * 60 + m - nowMinutes()) * 60_000 - now.getSeconds() * 1000 - now.getMilliseconds()
    if (ms > 0) timer = setTimeout(() => { if (document.visibilityState === 'visible') refresh() }, ms + 2000)
  }
  onMounted(() => document.addEventListener('visibilitychange', onVisibility))
  onBeforeUnmount(() => { document.removeEventListener('visibilitychange', onVisibility); clearTimeout(timer) })
  return { arm }
}
