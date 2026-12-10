"""API cho PWA THG Nội bộ. Mỗi hàm trả đúng cấu trúc dữ liệu như frontend/src/api/mock.js.

TRẠNG THÁI: khung đầu tiên, CHƯA chạy thử trên Frappe HR của THG.
Trước khi dùng cần kiểm tra trên bản dev:
- phiên bản Frappe/HRMS (tên hàm get_leave_details, get_leave_approver có thể khác giữa các bản);
- tên loại nghỉ và cách tính phép năm của THG;
- luồng duyệt thật (Leave Approver, Shift Request Approver, Workflow nếu THG có cấu hình).
"""

import json
from zoneinfo import ZoneInfo

import frappe
from frappe import _
from frappe.utils import (
    add_days,
    cint,
    flt,
    get_datetime,
    get_system_timezone,
    getdate,
    nowdate,
)

# Loại đơn trên app ↔ doctype Frappe HR.
KINDS = {
    "leave": "Leave Application",
    "wfh": "Attendance Request",
    "shift": "Shift Request",
    "checkin": "THG Checkin Correction",
    "ot": "THG Overtime Request",
}
DOCTYPE_KIND = {v: k for k, v in KINDS.items()}
HR_ROLES = {"HR User", "HR Manager"}
MANAGER_ROLES = {"Leave Approver", "HR Manager"}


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
        frappe.throw(_("Tài khoản này chưa gắn với hồ sơ nhân viên. Liên hệ Phòng Nhân sự."), frappe.PermissionError)
    return emp


def _user_name(user):
    return frappe.db.get_value("User", user, "full_name") or user if user else ""


def _roles():
    roles = set(frappe.get_roles())
    me = _employee(required=False)
    out = ["employee"]
    if roles & MANAGER_ROLES or (me and frappe.db.exists("Employee", {"reports_to": me, "status": "Active"})):
        out.append("manager")
    if roles & HR_ROLES:
        out.append("hr")
    return out


def _require(role):
    if role not in _roles():
        frappe.throw(_("Bạn không có quyền thực hiện thao tác này."), frappe.PermissionError)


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
        "reportsTo": manager,
        "shift": shift,
        "roles": _roles(),
    }


# ---------------------------------------------------------------- nghỉ phép
def _leave_details(employee):
    from hrms.hr.doctype.leave_application.leave_application import get_leave_details

    return get_leave_details(employee, nowdate())


@frappe.whitelist()
def get_leave_balances():
    details = _leave_details(_employee())
    out = []
    for name, a in (details.get("leave_allocation") or {}).items():
        out.append({
            "name": name,
            "allocated": flt(a.get("total_leaves")),
            "used": flt(a.get("leaves_taken")),
            "pending": flt(a.get("leaves_pending_approval")),
            "remaining": flt(a.get("remaining_leaves")),
            "unit": "ngày",
            "counts": True,
        })
    for lwp in details.get("lwps") or []:
        out.append({"name": lwp, "allocated": None, "used": 0, "pending": 0, "remaining": None, "unit": "ngày", "counts": False})
    return out


@frappe.whitelist()
def get_form_options():
    from hrms.hr.doctype.leave_application.leave_application import get_leave_approver

    me = _employee()
    balances = get_leave_balances()
    approver = get_leave_approver(me)
    return {
        "leaveTypes": [{"name": b["name"], "remaining": b["remaining"]} for b in balances],
        "shiftTypes": frappe.get_all("Shift Type", pluck="name", order_by="name"),
        "approver": _user_name(approver),
    }


# ---------------------------------------------------------------- đơn từ
def _status(doctype, doc):
    if doctype == "Attendance Request":
        return {0: "open", 1: "approved", 2: "cancelled"}[doc.docstatus]
    s = (doc.status or "").lower()
    if s in ("open", "draft"):
        return "open"
    return s if s in ("approved", "rejected", "cancelled") else "open"


