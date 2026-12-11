import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import getdate, time_diff_in_seconds, today


class THGAttendanceAdjustment(Document):
    """Bản ghi sửa giờ của Phòng Nhân sự. Chỉ thêm mới: muốn sửa lại thì tạo bản ghi khác."""

    def validate(self):
        if not self.is_new():
            frappe.throw(_("Không sửa bản ghi đã lưu. Tạo một bản ghi sửa giờ mới cho ngày này."))
        if getdate(self.date) > getdate(today()):
            frappe.throw(_("Chỉ sửa được giờ của hôm nay hoặc ngày đã qua."))
        if self.time_out and time_diff_in_seconds(self.time_out, self.time_in) <= 0:
            frappe.throw(_("Giờ ra phải sau giờ vào."))
        if not (self.reason or "").strip():
            frappe.throw(_("Nhập lý do sửa."))
        self.adjusted_by = frappe.session.user
