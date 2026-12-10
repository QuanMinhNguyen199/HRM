import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import getdate, today, time_diff_in_seconds


class THGCheckinCorrection(Document):
    def validate(self):
        if getdate(self.date) > getdate(today()):
            frappe.throw(_("Chỉ sửa được giờ của hôm nay hoặc ngày đã qua."))
        if not self.time_in and not self.time_out:
            frappe.throw(_("Nhập ít nhất giờ vào hoặc giờ ra."))
        if self.time_in and self.time_out and time_diff_in_seconds(self.time_out, self.time_in) <= 0:
            frappe.throw(_("Giờ ra phải sau giờ vào."))

    def on_submit(self):
        if self.status not in ("Approved", "Rejected"):
            frappe.throw(_("Chỉ gửi duyệt khi đơn đã được Duyệt hoặc Từ chối."))
        if self.status == "Approved":
            self.create_checkins()

    def create_checkins(self):
        """Tạo Employee Checkin bổ sung để Frappe HR tính lại công theo ca."""
        for log_type, t in (("IN", self.time_in), ("OUT", self.time_out)):
            if not t:
                continue
            frappe.get_doc({
                "doctype": "Employee Checkin",
                "employee": self.employee,
                "log_type": log_type,
                "time": f"{self.date} {t}",
                "device_id": f"THG Mobile · {self.name}",
            }).insert(ignore_permissions=True)