def _fields(kind, doc):
    if kind == "leave":
        return {
            "leaveType": doc.leave_type,
            "mode": "full",
            "from": _d(doc.from_date),
            "to": _d(doc.to_date),
            "halfDay": bool(doc.half_day),
            "totalDays": flt(doc.total_leave_days),
            "reason": doc.description or "",
        }
    if kind == "wfh":
        return {"reasonType": doc.reason, "from": _d(doc.from_date), "to": _d(doc.to_date), "reason": doc.explanation or ""}
    if kind == "shift":
        return {"shiftType": doc.shift_type, "from": _d(doc.from_date), "to": _d(doc.to_date or doc.from_date), "reason": doc.get("thg_reason") or ""}
    if kind == "checkin":
        return {"date": _d(doc.date), "timeIn": _t(doc.time_in), "timeOut": _t(doc.time_out), "reason": doc.reason}
    if kind == "ot":
        return {"date": _d(doc.date), "fromTime": _t(doc.from_time), "toTime": _t(doc.to_time), "minutes": cint(doc.minutes), "reason": doc.reason}
    return {}


def _approver_user(kind, doc):
    if kind == "leave":
        return doc.leave_approver
    if kind in ("shift", "checkin", "ot"):
        return doc.approver
    # Attendance Request không có trường người duyệt: dùng quản lý trực tiếp.
    manager = frappe.db.get_value("Employee", doc.employee, "reports_to")
    return frappe.db.get_value("Employee", manager, "user_id") if manager else None


def _serialize(kind, doc, me=None):
    status = _status(KINDS[kind], doc)
    approver = _approver_user(kind, doc)
    history = [{"at": _iso(doc.creation), "by": doc.employee_name, "action": "submitted"}]
    if status in ("approved", "rejected", "cancelled"):
        note = doc.get("decision_note") or ""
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
        "approver": _user_name(approver),
        "fields": _fields(kind, doc),
        "history": history,
        "mine": doc.employee == me,
        "canDecide": doc.employee != me and status == "open" and approver == frappe.session.user,
    }


def _find(name):
    for kind, doctype in KINDS.items():
        if frappe.db.exists(doctype, name):
            doc = frappe.get_doc(doctype, name)
            doc.check_permission("read")
            return kind, doc
    frappe.throw(_("Không tìm thấy đơn này. Có thể đơn đã bị xóa."), frappe.DoesNotExistError)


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


@frappe.whitelist()
def create_request(kind, fields):
    from hrms.hr.doctype.leave_application.leave_application import get_leave_approver

    if kind not in KINDS:
        frappe.throw(_("Loại đơn không hợp lệ."))
    f = frappe.parse_json(fields)
    me = _employee()
    if kind == "leave":
        if f.get("mode") == "hours":
            # Leave Application chuẩn không có nghỉ theo giờ. Tạm ghi nửa ngày + giờ trong mô tả.
            # Cần THG chốt cách tính (PRODUCT.md, Chưa quyết định).
            date = f["date"]
            doc = frappe.get_doc({
                "doctype": "Leave Application", "employee": me, "leave_type": f["leaveType"],
                "from_date": date, "to_date": date, "half_day": 1, "half_day_date": date,
                "description": f'[{f["fromTime"]}–{f["toTime"]}] {f.get("reason", "")}',
                "leave_approver": get_leave_approver(me), "status": "Open",
            })
        else:
            half = bool(f.get("halfDay")) and f["from"] == f["to"]
            doc = frappe.get_doc({
                "doctype": "Leave Application", "employee": me, "leave_type": f["leaveType"],
                "from_date": f["from"], "to_date": f["to"], "half_day": cint(half),
                "half_day_date": f["from"] if half else None, "description": f.get("reason", ""),
                "leave_approver": get_leave_approver(me), "status": "Open",
            })
    elif kind == "wfh":
        doc = frappe.get_doc({
            "doctype": "Attendance Request", "employee": me, "from_date": f["from"], "to_date": f["to"],
            "reason": f["reasonType"], "explanation": f.get("reason", ""),
        })
    elif kind == "shift":
        doc = frappe.get_doc({
            "doctype": "Shift Request", "employee": me, "shift_type": f["shiftType"],
            "from_date": f["from"], "to_date": f["to"], "status": "Draft",
            "approver": _shift_approver(me),
        })
    else:
        approver = get_leave_approver(me)
        base = {"employee": me, "approver": approver, "status": "Open", "reason": f.get("reason", ""), "date": f["date"]}
        if kind == "checkin":
            doc = frappe.get_doc({"doctype": "THG Checkin Correction", **base, "time_in": f.get("timeIn") or None, "time_out": f.get("timeOut") or None})
        else:
            doc = frappe.get_doc({"doctype": "THG Overtime Request", **base, "from_time": f["fromTime"], "to_time": f["toTime"]})
    doc.insert()
    return _serialize(kind, doc, me)


