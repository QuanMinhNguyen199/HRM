import frappe
from frappe.desk.doctype.notification_log.notification_log import enqueue_create_notification

LABEL = {
    "Leave Application": "Đơn nghỉ phép",
    "THG Checkin Correction": "Đơn sửa giờ vào – ra",
    "THG Overtime Request": "Đơn làm thêm giờ",
}


def on_request_update(doc, method=None):
    """Báo cho người gửi khi trạng thái chuyển sang Đã duyệt hoặc Từ chối."""
    _check_split_pair(doc)
    if not doc.has_value_changed("status") or doc.status not in ("Approved", "Rejected"):
        return
    if doc.flags.thg_adjusted:
        return  # đơn sửa giờ duyệt trên app: thông báo kèm giờ đã chốt gửi từ api._apply_adjustment
    user = frappe.db.get_value("Employee", doc.employee, "user_id")
    if not user:
        return
    verb = "đã được duyệt" if doc.status == "Approved" else "bị từ chối"
    enqueue_create_notification(
        user,
        {
            "type": "Alert",
            "document_type": doc.doctype,
            "document_name": doc.name,
            "subject": f"{LABEL.get(doc.doctype, doc.doctype)} {verb}",
            "from_user": frappe.session.user,
        },
    )


def _check_split_pair(doc):
    """Kỳ nghỉ thiếu phép được tách thành hai đơn (phép năm + không lương). Trên app, duyệt, từ chối hay hủy một đơn
    thì đơn kia đi theo. Nếu một đơn đổi trạng thái ở nơi khác (vd. trong Desk) mà đơn kia vẫn chờ duyệt,
    báo Phòng Nhân sự để xử lý nốt đơn còn lại."""
    if doc.doctype != "Leave Application" or frappe.flags.thg_pair_cascade:
        return
    if not doc.has_value_changed("status") or doc.status not in ("Approved", "Rejected", "Cancelled"):
        return
    from thg_mobile.api import HR_ROLES, _pair_of, _role_users

    pair = _pair_of(doc)
    if not pair or pair.docstatus != 0 or pair.status != "Open":
        return
    users = [u for u in _role_users(HR_ROLES) if u != frappe.session.user]
    verb = {"Approved": "đã được duyệt", "Rejected": "bị từ chối", "Cancelled": "đã bị hủy"}[doc.status]
    if users:
        enqueue_create_notification(users, {
            "type": "Alert", "document_type": pair.doctype, "document_name": pair.name, "from_user": frappe.session.user,
            "subject": f"Đơn {doc.name} của {doc.employee_name} {verb}, đơn đi cùng {pair.name} vẫn chờ xử lý",
        })
