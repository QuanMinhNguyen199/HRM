<script setup>
// Dòng file đã chọn trong form (CV, giấy chứng nhận): tên, dung lượng và nút X để bỏ. Muốn đổi file thì bỏ rồi chọn lại,
// không có nút Đổi riêng (người dùng chốt 28/12/2026). `id` gắn vào nút X để form đưa focus tới khi có lỗi.
import { FileText, X } from '@/lib/icons.js'

defineProps({ id: { type: String, required: true }, name: { type: String, required: true }, size: { type: String, default: '' }, describedby: { type: String, default: undefined } })
defineEmits(['remove'])
</script>

<template>
  <div class="file">
    <FileText :size="22" aria-hidden="true" class="file__icon" />
    <span class="file__text">
      <span class="file__name">{{ name }}</span>
      <span class="meta num">{{ size }}</span>
    </span>
    <button :id="id" type="button" class="icon-btn icon-btn--plain" :aria-label="`Bỏ file ${name}`" :title="`Bỏ file ${name}`" :aria-describedby="describedby" @click="$emit('remove')">
      <X :size="20" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.file { display: flex; gap: 12px; align-items: center; padding: 8px 4px 8px 12px; border-radius: var(--r-md); background: var(--surface-2); }
.file__icon { flex: none; color: var(--text-2); }
.file__text { flex: 1; display: grid; min-inline-size: 0; }
.file__name { font-weight: 600; overflow-wrap: anywhere; }
</style>
