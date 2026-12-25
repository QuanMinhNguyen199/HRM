// File Excel chấm công của một kỳ lương (Phòng Nhân sự, Quản lý → Chấm công công ty). Người dùng chốt 25/12/2026:
// giờ vào – ra của mọi nhân viên, từ đầu kỳ (ngày 25 tháng trước) tới ngày mới nhất; sang kỳ mới thì bắt đầu lại.
//   Bảng chấm công: mỗi người một dòng, mỗi ngày một ô (giờ vào ở trên, giờ ra ở dưới), cuối dòng là tổng hợp quỹ.
//   Thứ Bảy tự ghi làm từ xa, Chủ nhật ghi nghỉ; có người chấm công cuối tuần thì hiện giờ.
//   Chi tiết: mỗi người mỗi ngày một dòng, giờ là số để lọc và tính, kèm tình trạng và ghi chú bằng chữ.
// Màu: đỏ nhạt = ngày đi muộn hoặc về sớm; vàng = người vượt quỹ của kỳ; xám = cuối tuần, ngày lễ, trước ngày vào làm.
// Dữ liệu lấy từ api.getAttendanceExport, giống nhau ở bản minh họa và Frappe.
import { buildXlsx, saveFile, STYLE } from './xlsx.js'
import { halfOff } from './attendance.js'
import { addDays, pd, todayStr } from './dates.js'

