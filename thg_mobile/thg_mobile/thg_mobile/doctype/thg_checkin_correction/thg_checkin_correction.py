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
        if self.status == "Approved" and not self.flags.thg_adjusted:
            self.adjust_from_request()

    def adjust_from_request(self):
        """Đơn được duyệt trong Desk (không qua app): lưu bản sửa giờ theo đúng cách tính của app (api.decide_request)."""
        from thg_mobile.api import _apply_adjustment, correction_times

        tin, tout = correction_times(self.employee, self.date, self.time_in, self.time_out)
        if not tin:
            frappe.throw(_("Đơn chưa có giờ vào và máy chấm công cũng không có. Từ chối để nhân viên gửi lại đơn có đủ giờ."))
        _apply_adjustment(self.employee, str(self.date), tin, tout or "", f"Theo đơn {self.name}: {self.reason}",
                          correction=self.name, notify=False)
