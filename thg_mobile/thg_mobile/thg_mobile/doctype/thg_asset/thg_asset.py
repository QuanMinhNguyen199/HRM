import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import cstr, formatdate, getdate, today

AVAILABLE, ISSUED, RETIRED = "Chưa cấp", "Đã cấp", "Ngừng dùng"


class THGAsset(Document):
    """Tài sản Phòng Nhân sự cấp cho nhân viên, tra và cấp theo mã (29/12/2026).

    Người giữ chỉ đổi qua issue_to và take_back để lượt nào cũng có trong lịch sử. Desk (issue_asset, return_asset bên dưới)
    và app (thg_mobile.api) cùng gọi hai hàm này nên quy tắc giống nhau.
    Ngoại lệ là lúc tạo mới (hoặc nhập từ Excel): điền sẵn người đang giữ thì ghi luôn lượt cấp đầu.
    """

    def before_insert(self):
        self.asset_code = cstr(self.asset_code).strip()
        self.history = []
        if self.employee:
            self.hand_over(self.employee, self.issued_on)

    def validate(self):
        before = self.get_doc_before_save()
        if before and cstr(before.employee) != cstr(self.employee) and not self.flags.handover:
            frappe.throw(_("Dùng nút Cấp hoặc Thu hồi để đổi người giữ tài sản."))
        if self.disabled and self.employee:
            frappe.throw(_("{0} đang do {1} giữ. Thu hồi trước khi ngừng dùng.").format(self.name, self.employee_name))
        if not self.employee:
            self.employee_name = self.issued_on = None
        self.status = RETIRED if self.disabled else ISSUED if self.employee else AVAILABLE

    def issue_to(self, employee, issued_on=None, note=None):
        if self.disabled:
            frappe.throw(_("{0} đã ngừng dùng nên không cấp được.").format(self.name))
        if self.employee:
            frappe.throw(_("{0} đang do {1} giữ. Thu hồi trước khi cấp cho người khác.").format(self.name, self.employee_name))
        self.hand_over(employee, issued_on, note)

    def hand_over(self, employee, issued_on=None, note=None):
        person = frappe.db.get_value("Employee", employee, ["employee_name", "status"], as_dict=True)
        if not person:
            frappe.throw(_("Không tìm thấy nhân viên {0}.").format(employee))
        if person.status != "Active":
            frappe.throw(_("{0} không còn làm việc nên không cấp tài sản được.").format(person.employee_name))
        date = getdate(issued_on or today())
        if date > getdate(today()):
            frappe.throw(_("Ngày cấp không được sau hôm nay."))
        last_return = max((getdate(h.returned_on) for h in self.history if h.returned_on), default=None)
        if last_return and date < last_return:
            frappe.throw(_("Ngày cấp không được trước lần thu hồi gần nhất ({0}).").format(formatdate(last_return)))
        self.employee, self.employee_name, self.issued_on = employee, person.employee_name, date
        self.append("history", {"employee": employee, "employee_name": person.employee_name, "issued_on": date,
                                "issued_by": frappe.session.user, "issue_note": cstr(note).strip()})
        self.flags.handover = True

    def take_back(self, returned_on=None, note=None):
        if not self.employee:
            frappe.throw(_("{0} chưa cấp cho ai.").format(self.name))
        date = getdate(returned_on or today())
        if date > getdate(today()):
            frappe.throw(_("Ngày thu hồi không được sau hôm nay."))
        if self.issued_on and date < getdate(self.issued_on):
            frappe.throw(_("Ngày thu hồi không được trước ngày cấp ({0}).").format(formatdate(self.issued_on)))
        row = next((h for h in reversed(self.history) if not h.returned_on), None)
        if row:
            row.update({"returned_on": date, "returned_by": frappe.session.user, "return_note": cstr(note).strip()})
        self.employee = self.employee_name = self.issued_on = None
        self.flags.handover = True


def _locked(asset):
    """Khóa dòng tài sản: hai người cùng cấp một mã thì người sau thấy mã đã có người giữ."""
    doc = frappe.get_doc("THG Asset", asset, for_update=True)
    doc.check_permission("write")
    return doc


@frappe.whitelist(methods=["POST"])
def issue_asset(asset: str, employee: str, issued_on: str | None = None, note: str | None = None):
    frappe.has_permission("Employee", "read", employee, throw=True)
    doc = _locked(asset)
    doc.issue_to(employee, issued_on, note)
    doc.save()
    return {"asset": doc.name, "employee_name": doc.employee_name}


@frappe.whitelist(methods=["POST"])
def return_asset(asset: str, returned_on: str | None = None, note: str | None = None):
    doc = _locked(asset)
    holder = doc.employee_name
    doc.take_back(returned_on, note)
    doc.save()
    return {"asset": doc.name, "employee_name": holder}
