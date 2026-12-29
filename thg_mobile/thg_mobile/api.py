"""API cho PWA THG Nội bộ. Mỗi hàm trả đúng cấu trúc dữ liệu như frontend/src/api/mock.js.

TRẠNG THÁI: khung đầu tiên, CHƯA chạy thử trên Frappe HR của THG.
Trước khi dùng cần kiểm tra trên bản dev:
- phiên bản Frappe/HRMS (tên hàm get_leave_details, get_leave_approver có thể khác giữa các bản);
- tên loại nghỉ và cách tính phép năm của THG;
- luồng duyệt thật (Leave Approver, Workflow nếu THG có cấu hình).
"""

import json
import re
from datetime import datetime, time, timedelta
from html import unescape as html_unescape
from zoneinfo import ZoneInfo

import frappe
from thg_mobile.attendance_outings import day_clock
from frappe import _
from frappe.utils import (
    add_days,
    add_months,
    add_years,
    cint,
    flt,
    get_datetime,
    get_system_timezone,
    getdate,
    now_datetime,
    nowdate,
)

# Loại đơn trên app ↔ doctype Frappe HR. Không có đơn đổi ca (Shift Request): THG không có chính sách làm ngoài giờ
# hành chính, làm thêm gửi đơn OT (người dùng chốt 14/12/2026).
KINDS = {
    "leave": "Leave Application",
    "wfh": "Attendance Request",
    "checkin": "THG Checkin Correction",
    "ot": "THG Overtime Request",
}
DOCTYPE_KIND = {v: k for k, v in KINDS.items()}
HR_ROLES = {"HR User", "HR Manager"}
# Buổi nghỉ của đơn nửa ngày: trường tùy chỉnh trên Leave Application (setup_fields.py) ↔ mã trong app.
HALF_SESSION_FIELD = "thg_half_day_session"
HALF_SESSION = {"Sáng": "am", "Chiều": "pm"}
HALF_SESSION_VALUE = {v: k for k, v in HALF_SESSION.items()}
HALF_OFF = {"am": "Nghỉ sáng (08:00–12:00)", "pm": "Nghỉ chiều (13:30–18:00)", None: "Nghỉ nửa ngày, chưa xác định buổi"}
HALF_STATUSES = ("half_am", "half_pm", "half")
# Buổi phải làm (phút trong ngày) khi nghỉ nửa ngày: nghỉ sáng thì làm 13:30–18:00, nghỉ chiều thì 08:00–12:00.
# Chỉ dùng cho mốc nhắc và nhóm trên bảng công, không dùng để tính muộn, sớm (cách tính buổi còn lại chưa chốt).
HALF_WORK = {"am": (13 * 60 + 30, 18 * 60), "pm": (8 * 60, 12 * 60)}
MANAGER_ROLES = {"Leave Approver", "HR Manager"}
# Ban Giám đốc duyệt bước cuối đơn nghỉ việc (vai trò tạo trong setup_fields.py). Kế toán kiểm phần bàn giao tài chính.
# Cần người quản trị Frappe xác nhận: ai được gán THG Director, và vai trò kế toán của THG có đúng hai vai trò dưới không.
DIRECTOR_ROLES = {"THG Director"}
ACCOUNTS_ROLES = {"Accounts User", "Accounts Manager"}


# ---------------------------------------------------------------- tiện ích
def _iso(dt):
    """Datetime của Frappe (giờ hệ thống, không kèm múi giờ) → ISO có offset cho Temporal.Instant."""
    if not dt:
        return None
    return get_datetime(dt).replace(tzinfo=ZoneInfo(get_system_timezone())).isoformat()


def _d(value):
    return str(getdate(value)) if value else None


def _t(value):
    return str(value)[:5] if value else ""


def _employee(user=None, required=True):
    user = user or frappe.session.user
    emp = frappe.db.get_value("Employee", {"user_id": user, "status": "Active"}, "name")
    if not emp and required:
        frappe.throw(_("Tài khoản chưa gắn hồ sơ nhân viên. Liên hệ Phòng Nhân sự."), frappe.PermissionError)
    return emp


def _user_name(user):
    return frappe.db.get_value("User", user, "full_name") or user if user else ""


def _roles(user=None):
    roles = set(frappe.get_roles(user))
    me = _employee(user, required=False)
    out = ["employee"]
    if roles & MANAGER_ROLES or (me and frappe.db.exists("Employee", {"reports_to": me, "status": "Active"})):
        out.append("manager")
    if roles & HR_ROLES:
        out.append("hr")
    if roles & DIRECTOR_ROLES:
        out.append("director")
    if roles & ACCOUNTS_ROLES:
        out.append("accounts")
    return out


def _require(role):
    if role not in _roles():
        frappe.throw(_("Bạn không có quyền làm việc này"), frappe.PermissionError)


# ---- Quyền theo tính năng (14/12/2026). Mỗi vai trò cho sẵn một bộ quyền; Ban Giám đốc bật/tắt riêng từng quyền
# cho từng người ở Quản lý → Nhân viên, lưu trong Employee.thg_permission_overrides ({"news.publish": true, …}).
# Quyền duyệt theo chuỗi (đơn của nhóm, các bước đơn nghỉ việc, bước cuối đề nghị tuyển dụng) vẫn đi theo vai trò.
# Danh sách giống frontend/src/lib/permissions.js.
PERMS = {
    "attendance.company": ("Chấm công toàn công ty, duyệt đơn sửa giờ vào – ra", ("hr",)),
    "news.publish": ("Đăng bản tin", ("hr",)),
    "jobs.manage": ("Tạo, sửa, gỡ tin tuyển dụng", ("hr",)),
    # Ban Giám đốc duyệt đề nghị tuyển dụng, Phòng Nhân sự đăng tin sau khi duyệt (người dùng chốt 24/12/2026).
    "requisitions.decide": ("Duyệt đề nghị tuyển dụng", ("director",)),
    # Hồ sơ ứng tuyển (người dùng chốt 25/12/2026): Phòng Nhân sự sàng lọc và mời phỏng vấn, trưởng bộ phận cho ý kiến,
    # Ban Giám đốc duyệt hoặc từ chối.
    "applicants.manage": ("Sàng lọc hồ sơ ứng tuyển, mời phỏng vấn", ("hr",)),
    "applicants.decide": ("Duyệt hồ sơ ứng tuyển", ("director",)),
    "assets.manage": ("Quản lý tài sản: thêm, cấp, thu hồi", ("hr",)),
    "employees.manage": ("Quản lý nhân viên, vai trò và quyền", ("director",)),
}
# Vai trò trên app ↔ role Frappe. Gắn vai trò thì thêm role đầu tiên; gỡ thì gỡ mọi role trong nhóm
# (trừ System Manager, app không bao giờ đụng tới).
APP_ROLE_FRAPPE = {
    "manager": ("Leave Approver",),
    "hr": ("HR User", "HR Manager"),
    "director": ("THG Director",),
    "accounts": ("Accounts User", "Accounts Manager"),
}


def _overrides(employee):
    if not employee:
        return {}
    raw = frappe.db.get_value("Employee", employee, "thg_permission_overrides") if frappe.get_meta("Employee").has_field(
        "thg_permission_overrides") else None
    try:
        data = frappe.parse_json(raw) if raw else {}
    except Exception:
        data = {}
    return {k: bool(v) for k, v in (data or {}).items() if k in PERMS}


def _perms_for(roles, overrides):
    out = {k for k, (_label, by) in PERMS.items() if set(by) & set(roles)}
    for k, allow in overrides.items():
        (out.add if allow else out.discard)(k)
    return out


def _perms():
    if getattr(frappe.local, "thg_perms", None) is None:
        frappe.local.thg_perms = _perms_for(_roles(), _overrides(_employee(required=False)))
    return frappe.local.thg_perms


def _perm_users(key):
    """Tài khoản đang có quyền `key`: theo vai trò mặc định, cộng hoặc trừ ngoại lệ ghi trên Employee."""
    by_role = {"hr": HR_ROLES, "director": DIRECTOR_ROLES, "accounts": ACCOUNTS_ROLES}
    users = set()
    for r in PERMS[key][1]:
        users |= set(_role_users(by_role.get(r, ())))
    if frappe.get_meta("Employee").has_field("thg_permission_overrides"):
        for e in frappe.get_all("Employee", fields=["name", "user_id"],
                                filters={"thg_permission_overrides": ["is", "set"], "user_id": ["is", "set"]}):
            o = _overrides(e.name)
            if key in o:
                (users.add if o[key] else users.discard)(e.user_id)
    return users


def _require_perm(key, message=None):
    if key not in _perms():
        frappe.throw(message or _("Bạn không có quyền làm việc này"), frappe.PermissionError)


def _require_files_requests():
    """Tạm thời Ban Giám đốc không gửi đơn, chỉ làm việc quản lý (người dùng chốt 14/12/2026)."""
    if "director" in _roles():
        frappe.throw(_("Tài khoản Ban Giám đốc tạm chưa gửi đơn trên app"), frappe.PermissionError)


def _untracked(employees=None):
    """Nhân viên không bị chấm công: Ban Giám đốc (chốt 14/12/2026). Trả tập mã nhân viên."""
    users = frappe.get_all("Has Role", filters={"role": ["in", list(DIRECTOR_ROLES)], "parenttype": "User"}, pluck="parent")
    if not users:
        return set()
    filters = {"user_id": ["in", users]}
    if employees is not None:
        filters["name"] = ["in", list(employees) or [""]]
    return set(frappe.get_all("Employee", filters=filters, pluck="name"))


# ---------------------------------------------------------------- phiên
@frappe.whitelist()
def get_session():
    if frappe.session.user == "Guest":
        raise frappe.AuthenticationError
    return get_employee()


@frappe.whitelist()
def get_employee():
    e = frappe.get_doc("Employee", _employee())
    manager = frappe.db.get_value("Employee", e.reports_to, "employee_name") if e.reports_to else ""
    shift = e.get("default_shift") or ""
    return {
        "id": e.name,
        "name": e.employee_name,
        "designation": e.designation or "",
        "department": (e.department or "").rsplit(" - ", 1)[0],
        "company": e.company,
        "branch": e.branch or "",
        "email": e.company_email or e.user_id,
        "phone": e.cell_number or "",
        "dateOfJoining": _d(e.date_of_joining),
        "employmentType": e.employment_type or "",
        # Giới tính (Employee.gender, trường chuẩn của Frappe): nghỉ thai sản chỉ dành cho nữ (người dùng 15/12/2026).
        "gender": e.gender or "",
        "reportsTo": manager,
        "shift": shift,
        "roles": _roles(),
        "perms": sorted(_perms()),
        # Ban Giám đốc không bị chấm công: app ẩn bảng công, nhắc chấm công và quỹ đi muộn.
        "attendanceTracked": e.name not in _untracked([e.name]),
    }


# ---------------------------------------------------------------- nghỉ phép
def _leave_details(employee):
    from hrms.hr.doctype.leave_application.leave_application import get_leave_details

    return get_leave_details(employee, nowdate())


# ---- Chính sách nghỉ phép của THG (frontend/src/lib/leavePolicy.js giải thích từng điều) ----
# Phép năm: cộng 1 ngày sau mỗi tháng làm việc chính thức, tối đa 12 ngày/năm (Earned Leave trên Frappe HR). Cứ đủ
# 5 năm thâm niên thì quỹ năm thêm 1 ngày (người dùng 15/12/2026), tính từ Employee.date_of_joining.
# Tạm ứng phép và phạt báo đột xuất muộn theo cấu hình Leave Advance Settings của Phòng Nhân sự.
LEAVE_ADVANCE = "Leave Advance Settings"
ANNUAL_QUOTA = 12          # "tối đa 12 ngày phép/năm" trong điều kiện làm việc bình thường
SENIORITY_EVERY = 5        # mỗi 5 năm thâm niên cộng 1 ngày vào quỹ phép năm
SUDDEN_DEADLINE_HOUR = 8   # nghỉ đột xuất báo chậm nhất 08:00 ngày hôm sau
LATE_PENALTY = 1.5         # báo muộn: trừ x1,5 thời gian nghỉ
# Tạm ứng phép (người dùng chốt 22/12/2026): chỉ ứng phép của tháng sau, tối đa 1 ngày mỗi lần; hết tháng sau không được
# cộng phép để bù. Leave Advance Settings đặt mức thấp hơn thì theo mức đó.
ADVANCE_MAX = 1

# GIẢ ĐỊNH, cần người quản trị Frappe xác nhận: tên trường trong Leave Advance Settings.
# Đọc không được thì app bỏ qua giới hạn đó (server Leave Advance vẫn kiểm tra khi duyệt).
LA_FIELDS = {"leave_type": "leave_type", "lwp": "fallback_lwp_leave_type", "max_advance": "max_advance_days_per_request"}


def _setting(key):
    try:
        return frappe.db.get_single_value(LEAVE_ADVANCE, LA_FIELDS[key])
    except Exception:
        return None


# Loại nghỉ chỉ nghỉ cả ngày (người dùng chốt 24/12/2026): giấy chứng nhận bệnh viện, thai sản, việc riêng có lương.
FULL_DAY_ROLES = ("sick", "maternity", "personal")


def _leave_roles():
    """Tên loại nghỉ → vai trò trong chính sách: annual, sick, maternity, personal, comp, lwp, other.

    sick = Nghỉ có giấy chứng nhận bệnh viện (bắt buộc đính kèm giấy), maternity = Nghỉ thai sản,
    personal = Nghỉ việc riêng có lương (hiếu, hỉ). Ba loại này chỉ nghỉ cả ngày (FULL_DAY_ROLES).
    Hai loại này được gửi sau khi nghỉ, không tính là nghỉ đột xuất. Nhận diện theo tên loại nghỉ
    (giả định, cần quản trị Frappe xác nhận tên Leave Type thật của THG).
    """
    cached = getattr(frappe.local, "thg_leave_roles", None)  # một lần mỗi request, vì _fields gọi cho từng dòng
    if cached is not None:
        return cached
    annual = _setting("leave_type") or frappe.db.get_value("Leave Type", {"is_earned_leave": 1}, "name")
    lwp = _setting("lwp") or frappe.db.get_value("Leave Type", {"is_lwp": 1}, "name")
    roles = {}
    for lt in frappe.get_all("Leave Type", fields=["name", "is_lwp", "is_compensatory"]):
        if lt.name == annual:
            roles[lt.name] = "annual"
        elif lt.name == lwp or lt.is_lwp:
            roles[lt.name] = "lwp"
        elif lt.is_compensatory:
            roles[lt.name] = "comp"
        elif any(k in lt.name.lower() for k in ("giấy chứng nhận", "bệnh viện", "sick")):
            roles[lt.name] = "sick"
        elif any(k in lt.name.lower() for k in ("thai sản", "maternity")):
            roles[lt.name] = "maternity"
        # Không dò chữ "hỉ": nằm trong chữ "nghỉ" của mọi tên loại nghỉ.
        elif any(k in lt.name.lower() for k in ("việc riêng", "hiếu", "personal")):
            roles[lt.name] = "personal"
        else:
            roles[lt.name] = "other"
    frappe.local.thg_leave_roles = roles
    return roles


def _is_official(employee):
    # Hồ sơ Employee cần có Ngày lên chính thức (Final Confirmation Date), như Leave Advance yêu cầu.
    d = frappe.db.get_value("Employee", employee, "final_confirmation_date")
    return bool(d) and getdate(d) <= getdate(nowdate())


def _seniority(employee):
    """Thâm niên tính phép: số năm làm việc đủ, ngày phép cộng thêm, ngày đủ mốc kế tiếp (giống seniorityOf ở frontend)."""
    doj = frappe.db.get_value("Employee", employee, "date_of_joining")
    if not doj:
        return {"years": None, "days": 0, "next": None}
    doj, today = getdate(doj), getdate(nowdate())
    years = max(0, today.year - doj.year - ((today.month, today.day) < (doj.month, doj.day)))
    days = years // SENIORITY_EVERY
    return {"years": years, "days": days, "next": str(getdate(add_years(doj, (days + 1) * SENIORITY_EVERY)))}


def _batch_days(batch):
    """Số ngày phép năm của các kỳ nghỉ đã gửi trong cùng một lần (không tính là nợ cũ của nhau)."""
    return flt(frappe.cache().get_value(f"thg_leave_batch:{batch}")) if batch else 0


def _annual_info(employee, balances, batch=None):
    roles = _leave_roles()
    a = next((b for b in balances if roles.get(b["name"]) == "annual"), None)
    seniority = _seniority(employee)
    if not a:
        return {"official": _is_official(employee), "quota": ANNUAL_QUOTA + seniority["days"], "baseQuota": ANNUAL_QUOTA,
                "seniority": seniority, "accrued": 0, "used": 0, "pending": 0, "debt": 0, "maxAdvancePerRequest": ADVANCE_MAX}
    # Quỹ năm = phép cơ bản (max_leaves_allowed của Leave Type, mặc định 12) + ngày thâm niên của người này.
    base = flt(frappe.db.get_value("Leave Type", a["name"], "max_leaves_allowed")) or ANNUAL_QUOTA
    debt = max(0, a["used"] + a["pending"] - _batch_days(batch) - a["allocated"])
    max_adv = _setting("max_advance")
    return {"official": _is_official(employee), "quota": base + seniority["days"], "baseQuota": base, "seniority": seniority,
            "accrued": a["allocated"], "used": a["used"], "pending": a["pending"], "debt": debt,
            "maxAdvancePerRequest": min(flt(max_adv), ADVANCE_MAX) if max_adv else ADVANCE_MAX}


@frappe.whitelist()
def get_leave_balances():
    me = _employee()
    details = _leave_details(me)
    roles = _leave_roles()
    out = []
    for name, a in (details.get("leave_allocation") or {}).items():
        out.append({
            "name": name,
            "role": roles.get(name, "other"),
            "allocated": flt(a.get("total_leaves")),
            "used": flt(a.get("leaves_taken")),
            "pending": flt(a.get("leaves_pending_approval")),
            "remaining": max(0, flt(a.get("remaining_leaves"))),
            "unit": "ngày",
            "counts": True,
        })
    for lwp in details.get("lwps") or []:
        out.append({"name": lwp, "role": roles.get(lwp, "lwp"), "allocated": None, "used": 0, "pending": 0, "remaining": None,
                    "unit": "ngày", "counts": False})
    info = _annual_info(me, out)
    for b in out:
        if b["role"] == "annual":
            b.update({"quota": info["quota"], "baseQuota": info["baseQuota"], "seniority": info["seniority"], "debt": info["debt"]})
    return out


@frappe.whitelist()
def get_form_options():
    me = _employee()
    balances = get_leave_balances()
    approver = _request_approver(me)
    include = set(frappe.get_all("Leave Type", filters={"include_holiday": 1}, pluck="name"))
    # Ngày nghỉ trong Holiday List của người gửi (ngày lễ, và cuối tuần nếu danh sách có ghi), để form đếm số ngày nghỉ
    # giống Frappe HR. Từ 31 ngày trước (được gửi đơn đột xuất, đơn sau khi nghỉ) tới hết năm sau.
    start = add_days(nowdate(), -31)
    end = f"{getdate(nowdate()).year + 1}-12-31"
    holidays = sorted(_holidays([me], start, end).get(me, set()))
    # Nghỉ thai sản chỉ dành cho nữ: hồ sơ không ghi giới tính nữ thì không có loại nghỉ này (15/12/2026).
    female = _is_female(me)
    return {
        "leaveTypes": [{"name": b["name"], "role": b["role"], "remaining": b["remaining"],
                        "includeHoliday": b["name"] in include} for b in balances
                       if b["role"] != "maternity" or female],
        "holidays": holidays,
        "annual": _annual_info(me, balances),
        "approver": _user_name(approver),
        # Attendance Request không có người duyệt riêng: trưởng bộ phận trực tiếp duyệt (_approver_user).
        "managerApprover": _user_name(_line_manager(me)),
    }


def _manager_user(employee):
    manager = frappe.db.get_value("Employee", employee, "reports_to")
    return frappe.db.get_value("Employee", manager, "user_id") if manager else None


# ---- Ai duyệt đơn (người dùng chốt 28/12/2026): Ban Giám đốc duyệt đơn của trưởng bộ phận, không duyệt đơn của nhân
# viên. Đơn của nhân viên do trưởng bộ phận duyệt. Đơn sửa giờ vào – ra vẫn do Phòng Nhân sự duyệt.
def _is_director(user):
    return bool(user and DIRECTOR_ROLES & set(frappe.get_roles(user)))


def _is_head(employee):
    """Trưởng bộ phận trên app: có người báo cáo trực tiếp, hoặc giữ role duyệt đơn (như _roles)."""
    user = frappe.db.get_value("Employee", employee, "user_id")
    return bool(user) and "manager" in _roles(user)


def _decides_requests(roles):
    """Ai có mục Duyệt đơn (trừ đơn sửa giờ, theo quyền attendance.company)."""
    return "manager" in roles or "director" in roles


def _line_manager(employee):
    """Người quản lý trực tiếp với vai trò người duyệt: bỏ Ban Giám đốc nếu người gửi không phải trưởng bộ phận."""
    manager = _manager_user(employee)
    return None if _is_director(manager) and not _is_head(employee) else manager


def _request_approver(employee):
    """Người duyệt đơn nghỉ và đơn làm thêm giờ. Mặc định theo Frappe HR (Leave Approver của nhân viên hoặc bộ phận), trừ:
    - trưởng bộ phận báo cáo cho Ban Giám đốc: Ban Giám đốc duyệt, kể cả khi bộ phận đặt chính người đó làm người duyệt;
    - nhân viên mà Frappe HR trỏ tới Ban Giám đốc: chuyển về trưởng bộ phận, không có thì trả None."""
    from hrms.hr.doctype.leave_application.leave_application import get_leave_approver

    default = get_leave_approver(employee)
    manager = _line_manager(employee)
    if _is_head(employee):
        own = frappe.db.get_value("Employee", employee, "user_id")
        return manager if manager and (_is_director(manager) or not default or default == own) else default
    return manager if _is_director(default) else default


def _need_approver(employee, approver):
    """Nhân viên chỉ còn Ban Giám đốc ở trên: báo ngay lúc gửi, không để đơn nằm chờ mà không ai duyệt."""
    if not approver and _is_director(_manager_user(employee)):
        frappe.throw(_("Hồ sơ của bạn chưa có trưởng bộ phận để duyệt đơn. Nhờ Phòng Nhân sự gắn trưởng bộ phận rồi gửi lại."))
    return approver


# Nhãn ghi vào đầu mô tả đơn, theo cách gọi của quy trình Leave Advance, để Phòng Nhân sự đọc được trên Frappe.
TAG_SUDDEN = "[Nghỉ Đột Xuất]"
TAG_LATE = "[QUÁ HẠN 24H - TRỪ HỆ SỐ X1.5]"
# Kỳ nghỉ thiếu phép tách thành hai đơn (phép năm + không lương, quy định 14/12/2026): mỗi đơn ghi mã đơn kia,
# để Phòng Nhân sự thấy hai đơn là một kỳ nghỉ khi mở trong Desk.
TAG_PAIR = "[Thiếu phép, đi cùng đơn {0}]"
TAG_RE = re.compile(r"\[(Nghỉ Đột Xuất|QUÁ HẠN 24H - TRỪ HỆ SỐ X1\.5|Tạm Ứng Phép: ([\d.]+) ngày|Chuyển từ ([^\]]+)|Bàn giao: ([^\]]*)|Thiếu phép, đi cùng đơn ([^\]]+))\]\s*")


AFTER_ROLES = ("sick", "maternity")  # được gửi đơn sau khi nghỉ
FEMALE = {"female", "nữ", "nu"}  # giá trị Gender của Frappe (bản tiếng Anh hoặc THG đặt tên tiếng Việt)


def _is_female(employee):
    return (frappe.db.get_value("Employee", employee, "gender") or "").strip().lower() in FEMALE


def _own_upload(url):
    """File vừa tải lên bởi chính người gửi đơn. Không cho gắn file riêng tư của người khác."""
    if not url:
        return None
    name = frappe.db.get_value("File", {"file_url": url, "owner": frappe.session.user}, "name", order_by="creation desc")
    return frappe.get_doc("File", name) if name else None


def _attach_certificate(doc, url):
    """Gắn giấy chứng nhận vào Leave Application. Kỳ đầu dùng chính file đã tải lên, kỳ sau tạo bản ghi File trỏ cùng file."""
    src = _own_upload(url)
    if not src:
        return
    if not src.attached_to_doctype:
        src.db_set({"attached_to_doctype": doc.doctype, "attached_to_name": doc.name, "attached_to_field": None})
        return
    frappe.get_doc({
        "doctype": "File", "file_url": src.file_url, "file_name": src.file_name, "is_private": 1,
        "attached_to_doctype": doc.doctype, "attached_to_name": doc.name,
    }).insert(ignore_permissions=True)


def _certificate_of(doc):
    f = frappe.get_all("File", filters={"attached_to_doctype": doc.doctype, "attached_to_name": doc.name},
                       fields=["file_name", "file_url"], order_by="creation asc", limit=1)
    return {"name": f[0].file_name, "url": f[0].file_url} if f else None


def _leave_policy(me, f):
    """Kiểm tra lại chính sách ở server và trả (leave_type, các nhãn)."""
    roles = _leave_roles()
    leave_type = f["leaveType"]
    role = roles.get(leave_type, "other")
    start = getdate(f.get("from") or f.get("date"))
    tags = []
    if role == "sick" and not _own_upload((f.get("certificate") or {}).get("url")):
        frappe.throw(_("Đính kèm giấy chứng nhận của bệnh viện (ảnh hoặc PDF)"))
    if role == "maternity" and not _is_female(me):
        frappe.throw(_("Nghỉ thai sản chỉ dành cho nhân viên nữ. Hồ sơ chưa ghi giới tính thì liên hệ Phòng Nhân sự."))
    if role in FULL_DAY_ROLES and cint(f.get("halfDay")):
        frappe.throw(_("{0} chỉ nghỉ cả ngày, không nghỉ nửa ngày").format(leave_type))
    sudden = start <= getdate(nowdate()) and role not in AFTER_ROLES
    if sudden:
        tags.append(TAG_SUDDEN)
        deadline = datetime.combine(add_days(start, 1), time(SUDDEN_DEADLINE_HOUR))
        if role == "annual" and now_datetime() > deadline:
            tags.append(TAG_LATE)
    advance = flt(f.get("advanceDays"))
    if advance > 0:
        if role != "annual":
            frappe.throw(_("Chỉ phép năm được tạm ứng"))
        info = _annual_info(me, get_leave_balances(), f.get("batch"))
        days = flt(f.get("deductDays") or f.get("totalDays"))
        if not info["official"]:
            frappe.throw(_("Không tạm ứng được phép: phép năm chỉ áp dụng khi đã ký hợp đồng lao động chính thức"))
        if info["debt"] > 0:
            frappe.throw(_("Không tạm ứng được phép: bạn còn nợ {0} ngày phép tạm ứng trước đó").format(info["debt"]))
        # "pending" đã gồm các kỳ trước trong cùng lần gửi.
        if info["used"] + info["pending"] + days > info["quota"]:
            frappe.throw(_("Không tạm ứng được phép: vượt quỹ {0} ngày phép của năm").format(info["quota"]))
        # Nghỉ tạm ứng phép chỉ dùng khi đã hết phép (người dùng chốt 22/12/2026): còn từ nửa ngày thì dùng Nghỉ có phép.
        left = flt(info["accrued"]) - flt(info["used"]) - flt(info["pending"])
        if left >= 0.5 - 1e-9:
            frappe.throw(_("Không tạm ứng được phép: bạn còn {0} ngày phép, dùng Nghỉ có phép trước").format(_vn(left)))
        if info["maxAdvancePerRequest"] and advance > info["maxAdvancePerRequest"]:
            frappe.throw(_("Không tạm ứng được phép: mỗi lần chỉ được ứng tối đa {0} ngày, là phép của tháng sau").format(
                f"{info['maxAdvancePerRequest']:g}".replace(".", ",")))
        tags.append(f"[Tạm Ứng Phép: {advance:g} ngày]")
    if f.get("convertedFrom"):
        tags.append(f"[Chuyển từ {f['convertedFrom'].replace(']', '')}]")
    if f.get("handover"):
        tags.append(f"[Bàn giao: {f['handover'].replace(']', '').strip()[:140]}]")
    return leave_type, tags


def _parse_leave_tags(description):
    """Tách nhãn chính sách khỏi mô tả đơn. Trả (lý do, các trường cho app)."""
    out = {}
    text = description or ""
    while True:
        m = TAG_RE.match(text)
        if not m:
            break
        tag = m.group(1)
        if tag == "Nghỉ Đột Xuất":
            out["notice"] = "sudden"
        elif tag.startswith("QUÁ HẠN"):
            out["late"] = True
        elif m.group(2):
            out["advanceDays"] = flt(m.group(2))
        elif m.group(3):
            out["convertedFrom"] = m.group(3)
        elif m.group(4) is not None:
            out["handover"] = m.group(4)
        elif m.group(5):
            out["pairId"] = m.group(5).strip()
        text = text[m.end():]
    return text, out


# ---------------------------------------------------------------- đơn từ
def _status(doctype, doc):
    if doctype == "Attendance Request":
        if doc.docstatus == 0 and doc.get("thg_request_status") in ("Rejected", "Cancelled"):
            return doc.thg_request_status.lower()
        return {0: "open", 1: "approved", 2: "cancelled"}[doc.docstatus]
    s = (doc.status or "").lower()
    if s in ("open", "draft"):
        return "open"
    return s if s in ("approved", "rejected", "cancelled") else "open"


def _fields(kind, doc):
    if kind == "leave":
        reason, policy = _parse_leave_tags(doc.description)
        total = flt(doc.total_leave_days)
        out = {
            "leaveType": doc.leave_type,
            "mode": "full",
            "from": _d(doc.from_date),
            "to": _d(doc.to_date),
            "halfDay": bool(doc.half_day),
            # Đơn cũ hoặc tạo trong Desk chưa ghi buổi: None, app hiện "Chưa xác định buổi".
            "halfDaySession": HALF_SESSION.get(doc.get(HALF_SESSION_FIELD) or "") if doc.half_day else None,
            "halfDayDate": _d(doc.half_day_date) if doc.half_day else None,
            "totalDays": total,
            "reason": reason,
            "notice": policy.pop("notice", "planned"),
            **policy,
        }
        if out.get("late"):
            out["deductDays"] = round(total * LATE_PENALTY, 2)
        role = _leave_roles().get(doc.leave_type)
        if role in AFTER_ROLES and getdate(doc.from_date) <= getdate(doc.creation):
            out["notice"] = "after"
        if role == "sick":
            cert = _certificate_of(doc)
            if cert:
                out["certificate"] = cert
        return out
    if kind == "wfh":
        return {"reasonType": doc.reason, "from": _d(doc.from_date), "to": _d(doc.to_date), "reason": doc.explanation or ""}
    if kind == "checkin":
        return {"date": _d(doc.date), "timeIn": _t(doc.time_in), "timeOut": _t(doc.time_out), "reason": doc.reason}
    if kind == "ot":
        return {"date": _d(doc.date), "fromTime": _t(doc.from_time), "toTime": _t(doc.to_time), "minutes": cint(doc.minutes), "reason": doc.reason}
    return {}


