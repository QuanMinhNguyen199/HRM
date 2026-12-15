<script setup>
// Dòng "Tiếp theo" ở đầu màn chi tiết (15/12/2026): bước vừa xong, rồi việc kế tiếp và ai làm. Việc của chính người
// xem tách riêng thành "Việc của bạn" để không phải đọc cả lịch sử mới biết cần làm gì. Nút chính ở cuối màn khớp với
// việc đầu tiên trong "Việc của bạn".
// steps: [{ text, mine }]. Việc của người xem viết không chủ ngữ ("đăng tin tuyển dụng"); việc của người khác ghi rõ
// ai làm ("Phòng Nhân sự đăng tin tuyển dụng").
import { computed } from 'vue'

const props = defineProps({
  last: { type: String, default: '' },
  steps: { type: Array, required: true },
})
const mine = computed(() => props.steps.filter((s) => s.mine).map((s) => s.text))
const others = computed(() => props.steps.filter((s) => !s.mine).map((s) => s.text))
const sentence = (list) => {
  const t = list.join('; ')
  return t.charAt(0).toUpperCase() + t.slice(1) + '.'
}
</script>

<template>
  <section class="next" aria-label="Bước tiếp theo">
    <p v-if="last" class="meta num">{{ last }}</p>
    <p v-if="mine.length" class="next__line"><span class="next__label">Việc của bạn:</span> {{ sentence(mine) }}</p>
    <p v-if="others.length" class="next__line"><span class="next__label">Tiếp theo:</span> {{ sentence(others) }}</p>
  </section>
</template>

<style scoped>
.next {
  display: grid; gap: 4px; padding: 12px 16px; margin-block-end: 8px;
  background: var(--surface); border-radius: var(--r-lg); box-shadow: var(--shadow-card);
}
.next__line { text-wrap: pretty; }
.next__label { font-weight: 600; }
</style>
