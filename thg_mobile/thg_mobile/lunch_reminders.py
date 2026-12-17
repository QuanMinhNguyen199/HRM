"""Nhắc kiểm tra lựa chọn cơm trưa trước giờ khóa 20 phút."""
from datetime import datetime, timedelta

import frappe
from frappe.utils import get_datetime, now_datetime

TITLE = "Cơm trưa sắp chốt"
LEAD_MINUTES = 20


def reminder_window(now, cutoff):
    deadline = datetime.combine(now.date(), cutoff)
    return now.weekday() < 5 and deadline - timedelta(minutes=LEAD_MINUTES) <= now < deadline


def reminder_body(cutoff):
    return f"Đổi cơm trưa hôm nay trước {cutoff.strftime('%H:%M')} nếu cần"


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
        # Chỉ nhắc người đang Có ăn theo quyết định 17/12/2026.
        # Directors are included: their attendance exemption does not exclude lunch.
        if not row or not row.get("eat") or row.get("reason") or row.get("locked"):
            continue
        _notify(person, LUNCH_CUTOFF, now)


def _notify(person, cutoff, now):
    from thg_mobile.api import LUNCH_DOCTYPE
    from thg_mobile.notifications import emit
    if not reminder_window(now_datetime(), cutoff):
        return False
    deadline = datetime.combine(now.date(), cutoff)
    return bool(emit([person.user_id], LUNCH_DOCTYPE, None, TITLE, reminder_body(cutoff),
                     event=f"lunch:{now.date()}", reminder="lunch", expires=deadline, employee=person.name))


def deliver_push(notification_name, deadline):
    # Compatibility for jobs queued before the shared push pipeline was introduced.
    from thg_mobile.notifications import deliver
    if now_datetime() >= get_datetime(deadline):
        return 0
    return deliver(notification_name)
