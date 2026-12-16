<script setup>
// Chip lọc: chọn một nhóm để xem danh sách tương ứng, thay cho nhiều mục xếp chồng phải cuộn dài.
// Không kèm số đếm trên chip (quy tắc DESIGN.md); số đặt ở dòng meta bên dưới. alert: chấm đỏ kèm câu cho trình đọc màn hình.
import { useId } from 'vue'
import AlertText from '@/components/AlertText.vue'

const model = defineModel({ type: String, required: true })
defineProps({
  options: { type: Array, required: true }, // [{ value, label, alert? }]
  legend: { type: String, required: true },
})
const name = useId()
</script>

<template>
  <!-- Phần đang mở đã hiện nội dung cần xử lý, nên chỉ đánh dấu cảnh báo trên các phần chưa mở. -->
  <fieldset class="chips-field">
    <legend class="visually-hidden">{{ legend }}</legend>
    <!-- Từ 3 chip có thể xuống hàng: chips--balance để chip lẻ ở hàng cuối không giãn hết chiều ngang. -->
    <div class="chips-box">
      <div class="chips" :class="{ 'chips--balance': options.length >= 3 }">
        <label v-for="o in options" :key="o.value" class="fchip">
          <input v-model="model" type="radio" :name="name" :value="o.value" />
          <span><AlertText :text="o.label" :alert="o.value === model ? undefined : o.alert" /></span>
        </label>
      </div>
    </div>
  </fieldset>
</template>
