// Vai trò và quyền theo tính năng (14/12/2026). Giống api.py (PERMS, APP_ROLE_FRAPPE).
// Mỗi vai trò cho sẵn một bộ quyền; Ban Giám đốc bật/tắt riêng từng quyền cho từng người ở Quản lý → Nhân viên.
// Quyền duyệt theo chuỗi (đơn của nhóm, các bước đơn nghỉ việc, bước cuối đề nghị tuyển dụng) đi theo vai trò.
export const APP_ROLES = [
  { key: 'manager', label: 'Trưởng bộ phận', desc: 'Duyệt đơn của nhóm, đánh giá, gửi đề nghị tuyển dụng' },
  { key: 'hr', label: 'Phòng Nhân sự', desc: 'Chấm công công ty, tuyển dụng, bản tin, bước Nhân sự của đơn nghỉ việc' },
  { key: 'director', label: 'Ban Giám đốc', desc: 'Duyệt cuối đơn nghỉ việc và đề nghị tuyển dụng, quản lý nhân viên. Không bị chấm công' },
  { key: 'accounts', label: 'Kế toán', desc: 'Kiểm bàn giao tài chính khi nghỉ việc' },
]
export const ROLE_LABEL = Object.fromEntries(APP_ROLES.map((r) => [r.key, r.label]))

export const PERMS = [
  { key: 'attendance.company', label: 'Chấm công toàn công ty, sửa giờ chấm công, duyệt đơn sửa giờ vào – ra', roles: ['hr'] },
  { key: 'news.publish', label: 'Đăng bản tin', roles: ['hr'] },
  { key: 'jobs.manage', label: 'Tạo, sửa, gỡ tin tuyển dụng', roles: ['hr'] },
  { key: 'requisitions.decide', label: 'Duyệt đề nghị tuyển dụng (bước Phòng Nhân sự)', roles: ['hr'] },
  { key: 'applicants.manage', label: 'Sàng lọc hồ sơ ứng tuyển, gửi email ứng viên', roles: ['hr'] },
  { key: 'employees.manage', label: 'Quản lý nhân viên, vai trò và quyền', roles: ['director'] },
]

// Quyền có được từ vai trò, rồi áp phần Ban Giám đốc bật/tắt riêng ({ key: true | false }).
export function permsFor(roles, overrides = {}) {
  const out = new Set(PERMS.filter((p) => p.roles.some((r) => roles.includes(r))).map((p) => p.key))
  for (const [k, v] of Object.entries(overrides ?? {})) (v ? out.add(k) : out.delete(k))
  return [...out].sort()
}

// Ai thấy tab Quản lý: có một vai trò quản lý, hoặc được bật riêng một quyền quản lý.
export const MANAGE_ACCESS = ['manager', 'hr', 'director', 'accounts', ...PERMS.map((p) => p.key)]
