// File Excel "Quỹ cơm" của một kỳ lương (Phòng Nhân sự, Kế toán; Quản lý → Cơm trưa → Theo kỳ lương).
// Theo mẫu của Kế toán (Moodboard/Docs/formatTCT), nhưng cột ngày chạy theo kỳ lương 25 tháng trước – 24 tháng này
// (người dùng chốt 16/12/2026) để khớp khoản trừ trên phiếu lương:
//   Sheet 1: STT, Mã nhân viên, Tên nhân viên, mỗi ngày một cột (1 = có ăn, 0 = không ăn với mọi lý do: tự bỏ, làm từ
//            xa, nghỉ, lễ, công tác; trống = cuối tuần hoặc chưa tới giờ chốt), TỔNG, Thu hồi / suất, Tổng cộng.
//            Dòng 3 cộng số suất từng ngày. Cuối tuần, ngày lễ tô xám.
//            Không có tổng trừ lương (người dùng chốt 16/12/2026: tổng này không dùng).
//   Sheet 2: Tổng hợp kỳ: số suất, tiền công ty hỗ trợ, cách đọc ký hiệu.
// Ô tổng dùng công thức như mẫu; số chuẩn để trả lương vẫn là số trong app (sửa sai làm trong app, không sửa file).
// Dữ liệu là api.getLunchPeriod, giống nhau ở bản minh họa và Frappe.
import { buildXlsx, colName, saveFile, STYLE } from './xlsx.js'
import { addDays, fmtDate, pd } from './dates.js'
import { fmtMoney } from './format.js'
import { monthLabel } from './workdays.js'

const LEGEND = '1 = có ăn · 0 = không ăn (tự bỏ, làm từ xa, nghỉ, lễ, công tác) · trống = cuối tuần hoặc chưa tới giờ chốt · cột xám = cuối tuần, ngày lễ'

