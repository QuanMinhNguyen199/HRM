import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import getdate


class THGResignationRequest(Document):
    """Đơn xin nghỉ việc. Trạng thái và các bước duyệt do api.py ghi (decide_resignation, withdraw_resignation)."""

    def validate(self):
        if self.last_working_day and self.submitted_on and getdate(self.last_working_day) < getdate(self.submitted_on):
            frappe.throw(_("Ngày làm việc cuối không được trước ngày nộp đơn."))
