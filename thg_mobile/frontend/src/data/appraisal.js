// Cấu hình đánh giá lấy từ Moodboard/Docs/EAKRA (KRA.xlsx, Employee Feedback Criteria.xlsx,
// employee-performance-feedback.md và ảnh "Mẫu đánh giá Team Lead"). Đây là cấu hình THG đang chạy thử
// trên Frappe HR bản dev, chưa phải cấu hình chính thức.

export const probationKras = [
  { title: 'Hòa nhập văn hóa, nội quy & Môi trường làm việc', weight: 15, description: 'Nắm cơ cấu tổ chức, nội quy lao động, văn hóa công ty, sản phẩm/giải pháp cung cấp cho Nhà nước; cài đặt xong môi trường & công cụ làm việc.' },
  { title: 'Nắm bắt Mô tả công việc & Kế hoạch thử việc', weight: 15, description: 'Hiểu rõ nhiệm vụ vị trí, các văn bản/quy chế liên quan; lập kế hoạch thử việc chi tiết có kết quả đo lường được quản lý & HR thông qua.' },
  { title: 'Tham gia dự án & Phát triển kỹ năng chuyên môn', weight: 35, description: 'Trực tiếp tham gia dự án (tính năng nhỏ, API, tối ưu code, bug fixes, unit test), thực hiện review cùng mentor/nhóm và tự học công nghệ chuyên sâu.' },
  { title: 'Đóng góp chuyên sâu, Độc lập & Báo cáo cuối kỳ', weight: 35, description: 'Hoàn thành tác vụ độc lập với hỗ trợ tối thiểu, hiểu sâu kiến trúc & quy trình triển khai, đề xuất cải thiện hiệu suất/bảo mật, báo cáo & trình bày kết quả cuối kỳ thử việc.' },
]

export const probationCriteria = [
  'Khả năng nắm bắt công việc',
  'Kiến thức về công việc',
  'Chất lượng công việc',
  'Năng suất làm việc',
  'Tinh thần trách nhiệm',
  'Mối quan hệ đồng nghiệp/ khách hàng',
  'Kỹ năng giao tiếp',
  'Ngoại hình, tác phong',
  'Khả năng gắn bó với đơn vị',
  'Tuân thủ nội quy, quy định của Công ty',
].map((title) => ({ title, weight: 10 }))

// Mỗi cấp bậc (Nhân viên, Team Lead, Quản lý, Giám đốc, Ban Giám đốc…) có một Appraisal Template riêng,
// gán cho từng nhân viên trong Appraisal Cycle (tài liệu EAKRA mục 2.4). "level" là tên cấp hiện trên app.
export const teamLeadTemplate = {
  title: 'Mẫu đánh giá Team Lead',
  level: 'Team Lead',
  kras: [
    { title: 'Đào tạo & chia sẻ', weight: 50 },
    { title: 'Cải tiến quy trình', weight: 50 },
  ],
  criteria: [
    { title: 'Tinh thần trách nhiệm', weight: 50 },
    { title: 'Ngoại hình, tác phong', weight: 50 },
  ],
}

// Mẫu cấp Nhân viên: tài liệu EAKRA chưa có mẫu cho cấp này. Tên mẫu ghi rõ minh họa; KRA để trống (không tự đặt,
// rà soát 15/12/2026), tiêu chí lấy từ bộ tiêu chí THG. Trưởng bộ phận chỉ giao mục tiêu theo KRA có trong mẫu.
export const staffTemplate = {
  title: 'Mẫu đánh giá Nhân viên (minh họa)',
  level: 'Nhân viên',
  kras: [],
  criteria: probationCriteria,
}

export const probationTemplate = {
  title: 'Mẫu đánh giá thử việc',
  level: 'Thử việc',
  kras: probationKras,
  criteria: probationCriteria,
}

// Điểm trung bình có trọng số trên thang 5, giống cách Frappe HR tính Total Score.
// Mọi tiêu chí cùng trọng số thì trả số đó, để form nói một lần ở đầu thay vì lặp trên từng dòng.
export function sameWeight(criteria) {
  const w = criteria[0]?.weight
  return criteria.length > 1 && w != null && criteria.every((c) => c.weight === w) ? w : null
}

export function weightedScore(criteria, ratings) {
  let total = 0
  let weight = 0
  for (const c of criteria) {
    const r = ratings[c.title]
    if (r == null) continue
    total += (c.weight / 100) * r
    weight += c.weight
  }
  if (!weight) return null
  return total / (weight / 100)
}
