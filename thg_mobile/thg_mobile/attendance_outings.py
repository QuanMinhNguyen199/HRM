"""Machine attendance clock rules, retained after retiring the outings feature."""
from datetime import datetime
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Asia/Ho_Chi_Minh")


def _local(value):
    dt = value if isinstance(value, datetime) else datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    dt = dt.astimezone(TZ).replace(tzinfo=None) if dt.tzinfo else dt
    return dt.replace(microsecond=0)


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