def _approver_user(kind, doc):
    if kind == "leave":
        return doc.leave_approver
    if kind in ("checkin", "ot"):
        return doc.approver
    # Attendance Request không có trường người duyệt: dùng quản lý trực tiếp.
    return _manager_user(doc.employee)


HR_DESK = "Phòng Nhân sự"


def _hr_decides(kind):
    """Đơn sửa giờ vào – ra (quên chấm công, máy chấm công lỗi) do Phòng Nhân sự duyệt, không qua quản lý trực tiếp
    (người dùng chốt 14/12/2026). Ai có quyền attendance.company thì duyệt được."""
    return kind == "checkin"


def _approver_role(kind, approver):
    """Vai trò ghi ở Quá trình xử lý ("Chờ trưởng bộ phận duyệt"). Đơn không có người duyệt thì để trống."""
    if _hr_decides(kind):
        return "hr"
    if not approver:
        return ""
    return "director" if _is_director(approver) else "manager"


def _can_decide(kind, doc, status, approver, me):
    if doc.employee == me or status != "open":
        return False
    if _hr_decides(kind):
        return "attendance.company" in _perms()
    return approver == frappe.session.user


def _serialize(kind, doc, me=None):
    status = _status(KINDS[kind], doc)
    approver = _approver_user(kind, doc)
    history = [{"at": _iso(doc.creation), "by": doc.employee_name, "action": "submitted"}]
    if status in ("approved", "rejected", "cancelled"):
        note = doc.get("decision_note") or ""
        if not note and status in ("approved", "rejected") and not doc.meta.has_field("decision_note"):
            # decide_request ghi lý do thành Comment khi doctype không có decision_note (Leave Application).
            note = frappe.utils.strip_html(frappe.db.get_value(
                "Comment", {"reference_doctype": doc.doctype, "reference_name": doc.name, "comment_type": "Comment"},
                "content", order_by="creation desc") or "")
        by = doc.employee_name if status == "cancelled" else _user_name(approver)
        history.append({"at": _iso(doc.modified), "by": by, "action": status, "note": note or None})
    me = me or _employee(required=False)
    return {
        "id": doc.name,
        "kind": kind,
        "employeeId": doc.employee,
        "employeeName": doc.employee_name,
        "designation": frappe.db.get_value("Employee", doc.employee, "designation") or "",
        "status": status,
        "createdAt": _iso(doc.creation),
        "approver": HR_DESK if _hr_decides(kind) and not approver else _user_name(approver),
        "approverRole": _approver_role(kind, approver),
        "fields": _fields(kind, doc),
        "history": history,
        "mine": doc.employee == me,
        "canDecide": _can_decide(kind, doc, status, approver, me),
    }


def _find(name):
    for kind, doctype in KINDS.items():
        if frappe.db.exists(doctype, name):
            doc = frappe.get_doc(doctype, name)
            # Direct managers receive request/cancellation notices, including HR-decided corrections.
            # This grants read access for their direct reports only, never the right to approve.
            if doc.employee != _employee(required=False) and _manager_user(doc.employee) != frappe.session.user:
                doc.check_permission("read")
            return kind, doc
    frappe.throw(_("Không tìm thấy đơn, có thể đơn đã bị xóa"), frappe.DoesNotExistError)


@frappe.whitelist()
def list_my_requests():
    me = _employee()
    out = []
    for kind, doctype in KINDS.items():
        for name in frappe.get_all(doctype, filters={"employee": me}, pluck="name", order_by="creation desc", limit=100):
            out.append(_serialize(kind, frappe.get_doc(doctype, name), me))
    return sorted(out, key=lambda r: r["createdAt"], reverse=True)


@frappe.whitelist()
def get_request(name):
    kind, doc = _find(name)
    return _serialize(kind, doc)


def _leave_doc(me, f, extra_tags=()):
    """Leave Application chưa lưu, đã áp chính sách nghỉ phép (nhãn, nửa ngày, buổi nghỉ)."""
    leave_type, tags = _leave_policy(me, f)
    tags = [*extra_tags, *tags]
    prefix = " ".join(tags) + (" " if tags else "")
    if flt(f.get("advanceDays")) > 0 and f.get("batch"):
        # Ghi lại để kỳ nghỉ tiếp theo trong cùng lần gửi không bị tính là nợ cũ.
        key = f"thg_leave_batch:{f['batch']}"
        frappe.cache().set_value(key, _batch_days(f["batch"]) + flt(f.get("deductDays") or f.get("totalDays")), expires_in_sec=600)
    f["leaveType"] = leave_type
    # Chỉ nghỉ cả ngày hoặc nửa ngày (THG chốt ngày 11/12/2026, bỏ nghỉ theo giờ).
    if f.get("mode") not in (None, "full") or not f.get("from") or not f.get("to"):
        frappe.throw(_("Đơn nghỉ chỉ nhận cả ngày hoặc nửa ngày"))
    # Nửa ngày: đơn một ngày, hoặc đơn nhiều ngày có một nửa ngày ở ngày đầu/cuối. Trường hợp sau dùng khi kỳ thiếu phép
    # được tách thành phép năm (nghỉ sáng ngày cắt) và nghỉ không lương (nghỉ chiều ngày cắt) (quy định 14/12/2026).
    half = bool(f.get("halfDay"))
    half_date = f.get("halfDayDate") or f["from"]
    if half and f["from"] != f["to"] and half_date not in (f["from"], f["to"]):
        frappe.throw(_("Nửa ngày nghỉ phải là ngày đầu hoặc ngày cuối của đơn"))
    if half and f["from"] == f["to"]:
        half_date = f["from"]
    values = {
        "doctype": "Leave Application", "employee": me, "leave_type": f["leaveType"],
        "from_date": f["from"], "to_date": f["to"], "half_day": cint(half),
        "half_day_date": half_date if half else None, "description": prefix + f.get("reason", ""),
        "leave_approver": _need_approver(me, _request_approver(me)), "status": "Open",
    }
    if half:
        # Buổi nghỉ bắt buộc và lưu vào trường riêng, không ghi vào mô tả (quy định 11/12/2026).
        if f.get("halfDaySession") not in HALF_SESSION_VALUE:
            frappe.throw(_("Chọn nghỉ buổi sáng hay buổi chiều"))
        if not _has_half_session():
            frappe.throw(_("Máy chủ chưa có trường Buổi nghỉ. Liên hệ IT chạy bench migrate cho thg_mobile."))
        values[HALF_SESSION_FIELD] = HALF_SESSION_VALUE[f["halfDaySession"]]
    return frappe.get_doc(values)


@frappe.whitelist()
def create_request(kind, fields):
    if kind not in KINDS:
        frappe.throw(_("Loại đơn không hợp lệ"))
    _require_files_requests()
    f = frappe.parse_json(fields)
    me = _employee()
    if kind != "leave" and me in _untracked([me]):
        # Ban Giám đốc không chấm công (14/12/2026): đơn công tác, sửa giờ, OT đều ghi vào bảng công.
        frappe.throw(_("Bạn không bị chấm công, không cần gửi đơn này"))
    if kind == "leave":
        doc = _leave_doc(me, f)
    elif kind == "wfh":
        _need_approver(me, _line_manager(me))
        doc = frappe.get_doc({
            "doctype": "Attendance Request", "employee": me, "from_date": f["from"], "to_date": f["to"],
            "reason": f["reasonType"], "explanation": f.get("reason", ""),
        })
    else:
        # Đơn sửa giờ chưa gán người duyệt: Phòng Nhân sự duyệt, người bấm duyệt được ghi vào approver lúc quyết định.
        approver = None if _hr_decides(kind) else _need_approver(me, _request_approver(me))
        base = {"employee": me, "approver": approver, "status": "Open", "reason": f.get("reason", ""), "date": f["date"]}
        if kind == "checkin":
            # Phòng Nhân sự chỉ duyệt, không điền giờ (28/12/2026), nên đơn phải đủ giờ ngay khi gửi.
            tin, tout = correction_times(me, f["date"], f.get("timeIn"), f.get("timeOut"))
            if not tin:
                frappe.throw(_("Máy chấm công không có giờ vào của ngày này. Nhập cả giờ vào đúng."))
            if tout and tout <= tin:
                frappe.throw(_("Giờ ra phải sau giờ vào. Ngày này đang tính vào {0}, ra {1}: nhập đủ cả hai giờ đúng.")
                             .format(tin, tout) if not (f.get("timeIn") and f.get("timeOut")) else _("Giờ ra phải sau giờ vào."))
            doc = frappe.get_doc({"doctype": "THG Checkin Correction", **base, "time_in": f.get("timeIn") or None, "time_out": f.get("timeOut") or None})
        else:
            doc = frappe.get_doc({"doctype": "THG Overtime Request", **base, "from_time": f["fromTime"], "to_time": f["toTime"]})
    doc.insert()
    if kind == "leave" and f.get("certificate"):
        _attach_certificate(doc, f["certificate"].get("url"))
    return _serialize(kind, doc, me)


def _vn(n):
    """Số kiểu Việt Nam cho thông báo: 1,5 thay vì 1.5."""
    return f"{flt(n):g}".replace(".", ",")


def _leave_workdays(me, leave_type, start, end):
    """Các ngày Frappe HR tính là ngày nghỉ của đơn: bỏ ngày trong Holiday List, trừ loại nghỉ tính cả ngày lễ."""
    days, d = [], getdate(start)
    while d <= getdate(end):
        days.append(str(d))
        d = add_days(d, 1)
    if frappe.db.get_value("Leave Type", leave_type, "include_holiday"):
        return days
    off = _holidays([me], start, end).get(me, set())
    return [x for x in days if x not in off]


def _split_parts(workdays, paid):
    """Phần dùng phép trước, phần không lương sau (bản minh họa làm giống: createLeaveSplit trong frontend/src/api/mock.js).
    Phần lẻ nửa ngày: đơn phép năm nghỉ sáng ngày cắt, đơn không lương nghỉ chiều cùng ngày."""
    k = int(paid)
    if paid == k:
        return ({"from": workdays[0], "to": workdays[k - 1], "halfDay": False},
                {"from": workdays[k], "to": workdays[-1], "halfDay": False})
    cut = workdays[k]
    return ({"from": workdays[0], "to": cut, "halfDay": True, "halfDayDate": cut, "halfDaySession": "am"},
            {"from": cut, "to": workdays[-1], "halfDay": True, "halfDayDate": cut, "halfDaySession": "pm"})


@frappe.whitelist(methods=["POST"])
def create_leave_split(fields):
    """Kỳ nghỉ phép năm thiếu phép: dùng hết phép còn lại, phần thiếu là nghỉ không lương (quy định 14/12/2026).
    advance: phần đầu là Nghỉ tạm ứng phép (tối đa 1 ngày, 22/12/2026) thay cho phép còn lại, phần sau không lương. Tạo hai Leave Application trong cùng một request: lỗi ở bất kỳ bước nào thì Frappe
    hoàn tác cả hai, không còn trường hợp phần phép năm đã gửi mà phần không lương chưa có."""
    _require_files_requests()
    f = frappe.parse_json(fields)
    me = _employee()
    roles = _leave_roles()
    if roles.get(f.get("leaveType")) != "annual":
        frappe.throw(_("Chỉ kỳ nghỉ phép năm mới tách được thành phép năm và nghỉ không lương"))
    lwp = next((n for n, r in roles.items() if r == "lwp"), None)
    if not lwp:
        frappe.throw(_("Không tìm thấy loại Nghỉ không lương trên Frappe HR. Liên hệ Phòng Nhân sự."))
    if not f.get("from") or not f.get("to") or getdate(f["to"]) < getdate(f["from"]):
        frappe.throw(_("Kỳ nghỉ không hợp lệ"))
    label = f"{getdate(f['from']).strftime('%d/%m/%Y')} – {getdate(f['to']).strftime('%d/%m/%Y')}"

    # Đếm ngày nghỉ theo lịch của Frappe HR (đã bỏ ngày lễ), không theo số ngày form gửi lên.
    workdays = _leave_workdays(me, f["leaveType"], f["from"], f["to"])
    total = len(workdays)
    if f.get("totalDays") is not None and abs(flt(f["totalDays"]) - total) > 1e-9:
        frappe.throw(_("Kỳ nghỉ {0} có {1} ngày làm việc theo Frappe HR, form tính {2} ngày. "
                       "Chưa gửi đơn nào. Tải lại form rồi gửi lại.").format(label, total, _vn(f["totalDays"])))
    paid = flt(f.get("paidDays"))
    if paid <= 0 or paid >= total or paid * 2 != int(paid * 2):
        frappe.throw(_("Số ngày dùng phép của kỳ {0} không hợp lệ. Tải lại form rồi gửi lại.").format(label))

    # Số dư có thể đã đổi từ lúc mở form (đơn khác vừa được duyệt, hủy hoặc gửi thêm).
    a_part, u_part = _split_parts(workdays, paid)
    common = {"mode": "full", "reason": f.get("reason", ""), "handover": f.get("handover")}
    advance = bool(f.get("advance"))
    adv_days = paid * (LATE_PENALTY if f.get("late") else 1)
    adv = {"advanceDays": adv_days, "deductDays": adv_days, "totalDays": paid, "batch": f.get("batch")} if advance else {}
    # Tạm ứng: _leave_policy kiểm điều kiện (hết phép, không nợ, trong quỹ năm, tối đa 1 ngày) và gắn nhãn [Tạm Ứng Phép].
    annual = _leave_doc(me, {**common, **a_part, **adv, "leaveType": f["leaveType"], "from": a_part["from"]})
    factor = LATE_PENALTY if TAG_LATE in (annual.description or "") else 1
    remaining = next((b["remaining"] for b in get_leave_balances() if b["role"] == "annual"), 0) or 0
    if not advance and paid * factor > flt(remaining) + 1e-9:
        frappe.throw(_("Số dư phép năm vừa đổi, còn {0} ngày. Chưa gửi đơn nào. Kiểm tra form rồi gửi lại.")
                     .format(_vn(remaining)))

    annual.insert()
    unpaid = _leave_doc(me, {**common, **u_part, "leaveType": lwp, "convertedFrom": f["leaveType"]},
                        extra_tags=[TAG_PAIR.format(annual.name)])
    try:
        unpaid.insert()
    except frappe.ValidationError as e:
        if type(e).__name__ != "OverlapError":
            raise
        # Frappe HR bản này không nhận hai đơn nửa ngày cùng một ngày. Request lỗi nên đơn phép năm ở trên cũng bị hoàn tác.
        frappe.throw(_("Frappe HR không nhận hai đơn nửa ngày cùng ngày {0}. Chưa gửi đơn nào. "
                       "Liên hệ Phòng Nhân sự.").format(getdate(u_part["from"]).strftime("%d/%m/%Y")))
    annual.db_set("description", f"{TAG_PAIR.format(unpaid.name)} {annual.description}", update_modified=False)

    # Leave Advance tự chuyển đơn thiếu phép không ghi [Tạm Ứng Phép] sang Nghỉ không lương. Nếu nó đổi loại nghỉ của
    # phần phép năm (vd. tính số dư khác app) thì cả kỳ thành không lương: dừng lại, hoàn tác cả hai đơn.
    annual.reload()
    if annual.leave_type != f["leaveType"]:
        frappe.throw(_("Frappe HR tự đổi phần phép năm của kỳ {0} thành {1}. Chưa gửi đơn nào. "
                       "Liên hệ Phòng Nhân sự kiểm tra số dư phép năm.").format(label, annual.leave_type))
    if abs(flt(annual.total_leave_days) - paid) > 1e-9:
        frappe.throw(_("Frappe HR tính phần phép năm của kỳ {0} là {1} ngày, khác {2} ngày của form. Chưa gửi đơn nào. "
                       "Tải lại form rồi gửi lại.").format(label, _vn(annual.total_leave_days), _vn(paid)))
    return [_serialize("leave", annual, me), _serialize("leave", unpaid, me)]


def _pair_of(doc):
    """Đơn đi cùng của một kỳ nghỉ đã tách (phép năm + không lương), hoặc None."""
    if doc.doctype != "Leave Application":
        return None
    name = _parse_leave_tags(doc.description)[1].get("pairId")
    if not name or not frappe.db.exists("Leave Application", name):
        return None
    pair = frappe.get_doc("Leave Application", name)
    return pair if pair.employee == doc.employee else None


def _notify_hr_pair(docs, verb):
    """Báo Phòng Nhân sự khi một kỳ nghỉ đã tách được duyệt, từ chối hoặc hủy, để đối chiếu hai đơn cùng lúc."""
    from frappe.desk.doctype.notification_log.notification_log import enqueue_create_notification

    users = [u for u in _role_users(HR_ROLES) if u != frappe.session.user]
    if not users:
        return
    d = docs[0]
    names = " và ".join(x.name for x in docs)
    enqueue_create_notification(users, {
        "type": "Alert", "document_type": d.doctype, "document_name": d.name, "from_user": frappe.session.user,
        "subject": f"Kỳ nghỉ thiếu phép của {d.employee_name} {verb}: {names} (phép năm và nghỉ không lương)",
    })


@frappe.whitelist()
def cancel_request(name):
    kind, doc = _find(name)
    if doc.employee != _employee() or _status(KINDS[kind], doc) != "open":
        frappe.throw(_("Chỉ hủy được đơn của bạn đang chờ duyệt"))
    if kind == "wfh" and doc.docstatus == 1:
        doc.cancel()
    elif doc.docstatus == 0:
        doc.status = "Cancelled"
        if kind == "leave":
            # Kỳ nghỉ đã tách thành hai đơn: hủy cả đơn đi cùng nếu còn chờ duyệt, trong cùng request.
            pair = _pair_of(doc)
            pair = pair if pair and pair.docstatus == 0 and _status("Leave Application", pair) == "open" else None
            frappe.flags.thg_pair_cascade = True
            try:
                for d in filter(None, (doc, pair)):
                    d.status = "Cancelled"
                    d.save()
                    d.submit()
            finally:
                frappe.flags.thg_pair_cascade = False
            if pair:
                _notify_hr_pair([doc, pair], "đã được người gửi hủy")
        else:
            if kind == "wfh":
                doc.thg_request_status = "Cancelled"
            doc.save()
    return _serialize(kind, doc)


# ---------------------------------------------------------------- duyệt đơn
@frappe.whitelist()
def list_approvals():
    from thg_mobile.notify import pending_approval_names

    roles, perms = _roles(), _perms()
    hr = "attendance.company" in perms
    if not _decides_requests(roles) and not hr:
        frappe.throw(_("Bạn không có quyền làm việc này"), frappe.PermissionError)
    user = frappe.session.user
    me = _employee(required=False)
    rows = []
    for kind, doctype in KINDS.items():
        if _hr_decides(kind):
            # Đơn sửa giờ của toàn công ty, chỉ người có quyền attendance.company thấy. Đơn đang chờ lấy hết,
            # đơn đã xử lý lấy 50 đơn gần nhất.
            if not hr:
                continue
            # Đơn tạo trước 14/12/2026 còn ghi quản lý ở approver cũng chuyển sang đây.
            others = {"employee": ["!=", me or ""]}
            names = frappe.get_all(doctype, filters={**others, "status": ["in", ["Approved", "Rejected"]]}, pluck="name",
                                   order_by="modified desc", limit=50)
        elif not _decides_requests(roles):
            continue
        elif kind == "wfh":
            reportees = frappe.get_all("Employee", filters={"reports_to": me}, pluck="name") if me else []
            names = frappe.get_all(doctype, filters={"employee": ["in", reportees or [""]]}, pluck="name", order_by="creation desc", limit=50)
        else:
            field = "leave_approver" if kind == "leave" else "approver"
            names = frappe.get_all(doctype, filters={field: user}, pluck="name", order_by="creation desc", limit=50)
        pending_names = pending_approval_names(kind, user, me, roles, hr)
        rows += [_serialize(kind, frappe.get_doc(doctype, n), me) for n in dict.fromkeys(pending_names + names)]
    rows.sort(key=lambda r: r["createdAt"], reverse=True)
    return {"pending": [r for r in rows if r["status"] == "open"], "processed": [r for r in rows if r["status"] != "open"][:30]}


@frappe.whitelist()
def decide_request(name, decision, note=""):
    """Đơn sửa giờ vào – ra: duyệt xong là sửa giờ luôn, theo đúng giờ và lý do nhân viên ghi trong đơn. Phòng Nhân sự chỉ
    duyệt hoặc từ chối, không nhập giờ (người dùng chốt 28/12/2026).
    Duyệt đơn và lưu bản sửa giờ trong cùng một request: lỗi ở bước nào thì không bước nào được lưu."""
    if decision not in ("approved", "rejected"):
        frappe.throw(_("Quyết định không hợp lệ"))
    if decision == "rejected" and not (note or "").strip():
        frappe.throw(_("Nhập lý do từ chối để người gửi biết cần sửa gì"))
    kind, doc = _find(name)
    if _hr_decides(kind):
        _require_perm("attendance.company", _("Đơn sửa giờ vào – ra do Phòng Nhân sự duyệt"))
        if doc.employee == _employee(required=False):
            frappe.throw(_("Không tự duyệt đơn của mình. Nhờ người khác trong Phòng Nhân sự duyệt."))
    else:
        if not _decides_requests(_roles()):
            frappe.throw(_("Bạn không có quyền làm việc này"), frappe.PermissionError)
        if _approver_user(kind, doc) != frappe.session.user:
            frappe.throw(_("Đơn này không chờ bạn duyệt"), frappe.PermissionError)
    if _status(KINDS[kind], doc) != "open":
        frappe.throw(_("Đơn này đã được xử lý"))
    fix = None
    if _hr_decides(kind):
        doc.approver = frappe.session.user
        if decision == "approved":
            tin, tout = correction_times(doc.employee, doc.date, doc.time_in, doc.time_out)
            if not tin:
                frappe.throw(_("Đơn chưa có giờ vào và máy chấm công cũng không có. Từ chối để nhân viên gửi lại đơn có đủ giờ."))
            fix = {"in": tin, "out": tout, "reason": f"Theo đơn {doc.name}: {doc.reason}"}
            # Người gửi xem lại giờ đã chốt trong chi tiết đơn.
            note = (note or "").strip() or f"Giờ đã chốt: vào {fix['in']}" + (f", ra {fix['out']}" if fix.get("out") else "")
            # Giờ được lưu bằng THG Attendance Adjustment ở dưới, không thêm Employee Checkin, và người gửi nhận một
            # thông báo kèm giờ đã chốt thay cho thông báo "đã được duyệt" chung.
            doc.flags.thg_adjusted = True
    if kind == "wfh":
        doc.decision_note = note
        if decision == "approved":
            doc.submit()
        else:
            doc.thg_request_status = "Rejected"
            doc.add_comment("Comment", note)
            doc.save()
    else:
        pair = _pair_of(doc) if kind == "leave" else None
        if pair and (pair.docstatus != 0 or _status("Leave Application", pair) != "open"):
            pair = None  # đơn đi cùng đã được xử lý riêng (vd. trong Desk): chỉ xử lý đơn này
        if pair and pair.leave_approver != frappe.session.user:
            frappe.throw(_("Đơn {0} đi cùng kỳ nghỉ này do người khác duyệt. Báo Phòng Nhân sự xử lý cả hai đơn.").format(pair.name))
        # Kỳ nghỉ đã tách: duyệt hoặc từ chối cả hai đơn cùng lúc. Lỗi ở đơn nào thì request hoàn tác cả hai.
        frappe.flags.thg_pair_cascade = True
        try:
            for d in filter(None, (doc, pair)):
                d.flags.thg_decision_note = note
                before = d.leave_type if kind == "leave" else None
                d.status = decision.capitalize()
                if d.meta.has_field("decision_note"):
                    d.decision_note = note
                elif note:
                    d.add_comment("Comment", note)
                d.save()
                d.submit()
                after = frappe.db.get_value("Leave Application", d.name, "leave_type") if before else None
                if before and after != before:
                    # Leave Advance có thể đổi loại nghỉ khi duyệt (thiếu phép mà không ghi tạm ứng).
                    frappe.throw(_("Frappe HR tự đổi đơn {0} từ {1} thành {2} khi duyệt. Chưa duyệt đơn nào. "
                                   "Báo Phòng Nhân sự kiểm tra số dư phép năm của nhân viên.").format(d.name, before, after))
        finally:
            frappe.flags.thg_pair_cascade = False
        if pair:
            _notify_hr_pair([doc, pair], "đã được duyệt" if decision == "approved" else "bị từ chối")
    if fix:
        _apply_adjustment(doc.employee, str(doc.date), fix["in"], fix.get("out") or "", fix["reason"], correction=doc.name)
    return _serialize(kind, doc)


@frappe.whitelist()
def decide_requests(names, decision, note=""):
    """Duyệt hoặc từ chối nhiều đơn một lần (người dùng 15/12/2026: chọn nhiều + chọn tất cả). Từ chối dùng chung một lý do.
    Mỗi đơn chạy trong savepoint riêng: đơn lỗi được hoàn tác và báo lại, các đơn khác vẫn được xử lý.
    Đơn sửa giờ vào – ra không duyệt hàng loạt được (xem giờ của từng đơn rồi duyệt)."""
    names = frappe.parse_json(names) if isinstance(names, str) else names
    if not names:
        frappe.throw(_("Chọn ít nhất một đơn"))
    if decision == "rejected" and not (note or "").strip():
        frappe.throw(_("Nhập lý do từ chối để người gửi biết cần sửa gì"))
    done, failed, cascaded = [], [], set()
    for i, name in enumerate(names[:100]):
        if name in cascaded:  # đơn đi cùng kỳ nghỉ đã tách, đã được xử lý theo đơn kia
            done.append(name)
            continue
        sp = f"thg_bulk_{i}"
        frappe.db.savepoint(sp)
        try:
            kind, doc = _find(name)
            if kind == "checkin":
                frappe.throw(_("Mở đơn sửa giờ vào – ra để xem giờ rồi duyệt"))
            pair = _pair_of(doc) if kind == "leave" else None
            decide_request(name, decision, note)
            done.append(name)
            if pair:
                cascaded.add(pair.name)
        except Exception as e:
            frappe.db.rollback(save_point=sp)
            failed.append({"id": name, "error": frappe.utils.strip_html(str(e)) or _("Không xử lý được đơn này")})
            frappe.local.message_log = []
    return {"done": done, "failed": failed}


@frappe.whitelist()
def get_team():
    _require("manager")
    me = _employee()
    team = frappe.get_all("Employee", filters={"reports_to": me, "status": "Active"},
                          fields=["name", "employee_name", "designation", "department", "date_of_joining"])
    today = nowdate()
    today_rows, leave_rows = [], []
    # Cùng cách phân loại với bảng công (_day_item): nghỉ nửa ngày đã duyệt ghi buổi; đơn chờ duyệt chỉ ghi chú.
    days = _rows_by_employee([e.name for e in team], today, today)
    for e in team:
        base = {"id": e.name, "name": e.employee_name, "designation": e.designation, "department": e.department,
                "probation": False, "dateOfJoining": _d(e.date_of_joining)}
        r = next(iter(days.get(e.name) or []), None)
        if not r or r["date"] != today:
            state = {"status": "leave", "note": "Ngày nghỉ theo lịch công ty"}
        elif r["status"] == "leave":
            state = {"status": "leave", "note": r.get("leaveType")}
        elif r["status"] == "wfh":
            state = {"status": "wfh", "in": r["in"]}
        elif r["status"] in HALF_STATUSES:
            state = {"status": "present" if r["in"] else "leave", "in": r["in"],
                     "note": HALF_OFF.get((r.get("half") or {}).get("session"))}
        else:
            state = {"status": "present" if r["in"] else "absent", "in": r["in"]}
            if r.get("pendingLeave"):
                state["note"] = "Có đơn nghỉ đang chờ duyệt"
        today_rows.append({**base, "today": state})
        alloc = (_leave_details(e.name).get("leave_allocation") or {})
        if alloc:
            # Loại nghỉ có số phép cấp nhiều nhất được coi là phép năm. THG cần xác nhận tên loại nghỉ.
            name, a = max(alloc.items(), key=lambda kv: flt(kv[1].get("total_leaves")))
            leave_rows.append({**base, "leaveType": name, "allocated": flt(a.get("total_leaves")),
                               "used": flt(a.get("leaves_taken")), "pending": flt(a.get("leaves_pending_approval")),
                               "remaining": flt(a.get("remaining_leaves"))})
    return {"today": today_rows, "leave": leave_rows}


@frappe.whitelist()
def get_team_leave_outlook():
    """Ba ngày T2–T6 từ hôm nay; chỉ đơn đã duyệt của nhân viên báo cáo trực tiếp."""
    _require("manager")
    team = frappe.get_all("Employee", filters={"reports_to": _employee(), "status": "Active"},
                          fields=["name", "employee_name", "department"], limit_page_length=0)
    dates, cursor = [], getdate(nowdate())
    while len(dates) < 3:
        if cursor.weekday() < 5:
            dates.append(str(cursor))
        cursor = getdate(add_days(cursor, 1))
    days = [{"date": ds, "people": []} for ds in dates]
    if not team:
        return {"days": days}
    fields = ["employee", "leave_type", "from_date", "to_date", "half_day", "half_day_date"]
    if _has_half_session():
        fields.append(HALF_SESSION_FIELD)
    requests = frappe.get_all("Leave Application", filters={
        "employee": ["in", [e.name for e in team]], "status": "Approved", "docstatus": 1,
        "from_date": ["<=", dates[-1]], "to_date": [">=", dates[0]],
    }, fields=fields, limit_page_length=0)
    employees = {e.name: e for e in team}
    for day in days:
        people = {}
        for req in requests:
            if str(req.from_date) <= day["date"] <= str(req.to_date):
                emp = employees[req.employee]
                person = people.setdefault(emp.name, {"id": emp.name, "name": emp.employee_name,
                    "department": (emp.department or "").rsplit(" - ", 1)[0], "leaves": []})
                half = bool(req.half_day and day["date"] == str(req.half_day_date or req.from_date))
                person["leaves"].append({"leaveType": req.leave_type, "half": half,
                    "session": HALF_SESSION.get(req.get(HALF_SESSION_FIELD) or "") if half else None})
        day["people"] = sorted(people.values(), key=lambda p: p["name"])
    return {"days": days}


# ---------------------------------------------------------------- chấm công
# Quy tắc giờ công THG (chốt ngày 11/12/2026), giống lib/attendance.js ở frontend:
# - Làm 8 tiếng, nghỉ trưa 1,5 tiếng (tự trừ, không cần chấm): cần có mặt 9,5 tiếng kể từ giờ vào.
# - Giờ vào tính sớm nhất từ 08:00. Vào 08:00 đủ công lúc 17:30, vào 09:00 đủ công lúc 18:30.
# - Vào sau 09:00 là chấm công muộn; giờ ra cần có muộn nhất là 18:30. Làm thêm không được cộng.
# - Quỹ 2 giờ mỗi kỳ lương (25 tháng trước – 24 tháng này, đổi ngày 22/12/2026) trừ phần thiếu do vào muộn và về
#   sớm khi chưa đủ 8 tiếng. Dùng hết thì phần thiếu sau đó bị phạt theo quy định công ty (app chỉ báo, không tự tính
#   tiền phạt).
# Áp chung cho mọi người, không đọc Shift Type. Ngày nghỉ phép, nửa ngày, làm từ xa không tính.
LATE_ALLOWANCE_MIN = 120
DAY_START_MIN = 8 * 60
LATE_AFTER_MIN = 9 * 60
LUNCH_MIN = 90
WORK_MIN = 8 * 60


