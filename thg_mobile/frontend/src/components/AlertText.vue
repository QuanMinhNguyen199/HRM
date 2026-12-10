<script setup>
// Chữ kèm chấm báo việc chờ người dùng (cùng màu badge trên thanh tab). Từ cuối và chấm nằm chung một khối
// không ngắt dòng, nên khi chữ phóng to chấm xuống dòng cùng từ cuối chứ không rớt một mình.
import { computed } from 'vue'

const props = defineProps({
  text: { type: String, required: true },
  alert: { type: String, default: '' }, // câu cho trình đọc màn hình; rỗng thì không hiện chấm
})
const parts = computed(() => {
  const i = props.text.lastIndexOf(' ')
  return i < 0 ? ['', props.text] : [props.text.slice(0, i + 1), props.text.slice(i + 1)]
})
</script>

<template>
  <template v-if="alert">{{ parts[0] }}<span class="alert-text__tail">{{ parts[1] }}<span class="alert-dot" aria-hidden="true"></span></span><span class="visually-hidden">, {{ alert }}</span></template>
  <template v-else>{{ text }}</template>
</template>

<style scoped>
.alert-text__tail { white-space: nowrap; }
</style>
