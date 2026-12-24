// Chính sách nghỉ phép của THG ("Quy định về phép năm" và quy trình Leave Advance của Phòng Nhân sự).
// Dùng chung cho form tạo đơn, màn chi tiết đơn và bản minh họa. Server (thg_mobile/api.py) kiểm tra lại khi gửi.
//
// 1. Phép năm chỉ áp dụng cho người có Hợp đồng lao động chính thức. Phép cơ bản 12 ngày/năm: cộng 1 ngày sau mỗi
//    tháng làm việc. Cứ đủ 5 năm thâm niên (tính từ ngày vào làm) thì quỹ năm thêm 1 ngày (người dùng 15/12/2026).
// 2. Chỉ dùng số ngày đã tích lũy. Muốn nghỉ quá thì xin tạm ứng phép: phải là nhân viên chính thức, không còn nợ
//    phép cũ, không vượt quỹ phép năm; quản lý trực tiếp và Công ty duyệt. Tạm ứng là ứng phép của tháng sau, tối đa
//    1 ngày mỗi lần; hết tháng sau không được cộng phép để bù (người dùng chốt 22/12/2026).
//    Thiếu phép mà không tạm ứng (hoặc không đủ điều kiện) thì dùng hết phép còn lại, chỉ phần thiếu là Nghỉ không lương
//    (người dùng chốt ngày 14/12/2026; trước đó cả kỳ chuyển thành không lương). Tính theo nửa ngày.
// 3. Phải được duyệt trước khi nghỉ, trừ nghỉ ốm và nghỉ đột xuất. Ở THG nghỉ ốm là "Nghỉ có giấy chứng nhận bệnh viện"
//    (bắt buộc đính kèm giấy). Nghỉ thai sản cũng được gửi sau khi nghỉ (người dùng chốt ngày 11/12/2026).
//    role 'sick' = nghỉ có giấy chứng nhận bệnh viện, 'maternity' = nghỉ thai sản.
// 4. Nghỉ đột xuất báo chậm nhất 08:00 ngày hôm sau; báo muộn hơn thì trừ phép x1,5 thời gian nghỉ.
import { todayStr, addDays, compareDates, isPastHour, pd } from '@/lib/dates.js'

// Loại nghỉ riêng trên app (người dùng chốt 22/12/2026). Frappe HR không có loại này: đơn lưu là phép năm kèm nhãn
// [Tạm Ứng Phép: n ngày]; app đọc nhãn để hiện lại tên này.
export const ADVANCE_TYPE = 'Nghỉ tạm ứng phép'

export const POLICY = { annualQuota: 12, seniorityEvery: 5, suddenDeadlineHour: 8, latePenalty: 1.5, advanceMax: 1 }

// Số ngày được ứng mỗi lần: 1 ngày (phép một tháng), hoặc thấp hơn nếu Leave Advance Settings đặt thấp hơn.
export const advanceCap = (annual) => Math.min(POLICY.advanceMax, annual?.maxAdvancePerRequest ?? POLICY.advanceMax)
// Tháng có phép được ứng: tháng sau tháng hiện tại ('YYYY-MM'). Hết tháng đó nhân viên không được cộng phép.
export const advanceMonth = (today = todayStr()) => pd(today).toPlainYearMonth().add({ months: 1 }).toString()

// Thâm niên tính phép: số năm làm việc đủ, số ngày phép cộng thêm, và ngày đủ mốc 5 năm kế tiếp. Giống _seniority
// trong api.py. Chưa có ngày vào làm thì years = null.
export function seniorityOf(dateOfJoining, today = todayStr()) {
  if (!dateOfJoining) return { years: null, days: 0, next: null }
  const join = pd(dateOfJoining)
  const years = Math.max(0, join.until(pd(today), { largestUnit: 'years' }).years)
  const days = Math.floor(years / POLICY.seniorityEvery)
  return { years, days, next: join.add({ years: (days + 1) * POLICY.seniorityEvery }).toString() }
}

const round2 = (n) => Math.round(n * 100) / 100
// Làm tròn xuống nửa ngày: đơn nghỉ chỉ có cả ngày hoặc nửa ngày.
const floorHalf = (n) => Math.floor(n * 2 + 1e-9) / 2

// Loại nghỉ được gửi đơn sau khi đã nghỉ, không tính là nghỉ đột xuất.
export const AFTER_ROLES = ['sick', 'maternity']
// Loại nghỉ phải đính kèm giấy tờ.
export const needsCertificate = (role) => role === 'sick'
// Lý do không bắt buộc (người dùng chốt 24/12/2026): nghỉ có giấy chứng nhận bệnh viện (giấy đã là bằng chứng) và
// nghỉ thai sản (tên loại nghỉ đã nói lý do). Tránh buộc ghi bệnh tình, thông tin riêng tư mà người duyệt đều đọc được.
export const reasonOptional = (role) => role === 'sick' || role === 'maternity'
// Chỉ nghỉ cả ngày (người dùng chốt 24/12/2026): giấy chứng nhận bệnh viện, thai sản, việc riêng có lương (hiếu, hỉ).
// Form ẩn Hình thức nghỉ; server (FULL_DAY_ROLES) chặn nửa ngày.
export const fullDayOnly = (role) => role === 'sick' || role === 'maternity' || role === 'personal'