def _hhmm(minutes):
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def _work_day(in_min, out_min):
    """(giờ cần ra, phút vào muộn, phút về sớm). out_min None khi chưa chấm ra."""
    start = max(in_min, DAY_START_MIN)
    late = max(0, start - LATE_AFTER_MIN)
    required_end = min(start, LATE_AFTER_MIN) + WORK_MIN + LUNCH_MIN
    early = max(0, required_end - out_min) if out_min is not None else 0
    return _hhmm(required_end), late, early


def _mins(value):
    """Time/timedelta/"HH:MM[:SS]" → phút trong ngày."""
    if value in (None, ""):
        return None
    parts = str(value).split(":")
    return int(parts[0]) * 60 + int(parts[1])


def _holidays(employees, start, end):
    """{employee: {ngày nghỉ}} theo Holiday List của từng người, hoặc của công ty khi hồ sơ không ghi."""
    info = frappe.get_all("Employee", filters={"name": ["in", employees]}, fields=["name", "holiday_list", "company"],
                          limit_page_length=0)
    lists = {}
    for e in info:
        hl = e.holiday_list or (frappe.get_cached_value("Company", e.company, "default_holiday_list") if e.company else None)
        if hl:
            lists[e.name] = hl
    if not lists:
        return {}
    rows = frappe.db.get_all("Holiday", filters={"parent": ["in", list(set(lists.values()))],
                                                  "holiday_date": ["between", [start, end]]},
                             fields=["parent", "holiday_date"])
    by_list = {}
    for r in rows:
        by_list.setdefault(r.parent, set()).add(str(r.holiday_date))
    return {emp: by_list.get(hl, set()) for emp, hl in lists.items()}


def _latest_adjustments(employees, start, end):
    """{(employee, ngày): bản sửa giờ mới nhất} của Phòng Nhân sự."""
    fields = ["employee", "date", "time_in", "time_out", "reason", "adjusted_by", "creation"]
    if frappe.get_meta("THG Attendance Adjustment").has_field("checkin_correction"):
        fields.append("checkin_correction")
    rows = frappe.get_all("THG Attendance Adjustment",
                          filters={"employee": ["in", employees], "date": ["between", [start, end]]},
                          fields=fields,
                          order_by="creation asc", limit_page_length=0)
    return {(r.employee, str(r.date)): r for r in rows}


def _rows_by_employee(employees, start, end, with_off=False):
    """{employee: [mỗi ngày làm việc T2–T6 từ start tới end, mới nhất trước]} cho nhiều người.
    Mỗi ngày: giờ vào – ra (đã áp bản sửa giờ nếu có), log máy, trạng thái, phút vào muộn, về sớm và phần thiếu
    trừ vào quỹ. Ngày nghỉ theo lịch công ty không có dòng. Số truy vấn không tăng theo số người.
    with_off (bảng công cá nhân, file Excel): thêm dòng ngày lễ (status "holiday") và mọi thứ Bảy, Chủ nhật
    (_weekend_item), chỉ để hiện, không tính muộn, sớm, không trừ quỹ."""
    employees = list(employees)
    if not employees:
        return {}
    logs = frappe.get_all("Employee Checkin",
                          filters={"employee": ["in", employees], "time": ["between", [start, f"{end} 23:59:59"]]},
                          fields=["employee", "time", "log_type"], order_by="time asc", limit_page_length=0)
    marks = {(a.employee, str(a.attendance_date)): a for a in frappe.get_all(
        "Attendance", filters={"employee": ["in", employees], "attendance_date": ["between", [start, end]], "docstatus": 1},
        fields=["employee", "attendance_date", "status"], limit_page_length=0)}
    # Đơn đã duyệt cũng được tính ngay trong ngày, trước khi Frappe HR đánh dấu Attendance lúc cuối ngày.
    excused = {}

    def mark_range(emp, a, b, kind):
        d, last = max(getdate(a), getdate(start)), min(getdate(b), getdate(end))
        while d <= last:
            excused[(emp, str(d))] = kind
            d = getdate(add_days(d, 1))

    # Đơn nghỉ phủ từng ngày. Chỉ đơn đã duyệt và đã nộp (Approved, docstatus 1) mới miễn giờ; đơn Open, hoặc
    # Approved mà chưa nộp, là "đang chờ" và chỉ để ghi chú. Đơn từ chối, đã hủy không tính.
    leaves = {}
    la_fields = ["employee", "from_date", "to_date", "half_day", "half_day_date", "status", "docstatus", "leave_type"]
    if _has_half_session():
        la_fields.append(HALF_SESSION_FIELD)
    for la in frappe.get_all("Leave Application",
                             filters={"employee": ["in", employees], "status": ["in", ["Approved", "Open"]],
                                      "docstatus": ["<", 2], "from_date": ["<=", end], "to_date": [">=", start]},
                             fields=la_fields, limit_page_length=0):
        bucket = "approved" if la.status == "Approved" and la.docstatus == 1 else "pending"
        half_date = str(la.half_day_date or la.from_date) if la.half_day else None
        d, last = max(getdate(la.from_date), getdate(start)), min(getdate(la.to_date), getdate(end))
        while d <= last:
            ds = str(d)
            info = ({"kind": "half", "session": HALF_SESSION.get(la.get(HALF_SESSION_FIELD) or "")}
                    if ds == half_date else {"kind": "full"})
            info["leaveType"] = la.leave_type
            leaves.setdefault((la.employee, ds), {}).setdefault(bucket, info)
            d = getdate(add_days(d, 1))
    for ar in frappe.get_all("Attendance Request",
                             filters={"employee": ["in", employees], "docstatus": 1,
                                      "from_date": ["<=", end], "to_date": [">=", start]},
                             fields=["employee", "from_date", "to_date", "reason"], limit_page_length=0):
        mark_range(ar.employee, ar.from_date, ar.to_date, "wfh" if ar.reason == "Work From Home" else "duty")
    holidays = _holidays(employees, start, end)
    public = _public_holidays(employees, start, end) if with_off else {}
    adjustments = _latest_adjustments(employees, start, end)
    # Đơn sửa giờ vào – ra đang chờ: ghi chú trên bảng công để Phòng Nhân sự duyệt đơn thay vì sửa tay lần nữa.
    pending_fix = {(c.employee, str(c.date)): c.name for c in frappe.get_all(
        "THG Checkin Correction", filters={"employee": ["in", employees], "status": "Open", "docstatus": 0,
                                           "date": ["between", [start, end]]},
        fields=["name", "employee", "date"], order_by="creation asc", limit_page_length=0)}

    # Giờ vào = IN sớm nhất, giờ ra = OUT muộn nhất không còn lần IN sau nó (attendance_outings.day_clock).
    days = day_clock((log.employee, log.time, log.log_type) for log in logs)

    today = nowdate()
    out = {}
    for emp in employees:
        rows = out.setdefault(emp, [])
        off_days = holidays.get(emp, set())
        d = getdate(end)
        while d >= getdate(start):
            ds = str(d)
            if d.weekday() < 5 and ds not in off_days:
                item = _day_item(ds, days.get((emp, ds)), marks.get((emp, ds)), excused.get((emp, ds)),
                                 adjustments.get((emp, ds)), today, leaves.get((emp, ds)))
                item["pendingFix"] = pending_fix.get((emp, ds))
                rows.append(item)
            elif with_off:
                item = _day_item(ds, days.get((emp, ds)), None, None, adjustments.get((emp, ds)), today)
                item.update({"status": "holiday", "lateMinutes": 0, "earlyMinutes": 0, "shortMinutes": 0,
                             "requiredOut": None, "requiredOutDayOffset": 0, "pendingFix": None})
                if d.weekday() >= 5:
                    _weekend_item(item, d.weekday() == 6, ds in public.get(emp, set()), excused.get((emp, ds)),
                                  leaves.get((emp, ds)))
                rows.append(item)
            d = getdate(add_days(d, -1))
    return out


def _weekend_item(item, sunday, public, excused, leave):
    """Trạng thái thứ Bảy, Chủ nhật trên bảng công (người dùng chốt 25/12/2026): thứ Bảy tự ghi làm từ xa, Chủ nhật nghỉ.
    Có dữ liệu thật thì theo dữ liệu: giờ chấm công ("weekend"), công tác đã duyệt, ngày lễ, nghỉ phép thứ Bảy.
    Giống weekendDay trong frontend/src/lib/attendance.js."""
    approved = (leave or {}).get("approved")
    item["weekend"] = True
    if item["in"] or item["out"]:
        item["status"] = "weekend"
    elif excused == "duty":
        item.update({"status": "present", "excused": "duty"})
    elif public:
        item["status"] = "holiday"
    elif sunday:
        item["status"] = "off"
    elif approved and approved["kind"] == "full":
        item.update({"status": "leave", "excused": "leave", "leaveType": approved.get("leaveType")})
    else:
        item["status"] = "wfh"


def _day_item(ds, raw, mark, excused, adj, today, leave=None, outings=None):
    """Một ngày trên bảng công. Giống classifyDay trong frontend/src/lib/attendance.js.
    - Chỉ đơn nghỉ ĐÃ DUYỆT mới miễn giờ. Nghỉ nửa ngày đã duyệt: hiện giờ thực tế, không tính muộn, sớm, không
      trừ quỹ (cách tính giờ của buổi còn lại chưa được THG chốt, app không tự đặt quy tắc).
    - Đơn đang chờ không miễn gì, chỉ kèm pendingLeave để hiện ghi chú.
    - Attendance "Half Day" mà không có đơn nửa ngày đã duyệt: không coi là nghỉ có phép, tính như ngày làm đủ,
      kèm halfMark."""
    raw = raw or {"in": None, "out": None}
    leave = leave or {}
    approved = leave.get("approved")
    pending = None if approved else leave.get("pending")
    tin, tout = raw["in"], raw["out"]
    adjusted = None
    if adj:
        tin, tout = _mins(adj.time_in), _mins(adj.time_out)
        adjusted = {"reason": adj.reason, "by": _user_name(adj.adjusted_by), "at": _iso(adj.creation),
                    "request": adj.get("checkin_correction") or None}
    item = {"date": ds, "in": _hhmm(tin) if tin is not None else None, "out": _hhmm(tout) if tout is not None else None,
            "machine": {"in": _hhmm(raw["in"]) if raw["in"] is not None else None,
                        "out": _hhmm(raw["out"]) if raw["out"] is not None else None},
            "adjusted": adjusted, "excused": excused, "half": None, "halfMark": False, "halfGap": None,
            "pendingLeave": {"kind": pending["kind"], "session": pending.get("session")} if pending else None,
            "lateMinutes": 0, "earlyMinutes": 0, "shortMinutes": 0, "requiredOut": None, "requiredOutDayOffset": 0,
            }
    status = mark.status if mark else None
    is_half = bool(approved and approved["kind"] == "half")
    if status == "Work From Home" or excused == "wfh":
        item["status"] = "wfh"
    elif (approved and approved["kind"] == "full") or (status == "On Leave" and not is_half):
        item.update({"status": "leave", "excused": "leave", "leaveType": (approved or {}).get("leaveType")})
    elif is_half:
        session = approved.get("session")
        item.update({"status": f"half_{session}" if session else "half", "half": {"session": session}, "excused": "half",
                     "leaveType": approved.get("leaveType")})
        # Ngày đã qua mà thiếu log của buổi phải làm: chỉ báo để gửi đơn sửa giờ, không tính muộn, sớm.
        if ds < today:
            item["halfGap"] = "none" if tin is None else "out" if tout is None else None
    elif excused == "duty":
        # Công tác đã duyệt: không tính vào muộn, về sớm.
        item["status"] = "present"
    else:
        item["halfMark"] = status == "Half Day"
        if tin is None:
            item["status"] = "present" if status == "Present" else "absent"
        else:
            required, late, early = _work_day(tin, tout)
            required_min = _mins(required)
            item.update({"requiredOut": _hhmm(required_min % 1440), "requiredOutDayOffset": required_min // 1440,
                         "lateMinutes": late, "earlyMinutes": early, "shortMinutes": late + early})
            if late:
                item["status"] = "late"
            elif early:
                item["status"] = "early"
            elif tout is None:
                # Hôm nay: đang trong ngày làm. Ngày đã qua: thiếu giờ ra, nhân viên gửi đơn sửa giờ.
                item["status"] = "working" if ds == today else "incomplete"
            else:
                item["status"] = "present"
    return item


def _has_half_session():
    return frappe.get_meta("Leave Application").has_field(HALF_SESSION_FIELD)


def correction_times(employee, date, time_in, time_out):
    """(giờ vào, giờ ra) "HH:MM" sẽ được ghi khi duyệt đơn sửa giờ: giờ trong đơn, ô để trống giữ giờ đang tính của ngày đó
    (bản sửa mới nhất, không có thì log máy). Tính cả cuối tuần và ngày lễ. Thiếu thì None."""
    ds = str(getdate(date))
    row = next(iter(_rows_by_employee([employee], ds, ds, with_off=True).get(employee) or []), {})
    pick = lambda asked, now: _hhmm(_mins(asked)) if asked else now  # noqa: E731
    return pick(time_in, row.get("in")), pick(time_out, row.get("out"))


def _attendance_rows(me, start, end):
    return _rows_by_employee([me], start, end).get(me, [])


def _holiday_names(emp, start, end):
    """{ngày: tên ngày lễ} trong Holiday List của người đó (hoặc của công ty), chỉ ngày lễ: bỏ dòng nghỉ hằng tuần."""
    info = frappe.db.get_value("Employee", emp, ["holiday_list", "company"], as_dict=True) or {}
    hl = info.get("holiday_list") or (frappe.get_cached_value("Company", info.get("company"), "default_holiday_list")
                                      if info.get("company") else None)
    if not hl:
        return {}
    return {str(h.holiday_date): (frappe.utils.strip_html(h.description or "").strip() or "Ngày lễ")
            for h in frappe.get_all("Holiday", fields=["holiday_date", "description"], limit_page_length=0,
                                    filters={"parent": hl, "holiday_date": ["between", [start, end]], "weekly_off": 0})}


@frappe.whitelist()
def get_holidays(year=None):
    """Lịch nghỉ lễ của tôi trong một năm (Holiday List của hồ sơ, không có thì của công ty; bỏ dòng nghỉ hằng tuần).
    Ngày liền nhau cùng tên gộp thành một kỳ (Tết nghỉ nhiều ngày), cách nhau tối đa 3 ngày để qua được cuối tuần.
    App chỉ đọc; Phòng Nhân sự nhập ngày lễ trong Frappe HR."""
    year = cint(year) or getdate(nowdate()).year
    names = _holiday_names(_employee(), f"{year}-01-01", f"{year}-12-31")
    periods = []
    for ds in sorted(names):
        last = periods[-1] if periods else None
        if last and last["name"] == names[ds] and (getdate(ds) - getdate(last["to"])).days <= 3:
            last["to"] = ds
            last["days"] += 1
        else:
            periods.append({"from": ds, "to": ds, "name": names[ds], "days": 1})
    return {"year": year, "today": nowdate(), "periods": periods}


@frappe.whitelist()
def get_attendance():
    """Bảng công 30 ngày của tôi, luôn gồm cả kỳ lương đang chạy từ ngày 25 tháng trước (màn Chấm công tổng hợp theo
    kỳ lương). Trả cả ngày lễ (status "holiday" kèm tên trong Holiday List) và cuối tuần (thứ Bảy tự ghi làm từ xa, Chủ
    nhật nghỉ, _weekend_item) để lịch đủ bảy cột; các tổng hợp khác không dùng hàm này."""
    me = _employee()
    if me in _untracked([me]):
        return []
    end = nowdate()
    start = str(min(getdate(add_days(end, -29)), _pay_bounds(_pay_month(end))[0]))
    names = _holiday_names(me, start, end)
    rows = []
    for r in _rows_by_employee([me], start, end, with_off=True).get(me, []):  # mới nhất trước
        if r["status"] == "holiday":
            if r["date"] not in names:  # dòng nghỉ hằng tuần đặt vào T2–T6: để trống như trước
                continue
            r["holiday"] = names[r["date"]]
        rows.append(r)
    return rows


@frappe.whitelist()
def get_late_allowance():
    """Quỹ đi muộn của tôi trong kỳ lương đang chạy (25 tháng trước – 24 tháng này; month = tháng kết thúc kỳ)."""
    month = _pay_month(nowdate())
    me = _employee()
    if me in _untracked([me]):
        return {"month": month, "allowance": LATE_ALLOWANCE_MIN, "total": 0, "used": 0, "over": 0, "days": []}
    first, last = _pay_bounds(month)
    days = [{"date": r["date"], "minutes": r["shortMinutes"], "late": r["lateMinutes"], "early": r["earlyMinutes"]}
            for r in _attendance_rows(me, str(first), str(last)) if r["shortMinutes"]]
    total = sum(x["minutes"] for x in days)
    return {"month": month, "allowance": LATE_ALLOWANCE_MIN, "total": total,
            "used": min(total, LATE_ALLOWANCE_MIN), "over": max(0, total - LATE_ALLOWANCE_MIN), "days": days}


# ---------------------------------------------------------------- chấm công nhiều người, sửa giờ, nhắc chấm công
# Trưởng bộ phận xem người báo cáo trực tiếp cho mình (giống get_team). Phòng Nhân sự chỉ xem toàn công ty (người dùng chốt
# 25/12/2026): muốn sửa giờ thì nhân viên gửi đơn, Phòng Nhân sự duyệt đơn (decide_request) và chốt giờ ở đó.
REMINDER_DEFAULT = "thg_attendance_reminder"


def _board_people(scope, department=""):
    roles = _roles()
    filters = {"status": "Active"}
    if scope == "company":
        _require_perm("attendance.company", _("Chỉ Phòng Nhân sự xem được chấm công toàn công ty"))
        if department:
            filters["department"] = department
    else:
        if "manager" not in roles:
            frappe.throw(_("Chỉ trưởng bộ phận xem được chấm công của bộ phận"), frappe.PermissionError)
        filters["reports_to"] = _employee()
    people = frappe.get_all("Employee", filters=filters, fields=["name", "employee_name", "designation", "department"],
                            order_by="employee_name asc", limit_page_length=0)
    skip = _untracked([p.name for p in people])  # Ban Giám đốc không có trong bảng công
    return [p for p in people if p.name not in skip]


def _person(e):
    return {"id": e.name, "name": e.employee_name, "designation": e.designation, "department": e.department}


def _pay_month(ds):
    """Kỳ lương chứa ngày ds, gọi theo tháng kết thúc kỳ: từ ngày 25 trở đi là đã sang kỳ tháng sau."""
    d = getdate(ds)
    return str(d)[:7] if d.day <= 24 else str(add_months(d, 1))[:7]


def _pay_bounds(month):
    """Quỹ đi muộn reset theo kỳ lương (người dùng 22/12/2026): ngày 25 tháng trước tới ngày 24 tháng này, cắt ở hôm nay."""
    first, last = _wd_period(month)
    return getdate(first), min(getdate(last), getdate(nowdate()))


def _board_row(person, date, rows):
    """Một dòng của danh sách ngày, nhóm giống mock.js boardRow: off | waiting | absent | late | short | ok.
    monthShort: tổng phần thiếu trong kỳ lương chứa ngày này (quỹ đi muộn)."""
    d = next((r for r in rows if r["date"] == date), None)
    month_short = sum(r["shortMinutes"] for r in rows if _pay_month(r["date"]) == _pay_month(date))
    if d is None:  # ngày nghỉ theo lịch công ty
        return {"employee": person, "date": date, "in": None, "out": None, "machine": {"in": None, "out": None},
                "adjusted": None, "pendingFix": None, "status": "holiday", "lateMinutes": 0, "earlyMinutes": 0, "shortMinutes": 0,
                "requiredOut": None, "group": "off", "monthShort": month_short}
    is_today = date == nowdate()
    now = now_datetime()
    now_min = now.hour * 60 + now.minute
    if d["status"] in ("leave", "wfh"):
        group = "off"
    elif d["status"] in HALF_STATUSES:
        # Nghỉ nửa ngày đã duyệt. Không giờ vào: "Chưa chấm công" khi ngày đã qua hoặc buổi phải làm đã bắt đầu
        # (nghỉ sáng: 13:30, nghỉ chiều: 9:00). Có giờ vào, thiếu giờ ra: "Thiếu giờ" khi ngày đã qua hoặc buổi phải
        # làm đã hết (nghỉ sáng: 18:00, nghỉ chiều: 12:00). Chưa rõ buổi thì chỉ xét ngày đã qua.
        session = (d.get("half") or {}).get("session")
        work = HALF_WORK.get(session)
        started = bool(work) and now_min >= (LATE_AFTER_MIN if session == "pm" else work[0])
        ended = bool(work) and now_min >= work[1]
        if not d["in"]:
            group = "absent" if not is_today or started else "ok"
        elif not d["out"]:
            group = "short" if not is_today or ended else "ok"
        else:
            group = "ok"
    elif not d["in"]:
        group = "waiting" if is_today and now_min < LATE_AFTER_MIN else "absent" if d["status"] == "absent" else "ok"
    elif d["lateMinutes"]:
        group = "late"
    elif d["earlyMinutes"]:
        group = "short"
    elif not d["out"] and d["requiredOut"]:
        # Hôm nay chưa chấm ra: chỉ đưa vào danh sách khi đã qua giờ đủ công.
        group = "short" if not is_today or now_min >= _mins(d["requiredOut"]) + 1440 * d.get("requiredOutDayOffset", 0) else "ok"
    else:
        group = "ok"
    return {"employee": person, **d, "group": group, "monthShort": month_short}


@frappe.whitelist()
def get_attendance_day(date=None, scope="team", department=""):
    date = str(getdate(date or nowdate()))
    if date > nowdate():
        frappe.throw(_("Chưa có dữ liệu ngày này"))
    people = _board_people(scope, department)
    first, last = _pay_bounds(_pay_month(date))
    rows = _rows_by_employee([p.name for p in people], str(first), str(last))
    departments = []
    if scope == "company":
        departments = sorted({d for d in frappe.get_all("Employee", filters={"status": "Active"}, pluck="department") if d})
    return {"date": date, "isToday": date == nowdate(), "allowance": LATE_ALLOWANCE_MIN, "departments": departments,
            "rows": [_board_row(_person(p), date, rows.get(p.name, [])) for p in people]}


@frappe.whitelist()
def get_attendance_month(month=None, scope="team", department=""):
    """Quỹ đi muộn từng người trong một kỳ lương (month = tháng kết thúc kỳ, 25 tháng trước – 24 tháng này)."""
    month = (month or _pay_month(nowdate()))[:7]
    people = _board_people(scope, department)
    first, last = _pay_bounds(month)
    rows = _rows_by_employee([p.name for p in people], str(first), str(last)) if first <= last else {}
    out = []
    for p in people:
        days = rows.get(p.name, [])
        total = sum(r["shortMinutes"] for r in days)
        out.append({"employee": _person(p), "total": total, "used": min(total, LATE_ALLOWANCE_MIN),
                    "over": max(0, total - LATE_ALLOWANCE_MIN),
                    "lateDays": sum(1 for r in days if r["lateMinutes"]),
                    "earlyDays": sum(1 for r in days if r["earlyMinutes"]),
                    "incompleteDays": sum(1 for r in days if r["status"] == "incomplete")})
    return {"month": month, "allowance": LATE_ALLOWANCE_MIN, "rows": out}


def _missing_out(d, today):
    """Có giờ vào, thiếu giờ ra ở ngày làm việc đã qua. Hôm nay chưa chấm ra là đang làm. Giống missingOut trong mock.js."""
    return bool(d.get("in") and not d.get("out") and d["date"] < today and d.get("excused") != "duty"
                and d.get("status") not in ("leave", "wfh", "holiday", "weekend", "off"))


@frappe.whitelist()
def get_attendance_export(month=None, department=""):
    """Dữ liệu cho file Excel chấm công (Phòng Nhân sự, đổi ngày 25/12/2026): giờ vào – ra của mọi nhân viên, từ đầu kỳ
    lương (ngày 25 tháng trước) tới hôm nay hoặc hết kỳ. month = tháng kết thúc kỳ, cùng kỳ với quỹ đi muộn.
    Client dựng file .xlsx (frontend/src/lib/attendanceExport.js) để bản minh họa và Frappe ra cùng một file."""
    _require_perm("attendance.company", _("Chỉ Phòng Nhân sự xuất được file chấm công"))
    month = (month or _pay_month(nowdate()))[:7]
    people = _board_people("company", department)
    first, last = _pay_bounds(month)
    names = [p.name for p in people]
    rows = _rows_by_employee(names, str(first), str(last), with_off=True) if first <= last else {}
    joined = {e.name: str(e.date_of_joining) for e in frappe.get_all(
        "Employee", filters={"name": ["in", names]}, fields=["name", "date_of_joining"], limit_page_length=0)
        if e.date_of_joining} if names else {}
    today = nowdate()
    out = []
    for p in people:
        # Người mới vào giữa kỳ: các ngày trước ngày vào làm để trống, không ghi "Chưa chấm".
        days = sorted((d for d in rows.get(p.name, []) if d["date"] >= joined.get(p.name, "")), key=lambda d: d["date"])
        total = sum(d["shortMinutes"] for d in days)
        out.append({"employee": _person(p), "total": total, "left": max(0, LATE_ALLOWANCE_MIN - total),
                    "over": max(0, total - LATE_ALLOWANCE_MIN),
                    "lateDays": sum(1 for d in days if d["lateMinutes"]),
                    "earlyDays": sum(1 for d in days if d["earlyMinutes"]),
                    "incompleteDays": sum(1 for d in days if _missing_out(d, today)),
                    "days": [{**{k: d.get(k) for k in (
                        "date", "in", "out", "status", "excused", "lateMinutes", "earlyMinutes", "half", "adjusted",
                        "pendingLeave", "pendingFix", "halfMark")}, "missingOut": _missing_out(d, today)} for d in days]})
    return {"month": month, "from": str(first), "until": str(last), "department": department or "",
            "allowance": LATE_ALLOWANCE_MIN, "people": out}


HHMM_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


@frappe.whitelist()
def get_attendance_row(employee, date):
    """Một người, một ngày trên bảng công (giờ đang tính, log máy, quỹ tháng). Dùng khi duyệt đơn sửa giờ."""
    _require_perm("attendance.company")
    emp = frappe.db.get_value("Employee", employee, ["name", "employee_name", "designation", "department"], as_dict=True)
    if not emp:
        frappe.throw(_("Không tìm thấy nhân viên này"))
    date = str(getdate(date))
    first, last = _pay_bounds(_pay_month(date))
    # with_off: đơn sửa giờ của thứ Bảy, Chủ nhật hay ngày lễ cũng phải thấy giờ đang tính.
    return _board_row(_person(emp), date, _rows_by_employee([emp.name], str(first), str(last), with_off=True)
                      .get(emp.name, []))


def _apply_adjustment(employee, date, time_in, time_out, reason, correction=None, notify=True):
    """Lưu một bản sửa giờ (THG Attendance Adjustment) và báo người được sửa.
    correction: mã đơn sửa giờ vào – ra được duyệt cùng lúc, thông báo khi đó là "đơn đã được duyệt"."""
    emp = frappe.db.get_value("Employee", employee, ["name", "employee_name", "designation", "department", "user_id"],
                              as_dict=True)
    if not emp:
        frappe.throw(_("Không tìm thấy nhân viên này"))
    date = str(getdate(date))
    if date > nowdate():
        frappe.throw(_("Chỉ sửa được giờ hôm nay hoặc ngày đã qua"))
    if not HHMM_RE.match(time_in or ""):
        frappe.throw(_("Nhập giờ vào"))
    if time_out and not HHMM_RE.match(time_out):
        frappe.throw(_("Giờ ra không hợp lệ"))
    if time_out and time_out <= time_in:
        frappe.throw(_("Giờ ra phải sau giờ vào"))
    if not (reason or "").strip():
        frappe.throw(_("Nhập lý do sửa giờ"))
    machine = (_attendance_rows(emp.name, date, date) or [{}])[0].get("machine") or {}
    doc = frappe.get_doc({
        "doctype": "THG Attendance Adjustment", "employee": emp.name, "date": date,
        "time_in": f"{time_in}:00", "time_out": f"{time_out}:00" if time_out else None, "reason": reason.strip(),
        "original_in": f"{machine['in']}:00" if machine.get("in") else None,
        "original_out": f"{machine['out']}:00" if machine.get("out") else None,
        **({"checkin_correction": correction} if correction and frappe.get_meta("THG Attendance Adjustment")
           .has_field("checkin_correction") else {}),
    }).insert()
    if emp.user_id and notify:
        from frappe.desk.doctype.notification_log.notification_log import enqueue_create_notification

        d = getdate(date)
        title = f"Đơn sửa giờ vào – ra {correction} đã được duyệt" if correction else "Phòng Nhân sự đã sửa giờ chấm công của bạn"
        body = f"Ngày {d:%d/%m/%Y}: vào {time_in}{f', ra {time_out}' if time_out else ''}. Lý do: {reason.strip()}"
        enqueue_create_notification(emp.user_id, {
            "type": "Alert", "document_type": doc.doctype, "document_name": doc.name,
            "subject": title, "email_content": body,
            "from_user": frappe.session.user,
        })
    first, last = _pay_bounds(_pay_month(date))
    rows = _rows_by_employee([emp.name], str(first), str(last)).get(emp.name, [])
    return _board_row(_person(emp), date, rows)


LUNCH_REMINDER_DEFAULT = "thg_lunch_reminder"


def _lunch_reminder_on(user=None):
    """Nhắc cơm trưa của một người: mặc định bật (chưa chọn gì thì vẫn nhận), tắt khi người đó chọn tắt."""
    v = frappe.defaults.get_user_default(LUNCH_REMINDER_DEFAULT, user=user)
    return v in (None, "") or bool(cint(v))


@frappe.whitelist()
def get_reminder_settings():
    """Cài đặt nhắc của người dùng.
    - enabled / companyEnabled: nhắc chấm công; công tắc chung thg_attendance_reminder trong site_config, mặc định bật.
    - lunch: nhắc cơm trưa trước giờ chốt (thg_mobile.lunch_reminders); công tắc chung thg_lunch_reminder, mặc định bật."""
    from thg_mobile.lunch_reminders import LEAD_MINUTES
    at = datetime.combine(getdate(nowdate()), LUNCH_CUTOFF) - timedelta(minutes=LEAD_MINUTES)
    return {"enabled": bool(cint(frappe.defaults.get_user_default(REMINDER_DEFAULT))),
            "companyEnabled": bool(cint(frappe.conf.get("thg_attendance_reminder", 1))),
            "lunch": {"enabled": _lunch_reminder_on(),
                      "companyEnabled": str(frappe.conf.get("thg_lunch_reminder", 1)).lower() not in ("0", "false"),
                      "time": at.strftime("%H:%M"), "cutoff": LUNCH_CUTOFF.strftime("%H:%M")},
            "vapidPublicKey": frappe.conf.get("thg_vapid_public_key")}


