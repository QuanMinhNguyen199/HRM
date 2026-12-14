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
        """Đơn được duyệt trong Desk (không qua app): lưu bản sửa giờ theo giờ trong đơn, ô để trống giữ giờ máy.
        Trước đây tạo thêm Employee Checkin; cách đó không sửa được giờ vào muộn hơn log máy, vì giờ vào là lần chấm
        sớm nhất. Duyệt trên app thì Phòng Nhân sự chốt giờ trước khi duyệt (api.decide_request)."""
        from thg_mobile.api import _apply_adjustment, _attendance_rows, _hhmm, _mins

        hhmm = lambda t: _hhmm(_mins(t)) if t else None  # noqa: E731
        machine = (_attendance_rows(self.employee, str(self.date), str(self.date)) or [{}])[0].get("machine") or {}
        tin = hhmm(self.time_in) or machine.get("in")
        tout = hhmm(self.time_out) or machine.get("out")
        if not tin:
            frappe.throw(_("Đơn không có giờ vào và máy chấm công cũng không có. Duyệt đơn trên app để nhập giờ vào."))
        _apply_adjustment(self.employee, str(self.date), tin, tout or "", f"Theo đơn {self.name}: {self.reason}",
                          correction=self.name, notify=False)
