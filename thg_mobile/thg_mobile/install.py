import frappe  # noqa: F401


def after_install():
    """Không tạo vai trò riêng nữa.

    Quyền trong app lấy theo vai trò chuẩn của Frappe HR:
    - "HR User" / "HR Manager": duyệt đề nghị tuyển dụng, tạo/sửa tin tuyển dụng, đăng bản tin PDF.
    - "Leave Approver" hoặc có nhân viên báo cáo trực tiếp: trưởng bộ phận.
    Hai vai trò cũ "THG Job Publisher", "THG Newsletter Editor" (nếu đã tạo) có thể xóa thủ công.

    Thêm trường tùy chỉnh cho Job Applicant (hồ sơ ứng tuyển), xem setup_fields.py.
    """
    from thg_mobile.setup_fields import setup

    setup()
    from thg_mobile.patches.add_notification_fields import execute
    execute()
