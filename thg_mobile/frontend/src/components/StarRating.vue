<script setup>
// Chấm sao 1–5 bằng nhóm radio: dùng được bằng bàn phím (mũi tên) và trình đọc màn hình.
import { computed, useId } from 'vue'
import { Star } from '@/lib/icons.js'

const model = defineModel({ type: Number, default: null })
const props = defineProps({
  label: { type: String, required: true },
  weight: { type: Number, default: null },
  invalid: { type: Boolean, default: false },
  // Chữ cho từng mức 1–5 (phần tử 0 bỏ trống). Mặc định theo phiếu đánh giá nhân viên.
  words: { type: Array, default: null },
})
const name = useId()
const DEFAULT_WORDS = ['', 'Yếu', 'Cần cải thiện', 'Đạt', 'Tốt', 'Xuất sắc']
const WORDS = computed(() => props.words ?? DEFAULT_WORDS)
const word = computed(() => (model.value ? WORDS.value[model.value] : 'Chưa chấm'))
</script>

<template>
  <fieldset class="rating" :aria-invalid="invalid || undefined">
    <legend class="rating__legend">
      <span>{{ label }}</span>
      <span v-if="weight != null" class="rating__weight num">{{ weight }}%</span>
    </legend>
    <div class="rating__row">
      <div class="rating__stars">
        <label v-for="n in 5" :key="n" class="rating__star" :class="{ 'is-on': model && n <= model }">
          <input v-model="model" type="radio" :name="name" :value="n" class="visually-hidden" />
          <!-- Sao đã chấm: ruột vàng (fill) chồng dưới viền nâu đậm (regular) để hình sao đạt 3:1 trên nền trắng. -->
          <span class="rating__glyph" aria-hidden="true">
            <Star v-if="model && n <= model" :size="28" weight="fill" class="rating__fill" />
            <Star :size="28" weight="regular" class="rating__line" />
          </span>
          <span class="visually-hidden">{{ n }} trên 5 sao, {{ WORDS[n] }}</span>
        </label>
      </div>
      <!-- Chưa chấm thì để trống; chỉ nhắc "Chưa chấm" khi người dùng đã bấm gửi mà còn thiếu. -->
      <span v-if="model || invalid" class="rating__word" :class="{ 'is-empty': !model }" aria-hidden="true">{{ word }}</span>
    </div>
  </fieldset>
</template>

<style scoped>
.rating { display: grid; gap: 4px; }
.rating__row { container: rating / inline-size; }
.rating__legend { display: flex; justify-content: space-between; gap: 12px; inline-size: 100%; font-weight: 500; font-size: var(--fs-row); line-height: var(--lh-row); }
.rating__weight { color: var(--text-3); font-weight: 600; font-size: var(--fs-meta); line-height: var(--lh-meta); }
.rating__row { display: flex; align-items: center; gap: 4px 10px; flex-wrap: wrap; }
/* 5 × 48px = 240px, vừa khung 296px ở màn 360px. Chữ mô tả xuống dòng khi chữ to hoặc khung hẹp. */
.rating__stars { display: flex; flex-wrap: wrap; margin-inline-start: -10px; }
.rating__star {
  display: grid; place-items: center;
  inline-size: 48px; block-size: 48px; cursor: pointer;
  color: var(--star-empty);
  border-radius: var(--r-md);
}
.rating__glyph { display: grid; }
.rating__glyph > * { grid-area: 1 / 1; }
.rating__fill { color: var(--star-fill); }
.rating__star.is-on .rating__line { color: var(--star-stroke); }
@media (hover: hover) { .rating__star:hover { background: var(--interactive-hover); } }
.rating__star:active { background: var(--interactive-pressed); }
.rating__star:has(input:focus-visible) { outline: 3px solid var(--brand-red-ui); outline-offset: -2px; }
/* Khung hẹp hoặc chữ to: chữ mô tả luôn nằm dưới hàng sao, để mọi tiêu chí trên một màn xếp giống nhau. */
@container rating (inline-size < 21rem) {
  .rating__word { flex-basis: 100%; }
}
@media (forced-colors: active) {
  .rating__star.is-on .rating__fill { color: CanvasText; }
}
.rating__word { font-size: var(--fs-label); font-weight: 500; color: var(--text-2); line-height: var(--lh-label); }
.rating__word.is-empty { color: var(--text-3); font-weight: 500; }
.rating[aria-invalid='true'] .rating__word { color: var(--rejected-text); }
</style>
