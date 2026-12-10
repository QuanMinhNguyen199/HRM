import frappe
from frappe.desk.doctype.notification_log.notification_log import enqueue_create_notification

LABEL = {
    "Leave Application": "Đơn nghỉ phép",
    "Shift Request": "Đơn đổi ca",
    "THG Checkin Correction": "Đơn sửa giờ vào – ra",
    "THG Overtime Request": "Đơn làm thêm giờ",
}


def on_request_update(doc, method=None):
    """Báo cho người gửi khi trạng thái chuyển sang Đã duyệt hoặc Từ chối."""
    if not doc.has_value_changed("status") or doc.status not in ("Approved", "Rejected"):
        return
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
