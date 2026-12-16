"""Ghi nhận ra ngoài; việc riêng được tổng hợp vào giờ dự kiến đủ công.

Mỗi lượt việc riêng tối đa 20 phút; thời gian làm bù cộng dồn trong ngày, không giới hạn 20 phút/ngày.
"""
import json

import frappe
from frappe.utils import add_days, get_datetime, now_datetime

DOCTYPE = "THG Outing"
KINDS = ("personal", "business")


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
    # Serialize create/return/edit for one employee, including requests from two devices.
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
    if not detail or len(detail) > 500 or len(reason) > 500:
        frappe.throw("Nhập nội dung ngắn, tối đa 500 ký tự mỗi ô.")
    return {"kind": kind, "detail": detail, "reason": reason}


def _times(start, end, employee, exclude=None):
    if not start or not end:
        frappe.throw("Nhập đủ giờ ra và giờ quay lại.")
    try:
        start, end = get_datetime(start), get_datetime(end)
    except (ValueError, TypeError):
        frappe.throw("Giờ ra hoặc giờ quay lại không hợp lệ.")
    if start.tzinfo is not None or end.tzinfo is not None:
        frappe.throw("Nhập giờ thực tế theo giờ Việt Nam, không kèm múi giờ khác.")
    now = now_datetime()
    if end <= start or end > now or start > now:
        frappe.throw("Giờ quay lại phải sau giờ ra và không ở tương lai.")
    if start < get_datetime(add_days(now.date(), -31)):
        frappe.throw("Chỉ bổ sung hoặc sửa lượt ra ngoài trong 31 ngày gần nhất. Liên hệ Phòng Nhân sự cho kỳ cũ hơn.")
    rows = frappe.get_all(DOCTYPE, filters={"employee": employee}, fields=["name", "started_at", "ended_at", "review"])
    for row in rows:
        if row.name == exclude or row.review == "rejected":
            continue
        other_end = get_datetime(row.ended_at) if row.ended_at else now
        if start < other_end and end > get_datetime(row.started_at):
            frappe.throw("Khoảng giờ trùng với lượt ra ngoài khác. Kiểm tra lại lịch sử.")
    return start, end


