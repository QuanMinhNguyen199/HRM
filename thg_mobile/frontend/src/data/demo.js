// DỮ LIỆU MINH HỌA. Tên người, mã nhân viên, email, số điện thoại, loại nghỉ và số dư đều là giả lập,
// không phải dữ liệu Frappe HR của THG. Ngày tháng được tạo theo ngày hiện tại để bản demo luôn "mới".
import { todayStr, addDays, isWeekend, instantAgo, workingDaysBetween, minutesBetween, pd } from '@/lib/dates.js'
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
    dateOfJoining: D(-2 * 365 - 40),
    employmentType: 'Chính thức',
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
    },
    hr: {
      ...me, id: 'GEO-DEMO-31', name: 'Trần Thu Trang', designation: 'HR Executive', department: 'Hành chính – Nhân sự',
      email: 'thutrang.tran@example.com', phone: '0900 000 131', dateOfJoining: D(-900), reportsTo: 'Nguyễn Hoài Nam', roles: ['employee', 'hr'],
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
    { name: 'Nghỉ phép năm', role: 'annual', allocated: 11, used: 8.5, pending: 1, unit: 'ngày', counts: true },
    { name: 'Nghỉ bù', role: 'comp', allocated: 2, used: 0.5, pending: 0, unit: 'ngày', counts: true },
    { name: 'Nghỉ có giấy chứng nhận bệnh viện', role: 'sick', allocated: null, used: 1, pending: 0, unit: 'ngày', counts: false, note: 'Không trừ vào phép năm' },
    { name: 'Nghỉ thai sản', role: 'maternity', allocated: null, used: 0, pending: 0, unit: 'ngày', counts: false },
    { name: 'Nghỉ việc riêng có lương (hiếu, hỉ)', role: 'other', allocated: null, used: 0, pending: 0, unit: 'ngày', counts: false },
    { name: 'Nghỉ không lương', role: 'lwp', allocated: null, used: 0, pending: 0, unit: 'ngày', counts: false },
  ]
  // Thông tin phép năm của tài khoản đang đăng nhập. maxAdvancePerRequest để trống: bản thật đọc từ
  // Leave Advance Settings của Frappe HR; bản minh họa không tự đặt con số.
  const annualInfo = { official: true, quota: 12, maxAdvancePerRequest: null }

  // Phiếu lương của ba tháng trước, đều đã gửi email. Số tiền là số minh họa, không theo thang lương của THG.
  const payslips = [1, 2, 3].map((back) => {
    const first = pd(todayStr()).with({ day: 1 }).subtract({ months: back })
    const last = first.add({ months: 1 }).subtract({ days: 1 })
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

  const shiftTypes = ['Ca hành chính', 'Ca sớm (07:00–16:00)', 'Ca muộn (10:00–19:00)']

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
    mk('leave', me, 'open', leaveFields('Nghỉ phép năm', W(8), W(8), 'Việc gia đình'), { hours: 20 }, { approver: me.reportsTo }),
    mk('ot', me, 'approved', { date: W(-3), fromTime: '18:00', toTime: '21:00', minutes: minutesBetween('18:00', '21:00'), reason: 'Triển khai bản cập nhật hệ thống ngoài giờ' }, { days: 3 }, { approver: me.reportsTo }),
    mk('wfh', me, 'approved', { reasonType: 'Work From Home', from: W(-6), to: W(-6), reason: 'Chờ thợ sửa điện tại nhà' }, { days: 8 }, { approver: me.reportsTo }),
    mk('checkin', me, 'rejected', { date: W(-10), timeIn: '08:25', timeOut: '17:40', reason: 'Quên chấm công ra' }, { days: 9 }, { approver: me.reportsTo, note: 'Dữ liệu máy chấm công đã có giờ ra 17:40, không cần sửa.' }),
    mk('leave', me, 'cancelled', leaveFields('Nghỉ bù', W(-15), W(-15), 'Nghỉ bù sau đợt OT'), { days: 18 }, { approver: me.reportsTo }),
  ]

  const [ha, huy, lan, long, bao] = team
  const approvals = [
    // Đang thử việc nên chưa có phép năm: đơn gửi thành nghỉ không lương.
    mk('leave', ha, 'open', leaveFields('Nghỉ không lương', W(3), W(4), 'Về quê dự đám cưới người thân'), { hours: 3 }),
    // Nghỉ đột xuất báo muộn quá 08:00 hôm sau: khi duyệt trừ phép x1,5.
    mk('leave', long, 'open', leaveFields('Nghỉ phép năm', W(-2), W(-2), 'Con ốm đột xuất, phải đưa đi khám', { notice: 'sudden', late: true, deductDays: 1.5, handover: 'Hoàng Gia Bảo nhận việc gấp' }), { hours: 7 }),
    mk('ot', huy, 'open', { date: W(-1), fromTime: '18:30', toTime: '22:00', minutes: minutesBetween('18:30', '22:00'), reason: 'Xử lý sự cố cụm Kubernetes' }, { hours: 5 }),
    mk('wfh', lan, 'open', { reasonType: 'On Duty', from: W(2), to: W(3), reason: 'Khảo sát dữ liệu tại văn phòng khách hàng' }, { hours: 26 }),
    mk('checkin', bao, 'open', { date: W(-2), timeIn: '08:20', timeOut: '', reason: 'Máy chấm công lỗi khi ra về' }, { days: 1, hours: 4 }),
    mk('shift', long, 'open', { shiftType: 'Ca muộn (10:00–19:00)', from: W(5), to: W(9), reason: 'Phối hợp với nhóm đối tác lệch múi giờ' }, { days: 2 }),
    mk('leave', huy, 'approved', leaveFields('Nghỉ có giấy chứng nhận bệnh viện', W(-4), W(-4), 'Sốt, đã đi khám', { notice: 'after', certificate: { name: 'giay-chung-nhan-minh-hoa.jpg', url: null } }), { days: 4 }),
    mk('leave', bao, 'rejected', leaveFields('Nghỉ phép năm', W(-1), W(1), 'Du lịch'), { days: 6 }, { note: 'Trùng đợt nghiệm thu với khách hàng, đề nghị dời sang tuần sau.' }),
  ]

  // Chấm công 30 ngày gần nhất của tôi. Chỉ lưu giờ vào – ra; trạng thái đi muộn, về sớm do adapter tính theo
  // quy tắc giờ công (lib/attendance.js). Ngày thường: vào 08:10–08:29, ra sau khi đủ 9,5 tiếng.
  const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
  const attendance = []
  for (let i = 0; i < 30; i++) {
    const date = D(-i)
    if (isWeekend(date)) continue
    let row
    if (i === 0) row = { date, in: '08:24', out: null }
    else if (date === myRequests[2].fields.from) row = { date, status: 'wfh', in: '08:31', out: '18:05' }
    else if (i === 1) row = { date, in: '09:22', out: '18:30' } // vào muộn 22 phút
    else if (i % 11 === 4) row = { date, in: '08:47', out: '17:52' } // về sớm 25 phút
    else if (i === 8) row = { date, in: '08:40', out: '17:40' } // về sớm 30 phút
    else if (i === 9) row = { date, in: '09:05', out: '18:45' } // vào muộn 5 phút, ra sau 18:30 không bù
    else if (date === myRequests[3].fields.date) row = { date, in: '08:25', out: '18:00' }
    else {
      const start = 8 * 60 + 10 + ((i * 7) % 20)
      row = { date, in: hhmm(start), out: hhmm(start + 570 + ((i * 5) % 25)) }
    }
    attendance.push(row)
  }

  const teamToday = [
    { ...ha, today: { status: 'present', in: '08:12' } },
    { ...huy, today: { status: 'present', in: '08:29' } },
    { ...lan, today: { status: 'wfh', in: '08:40' } },
    { ...long, today: { status: 'leave', note: 'Nghỉ phép năm' } },
    { ...bao, today: { status: 'absent' } },
  ]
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
      goals: [
        { kra: 'Đào tạo & chia sẻ', title: 'Tổ chức 3 buổi chia sẻ nội bộ về RAG', progress: 67 },
        { kra: 'Cải tiến quy trình', title: 'Chuẩn hóa quy trình review code của nhóm', progress: 40 },
      ],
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
      goals: [
        { kra: 'Hoàn thành công việc được giao', title: 'Đưa pipeline triển khai model lên môi trường production', progress: 75 },
        { kra: 'Phát triển chuyên môn', title: 'Viết tài liệu vận hành cụm Kubernetes', progress: 30 },
      ],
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
    { id: 'n1', kind: 'approval', title: 'Phạm Thu Hà gửi đơn nghỉ phép', body: `2 ngày, chờ bạn duyệt`, at: approvals[0].createdAt, read: false, to: { name: 'approval-detail', params: { id: approvals[0].id } } },
    { id: 'n2', kind: 'newsletter', title: 'Bản tin AI/LLM tuần 49 đã phát hành', body: `${w49.sections.reduce((n, s) => n + s.articles.length, 0)} bài trong ${w49.sections.length} chuyên mục`, at: instantAgo({ hours: 26 }), read: false, to: { name: 'issue', params: { id: '2026-W49' } } },
    { id: 'n3', kind: 'appraisal', title: 'Bạn được giao nhận xét thử việc', body: 'Phạm Thu Hà · hạn trong 4 ngày', at: instantAgo({ days: 2 }), read: false, to: { name: 'feedback', params: { id: 'DEMO-PF-01' } } },
    { id: 'n4', kind: 'result', title: 'Đơn làm thêm giờ đã được duyệt', body: myRequests[1].approver, at: instantAgo({ days: 2, hours: 20 }), read: true, to: { name: 'request', params: { id: myRequests[1].id } } },
    { id: 'n5', kind: 'result', title: 'Đơn sửa giờ vào – ra bị từ chối', body: 'Xem lý do từ người duyệt', at: instantAgo({ days: 8, hours: 18 }), read: true, to: { name: 'request', params: { id: myRequests[3].id } } },
  ]

  // Đề nghị tuyển dụng (Job Requisition trong Frappe HR): trưởng bộ phận gửi, Phòng Nhân sự duyệt.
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
    {
      id: 'DEMO-JR-0004', designation: 'MLOps Engineer', department: 'AI & ML Engineering', positions: 1,
      expectedBy: W(10), compensation: null, requestedBy: me.name, createdAt: instantAgo({ days: 12 }), status: 'approved', jobId: 'mlops-engineer',
      reason: 'Vận hành nền tảng model serving cho các dự án AI đã nghiệm thu.',
      description: 'Kubernetes, CI/CD cho mô hình, giám sát model.',
      history: reqHistory(instantAgo({ days: 12 }), me.name, [{ at: instantAgo({ days: 11 }), by: personas.hr.name, action: 'approved' }]),
    },
    {
      id: 'DEMO-JR-0003', designation: 'Chuyên viên kinh doanh', department: 'Kinh doanh', positions: 3,
      expectedBy: W(-5), compensation: null, requestedBy: 'Lý Hải Yến', createdAt: instantAgo({ days: 20 }), status: 'rejected',
      reason: 'Mở thị trường phía Nam.',
      description: 'Kinh nghiệm bán giải pháp phần mềm cho khối nhà nước.',
      history: reqHistory(instantAgo({ days: 20 }), 'Lý Hải Yến', [{ at: instantAgo({ days: 18 }), by: personas.hr.name, action: 'rejected', note: 'Ngân sách nhân sự quý này đã đủ. Gửi lại vào đầu quý sau kèm kế hoạch doanh thu.' }]),
    },
    {
      id: 'DEMO-JR-0005', designation: 'Business Analyst', department: 'Data Platform', positions: 1,
      expectedBy: W(60), compensation: 20000000, requestedBy: 'Đặng Minh Khoa', createdAt: instantAgo({ days: 5 }), status: 'on_hold',
      reason: 'Phân tích yêu cầu cho dự án cổng dữ liệu mở.',
      description: 'Hai năm kinh nghiệm BA, viết được tài liệu đặc tả và vẽ luồng nghiệp vụ.',
      history: reqHistory(instantAgo({ days: 5 }), 'Đặng Minh Khoa', [{ at: instantAgo({ days: 4 }), by: personas.hr.name, action: 'on_hold', note: 'Chờ hợp đồng dự án được ký, dự kiến cuối tháng.' }]),
    },
    {
      id: 'DEMO-JR-0002', designation: 'Kế toán viên', department: 'Tài chính – Kế toán', positions: 1,
      expectedBy: W(-20), compensation: 15000000, requestedBy: 'Phan Thu Hương', createdAt: instantAgo({ days: 60 }), status: 'filled',
      reason: 'Thay người nghỉ thai sản.',
      description: 'Kế toán tổng hợp, thành thạo phần mềm kế toán.',
      history: reqHistory(instantAgo({ days: 60 }), 'Phan Thu Hương', [
        { at: instantAgo({ days: 58 }), by: personas.hr.name, action: 'approved' },
        { at: instantAgo({ days: 30 }), by: personas.hr.name, action: 'filled' },
      ]),
    },
  ].map((r) => ({ ...r, history: r.history ?? reqHistory(r.createdAt, r.requestedBy) }))

  // Hồ sơ ứng tuyển của người ngoài công ty (Job Applicant). Tên, email, số điện thoại là giả lập.
  // Vị trí MLOps gắn đề nghị DEMO-JR-0004 của trưởng bộ phận minh họa, nên hồ sơ đạt vòng HR được chuyển cho người đó.
  // AI Engineer và Business Analyst không gắn đề nghị: Phòng Nhân sự tự quyết đến bước mời phỏng vấn.
  const hrName = personas.hr.name
  const APPLICANT_JOBS = {
    'mlops-engineer': { jobTitle: 'MLOps Engineer (AI Platform)', requisitionId: 'DEMO-JR-0004' },
    'ai-engineer': { jobTitle: 'AI Engineer (LLM, Agents & Workflow)', requisitionId: null },
    'business-analyst': { jobTitle: 'Business Analyst', requisitionId: null },
  }
  const applicant = (n, name, jobId, source, ago, { stage = 'new', opinion = null, email, steps = [], referrer = '', coverLetter = '', addedBy = null } = {}) => {
    const appliedAt = instantAgo(ago)
    return {
      id: `DEMO-APP-${String(n).padStart(2, '0')}`, name, jobId, ...APPLICANT_JOBS[jobId], stage, opinion, source, referrer,
      email, phone: `0900 000 ${200 + n}`, coverLetter, appliedAt,
      cv: { name: `cv-${email.split('@')[0]}.pdf`, url: null },
      history: [{ at: appliedAt, by: addedBy, action: addedBy ? 'added' : 'received' }, ...steps],
    }
  }
  const applicants = [
    applicant(1, 'Trương Minh Đức', 'mlops-engineer', 'website', { days: 1 }, {
      email: 'minhduc.truong@example.com', coverLetter: 'Ba năm vận hành cụm Kubernetes cho hệ thống ML, quen Kubeflow và MLflow.',
    }),
    applicant(2, 'Lý Thu Hằng', 'mlops-engineer', 'website', { days: 4 }, {
      stage: 'shortlisted', email: 'thuhang.ly@example.com',
      coverLetter: 'Đã triển khai model serving bằng Triton cho hệ thống nhận dạng ảnh.',
      steps: [{ at: instantAgo({ days: 2 }), by: hrName, action: 'shortlisted', note: 'Có kinh nghiệm model serving, đúng yêu cầu chính của đề nghị.' }],
    }),
    applicant(3, 'Phan Quốc Bảo', 'mlops-engineer', 'email', { days: 6 }, {
      stage: 'rejected', email: 'quocbao.phan@example.com', addedBy: hrName,
      steps: [{ at: instantAgo({ days: 5 }), by: hrName, action: 'rejected', note: 'Chưa làm Kubernetes, là yêu cầu bắt buộc của vị trí.' }],
    }),
    applicant(4, 'Đặng Thị Mai', 'mlops-engineer', 'referral', { days: 9 }, {
      stage: 'interview', opinion: 'fit', email: 'thimai.dang@example.com', referrer: 'Vũ Ngọc Lan', addedBy: hrName,
      steps: [
        { at: instantAgo({ days: 7 }), by: hrName, action: 'shortlisted' },
        { at: instantAgo({ days: 6 }), by: me.name, action: 'fit', note: 'Nên phỏng vấn kỹ thuật, ưu tiên trong tuần.' },
        { at: instantAgo({ days: 5 }), by: hrName, action: 'interview', note: 'Phỏng vấn kỹ thuật cùng trưởng bộ phận.' },
        { at: instantAgo({ days: 5 }), by: hrName, action: 'emailed', note: 'Thư mời phỏng vấn vị trí MLOps Engineer (AI Platform)' },
      ],
    }),
    applicant(8, 'Tạ Quang Vinh', 'mlops-engineer', 'website', { days: 8 }, {
      stage: 'reviewed', opinion: 'unfit', email: 'quangvinh.ta@example.com',
      coverLetter: 'Một năm làm DevOps, đang học thêm về MLOps.',
      steps: [
        { at: instantAgo({ days: 6 }), by: hrName, action: 'shortlisted' },
        { at: instantAgo({ hours: 20 }), by: me.name, action: 'unfit', note: 'Kinh nghiệm Kubernetes còn ít so với yêu cầu, chưa làm model serving.' },
      ],
    }),
    applicant(5, 'Hồ Gia Khánh', 'ai-engineer', 'email', { hours: 3 }, { email: 'giakhanh.ho@example.com', addedBy: hrName }),
    applicant(6, 'Ngô Thanh Tâm', 'ai-engineer', 'referral', { days: 5 }, {
      stage: 'hold', email: 'thanhtam.ngo@example.com', referrer: 'Bùi Đức Long', addedBy: hrName,
      steps: [{ at: instantAgo({ days: 3 }), by: hrName, action: 'hold', note: 'Chờ ứng viên gửi thêm dự án RAG đã làm.' }],
    }),
    applicant(7, 'Lâm Hoài An', 'business-analyst', 'website', { days: 2 }, {
      email: 'hoaian.lam@example.com', coverLetter: 'Hai năm làm BA cho dự án cổng dịch vụ công.',
    }),
  ]
  // Lịch phỏng vấn minh họa: ngày làm việc thứ ba kể từ hôm nay, link họp giả.
  Object.assign(applicants.find((a) => a.id === 'DEMO-APP-04'), { interviewAt: `${W(3)}T09:30`, interviewPlace: 'https://meet.example.com/thg-mlops' })

  return {
    me, personas, team, leaveTypes, annualInfo, payslips, shiftTypes, myRequests, approvals, attendance, teamToday, teamLeave, appraisal, teamAppraisal, notifications,
    uploads: [], issues: [], requisitions, applicants, departments, designations, locations,
  }
}
