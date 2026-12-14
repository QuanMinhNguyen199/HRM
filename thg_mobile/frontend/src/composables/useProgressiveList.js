import { computed, onBeforeUnmount, ref, watch } from 'vue'

// Danh sách dài trên điện thoại: vẽ PAGE dòng đầu, cuộn gần cuối thì vẽ thêm PAGE dòng (như danh sách của ứng dụng
// iOS/Android), không có nút "Xem thêm". Dữ liệu đã tải đủ; đây chỉ giới hạn số dòng đưa vào trang.
// Gắn `sentinel` (ref) vào một phần tử rỗng ngay sau danh sách, chỉ khi `more` đúng. Đổi `resetOn` thì về PAGE dòng.
export function useProgressiveList(list, { page = 20, resetOn } = {}) {
  const size = ref(page)
  if (resetOn) watch(resetOn, () => { size.value = page })
  const shown = computed(() => list.value.slice(0, size.value))
  const more = computed(() => list.value.length > size.value)
  const sentinel = ref(null)
  const supported = typeof IntersectionObserver !== 'undefined'
  const io = supported
    ? new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting) && more.value) size.value += page }, { rootMargin: '0px 0px 400px 0px' })
    : null
  watch(sentinel, (el, old) => { if (old) io?.unobserve(old); if (el) io?.observe(el) })
  onBeforeUnmount(() => io?.disconnect())
  // Không có IntersectionObserver thì trang hiện nút để tải thêm.
  const loadMore = () => { size.value += page }
  return { shown, more, sentinel, supported, loadMore }
}
