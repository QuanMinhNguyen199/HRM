<script setup>
// Ô giờ gõ tay: người dùng chỉ gõ số (830, 5:30, 17h30), app tự hiểu sáng hay chiều và hiện lại dạng 24 giờ.
// Thay cho <input type="time">: ô đó hiện AM/PM theo ngôn ngữ máy và bắt chọn buổi.
// v-model giữ "HH:MM" hoặc ''. v-model:invalid báo khi rời ô mà chữ đã gõ không đọc được.
import { ref, watch } from 'vue'
import { parseClock, looksComplete } from '@/lib/clock.js'

const props = defineProps({
  modelValue: { type: String, default: '' },
  // Mốc để đoán buổi: giờ ra gõ "5:30" khi giờ vào 08:00 thì hiểu là 17:30.
  after: { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue', 'update:invalid'])

const text = ref(props.modelValue ?? '')
let last = props.modelValue ?? ''

function push(value, invalid) {
  last = value
  if (value !== props.modelValue) emit('update:modelValue', value)
  emit('update:invalid', invalid)
}
// Giá trị đổi từ bên ngoài (mở sheet cho người khác, khôi phục nháp) thì hiện lại đúng giá trị đó.
watch(() => props.modelValue, (v) => {
  if ((v ?? '') === last) return
  last = v ?? ''
  text.value = last
  emit('update:invalid', false)
})

function onInput() {
  // Không báo lỗi khi đang gõ; chỉ cập nhật ngay khi đã đủ để hiểu, để phần xem trước đổi theo.
  if (!looksComplete(text.value)) return
  const r = parseClock(text.value, { after: props.after })
  if (!r.error) push(r.value, false)
}
function commit() {
  const r = parseClock(text.value, { after: props.after })
  if (r.error) return push('', true)
  text.value = r.value
  push(r.value, false)
}
</script>

<template>
  <input v-model="text" class="input num" type="text" inputmode="decimal" autocomplete="off"
         autocapitalize="off" spellcheck="false" maxlength="10" placeholder="--:--"
         @input="onInput" @blur="commit" @keydown.enter="commit" />
</template>
