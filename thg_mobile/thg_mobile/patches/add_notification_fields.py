import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields


FIELDS = {
    "Notification Log": [
        {"fieldname": "thg_mobile_event", "fieldtype": "Data", "label": "THG notification event", "unique": 1, "hidden": 1, "read_only": 1},
        {"fieldname": "thg_mobile_target", "fieldtype": "Small Text", "label": "THG app target", "hidden": 1, "read_only": 1},
        {"fieldname": "thg_push_expires_at", "fieldtype": "Datetime", "label": "THG push expiry", "hidden": 1, "read_only": 1},
        {"fieldname": "thg_push_reminder", "fieldtype": "Data", "label": "THG reminder type", "hidden": 1, "read_only": 1},
        {"fieldname": "thg_reminder_employee", "fieldtype": "Link", "options": "Employee", "label": "THG reminder employee", "hidden": 1, "read_only": 1},
    ],
    "Attendance Request": [
        {"fieldname": "thg_request_status", "fieldtype": "Select", "options": "\nOpen\nRejected\nCancelled", "label": "THG request status", "read_only": 1},
        {"fieldname": "decision_note", "fieldtype": "Small Text", "label": "Ghi chú của người duyệt", "read_only": 1},
    ],
}


def execute():
    create_custom_fields(FIELDS, update=True)
    frappe.db.set_single_value("System Settings", "time_zone", "Asia/Bangkok")
    frappe.clear_cache(doctype="System Settings")