def _save_push_subscription(user, subscription):
    """Lưu thiết bị nhận thông báo đẩy (một thiết bị dùng chung cho nhắc chấm công và nhắc cơm trưa)."""
    import hashlib

    if isinstance(subscription, str) and subscription:
        subscription = json.loads(subscription)
    if not (subscription and subscription.get("endpoint")):
        return
    endpoint = subscription["endpoint"]
    keys = subscription.get("keys") or {}
    h = hashlib.sha256(endpoint.encode()).hexdigest()
    name = frappe.db.get_value("THG Push Subscription", {"endpoint_hash": h})
    data = {"user": user, "endpoint": endpoint, "p256dh": keys.get("p256dh"), "auth": keys.get("auth"),
            "user_agent": (frappe.get_request_header("User-Agent") or "")[:140]}
    if name:
        frappe.db.set_value("THG Push Subscription", name, data)
    elif data["p256dh"] and data["auth"]:
        frappe.get_doc({"doctype": "THG Push Subscription", "endpoint_hash": h, **data}).insert(ignore_permissions=True)


def _drop_push_if_unused(user):
    """Reminder preferences never remove subscriptions needed by business events."""
    return


@frappe.whitelist(methods=["POST"])
def register_push(subscription):
    _save_push_subscription(frappe.session.user, subscription)
    return {"registered": True}


@frappe.whitelist(methods=["POST"])
def unregister_push(endpoint):
    for name in frappe.get_all("THG Push Subscription", filters={"user": frappe.session.user, "endpoint": endpoint}, pluck="name"):
        frappe.delete_doc("THG Push Subscription", name, ignore_permissions=True)
    return {"registered": False}


@frappe.whitelist()
def get_notification_count():
    from thg_mobile.notifications import inbox_scope
    scope = inbox_scope()
    scope["filters"]["read"] = 0
    rows = frappe.get_all("Notification Log", fields=["count(name) as total"], order_by=None, **scope)
    return {"unread": rows[0].total}


@frappe.whitelist(methods=["POST"])
def set_reminder(enabled, subscription=None):
    """Bật/tắt nhắc chấm công của tôi."""
    enabled = cint(enabled)
    user = frappe.session.user
    frappe.defaults.set_user_default(REMINDER_DEFAULT, enabled)
    if enabled:
        _save_push_subscription(user, subscription)
    else:
        _drop_push_if_unused(user)
    return {"enabled": bool(enabled)}


@frappe.whitelist(methods=["POST"])
def set_lunch_reminder(enabled, subscription=None):
    """Bật/tắt nhắc cơm trưa của tôi (mặc định bật)."""
    enabled = cint(enabled)
    user = frappe.session.user
    frappe.defaults.set_user_default(LUNCH_REMINDER_DEFAULT, enabled)
    if enabled:
        _save_push_subscription(user, subscription)
    else:
        _drop_push_if_unused(user)
    return {"enabled": bool(enabled)}


# ---------------------------------------------------------------- phiếu lương
# App chỉ hiện phiếu lương (Salary Slip) đã chốt và đã được gửi qua email cho nhân viên.
# "Đã gửi email" đọc từ Email Queue (trạng thái Sent) hoặc Communication tham chiếu tới phiếu.
# Giả định cần quản trị Frappe xác nhận: THG gửi phiếu qua email từ Frappe HR, và Email Queue/
# Communication không bị xóa trước khi nhân viên cần xem lại (xem PRODUCT.md, Chưa quyết định).
PAYSLIP_LIMIT = 24


def _emailed_slips(names):
    sent = {}
    if not names:
        return sent
    rows = frappe.get_all("Email Queue", filters={
        "reference_doctype": "Salary Slip", "reference_name": ["in", names], "status": "Sent",
    }, fields=["reference_name", "modified as at"])
    rows += frappe.get_all("Communication", filters={
        "reference_doctype": "Salary Slip", "reference_name": ["in", names],
        "communication_medium": "Email", "sent_or_received": "Sent",
    }, fields=["reference_name", "creation as at"])
    for r in rows:
        at = get_datetime(r.at)
        if r.reference_name not in sent or at > sent[r.reference_name]:
            sent[r.reference_name] = at
    return sent


@frappe.whitelist()
def list_payslips():
    me = _employee()
    slips = frappe.get_all("Salary Slip", filters={"employee": me, "docstatus": 1},
                           fields=["name", "start_date", "end_date"], order_by="start_date desc", limit=PAYSLIP_LIMIT)
    sent = _emailed_slips([x.name for x in slips])
    return [{"id": x.name, "from": _d(x.start_date), "to": _d(x.end_date), "emailedAt": _iso(sent[x.name])}
            for x in slips if x.name in sent]


@frappe.whitelist()
def list_my_assets():
    """Tài sản người đang đăng nhập đang giữ. Không trả ghi chú và lịch sử cấp: phần đó của Phòng Nhân sự trong Desk."""
    rows = frappe.get_all("THG Asset", filters={"employee": _employee()},
                          fields=["name", "asset_name", "description", "issued_on"], order_by="issued_on desc, name asc")
    return [{"id": r.name, "name": r.asset_name, "description": r.description or "",
             "issuedOn": _d(r.issued_on) if r.issued_on else None} for r in rows]


# Quản lý → Tài sản (29/12/2026): Phòng Nhân sự thêm, cấp, thu hồi ngay trên app. Cùng bản ghi THG Asset và cùng quy tắc với
# Desk (issue_to, take_back). Quyền theo assets.manage của app nên các lệnh lưu bỏ qua quyền doctype.
ASSET_STATUS = {"Chưa cấp": "available", "Đã cấp": "issued", "Ngừng dùng": "retired"}


def _asset_row(a):
    return {"id": a.name, "name": a.asset_name, "status": ASSET_STATUS.get(a.status, "available"), "holder": a.employee_name or "",
            "holderId": a.employee or "", "issuedOn": _d(a.issued_on)}


def _asset_doc(name, for_update=False):
    _require_perm("assets.manage")
    if not frappe.db.exists("THG Asset", name):
        frappe.throw(_("Không tìm thấy tài sản {0}").format(name), frappe.DoesNotExistError)
    return frappe.get_doc("THG Asset", name, for_update=for_update)


def _asset(doc):
    return {**_asset_row(doc), "description": doc.description or "", "history": [
        {"employee": h.employee_name or h.employee, "issuedOn": _d(h.issued_on), "issuedBy": _user_name(h.issued_by),
         "issueNote": h.issue_note or "", "returnedOn": _d(h.returned_on), "returnedBy": _user_name(h.returned_by),
         "returnNote": h.return_note or ""} for h in doc.history]}


@frappe.whitelist()
def list_assets():
    _require_perm("assets.manage")
    return [_asset_row(a) for a in frappe.get_all(
        "THG Asset", fields=["name", "asset_name", "status", "employee", "employee_name", "issued_on"],
        order_by="name asc", limit_page_length=0)]


@frappe.whitelist()
def get_asset(name):
    return _asset(_asset_doc(name))


@frappe.whitelist()
def list_asset_people():
    """Nhân viên đang làm việc, để chọn người nhận."""
    _require_perm("assets.manage")
    return [{"id": e.name, "name": e.employee_name, "department": (e.department or "").rsplit(" - ", 1)[0]} for e in frappe.get_all(
        "Employee", filters={"status": "Active"}, fields=["name", "employee_name", "department"], order_by="employee_name asc",
        limit_page_length=0)]


@frappe.whitelist(methods=["POST"])
def create_asset(code, name, description=None):
    _require_perm("assets.manage")
    code, name = (code or "").strip(), (name or "").strip()
    if not code or not name:
        frappe.throw(_("Nhập mã và tên tài sản"))
    if frappe.db.exists("THG Asset", code):
        frappe.throw(_("Mã {0} đã có. Mỗi mã chỉ dùng cho một tài sản.").format(code))
    doc = frappe.get_doc({"doctype": "THG Asset", "asset_code": code, "asset_name": name,
                          "description": (description or "").strip()}).insert(ignore_permissions=True)
    return _asset(doc)


@frappe.whitelist(methods=["POST"])
def update_asset(asset, name, description=None, disabled=0):
    doc = _asset_doc(asset, for_update=True)
    if not (name or "").strip():
        frappe.throw(_("Nhập tên tài sản"))
    doc.asset_name, doc.description, doc.disabled = name.strip(), (description or "").strip(), cint(disabled)
    doc.save(ignore_permissions=True)
    return _asset(doc)


@frappe.whitelist(methods=["POST"])
def issue_asset(asset, employee, issued_on=None, note=None):
    doc = _asset_doc(asset, for_update=True)
    doc.issue_to(employee, issued_on, note)
    doc.save(ignore_permissions=True)
    return _asset(doc)


@frappe.whitelist(methods=["POST"])
def return_asset(asset, returned_on=None, note=None):
    doc = _asset_doc(asset, for_update=True)
    doc.take_back(returned_on, note)
    doc.save(ignore_permissions=True)
    return _asset(doc)


def _slip_lines(rows):
    # Bỏ thành phần thống kê (không tính vào tổng) và dòng bằng 0.
    return [{"label": r.salary_component, "amount": flt(r.amount)} for r in rows
            if not r.get("statistical_component") and flt(r.amount)]


@frappe.whitelist()
def get_payslip(name):
    me = _employee()
    slip = frappe.db.get_value("Salary Slip", name, ["employee", "docstatus"], as_dict=True)
    sent = _emailed_slips([name]) if slip and slip.employee == me and slip.docstatus == 1 else {}
    if name not in sent:
        # Cùng một thông báo cho mọi trường hợp, không để lộ phiếu nào tồn tại.
        frappe.throw(_("Không tìm thấy phiếu lương này"), frappe.DoesNotExistError)
    doc = frappe.get_doc("Salary Slip", name)
    return {
        "id": doc.name,
        "from": _d(doc.start_date),
        "to": _d(doc.end_date),
        "currency": doc.currency or "VND",
        "workingDays": flt(doc.total_working_days),
        "paymentDays": flt(doc.payment_days),
        "gross": flt(doc.gross_pay),
        "deduction": flt(doc.total_deduction),
        "net": flt(doc.rounded_total) or flt(doc.net_pay),
        "earnings": _slip_lines(doc.earnings),
        "deductions": _slip_lines(doc.deductions),
        "emailedAt": _iso(sent[name]),
    }


# ---------------------------------------------------------------- cơm trưa
# Đăng ký cơm trưa (người dùng chốt 15/12/2026): mỗi suất 50.000 đ, công ty hỗ trợ 35.000 đ, nhân viên trả 15.000 đ.
# Mặc định có ăn mọi ngày làm việc (thứ Hai – thứ Sáu); nhân viên bỏ tích ngày không ăn, đổi được tới 10:20 cùng ngày.
# Thứ Bảy, Chủ nhật mặc định không ăn (25/12/2026): chỉ tính suất khi nhân viên tự đăng ký, dành cho ngày làm bù.
# Tự tính là không ăn: ngày lễ, ngày nghỉ cả ngày đã duyệt, ngày làm từ xa hoặc công tác đã duyệt. Cuối kỳ lương
# (ngày 25, cùng phiếu ngày công) số suất × 15.000 đ ghi thành Additional Salary (khấu trừ) trên Frappe Payroll.
# GIẢ ĐỊNH, chờ Kế toán xác nhận: ngày vắng không có đơn vẫn tính suất (cơm đã đặt lúc 10:20); tên thành phần lương.
LUNCH_DOCTYPE = "THG Lunch Choice"
LUNCH_PRICE, LUNCH_COMPANY, LUNCH_EMPLOYEE = 50000, 35000, 15000
LUNCH_CUTOFF = time(10, 20)
LUNCH_COMPONENT = "Tiền ăn trưa"  # Salary Component dạng Deduction, Kế toán tạo trên Frappe Payroll


def _lunch_start():
    """Ngày bắt đầu tính tiền ăn (site_config: "thg_lunch_start": "YYYY-MM-DD"). Mặc định có ăn nên ngày trước khi áp dụng
    không được tính; chưa đặt thì app chưa trừ tiền ai (vẫn cho đăng ký)."""
    v = frappe.conf.get("thg_lunch_start")
    try:
        return getdate(v) if v else None
    except Exception:
        return None


def _lunch_locked(ds):
    """Ngày đã qua, hoặc hôm nay sau 10:20, thì không đổi được."""
    now = now_datetime()
    d = getdate(ds)
    return d < now.date() or (d == now.date() and now.time() >= LUNCH_CUTOFF)


def _lunch_days(employees, start, end):
    """{employee: [{date, eat, reason, locked, weekend}]} cho mọi ngày từ start tới end.
    Chưa chọn gì thì thứ Hai – thứ Sáu là có ăn, thứ Bảy và Chủ nhật là không ăn.
    reason: holiday, leave, wfh, duty (tự tính không ăn) hoặc None."""
    employees = list(employees)
    if not employees:
        return {}
    public = _public_holidays(employees, start, end)
    off = {}
    for la in frappe.get_all("Leave Application", fields=["employee", "from_date", "to_date", "half_day", "half_day_date"],
                             limit_page_length=0,
                             filters={"employee": ["in", employees], "status": "Approved", "docstatus": 1,
                                      "from_date": ["<=", end], "to_date": [">=", start]}):
        d, last = max(getdate(la.from_date), getdate(start)), min(getdate(la.to_date), getdate(end))
        half = str(la.half_day_date or la.from_date) if la.half_day else None
        while d <= last:
            if str(d) != half:  # nghỉ nửa ngày vẫn có thể ăn trưa, để nhân viên tự bỏ tích
                off[(la.employee, str(d))] = "leave"
            d = getdate(add_days(d, 1))
    for ar in frappe.get_all("Attendance Request", fields=["employee", "from_date", "to_date", "reason"], limit_page_length=0,
                             filters={"employee": ["in", employees], "docstatus": 1, "from_date": ["<=", end], "to_date": [">=", start]}):
        d, last = max(getdate(ar.from_date), getdate(start)), min(getdate(ar.to_date), getdate(end))
        while d <= last:
            off.setdefault((ar.employee, str(d)), "wfh" if ar.reason == "Work From Home" else "duty")
            d = getdate(add_days(d, 1))
    choice = {(c.employee, str(c.date)): bool(c.eat) for c in frappe.get_all(
        LUNCH_DOCTYPE, fields=["employee", "date", "eat"], limit_page_length=0,
        filters={"employee": ["in", employees], "date": ["between", [start, end]]})} if frappe.db.table_exists(LUNCH_DOCTYPE) else {}
    out = {}
    start_on = _lunch_start()
    for emp in employees:
        rows = out.setdefault(emp, [])
        d = getdate(start)
        while d <= getdate(end):
            ds, weekend = str(d), d.weekday() >= 5
            reason = ("before" if start_on and d < start_on else "holiday" if ds in public.get(emp, set()) else off.get((emp, ds)))
            eat = False if reason else choice.get((emp, ds), not weekend)
            rows.append({"date": ds, "eat": eat, "reason": reason, "locked": _lunch_locked(ds), "weekend": weekend})
            d = getdate(add_days(d, 1))
    return out


def _lunch_count(employees, start, end):
    """{employee: số suất} của các ngày đã chốt trong khoảng (ngày tới hết kỳ chưa đến thì chưa tính).
    Chưa đặt ngày bắt đầu tính tiền (thg_lunch_start) thì không tính suất nào."""
    if not _lunch_start():
        return {}
    return {emp: sum(1 for r in rows if r["eat"] and r["locked"]) for emp, rows in _lunch_days(employees, start, end).items()}


def _lunch_today(emp):
    """Cơm trưa hôm nay cho Trang chủ, kèm giờ chốt để app không phải ghi cứng. Cuối tuần chỉ có khi đã đăng ký ăn."""
    row = (_lunch_days([emp], nowdate(), nowdate()).get(emp) or [None])[0]
    if not row or (row["weekend"] and not row["eat"]):
        return None
    return {**row, "cutoff": LUNCH_CUTOFF.strftime("%H:%M")}


def _current_period():
    today = getdate(nowdate())
    end = today if today.day <= 24 else getdate(add_months(today, 1))
    return _wd_period(str(end)[:7])


def _next_month(month):
    return str(add_months(getdate(f"{month}-01"), 1))[:7]


@frappe.whitelist()
def get_lunch(month=None):
    """Cơm trưa của tôi theo kỳ lương (25 tháng trước – 24 tháng này; month = "YYYY-MM" là tháng kết thúc kỳ).
    Mặc định kỳ đang chạy; xem được các kỳ trước và kỳ kế tiếp. Trả từng ngày (cả cuối tuần) cùng số suất, tiền trừ lương."""
    me = _employee()
    current = str(_current_period()[1])[:7]
    month = month or current
    try:
        start, end = _wd_period(month)
    except Exception:
        frappe.throw(_("Kỳ lương không hợp lệ"))
    if month > _next_month(current):
        frappe.throw(_("Chỉ đăng ký được tới kỳ lương kế tiếp"))
    days = _lunch_days([me], start, end).get(me, [])
    billing = bool(_lunch_start())
    start_on = _lunch_start()
    return {
        "month": month, "current": current, "last": _next_month(current), "from": start, "to": end, "days": days,
        "today": nowdate(), "cutoff": LUNCH_CUTOFF.strftime("%H:%M"), "billing": billing,
        "start": str(start_on) if start_on else None,
        "price": {"meal": LUNCH_PRICE, "company": LUNCH_COMPANY, "employee": LUNCH_EMPLOYEE},
        "done": sum(1 for r in days if r["eat"] and r["locked"]) if billing else 0,
        "planned": sum(1 for r in days if r["eat"] and not r["locked"]),
    }


@frappe.whitelist()
def set_lunch_days(dates, eat, month=None):
    """Tích (có ăn) hoặc bỏ tích một hay nhiều ngày của tôi. Ngày đã chốt hoặc tự tính không ăn thì bỏ qua và báo lại."""
    me = _employee()
    dates = frappe.parse_json(dates) if isinstance(dates, str) else dates
    eat = 1 if cint(eat) else 0
    if not dates:
        frappe.throw(_("Chọn ngày"))
    rows = {r["date"]: r for r in _lunch_days([me], min(dates), max(dates)).get(me, [])}
    changed, skipped = [], []
    for ds in dates:
        r = rows.get(ds)
        if not r or r["locked"] or r["reason"]:
            skipped.append(ds)
            continue
        name = frappe.db.get_value(LUNCH_DOCTYPE, {"employee": me, "date": ds})
        values = {"eat": eat, "set_by": frappe.session.user, "set_on": now_datetime()}
        if bool(eat) != r["weekend"]:  # về mặc định (ngày thường có ăn, cuối tuần không ăn): xóa bản ghi
            if name:
                frappe.delete_doc(LUNCH_DOCTYPE, name, ignore_permissions=True)
        elif name:  # Phòng Nhân sự đã sửa ngày này trước đó
            frappe.db.set_value(LUNCH_DOCTYPE, name, values)
        else:
            frappe.get_doc({"doctype": LUNCH_DOCTYPE, "employee": me, "date": ds, **values}).insert(ignore_permissions=True)
        changed.append(ds)
    return {"changed": changed, "skipped": skipped, **get_lunch(month)}


def _lunch_can_view():
    return "hr" in _roles() or "accounts" in _roles()


@frappe.whitelist()
def get_lunch_day(date=None):
    """Phòng Nhân sự, Kế toán: số suất một ngày (để đặt cơm), người ăn và người không ăn theo bộ phận, đã chốt chưa.
    Người không ăn kèm lý do: "skip" là tự bỏ ăn, "off" là cuối tuần chưa đăng ký, còn lại là lý do tự tính (holiday, leave, wfh, duty, before)."""
    if not _lunch_can_view():
        frappe.throw(_("Bạn không có quyền làm việc này"), frappe.PermissionError)
    ds = str(getdate(date or nowdate()))
    emps = frappe.get_all("Employee", filters={"status": "Active"}, fields=["name", "employee_name", "department"], limit_page_length=0)
    days = _lunch_days([e.name for e in emps], ds, ds)
    edits = _lunch_edits([e.name for e in emps], ds)
    eaters, skippers = [], []
    for e in emps:
        r = (days.get(e.name) or [None])[0]
        if not r:
            continue
        person = {"id": e.name, "name": e.employee_name, "department": (e.department or "").rsplit(" - ", 1)[0],
                  "edited": edits.get(e.name)}
        if r["eat"]:
            eaters.append(person)
        else:
            skippers.append({**person, "reason": r["reason"] or ("off" if r["weekend"] else "skip")})
    eaters.sort(key=lambda x: (x["department"], x["name"]))
    skippers.sort(key=lambda x: (x["department"], x["name"]))
    return {"date": ds, "workday": getdate(ds).weekday() < 5, "locked": _lunch_locked(ds), "cutoff": LUNCH_CUTOFF.strftime("%H:%M"),
            "count": len(eaters), "skip": len(skippers), "eaters": eaters, "skippers": skippers}


def _lunch_edits(employees, ds):
    """{employee: {by, on}} cho ngày ds mà Phòng Nhân sự / Kế toán đã sửa thay nhân viên (set_by khác User của người đó)."""
    if not employees or not frappe.db.table_exists(LUNCH_DOCTYPE):
        return {}
    users = dict(frappe.get_all("Employee", filters={"name": ["in", employees]}, fields=["name", "user_id"], as_list=True))
    out = {}
    for c in frappe.get_all(LUNCH_DOCTYPE, filters={"employee": ["in", employees], "date": ds}, fields=["employee", "set_by", "set_on"]):
        if c.set_by and c.set_by != users.get(c.employee):
            out[c.employee] = {"by": _user_name(c.set_by), "on": _iso(c.set_on) if c.set_on else None}
    return out


@frappe.whitelist(methods=["POST"])
def set_lunch_for(employee, date, eat):
    """Phòng Nhân sự, Kế toán sửa ngày ăn của một nhân viên (sửa sai trước khi trả lương, 16/12/2026). Sửa được cả ngày đã
    chốt; không sửa ngày tự tính không ăn (lễ, nghỉ, làm từ xa, công tác, trước ngày áp dụng). Luôn lưu bản ghi kèm người
    sửa và thời điểm. Kỳ đã phát hành phiếu ngày công thì cập nhật luôn số suất trên phiếu và khoản trừ lương."""
    if not _lunch_can_view():
        frappe.throw(_("Bạn không có quyền làm việc này"), frappe.PermissionError)
    ds, eat = str(getdate(date)), 1 if cint(eat) else 0
    row = (_lunch_days([employee], ds, ds).get(employee) or [None])[0]
    if not row:
        frappe.throw(_("Không tìm thấy nhân viên này"))
    if row["reason"]:
        frappe.throw(_("Ngày này tự tính không ăn (lễ, nghỉ, làm từ xa, công tác). Muốn đổi thì sửa đơn hoặc lịch nghỉ lễ."))
    name = frappe.db.get_value(LUNCH_DOCTYPE, {"employee": employee, "date": ds})
    values = {"eat": eat, "set_by": frappe.session.user, "set_on": now_datetime()}
    if name:
        frappe.db.set_value(LUNCH_DOCTYPE, name, values)
    else:
        frappe.get_doc({"doctype": LUNCH_DOCTYPE, "employee": employee, "date": ds, **values}).insert(ignore_permissions=True)
    # Kỳ lương chứa ngày này (25 tháng trước – 24 tháng này).
    d = getdate(ds)
    start, end = _wd_period(str(d)[:7] if d.day <= 24 else str(add_months(d, 1))[:7])
    synced = False
    wd = frappe.db.get_value(WD_DOCTYPE, {"employee": employee, "period_end": end})
    if wd:
        count = _lunch_count([employee], start, end).get(employee, 0)
        frappe.db.set_value(WD_DOCTYPE, wd, {"lunch_count": count, "lunch_amount": count * LUNCH_EMPLOYEE})
        try:
            _lunch_salary(employee, end, count * LUNCH_EMPLOYEE)
            synced = True
        except Exception:
            frappe.log_error(title=f"THG: cập nhật tiền ăn trưa {employee} {end}")
    user = frappe.db.get_value("Employee", employee, "user_id")
    if user and bool(row["eat"]) != bool(eat):
        from thg_mobile.notifications import emit
        emit([user], LUNCH_DOCTYPE, None,
             f"Cơm trưa ngày {d.strftime('%d/%m')} đổi thành {'có ăn' if eat else 'không ăn'}",
             "Phòng Nhân sự / Kế toán đã sửa giúp bạn",
             event=f"edit:{employee}:{ds}:{values['set_on']}",
             route={"name": "lunch", "query": {"ky": str(end)[:7]}})
    return {"employee": employee, "date": ds, "eat": bool(eat), "published": bool(wd), "synced": synced,
            **get_lunch_day(ds)}


@frappe.whitelist()
def get_lunch_period(month=None):
    """Phòng Nhân sự, Kế toán: số suất và tiền trừ lương từng người trong một kỳ lương (25 tháng trước – 24 tháng này)."""
    if not _lunch_can_view():
        frappe.throw(_("Bạn không có quyền làm việc này"), frappe.PermissionError)
    start, end = _wd_period(month) if month else _current_period()
    emps = frappe.get_all("Employee", filters={"status": "Active"}, fields=["name", "employee_name", "department"], limit_page_length=0)
    counts = _lunch_count([e.name for e in emps], start, end)
    billing = bool(_lunch_start())
    # Dấu từng ngày cho file Excel Quỹ cơm (người dùng chốt 16/12/2026): 1 = có ăn, 0 = không ăn với mọi lý do
    # (tự bỏ, làm từ xa, nghỉ, lễ, công tác, trước ngày áp dụng); trống = chưa tới giờ chốt nên chưa biết. Cộng các ô
    # 1 ra đúng số suất đã tính. Cuối tuần để trống, chỉ ghi 1 khi đã đăng ký ăn. Chưa áp dụng tính tiền (không có thg_lunch_start) thì để trống hết.
    def mark(r):
        if not billing or (r["weekend"] and not r["eat"]):
            return ""
        if r["reason"]:
            return 0
        return (1 if r["eat"] else 0) if r["locked"] else ""
    by_emp = _lunch_days([e.name for e in emps], start, end)
    holidays = sorted({r["date"] for rows_ in by_emp.values() for r in rows_ if r["reason"] == "holiday"})
    rows = [{"id": e.name, "name": e.employee_name, "department": (e.department or "").rsplit(" - ", 1)[0],
             "count": counts.get(e.name, 0), "amount": counts.get(e.name, 0) * LUNCH_EMPLOYEE,
             "marks": {r["date"]: mark(r) for r in by_emp.get(e.name, [])}} for e in emps]
    rows.sort(key=lambda x: (-x["count"], x["name"]))
    return {"month": str(end)[:7], "from": start, "to": end, "closed": getdate(end) < getdate(nowdate()), "billing": bool(_lunch_start()),
            "holidays": holidays, "rows": rows, "total": sum(r["count"] for r in rows), "price": {"meal": LUNCH_PRICE, "company": LUNCH_COMPANY, "employee": LUNCH_EMPLOYEE}}


def _lunch_salary(employee, end, amount):
    """Ghi tiền ăn của kỳ thành Additional Salary (khấu trừ) cho Salary Slip của kỳ. Tổng hợp lại thì hủy bản cũ, tạo bản
    mới. Chưa có thành phần lương LUNCH_COMPONENT thì bỏ qua và ghi log để Kế toán tạo."""
    if not frappe.db.exists("Salary Component", LUNCH_COMPONENT):
        frappe.log_error(title="THG: thiếu thành phần lương " + LUNCH_COMPONENT)
        return
    for name in frappe.get_all("Additional Salary", pluck="name",
                               filters={"employee": employee, "salary_component": LUNCH_COMPONENT, "payroll_date": end, "docstatus": 1}):
        frappe.get_doc("Additional Salary", name).cancel()
    if amount <= 0:
        return
    company = frappe.db.get_value("Employee", employee, "company")
    doc = frappe.get_doc({"doctype": "Additional Salary", "employee": employee, "company": company,
                          "salary_component": LUNCH_COMPONENT, "amount": amount, "payroll_date": end,
                          "overwrite_salary_structure_amount": 1})
    doc.insert(ignore_permissions=True)
    doc.submit()


# ---------------------------------------------------------------- xác nhận ngày công
# Phiếu xác nhận ngày công theo kỳ lương (người dùng chốt 15/12/2026): app tự tổng hợp từ bảng công (Attendance,
# Employee Checkin, đơn nghỉ đã duyệt) và TỰ PHÁT HÀNH khi kỳ kết thúc (job hằng ngày auto_publish_workdays, từ ngày 25);
# nhân viên xác nhận đúng hoặc báo sai kèm ghi chú. Số liệu chụp lại lúc phát hành, không tự đổi theo dữ liệu sau đó;
# phiếu bị báo sai do Phòng Nhân sự xác nhận (tính lại) hoặc từ chối kèm lý do (review_workday, 25/12/2026). Phiếu lương vẫn hiện theo email Frappe đã gửi.
# Ngày công chuẩn: thứ Hai – thứ Sáu 1 công, thứ Bảy nửa công (THG làm hybrid tại nhà sáng thứ Bảy, người dùng
# 15/12/2026), trừ ngày lễ. Khớp email mẫu kỳ 25/10–24/11/2026: 22 + 4 × 0,5 = 24.
# GIẢ ĐỊNH, chờ Kế toán xác nhận: thứ Bảy tính là đã làm (không chấm công), trừ khi có đơn nghỉ đã duyệt phủ ngày đó;
# "không phép" = ngày làm việc không có giờ vào và không có đơn nghỉ đã duyệt; "tạm ứng" = số ngày ghi
# [Tạm Ứng Phép: n ngày] trên đơn nghỉ đã duyệt bắt đầu trong kỳ.
WD_DOCTYPE = "THG Workday Confirmation"
WD_STATUS = {"Chờ xác nhận": "pending", "Đã xác nhận": "confirmed", "Báo sai": "disputed"}
WD_STATUS_VALUE = {v: k for k, v in WD_STATUS.items()}
WD_FIELDS = ["name", "employee", "employee_name", "department", "period_start", "period_end", "status", "published_by",
             "published_on", "responded_on", "standard_days", "worked_days", "leave_days", "paid_leave_days",
             "unpaid_leave_days", "absent_days", "advance_days", "lunch_count", "lunch_amount", "note", "reply", "review", "reviewed_on"]
WD_REVIEW = {"Xác nhận": "accepted", "Từ chối": "rejected"}


def _wd_period(month):
    """"YYYY-MM" → (ngày 25 tháng trước, ngày 24 tháng này)."""
    try:
        end = datetime.strptime(f"{month}-24", "%Y-%m-%d").date()
    except (TypeError, ValueError):
        frappe.throw(_("Kỳ lương không hợp lệ"))
    return str(getdate(add_days(add_months(end, -1), 1))), str(end)


def _wd_can_publish():
    return "attendance.company" in _perms() or "accounts" in _roles()


def _public_holidays(employees, start, end):
    """{employee: {ngày lễ}} trong Holiday List, bỏ các dòng nghỉ hằng tuần (weekly_off) như thứ Bảy, Chủ nhật."""
    info = frappe.get_all("Employee", filters={"name": ["in", employees]}, fields=["name", "holiday_list", "company"],
                          limit_page_length=0)
    lists = {e.name: e.holiday_list or (frappe.get_cached_value("Company", e.company, "default_holiday_list") if e.company else None)
             for e in info}
    rows = frappe.get_all("Holiday", fields=["parent", "holiday_date"], limit_page_length=0,
                          filters={"parent": ["in", [x for x in set(lists.values()) if x] or [""]],
                                   "holiday_date": ["between", [start, end]], "weekly_off": 0})
    by_list = {}
    for r in rows:
        by_list.setdefault(r.parent, set()).add(str(r.holiday_date))
    return {emp: by_list.get(hl, set()) for emp, hl in lists.items()}


