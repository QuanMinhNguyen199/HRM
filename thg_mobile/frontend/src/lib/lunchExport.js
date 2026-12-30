// File Excel "Quỹ cơm" của một kỳ lương (Phòng Nhân sự, Kế toán; Quản lý → Cơm trưa → Theo kỳ lương).
// Theo mẫu của Kế toán (Moodboard/Docs/formatTCT), cột ngày chạy theo kỳ lương 25 tháng trước – 24 tháng này
// (người dùng chốt 16/12/2026) để khớp khoản trừ trên phiếu lương. Một sheet, chỉ bảng chi tiết (Kế toán góp ý
// 16/12/2026: không cần bảng tổng hợp):
//   Tiêu đề trên các cột ngày: tên chương trình, dòng dưới "(Từ ngày … đến ngày …)"; ô ngày chỉ ghi số ngày,
//   riêng mùng 1 kèm tháng (25, 26, …, 1/12, 2, …) như lịch trong app (người dùng chốt 30/12/2026).
//   Cột: STT, Mã nhân viên, Tên nhân viên, mỗi ngày một cột (1 = có ăn, 0 = không ăn với mọi lý do: tự bỏ, làm từ
//   xa, nghỉ, lễ, công tác; trống = cuối tuần không đăng ký, hoặc chưa tới giờ chốt), TỔNG, Đơn giá thu hồi (đồng/người/suất), Thành tiền.
//   Dòng 4 cộng số suất từng ngày. Cuối tuần, ngày lễ tô xám. Không có tổng trừ lương (người dùng chốt 16/12/2026).
// Ô tổng dùng công thức như mẫu; số chuẩn để trả lương vẫn là số trong app (sửa sai làm trong app, không sửa file).
// Dữ liệu là api.getLunchPeriod, giống nhau ở bản minh họa và Frappe.
import { buildXlsx, colName, saveFile, STYLE } from './xlsx.js'
import { addDays, calDay, fmtDate, pd } from './dates.js'
import { monthLabel } from './workdays.js'

export const LUNCH_TITLE = 'BẢNG TÍNH - THU HỒI TIỀN CƠM TRƯA THEO CHƯƠNG TRÌNH "ĐỒNG HÀNH, ĐÓNG GÓP CÙNG DOANH NGHIỆP ĐỂ CHI TRẢ SUẤT ĂN TRƯA CHO NHÂN VIÊN"'

export function lunchSheets(data) {
  const { employee } = data.price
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
  const HEAD_ROWS = 3 // tiêu đề, khoảng ngày, số ngày
  const firstRow = HEAD_ROWS + 2 // sau dòng "Số suất theo ngày"
  const lastRow = firstRow + people.length - 1

  const head = { s: STYLE.boxHeader }
  const overDays = (v) => days.map((_, i) => (i === 0 ? { v, ...head } : head))
  const row1 = [{ v: 'STT', ...head }, { v: 'Mã nhân viên', ...head }, { v: 'Tên nhân viên', ...head },
    ...overDays(LUNCH_TITLE),
    { v: 'TỔNG', ...head }, { v: 'Đơn giá thu hồi\n(đồng/người/suất)', ...head }, { v: 'Thành tiền', ...head }]
  const row2 = [head, head, head, ...overDays(`(Từ ngày ${fmtDate(data.from)} đến ngày ${fmtDate(data.to)})`), head, head, head]
  // Số ngày ghi dạng số (Excel không báo "số lưu dạng chữ"); "1/12" ghi dạng chữ để Excel không đổi thành ngày.
  const row3 = [head, head, head, ...days.map((d) => ({ v: pd(d).day === 1 ? calDay(d) : pd(d).day, s: off(d) ? STYLE.boxHeaderOff : STYLE.boxHeader })), head, head, head]
  // Số suất từng ngày (để đối chiếu với số suất đã đặt), tổng suất cả kỳ và tổng tiền thu hồi cả kỳ (Phòng Nhân sự, 16/12/2026).
  const perDay = days.map((d) => people.filter((r) => r.marks?.[d] === 1).length)
  const rowSum = [{ v: '', s: STYLE.boxTotal }, { v: '', s: STYLE.boxTotal }, { v: 'Số suất theo ngày', s: STYLE.boxTotal },
    ...days.map((d, i) => ({ f: `SUM(${col(FIRST + i)}${firstRow}:${col(FIRST + i)}${lastRow})`, v: perDay[i], s: STYLE.boxTotal })),
    { f: `SUM(${col(cTotal)}${firstRow}:${col(cTotal)}${lastRow})`, v: data.total, s: STYLE.boxTotal }, { v: '', s: STYLE.boxTotal },
    { f: `SUM(${col(cAmount)}${firstRow}:${col(cAmount)}${lastRow})`, v: people.reduce((n, r) => n + (r.amount ?? 0), 0), s: STYLE.boxMoneyTotal }]
  const rows = [row1, row2, row3, rowSum]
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
  // Phần ký dưới bảng (Phòng Nhân sự, 17/12/2026): trái "Người chấm công ăn" dưới cột tên, phải "Đại diện người lao động"
  // dưới cột tổng tiền; cách bảng 2 dòng, chừa 4 dòng trống để ký tay.
  const signRow = rows.length + 3
  const sign = (left, right, s) => {
    const r = []
    r[1] = { v: left, s }
    r[cTotal] = { v: right, s }
    return r
  }
  rows.push([], [], sign('Người chấm công ăn', 'Đại diện người lao động', STYLE.signTitle), sign('(Họ tên, ký)', '(Họ tên, ký)', STYLE.signNote), [], [], [], [])
  const lastDay = col(cTotal - 1)
  const merges = [`${col(FIRST)}1:${lastDay}1`, `${col(FIRST)}2:${lastDay}2`,
    ...[0, 1, 2, cTotal, cPrice, cAmount].map((c) => `${col(c)}1:${col(c)}${HEAD_ROWS}`),
    ...[signRow, signRow + 1].flatMap((r) => [`B${r}:C${r}`, `${col(cTotal)}${r}:${col(cAmount)}${r}`])]
  return [{
    name: `Quỹ cơm kỳ ${monthLabel(data.month).replace('/', '.')}`,
    cols: [6, 14, 24, ...days.map(() => 5), 8, 17, 13],
    // Tiêu đề dài xuống hai dòng trong vùng cột ngày; Excel không tự giãn dòng có ô gộp nên đặt sẵn chiều cao.
    rows, merges, freeze: { rows: HEAD_ROWS + 1, cols: 3 }, heights: { 1: 32 },
  }]
}

export const lunchFileName = (data) => `quy-com-ky-${data.month}.xlsx`

export async function downloadLunchExport(data) {
  return saveFile(buildXlsx(lunchSheets(data)), lunchFileName(data))
}
