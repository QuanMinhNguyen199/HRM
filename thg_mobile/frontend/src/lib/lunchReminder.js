import { pd } from '@/lib/dates.js'

export const LUNCH_REMINDER_TITLE = 'Cơm trưa sắp chốt'
export const lunchReminderBody = (cutoff) => `Nếu cần đổi lựa chọn cơm trưa hôm nay, hãy cập nhật trước ${cutoff}.`
export function lunchReminderDue(date, minute, cutoff, reason = null) {
  const [hour, min] = cutoff.split(':').map(Number)
  const lock = hour * 60 + min
  return pd(date).dayOfWeek <= 5 && !reason && minute >= lock - 20 && minute < lock
}
