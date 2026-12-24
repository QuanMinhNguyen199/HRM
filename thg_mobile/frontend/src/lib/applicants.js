// Nhãn dùng chung cho hồ sơ ứng tuyển (Job Applicant + trường thg_stage, thg_opinion, thg_source).
// Chỉ Phòng Nhân sự quyết định mời phỏng vấn hay loại; trưởng bộ phận chỉ xem hồ sơ và gửi ý kiến.
export const STAGE = {
  // Hồ sơ chưa sàng lọc (24/12/2026: Mới → Chờ sàng lọc, khớp Quá trình xử lý "Chờ Phòng Nhân sự sàng lọc"; màu chờ như
  // các trạng thái Chờ… khác). Chỉ Phòng Nhân sự thấy hồ sơ ở bước này.
  new: { label: 'Chờ sàng lọc', tone: 'pending' },
  hold: { label: 'Tạm giữ', tone: 'hold' },
  shortlisted: { label: 'Chờ trưởng bộ phận', tone: 'pending' },
  reviewed: { label: 'Chờ Phòng Nhân sự quyết định', tone: 'pending' },
  interview: { label: 'Mời phỏng vấn', tone: 'approved' },
  rejected: { label: 'Loại', tone: 'rejected' },
}

// Ý kiến của trưởng bộ phận gửi Phòng Nhân sự.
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
  received: { label: 'Nhận hồ sơ', tone: 'info' },
  added: { label: 'Thêm hồ sơ', tone: 'info' },
  hold: { label: 'Tạm giữ', tone: 'hold' },
  rejected: { label: 'Loại hồ sơ', tone: 'rejected' },
  shortlisted: { label: 'Đạt vòng hồ sơ', tone: 'approved' },
  fit: { label: 'Ý kiến: phù hợp', tone: 'approved' },
  unfit: { label: 'Ý kiến: chưa phù hợp', tone: 'rejected' },
  interview: { label: 'Mời phỏng vấn', tone: 'approved' },
  emailed: { label: 'Gửi email cho ứng viên', tone: 'info' },
}

// Hồ sơ người xem cần xử lý ngay: Phòng Nhân sự với hồ sơ mới và hồ sơ đã có ý kiến; trưởng bộ phận với hồ sơ chờ mình.
export const isTodo = (a) => (a.canScreen && a.stage !== 'hold') || a.canReview
