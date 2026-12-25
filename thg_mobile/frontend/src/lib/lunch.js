// Đăng ký cơm trưa (15/12/2026). Server: api.py (get_lunch, set_lunch_days, LUNCH_*).
// Mỗi suất 50.000 đ, công ty hỗ trợ 35.000 đ, nhân viên trả 15.000 đ, trừ vào lương cuối kỳ (Additional Salary).
// Mặc định có ăn thứ Hai – thứ Sáu, không ăn thứ Bảy và Chủ nhật (ngày làm bù thì tự đăng ký, 25/12/2026); đổi được tới giờ chốt (server trả `cutoff`, hiện 10:20).
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { BriefcaseBusiness, Flag, ForkKnife, House, Island, Minus, Plus, X } from '@/lib/icons.js'

// Dấu của một ngày trên lịch: có ăn, không ăn, hoặc lý do tự tính không ăn (server trả `reason`).
// label: câu đầy đủ (Trang chủ, trình đọc màn hình); short: chú giải; explain: khi chạm ô đã khóa;
// auto: ngày tự tính không ăn (lễ, nghỉ, từ xa, công tác).
export const LUNCH_MARK = {
  eat: { icon: ForkKnife, short: 'Có ăn' },
  skip: { icon: X, short: 'Không ăn' },
  off: { icon: Plus, short: 'Đăng ký cuối tuần', label: 'Chưa đăng ký' },
  holiday: { icon: Flag, short: 'Lễ', label: 'Ngày lễ', explain: 'Ngày lễ, không có cơm.', auto: true },
  leave: { icon: Island, short: 'Nghỉ', label: 'Nghỉ cả ngày', explain: 'Ngày nghỉ cả ngày đã duyệt, không tính suất.', auto: true },
  wfh: { icon: House, short: 'Từ xa', label: 'Làm từ xa', explain: 'Ngày làm từ xa đã duyệt, không tính suất.', auto: true, cancel: 'làm từ xa' },
  duty: { icon: BriefcaseBusiness, short: 'Công tác', label: 'Công tác', explain: 'Ngày công tác đã duyệt, không tính suất.', auto: true, cancel: 'công tác' },
  before: { icon: Minus, short: 'Chưa áp dụng', label: 'Chưa áp dụng', explain: 'Ngày này chưa áp dụng đăng ký cơm trưa.' },
}

export const lunchMark = (d) => (d.reason ? d.reason : d.eat ? 'eat' : d.weekend ? 'off' : 'skip')
export const reasonLabel = (reason) => LUNCH_MARK[reason]?.label ?? 'Không áp dụng'

// Lưu có ăn / không ăn cho các ngày (Trang chủ và màn Cơm trưa dùng chung). Trả về phản hồi của server
// ({ changed, skipped, ...get_lunch }) hoặc null khi lỗi. Lỗi mạng đã được lớp API đổi thành câu dễ hiểu.
export async function saveLunchDays(dates, eat, month) {
  try {
    const res = await api.setLunchDays(dates, eat, month)
    if (res.skipped.length && !res.changed.length) toast(`Đã quá ${res.cutoff}, không đổi được nữa`, 'error', { key: 'lunch' })
    return res
  } catch (e) {
    toast(e.message, 'error', { key: 'lunch' })
    return null
  }
}
