// Các mục nội dung của tin tuyển dụng, dùng chung cho form (JobEditView) và màn tin (JobView) để hai bên luôn cùng
// tên, cùng thứ tự (người dùng chốt 23/12/2026). Theo trang careers của THG: 1 Giới thiệu, 2 Mô tả công việc, 3 Yêu cầu,
// 4 Điểm cộng, 5 Quyền lợi, 6 Địa điểm làm việc (lấy từ ô Địa điểm), 7 Cách ứng tuyển.
// Cả sáu mục đều bắt buộc để mọi tin có cùng một khung (người dùng chốt 29/12/2026).
// common: nội dung gần như giống nhau giữa các tin, form tin mới điền sẵn theo tin đã đăng (sectionDefaults).
// list: mỗi dòng một ý, lưu thành danh sách. aliases: tên mục của tin cũ (đọc từ trang careers) được nhận vào mục này.
export const JOB_FIELDS = [
  { key: 'intro', heading: 'Giới thiệu', rows: 3, common: true },
  { key: 'duties', heading: 'Mô tả công việc', list: true, aliases: ['trọng tâm công việc'] },
  { key: 'reqs', heading: 'Yêu cầu', list: true, aliases: ['kỹ năng chính', 'kỹ năng'] },
  { key: 'plus', heading: 'Điểm cộng', list: true },
  { key: 'benefits', heading: 'Quyền lợi', list: true, common: true },
  { key: 'apply', heading: 'Cách ứng tuyển', rows: 2, common: true },
]
export const LOCATION_HEADING = 'Địa điểm làm việc'
const norm = (h) => (h ?? '').trim().toLowerCase()
export const jobFieldOf = (heading) => JOB_FIELDS.find((f) => norm(f.heading) === norm(heading) || f.aliases?.includes(norm(heading)))
export const isLocationSection = (s) => norm(s.heading) === norm(LOCATION_HEADING)
