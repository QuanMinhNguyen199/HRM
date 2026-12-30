import { pd, todayStr } from '@/lib/dates.js'

// Phiếu xác nhận ngày công (15/12/2026): kỳ lương từ ngày 25 tháng trước tới hết ngày 24 tháng này. Server: api.py
// (respond_workday, review_workday, THG Workday Confirmation).
export const WD_STATUS = {
  pending: { label: 'Chờ xác nhận', tone: 'pending' },
  confirmed: { label: 'Đã xác nhận', tone: 'approved' },
  disputed: { label: 'Báo sai', tone: 'rejected' },
}
export const WD_KIND = { paid: 'Nghỉ có phép', unpaid: 'Nghỉ không lương', absent: 'Nghỉ không phép' }
// "2026-11-24" → "Kỳ lương tháng 11/2026"
export const periodTitle = (to) => `Kỳ lương tháng ${to.slice(5, 7)}/${to.slice(0, 4)}`
export const monthLabel = (month) => `${month.slice(5, 7)}/${month.slice(0, 4)}`

// Kỳ lương gọi theo tháng kết thúc kỳ ("YYYY-MM"). Sau ngày 24 là đã sang kỳ tháng sau (giống _current_period ở api.py).
export const shiftMonth = (month, n) => pd(`${month}-01`).add({ months: n }).toString().slice(0, 7)
// Ngày đầu và ngày cuối của kỳ: "2026-12" → ["2026-11-25", "2026-12-24"].
export const payPeriod = (month) => [`${shiftMonth(month, -1)}-25`, `${month}-24`]
// Mục trong ô chọn kỳ: "Tháng 12/2026 (25/11 – 24/12)".
export function periodOption(month) {
  const [from, to] = payPeriod(month).map((d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`)
  return `Tháng ${monthLabel(month)} (${from} – ${to})`
}
// Kỳ lương chứa một ngày (mặc định hôm nay).
export function currentPayMonth(today = todayStr()) {
  return Number(today.slice(8, 10)) > 24 ? shiftMonth(today.slice(0, 7), 1) : today.slice(0, 7)
}
