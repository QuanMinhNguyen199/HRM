// File Excel đi muộn, về sớm, thiếu giờ ra của một tháng (Phòng Nhân sự, Quản lý → Chấm công công ty).
// Hai sheet: Tổng hợp (mỗi người một dòng) và Chi tiết (mỗi lần một dòng). Không tính ngày không có giờ vào
// (người dùng chốt 14/12/2026). Dữ liệu lấy từ api.getAttendanceExport, giống nhau ở bản minh họa và Frappe.
import { buildXlsx, saveFile, STYLE } from './xlsx.js'
import { halfOff } from './attendance.js'
import { todayStr } from './dates.js'

const WEEKDAY = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
const dmy = (ymd) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}/${ymd.slice(0, 4)}`
const weekdayOf = (ymd) => WEEKDAY[new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10))).getUTCDay()]
const num = (n) => (n ? n : '') // 0 để trống cho dễ nhìn; Excel vẫn cộng đúng
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// "2 giờ", "1 giờ 05 phút", "45 phút": dùng trong câu giải thích ở đầu sheet.
function durText(min) {
  const h = Math.floor(min / 60)
  const m = min % 60
  return h && m ? `${h} giờ ${String(m).padStart(2, '0')} phút` : h ? `${h} giờ` : `${m} phút`
}
const dur = (min) => (min ? { v: min, t: 'duration' } : '') // ô thời lượng: vẫn là số nên cộng, sắp xếp được

function problemOf(d) {
  const parts = []
  if (d.lateMinutes) parts.push('đi muộn')
  if (d.earlyMinutes) parts.push('về sớm')
  // Hôm nay chưa chấm ra là đang làm, không ghi thiếu giờ ra.
  if (!d.out) parts.push(d.date < todayStr() ? 'thiếu giờ ra' : 'chưa chấm ra')
  const text = parts.join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
function noteOf(d) {
  const parts = []
  if (d.half) parts.push(`${halfOff(d.half.session)} (đơn đã duyệt)`)
  if (d.pendingLeave) parts.push('Có đơn nghỉ đang chờ duyệt')
  if (d.halfMark) parts.push('Bảng công ghi nửa ngày, chưa có đơn')
  if (d.adjusted) parts.push(`Phòng Nhân sự đã sửa giờ${d.adjusted.reason ? `: ${d.adjusted.reason}` : ''}`)
  return parts.join('; ')
}
function statusOf(r) {
  if (r.over) return { v: 'Vượt quỹ', s: STYLE.alert }
  if (r.total) return 'Trong quỹ'
  return 'Chỉ thiếu giờ ra'
}

export function attendanceSheets(data) {
  const month = `${data.month.slice(5, 7)}/${data.month.slice(0, 4)}`
  const scope = data.department || 'Tất cả bộ phận'
  const quota = durText(data.allowance)
  const head = (title) => [
    [{ v: `${title} – kỳ lương tháng ${month}`, s: STYLE.title }],
    // Kỳ lương 25 tháng trước – 24 tháng này (quỹ đi muộn reset theo kỳ, người dùng 22/12/2026).
    [{ v: `Bộ phận: ${scope}. Kỳ từ ${dmy(data.from)}, số liệu tính đến hết ngày ${dmy(data.until)}.`, s: STYLE.meta }],
    [{ v: `Quỹ đi muộn, về sớm: mỗi người ${quota} mỗi kỳ lương (ngày 25 tháng trước tới ngày 24 tháng này), cộng chung cả đi muộn và về sớm. Vượt quỹ là phần quá ${quota}.`, s: STYLE.meta }],
    [{ v: 'Ngày thiếu giờ ra chưa trừ vào quỹ, nhân viên cần gửi đơn sửa giờ. Không tính ngày không có giờ vào, ngày nghỉ phép và làm từ xa đã duyệt.', s: STYLE.meta }],
    [],
  ]
  // Cột số, ngày, giờ canh phải nên tiêu đề cũng canh phải (đánh dấu bằng '>' ở đầu nhãn).
  const h = (labels) => labels.map((v) => (v.startsWith('>') ? { v: v.slice(1), s: STYLE.headerEnd } : { v, s: STYLE.header }))

  // Sheet 1: mỗi người một dòng, kết luận (Tình trạng) đứng ngay sau tên.
  const sum = head('Đi muộn, về sớm, thiếu giờ ra')
  sum.push(h(['>STT', 'Mã nhân viên', 'Họ tên', 'Bộ phận', 'Tình trạng', '>Đi muộn (lần)', '>Về sớm (lần)',
    '>Thiếu giờ ra (ngày)', '>Tổng thời gian muộn + sớm', '>Quỹ còn lại', '>Vượt quỹ']))
  const sumHeader = sum.length
  data.summary.forEach((r, i) => sum.push([
    i + 1, r.employee.id, r.employee.name, r.employee.department ?? '', statusOf(r),
    num(r.lateDays), num(r.earlyDays), num(r.incompleteDays),
    dur(r.total), { v: r.left, t: 'duration' }, dur(r.over),
  ]))
  if (!data.summary.length) sum.push([{ v: 'Kỳ này chưa có ai đi muộn, về sớm hay thiếu giờ ra.', s: STYLE.meta }])

  // Sheet 2: mỗi lần một dòng, xếp theo người (cùng thứ tự sheet 1) rồi theo ngày.
  const order = new Map(data.summary.map((r, i) => [r.employee.id, i]))
  const days = [...data.days].sort((a, b) => (order.get(a.employee.id) ?? 0) - (order.get(b.employee.id) ?? 0) || a.date.localeCompare(b.date))
  const det = head('Chi tiết từng lần')
  det.push(h(['Mã nhân viên', 'Họ tên', 'Bộ phận', '>Ngày', 'Thứ', '>Giờ vào', '>Giờ ra', 'Vấn đề', '>Thời gian muộn + sớm', 'Ghi chú']))
  const detHeader = det.length
  for (const d of days) {
    det.push([
      d.employee.id, d.employee.name, d.employee.department ?? '', { v: d.date, t: 'date' }, weekdayOf(d.date),
      d.in ? { v: d.in, t: 'time' } : '', d.out ? { v: d.out, t: 'time' } : '',
      problemOf(d), dur((d.lateMinutes || 0) + (d.earlyMinutes || 0)), noteOf(d),
    ])
  }
  if (!days.length) det.push([{ v: 'Không có dòng nào.', s: STYLE.meta }])

  return [
    { name: 'Tổng hợp', cols: [6, 15, 24, 24, 17, 13, 13, 14, 18, 17, 17], rows: sum,
      header: data.summary.length ? sumHeader : 0, heights: { [sumHeader]: 33 } },
    { name: 'Chi tiết', cols: [15, 24, 24, 12, 10, 10, 10, 26, 18, 46], rows: det,
      header: days.length ? detHeader : 0, heights: { [detHeader]: 33 } },
  ]
}

export const exportFileName = (data) =>
  `di-muon-thieu-gio-${data.month}${data.department ? `-${slug(data.department)}` : ''}.xlsx`

export async function downloadAttendanceExport(data) {
  return saveFile(buildXlsx(attendanceSheets(data)), exportFileName(data))
}