def _out(doc, me):
    start = get_datetime(doc.started_at)
    duration = max(0, int(((get_datetime(doc.ended_at) if doc.ended_at else now_datetime()) - start).total_seconds() // 60))
    return {
        "id": doc.name, "employee": {"id": doc.employee, "name": doc.employee_name, "department": doc.department},
        "kind": doc.kind, "detail": doc.detail, "start": str(doc.started_at), "end": str(doc.ended_at) if doc.ended_at else None,
        "minutes": duration, "over": max(0, duration - 20) if doc.kind == "personal" else 0,
        "review": doc.review, "reason": doc.reason, "reviewNote": doc.review_note,
        "reviewedBy": doc.reviewed_by, "reviewedAt": str(doc.reviewed_at) if doc.reviewed_at else None,
        "proposal": frappe.parse_json(doc.proposal) if doc.proposal else None,
        "mine": doc.employee == me, "modified": str(doc.modified),
        "source": getattr(doc, "time_source", None),
    }


@frappe.whitelist()
def list_outings(manage=0):
    me = _me()
    employees = _scope() if str(manage) == "1" else [me]
    rows = frappe.get_all(DOCTYPE, filters={"employee": ["in", employees or [""]]}, fields=["name", "started_at", "ended_at", "review", "proposal"], order_by="started_at desc")
    # Keep unresolved records even when older than the recent-history window.
    cutoff = get_datetime(add_days(now_datetime().date(), -31))
    rows = [r for r in rows if not r.ended_at or r.review == "pending" or r.proposal or get_datetime(r.started_at) >= cutoff]
    return {"rows": [_out(frappe.get_doc(DOCTYPE, r.name), me) for r in rows], "now": str(now_datetime()), "limit": 20}


@frappe.whitelist()
def start_outing(fields):
    me, values = _me(), _values(fields)
    _lock_employee(me)
    if frappe.db.exists(DOCTYPE, {"employee": me, "ended_at": ["is", "not set"]}):
        frappe.throw("Bạn đang có lượt ra ngoài chưa ghi nhận giờ quay lại.")
    emp = frappe.db.get_value("Employee", me, ["employee_name", "department"], as_dict=True)
    doc = frappe.get_doc({"doctype": DOCTYPE, "employee": me, "employee_name": emp.employee_name,
                           "department": emp.department, "started_at": now_datetime(),
                           **values, "time_source": "live", "review": "pending" if values["kind"] == "business" else "recorded"})
    doc.insert(ignore_permissions=True)
    return _out(doc, me)


@frappe.whitelist()
def finish_outing(name, reason=""):
    doc = _doc(name)
    if doc.proposal:
        frappe.throw("Giờ bổ sung đang chờ xác nhận. Hãy đợi quản lý xử lý trước khi đổi giờ quay lại.")
    if doc.ended_at:
        # An over-limit explanation is added after the clock has already stopped.
        explanation = str(reason or "").strip()
        if explanation:
            if doc.review != "pending":
                frappe.throw("Lượt đã được xác nhận. Dùng Đề nghị sửa để thay đổi thông tin.")
            if len(explanation) > 500:
                frappe.throw("Giải trình tối đa 500 ký tự.")
            doc.reason = explanation
            doc.save(ignore_permissions=True)
        return _out(doc, _me())  # Idempotent return button.
    doc.ended_at = now_datetime()
    doc.reason = str(reason or "").strip()[:500]
    minutes = (get_datetime(doc.ended_at) - get_datetime(doc.started_at)).total_seconds() / 60
    if doc.kind == "business" or minutes > 20:
        doc.review = "pending"
    doc.save(ignore_permissions=True)
    return _out(doc, _me())


@frappe.whitelist()
def propose_outing(fields, name=None):
    me, values = _me(), _values(fields)
    raw = frappe.parse_json(fields) if isinstance(fields, str) else fields
    if not values["reason"]:
        frappe.throw("Ghi lý do bổ sung hoặc sửa giờ để quản lý kiểm tra.")
    _lock_employee(me)
    doc = _doc(name) if name else None
    start, end = _times(raw.get("start"), raw.get("end"), me, name)
    values.update(start=str(start), end=str(end))
    if doc:
        # The original stays intact until a reviewer accepts the proposal.
        doc.proposal = json.dumps(values, ensure_ascii=False)
    else:
        emp = frappe.db.get_value("Employee", me, ["employee_name", "department"], as_dict=True)
        doc = frappe.get_doc({"doctype": DOCTYPE, "employee": me, "employee_name": emp.employee_name,
                               "department": emp.department, "kind": values["kind"], "detail": values["detail"],
                               "started_at": start, "ended_at": end, "reason": values["reason"], "review": "pending", "time_source": "manual"})
    doc.save(ignore_permissions=True)
    return _out(doc, me)


@frappe.whitelist()
def review_outing(name, decision, note="", modified=None):
    if decision not in ("approved", "rejected"):
        frappe.throw("Kết quả xác nhận không hợp lệ.")
    doc = _doc(name, manage=True)
    if not modified or str(doc.modified) != modified:
        frappe.throw("Lượt ra ngoài đã thay đổi. Tải lại danh sách trước khi xác nhận.")
    if not doc.proposal and (not doc.ended_at or doc.review not in ("pending", "recorded")):
        frappe.throw("Lượt này không còn chờ xác nhận.")
    note = str(note or "").strip()
    if decision == "rejected" and not note:
        frappe.throw("Nhập lý do chưa xác nhận để nhân viên biết cần sửa gì.")
    if len(note) > 500:
        frappe.throw("Ghi chú tối đa 500 ký tự.")
    if doc.proposal:
        p = frappe.parse_json(doc.proposal)
        if decision == "approved":
            start, end = _times(p["start"], p["end"], doc.employee, doc.name)
            doc.update({"kind": p["kind"], "detail": p["detail"], "started_at": start, "ended_at": end, "reason": p["reason"]})
            doc.review = "approved"
        # Rejected edits leave the original record and its review outcome intact.
        doc.proposal = None
    else:
        doc.review = decision
    doc.review_note, doc.reviewed_by, doc.reviewed_at = note, frappe.session.user, now_datetime()
    doc.save(ignore_permissions=True)
    return _out(doc, _me())
