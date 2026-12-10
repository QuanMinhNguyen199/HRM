import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import time_diff_in_seconds


class THGOvertimeRequest(Document):
    def validate(self):
        seconds = time_diff_in_seconds(self.to_time, self.from_time)
        if seconds <= 0:
            frappe.throw(_("Giờ kết thúc phải sau giờ bắt đầu."))
        self.minutes = int(seconds // 60)

    def on_submit(self):
        if self.status not in ("Approved", "Rejected"):
            frappe.throw(_("Chỉ gửi duyệt khi đơn đã được Duyệt hoặc Từ chối."))