export function lunchSheets(data) {
  const { employee, company } = data.price
  const days = []
  for (let d = data.from; d <= data.to; d = addDays(d, 1)) days.push(d)
  // Cột tô xám: thứ Bảy, Chủ nhật, và ngày lễ.
  const holiday = new Set(data.holidays ?? [])
  const off = (d) => pd(d).dayOfWeek >= 6 || holiday.has(d)
  const FIRST = 3 // cột D
  const cTotal = FIRST + days.length
  const cPrice = cTotal + 1
  const cAmount = cTotal + 2
  const col = (i) => colName(i)
  const people = [...data.rows].sort((a, b) => String(a.id).localeCompare(String(b.id), 'vi'))
  const firstRow = 4
  const lastRow = firstRow + people.length - 1

  const head = { s: STYLE.boxHeader }
  const row1 = [{ v: 'STT', ...head }, { v: 'Mã nhân viên', ...head }, { v: 'Tên nhân viên', ...head },
    ...days.map((_, i) => (i === 0 ? { v: `Ngày trong kỳ lương tháng ${monthLabel(data.month)} (${fmtDate(data.from)} – ${fmtDate(data.to)})`, ...head } : head)),
    { v: 'TỔNG', ...head }, { v: 'Thu hồi / suất', ...head }, { v: 'Tổng cộng', ...head }]
  // Ngày đầu kỳ và ngày 1 ghi kèm tháng để biết lịch đã sang tháng mới.
  const row2 = [head, head, head, ...days.map((d, i) => {
    const p = pd(d)
    // Số ngày ghi dạng số (Excel không báo "số lưu dạng chữ"); ngày đầu kỳ và mùng 1 là chữ "d/m".
    return { v: i === 0 || p.day === 1 ? `${p.day}/${p.month}` : p.day, s: off(d) ? STYLE.boxHeaderOff : STYLE.boxHeader }
  }), head, head, head]
  // Dòng 3: số suất từng ngày (để đối chiếu với số suất đã đặt), tổng suất cả kỳ. Không cộng tiền trừ lương.
  const perDay = days.map((d) => people.filter((r) => r.marks?.[d] === 1).length)
  const row3 = [{ v: '', s: STYLE.boxTotal }, { v: '', s: STYLE.boxTotal }, { v: 'Số suất theo ngày', s: STYLE.boxTotal },
    ...days.map((d, i) => ({ f: `SUM(${col(FIRST + i)}${firstRow}:${col(FIRST + i)}${lastRow})`, v: perDay[i], s: STYLE.boxTotal })),
    { f: `SUM(${col(cTotal)}${firstRow}:${col(cTotal)}${lastRow})`, v: data.total, s: STYLE.boxTotal }, { v: '', s: STYLE.boxTotal }, { v: '', s: STYLE.boxTotal }]
  const rows = [row1, row2, row3]
  people.forEach((r, k) => {
    const n = firstRow + k
    rows.push([
      { v: k + 1, s: STYLE.boxCenter }, { v: r.id, s: STYLE.box }, { v: r.name, s: STYLE.box },
      ...days.map((d) => ({ v: r.marks?.[d] ?? '', s: off(d) ? STYLE.boxOff : STYLE.boxCenter })),
      { f: `SUM(${col(FIRST)}${n}:${col(cTotal - 1)}${n})`, v: r.count, s: STYLE.boxCenter },
      { v: employee, s: STYLE.boxMoney },
      { f: `${col(cTotal)}${n}*${col(cPrice)}${n}`, v: r.amount, s: STYLE.boxMoneyRed },
    ])
  })
  const merges = ['A1:A2', 'B1:B2', 'C1:C2', `${col(FIRST)}1:${col(cTotal - 1)}1`,
    `${col(cTotal)}1:${col(cTotal)}2`, `${col(cPrice)}1:${col(cPrice)}2`, `${col(cAmount)}1:${col(cAmount)}2`]
  const sheet1 = {
    name: `Quỹ cơm kỳ ${monthLabel(data.month).replace('/', '.')}`,
    cols: [6, 14, 24, ...days.map((d, i) => (i === 0 || pd(d).day === 1 ? 6.5 : 4.3)), 8, 12, 13],
    rows, merges, freeze: { rows: 3, cols: 3 }, heights: { 1: 30 },
  }

  // Sheet 2: tổng hợp cho Kế toán (số suất, tiền công ty hỗ trợ) và cách đọc ký hiệu.
  const eaters = people.filter((r) => r.count > 0).length
  const sum = [
    [{ v: `Quỹ cơm – kỳ lương tháng ${monthLabel(data.month)}`, s: STYLE.title }],
    [{ v: `Từ ${fmtDate(data.from)} đến hết ${fmtDate(data.to)}.${data.closed ? '' : ' Kỳ đang chạy: chỉ tính ngày đã chốt, số còn tăng tới hết kỳ.'}`, s: STYLE.meta }],
    [{ v: `Mỗi suất ${fmtMoney(data.price.meal)}: nhân viên trả ${fmtMoney(employee)} (trừ lương), công ty hỗ trợ ${fmtMoney(company)}.`, s: STYLE.meta }],
  ]
  if (!data.billing) sum.push([{ v: 'Chưa đặt ngày bắt đầu tính tiền ăn (thg_lunch_start), nên chưa tính suất nào.', s: STYLE.alert }])
  sum.push([], [{ v: 'Số người có suất', s: STYLE.bold }, eaters],
    [{ v: 'Tổng số suất', s: STYLE.bold }, data.total],
    [{ v: 'Công ty hỗ trợ (đ)', s: STYLE.bold }, { v: data.total * company, s: STYLE.moneyBold }],
    [], [{ v: `Ký hiệu ở sheet Quỹ cơm: ${LEGEND}.`, s: STYLE.meta }],
    [{ v: 'Số trừ lương từng người lấy từ app. Có sai sót thì sửa trong app (Quản lý → Cơm trưa → Theo ngày) để phiếu lương cập nhật theo, không sửa trong file này.', s: STYLE.meta }])
  return [sheet1, { name: 'Tổng hợp', cols: [22, 16], rows: sum }]
}

export const lunchFileName = (data) => `quy-com-ky-${data.month}.xlsx`

export async function downloadLunchExport(data) {
  return saveFile(buildXlsx(lunchSheets(data)), lunchFileName(data))
}
