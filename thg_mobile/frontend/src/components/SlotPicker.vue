<script setup>
// Chọn lịch hẹn theo mốc 30 phút (người dùng 15/12/2026), dùng cho phỏng vấn ứng viên và phỏng vấn nghỉ việc.
// Hai ô: ngày (không chọn được ngày đã qua) và giờ (08:00–17:30, mỗi mốc 30 phút, trừ giờ nghỉ trưa). Chọn hôm nay thì chỉ còn
// các mốc sau giờ hiện tại, nên không chọn được giờ đã qua. Thay cho ô datetime-local: ô đó cho chọn từng phút và
// không khóa giờ đã qua trong ngày.
// Mốc giờ và giờ nghỉ trưa ở lib/slots.js.
// v-model giữ "YYYY-MM-DDTHH:MM" hoặc '' khi chưa đủ ngày và giờ. id gắn vào ô ngày; ô giờ là `${id}-time`.
import { computed, ref, watch } from 'vue'
import DateInput from '@/components/DateInput.vue'
import { nowLocalInput, todayStr } from '@/lib/dates.js'
import { INTERVIEW_SLOTS as SLOTS } from '@/lib/slots.js'

const model = defineModel({ type: String, default: '' })
const props = defineProps({
  id: { type: String, required: true },
  invalid: { type: Boolean, default: false },
  describedby: { type: String, default: undefined },
})

const date = ref('')
const time = ref('')
watch(model, (v) => {
  date.value = v ? v.slice(0, 10) : date.value
  time.value = v ? v.slice(11, 16) : ''
}, { immediate: true })

const today = todayStr()
// Hôm nay: chỉ các mốc sau thời điểm hiện tại.
const slots = computed(() => (date.value === today ? SLOTS.filter((s) => s > nowLocalInput().slice(11, 16)) : SLOTS))
// Ô giờ chọn được ngay cả khi chưa chọn ngày (theo mẫu 24/12/2026); trống thì hiện --:-- như ô giờ thường.
const placeholder = computed(() => (slots.value.length ? '--:--' : 'Hôm nay đã hết giờ hẹn'))

watch([date, time], ([d, t]) => {
  if (t && !slots.value.includes(t)) time.value = ''
  const v = d && time.value ? `${d}T${time.value}` : ''
  if (v !== model.value) model.value = v
})
</script>

<template>
  <div class="field-row slot">
    <div class="field">
      <!-- Nhãn Ngày, Giờ chỉ cho trình đọc màn hình (24/12/2026): tiêu đề nhóm "Thời gian" ở ngoài đã đủ nghĩa. -->
      <label class="visually-hidden" :for="id">Ngày</label>
      <DateInput :id="id" v-model="date" type="date" :min="today" required :aria-invalid="(invalid && !date) || undefined" :aria-describedby="describedby" />
    </div>
    <div class="field">
      <label class="visually-hidden" :for="`${id}-time`">Giờ</label>
      <select :id="`${id}-time`" v-model="time" class="select num" required :disabled="!slots.length" :aria-invalid="(invalid && !time) || undefined" :aria-describedby="describedby">
        <option value="" disabled>{{ placeholder }}</option>
        <option v-for="s in slots" :key="s" :value="s">{{ s }}</option>
      </select>
    </div>
  </div>
</template>

<style scoped>
.slot { align-items: start; }
</style>
