import { ref, watch, onMounted } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'

const PREFIX = 'draft-'

// Giữ bản nháp form trong sessionStorage (mất khi đóng tab/app, không lưu lâu trên máy) và hỏi trước khi rời màn
// khi form còn dở.
// key: chuỗi, hoặc hàm trả chuỗi khi cần (vd. gắn theo tài khoản và kỳ đánh giá; trả '' khi chưa đủ dữ liệu).
// manual: form tải dữ liệu từ server sau khi mở màn. Không tự khôi phục lúc mount; gọi restore() sau khi đã đặt
// giá trị từ server, để nháp không bị dữ liệu server ghi đè và không lưu nhầm giá trị server thành nháp.
export function useFormGuard(key, state, { isDirty, manual = false } = {}) {
  const router = useRouter()
  const restored = ref(false)
  const confirmSheet = ref(null)
  const keyOf = () => PREFIX + (typeof key === 'function' ? key() || '' : key).replace(/^draft-/, '')
  let ready = !manual
  let pendingRoute = null
  let allowLeave = false

  function restore() {
    ready = true
    if (keyOf() === PREFIX) return false
    try {
      const raw = sessionStorage.getItem(keyOf())
      if (raw) {
        Object.assign(state, JSON.parse(raw))
        restored.value = true
      }
    } catch {}
    return restored.value
  }
  onMounted(() => { if (!manual) restore() })

  watch(state, (v) => {
    if (!ready || keyOf() === PREFIX) return
    if (isDirty()) sessionStorage.setItem(keyOf(), JSON.stringify(v))
    else sessionStorage.removeItem(keyOf())
  }, { deep: true })

  onBeforeRouteLeave((to) => {
    if (allowLeave || !isDirty()) return true
    pendingRoute = to
    confirmSheet.value?.open()
    return false
  })

  function discard() {
    sessionStorage.removeItem(keyOf())
    allowLeave = true
    confirmSheet.value?.close()
    if (pendingRoute) router.push(pendingRoute)
  }
  function keepEditing() {
    pendingRoute = null
    confirmSheet.value?.close()
  }
  // Gọi sau khi gửi thành công: xóa nháp và cho phép rời màn.
  function done() {
    sessionStorage.removeItem(keyOf())
    allowLeave = true
  }
  return { restored, confirmSheet, discard, keepEditing, done, restore }
}

// Xóa mọi nháp form khi đăng xuất: máy dùng chung không để lộ nội dung người trước đang soạn.
export function clearDrafts() {
  try {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith(PREFIX)) sessionStorage.removeItem(k)
  } catch {}
}