// Ngày bắt đầu nghỉ không sau hôm nay nghĩa là chưa kịp duyệt trước khi nghỉ.
export function noticeOf(start, role, today = todayStr()) {
  if (!start || compareDates(start, today) > 0) return 'planned'
  return AFTER_ROLES.includes(role) ? 'after' : 'sudden'
}
// Hạn báo nghỉ đột xuất: 08:00 ngày hôm sau ngày bắt đầu nghỉ.
export const suddenDeadline = (start) => addDays(start, 1)
// Báo muộn chỉ bị trừ x1,5 với phép năm (tiền tố [Nghỉ Đột Xuất] của Leave Advance là loại phép năm).
export const isLate = (start, role) => role === 'annual' && noticeOf(start, role) === 'sudden' && isPastHour(suddenDeadline(start), POLICY.suddenDeadlineHour)
export const deducted = (days, late) => (late ? round2(days * POLICY.latePenalty) : days)

// Vì sao không tạm ứng được. Mảng rỗng là đủ điều kiện.
export function advanceBlockers(annual, totalDeduct, advanceDays) {
  const out = []
  if (!annual?.official) out.push('phép năm chỉ áp dụng khi đã ký hợp đồng lao động chính thức')
  if (annual?.debt > 0) out.push(`bạn còn nợ ${String(annual.debt).replace('.', ',')} ngày phép đã ứng, chưa được bù`)
  // Sau đơn này, tổng phép năm đã dùng và đang chờ không vượt quỹ cả năm.
  if (annual && annual.used + annual.pending + totalDeduct > annual.quota + 1e-9) {
    out.push(`vượt quỹ ${annual.quota} ngày phép của năm`)
  }
  const cap = advanceCap(annual)
  if (advanceDays > cap + 1e-9) out.push(`mỗi lần chỉ được ứng tối đa ${String(cap).replace('.', ',')} ngày, là phép của tháng sau`)
  return out
}

// Kế hoạch cho từng kỳ nghỉ: phép năm trừ bao nhiêu, ứng bao nhiêu, kỳ nào chuyển thành nghỉ không lương.
// periods: [{ start, days }], xếp theo ngày. choice: 'advance' | 'unpaid' (chỉ dùng khi thiếu phép năm).
// allowAdvance = false (tạm ứng đang tắt, 15/12/2026): thiếu phép năm thì phần thiếu tự thành nghỉ không lương.
export function planLeave({ role, remaining, annual, periods, choice, allowAdvance = true }) {
  const rows = periods.map((p) => {
    const notice = noticeOf(p.start, role)
    const late = isLate(p.start, role)
    // paidDays/unpaidDays: phần dùng phép và phần nghỉ không lương của kỳ (đo bằng ngày nghỉ, chưa nhân hệ số).
    return { ...p, notice, late, deduct: role === 'annual' ? deducted(p.days, late) : p.days, advance: 0, unpaid: false, paidDays: p.days, unpaidDays: 0 }
  })
  if (role !== 'annual' || remaining == null) return { rows, short: 0, blockers: [], advanceTotal: 0 }

  // Tính thử: phép đã tích lũy dùng trước, phần thiếu là phần phải ứng.
  let left = Math.max(0, remaining)
  let advanceTotal = 0
  for (const r of rows) {
    const use = Math.min(left, r.deduct)
    left = round2(left - use)
    r.short = round2(r.deduct - use)
    advanceTotal = round2(advanceTotal + r.short)
  }
  const totalDeduct = rows.reduce((n, r) => n + r.deduct, 0)
  const blockers = advanceTotal > 0 && allowAdvance ? advanceBlockers(annual, totalDeduct, advanceTotal) : []
  const canAdvance = allowAdvance && advanceTotal > 0 && !blockers.length
  if (canAdvance && choice === 'advance') {
    for (const r of rows) r.advance = r.short
  } else if (advanceTotal > 0 && (!canAdvance || choice === 'unpaid')) {
    // Còn tạm ứng được mà người dùng chưa chọn thì chưa tính gì (pending: true). Ngược lại: dùng phép còn lại theo thứ tự ngày,
    // tới nửa ngày cuối còn đủ phép; phần còn lại của kỳ là nghỉ không lương. Báo muộn thì mỗi ngày nghỉ tốn 1,5 ngày phép.
    // Phép lẻ dưới nửa ngày (vd. còn 0,31) giữ lại, không dùng.
    let l = Math.max(0, remaining)
    for (const r of rows) {
      const factor = r.late ? POLICY.latePenalty : 1
      const paid = Math.min(r.days, floorHalf(l / factor))
      r.paidDays = paid
      r.unpaidDays = round2(r.days - paid)
      r.deduct = round2(paid * factor)
      r.unpaid = paid === 0
      r.split = paid > 0 && r.unpaidDays > 0
      l = round2(l - r.deduct)
    }
  }
  const pending = advanceTotal > 0 && canAdvance && choice !== 'advance' && choice !== 'unpaid'
  return { rows, short: advanceTotal, blockers, canAdvance, advanceTotal, pending }
}

export const NOTICE_LABEL = { planned: 'Có kế hoạch', sudden: 'Nghỉ đột xuất', after: 'Gửi sau khi nghỉ', sick: 'Gửi sau khi nghỉ' }
// Kỳ bị tách (row.split) được gửi qua api.createLeaveSplit: server tự tách theo lịch nghỉ của Frappe HR
// (thg_mobile/api.py, _split_parts) và tạo hai đơn trong cùng một request.