def _shift_approver(employee):
    approvers = frappe.get_all("Department Approver", filters={
        "parent": frappe.db.get_value("Employee", employee, "department"), "parentfield": "shift_request_approver",
    }, pluck="approver", limit=1)
    if approvers:
        return approvers[0]
    manager = frappe.db.get_value("Employee", employee, "reports_to")
    return frappe.db.get_value("Employee", manager, "user_id") if manager else None


@frappe.whitelist()
def cancel_request(name):
    kind, doc = _find(name)
    if doc.employee != _employee() or _status(KINDS[kind], doc) != "open":
        frappe.throw(_("Chỉ hủy được đơn đang chờ duyệt của bạn."))
    if kind == "wfh" and doc.docstatus == 1:
        doc.cancel()
    elif doc.docstatus == 0:
        doc.status = "Cancelled" if kind != "shift" else doc.status
        if kind == "leave":
            doc.save()
            doc.submit()
        else:
            doc.delete()
            return {**_serialize(kind, doc), "status": "cancelled"}
    return _serialize(kind, doc)


# ---------------------------------------------------------------- duyệt đơn
@frappe.whitelist()
def list_approvals():
    _require("manager")
    user = frappe.session.user
    me = _employee(required=False)
    rows = []
    for kind, doctype in KINDS.items():
        if kind == "wfh":
            reportees = frappe.get_all("Employee", filters={"reports_to": me}, pluck="name") if me else []
            names = frappe.get_all(doctype, filters={"employee": ["in", reportees or [""]]}, pluck="name", order_by="creation desc", limit=50)
        else:
            field = "leave_approver" if kind == "leave" else "approver"
            names = frappe.get_all(doctype, filters={field: user}, pluck="name", order_by="creation desc", limit=50)
        rows += [_serialize(kind, frappe.get_doc(doctype, n), me) for n in names]
    rows.sort(key=lambda r: r["createdAt"], reverse=True)
    return {"pending": [r for r in rows if r["status"] == "open"], "processed": [r for r in rows if r["status"] != "open"][:30]}


@frappe.whitelist()
def decide_request(name, decision, note=""):
    _require("manager")
    if decision not in ("approved", "rejected"):
        frappe.throw(_("Quyết định không hợp lệ."))
    if decision == "rejected" and not (note or "").strip():
        frappe.throw(_("Nhập lý do từ chối để người gửi biết cần sửa gì."))
    kind, doc = _find(name)
    if _status(KINDS[kind], doc) != "open":
        frappe.throw(_("Đơn này đã được xử lý trước đó."))
    if kind == "wfh":
        if decision == "approved":
            doc.submit()
        else:
            doc.add_comment("Comment", note)
            doc.delete()
    else:
        doc.status = decision.capitalize()
        if doc.meta.has_field("decision_note"):
            doc.decision_note = note
        elif note:
            doc.add_comment("Comment", note)
        doc.save()
        doc.submit()
    return _serialize(kind, doc)


