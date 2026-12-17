"""Compatibility endpoints for app versions released before outings were removed.

Historical THG Outing records are retained; these endpoints never read or write them.
"""
import frappe

REMOVED = "Chức năng Ra ngoài đã được gỡ. Tải lại app để dùng phiên bản mới."


@frappe.whitelist()
def list_outings(manage=0):
    frappe.throw(REMOVED)


@frappe.whitelist()
def start_outing(fields=None):
    frappe.throw(REMOVED)


@frappe.whitelist()
def finish_outing(name=None, reason=""):
    frappe.throw(REMOVED)


@frappe.whitelist()
def propose_outing(fields=None, name=None):
    frappe.throw(REMOVED)


@frappe.whitelist()
def update_outing(name, fields):
    frappe.throw(REMOVED)


@frappe.whitelist()
def review_outing(name, decision, note="", modified=None):
    frappe.throw(REMOVED)


@frappe.whitelist()
def review_outings(items, decision="approved", note=""):
    frappe.throw(REMOVED)
