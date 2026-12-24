"""Đề nghị tuyển dụng một bước duyệt (người dùng chốt 24/12/2026): Ban Giám đốc duyệt, Phòng Nhân sự đăng tin.

Đề nghị theo luồng cũ đã qua Phòng Nhân sự và đang chờ Ban Giám đốc (status Pending, thg_director_pending = 1) bỏ cờ,
giữ Pending: Ban Giám đốc duyệt như mọi đề nghị đang chờ. Không gửi lại thông báo; Version ghi nhận việc đổi."""
import frappe


def execute():
    if not frappe.db.has_column("Job Requisition", "thg_director_pending"):
        return
    for name in frappe.get_all("Job Requisition", filters={"status": "Pending", "thg_director_pending": 1}, pluck="name"):
        d = frappe.get_doc("Job Requisition", name)
        d.thg_director_pending = 0
        d.flags.ignore_permissions = True
        d.flags.thg_skip_notify = True
        d.save()
