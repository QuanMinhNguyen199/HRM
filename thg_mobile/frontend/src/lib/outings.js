import { TZ } from '@/lib/dates.js'

export const OUTING_KINDS = { personal: 'Việc riêng', business: 'Đi họp, việc công ty' }
export const OUTING_REVIEW = { recorded: 'Đã ghi nhận', pending: 'Chờ xác nhận', approved: 'Đã xác nhận', rejected: 'Chưa được xác nhận' }
export const OUTING_LIMIT_SECONDS = 20 * 60
export function outingSeconds(row, now) {
  return Math.max(0, Math.floor((outingInstant(row.end || now).epochMilliseconds - outingInstant(row.start).epochMilliseconds) / 1000))
}
export function formatOutingSeconds(total) {
  const pad = (n) => String(n).padStart(2, '0')
  const hours = Math.floor(total / 3600), minutes = Math.floor(total / 60) % 60
  return `${hours ? `${pad(hours)}:` : ''}${pad(minutes)}:${pad(total % 60)}`
}
export function personalOutingTime(date, timeIn, timeOut, rows, now) {
  if (!timeIn) return { seconds: 0, minutes: 0 }
  const ms = (value) => Math.floor(outingInstant(value).epochMilliseconds / 1000) * 1000
  const dayEnd = `${globalThis.Temporal.PlainDate.from(date).add({ days: 1 })}T00:00:00`
  const lower = ms(`${date}T${timeIn < '08:00' ? '08:00' : timeIn}:00`)
  const upper = Math.min(ms(dayEnd), ms(timeOut ? `${date}T${timeOut}:00` : now))
  const windows = [[lower, Math.min(upper, ms(`${date}T12:00:00`))], [Math.max(lower, ms(`${date}T13:30:00`)), upper]]
  const spans = []
  for (const row of rows ?? []) {
    if (row.kind !== 'personal' || (row.source !== 'live' && !(row.review === 'approved' || (!row.source && row.review === 'recorded')))) continue
    const start = ms(row.start)
    if (!row.end && (outingLocal(row.start).slice(0, 10) !== date || outingLocal(now).slice(0, 10) !== date)) continue
    const end = ms(row.end || now)
    for (const [left, right] of windows) {
      const a = Math.max(start, left), b = Math.min(end, right)
      if (b > a) spans.push([a, b])
    }
  }
  const merged = []
  for (const [a, b] of spans.sort((x, y) => x[0] - y[0])) {
    const previous = merged.at(-1)
    if (previous && a <= previous[1]) previous[1] = Math.max(previous[1], b)
    else merged.push([a, b])
  }
  const seconds = merged.reduce((n, [a, b]) => n + (b - a) / 1000, 0)
  return { seconds, minutes: Math.ceil(seconds / 60) }
}
// Wall-clock values from Frappe are site local (THG: Asia/Ho_Chi_Minh).
export function outingInstant(value) {
  const t = globalThis.Temporal
  return /Z$|[+-]\d\d:\d\d$/.test(value)
    ? t.Instant.from(value)
    : t.PlainDateTime.from(value.replace(' ', 'T')).toZonedDateTime(TZ).toInstant()
}
export const outingNow = () => globalThis.Temporal.Now.zonedDateTimeISO(TZ).toPlainDateTime().toString({ smallestUnit: 'minute' })
export const outingLocal = (value) => value ? outingInstant(value).toZonedDateTimeISO(TZ).toPlainDateTime().toString({ smallestUnit: 'minute' }) : ''
export function outingDuration(row, now = globalThis.Temporal.Now.instant().toString()) {
  return Math.max(0, Math.floor((outingInstant(row.end || now).epochMilliseconds - outingInstant(row.start).epochMilliseconds) / 60000))
}
export function validateOutingTimes(start, end, now = outingNow()) {
  if (!start || !end) throw new Error('Nhập đủ giờ ra và giờ quay lại.')
  const a = outingInstant(start).epochMilliseconds, b = outingInstant(end).epochMilliseconds
  if (b <= a) throw new Error('Giờ quay lại phải sau giờ ra.')
  if (b > outingInstant(now).epochMilliseconds) throw new Error('Giờ quay lại không được ở tương lai.')
  const cutoff = globalThis.Temporal.PlainDate.from(outingLocal(now).slice(0, 10)).subtract({ days: 31 }).toPlainDateTime().toZonedDateTime(TZ).toInstant().epochMilliseconds
  if (a < cutoff) throw new Error('Chỉ bổ sung hoặc sửa lượt trong 31 ngày gần nhất.')
}