@frappe.whitelist()
def get_team():
    _require("manager")
    me = _employee()
    team = frappe.get_all("Employee", filters={"reports_to": me, "status": "Active"},
                          fields=["name", "employee_name", "designation", "department", "date_of_joining"])
    today = nowdate()
    today_rows, leave_rows = [], []
    for e in team:
        base = {"id": e.name, "name": e.employee_name, "designation": e.designation, "department": e.department,
                "probation": False, "dateOfJoining": _d(e.date_of_joining)}
        att = frappe.db.get_value("Attendance", {"employee": e.name, "attendance_date": today, "docstatus": 1},
                                  ["status", "leave_type"], as_dict=True)
        first_in = frappe.db.get_value("Employee Checkin", {"employee": e.name, "time": [">=", today], "log_type": "IN"},
                                       "min(time)")
        if att and att.status == "On Leave":
            state = {"status": "leave", "note": att.leave_type}
        elif att and att.status == "Work From Home":
            state = {"status": "wfh", "in": _t(get_datetime(first_in).time()) if first_in else None}
        elif first_in:
            state = {"status": "present", "in": _t(get_datetime(first_in).time())}
        else:
            state = {"status": "absent"}
        today_rows.append({**base, "today": state})
        alloc = (_leave_details(e.name).get("leave_allocation") or {})
        if alloc:
            # Loại nghỉ có số phép cấp nhiều nhất được coi là phép năm. THG cần xác nhận tên loại nghỉ.
            name, a = max(alloc.items(), key=lambda kv: flt(kv[1].get("total_leaves")))
            leave_rows.append({**base, "leaveType": name, "allocated": flt(a.get("total_leaves")),
                               "used": flt(a.get("leaves_taken")), "pending": flt(a.get("leaves_pending_approval")),
                               "remaining": flt(a.get("remaining_leaves"))})
    return {"today": today_rows, "leave": leave_rows}


# ---------------------------------------------------------------- chấm công
@frappe.whitelist()
def get_attendance():
    me = _employee()
    start = add_days(nowdate(), -29)
    logs = frappe.get_all("Employee Checkin", filters={"employee": me, "time": [">=", start]},
                          fields=["time", "log_type"], order_by="time asc")
    marks = {str(a.attendance_date): a for a in frappe.get_all(
        "Attendance", filters={"employee": me, "attendance_date": [">=", start], "docstatus": 1},
        fields=["attendance_date", "status", "late_entry"])}
    days = {}
    for log in logs:
        d = str(get_datetime(log.time).date())
        row = days.setdefault(d, {"date": d, "in": None, "out": None})
        t = _t(get_datetime(log.time).time())
        if log.log_type == "OUT":
            row["out"] = t
        elif not row["in"]:
            row["in"] = t
    out = []
    for i in range(30):
        d = str(getdate(add_days(nowdate(), -i)))
        if getdate(d).weekday() >= 5:
            continue
        row = days.get(d, {"date": d, "in": None, "out": None})
        m = marks.get(d)
        if m and m.status == "On Leave":
            status = "leave"
        elif m and m.status == "Work From Home":
            status = "wfh"
        elif m and m.late_entry:
            status = "late"
        elif row["in"] or (m and m.status == "Present"):
            status = "present"
        else:
            status = "absent"
        out.append({**row, "status": status})
    return out


