"""Pure attendance math for personal outings. No check-in records are modified.

Since 16/12/2026 employees no longer tap Ra ngoài in the app: every outing comes from face-scan logs
(Employee Checkin with log_type IN/OUT). An OUT followed later the same day by an IN is one outing.
"""
from datetime import datetime, time, timedelta
from math import ceil
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Asia/Ho_Chi_Minh")


def _local(value):
    dt = value if isinstance(value, datetime) else datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    dt = dt.astimezone(TZ).replace(tzinfo=None) if dt.tzinfo else dt
    return dt.replace(microsecond=0)


def scan_pairs(logs):
    """[(out_at, in_at)] from one employee's typed scans, oldest first.

    logs: iterable of (datetime, log_type). Repeated scans at the door collapse to the first one of the
    run (OUT, OUT, IN, IN -> leave at the first OUT, back at the first IN). The day's last OUT with no IN
    after it is the check-out, not an outing. Untyped scans are ignored here; pairs never cross midnight.
    """
    pairs, out_at = [], None
    for at, kind in sorted((_local(t), k) for t, k in logs if k in ("IN", "OUT")):
        if out_at is not None and out_at.date() != at.date():
            out_at = None
        if kind == "OUT":
            if out_at is None:
                out_at = at
        elif out_at is not None:
            pairs.append((out_at, at))
            out_at = None
    return pairs


def day_clock(logs):
    """{(employee, "YYYY-MM-DD"): {"in": phút, "out": phút}} từ log máy, cũ nhất trước.

    Giờ vào = lần quét IN sớm nhất; giờ ra = lần quét OUT muộn nhất (người dùng chốt 16/12/2026). Lần OUT còn
    lần IN sau nó là lượt ra ngoài giữa ngày, không phải giờ về: ngày đó chưa có giờ ra (thiếu giờ ra, gửi đơn
    sửa giờ), không bị tính về sớm giữa ngày. Máy không ghi IN/OUT thì lần đầu là vào, lần cuối là ra.
    logs: iterable of (employee, datetime, log_type).
    """
    days = {}
    for employee, at, log_type in logs:
        dt = _local(at)
        row = days.setdefault((employee, str(dt.date())), {"in": None, "out": None, "last_in": None})
        m = dt.hour * 60 + dt.minute
        kind = log_type or ("IN" if row["in"] is None else "OUT")
        if kind == "IN":
            if row["in"] is None:
                row["in"] = m
            if log_type:
                row["last_in"] = m
        else:
            row["out"] = m
    for row in days.values():
        if row["out"] is not None and row["last_in"] is not None and row["last_in"] > row["out"]:
            row["out"] = None
        del row["last_in"]
    return days


def personal_outing_time(day, time_in, time_out, rows, now):
    """Union real working-time intervals; round the daily total up once, not each trip.

    Scan (and old live) timestamps count immediately, irrespective of explanation approval. Old manual
    timestamps count after approval. Unresolved overnight timers never imply absence
    on subsequent days. Lunch (12:00–13:30), before clock-in and after clock-out are excluded.
    """
    if not time_in:
        return {"seconds": 0, "minutes": 0}
    now = _local(now)
    date = datetime.fromisoformat(str(day)).date()
    lower = datetime.combine(date, max(time.fromisoformat(time_in), time(8)))
    upper = min(datetime.combine(date + timedelta(days=1), time()),
                datetime.combine(date, time.fromisoformat(time_out)) if time_out else now)
    windows = [(lower, min(upper, datetime.combine(date, time(12)))),
               (max(lower, datetime.combine(date, time(13, 30))), upper)]
    spans = []
    for row in rows or []:
        if row.get("kind") != "personal":
            continue
        if row.get("source") not in ("live", "scan") and not (row.get("review") == "approved" or
                (not row.get("source") and row.get("review") == "recorded")):
            continue
        start = _local(row["start"])
        if not row.get("end") and (start.date() != date or date != now.date()):
            continue
        end = _local(row["end"]) if row.get("end") else now
        for left, right in windows:
            a, b = max(start, left), min(end, right)
            if b > a:
                spans.append((a, b))
    merged = []
    for a, b in sorted(spans):
        if merged and a <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], b))
        else:
            merged.append((a, b))
    seconds = sum((b - a).total_seconds() for a, b in merged)
    return {"seconds": seconds, "minutes": ceil(seconds / 60)}


def load_scan_kinds(employees, start, end):
    """{(employee, "YYYY-MM-DD HH:MM:SS" of the OUT scan): kind} for scan outings the reviewer has
    reclassified (only "business" changes the default "personal")."""
    import frappe
    if not employees or not frappe.db.table_exists("THG Outing"):
        return {}
    rows = frappe.get_all("THG Outing", filters={"employee": ["in", employees], "time_source": "scan", "kind": "business",
        "started_at": ["between", [start, f"{end} 23:59:59"]]}, fields=["employee", "started_at"], limit_page_length=0)
    return {(r.employee, str(_local(r.started_at))): "business" for r in rows}


def scan_outing_rows(logs, kinds, employee):
    """Rows for personal_outing_time from one employee's scans and the reclassified kinds."""
    return [{"kind": kinds.get((employee, str(a)), "personal"), "start": a, "end": b, "source": "scan", "review": "recorded"}
            for a, b in scan_pairs(logs)]
