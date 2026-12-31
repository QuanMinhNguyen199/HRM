<script setup>
// Ghi chú về nghỉ nửa ngày, đơn nghỉ đang chờ, và Attendance "Half Day" không có đơn, cho một ngày trên bảng công.
// Dùng ở chi tiết ngày (Chấm công) và Trang chủ. Trạng thái nói bằng chữ, màu khung chỉ để nhóm thông tin.
import { computed } from 'vue'
import { Info, CircleAlert } from '@/lib/icons.js'
import { HALF_SESSIONS, halfFrame } from '@/lib/attendance.js'

const props = defineProps({
  day: { type: Object, required: true },
  today: { type: Boolean, default: false }, // giữ cho chỗ gọi ở Trang chủ; câu chữ không còn khác nhau
})

const sessionText = (s) => (HALF_SESSIONS[s] ? `Nghỉ ${HALF_SESSIONS[s].label.toLowerCase()} ${halfFrame(s)}` : 'Nghỉ nửa ngày')

const half = computed(() => {
  const h = props.day.half
  if (!h) return ''
  // Cách tính giờ buổi còn lại chưa chốt: chưa tính muộn/sớm, chưa trừ quỹ (PRODUCT.md mục 9).
  if (!h.session) return 'Nghỉ nửa ngày, đơn đã duyệt nhưng chưa ghi buổi. Không tính đi muộn, về sớm.'
  return `${sessionText(h.session)}, đơn đã duyệt. Không tính đi muộn, về sớm.`
})
const pending = computed(() => {
  const p = props.day.pendingLeave
  if (!p) return ''
  const what = p.kind === 'full' ? 'nghỉ cả ngày' : sessionText(p.session).toLowerCase()
  return `Đơn ${what} đang chờ duyệt. Giờ vẫn tính như ngày làm đủ.`
})
</script>

<template>
  <p v-if="half" class="notice notice--info dln">
    <Info :size="18" aria-hidden="true" /><span>{{ half }}</span>
  </p>
  <p v-if="pending" class="notice notice--warn dln">
    <CircleAlert :size="18" aria-hidden="true" /><span>{{ pending }}</span>
  </p>
  <p v-if="day.halfMark" class="notice notice--info dln">
    <Info :size="18" aria-hidden="true" />
    <span>Bảng công ghi nửa ngày nhưng chưa có đơn nghỉ đã duyệt. Giờ tính như ngày làm đủ.</span>
  </p>
</template>
