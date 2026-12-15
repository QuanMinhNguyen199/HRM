"""Pure attendance math for personal outings. No check-in records are modified."""
from datetime import datetime, time, timedelta
from math import ceil
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Asia/Ho_Chi_Minh")


def _local(value):
    dt = value if isinstance(value, datetime) else datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    dt = dt.astimezone(TZ).replace(tzinfo=None) if dt.tzinfo else dt
    return dt.replace(microsecond=0)


def personal_outing_time(day, time_in, time_out, rows, now):
    """Union real working-time intervals; round the daily total up once, not each trip.

    Live timestamps count immediately, irrespective of explanation approval. Manual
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
        if row.get("source") != "live" and not (row.get("review") == "approved" or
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


def load_personal_outings(employees, start, end):
    import frappe
    if not employees or not frappe.db.table_exists("THG Outing"):
        return {}
    fields = ["employee", "kind", "review", "started_at", "ended_at"]
    if frappe.get_meta("THG Outing").has_field("time_source"):
        fields.append("time_source")
    rows = frappe.get_all("THG Outing", filters={"employee": ["in", employees], "kind": "personal",
        "started_at": ["<=", f"{end} 23:59:59"]},
        or_filters=[["THG Outing", "ended_at", ">=", start], ["THG Outing", "ended_at", "is", "not set"]],
        fields=fields, limit_page_length=0)
    out = {}
    for row in rows:
        out.setdefault(row.employee, []).append({"kind": row.kind, "review": row.review,
            "start": row.started_at, "end": row.ended_at, "source": row.get("time_source")})
    return out
