import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'

const PREFIX = 'draft-'
// Báo đã khôi phục nháp: main.js gắn hàm hiện thông báo nổi. Không import store ở đây để composable chạy được trong
// test Node thuần (tests/form-navigation.test.mjs, không có alias @/).
let notifyRestored = null
export function setDraftNotifier(fn) { notifyRestored = fn }

// Giữ bản nháp form trong sessionStorage (mất khi đóng tab/app, không lưu lâu trên máy) và hỏi trước khi rời màn
// khi form còn dở.
// key: chuỗi, hoặc hàm trả chuỗi khi cần (vd. gắn theo tài khoản và kỳ đánh giá; trả '' khi chưa đủ dữ liệu).
// manual: form tải dữ liệu từ server sau khi mở màn. Không tự khôi phục lúc mount; gọi restore() sau khi đã đặt
// giá trị từ server, để nháp không bị dữ liệu server ghi đè và không lưu nhầm giá trị server thành nháp.
// restoredMessage: báo đã khôi phục nháp bằng thông báo nổi tự tắt (23/12/2026), thay cho khối notice nằm lì đầu form.
export function useFormGuard(key, state, { isDirty, manual = false, restoredMessage = '' } = {}) {
  const restored = ref(false)
  const confirmSheet = ref(null)
  const keyOf = () => PREFIX + (typeof key === 'function' ? key() || '' : key).replace(/^draft-/, '')
  let ready = !manual
  let pendingLeave = null
  let resolveLeave = null
  let allowLeave = false

  function restore() {
    ready = true
    if (keyOf() === PREFIX) return false
    try {
      const raw = sessionStorage.getItem(keyOf())
      if (raw) {
        Object.assign(state, JSON.parse(raw))
        restored.value = true
        if (restoredMessage) notifyRestored?.(restoredMessage)
      }
    } catch {}
    return restored.value
  }
  onMounted(() => { if (!manual) restore() })

  watch(state, (v) => {
    if (allowLeave || !ready || keyOf() === PREFIX) return
    if (isDirty()) sessionStorage.setItem(keyOf(), JSON.stringify(v))
    else sessionStorage.removeItem(keyOf())
  }, { deep: true })

  // Giữ chính thao tác đang chờ (Back, push hoặc replace), không hủy rồi push lại trang đích.
  // Về màn đăng nhập vì hết phiên: không hỏi, nháp vẫn giữ để đăng nhập lại rồi viết tiếp.
  onBeforeRouteLeave((to) => {
    if (to.name === 'login') return true
    if (allowLeave || !isDirty()) return true
    if (!confirmSheet.value) return false
    if (!pendingLeave) pendingLeave = new Promise((resolve) => { resolveLeave = resolve })
    confirmSheet.value.open()
    return pendingLeave
  })

  function settleLeave(leave) {
    const resolve = resolveLeave
    resolveLeave = null
    pendingLeave = null
    resolve?.(leave)
  }
  onBeforeUnmount(() => settleLeave(false))

  function discard() {
    if (!resolveLeave) return
    sessionStorage.removeItem(keyOf())
    allowLeave = true
    settleLeave(true)
    confirmSheet.value?.close()
  }
  function keepEditing() {
    settleLeave(false)
    confirmSheet.value?.close()
  }
  // Gọi sau khi gửi thành công: xóa nháp và cho phép rời màn.
  function done() {
    sessionStorage.removeItem(keyOf())
    allowLeave = true
    settleLeave(true)
  }
  return { restored, confirmSheet, discard, keepEditing, done, restore }
}

// Nháp giữ lại sau khi hết phiên chỉ dành cho đúng người đó: tài khoản khác đăng nhập thì xóa.
const OWNER = 'thg-drafts-owner'
export function claimDrafts(userId) {
  try {
    const owner = sessionStorage.getItem(OWNER)
    if (owner && owner !== userId) clearDrafts()
    sessionStorage.setItem(OWNER, userId)
  } catch {}
}

// Xóa mọi nháp form khi đăng xuất: máy dùng chung không để lộ nội dung người trước đang soạn.
export function clearDrafts() {
  try {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith(PREFIX)) sessionStorage.removeItem(k)
  } catch {}
}
