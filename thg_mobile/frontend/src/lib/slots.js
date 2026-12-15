// Mốc giờ hẹn phỏng vấn (ứng viên và nghỉ việc), người dùng chốt 15/12/2026: mỗi buổi 30 phút, buổi đầu 08:00,
// buổi cuối 17:30, bỏ giờ nghỉ trưa 12:00–13:30 (không có buổi 12:00, 12:30, 13:00). Server kiểm tra giống vậy
// trong api.py (_parse_interview). Khung giờ làm là giả định theo giờ vào 8:00–9:00 của THG.
export const LUNCH = ['12:00', '13:30'] // [bắt đầu, kết thúc)
export const INTERVIEW_SLOTS = Array.from({ length: 20 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)
  .filter((t) => t < LUNCH[0] || t >= LUNCH[1])
export const isInterviewSlot = (hhmm) => INTERVIEW_SLOTS.includes(hhmm)
export const SLOT_HINT = 'Mỗi buổi 30 phút, từ 08:00 đến 17:30, trừ giờ nghỉ trưa 12:00–13:30.'