def _wd_summaries(employees, start, end):
    """{employee: số liệu của kỳ} từ bảng công (_rows_by_employee), đơn nghỉ đã duyệt và thứ Bảy nửa công."""
    lwp = {n for n, r in _leave_roles().items() if r == "lwp"}
    advance = {}
    for la in frappe.get_all("Leave Application", fields=["employee", "description"], limit_page_length=0,
                             filters={"employee": ["in", employees], "status": "Approved", "docstatus": 1,
                                      "from_date": ["between", [start, end]]}):
        advance[la.employee] = advance.get(la.employee, 0) + flt(_parse_leave_tags(la.description)[1].get("advanceDays"))
    # Thứ Bảy: nửa công, trừ ngày lễ; đơn nghỉ cả ngày đã duyệt phủ thứ Bảy thì nửa công đó là ngày nghỉ.
    public = _public_holidays(employees, start, end)
    sat_leave = {}
    for la in frappe.get_all("Leave Application", fields=["employee", "from_date", "to_date", "leave_type", "half_day"],
                             limit_page_length=0,
                             filters={"employee": ["in", employees], "status": "Approved", "docstatus": 1,
                                      "from_date": ["<=", end], "to_date": [">=", start]}):
        d, last = max(getdate(la.from_date), getdate(start)), min(getdate(la.to_date), getdate(end))
        while d <= last:
            if d.weekday() == 5 and not (la.half_day and la.from_date == la.to_date):
                sat_leave[(la.employee, str(d))] = la.leave_type
            d = getdate(add_days(d, 1))
    saturdays = []
    d = getdate(start)
    while d <= getdate(end):
        if d.weekday() == 5:
            saturdays.append(str(d))
        d = getdate(add_days(d, 1))
    out = {}
    for emp, rows in _rows_by_employee(employees, start, end).items():
        s = {"standard": 0.0, "worked": 0.0, "paid": 0.0, "unpaid": 0.0, "absent": 0.0, "details": []}
        for r in sorted(rows, key=lambda x: x["date"]):
            s["standard"] += 1
            st = r["status"]
            off = 1 if st == "leave" else 0.5 if st.startswith("half") else 0
            if off:
                unpaid = r.get("leaveType") in lwp
                s["unpaid" if unpaid else "paid"] += off
                s["worked"] += 1 - off
                s["details"].append({"date": r["date"], "days": off, "type": r.get("leaveType") or "", "kind": "unpaid" if unpaid else "paid"})
            elif st == "absent":
                s["absent"] += 1
                s["details"].append({"date": r["date"], "days": 1, "type": "", "kind": "absent"})
            else:
                s["worked"] += 1  # đi làm, đi muộn, về sớm, thiếu giờ ra, làm từ xa, công tác
        for ds in saturdays:
            if ds in public.get(emp, set()):
                continue
            s["standard"] += 0.5
            lt = sat_leave.get((emp, ds))
            if lt:
                unpaid = lt in lwp
                s["unpaid" if unpaid else "paid"] += 0.5
                s["details"].append({"date": ds, "days": 0.5, "type": lt, "kind": "unpaid" if unpaid else "paid"})
            else:
                s["worked"] += 0.5
        s["details"].sort(key=lambda x: x["date"])
        s["advance"] = advance.get(emp, 0)
        out[emp] = s
    return out


def _wd_out(d, full=False):
    out = {
        "id": d.name, "employee": {"id": d.employee, "name": d.employee_name, "department": (d.department or "").rsplit(" - ", 1)[0]},
        "from": _d(d.period_start), "to": _d(d.period_end), "status": WD_STATUS.get(d.status, "pending"),
        "publishedOn": _iso(d.published_on), "respondedOn": _iso(d.responded_on) if d.responded_on else None,
        "standard": flt(d.standard_days), "worked": flt(d.worked_days), "leave": flt(d.leave_days),
        "paidLeave": flt(d.paid_leave_days), "unpaidLeave": flt(d.unpaid_leave_days), "absent": flt(d.absent_days),
        "advance": flt(d.advance_days), "lunchCount": cint(d.get("lunch_count")), "lunchAmount": flt(d.get("lunch_amount")),
        "note": d.note or "", "reply": d.get("reply") or "",
        "review": WD_REVIEW.get(d.get("review")), "reviewedOn": _iso(d.reviewed_on) if d.get("reviewed_on") else None,
    }
    if full:
        out["details"] = frappe.parse_json(d.leave_details) if d.get("leave_details") else []
        # Ba loại nghỉ đặc biệt có dòng riêng trong bảng Tổng hợp (theo bảng chuẩn của Phòng Nhân sự, 24/12/2026). Tính từ
        # chi tiết ngày nghỉ khi đọc phiếu nên phiếu đã phát hành không cần tổng hợp lại; paidLeave vẫn gồm cả ba loại.
        roles = _leave_roles()
        special = {"sick": 0.0, "maternity": 0.0, "personal": 0.0}
        for x in out["details"]:
            role = roles.get(x.get("type")) if x.get("kind") == "paid" else None
            if role in special:
                special[role] += flt(x.get("days"))
        out["special"] = special
        out["mine"] = d.employee == _employee(required=False)
        out["canRespond"] = out["mine"] and out["status"] == "pending"
        # Mỗi phiếu chỉ báo sai một lần (người dùng chốt 25/12/2026): Phòng Nhân sự đã xử lý thì chỉ còn Xác nhận đúng.
        out["canDispute"] = out["canRespond"] and not out["review"]
        out["canReview"] = _wd_can_publish() and not out["mine"] and out["status"] == "disputed"
    return out


def _wd_notify(users, subject, name, body=""):
    from frappe.desk.doctype.notification_log.notification_log import enqueue_create_notification

    users = [u for u in set(users) if u and u != frappe.session.user]
    if users:
        enqueue_create_notification(users, {"type": "Alert", "document_type": WD_DOCTYPE, "document_name": name,
                                            "subject": subject, "email_content": body})


@frappe.whitelist()
def list_workdays():
    """Phiếu xác nhận ngày công của người đang đăng nhập, kỳ mới nhất trước."""
    me = _employee()
    return [_wd_out(d) for d in frappe.get_all(WD_DOCTYPE, filters={"employee": me}, fields=WD_FIELDS,
                                                order_by="period_end desc", limit=24)]


def _wd_get(name):
    d = frappe.get_doc(WD_DOCTYPE, name)
    if d.employee != _employee(required=False) and not _wd_can_publish():
        frappe.throw(_("Không tìm thấy phiếu, hoặc bạn không có quyền xem"), frappe.DoesNotExistError)
    return d


@frappe.whitelist()
def get_workday(name):
    return _wd_out(_wd_get(name), full=True)


@frappe.whitelist()
def respond_workday(name, decision, note=""):
    """Nhân viên xác nhận đúng hoặc báo sai (bắt buộc ghi chú). Báo sai thì người phát hành và Kế toán nhận thông báo."""
    d = _wd_get(name)
    if d.employee != _employee(required=False):
        frappe.throw(_("Chỉ người có phiếu này được xác nhận"))
    if WD_STATUS.get(d.status) != "pending":
        frappe.throw(_("Phiếu này đã được trả lời"))
    note = (note or "").strip()
    if decision == "disputed" and not note:
        frappe.throw(_("Ghi rõ ngày hoặc số nào chưa đúng để Phòng Nhân sự kiểm tra"))
    if decision not in ("confirmed", "disputed"):
        frappe.throw(_("Lựa chọn không hợp lệ"))
    if decision == "disputed" and d.get("review"):
        frappe.throw(_("Phiếu này đã báo sai một lần và Phòng Nhân sự đã xử lý. Bạn chỉ còn xác nhận phiếu."))
    # Xác nhận đúng thì giữ nội dung báo sai trước đó (nếu có), để lý do từ chối bên dưới vẫn có ngữ cảnh.
    d.db_set({"status": WD_STATUS_VALUE[decision], "responded_on": now_datetime(), **({"note": note} if decision == "disputed" else {})})
    if decision == "disputed":
        users = {d.published_by} | _perm_users("attendance.company") | set(_role_users(ACCOUNTS_ROLES))
        _wd_notify(users, f"{d.employee_name} báo sai phiếu ngày công kỳ {str(d.period_end)[5:7]}/{str(d.period_end)[:4]}", d.name, note)
    return _wd_out(d, full=True)


@frappe.whitelist()
def list_workday_periods():
    """Các kỳ đã phát hành (12 kỳ gần nhất) kèm số phiếu theo trạng thái, và kỳ gần nhất đã kết thúc để phát hành."""
    if not _wd_can_publish():
        frappe.throw(_("Bạn không có quyền làm việc này"), frappe.PermissionError)
    rows = frappe.db.sql(f"""select period_end, status, count(*) n from `tab{WD_DOCTYPE}`
                             group by period_end, status order by period_end desc""", as_dict=True)
    periods = {}
    for r in rows:
        month = str(r.period_end)[:7]
        p = periods.setdefault(month, {"month": month, "pending": 0, "confirmed": 0, "disputed": 0})
        p[WD_STATUS.get(r.status, "pending")] += r.n
    today = getdate(nowdate())
    latest = today if today.day > 24 else getdate(add_months(today, -1))
    # Kỳ đang chạy: phiếu tự phát hành ngày 25 của tháng kết thúc kỳ.
    running = getdate(add_months(today, 1)) if today.day > 24 else today
    return {"periods": list(periods.values())[:12], "latestClosed": str(latest)[:7], "nextPublish": f"{str(running)[:7]}-25"}


@frappe.whitelist()
def get_workday_period(month):
    """Mọi phiếu của một kỳ cho người phát hành: báo sai trước, rồi chờ xác nhận, rồi đã xác nhận."""
    if not _wd_can_publish():
        frappe.throw(_("Bạn không có quyền làm việc này"), frappe.PermissionError)
    start, end = _wd_period(month)
    order = {"disputed": 0, "pending": 1, "confirmed": 2}
    rows = [_wd_out(d) for d in frappe.get_all(WD_DOCTYPE, filters={"period_end": end}, fields=WD_FIELDS, limit_page_length=0)]
    rows.sort(key=lambda r: (order[r["status"]], r["employee"]["name"]))
    return {"month": month, "from": start, "to": end, "rows": rows}


@frappe.whitelist(methods=["POST"])
def review_workday(name, decision, reply=""):
    """Phòng Nhân sự giải quyết phiếu bị báo sai (người dùng chốt 25/12/2026). Cả hai cách đều đưa phiếu về Chờ xác nhận:
    - accepted: nhân viên báo đúng. Phiếu tính lại từ chấm công, đơn đã duyệt và suất ăn.
    - rejected: số liệu giữ nguyên, bắt buộc lý do. Nhân viên đọc lý do trong thông báo và trên phiếu.
    Phát hành cả kỳ do job tự chạy (auto_publish_workdays), không có nút trên app."""
    d = _wd_get(name)
    if not _wd_can_publish() or d.employee == _employee(required=False):
        frappe.throw(_("Bạn không có quyền làm việc này"), frappe.PermissionError)
    if decision not in ("accepted", "rejected"):
        frappe.throw(_("Lựa chọn không hợp lệ"))
    if WD_STATUS.get(d.status) != "disputed":
        frappe.throw(_("Phiếu này đã được xử lý"))
    month = str(d.period_end)[:7]
    if decision == "accepted":
        _wd_publish(month, d.employee, frappe.session.user)
    else:
        reply = (reply or "").strip()[:500]
        if not reply:
            frappe.throw(_("Nhập lý do từ chối để nhân viên biết vì sao phiếu giữ nguyên"))
        d.db_set({"status": WD_STATUS_VALUE["pending"], "reply": reply, "review": "Từ chối", "reviewed_on": now_datetime()})
        _wd_notify([frappe.db.get_value("Employee", d.employee, "user_id")],
                   f"Phòng Nhân sự từ chối báo sai phiếu ngày công kỳ {month[5:7]}/{month[:4]}", d.name, f"Lý do: {reply}")
    return _wd_out(_wd_get(name), full=True)


def auto_publish_workdays():
    """Job hằng ngày (hooks.py): từ ngày 25, phát hành phiếu của kỳ vừa kết thúc cho người chưa có phiếu (gồm cả người
    mới vào làm trong kỳ). Chạy lại nhiều lần không tạo trùng."""
    if not frappe.db.table_exists(WD_DOCTYPE):
        return
    today = getdate(nowdate())
    if today.day <= 24:
        return
    _wd_publish(str(today)[:7])


def _wd_same(old, values):
    """Số liệu tính lại có y hệt phiếu cũ không (so cả từng ngày nghỉ)."""
    nums = ("standard_days", "worked_days", "paid_leave_days", "unpaid_leave_days", "absent_days", "advance_days", "lunch_count")
    return (all(flt(old.get(k)) == flt(values[k]) for k in nums)
            and json.loads(old.get("leave_details") or "[]") == json.loads(values["leave_details"]))


def _wd_publish(month, employee=None, by=None):
    """employee: tính lại phiếu bị báo sai của một người; không có thì phát hành cả kỳ cho người chưa có phiếu."""
    start, end = _wd_period(month)
    if getdate(end) >= getdate(nowdate()):
        frappe.throw(_("Kỳ này chưa kết thúc. Phát hành được từ ngày 25."))
    if employee:
        employees = [employee]
    else:
        employees = frappe.get_all("Employee", filters={"status": "Active"}, pluck="name", limit_page_length=0)
        skip = _untracked(employees)
        employees = [e for e in employees if e not in skip]
        have = set(frappe.get_all(WD_DOCTYPE, filters={"period_end": end}, pluck="employee", limit_page_length=0))
        employees = [e for e in employees if e not in have]
    summaries = _wd_summaries(employees, start, end) if employees else {}
    lunches = _lunch_count(employees, start, end) if employees else {}
    created = 0
    label = f"{month[5:7]}/{month[:4]}"
    for emp, s in summaries.items():
        values = {
            "period_start": start, "period_end": end, "status": WD_STATUS_VALUE["pending"],
            "published_by": by, "published_on": now_datetime(),
            "standard_days": s["standard"], "worked_days": s["worked"], "leave_days": s["paid"] + s["unpaid"] + s["absent"],
            "paid_leave_days": s["paid"], "unpaid_leave_days": s["unpaid"], "absent_days": s["absent"],
            "advance_days": s["advance"], "leave_details": json.dumps(s["details"], ensure_ascii=False),
            "lunch_count": lunches.get(emp, 0), "lunch_amount": lunches.get(emp, 0) * LUNCH_EMPLOYEE,
        }
        name = frappe.db.get_value(WD_DOCTYPE, {"employee": emp, "period_end": end})
        if name:
            old = frappe.get_doc(WD_DOCTYPE, name)
            if employee and _wd_same(old, values):
                # Xác nhận báo sai mà dữ liệu gốc chưa sửa: gửi lại đúng phiếu cũ thì nhân viên lại phải báo sai lần nữa.
                frappe.throw(_("Tính lại vẫn ra số cũ nên phiếu chưa gửi lại. Sửa chấm công, đơn nghỉ hoặc suất ăn trước, "
                               "hoặc Từ chối kèm lý do."))
            values.update({"reply": "", "review": "Xác nhận", "reviewed_on": now_datetime()})
            frappe.db.set_value(WD_DOCTYPE, name, values)
        else:
            name = frappe.get_doc({"doctype": WD_DOCTYPE, "employee": emp, **values}).insert(ignore_permissions=True).name
        created += 1
        try:
            _lunch_salary(emp, end, lunches.get(emp, 0) * LUNCH_EMPLOYEE)
        except Exception:
            frappe.log_error(title=f"THG: ghi tiền ăn trưa {emp} {end}")
        user = frappe.db.get_value("Employee", emp, "user_id")
        if by and employee:
            _wd_notify([user], f"Phiếu ngày công kỳ {label} đã được tính lại", name,
                       "Việc tiếp theo: kiểm tra và xác nhận lại ngày công")
        else:
            _wd_notify([user], f"Phiếu ngày công kỳ {label} đã có", name, "Việc tiếp theo: kiểm tra và xác nhận ngày công")
    return {"count": created}


# ---------------------------------------------------------------- trang chủ
@frappe.whitelist()
def get_home():
    balances = get_leave_balances()
    counted = [b for b in balances if b["allocated"] is not None]
    annual = next((b for b in counted if b.get("role") == "annual"), None)
    others = [b for b in counted if b is not annual]
    mine = list_my_requests()
    today = nowdate()
    # Sắp nghỉ: kỳ nghỉ đã duyệt gần nhất. Đơn còn chờ duyệt không lên Trang chủ (22/12/2026), xem ở tab Đơn từ.
    upcoming = sorted(
        [r for r in mine if r["kind"] == "leave" and r["status"] == "approved" and (r["fields"].get("from") or "") >= today],
        key=lambda r: r["fields"]["from"],
    )
    att = get_attendance()
    roles = _roles()
    appraisal = get_appraisal()
    unread = get_notification_count()["unread"]
    issues = list_issues()
    late = {k: v for k, v in get_late_allowance().items() if k != "days"}
    res_todo = list_resignations()["todo"] if RESIGNATION_ENABLED and roles != ["employee"] else []
    return {
        "late": late,
        "annual": annual and {**{k: annual[k] for k in ("name", "remaining", "allocated", "used", "pending")}, "quota": annual.get("quota", ANNUAL_QUOTA),
                              # Đã tạm ứng (23/12/2026): phép đã dùng/chờ duyệt vượt số tích lũy, tức phép tháng sau ứng
                              # trước, chưa bù. Tối đa ADVANCE_MAX, làm tròn 0,5: chỉ 0, 0,5 hoặc 1.
                              "advanced": min(ADVANCE_MAX, round(max(0, annual["used"] + annual["pending"] - annual["allocated"]) * 2) / 2)},
        "compOff": others[0] if others else None,
        "today": next((a for a in att if a["date"] == today), None),
        "attendanceTracked": _employee() not in _untracked([_employee()]),
        "upcomingLeave": upcoming[0] if upcoming else None,
        "approvalsPending": len(list_approvals()["pending"]) if _decides_requests(roles) or "attendance.company" in _perms() else 0,
        # Đề nghị chờ người có quyền requisitions.decide (Ban Giám đốc, 24/12/2026) duyệt.
        "requisitionsPending": frappe.db.count("Job Requisition", {"status": ["in", ["Pending", "On Hold"]]}) if "requisitions.decide" in _perms() else 0,
        # Phòng Nhân sự: hồ sơ chờ sàng lọc, chờ mời phỏng vấn, chờ gửi thư từ chối. Ban Giám đốc: hồ sơ chờ duyệt (25/12/2026).
        "applicantsNew": len(frappe.get_all("Job Applicant", filters={"thg_stage": ["in", ["new", "approved", "declined"]]},
                                            or_filters=APP_OR_FILTERS, pluck="name")) if "applicants.manage" in _perms() else 0,
        "applicantsToDecide": len(frappe.get_all("Job Applicant", filters={"thg_stage": "reviewed"},
                                                 or_filters=APP_OR_FILTERS, pluck="name")) if "applicants.decide" in _perms() else 0,
        "applicantsToReview": sum(1 for a in list_applicants() if a["canReview"]) if "manager" in roles else 0,
        "feedbackPending": len(appraisal["tasks"]),
        "resignationsPending": sum(1 for r in res_todo if r["canDecide"]),
        # Việc sau khi duyệt (15/12/2026): mục bàn giao nghỉ việc người này phải kiểm, đề nghị tuyển dụng chờ đăng tin.
        "clearanceMine": sum(r["myClearanceLeft"] for r in res_todo),
        "requisitionsUnposted": sum(1 for r in list_requisitions()["processed"] if r["status"] == "approved" and not r.get("jobId"))
                                if "jobs.manage" in _perms() else 0,
        # Phỏng vấn nghỉ việc: Phòng Nhân sự cần hẹn lịch; người nghỉ chưa điền phiếu khảo sát.
        "exitToSchedule": 0 if not RESIGNATION_ENABLED else frappe.db.count(RES_DOCTYPE, {"status": RES_STATUS_VALUE["approved"], "exit_status": EXIT_STATUS_VALUE["todo"],
                                                        "employee": ["!=", _employee(required=False) or ""]}) if "hr" in roles else 0,
        # Phiếu xác nhận ngày công: nhân viên chưa trả lời; người phát hành xem phiếu bị báo sai.
        # Chưa migrate doctype mới thì không đếm, để Trang chủ không lỗi.
        "workdaysPending": frappe.db.count(WD_DOCTYPE, {"employee": _employee(required=False) or "", "status": WD_STATUS_VALUE["pending"]})
                           if frappe.db.table_exists(WD_DOCTYPE) else 0,
        "workdaysDisputed": frappe.db.count(WD_DOCTYPE, {"status": WD_STATUS_VALUE["disputed"]})
                            if frappe.db.table_exists(WD_DOCTYPE) and _wd_can_publish() else 0,
        # Cơm trưa hôm nay của tôi (Trang chủ): có ăn không, đã chốt chưa, vì sao không ăn.
        # Cơm trưa hôm nay (cuối tuần chỉ khi đã đăng ký). Qua 10:20 vẫn hiện hôm nay ở trạng thái đã chốt; không chuyển sang ngày mai.
        "lunchToday": _lunch_today(_employee()) if frappe.db.table_exists(LUNCH_DOCTYPE) and _employee() else None,
        "latestIssue": issues[0] if issues else None,
        "latestJobs": list_jobs()[:2] if _can_see_jobs(roles) else [],
        "unread": unread,
    }


# ---------------------------------------------------------------- đánh giá
# Trường Rating của Frappe lưu giá trị 0–1; app dùng thang 1–5 sao.
def _stars(v):
    return round(flt(v) * 5) if v is not None else None


# Rà soát 15/12/2026: app chỉ hiện phần hai phía cùng có và nối với nhau. Mục tiêu dùng doctype Goal của Frappe HR, đủ
# hai phía (người dùng chốt cùng ngày): trưởng bộ phận (hoặc Phòng Nhân sự) giao, sửa, xóa mục tiêu theo KRA của mẫu
# đánh giá; nhân viên và trưởng bộ phận cập nhật tiến độ; điểm mục tiêu là Appraisal.total_score do Frappe tính.
# Employee Performance Feedback chỉ chấm Rating Criteria, không chấm KRA.
def _template(name):
    t = frappe.get_doc("Appraisal Template", name)
    return {
        "title": t.template_title or t.name,
        "kras": [{"title": k.key_result_area, "weight": flt(k.per_weightage)} for k in t.goals],
        "criteria": [{"title": c.criteria, "weight": flt(c.per_weightage)} for c in t.rating_criteria],
    }


GOAL_FIELDS = ["name", "goal_name", "kra", "progress", "start_date", "end_date", "description", "employee", "appraisal_cycle"]


def _goal_out(g):
    return {"id": g.name, "title": g.goal_name, "kra": g.kra or "", "progress": flt(g.progress),
            "from": _d(g.start_date), "to": _d(g.end_date), "description": frappe.utils.strip_html(g.description or "")}


def _goals(employee, cycle):
    """Mục tiêu (lá, không tính mục tiêu nhóm) của một người trong một kỳ, cũ trước."""
    return [_goal_out(g) for g in frappe.get_all("Goal", fields=GOAL_FIELDS, order_by="creation asc", limit_page_length=0,
                                                 filters={"employee": employee, "appraisal_cycle": cycle, "is_group": 0})]


def _appraisal_kras(appraisal, template=None):
    """Trọng số KRA của riêng phiếu Appraisal này (bảng appraisal_kra, tổng 100%; trưởng bộ phận chỉnh khi giao mục tiêu,
    người dùng chốt 15/12/2026). Phiếu chưa có bảng KRA thì lấy trọng số của mẫu."""
    rows = frappe.get_all("Appraisal KRA", filters={"parent": appraisal, "parenttype": "Appraisal", "parentfield": "appraisal_kra"},
                          fields=["kra", "per_weightage"], order_by="idx asc")
    if rows:
        return [{"title": r.kra, "weight": flt(r.per_weightage)} for r in rows]
    return _template(template)["kras"] if template else []


def _open_appraisal(employee):
    """Phiếu Appraisal của người này trong kỳ đang mở (In Progress), hoặc None."""
    cycles = frappe.get_all("Appraisal Cycle", filters={"status": "In Progress"}, pluck="name")
    return frappe.db.get_value("Appraisal", {"employee": employee, "appraisal_cycle": ["in", cycles or [""]], "docstatus": 0},
                               ["name", "appraisal_template", "appraisal_cycle", "total_score"], as_dict=True,
                               order_by="creation desc")


def _can_manage_goals(employee):
    """Trưởng bộ phận trực tiếp (Reports To) hoặc Phòng Nhân sự; không tự giao mục tiêu cho mình."""
    me = _employee(required=False)
    if not me or employee == me:
        return False
    return "hr" in _roles() or frappe.db.get_value("Employee", employee, "reports_to") == me


def _refresh_goal_score(appraisal):
    """Tính lại điểm mục tiêu trên Appraisal sau khi đổi mục tiêu. Frappe HR thường tự làm khi lưu Goal (kỳ chọn
    Automated Based on Goal Progress); gọi lại để chắc, bỏ qua nếu bản Frappe HR không có hàm này."""
    try:
        a = frappe.get_doc("Appraisal", appraisal)
        if hasattr(a, "set_goal_score"):
            a.set_goal_score(update=True)
    except Exception:
        frappe.log_error(title="THG: tính lại điểm mục tiêu")


def _weighted(criteria, ratings):
    total = weight = 0
    for c in criteria:
        r = ratings.get(c["title"])
        if r:
            total += c["weight"] / 100 * r
            weight += c["weight"]
    return total / (weight / 100) if weight else None


@frappe.whitelist()
def get_appraisal():
    me = _employee()
    name = frappe.db.get_value("Appraisal", {"employee": me, "docstatus": ["<", 2]}, "name", order_by="creation desc")
    mine = None
    if name:
        a = frappe.get_doc("Appraisal", name)
        cycle = frappe.get_doc("Appraisal Cycle", a.appraisal_cycle)
        tpl = _template(a.appraisal_template)
        self_ratings = {r.criteria: _stars(r.rating) for r in a.self_ratings} or None
        feedback = []
        for fb in frappe.get_all("Employee Performance Feedback", filters={"appraisal": a.name, "docstatus": 1},
                                 fields=["name", "feedback", "modified"]):
            rows = frappe.get_all("Employee Feedback Rating", filters={"parent": fb.name}, fields=["criteria", "rating"])
            # Không trả tên người nhận xét (phương án mặc định, chờ THG xác nhận chính sách).
            feedback.append({"ratings": {r.criteria: _stars(r.rating) for r in rows},
                             "comment": frappe.utils.strip_html(fb.feedback or ""), "at": _iso(fb.modified)})
        fb_avg = sum(_weighted(tpl["criteria"], f["ratings"]) or 0 for f in feedback) / len(feedback) if feedback else None
        mine = {
            "id": a.name, "cycle": cycle.cycle_name,
            "period": {"from": _d(cycle.start_date), "to": _d(cycle.end_date)},
            "template": tpl, "status": "open" if cycle.status == "In Progress" else "closed",
            "kras": _appraisal_kras(a.name, a.appraisal_template),
            "goals": _goals(me, a.appraisal_cycle), "canUpdateProgress": cycle.status == "In Progress" and a.docstatus == 0,
            "goalScore": flt(a.total_score) if a.total_score else None,
            "selfRatings": self_ratings, "selfReflection": frappe.utils.strip_html(a.reflections or ""),
            "feedbackReceived": feedback,
            "selfScore": _weighted(tpl["criteria"], self_ratings) if self_ratings else None,
            "feedbackAvg": fb_avg,
            # Điểm tổng do Frappe HR tính theo công thức của kỳ (Appraisal.final_score). App không tự tính lại.
            "finalScore": flt(a.get("final_score")) if a.get("final_score") else None,
        }

    # Phiếu cần nhận xét: Appraisal đang mở của nhân viên cấp dưới mà tôi chưa gửi nhận xét. Danh sách hiện ở
    # Quản lý → Đánh giá (22/12/2026), màn phiếu (get_feedback_task) và số trên Trang chủ cùng lấy từ đây.
    # Chỉ đếm cấp dưới đang làm, cho khớp nhóm "Cần nhận xét" của get_team_appraisals; phiếu đã gửi giữ cả người đã nghỉ.
    reportees = frappe.get_all("Employee", filters={"reports_to": me}, fields=["name", "status"]) if me else []
    active = {e.name for e in reportees if e.status == "Active"}
    tasks, done = [], []
    for a in frappe.get_all("Appraisal", filters={"docstatus": 0, "employee": ["in", [e.name for e in reportees] or [""]]},
            fields=["name", "employee", "employee_name", "appraisal_cycle", "appraisal_template"]):
        cycle = frappe.db.get_value("Appraisal Cycle", a.appraisal_cycle, ["cycle_name", "end_date", "status"], as_dict=True)
        if cycle.status != "In Progress":
            continue
        emp = frappe.db.get_value("Employee", a.employee, ["designation", "department"], as_dict=True)
        task = {"id": a.name, "cycle": cycle.cycle_name, "dueDate": _d(cycle.end_date),
                "employee": {"id": a.employee, "name": a.employee_name, **emp}, "template": _template(a.appraisal_template)}
        fb = frappe.db.get_value("Employee Performance Feedback", {"appraisal": a.name, "reviewer": me, "docstatus": 1},
                                 ["name", "feedback", "modified"], as_dict=True)
        if fb:
            rows = frappe.get_all("Employee Feedback Rating", filters={"parent": fb.name}, fields=["criteria", "rating"])
            ratings = {r.criteria: _stars(r.rating) for r in rows}
            done.append({**task, "status": "submitted", "ratings": ratings, "comment": frappe.utils.strip_html(fb.feedback or ""),
                         "submittedAt": _iso(fb.modified), "score": _weighted(task["template"]["criteria"], ratings)})
        elif a.employee in active:
            tasks.append({**task, "status": "pending"})
    return {"mine": mine, "tasks": tasks, "done": done}


