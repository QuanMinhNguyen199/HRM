"""Nhắc kiểm tra lựa chọn cơm trưa trước giờ khóa 20 phút."""
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import frappe
from frappe.utils import get_datetime, get_system_timezone, now_datetime

TITLE = "Cơm trưa sắp chốt"
LEAD_MINUTES = 20


def reminder_window(now, cutoff):
    deadline = datetime.combine(now.date(), cutoff)
    return now.weekday() < 5 and deadline - timedelta(minutes=LEAD_MINUTES) <= now < deadline


def reminder_body(cutoff):
    return f"Nếu cần đổi lựa chọn cơm trưa hôm nay, hãy cập nhật trước {cutoff.strftime('%H:%M')}."


def run():
    from thg_mobile.api import LUNCH_CUTOFF, LUNCH_DOCTYPE, _lunch_days
    if str(frappe.conf.get("thg_lunch_reminder", 1)).lower() in ("0", "false"):
        return
    now = now_datetime()
    if not reminder_window(now, LUNCH_CUTOFF) or not frappe.db.table_exists(LUNCH_DOCTYPE):
        return
    people = frappe.get_all("Employee", filters={"status": "Active", "user_id": ["is", "set"]},
                            fields=["name", "user_id"], order_by="name asc", limit_page_length=0)
    if not people:
        return
    enabled = set(frappe.get_all("User", filters={"name": ["in", [p.user_id for p in people]], "enabled": 1},
                                 pluck="name", limit_page_length=0))
    # Người đã tự tắt nhắc cơm trưa ở Cá nhân → Thông báo (mặc định bật, nên chỉ cần lọc người ghi "0").
    off = set(frappe.get_all("DefaultValue", filters={"parent": ["in", list(enabled) or [""]],
                                                      "defkey": "thg_lunch_reminder", "defvalue": "0"},
                             pluck="parent", limit_page_length=0))
    people = [p for p in people if p.user_id in enabled and p.user_id not in off]
    date = str(now.date())
    choices = _lunch_days([p.name for p in people], date, date)
    for person in people:
        row = next(iter(choices.get(person.name) or []), None)
        # Both "có ăn" and voluntarily "không ăn" can still be changed before cutoff.
        # Directors are included: their attendance exemption does not exclude lunch.
        if not row or row.get("reason") or row.get("locked"):
            continue
        _notify(person, LUNCH_CUTOFF, now)


def _notify(person, cutoff, now):
    from thg_mobile.api import LUNCH_DOCTYPE
    # Lock the user, then check a durable daily record. Cache eviction/retries must not resend.
    frappe.db.sql("select name from `tabUser` where name=%s for update", (person.user_id,))
    date = str(now.date())
    existing = frappe.db.sql("""select name from `tabNotification Log`
        where for_user=%s and document_type=%s and subject=%s
        and creation >= %s and creation < %s limit 1 for update""",
        (person.user_id, LUNCH_DOCTYPE, TITLE, date, str(now.date() + timedelta(days=1))))
    if existing:
        return False
    # A job can have waited on the lock until after the deadline.
    if not reminder_window(now_datetime(), cutoff):
        return False
    notification = frappe.get_doc({"doctype": "Notification Log", "for_user": person.user_id,
        "type": "Alert", "document_type": LUNCH_DOCTYPE, "subject": TITLE, "email_content": reminder_body(cutoff)})
    notification.insert(ignore_permissions=True)
    deadline = datetime.combine(now.date(), cutoff)
    frappe.enqueue("thg_mobile.lunch_reminders.deliver_push", queue="short", enqueue_after_commit=True,
                   notification_name=notification.name, deadline=str(deadline))
    return True


def deliver_push(notification_name, deadline):
    from thg_mobile.api import LUNCH_DOCTYPE
    from thg_mobile.push import send
    deadline, now = get_datetime(deadline), now_datetime()
    remaining = int((deadline - now).total_seconds())
    if remaining <= 0:
        return 0
    notification = frappe.get_doc("Notification Log", notification_name)
    if notification.document_type != LUNCH_DOCTYPE or not frappe.db.get_value("User", notification.for_user, "enabled"):
        return 0
    expires_at = deadline.replace(tzinfo=ZoneInfo(get_system_timezone())).isoformat()
    return send(notification.for_user, notification.subject, notification.email_content, url="/thg/com-trua",
                tag=f"thg-lunch-{now.date()}", ttl=remaining, expires_at=expires_at)
