// DỮ LIỆU MINH HỌA. Tên người, mã nhân viên, email, số điện thoại, loại nghỉ và số dư đều là giả lập,
// không phải dữ liệu Frappe HR của THG. Ngày tháng được tạo theo ngày hiện tại để bản demo luôn "mới".
import { todayStr, addDays, isWeekend, instantAgo, workingDaysBetween, minutesBetween, pd } from '@/lib/dates.js'
import { currentPayMonth, payPeriod, shiftMonth } from '@/lib/workdays.js'
import { probationTemplate, staffTemplate, teamLeadTemplate, probationCriteria, weightedScore } from './appraisal.js'
import w49 from './newsletter-w49.js'

const D = (n) => addDays(todayStr(), n)
// Ngày làm việc gần nhất cách hôm nay n ngày (bỏ qua T7, CN), để đơn minh họa không rơi vào cuối tuần.
function W(n) {
  let d = D(n)
  const step = n >= 0 ? 1 : -1
  while (isWeekend(d)) d = addDays(d, step)
  return d
}

// Ngày lễ minh họa: chỉ các ngày lễ dương lịch cố định trong Bộ luật Lao động. Tết Nguyên đán, Giỗ Tổ Hùng Vương (âm lịch)
// và ngày nghỉ liền kề Quốc khánh do Nhà nước công bố từng năm nên không tự điền; trên Frappe thật lấy từ Holiday List.
export const DEMO_HOLIDAY_NAMES = {
  '2026-01-01': 'Tết Dương lịch', '2026-04-30': 'Ngày Chiến thắng', '2026-05-01': 'Ngày Quốc tế Lao động', '2026-09-02': 'Quốc khánh',
  '2027-01-01': 'Tết Dương lịch', '2027-04-30': 'Ngày Chiến thắng', '2027-05-01': 'Ngày Quốc tế Lao động', '2027-09-02': 'Quốc khánh',
}
export const DEMO_HOLIDAYS = Object.keys(DEMO_HOLIDAY_NAMES)
// Ngày làm việc của dữ liệu minh họa: bỏ cuối tuần và ngày lễ (như bảng công trên server).
const offDay = (d) => isWeekend(d) || DEMO_HOLIDAYS.includes(d)
// Ngày làm việc thứ n tính lùi từ hôm qua. Khác W(-n): hai số khác nhau luôn ra hai ngày khác nhau, nên đơn mẫu của cùng
// một người không dồn vào một ngày (trước đây đơn nghỉ và đơn sửa giờ cùng rơi vào thứ Sáu).
function B(n) {
  let d = todayStr()
  while (n > 0) { d = addDays(d, -1); if (!offDay(d)) n-- }
  return d
}

