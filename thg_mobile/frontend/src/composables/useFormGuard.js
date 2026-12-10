import { ref, watch, onMounted } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'

// Giữ bản nháp form trong sessionStorage và hỏi trước khi rời màn khi form còn dở.
export function useFormGuard(key, state, { isDirty }) {
  const router = useRouter()
  const restored = ref(false)
  const confirmSheet = ref(null)
  let pendingRoute = null
  let allowLeave = false

  onMounted(() => {
    try {
      const raw = sessionStorage.getItem(key)
      if (raw) {
        Object.assign(state, JSON.parse(raw))
        restored.value = true
      }
    } catch {}
  })

  watch(state, (v) => {
    if (isDirty()) sessionStorage.setItem(key, JSON.stringify(v))
    else sessionStorage.removeItem(key)
  }, { deep: true })

  onBeforeRouteLeave((to) => {
    if (allowLeave || !isDirty()) return true
    pendingRoute = to
    confirmSheet.value?.open()
    return false
  })

  function discard() {
    sessionStorage.removeItem(key)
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
    sessionStorage.removeItem(key)
    allowLeave = true
  }
  return { restored, confirmSheet, discard, keepEditing, done }
}
