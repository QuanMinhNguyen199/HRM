// Quy tắc giờ công của THG (chốt ngày 11/12/2026):
// - Làm 8 tiếng, nghỉ trưa 1,5 tiếng (tự trừ, không cần chấm) nên cần có mặt 9,5 tiếng kể từ giờ vào.
// - Giờ vào tính sớm nhất từ 08:00. Vào 08:00 thì đủ công lúc 17:30, vào 09:00 thì 18:30.
// - Vào sau 09:00 là chấm công muộn. Giờ ra muộn nhất cần có là 18:30; làm thêm không được cộng.
// - Mỗi tháng có quỹ 2 giờ cho phần thiếu do vào muộn hoặc về sớm khi chưa đủ 8 tiếng. Dùng hết thì phần thiếu
//   sau đó bị phạt theo quy định công ty (app chỉ báo, không tính tiền phạt).
// Server tính lại đúng quy tắc này trong api.py (_work_day).
export const LATE_ALLOWANCE_MIN = 120
export const DAY_START = 8 * 60
export const LATE_AFTER = 9 * 60
export const LUNCH_MIN = 90
export const WORK_MIN = 8 * 60

const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
const toHhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

// Một ngày làm việc tại văn phòng. inTime/outTime dạng 'HH:MM' hoặc null.
// Trả: giờ cần ra để đủ công, số phút vào muộn, về sớm, và phần thiếu trừ vào quỹ (= muộn + sớm).
export function workDay(inTime, outTime) {
  if (!inTime) return { requiredOut: null, late: 0, early: 0, short: 0 }
  const start = Math.max(toMin(inTime), DAY_START)
  const late = Math.max(0, start - LATE_AFTER)
  const requiredEnd = Math.min(start, LATE_AFTER) + WORK_MIN + LUNCH_MIN
  if (!outTime) return { requiredOut: toHhmm(requiredEnd), late, early: 0, short: late }
  const early = Math.max(0, requiredEnd - toMin(outTime))
  return { requiredOut: toHhmm(requiredEnd), late, early, short: late + early }
}
