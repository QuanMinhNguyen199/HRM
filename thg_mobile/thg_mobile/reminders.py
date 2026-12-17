"""08:45 Bangkok time on working days; skip employees who already clocked in.

Only opted-in employees are reminded. Approved morning/full-day leave, WFH, duty,
company holidays and untracked employees are excluded. Expired queued reminders
are dropped; durable Notification Log events prevent duplicate sends.
"""
import frappe
from frappe.utils import cint, now_datetime, nowdate

from thg_mobile.api import REMINDER_DEFAULT, _rows_by_employee, _untracked

REMIND_IN_FROM = 8 * 60 + 45

TEXT = {
    "in": ("Bạn chưa chấm công vào", "Chấm công trước 9:00 để không bị tính đi muộn"),
    "half_in": ("Bạn chưa chấm công vào", "Hôm nay bạn nghỉ nửa ngày. Chấm công khi bắt đầu buổi làm."),
}


def _due_half(row, now_min):
    # Nghỉ sáng đã duyệt: không nhắc vào lúc 08:45; đơn chưa rõ buổi cũng không suy đoán.
    session = (row.get("half") or {}).get("session")
    return "half_in" if session == "pm" and not row["in"] and 525 <= now_min < 530 else None


def _due(row, now_min):
    if row.get("excused") == "half":
        return _due_half(row, now_min)
    if row.get("excused") or row["status"] in ("leave", "wfh"):
        return None
    return "in" if not row["in"] and 525 <= now_min < 530 else None


def run():
    if not cint(frappe.conf.get("thg_attendance_reminder", 1)):
        return
    now = now_datetime()
    if now.weekday() >= 5:
        return
    now_min = now.hour * 60 + now.minute
    if now_min < REMIND_IN_FROM:
        return
    users = frappe.get_all("DefaultValue", filters={"defkey": REMINDER_DEFAULT, "defvalue": "1"}, pluck="parent", limit_page_length=0)
    if not users:
        return
    people = frappe.get_all("Employee", filters={"user_id": ["in", users], "status": "Active"}, fields=["name", "user_id"], limit_page_length=0)
    skip = _untracked([p.name for p in people])  # Ban Giám đốc không bị chấm công, không nhắc
    people = [p for p in people if p.name not in skip]
    today = nowdate()
    rows = _rows_by_employee([p.name for p in people], today, today)
    for p in people:
        day = rows.get(p.name) or []
        if not day or day[0]["date"] != today:  # ngày nghỉ theo lịch công ty
            continue
        kind = _due(day[0], now_min)
        if not kind:
            continue
        _notify(p, kind)



def _notify(person, kind):
    from datetime import datetime, time
    from thg_mobile.notifications import emit
    now = now_datetime()
    title, body = TEXT[kind]
    return emit([person.user_id], "Employee", person.name, title, body,
                event=f"attendance:{now.date()}", reminder="attendance",
                expires=datetime.combine(now.date(), time(8, 50)))
