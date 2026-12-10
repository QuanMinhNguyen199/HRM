import { ref, shallowRef } from 'vue'

// Tải dữ liệu kèm trạng thái đang tải / lỗi / thử lại cho mỗi màn.
export function useAsync(fn, { immediate = true } = {}) {
  const data = shallowRef(null)
  const error = ref(null)
  const loading = ref(false)
  let token = 0
  async function run(...args) {
    const mine = ++token
    loading.value = true
    error.value = null
    try {
      const result = await fn(...args)
      if (mine === token) data.value = result
      return result
    } catch (e) {
      if (mine === token) error.value = e
    } finally {
      if (mine === token) loading.value = false
    }
  }
  if (immediate) run()
  return { data, error, loading, run }
}
