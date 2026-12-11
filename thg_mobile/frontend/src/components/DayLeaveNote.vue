<script setup>
// Ghi chú về nghỉ nửa ngày, đơn nghỉ đang chờ, và Attendance "Half Day" không có đơn, cho một ngày trên bảng công.
// Dùng ở chi tiết ngày (Chấm công) và Trang chủ. Trạng thái nói bằng chữ, màu khung chỉ để nhóm thông tin.
import { computed } from 'vue'
import { Info, CircleAlert } from '@/lib/icons.js'
import { HALF_SESSIONS, halfFrame } from '@/lib/attendance.js'

const props = defineProps({
  day: { type: Object, required: true },
  today: { type: Boolean, default: false }, // câu viết cho "hôm nay" ở Trang chủ
})

const sessionText = (s) => (HALF_SESSIONS[s] ? `nghỉ ${HALF_SESSIONS[s].label.toLowerCase()} (${halfFrame(s)})` : 'nghỉ nửa ngày')
const other = (s) => (s === 'am' ? 'buổi chiều' : s === 'pm' ? 'buổi sáng' : 'buổi còn lại')

const half = computed(() => {
  const h = props.day.half
  if (!h) return ''
  const who = props.today ? 'Hôm nay bạn' : 'Ngày này bạn'
  if (!h.session) return `${who} nghỉ nửa ngày, đơn đã duyệt nhưng chưa ghi buổi sáng hay chiều. Ngày này không tính đi muộn, về sớm. Cần ghi rõ buổi thì liên hệ Phòng Nhân sự.`
  return `${who} ${sessionText(h.session)}, đơn đã duyệt. Giờ nghỉ được miễn khi kiểm tra chấm công. Cách tính giờ ${other(h.session)} chưa được chốt, nên ngày này chưa tính đi muộn, về sớm và chưa trừ vào quỹ.`
})
const pending = computed(() => {
  const p = props.day.pendingLeave
  if (!p) return ''
  const what = p.kind === 'full' ? 'nghỉ cả ngày' : sessionText(p.session)
  return `Đơn ${what} đang chờ duyệt. Giờ ${props.today ? 'hôm nay' : 'ngày này'} vẫn tính như ngày làm đủ cho tới khi đơn được duyệt.`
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
    <span>Bảng công trên Frappe HR ghi nửa ngày, nhưng không có đơn nghỉ nửa ngày đã duyệt cho ngày này. Giờ được tính như ngày làm đủ. Nếu bạn đã nghỉ có phép, liên hệ Phòng Nhân sự.</span>
  </p>
</template>
