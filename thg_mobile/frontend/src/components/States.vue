<script setup>
// Trạng thái rỗng, lỗi và đang tải dùng chung.
import { CircleAlert, WifiOff } from '@/lib/icons.js'

defineProps({
  kind: { type: String, default: 'empty' }, // empty | error | loading
  title: { type: String, default: '' },
  text: { type: String, default: '' },
  error: { type: [Object, Error, null], default: null },
  icon: { type: [Object, Function], default: null },
  rows: { type: Number, default: 4 },
})
defineEmits(['retry'])
</script>

<template>
  <div v-if="kind === 'loading'" class="group" aria-busy="true" aria-label="Đang tải">
    <div v-for="i in rows" :key="i" class="row">
      <span class="skeleton" style="inline-size: 36px; block-size: 36px; border-radius: 10px; flex: none" />
      <span style="flex: 1; display: grid; gap: 8px">
        <span class="skeleton" :style="{ inlineSize: `${70 - (i % 3) * 12}%`, blockSize: '14px' }" />
        <span class="skeleton" :style="{ inlineSize: `${45 + (i % 2) * 15}%`, blockSize: '12px' }" />
      </span>
    </div>
  </div>

  <div v-else-if="kind === 'error'" class="state" role="alert">
    <component :is="error?.name === 'NetworkError' ? WifiOff : CircleAlert" :size="28" class="state__icon state__icon--error" aria-hidden="true" />
    <p class="state__title">{{ error?.name === 'NetworkError' ? 'Không có kết nối mạng' : title || 'Không tải được dữ liệu' }}</p>
    <p class="state__text">{{ error?.name === 'NetworkError' ? 'Kiểm tra mạng rồi thử lại.' : error?.message || text || 'Thử lại sau ít phút.' }}</p>
    <button type="button" class="btn btn--secondary btn--sm" @click="$emit('retry')">Thử lại</button>
  </div>

  <div v-else class="state">
    <component :is="icon" v-if="icon" :size="28" class="state__icon" aria-hidden="true" />
    <p class="state__title">{{ title }}</p>
    <p v-if="text" class="state__text">{{ text }}</p>
    <slot />
  </div>
</template>

<style scoped>
.state {
  display: grid; justify-items: center; gap: 6px; text-align: center;
  padding: 32px 20px; box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-lg);
}
.state__icon { color: var(--text-3); margin-block-end: 4px; }
.state__icon--error { color: var(--rejected-text); }
.state__title { font-weight: 600; }
.state__text { color: var(--text-2); font-size: var(--fs-secondary); max-inline-size: 34ch; line-height: var(--lh-secondary); }
.state :deep(.btn) { margin-block-start: 10px; }
</style>
