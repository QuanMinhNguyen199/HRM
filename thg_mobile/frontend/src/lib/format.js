const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })
const nf1 = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export const fmtNumber = (n) => (n == null ? '—' : nf.format(n))
export const fmtScore = (n) => (n == null ? '—' : nf1.format(n))

export function fmtDuration(minutes) {
  if (!minutes) return '0 giờ'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (!h) return `${m} phút`
  if (!m) return `${h} giờ`
  return `${h} giờ ${m} phút`
}

export function initials(name = '') {
  const parts = name.trim().split(/\s+/)
  const last = parts.at(-1) ?? ''
  const prev = parts.length > 1 ? parts.at(-2) : ''
  return ((prev[0] ?? '') + (last[0] ?? '')).toUpperCase()
}

export function firstName(name = '') {
  return name.trim().split(/\s+/).at(-1) ?? name
}
