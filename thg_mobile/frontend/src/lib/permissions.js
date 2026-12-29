// Vai trò và quyền theo tính năng (14/12/2026). Giống api.py (PERMS, APP_ROLE_FRAPPE).
// Mỗi vai trò cho sẵn một bộ quyền; Ban Giám đốc bật/tắt riêng từng quyền cho từng người ở Quản lý → Nhân viên.
// Quyền duyệt theo chuỗi (đơn của nhóm, các bước đơn nghỉ việc, bước cuối đề nghị tuyển dụng) đi theo vai trò.
// Vai trò gán trong Frappe Desk, app chỉ đọc (người dùng chốt 29/12/2026).
export const APP_ROLES = [
  { key: 'manager', label: 'Trưởng bộ phận' },
  { key: 'hr', label: 'Phòng Nhân sự' },
  { key: 'director', label: 'Ban Giám đốc' },
  { key: 'accounts', label: 'Kế toán' },
]
export const ROLE_LABEL = Object.fromEntries(APP_ROLES.map((r) => [r.key, r.label]))

export const PERMS = [
  { key: 'attendance.company', label: 'Chấm công toàn công ty, duyệt đơn sửa giờ vào – ra', roles: ['hr'] },
  { key: 'news.publish', label: 'Đăng bản tin', roles: ['hr'] },
  { key: 'jobs.manage', label: 'Tạo, sửa, gỡ tin tuyển dụng', roles: ['hr'] },
  // Ban Giám đốc duyệt đề nghị tuyển dụng, Phòng Nhân sự đăng tin sau khi duyệt (người dùng chốt 24/12/2026).
  { key: 'requisitions.decide', label: 'Duyệt đề nghị tuyển dụng', roles: ['director'] },
  // Hồ sơ ứng tuyển (người dùng chốt 25/12/2026): Phòng Nhân sự sàng lọc và mời phỏng vấn, Ban Giám đốc duyệt.
  { key: 'applicants.manage', label: 'Sàng lọc hồ sơ ứng tuyển, mời phỏng vấn', roles: ['hr'] },
  { key: 'applicants.decide', label: 'Duyệt hồ sơ ứng tuyển', roles: ['director'] },
  { key: 'assets.manage', label: 'Quản lý tài sản: thêm, cấp, thu hồi', roles: ['hr'] },
  { key: 'employees.manage', label: 'Quản lý nhân viên và quyền riêng', roles: ['director'] },
]

// Quyền có được từ vai trò, rồi áp phần Ban Giám đốc bật/tắt riêng ({ key: true | false }).
export function permsFor(roles, overrides = {}) {
  const out = new Set(PERMS.filter((p) => p.roles.some((r) => roles.includes(r))).map((p) => p.key))
  for (const [k, v] of Object.entries(overrides ?? {})) (v ? out.add(k) : out.delete(k))
  return [...out].sort()
}

// Ai thấy tab Quản lý: có một vai trò quản lý, hoặc được bật riêng một quyền quản lý.
// Kế toán: phát hành phiếu xác nhận ngày công (Quản lý → Ngày công), và mục Nghỉ việc khi chức năng đó bật.
export const MANAGE_ACCESS = ['manager', 'hr', 'director', 'accounts', ...PERMS.map((p) => p.key)]
