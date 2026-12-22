"""Durable in-app notifications; Web Push is queued only after the log commits.

Only generic, allowlisted text is ever sent to the lock screen. Detailed text stays in
Notification Log and is read through the authenticated app API.
"""
import hashlib
import json
from datetime import datetime
from html import escape
from urllib.parse import quote, urlencode
from zoneinfo import ZoneInfo

import frappe
from frappe.utils import get_datetime, now_datetime

TZ = ZoneInfo("Asia/Bangkok")
REQUESTS = {"Leave Application", "Attendance Request", "THG Checkin Correction", "THG Overtime Request"}
LEGACY_PENDING = "pending"
PENDING_SUMMARY = "pending-summary"
DETAILS = {
    "THG Newsletter Issue": ("issue", "/tin-tuc/ban-tin/"),
    "THG Workday Confirmation": ("workday", "/ngay-cong/"),
    "Job Requisition": ("requisition", "/quan-ly/de-nghi-tuyen-dung/"),
    "Job Applicant": ("applicant", "/quan-ly/ung-vien/"),
    "THG Job Post": ("job", "/tin-tuc/tuyen-dung/"),
    "THG Resignation Request": ("resignation", "/nghi-viec/"),
}
SAFE_BODY = {
    "Employee": "Bạn có lời nhắc chấm công. Mở app để kiểm tra.",
    "Employee Checkin": "Đã ghi nhận một lượt chấm công. Mở app để xem chi tiết.",
    "attendance-out": "Bạn chưa chấm công ra. Mở app để kiểm tra.",
    PENDING_SUMMARY: "Bạn có đơn chờ duyệt. Mở app để xem danh sách.",
    "THG Lunch Choice": "Bạn có thông báo về cơm trưa. Mở app để kiểm tra.",
    "THG Workday Confirmation": "Bạn có thông báo về phiếu ngày công. Mở app để kiểm tra.",
    "THG Newsletter Issue": "Bản tin mới đã phát hành. Mở app để đọc.",
    "Job Requisition": "Bạn có thông báo về đề nghị tuyển dụng. Mở app để kiểm tra.",
    "Job Applicant": "Có cập nhật hồ sơ ứng tuyển. Mở app để xem.",
}


def server_now():
    # Frappe returns a naive datetime in the site's timezone (migration sets Bangkok).
    return now_datetime()


def inbox_scope():
    # Preserve old reminders in the database while excluding them before pagination and unread counts.
    return {"filters": {"for_user": frappe.session.user},
            "or_filters": [["thg_push_reminder", "is", "not set"],
                           ["thg_push_reminder", "!=", LEGACY_PENDING]]}


def target(doc):
    saved = doc.get("thg_mobile_target")
    if saved:
        return json.loads(saved)
    doctype, name = doc.document_type, doc.document_name
    if doctype in REQUESTS and name:
        return {"name": "request", "params": {"id": name}}
    if doctype in DETAILS and name:
        return {"name": DETAILS[doctype][0], "params": {"id": name}}
    if doctype == "THG Lunch Choice":
        return {"name": "lunch"}
    if doctype == "THG Attendance Adjustment":
        date = frappe.db.get_value(doctype, name, "date")
        return {"name": "attendance", **({"query": {"ngay": str(date)}} if date else {})}
    if doctype in ("Employee", "Employee Checkin"):
        return {"name": "attendance"}
    if doctype in ("Appraisal", "Employee Performance Feedback") and name:
        # Người nhận là người được đánh giá: mở Đánh giá của tôi. Người nhận là người nhận xét (trưởng bộ phận):
        # mở thẳng phiếu nhận xét (22/12/2026); phiếu nhận xét cấp dưới không còn nằm ở Cá nhân.
        appraisal = name if doctype == "Appraisal" else frappe.db.get_value(doctype, name, "appraisal")
        employee = frappe.db.get_value("Appraisal", appraisal, "employee") if appraisal else None
        user = doc.get("for_user") or frappe.session.user
        mine = frappe.db.get_value("Employee", {"user_id": user}, "name")
        if appraisal and employee and mine and employee != mine:
            return {"name": "feedback", "params": {"id": appraisal}}
        return {"name": "appraisal"}
    return {"name": "notifications"}


def target_url(route):
    name = route.get("name")
    ident = quote(str((route.get("params") or {}).get("id", "")), safe="")
    if name == "request":
        path = "/don-tu/" + ident
    elif name == "feedback":
        path = "/danh-gia/nhan-xet/" + ident
    else:
        path = next((prefix + ident for kind, prefix in DETAILS.values() if kind == name), None)
    path = path or {"attendance": "/ca-nhan/cham-cong", "lunch": "/com-trua",
                    "manage-approvals": "/quan-ly/duyet-don",
                    "appraisal": "/danh-gia", "notifications": "/thong-bao"}.get(name, "/thong-bao")
    query = urlencode(route.get("query") or {})
    return "/thg" + path + ("?" + query if query else "")


