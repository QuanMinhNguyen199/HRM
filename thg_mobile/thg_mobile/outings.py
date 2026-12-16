"""Lượt ra ngoài lấy từ máy quét mặt; việc riêng được tổng hợp vào giờ dự kiến đủ công.

Từ 16/12/2026 nhân viên không tự bấm Ra ngoài / Đã quay lại trong app: mỗi lần quét OUT có lần quét IN sau nó
trong cùng ngày là một lượt (attendance_outings.scan_pairs). Giờ lấy từ máy, không sửa trong app; quên quét
thì gửi đơn sửa giờ vào – ra. Nhân viên chỉ ghi mục đích, nội dung, lý do.
Mỗi lượt việc riêng tối đa 20 phút; thời gian làm bù cộng dồn trong ngày, không giới hạn 20 phút/ngày.
Trưởng bộ phận chỉ xác nhận lượt báo là việc công ty, được xác nhận nhiều lượt một lần (người dùng chốt 16/12/2026).
Lượt việc riêng quá 20 phút không chờ duyệt: giờ bù đã cộng, nhân viên ghi lý do để trưởng bộ phận nắm.
"""
import json

import frappe
from frappe.utils import add_days, get_datetime, now_datetime

from thg_mobile.attendance_outings import _local, scan_pairs

DOCTYPE = "THG Outing"
KINDS = ("personal", "business")
LIMIT_MIN = 20
PAST_DAY = "Chỉ báo việc công ty hoặc ghi lý do trong ngày ra ngoài."
SCAN_ONLY = "Ra ngoài được ghi bằng quét mặt ở máy chấm công khi ra và khi quay lại. Tải lại app để dùng bản mới."


def _me():
    from thg_mobile.api import _employee
    return _employee()


def _scope():
    # Chỉ trưởng bộ phận và Ban Giám đốc xem, xác nhận lượt ra ngoài của người báo cáo trực tiếp cho mình.
    # Phòng Nhân sự (quyền chấm công toàn công ty) không xem, không duyệt (người dùng chốt 16/12/2026).
    from thg_mobile.api import _roles
    me = _me()
    if "manager" not in _roles() and "director" not in _roles():
        frappe.throw("Bạn không có quyền xem lượt ra ngoài của người khác.", frappe.PermissionError)
    return frappe.get_all("Employee", filters={"reports_to": me, "status": "Active"}, pluck="name")


def _lock_employee(employee):
    # Serialize sync/edit for one employee, including requests from two devices.
    frappe.db.sql("select name from `tabEmployee` where name=%s for update", (employee,))


def _doc(name, manage=False):
    doc = frappe.get_doc(DOCTYPE, name)
    if (manage and (doc.employee == _me() or doc.employee not in _scope())) or (not manage and doc.employee != _me()):
        frappe.throw("Bạn không có quyền xử lý lượt ra ngoài này.", frappe.PermissionError)
    _lock_employee(doc.employee)
    return frappe.get_doc(DOCTYPE, name)


def _values(fields):
    values = frappe.parse_json(fields) if isinstance(fields, str) else fields
    if not isinstance(values, dict):
        frappe.throw("Thông tin ra ngoài không hợp lệ.")
    kind = values.get("kind")
    if kind not in KINDS:
        frappe.throw("Chọn Việc riêng hoặc Đi họp, việc công ty.")
    detail = str(values.get("detail") or "").strip()
    reason = str(values.get("reason") or "").strip()
    if len(detail) > 500 or len(reason) > 500:
        frappe.throw("Tối đa 500 ký tự mỗi ô.")
    if kind == "business" and not detail:
        frappe.throw("Ghi nội dung hoặc địa điểm làm việc để trưởng bộ phận đối chiếu.")
    return {"kind": kind, "detail": detail, "reason": reason}


