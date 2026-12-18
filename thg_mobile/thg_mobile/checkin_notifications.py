"""Confirm scans after Frappe HR has committed the Employee Checkin."""
from datetime import timedelta

import frappe
from frappe.utils import get_datetime, now_datetime

from thg_mobile.api import _untracked
from thg_mobile.notifications import emit

CONFIRMATION_WINDOW = timedelta(hours=1)
SUBJECT = {"IN": "Đã ghi nhận chấm công vào", "OUT": "Đã ghi nhận chấm công ra"}


def on_checkin_insert(doc, method=None):
    at = get_datetime(doc.time)
    if at <= now_datetime() < at + CONFIRMATION_WINDOW:
        frappe.enqueue("thg_mobile.checkin_notifications.confirm", queue="short",
                       enqueue_after_commit=True, checkin_name=doc.name)


def confirm(checkin_name):
    checkin = frappe.db.get_value("Employee Checkin", checkin_name,
                                 ["employee", "time", "log_type"], as_dict=True)
    if not checkin:
        return
    at = get_datetime(checkin.time)
    deadline = at + CONFIRMATION_WINDOW
    if not at <= now_datetime() < deadline:
        return
    employee = frappe.db.get_value("Employee", checkin.employee, ["user_id", "status"], as_dict=True)
    if not employee or employee.status != "Active" or not employee.user_id or _untracked([checkin.employee]):
        return
    subject = SUBJECT.get(checkin.log_type, "Đã ghi nhận lượt chấm công")
    return emit([employee.user_id], "Employee Checkin", checkin_name, subject,
                f"Frappe HR đã nhận lượt chấm công lúc {at:%H:%M} ngày {at:%d/%m/%Y}.",
                event="checkin-recorded", expires=deadline,
                route={"name": "attendance", "query": {"ngay": str(at.date())}})
