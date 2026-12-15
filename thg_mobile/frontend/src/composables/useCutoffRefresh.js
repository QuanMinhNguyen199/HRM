import { onBeforeUnmount, onMounted } from 'vue'
import { nowMinutes } from '@/lib/dates.js'

// Tải lại đúng lúc qua một mốc giờ trong ngày (giờ chốt cơm trưa), để màn hình khớp với server:
// - màn còn mở: hẹn giờ tới mốc rồi gọi refresh;
// - app để nền rồi mở lại (điện thoại thường mở app từ sáng): nếu mốc đã qua trong lúc ẩn thì gọi refresh ngay.
// Gọi arm('HH:MM') mỗi khi có dữ liệu mới; arm(null) khi không còn gì phải chờ (đã chốt, ngày nghỉ…).
// Chỉ tải lại khi thật sự qua mốc, không tải lại mỗi lần mở app. Server vẫn là bên quyết định giờ chốt.
export function useCutoffRefresh(refresh) {
  let timer = null
  let mark = null
  const msUntil = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number)
    const now = new Date()
    return (h * 60 + m - nowMinutes()) * 60_000 - now.getSeconds() * 1000 - now.getMilliseconds()
  }
  function arm(hhmm) {
    clearTimeout(timer)
    mark = hhmm || null
    if (!mark) return
    const ms = msUntil(mark)
    if (ms > 0) timer = setTimeout(() => { if (document.visibilityState === 'visible') refresh() }, ms + 2000)
  }
  function onVisibility() {
    if (document.visibilityState === 'hidden') { clearTimeout(timer); return }
    if (!mark) return
    if (msUntil(mark) <= 0) refresh()
    else arm(mark)
  }
  onMounted(() => document.addEventListener('visibilitychange', onVisibility))
  onBeforeUnmount(() => { document.removeEventListener('visibilitychange', onVisibility); clearTimeout(timer) })
  return { arm }
}