const WEEKDAY = ['', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật']
const WD_SHORT = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const dmy = (ymd) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}/${ymd.slice(0, 4)}`
const num = (n) => (n ? n : '') // 0 để trống cho dễ nhìn; Excel vẫn cộng đúng
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// "2 giờ", "1 giờ 05 phút", "45 phút": dùng trong câu giải thích ở đầu sheet.
function durText(min) {
  const h = Math.floor(min / 60)
  const m = min % 60
  return h && m ? `${h} giờ ${String(m).padStart(2, '0')} phút` : h ? `${h} giờ` : `${m} phút`
}
const flagged = (d) => !!(d.lateMinutes || d.earlyMinutes)
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1)

// Lý do một ngày không có đủ giờ vào – ra. '' khi ngày làm bình thường.
function dayLabel(d) {
  if (d.status === 'leave') return 'Nghỉ phép'
  if (d.status === 'wfh') return 'Làm từ xa'
  if (d.status === 'holiday') return 'Nghỉ lễ'
  if (d.status === 'off') return 'Nghỉ'
  if (d.status === 'weekend') return ''
  if (d.half) return halfOff(d.half.session)
  if (d.excused === 'duty') return 'Công tác'
  if (!d.in && !d.out) return d.status === 'present' ? 'Có mặt' : 'Chưa chấm'
  return ''
}
// Chữ trong ô ngày: giờ vào, giờ ra, rồi lý do; mỗi phần một dòng.
export function dayLines(d) {
  const lines = []
  if (d.in || d.out) {
    lines.push(d.in ?? 'thiếu vào')
    if (d.out) lines.push(d.out)
    else if (d.missingOut) lines.push('thiếu ra')
  }
  const label = dayLabel(d)
  if (label) lines.push(d.half && !d.half.session ? 'Nửa ngày' : label) // vừa một dòng trong ô
  return lines
}

function statusOf(d) {
  const parts = []
  const label = dayLabel(d)
  if (label) parts.push(label)
  if (d.status === 'weekend') parts.push('Chấm công cuối tuần')
  if (d.lateMinutes) parts.push('đi muộn')
  if (d.earlyMinutes) parts.push('về sớm')
  if (!d.in && d.out) parts.push('thiếu giờ vào')
  if (d.missingOut) parts.push('thiếu giờ ra')
  else if (d.in && !d.out && d.date === todayStr()) parts.push('chưa chấm ra')
  return parts.length ? upper(parts.join(', ')) : 'Đủ giờ'
}
function noteOf(d) {
  const parts = []
  if (d.pendingLeave) parts.push('Có đơn nghỉ đang chờ duyệt')
  if (d.pendingFix) parts.push('Có đơn sửa giờ đang chờ duyệt')
  if (d.halfMark) parts.push('Bảng công ghi nửa ngày, chưa có đơn')
  if (d.adjusted) parts.push(`Phòng Nhân sự đã sửa giờ${d.adjusted.reason ? `: ${d.adjusted.reason}` : ''}`)
  return parts.join('; ')
}

export function attendanceSheets(data) {
  const month = `${data.month.slice(5, 7)}/${data.month.slice(0, 4)}`
  const scope = data.department || 'Tất cả bộ phận'
  const quota = durText(data.allowance)
  const days = []
  for (let d = data.from; d <= data.until; d = addDays(d, 1)) days.push(d)
  const people = [...data.people].sort((a, b) => String(a.employee.id).localeCompare(String(b.employee.id), 'vi'))
  const isOff = (d) => pd(d).dayOfWeek > 5
  const head = (title) => [
    [{ v: `${title} – kỳ lương tháng ${month}`, s: STYLE.title }],
    [{ v: `Bộ phận: ${scope}. Từ ngày ${dmy(data.from)} đến ngày ${dmy(data.until)}.`, s: STYLE.meta }],
    [{ v: '', s: STYLE.markLate }, { v: 'Đi muộn hoặc về sớm.', s: STYLE.meta }],
    [{ v: '', s: STYLE.markOver }, { v: `Vượt quỹ: tổng thời gian đi muộn và về sớm trong kỳ quá ${quota}. Ngày thiếu giờ ra chưa trừ vào quỹ.`, s: STYLE.meta }],
  ]

  // Sheet 1: mỗi người một dòng, mỗi ngày một ô.
  const grid = head('Bảng chấm công')
  const H = { s: STYLE.boxHeader }
  grid.push([
    ...['STT', 'Mã nhân viên', 'Họ tên', 'Bộ phận'].map((v) => ({ v, ...H })),
    ...days.map((d) => ({ v: `${WD_SHORT[pd(d).dayOfWeek]}\n${dmy(d).slice(0, 5)}`, ...H })),
    ...['Đi muộn (lần)', 'Về sớm (lần)', 'Thiếu giờ ra (ngày)', 'Tổng muộn + sớm', 'Quỹ còn lại', 'Vượt quỹ'].map((v) => ({ v, ...H })),
  ])
  const gridHeader = grid.length
  const heights = { [gridHeader]: 33 }
  const wide = new Set() // thứ Bảy, và Chủ nhật có người chấm công, thì cột rộng như ngày thường
  people.forEach((r, i) => {
    const byDate = new Map(r.days.map((d) => [d.date, d]))
    const who = r.over ? STYLE.cellOver : STYLE.cell
    let lines = 2
    grid.push([
      { v: i + 1, s: who }, { v: r.employee.id, s: who }, { v: r.employee.name, s: who }, { v: r.employee.department ?? '', s: STYLE.cell },
      ...days.map((date) => {
        const d = byDate.get(date)
        if (!d) return { v: '', s: STYLE.dayOff }
        const text = dayLines(d)
        lines = Math.max(lines, text.length)
        if (isOff(date) && text.length && d.status !== 'off') wide.add(date)
        return { v: text.join('\n'), s: flagged(d) ? STYLE.dayLate : isOff(date) || d.status === 'holiday' ? STYLE.dayOff : STYLE.day }
      }),
      ...[r.lateDays, r.earlyDays, r.incompleteDays].map((n) => ({ v: num(n), s: STYLE.cellNum })),
      { v: num(r.total), t: r.total ? 'duration' : undefined, s: STYLE.cellDur },
      { v: r.left, t: 'duration', s: STYLE.cellDur },
      { v: num(r.over), t: r.over ? 'duration' : undefined, s: r.over ? STYLE.cellDurOver : STYLE.cellDur },
    ])
    heights[grid.length] = 15 * lines + 3
  })

  // Sheet 2: mỗi người mỗi ngày một dòng, cùng thứ tự người với sheet 1. Giờ đi muộn, về sớm tô đúng ô giờ đó.
  const det = head('Chi tiết từng ngày')
  det.push(['Mã nhân viên', 'Họ tên', 'Bộ phận', '>Ngày', 'Thứ', '>Giờ vào', '>Giờ ra', 'Tình trạng', '>Thời gian muộn + sớm', 'Ghi chú']
    .map((v) => (v.startsWith('>') ? { v: v.slice(1), s: STYLE.headerEnd } : { v, s: STYLE.header })))
  const detHeader = det.length
  for (const r of people) {
    const who = r.over ? STYLE.markOver : STYLE.normal
    for (const d of r.days) {
      const short = (d.lateMinutes || 0) + (d.earlyMinutes || 0)
      det.push([
        { v: r.employee.id, s: who }, { v: r.employee.name, s: who }, r.employee.department ?? '',
        { v: d.date, t: 'date' }, WEEKDAY[pd(d.date).dayOfWeek],
        d.in ? { v: d.in, t: 'time', s: d.lateMinutes ? STYLE.markTime : STYLE.time } : '',
        d.out ? { v: d.out, t: 'time', s: d.earlyMinutes ? STYLE.markTime : STYLE.time } : '',
        { v: statusOf(d), s: flagged(d) ? STYLE.markLate : STYLE.normal },
        short ? { v: short, t: 'duration' } : '', noteOf(d),
      ])
    }
  }

  return [
    { name: 'Bảng chấm công', cols: [6, 15, 24, 22, ...days.map((d) => (isOff(d) && !wide.has(d) ? 6 : 10.5)), 9, 9, 12, 16, 16, 16],
      rows: grid, freeze: { rows: gridHeader, cols: 3 }, heights },
    { name: 'Chi tiết', cols: [15, 24, 24, 12, 10, 10, 10, 26, 18, 46], rows: det,
      header: det.length > detHeader ? detHeader : 0, heights: { [detHeader]: 33 } },
  ]
}

export const exportFileName = (data) =>
  `cham-cong-ky-${data.month}${data.department ? `-${slug(data.department)}` : ''}.xlsx`

export async function downloadAttendanceExport(data) {
  return saveFile(buildXlsx(attendanceSheets(data)), exportFileName(data))
}