# ---------------------------------------------------------------- trang chủ
@frappe.whitelist()
def get_home():
    balances = get_leave_balances()
    counted = [b for b in balances if b["allocated"] is not None]
    annual = max(counted, key=lambda b: b["allocated"]) if counted else None
    others = [b for b in counted if b is not annual]
    mine = list_my_requests()
    today = nowdate()
    upcoming = sorted(
        [r for r in mine if r["kind"] == "leave" and r["status"] in ("open", "approved") and (r["fields"].get("from") or "") >= today],
        key=lambda r: r["fields"]["from"],
    )
    att = get_attendance()
    roles = _roles()
    appraisal = get_appraisal()
    unread = frappe.db.count("Notification Log", {"for_user": frappe.session.user, "read": 0})
    issues = list_issues()
    return {
        "annual": annual and {k: annual[k] for k in ("name", "remaining", "allocated", "used", "pending")},
        "compOff": others[0] if others else None,
        "today": next((a for a in att if a["date"] == today), None),
        "myOpen": [r for r in mine if r["status"] == "open"],
        "upcomingLeave": upcoming[0] if upcoming else None,
        "approvalsPending": len(list_approvals()["pending"]) if "manager" in roles else 0,
        "requisitionsPending": frappe.db.count("Job Requisition", {"status": "Pending"}) if "hr" in roles else 0,
        "feedbackPending": len(appraisal["tasks"]),
        "latestIssue": issues[0] if issues else None,
        "latestJobs": list_jobs()[:2],
        "unread": unread,
    }


# ---------------------------------------------------------------- đánh giá
# Trường Rating của Frappe lưu giá trị 0–1; app dùng thang 1–5 sao.
def _stars(v):
    return round(flt(v) * 5) if v is not None else None


def _template(name):
    t = frappe.get_doc("Appraisal Template", name)
    return {
        "title": t.template_title or t.name,
        "kras": [{"title": k.key_result_area, "weight": flt(k.per_weightage)} for k in t.goals],
        "criteria": [{"title": c.criteria, "weight": flt(c.per_weightage)} for c in t.rating_criteria],
    }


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
        goals = [{"kra": g.kra, "title": g.goal_name, "progress": flt(g.progress)}
                 for g in frappe.get_all("Goal", filters={"employee": me, "appraisal_cycle": a.appraisal_cycle},
                                         fields=["kra", "goal_name", "progress"])]
        fb_avg = sum(_weighted(tpl["criteria"], f["ratings"]) or 0 for f in feedback) / len(feedback) if feedback else None
        mine = {
            "id": a.name, "cycle": cycle.cycle_name,
            "period": {"from": _d(cycle.start_date), "to": _d(cycle.end_date)},
            "template": tpl, "status": "open" if cycle.status == "In Progress" else "closed",
            "goals": goals, "selfRatings": self_ratings, "selfReflection": frappe.utils.strip_html(a.reflections or ""),
            "feedbackReceived": feedback,
            "selfScore": _weighted(tpl["criteria"], self_ratings) if self_ratings else None,
            "feedbackAvg": fb_avg,
            "goalScore": flt(a.total_score) if a.total_score else None,
        }

    # Phiếu cần nhận xét: Appraisal đang mở của nhân viên cấp dưới mà tôi chưa gửi nhận xét.
    tasks, done = [], []
    for a in frappe.get_all("Appraisal", filters={"docstatus": 0, "employee": ["in", frappe.get_all(
            "Employee", filters={"reports_to": me}, pluck="name") or [""]]},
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
        else:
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
            # Tự đánh giá lưu ở bảng con self_ratings của Appraisal (cùng doctype con Employee Feedback Rating).
            "selfDone": bool(frappe.db.count("Employee Feedback Rating",
                                             {"parent": a.name, "parenttype": "Appraisal", "parentfield": "self_ratings"})),
            "feedback": {"taskId": a.name, "status": "submitted" if fb else "pending", "score": score,
                         "submittedAt": _iso(fb.modified) if fb else None},
        })
    return {"members": members}


@frappe.whitelist()
def save_self_appraisal(ratings, reflection=""):
    me = _employee()
    name = frappe.db.get_value("Appraisal", {"employee": me, "docstatus": 0}, "name", order_by="creation desc")
    if not name:
        frappe.throw(_("Không có kỳ đánh giá nào đang mở."))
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
    frappe.throw(_("Không tìm thấy phiếu nhận xét."), frappe.DoesNotExistError)


