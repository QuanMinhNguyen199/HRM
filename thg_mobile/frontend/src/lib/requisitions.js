// Nhãn dùng chung cho đề nghị tuyển dụng (Job Requisition). Danh sách, chip đầu màn chi tiết và Quá trình xử lý đều lấy ở
// đây để một bước chỉ có một tên. Quy tắc nhãn chung với hồ sơ ứng tuyển (lib/applicants.js): bước đã xong ghi
// "<Vai trò> <việc>", bước đang chờ ghi "Chờ <vai trò> <việc>" (người dùng chốt 25/12/2026).
export const REQ_WAIT = {
  decide: 'Chờ Ban Giám đốc duyệt',
  post: 'Chờ Phòng Nhân sự đăng tin',
}

export const REQ_ACTION = {
  submitted: { label: 'Trưởng bộ phận gửi đề nghị', tone: 'info' },
  approved_director: { label: 'Ban Giám đốc duyệt', tone: 'approved' },
  rejected_director: { label: 'Ban Giám đốc từ chối', tone: 'rejected' },
  posted: { label: 'Phòng Nhân sự đăng tin', tone: 'approved' },
  unpublished: { label: 'Phòng Nhân sự gỡ tin', tone: 'neutral' },
  filled: { label: 'Phòng Nhân sự ghi đã tuyển đủ', tone: 'approved' },
  cancelled: { label: 'Trưởng bộ phận hủy đề nghị', tone: 'neutral' },
  // Chỉ có ở đề nghị xử lý trước 24/12/2026. "Đã duyệt", "Từ chối": không biết chắc vai trò người quyết định.
  approved_hr: { label: 'Phòng Nhân sự duyệt', tone: 'approved' },
  approved: { label: 'Đã duyệt', tone: 'approved' },
  rejected: { label: 'Từ chối', tone: 'rejected' },
  on_hold: { label: 'Tạm hoãn', tone: 'hold' },
}

// Bước đang chờ, null khi không còn ai phải làm gì. Đề nghị cũ đang tạm hoãn cũng chờ Ban Giám đốc quyết định.
export function reqWait(r) {
  if (['open', 'on_hold'].includes(r?.status)) return REQ_WAIT.decide
  return r?.status === 'approved' && !r.jobId ? REQ_WAIT.post : null
}
// Chip của đề nghị: bước đang chờ, hoặc kết quả. null: dùng nhãn trạng thái chung (Từ chối, Đã hủy, Đã tuyển đủ).
export function reqChip(r) {
  const wait = reqWait(r)
  if (wait) return { tone: 'pending', label: wait }
  return r?.status === 'approved' ? { tone: 'approved', label: 'Đã đăng tin' } : null
}
