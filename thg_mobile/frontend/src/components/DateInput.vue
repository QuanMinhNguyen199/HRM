<script setup>
// Ô chọn ngày (hoặc ngày giờ) luôn hiện dd/mm/yyyy. Ô gốc của trình duyệt hiện theo ngôn ngữ của máy
// (máy đặt tiếng Anh Mỹ thì ra mm/dd/yyyy), không theo lang="vi" của trang, nên chữ hiển thị do app tự viết.
// Ô gốc vẫn nằm phủ lên trên, trong suốt: chạm hoặc bấm mở bộ chọn ngày của hệ điều hành, nhãn, id, required,
// min/max và trình đọc màn hình giữ nguyên như ô gốc. Giá trị vẫn là yyyy-mm-dd (hoặc yyyy-mm-ddTHH:mm).
import { computed, ref, useAttrs } from 'vue'
import { CalendarDate } from '@/lib/icons.js'

defineOptions({ inheritAttrs: false })
const model = defineModel({ type: String, default: '' })
const props = defineProps({ type: { type: String, default: 'date' } }) // 'date' | 'datetime-local'
const attrs = useAttrs()
const inputAttrs = computed(() => {
  const { class: _c, style: _s, ...rest } = attrs
  return rest
})
const invalid = computed(() => attrs['aria-invalid'] === true || attrs['aria-invalid'] === 'true')

const shown = computed(() => {
  const v = model.value
  if (!v) return ''
  const [date, time] = v.split('T')
  const [y, m, d] = date.split('-')
  if (!y || !m || !d) return ''
  return props.type === 'datetime-local' && time ? `${d}/${m}/${y}, ${time.slice(0, 5)}` : `${d}/${m}/${y}`
})
const hint = computed(() => (props.type === 'datetime-local' ? 'dd/mm/yyyy, --:--' : 'dd/mm/yyyy'))

const el = ref(null)
// Bấm chuột vào ô gốc trên máy tính chỉ chọn một phần ngày, không mở lịch: gọi showPicker() để mở.
function open() {
  try { el.value?.showPicker?.() } catch { /* đã mở, hoặc trình duyệt không cho: ô gốc tự xử lý */ }
}
</script>

<template>
  <span class="input dti" :class="[attrs.class, { 'is-invalid': invalid }]" :style="attrs.style">
    <span class="dti__text num" :class="{ 'dti__text--empty': !shown }" aria-hidden="true">{{ shown || hint }}</span>
    <CalendarDate :size="20" class="dti__icon" aria-hidden="true" />
    <input ref="el" v-bind="inputAttrs" v-model="model" :type="type" class="dti__input" @click="open" @keydown.enter.prevent="open" @keydown.space.prevent="open" />
  </span>
</template>

<style scoped>
.dti { position: relative; display: flex; align-items: center; gap: 8px; cursor: pointer; }
.dti__text { flex: 1; min-inline-size: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dti__text--empty { color: var(--placeholder); }
.dti__icon { flex: none; color: var(--text-2); }
/* appearance: none để iOS Safari chịu kéo ô gốc phủ kín khung khi chưa có giá trị. */
.dti__input {
  position: absolute; inset: 0; inline-size: 100%; block-size: 100%; margin: 0; padding: 0; border: 0;
  opacity: 0; appearance: none; -webkit-appearance: none; cursor: pointer; font-size: 16px;
}
.dti:has(.dti__input:focus-visible) { outline: 3px solid var(--brand-red-ui); outline-offset: 0; border-color: var(--brand-red-ui); }
.dti.is-invalid, .dti:has(.dti__input:user-invalid) { border-color: var(--rejected-text); }
</style>