@frappe.whitelist()
def submit_feedback(name, ratings, comment):
    if not (comment or "").strip():
        frappe.throw(_("Nhận xét bằng chữ là bắt buộc."))
    task = get_feedback_task(name)
    if task["status"] != "pending":
        frappe.throw(_("Phiếu này đã được gửi hoặc kỳ đánh giá đã khóa."))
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
        frappe.throw(_("Không tìm thấy số bản tin này."), frappe.DoesNotExistError)
    content = frappe.parse_json(d.content_json) or {}
    return {**content, "id": d.name, "title": d.title, "week": d.week or None, "year": d.year or None,
            "range": _issue_range(d), "publishedOn": _d(d.published_on), "parse": d.parse_mode or "text",
            "pages": frappe.parse_json(d.page_images_json) or None}


@frappe.whitelist()
def create_issue_from_pdf(file_url, title=""):
    _require("hr")
    from thg_mobile.utils.pdf_job import parse_job_pdf

    file_doc = frappe.get_doc("File", {"file_url": file_url})
    if not file_doc.file_name.lower().endswith(".pdf"):
        frappe.throw(_("Chỉ nhận file PDF."))
    if cint(file_doc.file_size) > 20 * 1024 * 1024:
        frappe.throw(_("File lớn hơn 20 MB. Hãy nén PDF hoặc tách bớt trang."))
    try:
        parsed = parse_job_pdf(file_doc.get_content())
    except Exception as e:
        frappe.throw(_("Không mở được file PDF. File có thể bị hỏng hoặc có mật khẩu. ({0})").format(e))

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
    _require("hr")
    d = frappe.get_doc("THG Newsletter Issue", name)
    if d.published:
        frappe.throw(_("Bản tin này đã đăng."))
    return d


@frappe.whitelist()
def publish_issue(name, title="", exclude=None):
    """Phòng Nhân sự xác nhận sau khi xem trước: sửa tên, bỏ các mục không phải bài, rồi mới đăng."""
    d = _draft(name)
    exclude = set(frappe.parse_json(exclude) or [])
    content = frappe.parse_json(d.content_json) or {}
    articles = [a for a in content.pop("draft_articles", []) if a["id"] not in exclude]
    if d.parse_mode == "text" and not articles:
        frappe.throw(_("Chọn ít nhất một bài để đăng."))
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
        out["sections"] = frappe.parse_json(d.sections_json) or []
    return out


JOB_FIELDS = ["name", "title", "department", "location", "summary", "positions", "deadline", "posted_on", "creation",
              "status", "owner", "job_requisition"]


@frappe.whitelist()
def list_jobs():
    docs = frappe.get_all("THG Job Post", filters={"status": "Published"}, order_by="posted_on desc, creation desc",
                          fields=JOB_FIELDS)
    return [_job(d) for d in docs]


@frappe.whitelist()
def get_job(name):
    d = frappe.get_doc("THG Job Post", name)
    if d.status != "Published" and "hr" not in _roles():
        frappe.throw(_("Tin tuyển dụng này đã được gỡ."), frappe.DoesNotExistError)
    return _job(d, full=True)


@frappe.whitelist()
def get_job_form_options():
    _require("hr")
    strip = lambda n: n.rsplit(" - ", 1)[0]
    return {
        "departments": sorted({strip(n) for n in frappe.get_all("Department", filters={"is_group": 0}, pluck="name")}),
        "designations": frappe.get_all("Designation", pluck="name", order_by="name"),
        # Địa điểm làm việc: lấy từ Branch nếu THG dùng; chưa xác nhận.
        "locations": frappe.get_all("Branch", pluck="name", order_by="name"),
    }


def _clean_job(data):
    data = frappe.parse_json(data) or {}
    title = (data.get("title") or "").strip()
    if not title:
        frappe.throw(_("Nhập tên vị trí."))
    sections = [s for s in data.get("sections") or []
                if (s.get("heading") or "").strip() and (s.get("items") or (s.get("text") or "").strip())]
    return data, {
        "title": title, "department": (data.get("department") or "").strip(),
        "location": (data.get("location") or "").strip(), "positions": cint(data.get("positions")) or None,
        "deadline": data.get("deadline") or None, "summary": (data.get("summary") or "").strip(),
        "sections_json": json.dumps(sections, ensure_ascii=False), "parse_mode": "text",
    }