def _minutes(start, end):
    return max(0, int((get_datetime(end) - get_datetime(start)).total_seconds() // 60))


def _sync_scans(employees, since):
    """Tạo/cập nhật THG Outing (time_source = scan) theo log quét mặt từ `since`.
    Lượt mới mặc định là việc riêng, không chờ duyệt. Lượt không còn trong log (log bị sửa,
    xóa) và chưa có ai ghi gì thì xóa; đã có nội dung, lý do hay kết quả xác nhận thì giữ để đối chiếu."""
    if not employees:
        return
    logs = frappe.get_all("Employee Checkin", filters={"employee": ["in", employees], "time": [">=", since],
                                                       "log_type": ["in", ["IN", "OUT"]]},
                          fields=["employee", "time", "log_type"], order_by="time asc", limit_page_length=0)
    by_emp = {}
    for log in logs:
        by_emp.setdefault(log.employee, []).append((log.time, log.log_type))
    existing = frappe.get_all(DOCTYPE, filters={"employee": ["in", employees], "time_source": "scan", "started_at": [">=", since]},
                              fields=["name", "employee", "kind", "started_at", "ended_at", "detail", "reason", "proposal", "review"],
                              limit_page_length=0)
    have = {(r.employee, str(_local(r.started_at))): r for r in existing}
    seen = set()
    info = {}
    for emp, emp_logs in by_emp.items():
        for start, end in scan_pairs(emp_logs):
            key = (emp, str(start))
            seen.add(key)
            old = have.get(key)
            if old:
                if not old.ended_at or str(_local(old.ended_at)) != str(end):
                    frappe.db.set_value(DOCTYPE, old.name, "ended_at", end)
                # Bản trước 16/12/2026 để lượt việc riêng quá 20 phút ở "chờ xác nhận": nay chỉ ghi nhận.
                if old.kind == "personal" and old.review == "pending" and not old.proposal:
                    frappe.db.set_value(DOCTYPE, old.name, "review", "recorded")
                continue
            _lock_employee(emp)
            if frappe.db.exists(DOCTYPE, {"employee": emp, "time_source": "scan", "started_at": start}):
                continue
            if emp not in info:
                info[emp] = frappe.db.get_value("Employee", emp, ["employee_name", "department"], as_dict=True) or {}
            frappe.get_doc({"doctype": DOCTYPE, "employee": emp, "employee_name": info[emp].get("employee_name"),
                            "department": info[emp].get("department"), "kind": "personal", "detail": "",
                            "started_at": start, "ended_at": end, "time_source": "scan",
                            "review": "recorded"}).insert(ignore_permissions=True)
    for key, r in have.items():
        if key not in seen and not (r.detail or r.reason or r.proposal) and r.review in ("recorded", "pending"):
            frappe.delete_doc(DOCTYPE, r.name, ignore_permissions=True, force=True)


def _full_name(user):
    # Hiện họ tên như các màn khác, không hiện email tài khoản.
    if not user:
        return None
    from frappe.utils import get_fullname
    return get_fullname(user)


def _out(doc, me):
    start = get_datetime(doc.started_at)
    duration = max(0, int(((get_datetime(doc.ended_at) if doc.ended_at else now_datetime()) - start).total_seconds() // 60))
    return {
        "id": doc.name, "employee": {"id": doc.employee, "name": doc.employee_name, "department": doc.department},
        "kind": doc.kind, "detail": doc.detail, "start": str(doc.started_at), "end": str(doc.ended_at) if doc.ended_at else None,
        "minutes": duration, "over": max(0, duration - LIMIT_MIN) if doc.kind == "personal" else 0,
        "review": doc.review, "reason": doc.reason, "reviewNote": doc.review_note,
        "reviewedBy": _full_name(doc.reviewed_by), "reviewedAt": str(doc.reviewed_at) if doc.reviewed_at else None,
        "proposal": frappe.parse_json(doc.proposal) if doc.proposal else None,
        "mine": doc.employee == me, "modified": str(doc.modified),
        "source": getattr(doc, "time_source", None),
    }


@frappe.whitelist()
def list_outings(manage=0):
    me = _me()
    employees = _scope() if str(manage) == "1" else [me]
    cutoff = get_datetime(add_days(now_datetime().date(), -31))
    _sync_scans(employees, cutoff)
    rows = frappe.get_all(DOCTYPE, filters={"employee": ["in", employees or [""]]}, fields=["name", "started_at", "ended_at", "review", "proposal"], order_by="started_at desc")
    # Keep unresolved records even when older than the recent-history window.
    rows = [r for r in rows if not r.ended_at or r.review == "pending" or r.proposal or get_datetime(r.started_at) >= cutoff]
    return {"rows": [_out(frappe.get_doc(DOCTYPE, r.name), me) for r in rows], "now": str(now_datetime()), "limit": LIMIT_MIN}


@frappe.whitelist()
def start_outing(fields=None):
    frappe.throw(SCAN_ONLY)


@frappe.whitelist()
def finish_outing(name=None, reason=""):
    frappe.throw(SCAN_ONLY)


@frappe.whitelist()
def propose_outing(fields=None, name=None):
    frappe.throw(SCAN_ONLY)


@frappe.whitelist()
def update_outing(name, fields):
    """Nhân viên ghi mục đích, nội dung, lý do cho một lượt của mình. Giờ không đổi được.
    Đổi mục đích, hoặc sửa lượt đã được xác nhận, thành đề nghị chờ quản lý; bản gốc giữ nguyên tới khi duyệt."""
    doc, values = _doc(name), _values(fields)
    # Chỉ báo việc công ty hoặc ghi lý do trong ngày ra ngoài (người dùng chốt 16/12/2026).
    if get_datetime(doc.started_at).date() != now_datetime().date():
        frappe.throw(PAST_DAY)
    over = doc.kind == "personal" and doc.ended_at and _minutes(doc.started_at, doc.ended_at) > LIMIT_MIN
    if values["kind"] != doc.kind or doc.review == "approved":
        # Đổi sang việc công ty: nội dung hoặc địa điểm (bắt buộc ở _values) đã là căn cứ để quản lý đối chiếu.
        if values["kind"] != "business" and not values["reason"]:
            frappe.throw("Ghi lý do để trưởng bộ phận xem xét.")
        doc.proposal = json.dumps(values, ensure_ascii=False)
    else:
        if over and not values["reason"]:
            frappe.throw("Lượt việc riêng quá 20 phút: ghi lý do để trưởng bộ phận nắm.")
        doc.detail, doc.reason = values["detail"], values["reason"]
        doc.proposal = None
        # Lượt việc công ty cũ bị trả lại, nhân viên bổ sung: chờ xác nhận lại. Việc riêng không chờ duyệt.
        if doc.review == "rejected" and doc.kind == "business":
            doc.review = "pending"
    doc.save(ignore_permissions=True)
    return _out(doc, _me())


def _needs_review(doc):
    # Cần trưởng bộ phận xác nhận: đề nghị đổi mục đích, hoặc lượt việc công ty còn chờ (bản trước 16/12/2026).
    return bool(doc.proposal) or (doc.review == "pending" and doc.kind == "business" and doc.ended_at)


def _review(doc, decision, note, modified):
    if not modified or str(doc.modified) != modified:
        frappe.throw("Lượt ra ngoài đã thay đổi. Tải lại danh sách trước khi xác nhận.")
    if not _needs_review(doc):
        frappe.throw("Lượt này không còn chờ xác nhận.")
    if doc.proposal:
        p = frappe.parse_json(doc.proposal)
        if decision == "approved":
            # Đề nghị chỉ đổi mục đích, nội dung, lý do; giờ luôn theo máy quét.
            doc.update({"kind": p["kind"], "detail": p["detail"], "reason": p["reason"]})
            doc.review = "approved"
        # Rejected edits leave the original record and its review outcome intact.
        doc.proposal = None
    else:
        doc.review = decision
    doc.review_note, doc.reviewed_by, doc.reviewed_at = note, frappe.session.user, now_datetime()
    doc.save(ignore_permissions=True)
    return doc


def _note(decision, note):
    if decision not in ("approved", "rejected"):
        frappe.throw("Kết quả xác nhận không hợp lệ.")
    note = str(note or "").strip()
    if decision == "rejected" and not note:
        frappe.throw("Nhập lý do chưa xác nhận để nhân viên biết cần sửa gì.")
    if len(note) > 500:
        frappe.throw("Ghi chú tối đa 500 ký tự.")
    return note


@frappe.whitelist()
def review_outing(name, decision, note="", modified=None):
    note = _note(decision, note)
    return _out(_review(_doc(name, manage=True), decision, note, modified), _me())


@frappe.whitelist()
def review_outings(items, decision="approved", note=""):
    """Xác nhận nhiều lượt một lần. items: [{"id", "modified"}]. Mỗi lượt chạy trong savepoint riêng: lượt lỗi được
    hoàn tác và báo lại, các lượt khác vẫn được xử lý (như decide_requests)."""
    items = frappe.parse_json(items) if isinstance(items, str) else items
    if not items:
        frappe.throw("Chọn ít nhất một lượt.")
    note = _note(decision, note)
    done, failed = [], []
    for i, item in enumerate(items[:100]):
        sp = f"thg_outing_{i}"
        frappe.db.savepoint(sp)
        try:
            _review(_doc(item["id"], manage=True), decision, note, item.get("modified"))
            done.append(item["id"])
        except Exception as e:
            frappe.db.rollback(save_point=sp)
            failed.append({"id": item.get("id"), "error": frappe.utils.strip_html(str(e)) or "Không xử lý được lượt này."})
            frappe.local.message_log = []
    return {"done": done, "failed": failed}