export function buildDemo() {
  const me = {
    id: 'GEO-DEMO-01',
    name: 'Lê Minh Anh',
    designation: 'Team Lead',
    department: 'AI & ML Engineering',
    company: 'THG',
    branch: 'Giảng Võ, Hà Nội',
    email: 'minhanh.le@example.com',
    phone: '0900 000 101',
    // Hơn 5 năm thâm niên để bản minh họa có ngày phép thâm niên (15/12/2026); nhân viên thường dưới 5 năm.
    dateOfJoining: D(-5 * 365 - 40),
    employmentType: 'Chính thức',
    // Giới tính (Employee.gender, giá trị Frappe "Male"/"Female"), minh họa: nghỉ thai sản chỉ hiện với nữ.
    gender: 'Male',
    // Loại hợp đồng (Employee.thg_contract_type), dùng tính thời hạn báo trước khi nghỉ việc.
    contractType: 'Không xác định thời hạn',
    reportsTo: 'Trịnh Văn Khôi',
    shift: 'Ca hành chính',
    roles: ['employee', 'manager'],
  }

  // Ba tài khoản minh họa để thử phân quyền. Tên, email là giả lập.
  // - staff: nhân viên thường, chỉ xem tin tức và tuyển dụng.
  // - manager: trưởng bộ phận, duyệt đơn của nhóm và gửi đề nghị tuyển dụng.
  // - hr: Phòng Nhân sự, duyệt đề nghị tuyển dụng, tạo/sửa tin tuyển dụng, đăng bản tin PDF.
  const personas = {
    manager: me,
    staff: {
      ...me, id: 'GEO-DEMO-12', name: 'Đỗ Quang Huy', designation: 'MLOps Engineer', email: 'quanghuy.do@example.com',
      phone: '0900 000 112', dateOfJoining: D(-480), reportsTo: me.name, roles: ['employee'],
      contractType: 'Xác định thời hạn 12–36 tháng',
    },
    hr: {
      ...me, id: 'GEO-DEMO-31', name: 'Trần Thu Trang', designation: 'HR Executive', department: 'Hành chính – Nhân sự',
      email: 'thutrang.tran@example.com', phone: '0900 000 131', dateOfJoining: D(-900), reportsTo: 'Nguyễn Hoài Nam', roles: ['employee', 'hr', 'accounts'],
      gender: 'Female',
    },
    // Ban Giám đốc: duyệt bước cuối, quản lý nhân viên, không chấm công (14/12/2026).
    director: {
      ...me, id: 'GEO-DEMO-41', name: 'Trịnh Văn Khôi', designation: 'Giám đốc điều hành', department: 'Ban Giám đốc',
      email: 'vankhoi.trinh@example.com', phone: '0900 000 141', dateOfJoining: D(-2400), reportsTo: '', roles: ['employee', 'director'],
    },
  }

  const team = [
    { id: 'GEO-DEMO-11', name: 'Phạm Thu Hà', designation: 'AI Engineer', probation: true, dateOfJoining: D(-62) },
    { id: 'GEO-DEMO-12', name: 'Đỗ Quang Huy', designation: 'MLOps Engineer', dateOfJoining: D(-480) },
    { id: 'GEO-DEMO-13', name: 'Vũ Ngọc Lan', designation: 'Data Engineer', dateOfJoining: D(-300) },
    { id: 'GEO-DEMO-14', name: 'Bùi Đức Long', designation: 'Fullstack Engineer', dateOfJoining: D(-700) },
    { id: 'GEO-DEMO-15', name: 'Hoàng Gia Bảo', designation: 'Business Analyst', dateOfJoining: D(-150) },
  ].map((p) => ({ ...p, department: me.department, company: 'THG', email: `${p.id.toLowerCase()}@example.com` }))

  // role: vai trò của loại nghỉ trong chính sách THG (lib/leavePolicy.js).
  // Phép năm "allocated" là số ngày đã tích lũy: cộng 1 ngày sau mỗi tháng làm việc chính thức, tối đa 12/năm.
  // Ngày minh họa là tháng 12 nên đã tích lũy 11 ngày (đủ tháng 1 đến tháng 11).
  const leaveTypes = [
    { name: 'Nghỉ có phép', role: 'annual', allocated: 11, used: 8.5, pending: 1, unit: 'ngày', counts: true },
    { name: 'Nghỉ bù', role: 'comp', allocated: 2, used: 0.5, pending: 0, unit: 'ngày', counts: true },
    { name: 'Nghỉ có giấy chứng nhận bệnh viện', role: 'sick', allocated: null, used: 1, pending: 0, unit: 'ngày', counts: false, note: 'Không trừ vào phép năm' },
    { name: 'Nghỉ thai sản', role: 'maternity', allocated: null, used: 0, pending: 0, unit: 'ngày', counts: false },
    { name: 'Nghỉ việc riêng có lương (hiếu, hỉ)', role: 'personal', allocated: null, used: 0, pending: 0, unit: 'ngày', counts: false },
    { name: 'Nghỉ không lương', role: 'lwp', allocated: null, used: 0, pending: 0, unit: 'ngày', counts: false },
  ]
  // Mỗi tài khoản thử một bộ số dư phép, như bản thật mỗi người một số dư. Bộ trên là của trưởng bộ phận (và tài khoản khác).
  // Nhân viên minh họa đã dùng hết phép năm (tích lũy 11: đã nghỉ 10,5, chờ duyệt 0,5) để thử Nghỉ tạm ứng phép (22/12/2026).
  // '*': bộ ban đầu cho tài khoản chưa có bộ riêng. Số chờ duyệt tính lại từ đơn đang chờ mỗi lần đăng nhập (mock.js).
  const balances = { '*': leaveTypes.map((t) => ({ ...t })),
    [personas.staff.id]: leaveTypes.map((t) => (t.role === 'annual' ? { ...t, used: 10.5, pending: 0.5 } : { ...t })) }
  // Trưởng bộ phận minh họa có 2 ngày phép năm đang chờ duyệt: đã nghỉ 7,5 để vẫn còn 1,5 ngày như trước.
  for (const t of leaveTypes) if (t.role === 'annual') t.used = 7.5
  // Thông tin phép năm của tài khoản đang đăng nhập. maxAdvancePerRequest để trống: bản thật đọc từ
  // Leave Advance Settings của Frappe HR; bản minh họa không tự đặt con số.
  const annualInfo = { official: true, quota: 12, maxAdvancePerRequest: null }

  // Phiếu lương của ba kỳ trước, đều đã gửi email. Số tiền là số minh họa, không theo thang lương của THG.
  const payslips = [1, 2, 3].map((back) => {
    // Kỳ lương 25 tháng trước → 24 tháng này (đã chốt), như phiếu ngày công và chấm công (23/12/2026; trước là tháng
    // dương lịch). Phiếu tháng M là kỳ kết thúc ngày 24/M.
    const last = pd(todayStr()).with({ day: 24 }).subtract({ months: back })
    const first = last.subtract({ months: 1 }).with({ day: 25 })
    const from = first.toString()
    const to = last.toString()
    const workingDays = workingDaysBetween(from, to)
    const paymentDays = back === 2 ? workingDays - 1 : workingDays
    const base = Math.round((18000000 * paymentDays) / workingDays / 1000) * 1000
    const earnings = [
      { label: 'Lương cơ bản', amount: base },
      { label: 'Phụ cấp ăn trưa', amount: 730000 },
      { label: 'Phụ cấp điện thoại', amount: 300000 },
      ...(back === 1 ? [{ label: 'Thưởng dự án', amount: 2000000 }] : []),
    ]
    const insured = 18000000
    const deductions = [
      { label: 'BHXH (8%)', amount: insured * 0.08 },
      { label: 'BHYT (1,5%)', amount: insured * 0.015 },
      { label: 'BHTN (1%)', amount: insured * 0.01 },
      { label: 'Thuế TNCN', amount: back === 1 ? 412000 : 268000 },
    ]
    const gross = earnings.reduce((n, x) => n + x.amount, 0)
    const deduction = deductions.reduce((n, x) => n + x.amount, 0)
    return {
      id: `DEMO-SLIP-${to.slice(0, 7)}`, from, to, currency: 'VND', workingDays, paymentDays,
      gross, deduction, net: gross - deduction, earnings, deductions,
      emailedAt: instantAgo({ days: back * 30 - 25 }),
    }
  })

  const leaveFields = (leaveType, from, to, reason, extra = {}) => {
    const totalDays = workingDaysBetween(from, to)
    return { leaveType, mode: 'full', from, to, totalDays, reason, notice: 'planned', deductDays: totalDays, ...extra }
  }

  let seq = 100
  const mk = (kind, owner, status, fields, ago, extra = {}) => {
    const createdAt = instantAgo(ago)
    const history = [{ at: createdAt, by: owner.name, action: 'submitted' }]
    if (status === 'approved' || status === 'rejected') {
      history.push({ at: instantAgo({ ...ago, hours: (ago.hours ?? 0) - 5 }), by: extra.approver ?? me.name, action: status, note: extra.note })
    }
    if (status === 'cancelled') history.push({ at: instantAgo({ ...ago, hours: (ago.hours ?? 0) - 2 }), by: owner.name, action: 'cancelled' })
    return {
      id: `DEMO-${kind.toUpperCase()}-${++seq}`,
      kind,
      employeeId: owner.id,
      employeeName: owner.name,
      designation: owner.designation,
      status,
      createdAt,
      approver: extra.approver ?? (owner.id === me.id ? me.reportsTo : me.name),
      fields,
      history,
    }
  }

  const myRequests = [
    mk('leave', me, 'open', leaveFields('Nghỉ có phép', W(8), W(8), 'Việc gia đình'), { hours: 20 }, { approver: me.reportsTo }),
    mk('ot', me, 'approved', { date: B(3), fromTime: '18:00', toTime: '21:00', minutes: minutesBetween('18:00', '21:00'), reason: 'Triển khai bản cập nhật hệ thống ngoài giờ' }, { days: 3 }, { approver: me.reportsTo }),
    mk('wfh', me, 'approved', { reasonType: 'Work From Home', from: B(6), to: B(6), reason: 'Chờ thợ sửa điện tại nhà' }, { days: 8 }, { approver: me.reportsTo }),
    mk('checkin', me, 'rejected', { date: B(9), timeIn: '08:10', timeOut: '17:40', reason: 'Quên chấm công ra' }, { days: 7 }, { approver: personas.hr.name, note: 'Dữ liệu máy chấm công đã có giờ ra 17:40, không cần sửa.' }),
    mk('leave', me, 'cancelled', leaveFields('Nghỉ bù', W(-15), W(-15), 'Nghỉ bù sau đợt OT'), { days: 18 }, { approver: me.reportsTo }),
  ]

  const [ha, huy, lan, long, bao] = team
  const approvals = [
    // Đang thử việc nên chưa có phép năm: đơn gửi thành nghỉ không lương.
    mk('leave', ha, 'open', leaveFields('Nghỉ không lương', W(3), W(4), 'Về quê dự đám cưới người thân'), { hours: 3 }),
    // Nghỉ đột xuất báo muộn quá 08:00 hôm sau: khi duyệt trừ phép x1,5.
    mk('leave', long, 'open', leaveFields('Nghỉ có phép', B(2), B(2), 'Con ốm đột xuất, phải đưa đi khám', { notice: 'sudden', late: true, deductDays: 1.5, handover: 'Hoàng Gia Bảo nhận việc gấp' }), { hours: 7 }),
    mk('ot', huy, 'open', { date: B(1), fromTime: '18:30', toTime: '22:00', minutes: minutesBetween('18:30', '22:00'), reason: 'Xử lý sự cố cụm Kubernetes' }, { hours: 5 }),
    mk('wfh', lan, 'open', { reasonType: 'On Duty', from: W(2), to: W(3), reason: 'Khảo sát dữ liệu tại văn phòng khách hàng' }, { hours: 26 }),
    // Đơn sửa giờ vào – ra do Phòng Nhân sự duyệt, không qua trưởng bộ phận (14/12/2026).
    mk('checkin', bao, 'open', { date: B(2), timeIn: '', timeOut: '17:55', reason: 'Máy chấm công lỗi khi ra về, khoảng 17:55' }, { days: 1, hours: 4 }, { approver: 'Phòng Nhân sự' }),
    mk('checkin', ha, 'open', { date: B(1), timeIn: '', timeOut: '17:35', reason: 'Quên chấm công ra' }, { hours: 9 }, { approver: 'Phòng Nhân sự' }),
    mk('checkin', huy, 'approved', { date: B(5), timeIn: '08:05', timeOut: '', reason: 'Quên chấm công vào' }, { days: 4 }, { approver: personas.hr.name }),
    mk('leave', huy, 'approved', leaveFields('Nghỉ có giấy chứng nhận bệnh viện', B(4), B(4), 'Sốt, đã đi khám', { notice: 'after', certificate: { name: 'giay-chung-nhan-minh-hoa.jpg', url: null } }), { days: 4 }),
    mk('leave', bao, 'rejected', leaveFields('Nghỉ có phép', W(-1), W(1), 'Du lịch'), { days: 6 }, { note: 'Trùng đợt nghiệm thu với khách hàng, đề nghị dời sang tuần sau.' }),
  ]

  // Kỳ nghỉ thiếu phép, không tạm ứng: 1,5 ngày phép năm và 1,5 ngày không lương, gửi thành hai đơn đi cùng nhau
  // (quy định 14/12/2026). Duyệt, từ chối hay hủy một đơn thì đơn kia đi theo.
  {
    const nextW = (d) => { let x = addDays(d, 1); while (isWeekend(x)) x = addDays(x, 1); return x }
    const d0 = W(15), d1 = nextW(d0), d2 = nextW(d1)
    const reason = 'Đưa bố mẹ đi khám ở bệnh viện tuyến trên'
    const a = mk('leave', lan, 'open', leaveFields('Nghỉ có phép', d0, d1, reason, { halfDay: true, halfDayDate: d1, halfDaySession: 'am', totalDays: 1.5, deductDays: 1.5 }), { hours: 2 })
    const u = mk('leave', lan, 'open', leaveFields('Nghỉ không lương', d1, d2, reason, { halfDay: true, halfDayDate: d1, halfDaySession: 'pm', totalDays: 1.5, deductDays: 1.5, convertedFrom: 'Nghỉ có phép' }), { hours: 2 })
    a.fields.pairId = u.id
    u.fields.pairId = a.id
    approvals.splice(1, 0, a, u)
  }
  // Đơn của Phòng Nhân sự minh họa: người duyệt là quản lý trực tiếp của tài khoản này (reportsTo), không phải trưởng
  // bộ phận minh họa. Đơn từ chia theo người đăng nhập (mock.js, login), nên mỗi tài khoản chỉ thấy đơn của mình.
  approvals.push(
    mk('leave', personas.hr, 'open', leaveFields('Nghỉ có phép', W(6), W(6), 'Việc gia đình'), { hours: 6 }, { approver: personas.hr.reportsTo }),
    // Trưởng bộ phận khác, cũng báo cáo cho Ban Giám đốc: Ban Giám đốc duyệt đơn của trưởng bộ phận (28/12/2026).
    mk('leave', { id: 'GEO-DEMO-30', name: 'Nguyễn Hoài Nam', designation: 'Trưởng phòng Hành chính – Nhân sự' }, 'open', leaveFields('Nghỉ có phép', W(10), W(11), 'Về quê có việc gia đình'), { days: 1 }, { approver: personas.director.name }),
    mk('wfh', personas.hr, 'approved', { reasonType: 'Work From Home', from: W(-4), to: W(-4), reason: 'Chờ sửa điện tại nhà' }, { days: 6 }, { approver: personas.hr.reportsTo }),
  )

  // Chấm công của tôi: trọn kỳ lương trước và kỳ đang chạy. Chỉ lưu giờ vào – ra; trạng thái đi muộn, về sớm do adapter tính theo
  // quy tắc giờ công (lib/attendance.js). Ngày thường: vào 08:10–08:29, ra sau khi đủ 9,5 tiếng.
  const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
  const attendance = []
  const logStart = payPeriod(shiftMonth(currentPayMonth(), -1))[0]
  for (let i = 0; D(-i) >= logStart; i++) {
    const date = D(-i)
    if (offDay(date)) continue
    let row
    if (i === 0) row = { date, in: '08:24', out: null }
    else if (date === myRequests[2].fields.from) row = { date, status: 'wfh', in: '08:31', out: '18:05' }
    else if (date === myRequests[1].fields.date) row = { date, in: '08:20', out: '21:05' } // ngày có đơn OT 18:00–21:00
    else if (date === myRequests[3].fields.date) row = { date, in: '08:10', out: '17:40' } // khớp ghi chú từ chối đơn sửa giờ
    else if (date === B(1)) row = { date, in: '09:22', out: '18:30' } // vào muộn 22 phút
    else if (i % 11 === 4) row = { date, in: '08:47', out: '17:52' } // về sớm 25 phút
    else if (i === 8) row = { date, in: '08:40', out: '17:40' } // về sớm 30 phút
    else if (i === 9) row = { date, in: '09:05', out: '18:45' } // vào muộn 5 phút, ra sau 18:30 không bù
    else {
      const start = 8 * 60 + 10 + ((i * 7) % 20)
      row = { date, in: hhmm(start), out: hhmm(start + 570 + ((i * 5) % 25)) }
    }
    attendance.push(row)
  }

  // Nghỉ nửa ngày trên bảng công của tôi (quy định 11/12/2026: sáng 08:00–12:00, chiều 13:30–18:00).
  // Mỗi trường hợp một ngày đã qua, tránh các ngày đã dùng ở trên (WFH, đơn sửa giờ, hôm qua đi muộn).
  const halfLeave = (session, date, status, extra = {}) =>
    mk('leave', me, status, leaveFields('Nghỉ có phép', date, date, extra.reason ?? 'Việc cá nhân', { halfDay: true, halfDaySession: session, totalDays: 0.5, deductDays: 0.5 }),
      { days: extra.ago ?? 14 }, { approver: me.reportsTo, note: extra.note })
  const used = new Set([myRequests[1].fields.date, myRequests[2].fields.from, myRequests[3].fields.date, B(1)])
  const free = attendance.filter((a) => a.date < todayStr() && !used.has(a.date) && a.date !== attendance[1]?.date).map((a) => a.date)
  // Thứ tự = ngày gần nhất trước. Cách một ngày một trường hợp để không thành cả tuần nghỉ nửa ngày.
  const HALF_DEMO = [
    // [giờ vào, giờ ra, đơn]: nghỉ sáng đã duyệt, vào 13:26 không tính muộn.
    ['13:26', '18:34', (d) => halfLeave('am', d, 'approved', { reason: 'Đưa con đi tiêm phòng' })],
    // Nghỉ chiều đã duyệt, ra 12:03 không tính về sớm.
    ['08:14', '12:03', (d) => halfLeave('pm', d, 'approved', { reason: 'Khám sức khỏe định kỳ' })],
    // Nghỉ chiều đã duyệt nhưng quên chấm ra: báo "Thiếu giờ ra" ở Ngày cần để ý, không tính về sớm.
    ['08:09', null, (d) => halfLeave('pm', d, 'approved', { reason: 'Đi làm thủ tục ngân hàng' })],
    // Đơn đang chờ duyệt: chưa miễn giờ, ra 12:05 vẫn tính về sớm.
    ['08:20', '12:05', (d) => halfLeave('pm', d, 'open', { reason: 'Việc gia đình đột xuất', ago: 5 })],
    // Đơn nửa ngày tạo trước khi app có trường buổi: hiện "Chưa xác định buổi".
    ['08:18', '12:00', (d) => halfLeave(null, d, 'approved', { reason: 'Làm thủ tục giấy tờ', ago: 20 })],
    // Attendance ghi "Half Day" nhưng không có đơn nghỉ đã duyệt: tính như ngày làm đủ, kèm ghi chú.
    ['08:10', '12:30', null, 'Half Day'],
    // Đơn nghỉ sáng bị từ chối: vào 13:35 tính đi muộn như ngày thường.
    ['13:35', '18:40', (d) => halfLeave('am', d, 'rejected', { reason: 'Việc cá nhân', note: 'Sáng hôm đó có buổi nghiệm thu với khách hàng.' })],
    // Đơn nghỉ chiều đã hủy: ngày làm đủ bình thường.
    ['08:12', '17:50', (d) => halfLeave('pm', d, 'cancelled', { reason: 'Đi ngân hàng' })],
  ]
  HALF_DEMO.forEach(([tin, tout, req, mark], k) => {
    const date = free[k * 2]
    if (!date) return
    Object.assign(attendance.find((a) => a.date === date), { in: tin, out: tout, mark })
    if (req) myRequests.push(req(date))
  })
  // Đơn nghỉ sáng sắp tới đang chờ duyệt, để danh sách đơn có ví dụ buổi nghỉ.
  myRequests.push(halfLeave('am', W(4), 'open', { reason: 'Họp phụ huynh', ago: 0 }))

  // Nghỉ nửa ngày của nhóm, xem ở Quản lý → Bộ phận → Chấm công (lùi vài ngày).
  const teamHalf = [
    { who: 'GEO-DEMO-11', date: B(2), session: 'am', status: 'approved', in: '13:31', out: '18:36' },
    { who: 'GEO-DEMO-12', date: B(2), session: 'pm', status: 'open', in: '08:22', out: '12:04' },
    { who: 'GEO-DEMO-11', date: B(4), session: 'pm', status: 'approved', in: '08:05', out: null },
  ]
  const teamToday = [
    { ...ha, today: { status: 'present', in: '08:12' } },
    { ...huy, today: { status: 'present', in: '09:12' } },
    { ...lan, today: { status: 'wfh', in: '08:40' } },
    { ...long, today: { status: 'leave', note: 'Nghỉ có phép' } },
    { ...bao, today: { status: 'absent' } },
  ]
  // Danh sách chấm công toàn công ty cho Phòng Nhân sự (tên giả, minh họa). Nhóm của trưởng bộ phận nằm trong đây;
  // giờ của người đang đăng nhập lấy từ `attendance` ở trên (adapter tự thay).
  const others = [
    { id: 'GEO-DEMO-21', name: 'Lê Hoàng Phúc', designation: 'Kỹ sư địa kỹ thuật', department: 'Địa kỹ thuật' },
    { id: 'GEO-DEMO-22', name: 'Trương Mỹ Linh', designation: 'Kỹ sư địa kỹ thuật', department: 'Địa kỹ thuật' },
    { id: 'GEO-DEMO-23', name: 'Đinh Công Minh', designation: 'Kỹ thuật viên hiện trường', department: 'Địa kỹ thuật' },
    { id: 'GEO-DEMO-24', name: 'Phan Thảo Vy', designation: 'Chuyên viên kinh doanh', department: 'Kinh doanh' },
    { id: 'GEO-DEMO-25', name: 'Hà Quốc Tuấn', designation: 'Chuyên viên kinh doanh', department: 'Kinh doanh' },
    { id: 'GEO-DEMO-26', name: 'Mai Khánh Ngọc', designation: 'Kế toán viên', department: 'Tài chính – Kế toán' },
  ]
  const roster = [
    { id: me.id, name: me.name, designation: me.designation, department: me.department },
    ...team.map(({ id, name, designation, department }) => ({ id, name, designation, department })),
    ...others,
    { id: personas.hr.id, name: personas.hr.name, designation: personas.hr.designation, department: personas.hr.department },
  ]
  // Log máy chấm công từ đầu tháng tới hôm nay, theo một quy luật cố định cho từng người:
  // phần lớn ngày vào 8:05–8:35 và ra sau khi đủ 9,5 tiếng; vài người hay muộn hoặc về sớm để danh sách có nội dung.
  const HABIT = { 'GEO-DEMO-15': 'late', 'GEO-DEMO-23': 'late', 'GEO-DEMO-24': 'early', 'GEO-DEMO-25': 'forget' }
  // Từ đầu kỳ lương trước để phủ trọn kỳ trước và kỳ đang chạy (30/12/2026): đổi tài khoản thử thì bảng công cá nhân
  // lấy từ đây (mock.js, login).
  const companyLogs = {}
  for (const p of roster) {
    const rows = []
    const seed = Number(p.id.slice(-2))
    for (let d = logStart; d <= todayStr(); d = addDays(d, 1)) {
      if (offDay(d)) continue
      const k = Number(d.slice(8)) + seed
      const isToday = d === todayStr()
      const start = 8 * 60 + 5 + ((k * 7) % 30)
      let row = { date: d, in: hhmm(start), out: isToday ? null : hhmm(start + 572 + ((k * 3) % 20)) }
      const habit = HABIT[p.id]
      if (habit === 'late' && k % 3 === 0) row = { date: d, in: hhmm(9 * 60 + 8 + ((k * 5) % 30)), out: isToday ? null : '18:35' }
      if (habit === 'early' && k % 3 === 1) row = { date: d, in: '08:20', out: isToday ? null : hhmm(17 * 60 + 5 + (k % 20)) }
      if (habit === 'forget' && k % 4 === 2 && !isToday) row = { date: d, in: '08:15', out: null }
      if (k % 13 === 5 && !isToday) row = { date: d, status: 'leave', in: null, out: null }
      rows.push(row)
    }
    companyLogs[p.id] = rows
  }
  // Hôm nay của nhóm khớp với mục Bộ phận → Hôm nay.
  for (const m of teamToday) {
    const today = companyLogs[m.id]?.find((r) => r.date === todayStr())
    if (!today) continue
    Object.assign(today, { in: m.today.in ?? null, out: null, status: m.today.status === 'wfh' || m.today.status === 'leave' ? m.today.status : undefined })
  }
  // Tài khoản Nhân viên: ngày làm việc trước vào 11:05 (muộn 125 phút) nên hết quỹ 2 giờ, hôm nay vào 09:12, ra 17:50.
  // Trang chủ của người này hiện "Hôm nay đi muộn 12 phút, về sớm 40 phút" (29/12/2026). Ngày đầu kỳ lương thì quỹ vừa tính lại nên không hiện.
  const huyLast = companyLogs[huy.id].filter((r) => r.date < todayStr()).at(-1)
  if (huyLast) Object.assign(huyLast, { in: '11:05', out: '22:05', status: undefined })
  const huyToday = companyLogs[huy.id].find((r) => r.date === todayStr())
  if (huyToday) huyToday.out = '17:50'
  // Đơn nghỉ đột xuất đang chờ duyệt: hôm đó không đi làm nên máy không có giờ.
  const longOff = companyLogs[long.id].find((r) => r.date === B(2))
  if (longOff) Object.assign(longOff, { in: null, out: null, status: undefined })
  // Hôm nay: một người ở bộ phận khác vào muộn, một người chưa chấm công.
  const t23 = companyLogs['GEO-DEMO-23'].find((r) => r.date === todayStr())
  if (t23) Object.assign(t23, { in: '09:17', out: null, status: undefined })
  const t26 = companyLogs['GEO-DEMO-26'].find((r) => r.date === todayStr())
  if (t26) Object.assign(t26, { in: null, out: null, status: undefined })
  for (const h of teamHalf) {
    const row = companyLogs[h.who]?.find((r) => r.date === h.date)
    if (row) Object.assign(row, { in: h.in, out: h.out, status: undefined })
    const m = team.find((x) => x.id === h.who)
    approvals.push(mk('leave', m, h.status, leaveFields(m.probation ? 'Nghỉ không lương' : 'Nghỉ có phép', h.date, h.date, h.session === 'am' ? 'Đi khám răng' : 'Việc gia đình',
      { halfDay: true, halfDaySession: h.session, totalDays: 0.5, deductDays: 0.5 }), { days: 5 }))
  }
  // Log máy khớp với các đơn sửa giờ vào – ra minh họa: ngày có đơn thì máy thiếu đúng lần chấm được xin sửa.
  const adjustments = []
  for (const r of approvals.filter((x) => x.kind === 'checkin')) {
    const logs = companyLogs[r.employeeId]
    const row = logs?.find((x) => x.date === r.fields.date)
    if (!row) continue
    Object.assign(row, { status: undefined, in: r.fields.timeIn ? null : row.in ?? '08:12', out: r.fields.timeOut ? null : row.out ?? '17:50' })
    if (r.status === 'approved') {
      adjustments.push({ id: `ADJ-${r.id}`, employee: r.employeeId, date: r.fields.date, in: r.fields.timeIn || row.in, out: r.fields.timeOut || row.out,
        reason: `Theo đơn ${r.id}: ${r.fields.reason}`, by: personas.hr.name, at: r.history.at(-1).at, request: r.id })
    }
  }

  // allocated = số ngày phép năm đã tích lũy tới nay (theo tháng làm việc chính thức, tối đa 12).
  const teamLeave = [
    { ...ha, official: false, allocated: 0, used: 0, pending: 0 },
    { ...huy, official: true, allocated: 11, used: 6.5, pending: 0 },
    { ...lan, official: true, allocated: 9, used: 7, pending: 0 },
    { ...long, official: true, allocated: 11, used: 9.5, pending: 1.5 },
    { ...bao, official: true, allocated: 3, used: 1, pending: 0 },
  ]

  const huyRatings = Object.fromEntries(probationCriteria.map((c, i) => [c.title, i % 3 === 0 ? 5 : 4]))
  const huyFeedback = {
    id: 'DEMO-PF-02', cycle: 'Đánh giá Quý 4/2026 (minh họa)', dueDate: D(20), employee: huy, template: staffTemplate,
    status: 'submitted', ratings: huyRatings, comment: 'Xử lý sự cố cụm Kubernetes nhanh, cần viết tài liệu vận hành đầy đủ hơn.',
    submittedAt: instantAgo({ days: 3 }), score: weightedScore(probationCriteria, huyRatings),
  }
  const appraisal = {
    mine: {
      id: 'DEMO-APR-01',
      cycle: 'Đánh giá Team Lead – Quý 4/2026',
      period: { from: D(-70), to: D(20) },
      template: teamLeadTemplate,
      status: 'open',
      selfRatings: null,
      selfReflection: '',
      feedbackReceived: [
        { ratings: { 'Tinh thần trách nhiệm': 5, 'Ngoại hình, tác phong': 4 }, comment: 'Chủ động hỗ trợ thành viên mới, buổi chia sẻ RAG rất thực tế.', at: instantAgo({ days: 5 }) },
      ],
    },
    // Phiếu của tài khoản không phải trưởng bộ phận: cấp Nhân viên. Nhận xét nhận được chính là phiếu DEMO-PF-02
    // mà trưởng bộ phận đã gửi, để hai phía khớp nhau.
    staffMine: {
      id: 'DEMO-APR-02',
      cycle: 'Đánh giá Quý 4/2026 (minh họa)',
      period: { from: D(-70), to: D(20) },
      template: staffTemplate,
      status: 'open',
      selfRatings: null,
      selfReflection: '',
      feedbackReceived: [{ ratings: huyRatings, comment: huyFeedback.comment, at: huyFeedback.submittedAt }],
    },
    tasks: [
      {
        id: 'DEMO-PF-01',
        cycle: 'Đánh giá quá trình thử việc (minh họa)',
        dueDate: D(4),
        employee: ha,
        template: probationTemplate,
        status: 'pending',
      },
      { id: 'DEMO-PF-03', cycle: 'Đánh giá Quý 4/2026 (minh họa)', dueDate: D(20), employee: lan, template: staffTemplate, status: 'pending' },
      { id: 'DEMO-PF-04', cycle: 'Đánh giá Team Lead – Quý 4/2026', dueDate: D(20), employee: long, template: teamLeadTemplate, status: 'pending' },
    ],
    done: [huyFeedback],
  }
  // Nhóm của trưởng bộ phận trong kỳ đánh giá đang mở: ai dùng mẫu nào, đã tự đánh giá chưa, phiếu nhận xét nào.
  const teamAppraisal = [
    { employeeId: ha.id, taskId: 'DEMO-PF-01', selfDone: true },
    { employeeId: huy.id, taskId: 'DEMO-PF-02', selfDone: true },
    { employeeId: lan.id, taskId: 'DEMO-PF-03', selfDone: false },
    { employeeId: long.id, taskId: 'DEMO-PF-04', selfDone: true },
    { employeeId: bao.id, taskId: null, selfDone: false },
  ]

  const notifications = [
    // Thông báo riêng của trưởng bộ phận minh họa (recipient): tài khoản khác không thấy (23/12/2026).
    { id: 'n1', recipient: me.name, kind: 'approval', title: 'Phạm Thu Hà gửi đơn nghỉ phép', body: `2 ngày, chờ bạn duyệt`, at: approvals[0].createdAt, read: false, to: { name: 'approval-detail', params: { id: approvals[0].id } } },
    { id: 'n2', kind: 'newsletter', title: 'Bản tin mới đã phát hành', body: w49.title, at: instantAgo({ hours: 26 }), read: false, to: { name: 'issue', params: { id: '2026-W49' } } },
    { id: 'n3', recipient: me.name, kind: 'appraisal', title: 'Bạn được giao nhận xét thử việc', body: 'Phạm Thu Hà · hạn trong 4 ngày', at: instantAgo({ days: 2 }), read: false, to: { name: 'feedback', params: { id: 'DEMO-PF-01' } } },
    { id: 'n4', recipient: me.name, kind: 'result', title: 'Đơn làm thêm giờ đã được duyệt', body: myRequests[1].approver, at: instantAgo({ days: 2, hours: 20 }), read: true, to: { name: 'request', params: { id: myRequests[1].id } } },
    { id: 'n5', recipient: me.name, kind: 'result', title: 'Đơn sửa giờ vào – ra bị từ chối', body: 'Xem lý do từ người duyệt', at: instantAgo({ days: 8, hours: 18 }), read: true, to: { name: 'request', params: { id: myRequests[3].id } } },
  ]

  // Đề nghị tuyển dụng (Job Requisition trong Frappe HR): trưởng bộ phận gửi, Ban Giám đốc duyệt, Phòng Nhân sự đăng tin.
  const departments = ['AI & ML Engineering', 'Data Platform', 'Địa kỹ thuật', 'Kinh doanh', 'Hành chính – Nhân sự', 'Tài chính – Kế toán']
  const designations = ['AI Engineer', 'MLOps Engineer', 'Data Engineer', 'Fullstack Engineer', 'Business Analyst', 'Kỹ sư địa kỹ thuật', 'Chuyên viên kinh doanh', 'Kế toán viên']
  const locations = ['Giảng Võ, Hà Nội', 'Làm việc từ xa']
  const reqHistory = (createdAt, by, extra = []) => [{ at: createdAt, by, action: 'submitted' }, ...extra]
  const requisitions = [
    {
      id: 'DEMO-JR-0007', designation: 'Data Engineer', department: 'AI & ML Engineering', positions: 1,
      expectedBy: W(30), compensation: null, requestedBy: me.name, createdAt: instantAgo({ hours: 6 }), status: 'open',
      reason: 'Mở rộng nhóm dữ liệu cho dự án nền tảng tri thức địa kỹ thuật, khối lượng ETL tăng gấp đôi từ quý 1.',
      description: 'Xây dựng pipeline ETL, quản lý data lake, kinh nghiệm Spark hoặc dbt.',
    },
    {
      id: 'DEMO-JR-0006', designation: 'Kỹ sư địa kỹ thuật', department: 'Địa kỹ thuật', positions: 2,
      expectedBy: W(45), compensation: 18000000, requestedBy: 'Ngô Thanh Bình', createdAt: instantAgo({ days: 1, hours: 2 }), status: 'open',
      reason: 'Thay thế một kỹ sư nghỉ việc và bổ sung nhân lực cho gói khảo sát đường sắt đô thị.',
      description: 'Tốt nghiệp ngành địa kỹ thuật hoặc xây dựng, biết đọc và lập hồ sơ khảo sát địa chất.',
    },
    // Ban Giám đốc đã duyệt, chờ Phòng Nhân sự đăng tin (24/12/2026).
    {
      id: 'DEMO-JR-0008', designation: 'Fullstack Engineer', department: 'AI & ML Engineering', positions: 1,
      expectedBy: W(40), compensation: 22000000, requestedBy: me.name, createdAt: instantAgo({ days: 3 }), status: 'approved',
      reason: 'Làm giao diện và API cho cổng tra cứu kết quả khảo sát, dự án bắt đầu từ tháng sau.',
      description: 'Ba năm kinh nghiệm Vue hoặc React và Python, đã làm sản phẩm có người dùng thật.',
      history: reqHistory(instantAgo({ days: 3 }), me.name, [{ at: instantAgo({ days: 1, hours: 3 }), by: personas.director.name, action: 'approved_director' }]),
    },
    {
      id: 'DEMO-JR-0004', designation: 'MLOps Engineer', department: 'AI & ML Engineering', positions: 1,
      expectedBy: W(10), compensation: null, requestedBy: me.name, createdAt: instantAgo({ days: 12 }), status: 'approved', jobId: 'mlops-engineer',
      reason: 'Vận hành nền tảng model serving cho các dự án AI đã nghiệm thu.',
      description: 'Kubernetes, CI/CD cho mô hình, giám sát model.',
      history: reqHistory(instantAgo({ days: 12 }), me.name, [{ at: instantAgo({ days: 11 }), by: personas.director.name, action: 'approved_director' }, { at: instantAgo({ days: 10 }), by: personas.hr.name, action: 'posted' }]),
    },
    {
      id: 'DEMO-JR-0003', designation: 'Chuyên viên kinh doanh', department: 'Kinh doanh', positions: 3,
      expectedBy: W(-5), compensation: null, requestedBy: 'Lý Hải Yến', createdAt: instantAgo({ days: 20 }), status: 'rejected',
      reason: 'Mở thị trường phía Nam.',
      description: 'Kinh nghiệm bán giải pháp phần mềm cho khối nhà nước.',
      history: reqHistory(instantAgo({ days: 20 }), 'Lý Hải Yến', [{ at: instantAgo({ days: 18 }), by: personas.director.name, action: 'rejected_director' }]),
    },
    {
      id: 'DEMO-JR-0005', designation: 'Business Analyst', department: 'Data Platform', positions: 1,
      expectedBy: W(60), compensation: 20000000, requestedBy: 'Đặng Minh Khoa', createdAt: instantAgo({ days: 5 }), status: 'on_hold',
      reason: 'Phân tích yêu cầu cho dự án cổng dữ liệu mở.',
      description: 'Hai năm kinh nghiệm BA, viết được tài liệu đặc tả và vẽ luồng nghiệp vụ.',
      history: reqHistory(instantAgo({ days: 5 }), 'Đặng Minh Khoa', [{ at: instantAgo({ days: 4 }), by: personas.director.name, action: 'on_hold' }]),
    },
    {
      id: 'DEMO-JR-0002', designation: 'Kế toán viên', department: 'Tài chính – Kế toán', positions: 1,
      expectedBy: W(-20), compensation: 15000000, requestedBy: 'Phan Thu Hương', createdAt: instantAgo({ days: 60 }), status: 'filled',
      reason: 'Thay người nghỉ thai sản.',
      description: 'Kế toán tổng hợp, thành thạo phần mềm kế toán.',
      history: reqHistory(instantAgo({ days: 60 }), 'Phan Thu Hương', [
        { at: instantAgo({ days: 58 }), by: personas.director.name, action: 'approved_director' },
        { at: instantAgo({ days: 30 }), by: personas.hr.name, action: 'filled' },
      ]),
    },
  ].map((r) => ({ ...r, history: r.history ?? reqHistory(r.createdAt, r.requestedBy) }))

  // Hồ sơ ứng tuyển của người ngoài công ty (Job Applicant). Tên, email, số điện thoại là giả lập.
  // Vị trí MLOps gắn đề nghị DEMO-JR-0004 của trưởng bộ phận minh họa, nên hồ sơ đạt vòng HR được chuyển cho người đó.
  // AI Engineer đã chọn trưởng bộ phận trên tin (data/jobs.js). Business Analyst là tin cũ chưa chọn ai: Phòng Nhân sự chọn khi
  // sàng lọc.
  const hrName = personas.hr.name
  const APPLICANT_JOBS = {
    'mlops-engineer': { jobTitle: 'MLOps Engineer (AI Platform)', requisitionId: 'DEMO-JR-0004' },
    'ai-engineer': { jobTitle: 'AI Engineer (LLM, Agents & Workflow)', requisitionId: null },
    'business-analyst': { jobTitle: 'Business Analyst', requisitionId: null },
  }
  const applicant = (n, name, jobId, source, ago, { stage = 'new', opinion = null, email, steps = [], referrer = '', coverLetter = '' } = {}) => {
    const appliedAt = instantAgo(ago)
    return {
      id: `DEMO-APP-${String(n).padStart(2, '0')}`, name, jobId, ...APPLICANT_JOBS[jobId], stage, opinion, source, referrer,
      email, phone: `0900 000 ${200 + n}`, coverLetter, appliedAt,
      // CV mẫu dùng chung (public/demo/cv-minh-hoa.pdf, dữ liệu giả) để thử màn xem CV trong app.
      cv: { name: `cv-${email.split('@')[0]}.pdf`, url: `${import.meta.env.BASE_URL}demo/cv-minh-hoa.pdf` },
      history: [{ at: appliedAt, by: hrName, action: 'added' }, ...steps],
    }
  }
  const applicants = [
    applicant(1, 'Trương Minh Đức', 'mlops-engineer', 'website', { days: 1 }, {
      email: 'minhduc.truong@example.com', coverLetter: 'Ba năm vận hành cụm Kubernetes cho hệ thống ML, quen Kubeflow và MLflow.',
    }),
    applicant(2, 'Lý Thu Hằng', 'mlops-engineer', 'website', { days: 4 }, {
      stage: 'shortlisted', email: 'thuhang.ly@example.com',
      coverLetter: 'Đã triển khai model serving bằng Triton cho hệ thống nhận dạng ảnh.',
      steps: [{ at: instantAgo({ days: 2 }), by: hrName, action: 'shortlisted' }],
    }),
    applicant(3, 'Phan Quốc Bảo', 'mlops-engineer', 'email', { days: 6 }, {
      stage: 'rejected', email: 'quocbao.phan@example.com',
      steps: [{ at: instantAgo({ days: 5 }), by: hrName, action: 'rejected' }],
    }),
    applicant(4, 'Đặng Thị Mai', 'mlops-engineer', 'referral', { days: 9 }, {
      stage: 'interview', opinion: 'fit', email: 'thimai.dang@example.com', referrer: 'Vũ Ngọc Lan',
      steps: [
        { at: instantAgo({ days: 7 }), by: hrName, action: 'shortlisted' },
        { at: instantAgo({ days: 6 }), by: me.name, action: 'fit' },
        { at: instantAgo({ days: 5, hours: 4 }), by: personas.director.name, action: 'approved_director' },
        { at: instantAgo({ days: 5 }), by: hrName, action: 'interview' },
        { at: instantAgo({ days: 5 }), by: hrName, action: 'emailed' },
      ],
    }),
    applicant(8, 'Tạ Quang Vinh', 'mlops-engineer', 'website', { days: 8 }, {
      stage: 'reviewed', opinion: 'unfit', email: 'quangvinh.ta@example.com',
      coverLetter: 'Một năm làm DevOps, đang học thêm về MLOps.',
      steps: [
        { at: instantAgo({ days: 6 }), by: hrName, action: 'shortlisted' },
        { at: instantAgo({ hours: 20 }), by: me.name, action: 'unfit' },
      ],
    }),
    // Ban Giám đốc đã duyệt, chờ Phòng Nhân sự mời phỏng vấn (25/12/2026).
    applicant(9, 'Cao Bảo Châu', 'mlops-engineer', 'website', { days: 7 }, {
      stage: 'approved', opinion: 'fit', email: 'baochau.cao@example.com',
      coverLetter: 'Bốn năm làm hạ tầng dữ liệu, hai năm gần đây phụ trách CI/CD cho mô hình.',
      steps: [
        { at: instantAgo({ days: 5 }), by: hrName, action: 'shortlisted' },
        { at: instantAgo({ days: 3 }), by: me.name, action: 'fit' },
        { at: instantAgo({ hours: 5 }), by: personas.director.name, action: 'approved_director' },
      ],
    }),
    // Ban Giám đốc từ chối, chờ Phòng Nhân sự gửi thư từ chối (25/12/2026).
    applicant(10, 'Võ Hải Đăng', 'mlops-engineer', 'website', { days: 7, hours: 2 }, {
      stage: 'declined', opinion: 'unfit', email: 'haidang.vo@example.com',
      coverLetter: 'Vừa tốt nghiệp, đã làm đồ án về phân loại ảnh.',
      steps: [
        { at: instantAgo({ days: 5 }), by: hrName, action: 'shortlisted' },
        { at: instantAgo({ days: 3 }), by: me.name, action: 'unfit' },
        { at: instantAgo({ hours: 4 }), by: personas.director.name, action: 'rejected_director' },
      ],
    }),
    applicant(5, 'Hồ Gia Khánh', 'ai-engineer', 'email', { hours: 3 }, { email: 'giakhanh.ho@example.com' }),
    applicant(6, 'Ngô Thanh Tâm', 'ai-engineer', 'referral', { days: 5 }, {
      stage: 'hold', email: 'thanhtam.ngo@example.com', referrer: 'Bùi Đức Long',
      steps: [{ at: instantAgo({ days: 3 }), by: hrName, action: 'hold' }],
    }),
    applicant(7, 'Lâm Hoài An', 'business-analyst', 'website', { days: 2 }, {
      email: 'hoaian.lam@example.com', coverLetter: 'Hai năm làm BA cho dự án cổng dịch vụ công.',
    }),
  ]
  // Lịch phỏng vấn minh họa: ngày làm việc thứ ba kể từ hôm nay, link họp giả.
  Object.assign(applicants.find((a) => a.id === 'DEMO-APP-04'), { interviewAt: `${W(3)}T09:30`, interviewPlace: 'https://meet.example.com/thg-mlops' })

  // Đơn xin nghỉ việc minh họa, mỗi đơn ở một bước để thử ba người duyệt và phần bàn giao.
  const resign = (emp, status, o) => {
    const createdAt = instantAgo({ days: o.ago })
    const submittedOn = D(-o.ago)
    const history = [{ at: createdAt, by: emp.name, action: 'submitted' }]
    const steps = [['approved_manager', o.approver ?? me.name], ['approved_hr', personas.hr.name], ['approved_director', personas.director.name]]
    const done = { pending_manager: 0, pending_hr: 1, pending_director: 2, approved: 3 }[status] ?? 0
    steps.slice(0, done).forEach(([action, by], i) => history.push({ at: instantAgo({ days: o.ago - i - 1 }), by, action }))
    return {
      id: o.id, status, createdAt, submittedOn, lastDay: o.lastDay,
      employee: { id: emp.id, name: emp.name, designation: emp.designation, department: emp.department ?? me.department },
      approverName: o.approver ?? me.name, contractType: o.contract,
      reasonCategory: o.reason, reasonNote: o.note ?? '', handoverTo: o.handoverTo ?? '', handoverNotes: o.handoverNotes ?? '',
      letter: null, signature: null, history, // không ký trên app (15/12/2026)
      clearance: status === 'approved' ? o.clearance : [],
      exit: status === 'approved' ? o.exit : undefined,
    }
  }
  const resignations = [
    resign(team.find((x) => x.id === 'GEO-DEMO-14'), 'pending_manager', {
      id: 'DEMO-NV-0004', ago: 1, lastDay: W(50), contract: 'Không xác định thời hạn', reason: 'Định hướng cá nhân',
      note: 'Chuyển sang mảng sản phẩm riêng.', handoverTo: 'Vũ Ngọc Lan', handoverNotes: 'Module báo cáo khối lượng, tài liệu API.',
    }),
    resign(team.find((x) => x.id === 'GEO-DEMO-13'), 'pending_hr', {
      id: 'DEMO-NV-0003', ago: 4, lastDay: W(16), contract: 'Xác định thời hạn 12–36 tháng', reason: 'Lý do gia đình',
      note: 'Chuyển về quê chăm bố mẹ.', handoverTo: 'Bùi Đức Long', handoverNotes: 'Pipeline dữ liệu quan trắc.',
    }),
    resign({ id: 'GEO-DEMO-61', name: 'Ngô Thanh Hải', designation: 'Kỹ sư địa kỹ thuật', department: 'Địa kỹ thuật' }, 'pending_director', {
      id: 'DEMO-NV-0002', ago: 9, lastDay: W(38), contract: 'Không xác định thời hạn', reason: 'Lương thưởng', approver: 'Đinh Công Minh',
    }),
    resign({ id: 'GEO-DEMO-62', name: 'Phan Thảo Vy', designation: 'Chuyên viên kinh doanh', department: 'Kinh doanh' }, 'approved', {
      id: 'DEMO-NV-0001', ago: 40, lastDay: W(6), contract: 'Không xác định thời hạn', reason: 'Môi trường làm việc', approver: 'Lý Hải Yến',
      clearance: [
        { key: 'laptop', label: 'Laptop và thiết bị', owner: 'hr', status: 'done', note: 'Đã nhận laptop, sạc', by: personas.hr.name, at: instantAgo({ days: 2 }) },
        { key: 'card', label: 'Thẻ từ, thẻ nhân viên', owner: 'hr', status: 'pending', note: '' },
        { key: 'advance', label: 'Tạm ứng chưa hoàn', owner: 'accounts', status: 'pending', note: '' },
        { key: 'expense', label: 'Công nợ, chi phí chưa quyết toán', owner: 'accounts', status: 'na', note: '', by: personas.hr.name, at: instantAgo({ days: 1 }) },
      ],
      // Phỏng vấn nghỉ việc đã hẹn.
      exit: { status: 'scheduled', at: `${W(2)}T14:00`, place: 'Phòng họp nhỏ, tầng 3', interviewer: personas.hr.name },
    }),
  ]

  // Danh bạ nhân viên cho Ban Giám đốc quản lý vai trò và quyền (Quản lý → Nhân viên). Tên giả, minh họa.
  // roles: vai trò gắn trên tài khoản (không gồm "employee"); trưởng bộ phận còn tự có khi có người báo cáo trực tiếp.
  const head = { id: 'GEO-DEMO-30', name: 'Nguyễn Hoài Nam', designation: 'Trưởng phòng Hành chính – Nhân sự', department: 'Hành chính – Nhân sự' }
  const P = (p, roles, reportsTo = '', extra = {}) => ({ id: p.id, name: p.name, designation: p.designation, department: p.department, roles, reportsTo, hasUser: true, overrides: {}, ...extra })
  const directory = [
    P(personas.director, ['director']),
    P(me, ['manager'], personas.director.id),
    ...team.map((m) => P(m, [], me.id)),
    P(head, ['hr'], personas.director.id),
    // THG: Phòng Nhân sự làm luôn kế toán (người dùng 14/12/2026), nên HR Executive giữ cả vai trò Kế toán.
    P(personas.hr, ['hr', 'accounts'], head.id),
    ...others.map((o) => P(o, [], '', o.id === 'GEO-DEMO-23' ? { hasUser: false } : {})),
  ]

  return {
    directory,
    me, personas, team, leaveTypes, balances, annualInfo, payslips, myRequests, approvals, attendance, teamToday, teamLeave, appraisal, teamAppraisal, notifications,
    roster, companyLogs, adjustments, reminder: { enabled: false },
    uploads: [], issues: [], requisitions, applicants, resignations, departments, designations, locations,
  }
}
