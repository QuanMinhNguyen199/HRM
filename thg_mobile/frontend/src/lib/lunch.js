// Đăng ký cơm trưa (15/12/2026). Server: api.py (get_lunch, set_lunch_days, LUNCH_*).
// Mỗi suất 50.000 đ, công ty hỗ trợ 35.000 đ, nhân viên trả 15.000 đ, trừ vào lương cuối kỳ (Additional Salary).
// Mặc định có ăn mọi ngày làm việc (thứ Hai – thứ Sáu); đổi được tới 10:20 cùng ngày.
import { BriefcaseBusiness, Flag, ForkKnife, House, Island, Minus, X } from '@/lib/icons.js'

// Ngày tự tính là không ăn, kèm lý do (câu đầy đủ, dùng ở Trang chủ và cho trình đọc màn hình).
export const LUNCH_REASON = {
  holiday: 'Ngày lễ',
  leave: 'Nghỉ cả ngày',
  wfh: 'Làm từ xa',
  duty: 'Công tác',
  before: 'Chưa áp dụng',
}

// Icon và nhãn ngắn cho lịch và chú giải.
export const LUNCH_MARK = {
  eat: { icon: ForkKnife, short: 'Có ăn' },
  skip: { icon: X, short: 'Không ăn' },
  holiday: { icon: Flag, short: 'Lễ' },
  leave: { icon: Island, short: 'Nghỉ' },
  wfh: { icon: House, short: 'Từ xa' },
  duty: { icon: BriefcaseBusiness, short: 'Công tác' },
  before: { icon: Minus, short: 'Chưa áp dụng' },
}

export const lunchMark = (d) => (d.reason ? d.reason : d.eat ? 'eat' : 'skip')