@frappe.whitelist()
def create_job(data):
    _require("hr")
    raw, fields = _clean_job(data)
    req = raw.get("requisitionId")
    if req:
        status = frappe.db.get_value("Job Requisition", req, "status")
        if status != "Open & Approved":
            frappe.throw(_("Đề nghị {0} chưa được duyệt nên chưa đăng tin được.").format(req))
    doc = frappe.get_doc({"doctype": "THG Job Post", **fields, "status": "Published", "posted_on": nowdate(),
                          "job_requisition": req or None}).insert()
    return _job(doc, full=True)


@frappe.whitelist()
def update_job(name, data):
    _require("hr")
    _, fields = _clean_job(data)
    d = frappe.get_doc("THG Job Post", name)
    d.update(fields)
    d.save()
    return _job(d, full=True)


@frappe.whitelist()
def unpublish_job(name):
    _require("hr")
    frappe.get_doc("THG Job Post", name).db_set("status", "Unpublished")


# ---------------------------------------------------------------- đề nghị tuyển dụng
# Doctype chuẩn Job Requisition của Frappe HR. Trưởng bộ phận gửi, Phòng Nhân sự duyệt hoặc từ chối.
# THG dùng đủ sáu trạng thái (xác nhận 10/12/2026).
REQ_STATUS = {"Pending": "open", "Open & Approved": "approved", "Rejected": "rejected", "Cancelled": "cancelled",
              "On Hold": "on_hold", "Filled": "filled"}
REQ_DECISION = {"approved": "Open & Approved", "rejected": "Rejected", "on_hold": "On Hold"}


def _req_note(name):
    c = frappe.get_all("Comment", filters={"reference_doctype": "Job Requisition", "reference_name": name,
                                           "comment_type": "Comment"}, fields=["content"], order_by="creation desc",
                       limit=1)
    return frappe.utils.strip_html(c[0].content) if c else None


def _req_history(d):
    """Lịch sử đổi trạng thái lấy từ Version (track_changes của Job Requisition), ghi chú lấy từ Comment
    gần nhất sau mỗi lần đổi. Không có Version thì chỉ dựng được bước gửi và trạng thái hiện tại."""
    out = [{"at": _iso(d.creation), "by": d.requested_by_name, "action": "submitted"}]
    comments = frappe.get_all("Comment", filters={"reference_doctype": "Job Requisition", "reference_name": d.name,
                                                  "comment_type": "Comment"}, fields=["content", "creation"],
                              order_by="creation asc")
    versions = frappe.get_all("Version", filters={"ref_doctype": "Job Requisition", "docname": d.name},
                              fields=["data", "owner", "creation"], order_by="creation asc")
    for v in versions:
        for field, _old, new in (frappe.parse_json(v.data) or {}).get("changed", []):
            if field == "status" and new in REQ_STATUS and new != "Pending":
                note = next((frappe.utils.strip_html(c.content) for c in comments
                             if get_datetime(c.creation) >= get_datetime(v.creation)), None)
                out.append({"at": _iso(v.creation), "by": _user_name(v.owner), "action": REQ_STATUS[new], "note": note})
    if len(out) == 1 and d.status != "Pending":
        out.append({"at": _iso(d.modified), "by": _user_name(d.modified_by), "action": REQ_STATUS.get(d.status, "open"),
                    "note": _req_note(d.name)})
    return out


def _requisition(d, me=None):
    status = REQ_STATUS.get(d.status, "open")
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
    }


