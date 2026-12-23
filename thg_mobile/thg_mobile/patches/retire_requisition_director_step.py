"""Bỏ bước Ban Giám đốc duyệt đề nghị tuyển dụng (người dùng chốt 23/12/2026).

Đề nghị Phòng Nhân sự đã duyệt nhưng còn chờ Ban Giám đốc (status Pending, thg_director_pending = 1) chuyển sang
Open & Approved để Phòng Nhân sự đăng tin. Ghi thẳng vào DB, không gửi lại thông báo; Version ghi nhận việc đổi."""
import frappe


def execute():
    if not frappe.db.has_column("Job Requisition", "thg_director_pending"):
        return
    for name in frappe.get_all("Job Requisition", filters={"status": "Pending", "thg_director_pending": 1}, pluck="name"):
        d = frappe.get_doc("Job Requisition", name)
        d.status = "Open & Approved"
        d.thg_director_pending = 0
        d.flags.ignore_permissions = True
        d.flags.thg_skip_notify = True
        d.save()
