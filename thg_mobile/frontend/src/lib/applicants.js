// Nhãn dùng chung cho hồ sơ ứng tuyển (Job Applicant + trường thg_stage, thg_opinion, thg_source).
// Luồng (người dùng chốt 25/12/2026): Phòng Nhân sự sàng lọc → trưởng bộ phận cho ý kiến → Ban Giám đốc duyệt hoặc
// từ chối → Phòng Nhân sự mời phỏng vấn (đã duyệt) hoặc gửi thư từ chối (bị từ chối). Quy tắc nhãn chung với đề nghị tuyển dụng (lib/requisitions.js): bước đã xong
// ghi "<Vai trò> <việc>", bước đang chờ ghi "Chờ <vai trò> <việc>".
// label: chip ở màn chi tiết, trùng chữ với bước đang chờ ở Quá trình xử lý. short: chip ở nhóm "Việc của bạn" của danh
// sách, nơi người đọc đã biết là việc của mình. Hồ sơ Ban Giám đốc đã quyết định thì short ghi kết quả theo màu riêng (shortTone:
// xanh lá, đỏ) để không lẫn với hồ sơ chờ sàng lọc, còn việc phải làm (todo) ghi ở dòng phụ (người dùng 25/12/2026).
export const STAGE = {
  new: { label: 'Chờ Phòng Nhân sự sàng lọc', short: 'Chờ sàng lọc', tone: 'pending', wait: true },
  hold: { label: 'Tạm giữ', short: 'Tạm giữ', tone: 'hold' },
  shortlisted: { label: 'Chờ trưởng bộ phận cho ý kiến', short: 'Chờ ý kiến', tone: 'pending', wait: true },
  reviewed: { label: 'Chờ Ban Giám đốc duyệt', short: 'Chờ duyệt', tone: 'pending', wait: true },
  approved: { label: 'Chờ Phòng Nhân sự mời phỏng vấn', short: 'Đã duyệt', shortTone: 'approved', todo: 'Chờ mời phỏng vấn', tone: 'pending', wait: true },
  declined: { label: 'Chờ Phòng Nhân sự gửi thư từ chối', short: 'Từ chối', shortTone: 'rejected', todo: 'Chờ gửi thư từ chối', tone: 'pending', wait: true },
  interview: { label: 'Đã mời phỏng vấn', short: 'Đã mời phỏng vấn', tone: 'approved' },
  rejected: { label: 'Đã loại', short: 'Đã loại', tone: 'rejected' },
}
// Bước đang chờ; hồ sơ tạm giữ vẫn chờ Phòng Nhân sự sàng lọc tiếp. null khi hồ sơ đã có kết quả.
export const stageWait = (stage) => (stage === 'hold' ? STAGE.new.label : STAGE[stage]?.wait ? STAGE[stage].label : null)

// Ý kiến của trưởng bộ phận, Ban Giám đốc đọc trước khi duyệt.
export const OPINION = {
  fit: { label: 'Phù hợp', tone: 'approved' },
  unfit: { label: 'Chưa phù hợp', tone: 'rejected' },
}

export const SOURCE = {
  website: 'Website',
  email: 'Email',
  referral: 'Người giới thiệu',
  other: 'Khác',
}

// Bước trong lịch sử xử lý hồ sơ.
export const STEP = {
  // Bước đầu của mọi hồ sơ, kể cả hồ sơ từ website (người dùng chốt 25/12/2026).
  added: { label: 'Phòng Nhân sự thêm hồ sơ', tone: 'info' },
  hold: { label: 'Phòng Nhân sự tạm giữ', tone: 'hold' },
  rejected: { label: 'Phòng Nhân sự loại', tone: 'rejected' },
  shortlisted: { label: 'Phòng Nhân sự sàng lọc: đạt', tone: 'approved' },
  fit: { label: 'Trưởng bộ phận: phù hợp', tone: 'approved' },
  unfit: { label: 'Trưởng bộ phận: chưa phù hợp', tone: 'rejected' },
  approved_director: { label: 'Ban Giám đốc duyệt', tone: 'approved' },
  rejected_director: { label: 'Ban Giám đốc từ chối', tone: 'rejected' },
  declined: { label: 'Phòng Nhân sự từ chối ứng viên', tone: 'rejected' },
  interview: { label: 'Phòng Nhân sự mời phỏng vấn', tone: 'approved' },
  emailed: { label: 'Phòng Nhân sự gửi email cho ứng viên', tone: 'info' },
}

// Hồ sơ đang ở bước của người xem (gồm cả hồ sơ tạm giữ của Phòng Nhân sự).
export const isMine = (a) => !!(a.canScreen || a.canReview || a.canApprove || a.canInvite || a.canSendRejection)
// Hồ sơ cần xử lý ngay: như trên, trừ hồ sơ đang tạm giữ.
export const isTodo = (a) => isMine(a) && a.stage !== 'hold'
