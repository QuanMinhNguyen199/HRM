"""Opt-in attendance reminders on working days.

The morning job checks for missing clock-in at 08:45. The afternoon job uses
the workday's required checkout time and skips employees with a recorded checkout.
"""
from datetime import datetime, time, timedelta

import frappe
from frappe.utils import cint, now_datetime

from thg_mobile.api import REMINDER_DEFAULT, _rows_by_employee, _untracked

REMIND_IN_FROM = 8 * 60 + 45
CHECKOUT_WINDOW = timedelta(minutes=10)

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
    now = now_datetime()
    now_min = now.hour * 60 + now.minute
    if not REMIND_IN_FROM <= now_min < REMIND_IN_FROM + 5:
        return
    for person, day in _reminder_days(now):
        kind = _due(day, now_min)
        if kind:
            _notify(person, kind)


def _reminder_days(now):
    if now.weekday() >= 5 or not cint(frappe.conf.get("thg_attendance_reminder", 1)):
        return
    users = frappe.get_all("DefaultValue", filters={"defkey": REMINDER_DEFAULT, "defvalue": "1"}, pluck="parent", limit_page_length=0)
    if not users:
        return
    people = frappe.get_all("Employee", filters={"user_id": ["in", users], "status": "Active"}, fields=["name", "user_id"], limit_page_length=0)
    skip = _untracked([p.name for p in people])  # Ban Giám đốc không bị chấm công, không nhắc
    people = [p for p in people if p.name not in skip]
    today = str(now.date())
    rows = _rows_by_employee([p.name for p in people], today, today)
    for person in people:
        days = rows.get(person.name) or []
        if days and days[0]["date"] == today:
            yield person, days[0]


def _notify(person, kind):
    from thg_mobile.notifications import emit
    now = now_datetime()
    title, body = TEXT[kind]
    return emit([person.user_id], "Employee", person.name, title, body,
                event=f"attendance:{now.date()}", reminder="attendance",
                expires=datetime.combine(now.date(), time(8, 50)))


def checkout_deadline(row, now):
    if (row["date"] != str(now.date()) or row.get("excused")
            or row["status"] in ("leave", "wfh") or not row["in"] or row["out"]
            or not row.get("requiredOut")):
        return None
    end = datetime.combine(now.date(), time.fromisoformat(row["requiredOut"]))
    deadline = end + CHECKOUT_WINDOW
    return deadline if end <= now < deadline else None


def run_checkout():
    from thg_mobile.notifications import emit

    now = now_datetime()
    if not time(17, 30) <= now.time() < time(18, 40):
        return
    for person, day in _reminder_days(now):
        deadline = checkout_deadline(day, now)
        if deadline:
            emit([person.user_id], "Employee", person.name, "Bạn chưa chấm công ra",
                 f"Giờ ra dự kiến hôm nay là {day['requiredOut']}. Hãy chấm công ra nếu bạn chuẩn bị rời nơi làm việc.",
                 event=f"attendance-out:{day['date']}", reminder="attendance-out", expires=deadline,
                 route={"name": "attendance", "query": {"ngay": day["date"]}})
