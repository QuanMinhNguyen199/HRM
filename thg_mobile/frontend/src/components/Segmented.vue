<script setup>
import { useId } from 'vue'
import AlertText from '@/components/AlertText.vue'

const model = defineModel({ type: String, required: true })
defineProps({
  // [{ value, label, alert? }]. Không kèm số đếm (quy tắc DESIGN.md). alert: câu ngắn cho trình đọc màn hình
  // khi mục đó có việc chờ người dùng; mắt thường thấy một chấm đỏ cùng nghĩa với badge trên thanh tab.
  options: { type: Array, required: true },
  legend: { type: String, required: true },
})
const name = useId()
</script>

<template>
  <!-- Phần đang mở đã hiện nội dung cần xử lý, nên chỉ đánh dấu cảnh báo trên các phần chưa mở. -->
  <fieldset class="segmented-field">
    <legend class="visually-hidden">{{ legend }}</legend>
    <div class="segmented">
      <label v-for="o in options" :key="o.value">
        <input v-model="model" type="radio" :name="name" :value="o.value" />
        <span><AlertText :text="o.label" :alert="o.value === model ? undefined : o.alert" /></span>
      </label>
    </div>
  </fieldset>
</template>
