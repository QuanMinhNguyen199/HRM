import { pd } from '@/lib/dates.js'

export const LUNCH_REMINDER_TITLE = 'Cơm trưa sắp chốt'
export const lunchReminderBody = (cutoff) => `Đổi cơm trưa hôm nay trước ${cutoff} nếu cần`
export function lunchReminderDue(date, minute, cutoff, reason = null) {
  const [hour, min] = cutoff.split(':').map(Number)
  const lock = hour * 60 + min
  return pd(date).dayOfWeek <= 5 && !reason && minute >= lock - 20 && minute < lock
}
