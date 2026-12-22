// Đọc giờ do người dùng gõ tay thành "HH:MM" 24 giờ, tự đoán sáng hay chiều.
// Nhận: "830", "0830", "8:30", "8.30", "8,30", "8h30", "8h", "17:30", "5:30 ch", "5:30pm".
// Quy tắc đoán khi không ghi sáng/chiều và giờ từ 1 đến 11:
//  - Giờ 1–6 là buổi chiều (không ai vào hay ra lúc 1–6 giờ sáng ở giờ hành chính).
//  - Có mốc `after` (giờ ra, so với giờ vào): giờ sáng nếu sau mốc, không thì cộng 12.
//  - Còn lại là buổi sáng. 12 giờ là 12 giờ trưa; 0 và 13–23 giữ nguyên.
// Lỗi chung khi chữ gõ trong ô giờ (TimeInput) không đọc được.
export const BAD_TIME = 'Chưa hiểu giờ này. Gõ số như 830, 8:30 hoặc 17:30.'

const AM = /\s*(a\.?m\.?|sa|sáng|sang)$/
const PM = /\s*(p\.?m\.?|ch|chiều|chieu|tối|toi)$/
const SEP = /^(\d{1,2})\s*(?:[:.,h]|giờ|gio)\s*(\d{2})?\s*(?:p|ph|phút|phut)?$/

const pad = (n) => String(n).padStart(2, '0')
const toMin = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number)
  return h * 60 + m
}

/** @returns {{ value: string, guessed?: boolean } | { error: true }} value '' khi ô trống. */
export function parseClock(raw, { after = '' } = {}) {
  let s = String(raw ?? '').trim().toLowerCase()
  if (!s) return { value: '' }
  let mer = null
  if (AM.test(s)) { mer = 'am'; s = s.replace(AM, '') }
  else if (PM.test(s)) { mer = 'pm'; s = s.replace(PM, '') }

  let h, m
  const sep = s.match(SEP)
  if (sep) { h = +sep[1]; m = sep[2] ? +sep[2] : 0 }
  else if (/^\d{1,4}$/.test(s)) {
    if (s.length <= 2) { h = +s; m = 0 }
    else { h = +s.slice(0, s.length - 2); m = +s.slice(-2) }
  } else return { error: true }
  if (h > 23 || m > 59) return { error: true }

  let guessed = false
  if (mer === 'am') {
    if (h > 12) return { error: true }
    if (h === 12) h = 0
  } else if (mer === 'pm') {
    if (h < 12) h += 12
  } else if (h >= 1 && h <= 11) {
    const am = h * 60 + m
    const pm = h <= 6 || (/^\d{2}:\d{2}$/.test(after) && am <= toMin(after))
    if (pm) { h += 12; guessed = true }
  }
  return { value: `${pad(h)}:${pad(m)}`, guessed }
}

/** Gõ đủ để hiểu chưa (để cập nhật xem trước ngay khi gõ, không đợi rời ô). */
export function looksComplete(raw) {
  const s = String(raw ?? '').trim().toLowerCase().replace(AM, '').replace(PM, '')
  return /^\d{3,4}$/.test(s) || /^\d{1,2}\s*(?:[:.,h]|giờ|gio)\s*\d{2}$/.test(s)
}
