import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

// Lựa chọn lưu trên URL (?key=value) để quay lại từ màn chi tiết vẫn đúng mục đang xem.
// fallback: giá trị khi URL chưa có hoặc có giá trị không hợp lệ (có thể là hàm, tính lại theo dữ liệu).
export function useQueryState(key, allowed, fallback) {
  const route = useRoute()
  const router = useRouter()
  const list = () => (typeof allowed === 'function' ? allowed() : allowed)
  const def = () => (typeof fallback === 'function' ? fallback() : fallback)
  return computed({
    get: () => (list().includes(route.query[key]) ? route.query[key] : def()),
    set: (v) => {
      const { [key]: _, ...rest } = route.query
      router.replace({ query: v === def() ? rest : { ...rest, [key]: v } })
    },
  })
}
