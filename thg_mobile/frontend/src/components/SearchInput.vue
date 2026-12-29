<script setup>
// Ô tìm kiếm: kính lúp bên trái, nút xóa 48px bên phải khi có chữ (thay dấu x nhỏ của trình duyệt).
// Nhãn <label for> do màn gọi đặt.
import { ref } from 'vue'
import { MagnifyingGlass, X } from '@/lib/icons.js'

defineOptions({ inheritAttrs: false })
const model = defineModel({ type: String, required: true })
const el = ref(null)
function clear() {
  model.value = ''
  el.value.focus()
}
</script>

<template>
  <div class="search">
    <MagnifyingGlass :size="20" class="search__icon" aria-hidden="true" />
    <input ref="el" v-model="model" type="search" class="input search__input" autocomplete="off" enterkeyhint="search" v-bind="$attrs" />
    <button v-if="model" type="button" class="icon-btn icon-btn--plain search__clear" aria-label="Xóa từ khóa" @click="clear"><X :size="18" aria-hidden="true" /></button>
  </div>
</template>

<style scoped>
.search { position: relative; }
.search__icon { position: absolute; inset-inline-start: 14px; inset-block-start: 50%; translate: 0 -50%; color: var(--text-3); pointer-events: none; }
.search__input { padding-inline: 44px 48px; }
.search__input::-webkit-search-cancel-button { appearance: none; }
.search__clear { position: absolute; inset-inline-end: 2px; inset-block-start: 50%; translate: 0 -50%; color: var(--text-2); }
</style>
