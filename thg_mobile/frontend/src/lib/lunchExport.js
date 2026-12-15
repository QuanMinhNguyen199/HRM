// File Excel tiền ăn trưa của một kỳ lương (Phòng Nhân sự, Kế toán; Quản lý → Cơm trưa → Theo kỳ lương).
// Một sheet: mỗi nhân viên một dòng (kể cả 0 suất, để đối chiếu đủ người khi làm lương), dòng tổng ở cuối.
// Dữ liệu là api.getLunchPeriod, giống nhau ở bản minh họa và Frappe.
import { buildXlsx, saveFile, STYLE } from './xlsx.js'
import { fmtDate } from './dates.js'
import { fmtMoney } from './format.js'
import { monthLabel } from './workdays.js'

export function lunchSheets(data) {
  const { employee, company } = data.price
  const rows = [
    [{ v: `Tiền ăn trưa trừ lương – kỳ lương tháng ${monthLabel(data.month)}`, s: STYLE.title }],
    [{ v: `Từ ${fmtDate(data.from)} đến hết ${fmtDate(data.to)}.${data.closed ? '' : ' Kỳ đang chạy: chỉ tính ngày đã chốt, số còn tăng tới hết kỳ.'}`, s: STYLE.meta }],
    [{ v: `Mỗi suất ${fmtMoney(data.price.meal)}: nhân viên trả ${fmtMoney(employee)} (trừ lương), công ty hỗ trợ ${fmtMoney(company)}.`, s: STYLE.meta }],
  ]
  if (!data.billing) rows.push([{ v: 'Chưa đặt ngày bắt đầu tính tiền ăn (thg_lunch_start), nên chưa tính suất nào.', s: STYLE.alert }])
  rows.push([])
  const h = (labels) => labels.map((v) => (v.startsWith('>') ? { v: v.slice(1), s: STYLE.headerEnd } : { v, s: STYLE.header }))
  rows.push(h(['>STT', 'Mã nhân viên', 'Họ tên', 'Bộ phận', '>Số suất', '>Trừ lương (đ)', '>Công ty hỗ trợ (đ)']))
  const header = rows.length
  // Xếp theo bộ phận rồi tên, cho Kế toán dò theo danh sách nhân sự.
  const people = [...data.rows].sort((a, b) => (a.department || '').localeCompare(b.department || '', 'vi') || a.name.localeCompare(b.name, 'vi'))
  people.forEach((r, i) => rows.push([
    i + 1, r.id, r.name, r.department || '', r.count,
    { v: r.amount, s: STYLE.money }, { v: r.count * company, s: STYLE.money },
  ]))
  rows.push([
    '', '', { v: 'Tổng', s: STYLE.bold }, '', { v: data.total, s: STYLE.bold },
    { v: data.total * employee, s: STYLE.moneyBold }, { v: data.total * company, s: STYLE.moneyBold },
  ])
  return [{ name: 'Tiền ăn trưa', cols: [6, 16, 26, 24, 10, 16, 18], rows, header, heights: { [header]: 33 } }]
}

export const lunchFileName = (data) => `tien-an-trua-ky-${data.month}.xlsx`

export async function downloadLunchExport(data) {
  return saveFile(buildXlsx(lunchSheets(data)), lunchFileName(data))
}
