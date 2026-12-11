"""Nhắc quên chấm công. Chạy 5 phút một lần trong giờ làm, T2–T6 (hooks.py, scheduler_events).

Quy tắc (chốt ngày 11/12/2026):
- 08:45 chưa có giờ vào → "Bạn chưa chấm công vào". Chỉ nhắc tới 12:00, sau đó không nhắc nữa.
- Đã tới giờ đủ công (giờ vào + 9,5 tiếng) mà chưa có giờ ra → "Đừng quên chấm ra". Chỉ nhắc trong 2 tiếng sau đó.
- Bỏ qua ngày nghỉ theo lịch công ty, ngày có đơn nghỉ, công tác, làm từ xa đã duyệt.
- Mỗi loại nhắc tối đa một lần một ngày cho mỗi người.
- Chỉ gửi cho người đã bật Nhắc chấm công trong app, và chỉ khi công tắc chung `thg_attendance_reminder` trong
  site_config bật. Công tắc chung mặc định tắt: nếu máy chấm công đẩy log về Frappe chậm, người đã chấm vẫn bị nhắc.
"""

import frappe
from frappe.utils import cint, now_datetime, nowdate

from thg_mobile.api import REMINDER_DEFAULT, _mins, _rows_by_employee

REMIND_IN_FROM = 8 * 60 + 45
REMIND_IN_UNTIL = 12 * 60
REMIND_OUT_WINDOW = 120
DAY = 24 * 60 * 60

TEXT = {
    "in": ("Bạn chưa chấm công vào", "Chấm công trước 9:00 để không bị tính đi muộn."),
    "out": ("Đừng quên chấm ra", "Bạn đã đủ giờ làm hôm nay. Chấm ra trước khi về."),
}


def _due(row, now_min):
    if row.get("excused") or row["status"] in ("leave", "wfh"):
        return None
    if not row["in"]:
        return "in" if REMIND_IN_FROM <= now_min < REMIND_IN_UNTIL else None
    if not row["out"] and row["requiredOut"]:
        end = _mins(row["requiredOut"])
        return "out" if end <= now_min < end + REMIND_OUT_WINDOW else None
    return None


def run():
    if not cint(frappe.conf.get("thg_attendance_reminder")):
        return
    now = now_datetime()
    if now.weekday() >= 5:
        return
    now_min = now.hour * 60 + now.minute
    if now_min < REMIND_IN_FROM:
        return
    users = frappe.get_all("DefaultValue", filters={"defkey": REMINDER_DEFAULT, "defvalue": "1"}, pluck="parent")
    if not users:
        return
    people = frappe.get_all("Employee", filters={"user_id": ["in", users], "status": "Active"}, fields=["name", "user_id"])
    today = nowdate()
    rows = _rows_by_employee([p.name for p in people], today, today)
    for p in people:
        day = rows.get(p.name) or []
        if not day or day[0]["date"] != today:  # ngày nghỉ theo lịch công ty
            continue
        kind = _due(day[0], now_min)
        if not kind:
            continue
        key = f"thg_mobile:reminder:{kind}:{p.name}:{today}"
        if frappe.cache.get_value(key):
            continue
        frappe.cache.set_value(key, 1, expires_in_sec=DAY)
        _notify(p, kind)


def _notify(person, kind):
    from frappe.desk.doctype.notification_log.notification_log import enqueue_create_notification

    from thg_mobile.push import send

    title, body = TEXT[kind]
    enqueue_create_notification(person.user_id, {
        "type": "Alert", "document_type": "Employee", "document_name": person.name,
        "subject": title, "email_content": body,
    })
    try:
        send(person.user_id, title, body, url="/thg/ca-nhan/cham-cong", tag=f"thg-reminder-{kind}")
    except Exception:
        frappe.log_error(title="THG Mobile: nhắc chấm công lỗi")