@frappe.whitelist()
def get_team_appraisals():
    """Trưởng bộ phận xem nhóm trong các kỳ đang mở: mẫu đánh giá theo cấp bậc (Appraisal Template gán cho
    từng người), đã tự đánh giá chưa, và nhận xét của chính mình."""
    _require("manager")
    me = _employee()
    team = frappe.get_all("Employee", filters={"reports_to": me, "status": "Active"},
                          fields=["name", "employee_name", "designation", "department"])
    open_cycles = frappe.get_all("Appraisal Cycle", filters={"status": "In Progress"}, pluck="name")
    members = []
    for e in team:
        base = {"id": e.name, "name": e.employee_name, "designation": e.designation or "", "department": e.department}
        a = frappe.db.get_value("Appraisal", {"employee": e.name, "appraisal_cycle": ["in", open_cycles or [""]],
                                              "docstatus": ["<", 2]},
                                ["name", "appraisal_template", "appraisal_cycle"], as_dict=True, order_by="creation desc")
        if not a:
            members.append({"employee": base, "inCycle": False, "template": None, "cycle": None, "dueDate": None,
                            "selfDone": False, "feedback": None})
            continue
        cycle = frappe.db.get_value("Appraisal Cycle", a.appraisal_cycle, ["cycle_name", "end_date"], as_dict=True)
        tpl = _template(a.appraisal_template)
        fb = frappe.db.get_value("Employee Performance Feedback", {"appraisal": a.name, "reviewer": me, "docstatus": 1},
                                 ["name", "modified"], as_dict=True)
        score = None
        if fb:
            rows = frappe.get_all("Employee Feedback Rating", filters={"parent": fb.name}, fields=["criteria", "rating"])
            score = _weighted(tpl["criteria"], {r.criteria: _stars(r.rating) for r in rows})
        members.append({
            "employee": base, "inCycle": True,
            # Tên cấp bậc = tên mẫu (THG đặt tên mẫu theo cấp, ví dụ "Mẫu đánh giá Team Lead").
            "template": {"title": tpl["title"], "level": tpl["title"].replace("Mẫu đánh giá", "").strip()},
            "cycle": cycle.cycle_name, "dueDate": _d(cycle.end_date),
            "goalCount": frappe.db.count("Goal", {"employee": e.name, "appraisal_cycle": a.appraisal_cycle, "is_group": 0}),
            # Tự đánh giá lưu ở bảng con self_ratings của Appraisal (cùng doctype con Employee Feedback Rating).
            "selfDone": bool(frappe.db.count("Employee Feedback Rating",
                                             {"parent": a.name, "parenttype": "Appraisal", "parentfield": "self_ratings"})),
            "feedback": {"taskId": a.name, "status": "submitted" if fb else "pending", "score": score,
                         "submittedAt": _iso(fb.modified) if fb else None},
        })
    # Phiếu đã gửi cho người đã nghỉ việc trong kỳ đang mở: trước 22/12/2026 chỉ tra được ở Cá nhân → Đánh giá,
    # nay đưa vào nhóm "Đã nhận xét" để Quản lý là nơi tra cứu duy nhất. Mở thẳng phiếu, không mở trang mục tiêu.
    for t in get_appraisal()["done"]:
        if any(m["feedback"] and m["feedback"]["taskId"] == t["id"] for m in members):
            continue
        tpl = t["template"]
        members.append({
            "employee": {k: t["employee"].get(k) for k in ("id", "name", "designation", "department")}, "inCycle": True, "left": True,
            "template": {"title": tpl["title"], "level": tpl["title"].replace("Mẫu đánh giá", "").strip()},
            "cycle": t["cycle"], "dueDate": t["dueDate"], "goalCount": 0, "selfDone": False,
            "feedback": {"taskId": t["id"], "status": "submitted", "score": t["score"], "submittedAt": t["submittedAt"]},
        })
    return {"members": members}


@frappe.whitelist()
def get_member_appraisal(employee):
    """Trưởng bộ phận (hoặc Phòng Nhân sự) xem một người trong kỳ đang mở: mẫu, mục tiêu theo KRA, điểm mục tiêu,
    đã tự đánh giá chưa, phiếu nhận xét của mình."""
    if not _can_manage_goals(employee):
        frappe.throw(_("Bạn không quản lý nhân viên này"), frappe.PermissionError)
    e = frappe.db.get_value("Employee", employee, ["name", "employee_name", "designation", "department"], as_dict=True)
    out = {"employee": {"id": e.name, "name": e.employee_name, "designation": e.designation or "",
                        "department": (e.department or "").rsplit(" - ", 1)[0]}, "inCycle": False}
    a = _open_appraisal(employee)
    if not a:
        return out
    cycle = frappe.db.get_value("Appraisal Cycle", a.appraisal_cycle, ["cycle_name", "start_date", "end_date"], as_dict=True)
    tpl = _template(a.appraisal_template)
    fb = frappe.db.get_value("Employee Performance Feedback",
                             {"appraisal": a.name, "reviewer": _employee(required=False), "docstatus": 1}, "name")
    out.update({
        "inCycle": True, "appraisal": a.name, "cycle": cycle.cycle_name,
        "period": {"from": _d(cycle.start_date), "to": _d(cycle.end_date)},
        "template": {"title": tpl["title"], "kras": _appraisal_kras(a.name, a.appraisal_template)},
        "goals": _goals(employee, a.appraisal_cycle), "goalScore": flt(a.total_score) if a.total_score else None,
        "selfDone": bool(frappe.db.count("Employee Feedback Rating",
                                         {"parent": a.name, "parenttype": "Appraisal", "parentfield": "self_ratings"})),
        "feedback": {"taskId": a.name, "status": "submitted" if fb else "pending"},
    })
    return out


@frappe.whitelist()
def save_goal(fields):
    """Giao (id trống) hoặc sửa một mục tiêu: tên, KRA (phải có trong mẫu đánh giá của người đó), mô tả, thời gian
    (mặc định theo kỳ). Chỉ trưởng bộ phận trực tiếp hoặc Phòng Nhân sự, khi kỳ đang mở."""
    f = frappe.parse_json(fields)
    employee = frappe.db.get_value("Goal", f["id"], "employee") if f.get("id") else f.get("employee")
    if not employee or not _can_manage_goals(employee):
        frappe.throw(_("Bạn không quản lý nhân viên này"), frappe.PermissionError)
    a = _open_appraisal(employee)
    if not a:
        frappe.throw(_("Nhân viên này chưa có kỳ đánh giá đang mở"))
    title = (f.get("title") or "").strip()
    if not title:
        frappe.throw(_("Nhập tên mục tiêu"))
    kras = [k["title"] for k in _appraisal_kras(a.name, a.appraisal_template)]
    if f.get("kra") not in kras:
        frappe.throw(_("Chọn KRA có trong mẫu đánh giá của nhân viên"))
    cycle = frappe.db.get_value("Appraisal Cycle", a.appraisal_cycle, ["start_date", "end_date"], as_dict=True)
    start, end = f.get("from") or str(cycle.start_date), f.get("to") or str(cycle.end_date)
    if getdate(end) < getdate(start):
        frappe.throw(_("Ngày kết thúc phải sau ngày bắt đầu"))
    values = {"goal_name": title[:140], "kra": f["kra"], "description": (f.get("description") or "").strip(),
              "start_date": start, "end_date": end}
    if f.get("id"):
        g = frappe.get_doc("Goal", f["id"])
        g.update(values)
        g.save(ignore_permissions=True)
    else:
        g = frappe.get_doc({"doctype": "Goal", "employee": employee, "appraisal_cycle": a.appraisal_cycle,
                            "progress": 0, **values}).insert(ignore_permissions=True)
        user = frappe.db.get_value("Employee", employee, "user_id")
        if user and user != frappe.session.user:
            from frappe.desk.doctype.notification_log.notification_log import enqueue_create_notification

            enqueue_create_notification([user], {"type": "Alert", "document_type": "Appraisal", "document_name": a.name,
                                                 "subject": f"Bạn được giao mục tiêu mới: {title[:80]}"})
    _refresh_goal_score(a.name)
    return _goal_out(g)


@frappe.whitelist()
def save_kra_weights(employee, weights):
    """Trưởng bộ phận (hoặc Phòng Nhân sự) đặt % từng KRA cho riêng người này, ghi vào Appraisal → bảng KRA. Tổng phải
    100% (Frappe HR cũng kiểm khi lưu Appraisal); KRA không dùng đặt 0%. Điểm mục tiêu Frappe tính theo % này."""
    if not _can_manage_goals(employee):
        frappe.throw(_("Bạn không quản lý nhân viên này"), frappe.PermissionError)
    a = _open_appraisal(employee)
    if not a:
        frappe.throw(_("Nhân viên này chưa có kỳ đánh giá đang mở"))
    w = {k: flt(v) for k, v in (frappe.parse_json(weights) or {}).items()}
    if any(v < 0 or v > 100 for v in w.values()):
        frappe.throw(_("Mỗi KRA từ 0 đến 100%"))
    if abs(sum(w.values()) - 100) > 0.01:
        frappe.throw(_("Tổng % các KRA phải bằng 100%"))
    doc = frappe.get_doc("Appraisal", a.name)
    if not doc.get("appraisal_kra"):
        frappe.throw(_("Phiếu đánh giá chưa có bảng KRA. Liên hệ Phòng Nhân sự."))
    known = {r.kra for r in doc.appraisal_kra}
    if set(w) - known:
        frappe.throw(_("Có KRA không thuộc phiếu đánh giá của nhân viên"))
    for r in doc.appraisal_kra:
        r.per_weightage = w.get(r.kra, 0)
    doc.save(ignore_permissions=True)
    _refresh_goal_score(a.name)
    return _appraisal_kras(a.name)


def _goal_for_edit(name, progress_only=False):
    g = frappe.get_doc("Goal", name)
    mine = g.employee == _employee(required=False)
    if not (_can_manage_goals(g.employee) or (progress_only and mine)):
        frappe.throw(_("Bạn không có quyền với mục tiêu này"), frappe.PermissionError)
    a = _open_appraisal(g.employee)
    if not a or a.appraisal_cycle != g.appraisal_cycle:
        frappe.throw(_("Kỳ đánh giá của mục tiêu này đã đóng"))
    return g, a


@frappe.whitelist()
def update_goal_progress(name, progress):
    """Nhân viên (mục tiêu của mình) hoặc trưởng bộ phận cập nhật tiến độ 0–100%."""
    g, a = _goal_for_edit(name, progress_only=True)
    p = flt(progress)
    if p < 0 or p > 100:
        frappe.throw(_("Tiến độ từ 0 đến 100%"))
    g.progress = p
    g.save(ignore_permissions=True)
    _refresh_goal_score(a.name)
    return _goal_out(g)


@frappe.whitelist()
def delete_goal(name):
    g, a = _goal_for_edit(name)
    frappe.delete_doc("Goal", g.name, ignore_permissions=True)
    _refresh_goal_score(a.name)
    return {"ok": True}


@frappe.whitelist()
def save_self_appraisal(ratings, reflection=""):
    me = _employee()
    name = frappe.db.get_value("Appraisal", {"employee": me, "docstatus": 0}, "name", order_by="creation desc")
    if not name:
        frappe.throw(_("Không có kỳ đánh giá nào đang mở"))
    a = frappe.get_doc("Appraisal", name)
    ratings = frappe.parse_json(ratings)
    a.set("self_ratings", [])
    tpl = _template(a.appraisal_template)
    for c in tpl["criteria"]:
        a.append("self_ratings", {"criteria": c["title"], "per_weightage": c["weight"], "rating": flt(ratings.get(c["title"])) / 5})
    a.reflections = reflection
    a.save()


@frappe.whitelist()
def get_feedback_task(name):
    data = get_appraisal()
    for t in data["tasks"] + data["done"]:
        if t["id"] == name:
            return t
    frappe.throw(_("Không tìm thấy phiếu nhận xét"), frappe.DoesNotExistError)


@frappe.whitelist()
def submit_feedback(name, ratings, comment):
    if not (comment or "").strip():
        frappe.throw(_("Nhập nhận xét bằng chữ"))
    task = get_feedback_task(name)
    if task["status"] != "pending":
        frappe.throw(_("Phiếu này đã được gửi hoặc kỳ đánh giá đã khóa"))
    ratings = frappe.parse_json(ratings)
    a = frappe.get_doc("Appraisal", name)
    doc = frappe.get_doc({
        "doctype": "Employee Performance Feedback", "employee": a.employee, "reviewer": _employee(),
        "appraisal": a.name, "appraisal_cycle": a.appraisal_cycle, "feedback": comment,
        "feedback_ratings": [{"criteria": c["title"], "per_weightage": c["weight"], "rating": flt(ratings.get(c["title"])) / 5}
                             for c in task["template"]["criteria"]],
    })
    doc.insert()
    doc.submit()


# ---------------------------------------------------------------- bản tin
# Phòng Nhân sự tải PDF bản tin lên; server tách mỗi mục thành một bài. Bản tin tuần soạn sẵn JSON thì
# nhập thẳng content_json. Tuần và khoảng ngày có thể để trống (bản tin hằng ngày).
def _issue_range(d):
    return {"from": _d(d.range_from), "to": _d(d.range_to)} if d.range_from and d.range_to else None


def _issue_summary(d, content):
    sections = content.get("sections", [])
    articles = [a for s in sections for a in s.get("articles", [])]
    return {
        "id": d.name, "title": d.title, "publisher": content.get("publisher", ""), "week": d.week or None,
        "year": d.year or None, "range": _issue_range(d), "publishedOn": _d(d.published_on),
        "summary": content.get("summary", ""), "articleCount": len(articles), "sectionCount": len(sections),
        "lead": articles[0]["title"] if articles else "", "parse": d.parse_mode or "text",
        # Ba bài đầu cho mục "Trong số này" ở thẻ bản tin mới nhất.
        "headlines": [{"id": a.get("id"), "title": a.get("title", ""), "source": a.get("source", "")} for a in articles[:3]],
    }


@frappe.whitelist()
def list_issues():
    out = []
    for d in frappe.get_all("THG Newsletter Issue", filters={"published": 1}, order_by="published_on desc, creation desc",
                            limit=30, fields=["name", "title", "week", "year", "range_from", "range_to", "published_on",
                                              "content_json", "parse_mode"]):
        out.append(_issue_summary(d, frappe.parse_json(d.content_json) or {}))
    return out


@frappe.whitelist()
def get_issue(name):
    d = frappe.get_doc("THG Newsletter Issue", name)
    if not d.published:
        frappe.throw(_("Không tìm thấy số bản tin này"), frappe.DoesNotExistError)
    content = frappe.parse_json(d.content_json) or {}
    return {**content, "id": d.name, "title": d.title, "week": d.week or None, "year": d.year or None,
            "range": _issue_range(d), "publishedOn": _d(d.published_on), "parse": d.parse_mode or "text",
            "pages": frappe.parse_json(d.page_images_json) or None}


@frappe.whitelist()
def create_issue_from_pdf(file_url, title=""):
    _require_perm("news.publish")
    from thg_mobile.utils.pdf_job import parse_job_pdf

    file_doc = frappe.get_doc("File", {"file_url": file_url})
    if not file_doc.file_name.lower().endswith(".pdf"):
        frappe.throw(_("Chỉ nhận file PDF"))
    if cint(file_doc.file_size) > 20 * 1024 * 1024:
        frappe.throw(_("File quá 20 MB. Nén PDF hoặc tách bớt trang."))
    try:
        parsed = parse_job_pdf(file_doc.get_content())
    except Exception as e:
        frappe.throw(_("Không mở được PDF, có thể file hỏng hoặc có mật khẩu ({0})").format(e))

    today = nowdate()
    issue_id = f"ban-tin-{today}-{frappe.generate_hash(length=4)}"
    me = _employee(required=False)
    publisher = (frappe.db.get_value("Employee", me, "department") or "").rsplit(" - ", 1)[0] if me else ""
    articles = [{"id": f"bai-{i}", "tag": "", "title": s["heading"], "source": "", "lede": s.get("text", ""),
                 "points": s.get("items", [])} for i, s in enumerate(parsed.get("sections", []), start=1)]
    fallback = f"Bản tin ngày {getdate(today).strftime('%d/%m/%Y')}"
    # Lưu bản nháp (published = 0). Bài để ở "draft_articles" cho đến khi Phòng Nhân sự xác nhận đăng.
    content = {
        "publisher": publisher, "summary": parsed.get("summary", ""), "classification": "Tài liệu nội bộ",
        "sourcePdf": file_doc.file_name, "numPages": parsed["num_pages"], "sources": [], "sections": [],
        "draft_articles": articles,
    }
    doc = frappe.get_doc({
        "doctype": "THG Newsletter Issue", "issue_id": issue_id,
        "title": (title or "").strip() or parsed.get("title") or fallback,
        "year": getdate(today).year, "published": 0, "source_pdf": file_url,
        "parse_mode": parsed["parse"], "content_json": json.dumps(content, ensure_ascii=False),
    }).insert()
    urls = []
    if parsed["parse"] == "pages":
        for i, img in enumerate(parsed["pages"], start=1):
            f = frappe.get_doc({"doctype": "File", "file_name": f"{doc.name}-trang-{i}.jpg", "content": img,
                                "attached_to_doctype": "THG Newsletter Issue", "attached_to_name": doc.name,
                                "is_private": 1}).insert()
            urls.append(f.file_url)
        doc.db_set("page_images_json", json.dumps(urls))
    return {"id": doc.name, "title": doc.title, "parse": parsed["parse"], "numPages": parsed["num_pages"],
            "articles": articles, "pages": urls or None, "published": False}


def _draft(name):
    _require_perm("news.publish")
    d = frappe.get_doc("THG Newsletter Issue", name)
    if d.published:
        frappe.throw(_("Bản tin này đã đăng"))
    return d


@frappe.whitelist()
def publish_issue(name, title="", exclude=None):
    """Phòng Nhân sự xác nhận sau khi xem trước: sửa tên, bỏ các mục không phải bài, rồi mới đăng."""
    d = _draft(name)
    exclude = set(frappe.parse_json(exclude) or [])
    content = frappe.parse_json(d.content_json) or {}
    articles = [a for a in content.pop("draft_articles", []) if a["id"] not in exclude]
    if d.parse_mode == "text" and not articles:
        frappe.throw(_("Chọn ít nhất một bài để đăng"))
    content["sections"] = [{"id": "trong-ngay", "title": "Tin trong ngày", "articles": articles}] if articles else []
    d.update({"title": (title or "").strip() or d.title, "published": 1, "published_on": nowdate(),
              "content_json": json.dumps(content, ensure_ascii=False)})
    d.save()
    return _issue_summary(d, content)


@frappe.whitelist()
def discard_issue(name):
    """Hủy bản nháp chưa đăng, kèm ảnh trang đã tạo."""
    d = _draft(name)
    for f in frappe.get_all("File", filters={"attached_to_doctype": "THG Newsletter Issue", "attached_to_name": d.name},
                            pluck="name"):
        frappe.delete_doc("File", f, ignore_permissions=True)
    d.delete()


# ---------------------------------------------------------------- tin tuyển dụng
# Phòng Nhân sự tạo và sửa tin bằng form trong app. Tin tuyển dụng không đăng từ PDF.
def _job(d, full=False):
    out = {
        "id": d.name, "title": d.title, "department": d.department or "", "location": d.location or "",
        "summary": d.summary or "", "positions": d.positions or None, "deadline": _d(d.deadline) or "",
        "postedOn": _d(d.posted_on), "postedAt": _iso(d.creation), "status": (d.status or "").lower(),
        "uploadedBy": _user_name(d.owner), "requisitionId": d.job_requisition or None, "parse": "text",
    }
    if full:
        # Người cho ý kiến hồ sơ: người Phòng Nhân sự chọn trên tin, nếu không thì người gửi đề nghị tuyển dụng.
        reviewer = _job_reviewer(d.reviewer, d.job_requisition)
        out["reviewerId"] = d.reviewer or None
        out["reviewer"] = frappe.db.get_value("Employee", reviewer, "employee_name") if reviewer else None
        out["canOpenRequisition"] = _can_open_requisition(d.job_requisition)
    if full:
        out["sections"] = frappe.parse_json(d.sections_json) or []
    return out


JOB_FIELDS = ["name", "title", "department", "location", "summary", "positions", "deadline", "posted_on", "creation",
              "status", "owner", "job_requisition", "reviewer"]


def _job_reviewer(reviewer, requisition):
    """Employee cho ý kiến hồ sơ của một tin. Người chọn trên tin được ưu tiên; tin từ đề nghị chưa chọn (tin cũ) thì là
    người gửi đề nghị. Người duyệt hồ sơ (Ban Giám đốc) không cho ý kiến nên bỏ qua, kể cả khi là người gửi đề nghị cũ.
    None: chưa có ai, Phòng Nhân sự chọn khi sàng lọc hồ sơ (25/12/2026)."""
    if reviewer and not _decides_applicants(reviewer):
        return reviewer
    requester = frappe.db.get_value("Job Requisition", requisition, "requested_by") if requisition else None
    return requester if requester and not _decides_applicants(requester) else None


def _decides_applicants(employee):
    if getattr(frappe.local, "thg_deciders", None) is None:  # một lần mỗi request, vì danh sách hồ sơ gọi cho từng dòng
        frappe.local.thg_deciders = _perm_users("applicants.decide")
    return frappe.db.get_value("Employee", employee, "user_id") in frappe.local.thg_deciders


def _can_see_jobs(roles=None):
    """Tin tuyển dụng chỉ dành cho Phòng Nhân sự và trưởng bộ phận; nhân viên không xem (chốt ngày 11/12/2026)."""
    roles = roles or _roles()
    return "hr" in roles or "manager" in roles or "director" in roles or "jobs.manage" in _perms()


@frappe.whitelist()
def list_jobs():
    if not _can_see_jobs():
        frappe.throw(_("Bạn không có quyền xem tin tuyển dụng"), frappe.PermissionError)
    docs = frappe.get_all("THG Job Post", filters={"status": "Published"}, order_by="posted_on desc, creation desc",
                          fields=JOB_FIELDS)
    return [_job(d) for d in docs]


@frappe.whitelist()
def get_job(name):
    roles = _roles()
    if not _can_see_jobs(roles):
        frappe.throw(_("Bạn không có quyền xem tin tuyển dụng"), frappe.PermissionError)
    d = frappe.get_doc("THG Job Post", name)
    if d.status != "Published" and "jobs.manage" not in _perms():
        frappe.throw(_("Tin tuyển dụng này đã được gỡ"), frappe.DoesNotExistError)
    return _job(d, full=True)


@frappe.whitelist()
def get_job_form_options():
    # Form tin tuyển dụng (quyền jobs.manage) và form đề nghị tuyển dụng của trưởng bộ phận cùng dùng.
    if "jobs.manage" not in _perms() and "manager" not in _roles():
        _require_perm("jobs.manage")
    strip = lambda n: n.rsplit(" - ", 1)[0]
    return {
        "departments": sorted({strip(n) for n in frappe.get_all("Department", filters={"is_group": 0}, pluck="name")}),
        "designations": frappe.get_all("Designation", pluck="name", order_by="name"),
        # Địa điểm làm việc: lấy từ Branch nếu THG dùng; chưa xác nhận.
        "locations": frappe.get_all("Branch", pluck="name", order_by="name"),
        "reviewers": _reviewer_options(),
        # Nội dung gần như không đổi giữa các tin: form tin mới điền sẵn.
        "sectionDefaults": _section_defaults(),
    }


def _section_defaults():
    """Nội dung chung lấy từ 10 tin đăng gần nhất. Cách ứng tuyển lấy của tin gần nhất. Giới thiệu và Quyền lợi chỉ lấy khi ít
    nhất hai tin dùng cùng một nội dung, để không chép phần viết riêng cho một vị trí sang tin khác."""
    texts = {"giới thiệu": [], "quyền lợi": [], "cách ứng tuyển": []}
    for raw in frappe.get_all("THG Job Post", filters={"status": "Published"}, pluck="sections_json",
                              order_by="creation desc", limit=10):
        for s in frappe.parse_json(raw or "[]") or []:
            found = texts.get((s.get("heading") or "").strip().lower())
            text = s.get("text") or "\n".join(s.get("items") or [])
            if found is not None and text:
                found.append(text)
    shared = lambda heading: next((t for t in texts[heading] if texts[heading].count(t) > 1), "")
    return {"intro": shared("giới thiệu"), "benefits": shared("quyền lợi"),
            "apply": next(iter(texts["cách ứng tuyển"]), "")}


def _reviewer_options():
    """Người Phòng Nhân sự chọn được để cho ý kiến hồ sơ: nhân viên đang làm việc có người báo cáo trực tiếp,
    hoặc có vai trò duyệt (MANAGER_ROLES). Cùng điều kiện "manager" của _roles(). Bỏ người chưa có tài khoản (không gửi ý
    kiến được) và người duyệt hồ sơ (Ban Giám đốc quyết định ở bước sau)."""
    heads = set(frappe.get_all("Employee", filters={"status": "Active", "reports_to": ["is", "set"]}, pluck="reports_to"))
    users = set(frappe.get_all("Has Role", filters={"role": ["in", list(MANAGER_ROLES)], "parenttype": "User"},
                               pluck="parent"))
    rows = frappe.get_all("Employee", filters={"status": "Active"},
                          or_filters={"name": ["in", list(heads) or [""]], "user_id": ["in", list(users) or [""]]},
                          fields=["name", "employee_name", "department", "designation", "user_id"], order_by="employee_name")
    strip = lambda n: (n or "").rsplit(" - ", 1)[0]
    deciders = _perm_users("applicants.decide")
    return [{"id": r.name, "name": r.employee_name, "department": strip(r.department), "designation": r.designation or ""}
            for r in rows if r.user_id and r.user_id not in deciders]


def _check_reviewer(employee):
    """Luôn phải có trưởng bộ phận cho ý kiến (người dùng chốt 25/12/2026)."""
    if not employee:
        frappe.throw(_("Chọn trưởng bộ phận cho ý kiến hồ sơ"))
    if employee not in {r["id"] for r in _reviewer_options()}:
        frappe.throw(_("Không tìm thấy trưởng bộ phận đã chọn. Chọn lại người cho ý kiến."))
    return employee


def _clean_job(data):
    data = frappe.parse_json(data) or {}
    title = (data.get("title") or "").strip()
    if not title:
        frappe.throw(_("Nhập tên vị trí"))
    sections = [s for s in data.get("sections") or []
                if (s.get("heading") or "").strip() and (s.get("items") or (s.get("text") or "").strip())]
    return data, {
        "title": title, "department": (data.get("department") or "").strip(),
        "location": (data.get("location") or "").strip(), "positions": cint(data.get("positions")) or None,
        "deadline": data.get("deadline") or None, "summary": (data.get("summary") or "").strip(),
        "sections_json": json.dumps(sections, ensure_ascii=False), "parse_mode": "text",
        "reviewer": _check_reviewer(data.get("reviewerId")),
    }


@frappe.whitelist()
def create_job(data):
    _require_perm("jobs.manage")
    raw, fields = _clean_job(data)
    req = raw.get("requisitionId")
    if req:
        status = frappe.db.get_value("Job Requisition", req, "status")
        if status != "Open & Approved":
            frappe.throw(_("Đề nghị {0} chưa được duyệt nên chưa đăng tin được").format(req))
    doc = frappe.get_doc({"doctype": "THG Job Post", **fields, "status": "Published", "posted_on": nowdate(),
                          "job_requisition": req or None}).insert()
    return _job(doc, full=True)


@frappe.whitelist()
def update_job(name, data):
    _require_perm("jobs.manage")
    _, fields = _clean_job(data)
    d = frappe.get_doc("THG Job Post", name)
    before = _job_reviewer(d.reviewer, d.job_requisition)
    d.update(fields)
    d.save()
    _notify_new_reviewer(d, before)
    return _job(d, full=True)


def _notify_new_reviewer(d, before):
    """Phòng Nhân sự vừa đổi người cho ý kiến: báo người mới nếu tin đã có hồ sơ đạt vòng sàng lọc đang chờ."""
    reviewer = _job_reviewer(d.reviewer, d.job_requisition)
    if not reviewer or reviewer == before:
        return
    waiting = frappe.db.count("Job Applicant", {"thg_job_post": d.name, "thg_stage": "shortlisted"})
    user = frappe.db.get_value("Employee", reviewer, "user_id")
    if not waiting or not user or user == frappe.session.user:
        return
    from frappe.desk.doctype.notification_log.notification_log import enqueue_create_notification

    enqueue_create_notification(user, {
        "type": "Alert", "document_type": "THG Job Post", "document_name": d.name,
        "subject": f"Hồ sơ ứng tuyển cần ý kiến của bạn: {d.title} · {waiting} hồ sơ đang chờ",
        "from_user": frappe.session.user,
    })


@frappe.whitelist()
def unpublish_job(name):
    _require_perm("jobs.manage")
    frappe.get_doc("THG Job Post", name).db_set("status", "Unpublished")


# ---------------------------------------------------------------- đề nghị tuyển dụng
# Doctype chuẩn Job Requisition của Frappe HR. Trưởng bộ phận gửi, Ban Giám đốc duyệt, tạm hoãn hoặc từ chối,
# Phòng Nhân sự đăng tin từ đề nghị đã duyệt (người dùng chốt 24/12/2026).
# THG dùng đủ sáu trạng thái (xác nhận 10/12/2026).
REQ_STATUS = {"Pending": "open", "Open & Approved": "approved", "Rejected": "rejected", "Cancelled": "cancelled",
              "On Hold": "on_hold", "Filled": "filled"}
# Ban Giám đốc chỉ duyệt hoặc từ chối, không tạm hoãn (người dùng chốt 24/12/2026). On Hold chỉ còn ở đề nghị cũ:
# vẫn tính là đang chờ Ban Giám đốc quyết định.
REQ_DECISION = {"approved": "Open & Approved", "rejected": "Rejected"}
# Luồng (người dùng chốt 24/12/2026, thay luồng 23/12): trưởng bộ phận gửi → Ban Giám đốc (quyền requisitions.decide)
# duyệt (sang Open & Approved) hoặc từ chối → Phòng Nhân sự (jobs.manage) đăng tin. Một bước duyệt; cờ
# thg_director_pending (luồng hai bước 14/12/2026) chỉ còn để đọc lịch sử cũ, patch retire_requisition_director_step bỏ cờ.


def _req_status(d):
    return REQ_STATUS.get(d.status, "open")


def _req_history(d):
    """Lịch sử đổi trạng thái lấy từ Version (track_changes của Job Requisition), không kèm
    ghi chú (người dùng chốt 25/12/2026; ghi chú cũ vẫn ở Comment trong Desk). Không có Version thì chỉ dựng được bước gửi và trạng thái hiện tại."""
    out = [{"at": _iso(d.creation), "by": d.requested_by_name, "action": "submitted"}]
    versions = frappe.get_all("Version", filters={"ref_doctype": "Job Requisition", "docname": d.name},
                              fields=["data", "owner", "creation"], order_by="creation asc")
    for v in versions:
        changed = (frappe.parse_json(v.data) or {}).get("changed", [])
        by_director = any(f == "thg_director_pending" and not cint(n) for f, _o, n in changed)
        for field, _old, new in changed:
            if field == "thg_director_pending" and cint(new):
                out.append({"at": _iso(v.creation), "by": _user_name(v.owner), "action": "approved_hr"})
            if field == "status" and new in REQ_STATUS and new != "Pending":
                action = REQ_STATUS[new]
                # Người duyệt/từ chối là Ban Giám đốc (luồng 24/12/2026, hoặc bước cuối của luồng hai bước cũ): Timeline ghi
                # "Ban Giám đốc duyệt / từ chối". Đề nghị cũ do Phòng Nhân sự quyết định vẫn ghi "Đã duyệt / Từ chối".
                if by_director or DIRECTOR_ROLES & set(frappe.get_roles(v.owner)):
                    action = {"approved": "approved_director", "rejected": "rejected_director"}.get(action, action)
                out.append({"at": _iso(v.creation), "by": _user_name(v.owner), "action": action})
    if len(out) == 1 and d.status != "Pending":
        out.append({"at": _iso(d.modified), "by": _user_name(d.modified_by), "action": REQ_STATUS.get(d.status, "open")})
    return out