def emit(users, doctype, name, subject, body="", *, event, route=None, expires=None, reminder=None, employee=None):
    """One log per recipient/event, even when hooks or scheduler retry concurrently."""
    if isinstance(users, str):
        users = [users]
    done = []
    for user in sorted(set(filter(None, users)) - {"Guest"}):
        enabled = frappe.db.sql("select enabled from `tabUser` where name=%s for update", (user,))
        if expires and server_now() >= get_datetime(expires):
            continue
        if not enabled or not enabled[0][0]:
            continue
        key = hashlib.sha256(f"{user}:{doctype}:{name}:{event}".encode()).hexdigest()
        # A locking read sees a prior worker's committed event even when this transaction
        # already has an older repeatable-read snapshot from saving the business document.
        if frappe.db.sql("select name from `tabNotification Log` where thg_mobile_event=%s limit 1 for update", (key,)):
            continue
        values = {"doctype": "Notification Log", "for_user": user, "type": "Alert",
                  "document_type": doctype, "document_name": name, "subject": escape(subject),
                  "email_content": escape(body), "from_user": frappe.session.user,
                  "thg_mobile_event": key, "thg_push_reminder": reminder,
                  "thg_reminder_employee": employee,
                  "thg_push_expires_at": expires,
                  "thg_mobile_target": json.dumps(route, ensure_ascii=False) if route else None}
        done.append(frappe.get_doc(values).insert(ignore_permissions=True).name)
    return done


def on_log_insert(doc, method=None):
    """Bridge existing Notification Log producers as well as the new emit() API."""
    reminder = doc.get("thg_push_reminder")
    if reminder == LEGACY_PENDING:
        return
    if reminder != PENDING_SUMMARY and doc.document_type not in REQUESTS | {
            "THG Newsletter Issue", "THG Workday Confirmation", "Job Requisition", "Job Applicant",
            "THG Job Post", "Employee", "Employee Checkin", "THG Lunch Choice", "THG Attendance Adjustment"}:
        return
    frappe.enqueue("thg_mobile.notifications.deliver", queue="short", enqueue_after_commit=True,
                   notification_name=doc.name)


def deliver(notification_name):
    from thg_mobile.push import send
    n = frappe.get_doc("Notification Log", notification_name)
    reminder = n.get("thg_push_reminder")
    if reminder == LEGACY_PENDING:
        return 0
    if not frappe.db.get_value("User", n.for_user, "enabled"):
        return 0
    now = server_now()
    deadline = get_datetime(n.get("thg_push_expires_at")) if n.get("thg_push_expires_at") else None
    if deadline and now >= deadline:
        return 0
    if reminder:
        from thg_mobile.api import _lunch_days, _rows_by_employee, LUNCH_CUTOFF
        employee = n.get("thg_reminder_employee") or n.document_name
        if reminder in ("attendance", "attendance-out"):
            if str(frappe.conf.get("thg_attendance_reminder", 1)).lower() in ("0", "false"):
                return 0
            if str(frappe.defaults.get_user_default("thg_attendance_reminder", user=n.for_user)) != "1":
                return 0
            if reminder == "attendance-out":
                from thg_mobile.api import _untracked
                profile = frappe.db.get_value("Employee", employee, ["status", "user_id"], as_dict=True)
                if not profile or profile.status != "Active" or profile.user_id != n.for_user or _untracked([employee]):
                    return 0
            rows = _rows_by_employee([employee], str(now.date()), str(now.date())).get(employee) or []
            if not rows:
                return 0
            from thg_mobile.reminders import _due, checkout_deadline
            due = (checkout_deadline(rows[0], now) if reminder == "attendance-out"
                   else _due(rows[0], now.hour * 60 + now.minute))
            if not due:
                return 0
        elif reminder == "lunch":
            if str(frappe.conf.get("thg_lunch_reminder", 1)).lower() in ("0", "false"):
                return 0
            from thg_mobile.api import _lunch_reminder_on
            from thg_mobile.lunch_reminders import reminder_window
            if not _lunch_reminder_on(n.for_user) or not reminder_window(now, LUNCH_CUTOFF):
                return 0
            rows = _lunch_days([employee], str(now.date()), str(now.date())).get(employee) or []
            if not rows or not rows[0].get("eat") or rows[0].get("reason") or rows[0].get("locked"):
                return 0
        elif reminder == PENDING_SUMMARY:
            from thg_mobile.notify import pending_approval_count
            if not pending_approval_count(n.for_user):
                return 0
    ttl = max(1, int((deadline - now).total_seconds())) if deadline else 3600
    expires = deadline.replace(tzinfo=TZ).isoformat() if deadline else None
    body_key = reminder if reminder in ("attendance-out", PENDING_SUMMARY) else n.document_type
    body = SAFE_BODY.get(body_key, "Bạn có thông báo mới. Mở app để xem chi tiết.")
    url = target_url(target(n))
    url += ("&" if "?" in url else "?") + urlencode({"thong_bao": n.name})
    return send(n.for_user, "THG Nội bộ", body, url=url, tag=f"thg-{n.name}",
                ttl=ttl, expires_at=expires)
