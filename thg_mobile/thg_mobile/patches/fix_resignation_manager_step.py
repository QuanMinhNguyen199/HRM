# 15/12/2026: đơn nghỉ việc của người báo cáo trực tiếp cho Ban Giám đốc hoặc Phòng Nhân sự từng đi qua bước trưởng
# bộ phận do chính người đó duyệt, rồi lại tới bước của họ lần nữa. create_resignation giờ bỏ bước này
# (_res_manager_step); patch chuyển các đơn đang chờ ở bước đó sang Phòng Nhân sự.
import frappe
from thg_mobile.api import DIRECTOR_ROLES, HR_ROLES, RES_DOCTYPE


def execute():
    if not frappe.db.exists("DocType", RES_DOCTYPE):
        return
    for name in frappe.get_all(RES_DOCTYPE, filters={"status": "Chờ trưởng bộ phận"}, pluck="name"):
        d = frappe.get_doc(RES_DOCTYPE, name)
        if not d.approver_user or not set(frappe.get_roles(d.approver_user)) & (HR_ROLES | DIRECTOR_ROLES):
            continue
        d.status = "Chờ Phòng Nhân sự"
        d.approver_user = None
        d.save(ignore_permissions=True)