def _requisition(d, me=None):
    status = _req_status(d)
    # Chỉ tính tin còn đăng: gỡ tin thì đề nghị quay về "đã duyệt, chưa đăng tin".
    job = frappe.db.get_value("THG Job Post", {"job_requisition": d.name, "status": "Published"},
                              ["name", "creation", "owner"], as_dict=True)
    history = _req_history(d)
    if job:
        history.append({"at": _iso(job.creation), "by": _user_name(job.owner), "action": "posted"})
        history.sort(key=lambda h: h["at"] or "")
    me = me or _employee(required=False)
    return {
        "id": d.name, "designation": d.designation, "department": (d.department or "").rsplit(" - ", 1)[0],
        "positions": cint(d.no_of_positions), "expectedBy": _d(d.expected_by) or "",
        "compensation": flt(d.expected_compensation) or None,
        "reason": d.reason_for_requesting or "", "description": frappe.utils.strip_html(d.description or ""),
        "requestedBy": d.requested_by_name, "createdAt": _iso(d.creation), "status": status, "history": history,
        "jobId": job.name if job else None, "mine": d.requested_by == me,
        "canDecide": _req_can_decide(status),
    }


def _req_can_decide(status, roles=None):
    return status in ("open", "on_hold") and "requisitions.decide" in _perms()


def _can_open_requisition(name):
    """Người xem tin có mở được đề nghị tuyển dụng của tin không (cùng phạm vi với _visible_requisitions)."""
    if not name:
        return False
    roles, perms = _roles(), _perms()
    if "requisitions.decide" in perms or "jobs.manage" in perms or "director" in roles:
        return True
    me = _employee(required=False)
    if "manager" not in roles or not me:
        return False
    r = frappe.db.get_value("Job Requisition", name, ["requested_by", "department"], as_dict=True)
    return bool(r) and (r.requested_by == me or r.department == frappe.db.get_value("Employee", me, "department"))


def _visible_requisitions(limit=100):
    """Ban Giám đốc (duyệt) và Phòng Nhân sự (đăng tin) thấy mọi đề nghị; trưởng bộ phận thấy đề nghị mình gửi và
    của bộ phận mình."""
    roles = _roles()
    perms = _perms()
    if "requisitions.decide" in perms or "jobs.manage" in perms or "director" in roles:
        or_filters = None
    elif "manager" in roles:
        me = _employee()
        or_filters = {"requested_by": me, "department": frappe.db.get_value("Employee", me, "department")}
    else:
        frappe.throw(_("Bạn không có quyền xem đề nghị tuyển dụng"), frappe.PermissionError)
    return frappe.get_all("Job Requisition", or_filters=or_filters, pluck="name", order_by="creation desc", limit=limit)


@frappe.whitelist()
def list_requisitions():
    me = _employee(required=False)
    rows = [_requisition(frappe.get_doc("Job Requisition", n), me) for n in _visible_requisitions()]
    unresolved = ("open", "on_hold")  # Tạm hoãn vẫn là việc chưa xong
    return {"open": [r for r in rows if r["status"] in unresolved],
            "processed": [r for r in rows if r["status"] not in unresolved]}


@frappe.whitelist()
def get_requisition(name):
    if name not in _visible_requisitions(limit=0):
        frappe.throw(_("Không tìm thấy đề nghị, hoặc bạn không có quyền xem"), frappe.DoesNotExistError)
    return _requisition(frappe.get_doc("Job Requisition", name))


@frappe.whitelist()
def create_requisition(fields):
    _require("manager")
    # Ban Giám đốc chỉ duyệt; người gửi đề nghị là trưởng bộ phận (người dùng chốt 25/12/2026). Giám đốc có người báo cáo
    # trực tiếp nên cũng có vai trò manager, phải chặn riêng.
    if "director" in _roles() or "requisitions.decide" in _perms():
        frappe.throw(_("Ban Giám đốc duyệt đề nghị tuyển dụng, không gửi đề nghị"), frappe.PermissionError)
    f = frappe.parse_json(fields)
    if not f.get("designation") or not cint(f.get("positions")) or not (f.get("reason") or "").strip():
        frappe.throw(_("Còn thiếu vị trí, số lượng hoặc lý do"))
    me = _employee()
    emp = frappe.db.get_value("Employee", me, ["department", "company"], as_dict=True)
    reason = f["reason"].strip()
    description = (f.get("description") or "").strip() or reason
    doc = frappe.get_doc({
        "doctype": "Job Requisition", "designation": f["designation"], "department": emp.department,
        "company": emp.company, "no_of_positions": cint(f["positions"]), "requested_by": me,
        "posting_date": nowdate(), "expected_by": f.get("expectedBy") or None, "status": "Pending",
        "reason_for_requesting": reason, "description": description,
        # Lương tháng, đơn vị đồng (app nhập bằng bàn phím số). Để trống thì ghi 0.
        "expected_compensation": flt(f.get("compensation")),
    }).insert()
    return _requisition(doc, me)


@frappe.whitelist()
def decide_requisition(name, decision):
    if decision not in REQ_DECISION:
        frappe.throw(_("Quyết định không hợp lệ"))
    d = frappe.get_doc("Job Requisition", name)
    status = _req_status(d)
    if status not in ("open", "on_hold"):
        frappe.throw(_("Đề nghị này đã được xử lý"))
    if not _req_can_decide(status):
        frappe.throw(_("Đề nghị này không chờ bạn duyệt"), frappe.PermissionError)
    d.status = REQ_DECISION[decision]
    d.save()
    return _requisition(d)


@frappe.whitelist()
def cancel_requisition(name):
    d = frappe.get_doc("Job Requisition", name)
    if d.requested_by != _employee():
        frappe.throw(_("Chỉ người gửi được hủy đề nghị"))
    if d.status not in ("Pending", "On Hold"):
        frappe.throw(_("Chỉ hủy được đề nghị đang chờ duyệt hoặc tạm hoãn"))
    d.status = "Cancelled"
    d.save()


@frappe.whitelist()
def mark_requisition_filled(name, unpublish=1):
    """Đã tuyển đủ người. Mặc định gỡ luôn tin tuyển dụng đang đăng theo đề nghị này. Việc của Phòng Nhân sự
    (người đăng tin, quyền jobs.manage)."""
    _require_perm("jobs.manage")
    d = frappe.get_doc("Job Requisition", name)
    if d.status != "Open & Approved":
        frappe.throw(_("Chỉ đề nghị đã duyệt mới đánh dấu tuyển đủ được"))
    if cint(unpublish):
        for job in frappe.get_all("THG Job Post", filters={"job_requisition": name, "status": "Published"}, pluck="name"):
            frappe.db.set_value("THG Job Post", job, "status", "Unpublished")
    d.status = "Filled"
    d.completed_on = nowdate()
    d.save()
    return _requisition(d)


# ---------------------------------------------------------------- hồ sơ ứng tuyển
# Doctype chuẩn Job Applicant + trường tùy chỉnh thg_* (setup_fields.py). Quy trình người dùng chốt 25/12/2026, cùng
# nguyên tắc với đề nghị tuyển dụng (Ban Giám đốc duyệt, Phòng Nhân sự thực hiện):
# - Phòng Nhân sự (applicants.manage) sàng lọc: Đạt vòng hồ sơ (shortlisted), Tạm giữ (hold), Loại (rejected).
# - Trưởng bộ phận của vị trí cho ý kiến: phù hợp (fit) hoặc chưa phù hợp (unfit); ý kiến lưu ở thg_opinion,
#   hồ sơ sang vòng reviewed (chờ Ban Giám đốc duyệt). Bước này không bỏ qua được: tin cũ hoặc hồ sơ không gắn tin chưa có
#   người cho ý kiến thì Phòng Nhân sự chọn khi bấm Đạt vòng hồ sơ (thg_reviewer). Ban Giám đốc chỉ duyệt, không cho ý kiến.
# - Ban Giám đốc (applicants.decide) duyệt (approved) hoặc từ chối (rejected), kể cả khi ý kiến là chưa phù hợp.
#   Ban Giám đốc không gửi thư cho ứng viên: hồ sơ bị từ chối sang vòng declined, chờ Phòng Nhân sự gửi thư.
# - Phòng Nhân sự chỉ còn một việc theo quyết định đó: đã duyệt thì mời phỏng vấn (interview), bị từ chối thì gửi thư từ
#   chối (rejected). Không đổi được quyết định của Ban Giám đốc.
# - Mọi email cho ứng viên đều do Phòng Nhân sự bấm gửi, theo Email Template (setup_fields.py). Không bước
#   nào có ghi chú hay lý do (người dùng chốt 25/12/2026). Phỏng vấn, nhận việc làm ngoài app.
# Website thehegeo.com gửi hồ sơ vào bằng create_applicant, đăng nhập API key của một tài khoản có vai trò HR User.
APP_STAGE_STATUS = {"new": "Open", "hold": "Hold", "rejected": "Rejected", "shortlisted": "Open",
                    "reviewed": "Open", "approved": "Open", "declined": "Open", "interview": "Open"}
APP_SOURCES = ("website", "email", "referral", "other")
APP_FIELDS = ["name", "applicant_name", "email_id", "phone_number", "thg_job_post", "thg_position", "thg_stage", "thg_opinion", "thg_reviewer", "thg_source",
              "thg_referrer", "thg_interview_at", "thg_interview_place", "cover_letter", "resume_attachment",
              "creation", "owner"]
# Hồ sơ của app: gắn với tin, hoặc có tên vị trí gõ tự do. Hồ sơ Job Applicant khác (từ Job Opening) không hiện.
APP_OR_FILTERS = {"thg_job_post": ["is", "set"], "thg_position": ["is", "set"]}
APP_NOTE_RE = re.compile(r"^\[(shortlisted|hold|rejected|fit|unfit|approved_director|rejected_director|declined|interview|emailed)\]\s*(.*)$", re.S)
WEEKDAY_VI = ("Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật")
# Thông báo trên app cho người làm bước kế tiếp, và kết quả cho người đã tham gia. Người nhận: xem _applicant_recipients.
APP_NOTIFY = {
    "shortlisted": "Hồ sơ ứng tuyển cần ý kiến của bạn",
    "reviewed": "Hồ sơ ứng tuyển chờ Ban Giám đốc duyệt",
    "approved_director": "Ban Giám đốc đã duyệt hồ sơ ứng tuyển",
    "rejected_director": "Ban Giám đốc từ chối hồ sơ ứng tuyển",
    "interview": "Phòng Nhân sự đã mời phỏng vấn",
}


def _applicant_reviewer(a):
    """Employee cho ý kiến hồ sơ: người chọn trên tin, người gửi đề nghị tuyển dụng, rồi tới người Phòng Nhân sự chọn
    khi sàng lọc (thg_reviewer). None: chưa có ai, phải chọn mới chuyển hồ sơ được."""
    row = frappe.db.get_value("THG Job Post", a.thg_job_post, ["reviewer", "job_requisition"], as_dict=True) if a.thg_job_post else None
    return (_job_reviewer(row.reviewer, row.job_requisition) if row else None) or a.get("thg_reviewer") or None


def _app_job_title(a):
    """Tên vị trí: tên tin nếu hồ sơ gắn với tin, nếu không thì tên Phòng Nhân sự gõ."""
    if a.thg_job_post:
        return frappe.db.get_value("THG Job Post", a.thg_job_post, "title") or ""
    return a.get("thg_position") or ""


def _norm_title(t):
    return " ".join((t or "").split()).casefold()


def _applicant_access(a, roles=None, me=None):
    """Trả (hr, reviewer_employee). Không có quyền xem thì ném lỗi như không tồn tại. Phòng Nhân sự và Ban Giám đốc xem
    mọi hồ sơ, như với đề nghị tuyển dụng."""
    roles = roles or _roles()
    reviewer = _applicant_reviewer(a)
    if "applicants.manage" in _perms():
        return True, reviewer
    if "applicants.decide" in _perms():
        return False, reviewer
    me = me or _employee(required=False)
    # Trưởng bộ phận thấy hồ sơ đang chờ mình và hồ sơ mình đã gửi ý kiến.
    if "manager" in roles and reviewer and reviewer == me and (a.thg_stage == "shortlisted" or a.thg_opinion):
        return False, reviewer
    frappe.throw(_("Không tìm thấy hồ sơ, hoặc bạn không có quyền xem"), frappe.DoesNotExistError)


def _applicant_recipients(event, a, reviewer):
    """Tài khoản nhận thông báo của một bước, trừ người vừa bấm. Trưởng bộ phận chỉ nhận kết quả hồ sơ mình đã cho ý kiến."""
    reviewer_user = frappe.db.get_value("Employee", reviewer, "user_id") if reviewer else None
    if event == "shortlisted":
        users = {reviewer_user}
    elif event == "reviewed":
        users = set(_perm_users("applicants.decide"))
    else:
        users = {reviewer_user} if a.thg_opinion else set()
        if event != "interview":
            users |= set(_perm_users("applicants.manage"))
    return sorted(u for u in users if u and u != frappe.session.user)


def _applicant_history(a):
    """Bước đầu "Phòng Nhân sự thêm hồ sơ" lấy từ ngày tạo; hồ sơ website do tài khoản API tạo nên không ghi tên người; mỗi quyết định là một Comment dạng "[stage]". Không bước nào có
    ghi chú (người dùng chốt 25/12/2026); chữ sau thẻ (Comment cũ, tiêu đề email) chỉ xem được trong Desk."""
    first = {"at": _iso(a.creation), "by": None if a.thg_source == "website" else _user_name(a.owner),
             "action": "added"}
    out = [first]
    for c in frappe.get_all("Comment", filters={"reference_doctype": "Job Applicant", "reference_name": a.name,
                                                "comment_type": "Comment"},
                            fields=["content", "comment_email", "owner", "creation"], order_by="creation asc"):
        m = APP_NOTE_RE.match(frappe.utils.strip_html(c.content or "").strip())
        if m:
            out.append({"at": _iso(c.creation), "by": _user_name(c.owner), "action": m.group(1)})
    return out


def _applicant(a, roles=None, me=None, full=False):
    hr, reviewer = _applicant_access(a, roles, me)
    me = me or _employee(required=False)
    stage = a.thg_stage or "new"
    out = {
        "id": a.name, "name": a.applicant_name, "jobId": a.thg_job_post or None, "jobTitle": _app_job_title(a),
        "stage": stage, "source": a.thg_source or "other", "appliedAt": _iso(a.creation),
        "reviewer": frappe.db.get_value("Employee", reviewer, "employee_name") if reviewer else None,
        "opinion": a.thg_opinion or None,
        "canScreen": hr and stage in ("new", "hold"),
        "canApprove": stage == "reviewed" and "applicants.decide" in _perms(),
        "canInvite": hr and stage == "approved",
        "canSendRejection": hr and stage == "declined",
        "canReview": bool(reviewer) and reviewer == me and stage == "shortlisted",
        # Lịch phỏng vấn có cả trong danh sách (15/12/2026) để nhóm Lịch phỏng vấn hiện giờ và địa điểm.
        # Giờ hệ thống của Frappe (THG đặt Asia/Ho_Chi_Minh), dạng "YYYY-MM-DDTHH:MM".
        "interviewAt": get_datetime(a.thg_interview_at).strftime("%Y-%m-%dT%H:%M") if a.get("thg_interview_at") else None,
        "interviewPlace": a.get("thg_interview_place") or "",
    }
    if not full:
        return out
    out.update({
        "referrer": a.thg_referrer or "", "coverLetter": frappe.utils.strip_html(a.cover_letter or ""),
        "cv": {"name": (a.resume_attachment or "").rsplit("/", 1)[-1],
               "url": f"/api/method/thg_mobile.api.applicant_cv?name={a.name}"} if a.resume_attachment else None,
        "history": _applicant_history(a),
        # Chưa có ai cho ý kiến: Phòng Nhân sự chọn trong popup Đạt vòng hồ sơ.
        "reviewers": _reviewer_options() if out["canScreen"] and not reviewer else [],
        # Tin còn đăng thì hồ sơ có link về tin, từ tin về đề nghị tuyển dụng.
        "jobOpen": bool(a.thg_job_post) and frappe.db.get_value("THG Job Post", a.thg_job_post, "status") == "Published"
                   and _can_see_jobs(),
    })
    # Trưởng bộ phận và Ban Giám đốc không thấy email, số điện thoại: Phòng Nhân sự là đầu mối liên hệ ứng viên.
    if hr:
        out.update({"email": a.email_id, "phone": a.phone_number or ""})
    return out


@frappe.whitelist()
def list_applicants(job=None):
    roles, filters = _roles(), {}
    if {"applicants.manage", "applicants.decide"} & _perms():
        or_filters = APP_OR_FILTERS  # Phòng Nhân sự, Ban Giám đốc: hồ sơ có tin và hồ sơ chỉ có tên vị trí
    elif "manager" in roles:
        me = _employee()
        reqs = frappe.get_all("Job Requisition", filters={"requested_by": me}, pluck="name")
        # Tin Phòng Nhân sự chọn mình cho ý kiến, và tin từ đề nghị của mình (chưa chọn người khác).
        posts = set(frappe.get_all("THG Job Post", filters={"reviewer": me}, pluck="name"))
        posts |= set(frappe.get_all("THG Job Post", filters={"job_requisition": ["in", reqs or [""]],
                                                            "reviewer": ["is", "not set"]}, pluck="name"))
        # Kèm hồ sơ Phòng Nhân sự giao thẳng cho mình khi sàng lọc. _applicant() lọc tiếp theo vòng xử lý.
        or_filters = {"thg_job_post": ["in", list(posts) or [""]], "thg_reviewer": me}
    else:
        return []
    if job:
        filters["thg_job_post"] = job
    me = _employee(required=False)
    rows = frappe.get_all("Job Applicant", filters=filters, or_filters=or_filters, fields=APP_FIELDS,
                          order_by="creation desc", limit=200)
    out = []
    for a in rows:
        try:
            out.append(_applicant(a, roles, me))
        except frappe.DoesNotExistError:
            pass
    return out


@frappe.whitelist()
def get_applicant(name):
    a = frappe.db.get_value("Job Applicant", name, APP_FIELDS, as_dict=True)
    if not a:
        frappe.throw(_("Không tìm thấy hồ sơ, hoặc bạn không có quyền xem"), frappe.DoesNotExistError)
    return _applicant(a, full=True)


@frappe.whitelist()
def applicant_cv(name):
    """Mở CV trong trình duyệt. Kiểm tra quyền theo quy trình của app (trưởng bộ phận không có quyền đọc
    Job Applicant trong Desk nên không mở thẳng file riêng tư được)."""
    a = frappe.db.get_value("Job Applicant", name, APP_FIELDS, as_dict=True)
    if not a or not a.resume_attachment:
        frappe.throw(_("Hồ sơ này chưa có CV"), frappe.DoesNotExistError)
    _applicant_access(a)
    f = frappe.get_doc("File", {"file_url": a.resume_attachment})
    frappe.local.response.filename = f.file_name
    frappe.local.response.filecontent = f.get_content()
    frappe.local.response.type = "download"
    frappe.local.response.display_content_as = "inline"


@frappe.whitelist()
def create_applicant(fields):
    """Phòng Nhân sự thêm hồ sơ nhận qua email, người giới thiệu; website gửi hồ sơ vào cũng qua hàm này."""
    _require_perm("applicants.manage")
    f = frappe.parse_json(fields)
    name, email = (f.get("name") or "").strip(), (f.get("email") or "").strip().lower()
    job = f.get("jobId") or None
    # Vị trí gõ tự do (11/12/2026). Trùng tên một tin đang đăng thì gắn với tin đó để trưởng bộ phận cho ý kiến.
    position = " ".join((f.get("position") or "").split())[:140]
    cv_url = (f.get("cv") or {}).get("url")
    if (not job and not position) or not name or not email or not cv_url:
        frappe.throw(_("Còn thiếu vị trí, họ tên, email hoặc CV"))
    if not frappe.utils.validate_email_address(email):
        frappe.throw(_("Email không hợp lệ"))
    if job:
        if frappe.db.get_value("THG Job Post", job, "status") != "Published":
            frappe.throw(_("Tin tuyển dụng này không còn đăng"))
        position = ""
    else:
        for p in frappe.get_all("THG Job Post", filters={"status": "Published"}, fields=["name", "title"]):
            if _norm_title(p.title) == _norm_title(position):
                job, position = p.name, ""
                break
    source = f.get("source") if f.get("source") in APP_SOURCES else "other"
    referrer = (f.get("referrer") or "").strip()[:140]
    if source == "referral" and not referrer:
        frappe.throw(_("Nhập tên người giới thiệu"))
    same = {"thg_job_post": job} if job else {"thg_job_post": ["is", "not set"], "thg_position": position}
    if frappe.db.exists("Job Applicant", {**same, "email_id": email}):
        frappe.throw(_("Ứng viên đã có hồ sơ cho vị trí này"))
    cv = _own_upload(cv_url)
    if not cv:
        frappe.throw(_("Không tìm thấy CV vừa tải lên. Tải lại file rồi gửi lại."))
    doc = frappe.get_doc({
        "doctype": "Job Applicant", "applicant_name": name, "email_id": email,
        "phone_number": (f.get("phone") or "").strip()[:40], "status": "Open",
        "cover_letter": (f.get("note") or "").strip()[:2000], "resume_attachment": cv.file_url,
        "thg_job_post": job, "thg_position": position, "thg_stage": "new", "thg_source": source, "thg_referrer": referrer if source == "referral" else "",
    }).insert()
    cv.db_set({"attached_to_doctype": "Job Applicant", "attached_to_name": doc.name, "attached_to_field": "resume_attachment"})
    return _applicant(frappe.db.get_value("Job Applicant", doc.name, APP_FIELDS, as_dict=True), full=True)


def _parse_interview(interview):
    """{at: 'YYYY-MM-DDTHH:MM', place} → (datetime, place). Bắt buộc cả hai, thời gian sau hiện tại."""
    data = frappe.parse_json(interview) if interview else {}
    at, place = (data.get("at") or "").strip(), (data.get("place") or "").strip()
    if not at or not place:
        frappe.throw(_("Nhập thời gian và địa điểm phỏng vấn"))
    try:
        when = datetime.strptime(at[:16], "%Y-%m-%dT%H:%M")
    except ValueError:
        frappe.throw(_("Thời gian phỏng vấn không hợp lệ"))
    if when <= now_datetime():
        frappe.throw(_("Thời gian phỏng vấn phải sau hiện tại"))
    # Lịch hẹn theo mốc 30 phút (người dùng 15/12/2026), dùng chung cho phỏng vấn ứng viên và phỏng vấn nghỉ việc:
    # 08:00–17:30, bỏ giờ nghỉ trưa 12:00–13:30. Giống frontend/src/lib/slots.js.
    hhmm = when.strftime("%H:%M")
    if when.minute not in (0, 30) or not ("08:00" <= hhmm <= "17:30") or "12:00" <= hhmm < "13:30":
        frappe.throw(_("Chọn giờ theo mốc 30 phút từ 08:00 đến 17:30, trừ giờ nghỉ trưa 12:00–13:30"))
    return when, place[:300]


def _html_to_text(html):
    text = re.sub(r"<br\s*/?>", "\n", html or "", flags=re.I)
    text = re.sub(r"</p\s*>", "\n\n", text, flags=re.I)
    return html_unescape(frappe.utils.strip_html(text)).strip()


def _applicant_email(a, decision, interview=None):
    """Trả {to, subject, html} theo Email Template của quyết định, hoặc None khi bước này không gửi email."""
    from html import escape

    from thg_mobile.setup_fields import EMAIL_TEMPLATES, setup_email_templates

    spec = EMAIL_TEMPLATES.get(decision)
    if not spec:
        return None
    if not frappe.db.exists("Email Template", spec["name"]):
        setup_email_templates()
    tpl = frappe.get_doc("Email Template", spec["name"])
    when, place = interview or (None, "")
    ctx = {
        "applicant_name": a.applicant_name or "",
        "job_title": _app_job_title(a),
        "company": frappe.defaults.get_global_default("company") or "THG",
        "interview_time": f"{when:%H:%M}, {WEEKDAY_VI[when.weekday()]}, {when:%d/%m/%Y}" if when else "",
        "interview_place": place,
    }
    body = tpl.response_html if tpl.use_html else tpl.response
    html = frappe.render_template(body or "", {k: escape(v) for k, v in ctx.items()})
    subject = frappe.render_template(tpl.subject or "", ctx).strip()
    return {"to": a.email_id, "subject": subject, "html": html}


@frappe.whitelist()
def preview_applicant_email(name, decision, interview=None):
    """Phòng Nhân sự xem trước email trước khi xác nhận. Chưa nhập lịch thì phần lịch để trống."""
    _require_perm("applicants.manage")
    a = frappe.db.get_value("Job Applicant", name, APP_FIELDS, as_dict=True)
    if not a:
        frappe.throw(_("Không tìm thấy hồ sơ"), frappe.DoesNotExistError)
    slot = None
    if decision == "interview" and interview:
        data = frappe.parse_json(interview)
        try:
            when = datetime.strptime((data.get("at") or "")[:16], "%Y-%m-%dT%H:%M")
        except ValueError:
            when = None
        slot = (when, (data.get("place") or "").strip()[:300])
    mail = _applicant_email(a, decision, slot)
    if not mail:
        frappe.throw(_("Bước này không gửi email cho ứng viên"))
    return {"to": mail["to"], "subject": mail["subject"], "body": _html_to_text(mail["html"])}


@frappe.whitelist()
def decide_applicant(name, decision, interview=None, reviewer=None):
    """reviewer: Employee cho ý kiến, chỉ dùng khi Đạt vòng hồ sơ mà tin chưa có ai (xem _applicant_reviewer)."""
    a = frappe.db.get_value("Job Applicant", name, APP_FIELDS, as_dict=True)
    if not a:
        frappe.throw(_("Không tìm thấy hồ sơ"), frappe.DoesNotExistError)
    v = _applicant(a)
    assigned = _applicant_reviewer(a)
    stage = a.thg_stage or "new"
    if v["canScreen"]:
        ok = decision in ("shortlisted", "rejected") or (decision == "hold" and stage == "new")
    elif v["canReview"]:
        ok = decision in ("fit", "unfit")
    elif v["canApprove"]:
        ok = decision in ("approved", "rejected")
    elif v["canInvite"]:
        ok = decision == "interview"
    elif v["canSendRejection"]:
        ok = decision == "rejected"
    else:
        ok = False
    if not ok:
        frappe.throw(_("Hồ sơ này đã được xử lý, hoặc bạn không có quyền với bước này"))
    picked = _check_reviewer(reviewer) if decision == "shortlisted" and not assigned else None
    reviewer = assigned or picked
    slot = _parse_interview(interview) if decision == "interview" else None
    # Ban Giám đốc từ chối chưa gửi thư; Phòng Nhân sự gửi ở bước sau.
    sends_mail = decision in ("interview", "rejected") and not v["canApprove"]
    if sends_mail and not a.email_id:
        frappe.throw(_("Hồ sơ chưa có email, không gửi được thư cho ứng viên"))
    # Vòng mới: có ý kiến rồi thì chờ Ban Giám đốc duyệt.
    new_stage = decision
    if decision in ("fit", "unfit"):
        new_stage = "reviewed"
    elif v["canApprove"] and decision == "rejected":
        new_stage = "declined"
    values = {"thg_stage": new_stage, "status": APP_STAGE_STATUS[new_stage]}
    if decision in ("fit", "unfit"):
        values["thg_opinion"] = decision
    if picked:
        values["thg_reviewer"] = picked
    if slot:
        values.update({"thg_interview_at": slot[0], "thg_interview_place": slot[1]})
    # Bước trong lịch sử: quyết định của Ban Giám đốc ghi riêng, cùng tên với đề nghị tuyển dụng.
    # "declined": Phòng Nhân sự gửi thư từ chối theo quyết định đó, khác với "rejected" là loại ở vòng sàng lọc.
    action = f"{decision}_director" if v["canApprove"] else "declined" if v["canSendRejection"] else decision
    # Trưởng bộ phận, Ban Giám đốc không có quyền ghi Job Applicant trong Desk; quyền đã kiểm tra theo quy trình ở trên.
    frappe.db.set_value("Job Applicant", name, values)
    _comment = lambda text: frappe.get_doc({  # noqa: E731
        "doctype": "Comment", "comment_type": "Comment", "reference_doctype": "Job Applicant",
        "reference_name": name, "content": text}).insert(ignore_permissions=True)
    _comment(f"[{action}]")

    mail = _applicant_email(a, decision, slot) if sends_mail else None
    if mail:
        try:
            frappe.sendmail(recipients=[mail["to"]], subject=mail["subject"], message=mail["html"],
                            reference_doctype="Job Applicant", reference_name=name,
                            reply_to=frappe.db.get_value("User", frappe.session.user, "email") or None)
        except Exception:
            # Lỗi ở đây (thường là chưa cấu hình Email Account gửi đi) làm hỏng cả quyết định: hồ sơ giữ vòng cũ.
            frappe.log_error(title="THG Mobile: gửi email ứng viên")
            frappe.throw(_("Chưa gửi được email nên hồ sơ chưa đổi vòng. Nhờ quản trị Frappe kiểm tra "
                           "tài khoản email gửi đi rồi thử lại."))
        _comment(f"[emailed] {mail['subject']}")

    # Hồ sơ bị loại hoặc tạm giữ ngay ở vòng sàng lọc chưa qua tay ai khác nên không báo.
    event = "reviewed" if new_stage == "reviewed" else action
    users = _applicant_recipients(event, a, reviewer) if event in APP_NOTIFY else []
    if users:
        from frappe.desk.doctype.notification_log.notification_log import enqueue_create_notification

        enqueue_create_notification(users, {
            "type": "Alert", "document_type": "Job Applicant", "document_name": name,
            "subject": f"{APP_NOTIFY[event]}: {a.applicant_name}", "from_user": frappe.session.user,
        })
    return _applicant(frappe.db.get_value("Job Applicant", name, APP_FIELDS, as_dict=True), full=True)


# ---------------------------------------------------------------- thông báo
# ---------------------------------------------------------------- nghỉ việc
# Đơn xin nghỉ việc (chốt với người dùng ngày 14/12/2026): trưởng bộ phận → Phòng Nhân sự → Ban Giám đốc.
# Thời hạn báo trước tính theo loại hợp đồng (Employee.thg_contract_type), theo Bộ luật Lao động 2019: Điều 35 khoản 1
# (45 ngày, 30 ngày, 3 ngày làm việc) và Điều 27 (thử việc không cần báo trước). Báo trước thiếu vẫn gửi được, đơn có
# cờ notice_short để người duyệt thấy. Số ngày làm việc chỉ trừ T7, CN, chưa trừ ngày lễ.
RES_DOCTYPE = "THG Resignation Request"
# Tạm ẩn chức năng xin nghỉ việc (người dùng 15/12/2026). False: không tạo đơn mới, Trang chủ không đếm việc nghỉ việc.
# Bật lại cùng FEATURES.resignation trong frontend/src/lib/features.js.
RESIGNATION_ENABLED = False
CONTRACT_NOTICE = {
    "Không xác định thời hạn": ("indefinite", 45, "days"),
    "Xác định thời hạn 12–36 tháng": ("fixed", 30, "days"),
    "Dưới 12 tháng": ("short", 3, "workdays"),
    "Thử việc": ("probation", 0, "days"),
}
NOTICE_UNIT = {"days": "ngày", "workdays": "ngày làm việc"}
RES_REASONS = ["Lương thưởng", "Môi trường làm việc", "Định hướng cá nhân", "Lý do gia đình", "Sức khỏe", "Học tập", "Khác"]
RES_STATUS = {"Chờ trưởng bộ phận": "pending_manager", "Chờ Phòng Nhân sự": "pending_hr", "Chờ Ban Giám đốc": "pending_director",
              "Đã duyệt": "approved", "Từ chối": "rejected", "Đã rút": "withdrawn"}
