import { computed, ref } from 'vue'

// "Quá trình xử lý" dài: mặc định chỉ hiện vài bước cuối (bước gần nhất và bước đang chờ), các bước cũ mở bằng nút.
// Bước đang chờ luôn nằm cuối danh sách nên không bao giờ bị gập.
export function useHistoryPreview(list, keep = 3) {
  const tlOpen = ref(false)
  const tlHidden = computed(() => (tlOpen.value ? 0 : Math.max(0, list.value.length - keep)))
  const tlShown = computed(() => list.value.slice(tlHidden.value))
  const tlCanToggle = computed(() => list.value.length > keep)
  return { tlOpen, tlHidden, tlShown, tlCanToggle }
}