def _visible_requisitions(limit=100):
    """HR thấy mọi đề nghị; trưởng bộ phận thấy đề nghị mình gửi và của bộ phận mình."""
    roles = _roles()
    if "hr" in roles:
        or_filters = None
    elif "manager" in roles:
        me = _employee()
        or_filters = {"requested_by": me, "department": frappe.db.get_value("Employee", me, "department")}
    else:
        frappe.throw(_("Bạn không có quyền xem đề nghị tuyển dụng."), frappe.PermissionError)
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
        frappe.throw(_("Không tìm thấy đề nghị này, hoặc bạn không có quyền xem."), frappe.DoesNotExistError)
    return _requisition(frappe.get_doc("Job Requisition", name))


@frappe.whitelist()
def create_requisition(fields):
    _require("manager")
    f = frappe.parse_json(fields)
    if not f.get("designation") or not cint(f.get("positions")) or not (f.get("reason") or "").strip():
        frappe.throw(_("Còn thiếu vị trí, số lượng hoặc lý do."))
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
def decide_requisition(name, decision, note=""):
    _require("hr")
    if decision not in REQ_DECISION:
        frappe.throw(_("Quyết định không hợp lệ."))
    if decision == "rejected" and not (note or "").strip():
        frappe.throw(_("Nhập lý do từ chối để trưởng bộ phận biết cần bổ sung gì."))
    d = frappe.get_doc("Job Requisition", name)
    allowed = ("Pending",) if decision == "on_hold" else ("Pending", "On Hold")
    if d.status not in allowed:
        frappe.throw(_("Đề nghị này đã được xử lý trước đó."))
    d.status = REQ_DECISION[decision]
    d.save()
    if (note or "").strip():
        d.add_comment("Comment", note.strip())
    return _requisition(d)


@frappe.whitelist()
def cancel_requisition(name):
    d = frappe.get_doc("Job Requisition", name)
    if d.requested_by != _employee():
        frappe.throw(_("Chỉ người gửi được hủy đề nghị."))
    if d.status not in ("Pending", "On Hold"):
        frappe.throw(_("Chỉ hủy được đề nghị đang chờ duyệt hoặc tạm hoãn."))
    d.status = "Cancelled"
    d.save()


@frappe.whitelist()
def mark_requisition_filled(name, unpublish=1):
    """Đã tuyển đủ người. Mặc định gỡ luôn tin tuyển dụng đang đăng theo đề nghị này."""
    _require("hr")
    d = frappe.get_doc("Job Requisition", name)
    if d.status != "Open & Approved":
        frappe.throw(_("Chỉ đề nghị đã duyệt mới đánh dấu đã tuyển đủ được."))
    if cint(unpublish):
        for job in frappe.get_all("THG Job Post", filters={"job_requisition": name, "status": "Published"}, pluck="name"):
            frappe.db.set_value("THG Job Post", job, "status", "Unpublished")
    d.status = "Filled"
    d.completed_on = nowdate()
    d.save()
    return _requisition(d)


# ---------------------------------------------------------------- thông báo
@frappe.whitelist()
def list_notifications():
    rows = frappe.get_all("Notification Log", filters={"for_user": frappe.session.user}, order_by="creation desc", limit=50,
                          fields=["name", "subject", "document_type", "document_name", "read", "creation"])
    out = []
    for n in rows:
        kind = DOCTYPE_KIND.get(n.document_type)
        if kind:
            to = {"name": "request", "params": {"id": n.document_name}}
        elif n.document_type == "THG Newsletter Issue":
            to = {"name": "issue", "params": {"id": n.document_name}}
        elif n.document_type == "THG Job Post":
            to = {"name": "job", "params": {"id": n.document_name}}
        elif n.document_type == "Job Requisition":
            to = {"name": "requisition", "params": {"id": n.document_name}}
        elif n.document_type in ("Appraisal", "Employee Performance Feedback"):
            to = {"name": "appraisal"}
        else:
            to = {"name": "home"}
        out.append({"id": n.name, "kind": "result" if kind else "info", "title": frappe.utils.strip_html(n.subject or ""),
                    "body": "", "at": _iso(n.creation), "read": bool(n.read), "to": to})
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
