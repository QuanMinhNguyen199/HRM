import frappe
from frappe.desk.doctype.notification_log.notification_log import enqueue_create_notification

LABEL = {
    "Leave Application": "Đơn nghỉ phép",
    "THG Checkin Correction": "Đơn sửa giờ vào – ra",
    "THG Overtime Request": "Đơn làm thêm giờ",
    "Attendance Request": "Đơn công tác / Làm từ xa",
}


def request_recipients(doc):
    from thg_mobile.api import _line_manager, _perm_users
    # Ban Giám đốc chỉ nhận đơn của trưởng bộ phận, không nhận đơn của nhân viên (28/12/2026).
    users = {_line_manager(doc.employee)}
    if doc.doctype == "THG Checkin Correction":
        users.update(_perm_users("attendance.company"))
    elif doc.doctype == "Leave Application":
        users.add(doc.get("leave_approver"))
    elif doc.doctype == "THG Overtime Request":
        users.add(doc.get("approver"))
    owner = frappe.db.get_value("Employee", doc.employee, "user_id")
    return {u for u in users if u and u != owner}


def request_state(doc):
    if doc.docstatus == 2:
        return "Cancelled"
    if doc.doctype == "Attendance Request":
        return "Approved" if doc.docstatus == 1 else doc.get("thg_request_status") or "Open"
    return doc.get("status") or "Open"


def on_request_update(doc, method=None):
    """Submission, decisions and cancellation are logged once for each recipient."""
    from thg_mobile.notifications import emit
    from thg_mobile.api import HR_ROLES, _role_users
    _check_split_pair(doc)
    before = doc.get_doc_before_save()
    state = request_state(doc)
    if before and request_state(before) == state:
        return
    label = LABEL.get(doc.doctype, "Đơn công tác / Làm từ xa")
    event = f"state:{state}:{doc.modified}"
    if state == "Open":
        emit(request_recipients(doc), doc.doctype, doc.name, f"{label} mới chờ duyệt", event=f"new:{doc.name}")
    elif state == "Cancelled":
        emit(request_recipients(doc) | set(_role_users(HR_ROLES)), doc.doctype, doc.name,
             f"{label} đã bị hủy", event=event)
    elif state in ("Approved", "Rejected"):
        if doc.flags.thg_adjusted:
            return  # _apply_adjustment logs the result with the actual confirmed times.
        user = frappe.db.get_value("Employee", doc.employee, "user_id")
        verb = "đã được duyệt" if state == "Approved" else "bị từ chối"
        note = doc.get("decision_note") or getattr(doc.flags, "thg_decision_note", None) or ""
        if not note and state == "Rejected":
            note = frappe.utils.strip_html(frappe.db.get_value("Comment", {
                "reference_doctype": doc.doctype, "reference_name": doc.name, "comment_type": "Comment"},
                "content", order_by="creation desc") or "")
        emit([user], doc.doctype, doc.name, f"{label} {verb}", note, event=event)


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


def on_newsletter_update(doc, method=None):
    before = doc.get_doc_before_save()
    if doc.published and (not before or not before.published):
        frappe.enqueue("thg_mobile.notify.publish_newsletter_notifications", queue="long",
                       enqueue_after_commit=True, name=doc.name)


def publish_newsletter_notifications(name):
    from thg_mobile.notifications import emit
    doc = frappe.get_doc("THG Newsletter Issue", name)
    if not doc.published:
        return
    users = frappe.get_all("User", filters={"enabled": 1, "name": ["!=", "Guest"]},
                           pluck="name", limit_page_length=0)
    emit(users, doc.doctype, name, "Bản tin mới đã phát hành", doc.title or "", event="published")


def on_requisition_update(doc, method=None):
    from thg_mobile.api import _req_status, _perm_users
    from thg_mobile.notifications import emit
    if doc.flags.get("thg_skip_notify"):  # patch chuyển trạng thái hàng loạt: không gửi lại thông báo
        return
    before = doc.get_doc_before_save()
    state = _req_status(doc)
    if before and _req_status(before) == state:
        return
    # Ban Giám đốc duyệt (quyền requisitions.decide), Phòng Nhân sự đăng tin (jobs.manage), 24/12/2026.
    deciders = set(_perm_users("requisitions.decide"))
    if state == "open" and not before:
        emit(deciders, doc.doctype, doc.name, "Đề nghị tuyển dụng mới chờ Ban Giám đốc duyệt", event="new")
        return
    if state not in ("approved", "rejected", "on_hold"):
        return
    # Kết quả báo người gửi đề nghị và Phòng Nhân sự (đã duyệt thì Phòng Nhân sự đăng tin).
    users = set(_perm_users("jobs.manage")) | {frappe.db.get_value("Employee", doc.requested_by, "user_id")}
    title = {"approved": "Ban Giám đốc đã duyệt đề nghị tuyển dụng",
             "rejected": "Đề nghị tuyển dụng bị từ chối", "on_hold": "Đề nghị tuyển dụng tạm hoãn"}[state]
    emit(users, doc.doctype, doc.name, title,
         event=f"state:{state}:{doc.modified}")


def pending_approval_names(kind, user, employee, roles, company_attendance):
    from thg_mobile.api import KINDS, _decides_requests

    filters = {"docstatus": 0, "status": "Open", "employee": ["!=", employee or ""]}
    if kind == "checkin":
        if not company_attendance:
            return []
    elif not _decides_requests(roles):
        return []
    elif kind == "wfh":
        reports = frappe.get_all("Employee", filters={"reports_to": employee}, pluck="name") if employee else []
        if not reports:
            return []
        filters = {"docstatus": 0, "employee": ["in", reports]}
        return frappe.get_all(KINDS[kind], filters=filters, pluck="name",
                              or_filters=[["thg_request_status", "is", "not set"],
                                          ["thg_request_status", "=", "Open"]])
    else:
        filters["leave_approver" if kind == "leave" else "approver"] = user
    return frappe.get_all(KINDS[kind], filters=filters, pluck="name")


def pending_approval_count(user):
    from thg_mobile.api import KINDS, _employee, _overrides, _perms_for, _roles

    employee = _employee(user, required=False)
    roles = _roles(user)
    company_attendance = "attendance.company" in _perms_for(roles, _overrides(employee))
    return sum(len(pending_approval_names(kind, user, employee, roles, company_attendance)) for kind in KINDS)


def remind_pending():
    """11:00 and 16:00 server time: send one reminder per approver."""
    from datetime import timedelta
    from thg_mobile.api import KINDS, _approver_user, _perm_users
    from thg_mobile.notifications import PENDING_SUMMARY, emit, server_now

    now = server_now()
    if now.hour not in (11, 16):
        return
    slot = now.replace(minute=0, second=0, microsecond=0)
    recipients = set()
    for kind, doctype in KINDS.items():
        filters = {"docstatus": 0}
        if kind != "wfh":
            filters["status"] = "Open"
        names = frappe.get_all(doctype, filters=filters, pluck="name")
        if kind == "checkin":
            if names:
                recipients.update(_perm_users("attendance.company"))
            continue
        for name in names:
            doc = frappe.get_doc(doctype, name)
            if request_state(doc) == "Open":
                recipients.add(_approver_user(kind, doc))
    for user in sorted(recipients - {None, "", "Guest"}):
        count = pending_approval_count(user)
        if count:
            emit([user], "User", user, f"Bạn có {count} đơn chờ duyệt",
                 "Mở Duyệt đơn để xem danh sách.",
                 event=f"pending-summary:{slot}", expires=slot + timedelta(hours=1),
                 reminder=PENDING_SUMMARY, route={"name": "manage-approvals"})