RES_STATUS_VALUE = {v: k for k, v in RES_STATUS.items()}
RES_PENDING = ("pending_manager", "pending_hr", "pending_director")
RES_STEP_ROLE = {"pending_manager": "manager", "pending_hr": "hr", "pending_director": "director"}
RES_NEXT = {"pending_manager": "pending_hr", "pending_hr": "pending_director", "pending_director": "approved"}
RES_STEP_ACTION = {"pending_manager": "Trưởng bộ phận duyệt", "pending_hr": "Phòng Nhân sự duyệt", "pending_director": "Ban Giám đốc duyệt"}
RES_ACTION = {"Gửi đơn": "submitted", "Trưởng bộ phận duyệt": "approved_manager", "Phòng Nhân sự duyệt": "approved_hr",
              "Ban Giám đốc duyệt": "approved_director", "Từ chối": "rejected", "Rút đơn": "withdrawn"}
# Danh sách bàn giao mặc định (mục mẫu theo ví dụ của người dùng: laptop, thẻ từ, tạm ứng). Phòng Nhân sự sửa được trong Desk.
CLEARANCE_DEFAULT = [("laptop", "Laptop và thiết bị", "hr"), ("card", "Thẻ từ, thẻ nhân viên", "hr"),
                     ("advance", "Tạm ứng chưa hoàn", "accounts"), ("expense", "Công nợ, chi phí chưa quyết toán", "accounts")]
CLEARANCE_OWNER = {"Phòng Nhân sự": "hr", "Kế toán": "accounts"}
CLEARANCE_OWNER_VALUE = {v: k for k, v in CLEARANCE_OWNER.items()}
CLEARANCE_STATUS = {"Chưa xong": "pending", "Đã xong": "done", "Không áp dụng": "na"}
CLEARANCE_STATUS_VALUE = {v: k for k, v in CLEARANCE_STATUS.items()}
# Phỏng vấn nghỉ việc (15/12/2026). Mở khi Ban Giám đốc duyệt, song song với bàn giao. Phòng Nhân sự hẹn và đổi lịch;
# qua giờ hẹn thì tính là đã phỏng vấn (không có bước ghi kết quả, người dùng chốt cùng ngày để giữ đơn giản). Người nghỉ
# chỉ xem lịch hẹn (bỏ phiếu khảo sát, người dùng chốt cùng ngày). Ban Giám đốc thấy trạng thái và lịch; trưởng bộ phận,
# Kế toán không thấy.
EXIT_STATUS = {"Chưa hẹn": "todo", "Đã hẹn": "scheduled"}  # "done" (Đã phỏng vấn) suy ra khi exit_at đã qua
EXIT_STATUS_VALUE = {v: k for k, v in EXIT_STATUS.items()}
EXIT_OPEN = ("todo", "scheduled")


def _notice(contract, submitted, last_day):
    """Số ngày báo trước quy định và đã báo. contract: nhãn trên Employee.thg_contract_type (trống: không tính)."""
    rule = CONTRACT_NOTICE.get(contract or "")
    out = {"contract": contract or "", "required": None, "unit": "days", "given": None, "short": False}
    if not last_day:
        return out
    start, end = getdate(submitted), getdate(last_day)
    if rule:
        out.update({"required": rule[1], "unit": rule[2]})
    if out["unit"] == "workdays":
        given, d = 0, start
        while d < end:
            d = add_days(d, 1)
            given += 1 if d.weekday() < 5 else 0
    else:
        given = (end - start).days
    out["given"] = max(0, given)
    out["short"] = rule is not None and out["given"] < rule[1]
    return out


def _res_user_employee(user):
    return frappe.db.get_value("Employee", {"user_id": user}, ["name", "employee_name"], as_dict=True)


def _res_can_view(d, roles, me):
    if d.employee == me or "hr" in roles or "director" in roles:
        return True
    if "manager" in roles and (d.approver_user == frappe.session.user
                               or frappe.db.get_value("Employee", d.employee, "reports_to") == me):
        return True
    return "accounts" in roles and RES_STATUS.get(d.status) == "approved"


def _res_can_decide(d, roles, me=None):
    # Không ai tự duyệt đơn của mình (ví dụ người của Phòng Nhân sự tự nộp đơn).
    if d.employee == (me if me is not None else _employee(required=False)):
        return False
    status = RES_STATUS.get(d.status)
    if status == "pending_manager":
        return d.approver_user == frappe.session.user
    return status in RES_PENDING and RES_STEP_ROLE[status] in roles


def _res_can_clear(row_owner, roles):
    return "hr" in roles or (row_owner == "accounts" and "accounts" in roles)


def _resignation(d, roles=None, me=None, full=True):
    roles = roles if roles is not None else _roles()
    me = me if me is not None else _employee(required=False)
    status = RES_STATUS.get(d.status, "pending_manager")
    emp = frappe.db.get_value("Employee", d.employee, ["designation", "department"], as_dict=True) or {}
    notice = {"contract": d.contract_type or "", "required": d.notice_required if d.contract_type in CONTRACT_NOTICE else None,
              "unit": "workdays" if d.notice_unit == NOTICE_UNIT["workdays"] else "days", "given": cint(d.notice_given),
              "short": bool(d.notice_short)}
    out = {
        "id": d.name, "status": status, "createdAt": _iso(d.creation), "submittedOn": _d(d.submitted_on),
        "lastDay": _d(d.last_working_day), "notice": notice, "reasonCategory": d.reason_category,
        "reasonNote": d.reason_note or "",
        "employee": {"id": d.employee, "name": d.employee_name, "designation": emp.get("designation") or "",
                     "department": (d.department or "").rsplit(" - ", 1)[0]},
        "mine": d.employee == me, "canDecide": _res_can_decide(d, roles, me),
        "canWithdraw": d.employee == me and status in RES_PENDING,
        "approver": _user_name(d.approver_user) if d.approver_user else "",
    }
    clearance = [{"key": c.item_key or c.name, "label": c.item, "owner": CLEARANCE_OWNER.get(c.owner_role, "hr"),
                  "status": CLEARANCE_STATUS.get(c.status, "pending"), "note": c.note or "",
                  "by": _user_name(c.checked_by) if c.checked_by else "", "at": _iso(c.checked_on) if c.checked_on else None}
                 for c in d.clearance]
    out["clearanceLeft"] = sum(1 for c in clearance if c["status"] == "pending")
    # Mục bàn giao còn dở mà chính người xem phải kiểm (Phòng Nhân sự, Kế toán); không tính đơn của chính mình.
    out["myClearanceLeft"] = sum(1 for c in clearance if c["status"] == "pending" and status == "approved"
                                 and not out["mine"] and _res_can_clear(c["owner"], roles))
    out["exit"] = _res_exit(d, roles, out["mine"], status, full)
    out["exitOpen"] = bool(out["exit"] and out["exit"]["status"] in EXIT_OPEN and not out["mine"])
    if not full:
        return out
    # File riêng tư mở qua resignation_file: trưởng bộ phận, Ban Giám đốc, Kế toán không có quyền đọc doctype trong Desk.
    file_url = lambda kind: f"/api/method/thg_mobile.api.resignation_file?name={d.name}&kind={kind}"
    letter = {"name": d.letter.rsplit("/", 1)[-1], "url": file_url("letter")} if d.letter else None
    signature = {"url": file_url("signature")} if d.signature else None
    out.update({
        "handoverTo": d.handover_to or "", "handoverNotes": d.handover_notes or "",
        "letter": letter, "signature": signature,
        "history": [{"action": RES_ACTION.get(h.action, "submitted"), "by": _user_name(h.by_user), "at": _iso(h.at),
                     "note": h.note or None} for h in d.history],
        "clearance": [{**c, "canEdit": status == "approved" and _res_can_clear(c["owner"], roles)} for c in clearance],
    })
    return out


def _res_exit(d, roles, mine, status, full=True):
    """Phần phỏng vấn nghỉ việc theo người xem; None nếu chưa mở hoặc người xem không thuộc diện thấy.
    Người nghỉ thấy lịch hẹn và phiếu của mình; Phòng Nhân sự thấy hết; Ban Giám đốc chỉ thấy trạng thái, lịch hẹn."""
    ex = _exit_status(d)
    hr = "hr" in roles and not mine  # người của Phòng Nhân sự tự nghỉ thì không tự phỏng vấn mình
    if not ex or not (mine or hr or "director" in roles):
        return None
    open_ = ex in EXIT_OPEN and status == "approved"
    out = {
        "status": ex, "at": get_datetime(d.exit_at).strftime("%Y-%m-%dT%H:%M") if d.exit_at else None,
        "place": d.exit_place or "", "interviewer": _user_name(d.exit_interviewer) if d.exit_interviewer else "",
        "canSchedule": hr and open_,
    }
    return out


def _exit_status(d):
    """todo, scheduled, hoặc done khi giờ hẹn đã qua; None nếu đơn chưa mở phỏng vấn nghỉ việc."""
    ex = EXIT_STATUS.get(d.exit_status or "")
    if ex == "scheduled" and d.exit_at and get_datetime(d.exit_at) <= now_datetime():
        return "done"
    return ex


def _res_notify(users, subject, d, body=""):
    from frappe.desk.doctype.notification_log.notification_log import enqueue_create_notification

    users = [u for u in set(users) if u and u != frappe.session.user]
    if users:
        enqueue_create_notification(users, {"type": "Alert", "document_type": RES_DOCTYPE, "document_name": d.name,
                                            "subject": subject, "email_content": body})


def _role_users(roles):
    return frappe.get_all("Has Role", filters={"role": ["in", list(roles)], "parenttype": "User"}, pluck="parent", distinct=True)


def _res_manager_step(reports_to):
    """Người duyệt bước trưởng bộ phận: tài khoản của người quản lý trực tiếp. Bỏ bước này (đơn tới thẳng Phòng Nhân sự)
    khi không có người quản lý, hoặc người đó thuộc Phòng Nhân sự hay Ban Giám đốc: họ đã duyệt ở bước sau, không duyệt
    hai lần (lỗi 15/12/2026: trưởng bộ phận báo cáo cho Ban Giám đốc thì Ban Giám đốc duyệt cả bước đầu lẫn bước cuối)."""
    if not reports_to:
        return None, ""
    user, name = frappe.db.get_value("Employee", reports_to, ["user_id", "employee_name"]) or (None, "")
    if not user or set(frappe.get_roles(user)) & (HR_ROLES | DIRECTOR_ROLES):
        return None, ""
    return user, name


def _res_notify_step(d):
    status = RES_STATUS.get(d.status)
    who = {"pending_manager": [d.approver_user], "pending_hr": _role_users(HR_ROLES),
           "pending_director": _role_users(DIRECTOR_ROLES)}.get(status)
    if who:
        _res_notify(who, f"Đơn xin nghỉ việc của {d.employee_name} chờ bạn duyệt", d, "Việc tiếp theo: duyệt hoặc từ chối đơn")


@frappe.whitelist()
def get_resignation_options():
    me = _employee()
    e = frappe.db.get_value("Employee", me, ["thg_contract_type", "reports_to"], as_dict=True)
    approver = _res_manager_step(e.reports_to)[1]
    active = frappe.get_all(RES_DOCTYPE, filters={"employee": me, "status": ["in", [RES_STATUS_VALUE[s] for s in RES_PENDING + ("approved",)]]},
                            pluck="name", order_by="creation desc", limit=1)
    rule = CONTRACT_NOTICE.get(e.thg_contract_type or "")
    return {
        "contract": {"label": e.thg_contract_type or "", "required": rule[1] if rule else None, "unit": rule[2] if rule else "days"},
        "reasons": RES_REASONS, "approvers": [a for a in (approver, "Phòng Nhân sự", "Ban Giám đốc") if a],
        "active": active[0] if active else None, "today": nowdate(),
    }


@frappe.whitelist()
def create_resignation(fields):
    if not RESIGNATION_ENABLED:
        frappe.throw(_("Chức năng xin nghỉ việc chưa mở trên app. Liên hệ Phòng Nhân sự."))
    _require_files_requests()
    f = frappe.parse_json(fields)
    me = _employee()
    if frappe.db.exists(RES_DOCTYPE, {"employee": me, "status": ["in", [RES_STATUS_VALUE[s] for s in RES_PENDING + ("approved",)]]}):
        frappe.throw(_("Bạn đã có đơn xin nghỉ việc đang xử lý hoặc đã duyệt"))
    last_day = f.get("lastDay")
    if not last_day or getdate(last_day) < getdate(nowdate()):
        frappe.throw(_("Chọn ngày làm việc cuối từ hôm nay trở đi"))
    if f.get("reasonCategory") not in RES_REASONS:
        frappe.throw(_("Chọn lý do nghỉ việc"))
    if f.get("reasonCategory") == "Khác" and not (f.get("reasonNote") or "").strip():
        frappe.throw(_("Ghi rõ lý do khi chọn Khác"))
    # Không ký trên app (15/12/2026): đơn trên app để báo trước; nhân viên ký đơn giấy và nộp cho Phòng Nhân sự.
    e = frappe.db.get_value("Employee", me, ["thg_contract_type", "reports_to"], as_dict=True)
    approver_user = _res_manager_step(e.reports_to)[0]
    notice = _notice(e.thg_contract_type, nowdate(), last_day)
    doc = frappe.get_doc({
        "doctype": RES_DOCTYPE, "employee": me, "approver_user": approver_user,
        "status": RES_STATUS_VALUE["pending_manager" if approver_user else "pending_hr"],
        "submitted_on": nowdate(), "last_working_day": last_day,
        "contract_type": e.thg_contract_type or "", "notice_required": notice["required"] or 0,
        "notice_unit": NOTICE_UNIT[notice["unit"]] if notice["required"] is not None else "",
        "notice_given": notice["given"] or 0, "notice_short": 1 if notice["short"] else 0,
        "reason_category": f["reasonCategory"], "reason_note": (f.get("reasonNote") or "").strip(),
        "handover_to": (f.get("handoverTo") or "").strip(), "handover_notes": (f.get("handoverNotes") or "").strip(),
        "history": [{"action": "Gửi đơn", "by_user": frappe.session.user, "at": now_datetime()}],
    }).insert(ignore_permissions=True)
    _res_notify_step(doc)
    return _resignation(doc, me=me)


@frappe.whitelist()
def list_resignations():
    roles, me = _roles(), _employee(required=False)
    names = frappe.get_all(RES_DOCTYPE, pluck="name", order_by="creation desc", limit=200)
    rows = []
    for n in names:
        d = frappe.get_doc(RES_DOCTYPE, n)
        if _res_can_view(d, roles, me):
            rows.append(_resignation(d, roles, me, full=False))
    mine = [r for r in rows if r["mine"]]
    others = [r for r in rows if not r["mine"]]
    todo = [r for r in others if _res_my_task(r)]
    rest = [r for r in others if not _res_my_task(r)]
    return {
        "mine": mine,
        # Việc của bạn (15/12/2026): chờ bạn duyệt, phỏng vấn nghỉ việc bạn phải hẹn hoặc ghi kết quả, mục bàn giao bạn kiểm.
        "todo": todo,
        "open": [r for r in rest if r["status"] in RES_PENDING],
        # Đã duyệt, còn bàn giao hoặc phỏng vấn nghỉ việc nhưng việc đang ở người khác.
        "clearing": [r for r in rest if _res_clearing(r)],
        "done": [r for r in rest if r["status"] not in RES_PENDING and not _res_clearing(r)],
    }


def _res_my_task(r):
    return bool(r["canDecide"] or (r["exit"] and r["exit"]["canSchedule"]) or r["myClearanceLeft"])


def _res_clearing(r):
    return r["status"] == "approved" and bool(r["clearanceLeft"] or r["exitOpen"])


def _res_get(name):
    d = frappe.get_doc(RES_DOCTYPE, name)
    if not _res_can_view(d, _roles(), _employee(required=False)):
        frappe.throw(_("Không tìm thấy đơn, hoặc bạn không có quyền xem"), frappe.DoesNotExistError)
    return d


@frappe.whitelist()
def get_resignation(name):
    return _resignation(_res_get(name))


@frappe.whitelist()
def resignation_file(name, kind="letter"):
    """Mở đơn có chữ ký hoặc ảnh chữ ký, kiểm quyền theo luồng của app (giống applicant_cv)."""
    d = _res_get(name)
    url = d.letter if kind == "letter" else d.signature if kind == "signature" else None
    if not url:
        frappe.throw(_("Đơn này không có file đó"), frappe.DoesNotExistError)
    f = frappe.get_doc("File", {"file_url": url})
    frappe.local.response.filename = f.file_name
    frappe.local.response.filecontent = f.get_content()
    frappe.local.response.type = "download"
    frappe.local.response.display_content_as = "inline"


@frappe.whitelist()
def decide_resignation(name, decision, note=""):
    d = _res_get(name)
    roles = _roles()
    if not _res_can_decide(d, roles):
        frappe.throw(_("Đơn này không chờ bạn duyệt, hoặc đã được xử lý"))
    note = (note or "").strip()
    status = RES_STATUS[d.status]
    if decision == "rejected":
        if not note:
            frappe.throw(_("Nhập lý do từ chối để người gửi biết"))
        d.status = RES_STATUS_VALUE["rejected"]
        d.append("history", {"action": "Từ chối", "by_user": frappe.session.user, "at": now_datetime(), "note": note})
    elif decision == "approved":
        d.append("history", {"action": RES_STEP_ACTION[status], "by_user": frappe.session.user, "at": now_datetime(), "note": note})
        d.status = RES_STATUS_VALUE[RES_NEXT[status]]
        if RES_NEXT[status] == "approved":
            d.exit_status = d.exit_status or EXIT_STATUS_VALUE["todo"]
            if not d.clearance:
                for key, label, owner in CLEARANCE_DEFAULT:
                    d.append("clearance", {"item_key": key, "item": label, "owner_role": CLEARANCE_OWNER_VALUE[owner], "status": "Chưa xong"})
            # Ghi vào hồ sơ nhân viên. Không đổi trạng thái Employee: Phòng Nhân sự đổi sang Left khi tới ngày nghỉ.
            frappe.db.set_value("Employee", d.employee, {
                "resignation_letter_date": d.submitted_on, "relieving_date": d.last_working_day,
                "reason_for_leaving": " · ".join(x for x in (d.reason_category, d.reason_note) if x),
            })
    else:
        frappe.throw(_("Quyết định không hợp lệ"))
    d.save(ignore_permissions=True)
    user = frappe.db.get_value("Employee", d.employee, "user_id")
    final = RES_STATUS[d.status]
    if final == "rejected":
        _res_notify([user], "Đơn xin nghỉ việc của bạn bị từ chối", d, note)
    elif final == "approved":
        _res_notify([user], "Đơn xin nghỉ việc của bạn đã được duyệt", d, note)
        hr_users = set(_role_users(HR_ROLES)) - {user}
        _res_notify(hr_users, f"Ban Giám đốc đã duyệt đơn nghỉ việc của {d.employee_name}", d,
                    "Việc tiếp theo: hẹn phỏng vấn nghỉ việc, kiểm bàn giao")
        _res_notify(set(_role_users(ACCOUNTS_ROLES)) - hr_users, f"Ban Giám đốc đã duyệt đơn nghỉ việc của {d.employee_name}", d,
                    "Việc tiếp theo: kiểm bàn giao tài chính")
    else:
        _res_notify_step(d)
    return _resignation(d, roles)


@frappe.whitelist()
def withdraw_resignation(name):
    d = _res_get(name)
    if d.employee != _employee():
        frappe.throw(_("Chỉ người gửi được rút đơn"))
    if RES_STATUS.get(d.status) not in RES_PENDING:
        frappe.throw(_("Đơn đã duyệt xong hoặc đã đóng, không rút được trên app. Liên hệ Phòng Nhân sự."))
    d.status = RES_STATUS_VALUE["withdrawn"]
    d.append("history", {"action": "Rút đơn", "by_user": frappe.session.user, "at": now_datetime()})
    d.save(ignore_permissions=True)
    return _resignation(d)


@frappe.whitelist()
def update_clearance(name, key, status, note=""):
    d = _res_get(name)
    roles = _roles()
    if RES_STATUS.get(d.status) != "approved":
        frappe.throw(_("Chỉ cập nhật bàn giao khi đơn đã duyệt"))
    if status not in CLEARANCE_STATUS_VALUE:
        frappe.throw(_("Trạng thái không hợp lệ"))
    row = next((c for c in d.clearance if (c.item_key or c.name) == key), None)
    if not row:
        frappe.throw(_("Không tìm thấy mục bàn giao"))
    if not _res_can_clear(CLEARANCE_OWNER.get(row.owner_role, "hr"), roles):
        frappe.throw(_("Mục này do bộ phận khác kiểm tra"), frappe.PermissionError)
    row.status = CLEARANCE_STATUS_VALUE[status]
    row.note = (note or "").strip()
    row.checked_by = frappe.session.user
    row.checked_on = now_datetime()
    d.save(ignore_permissions=True)
    return _resignation(d, roles)


def _exit_get(name, need):
    """Đơn và phần phỏng vấn của người xem; báo lỗi nếu người xem không có quyền `need` (canSchedule)."""
    d = _res_get(name)
    roles = _roles()
    ex = _res_exit(d, roles, d.employee == _employee(required=False), RES_STATUS.get(d.status))
    if not ex or not ex[need]:
        frappe.throw(_("Phỏng vấn nghỉ việc của đơn này đã đóng, hoặc bạn không có quyền với bước này"))
    return d, roles


@frappe.whitelist()
def schedule_exit_interview(name, at, place):
    """Phòng Nhân sự hẹn (hoặc đổi) lịch phỏng vấn nghỉ việc; người nghỉ nhận thông báo."""
    d, roles = _exit_get(name, "canSchedule")
    if not (at or "").strip() or not (place or "").strip():
        frappe.throw(_("Nhập thời gian và địa điểm hoặc link họp"))
    when, place = _parse_interview({"at": at, "place": place})
    d.update({"exit_status": EXIT_STATUS_VALUE["scheduled"], "exit_at": when, "exit_place": place,
              "exit_interviewer": frappe.session.user})
    d.save(ignore_permissions=True)
    user = frappe.db.get_value("Employee", d.employee, "user_id")
    _res_notify([user], f"Phòng Nhân sự hẹn phỏng vấn nghỉ việc lúc {when.strftime('%H:%M, %d/%m/%Y')}", d, place)
    return _resignation(d, roles)


# ---------------------------------------------------------------- quản lý nhân viên (Ban Giám đốc, 14/12/2026)
# Quyền employees.manage (mặc định Ban Giám đốc): xem danh sách toàn công ty, gắn vai trò (role Frappe trên User),
# đổi người quản lý trực tiếp và bộ phận, bật/tắt quyền theo tính năng. Không gỡ được quyền quản lý nhân viên
# hay vai trò Ban Giám đốc của chính mình, để không tự khóa.
def _strip_company(n):
    return (n or "").rsplit(" - ", 1)[0]


def _user_roles(users):
    out = {}
    if users:
        for r in frappe.get_all("Has Role", filters={"parent": ["in", list(users)], "parenttype": "User"},
                                fields=["parent", "role"]):
            out.setdefault(r.parent, set()).add(r.role)
    return out


def _app_roles(frappe_roles):
    return [k for k, names in APP_ROLE_FRAPPE.items() if set(names) & (frappe_roles or set())]


@frappe.whitelist()
def list_employees():
    _require_perm("employees.manage")
    rows = frappe.get_all("Employee", filters={"status": "Active"}, order_by="employee_name asc", limit_page_length=0,
                          fields=["name", "employee_name", "designation", "department", "user_id"])
    roles = _user_roles({r.user_id for r in rows if r.user_id})
    with_reports = set(frappe.get_all("Employee", filters={"status": "Active", "reports_to": ["is", "set"]}, pluck="reports_to"))
    return [{
        "id": r.name, "name": r.employee_name, "designation": r.designation or "", "department": _strip_company(r.department),
        "roles": _app_roles(roles.get(r.user_id)), "hasReports": r.name in with_reports, "hasUser": bool(r.user_id),
    } for r in rows]


@frappe.whitelist()
def get_employee_admin(name):
    _require_perm("employees.manage")
    e = frappe.db.get_value("Employee", name, ["name", "employee_name", "designation", "department", "user_id", "reports_to",
                                               "company_email", "status"], as_dict=True)
    if not e:
        frappe.throw(_("Không tìm thấy nhân viên này"), frappe.DoesNotExistError)
    app_roles = _app_roles(_user_roles([e.user_id]).get(e.user_id) if e.user_id else set())
    has_reports = bool(frappe.db.exists("Employee", {"reports_to": e.name, "status": "Active"}))
    effective_roles = ["employee"] + (["manager"] if "manager" in app_roles or has_reports else []) + [r for r in app_roles if r != "manager"]
    over = _overrides(e.name)
    by_role = _perms_for(effective_roles, {})
    return {
        "id": e.name, "name": e.employee_name, "designation": e.designation or "", "email": e.company_email or e.user_id or "",
        "department": e.department or "", "departmentLabel": _strip_company(e.department),
        "reportsTo": e.reports_to or "", "reportsToName": frappe.db.get_value("Employee", e.reports_to, "employee_name") if e.reports_to else "",
        "roles": app_roles, "hasReports": has_reports, "hasUser": bool(e.user_id), "self": e.name == _employee(required=False),
        "tracked": not (set(app_roles) & {"director"}),
        "perms": [{"key": k, "label": label, "byRole": k in by_role, "override": over.get(k), "effective": over.get(k, k in by_role)}
                  for k, (label, _by) in PERMS.items()],
        "options": {
            "departments": [{"value": d, "label": _strip_company(d)} for d in frappe.get_all("Department", filters={"is_group": 0}, pluck="name", order_by="name")],
            "managers": [{"id": m.name, "name": m.employee_name} for m in frappe.get_all(
                "Employee", filters={"status": "Active", "name": ["!=", e.name]}, fields=["name", "employee_name"],
                order_by="employee_name asc", limit_page_length=0)],
        },
    }


def _reports_cycle(employee, manager):
    seen = set()
    while manager and manager not in seen:
        if manager == employee:
            return True
        seen.add(manager)
        manager = frappe.db.get_value("Employee", manager, "reports_to")
    return False


@frappe.whitelist()
def update_employee_admin(name, changes):
    _require_perm("employees.manage")
    c = frappe.parse_json(changes) or {}
    me = _employee(required=False)
    e = frappe.get_doc("Employee", name)
    is_self = e.name == me

    if "roles" in c:
        want = set(c["roles"] or []) & set(APP_ROLE_FRAPPE)
        if not e.user_id:
            frappe.throw(_("Nhân viên này chưa có tài khoản đăng nhập. Nhờ quản trị Frappe tạo User rồi gắn vai trò."))
        have = set(_app_roles(_user_roles([e.user_id]).get(e.user_id)))
        if is_self and "director" in have and "director" not in want:
            frappe.throw(_("Bạn không tự gỡ vai trò Ban Giám đốc của mình được"))
        if want != have:
            u = frappe.get_doc("User", e.user_id)
            u.flags.ignore_permissions = True
            add = [APP_ROLE_FRAPPE[k][0] for k in want - have]
            remove = [r for k in have - want for r in APP_ROLE_FRAPPE[k]]
            if add:
                u.add_roles(*add)
            if remove:
                u.remove_roles(*remove)

    if "reportsTo" in c or "department" in c:
        reports_to = c.get("reportsTo", e.reports_to) or None
        if reports_to and (reports_to == e.name or _reports_cycle(e.name, reports_to)):
            frappe.throw(_("Trưởng bộ phận được chọn đang báo cáo (trực tiếp hoặc gián tiếp) cho nhân viên này. Chọn người khác."))
        department = c.get("department", e.department) or None
        if department and not frappe.db.exists("Department", department):
            frappe.throw(_("Không tìm thấy bộ phận này"))
        if (reports_to or None) != (e.reports_to or None) or (department or None) != (e.department or None):
            e.reports_to = reports_to
            e.department = department
            e.flags.ignore_permissions = True
            e.save()

    if "overrides" in c:
        over = _overrides(e.name)
        for k, v in (c["overrides"] or {}).items():
            if k not in PERMS:
                continue
            if v is None:
                over.pop(k, None)
            else:
                over[k] = bool(v)
        if is_self and over.get("employees.manage") is False:
            frappe.throw(_("Bạn không tự tắt quyền quản lý nhân viên của mình được"))
        frappe.db.set_value("Employee", e.name, "thg_permission_overrides", frappe.as_json(over) if over else None)

    frappe.local.thg_perms = None
    return get_employee_admin(e.name)


@frappe.whitelist()
def list_notifications(start=0):
    from thg_mobile.notifications import PENDING_SUMMARY, inbox_scope, target
    rows = frappe.get_all("Notification Log", order_by="creation desc, name desc",
                          limit_start=max(0, cint(start)), limit_page_length=50,
                          fields=["name", "subject", "email_content", "document_type", "document_name", "read", "creation",
                                  "thg_mobile_target", "thg_push_reminder"], **inbox_scope())
    kinds = {"Job Applicant": "applicant", RES_DOCTYPE: "resignation", WD_DOCTYPE: "workday", LUNCH_DOCTYPE: "lunch",
             "Job Requisition": "job", "THG Job Post": "job", "THG Attendance Adjustment": "attendance",
             "Employee": "reminder", "THG Newsletter Issue": "newsletter"}
    out = []
    for n in rows:
        if n.thg_push_reminder == PENDING_SUMMARY:
            kind = "approval"
        else:
            kind = "approval" if n.document_type in DOCTYPE_KIND and "chờ duyệt" in (n.subject or "") else "result" if n.document_type in DOCTYPE_KIND else kinds.get(n.document_type, "info")
        out.append({"id": n.name, "kind": kind, "title": html_unescape(frappe.utils.strip_html(n.subject or "")),
                    "body": html_unescape(frappe.utils.strip_html(n.email_content or "")), "at": _iso(n.creation),
                    "read": bool(n.read), "to": target(n)})
    return out


@frappe.whitelist()
def mark_notification_read(name):
    frappe.db.set_value("Notification Log", {"name": name, "for_user": frappe.session.user}, "read", 1)


@frappe.whitelist()
def mark_all_read():
    frappe.db.set_value("Notification Log", {"for_user": frappe.session.user, "read": 0}, "read", 1)


# ---------------------------------------------------------------- service worker
@frappe.whitelist(allow_guest=True, methods=["GET"])
def service_worker():
    """Trả sw.js kèm Service-Worker-Allowed để service worker điều khiển được /thg/."""
    from werkzeug.wrappers import Response

    path = frappe.get_app_path("thg_mobile", "public", "frontend", "sw.js")
    with open(path, encoding="utf-8") as f:
        body = f.read()
    return Response(body, mimetype="application/javascript",
                    headers={"Service-Worker-Allowed": "/thg/", "Cache-Control": "no-cache"})
