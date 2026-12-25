"""File Excel chấm công (chốt 25/12/2026): mọi nhân viên, từ đầu kỳ lương tới ngày mới nhất. Phòng Nhân sự không sửa giờ
trực tiếp, chỉ qua đơn. Chạy các hàm thật của api.py với frappe giả, không cần site Frappe."""
import ast
import unittest
from datetime import date, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace

from test_attendance_outings import module as clock

SOURCE = (Path(__file__).parents[1] / "thg_mobile" / "api.py").read_text(encoding="utf-8")
FUNCS = {"_hhmm", "_work_day", "_mins", "_rows_by_employee", "_weekend_item", "_day_item", "_missing_out", "get_attendance_export", "_person"}
CONSTS = {"LATE_ALLOWANCE_MIN", "DAY_START_MIN", "LATE_AFTER_MIN", "LUNCH_MIN", "WORK_MIN"}


class Row(dict):
    __getattr__ = dict.get


def log(emp, day, tin, tout=None):
    rows = [Row(employee=emp, time=datetime.fromisoformat(f"{day} {tin}:00"), log_type="IN")]
    return rows + ([Row(employee=emp, time=datetime.fromisoformat(f"{day} {tout}:00"), log_type="OUT")] if tout else [])


class AttendanceExportTests(unittest.TestCase):
    def setUp(self):
        self.today = "2026-12-09"
        self.perm = []
        self.people = [Row(name="E1", employee_name="Demo A", department="X"), Row(name="E2", employee_name="Demo B", department="Y")]
        self.tables = tables = {
            # E1: 25/11 đi muộn 90 phút, 26/11 về sớm 60 phút, 27/11 thiếu giờ ra, thứ Bảy 28/11 có chấm công.
            "Employee Checkin": log("E1", "2026-11-25", "10:30", "18:30") + log("E1", "2026-11-26", "09:00", "17:30")
            + log("E1", "2026-11-27", "08:10") + log("E1", "2026-11-28", "09:30", "12:00") + log("E1", "2026-12-09", "08:00"),
            "Employee": [Row(name="E1", date_of_joining=date(2020, 1, 1)), Row(name="E2", date_of_joining=date(2026, 12, 7))],
        }
        frappe = SimpleNamespace(whitelist=lambda *a, **k: (lambda fn: fn),
                                 get_all=lambda dt, **k: tables.get(dt, []))
        nodes = [n for n in ast.parse(SOURCE).body if (isinstance(n, ast.FunctionDef) and n.name in FUNCS)
                 or (isinstance(n, ast.Assign) and getattr(n.targets[0], "id", None) in CONSTS)]
        self.assertEqual(len(nodes), len(FUNCS) + len(CONSTS))
        as_date = lambda v: v if isinstance(v, date) else date.fromisoformat(str(v)[:10])
        env = {"frappe": frappe, "_": lambda s: s, "getdate": as_date, "add_days": lambda d, n: as_date(d) + timedelta(days=n),
               "nowdate": lambda: self.today, "_require_perm": lambda key, *a: self.perm.append(key),
               "_board_people": lambda scope, dep="": self.people, "_pay_month": lambda d: "2026-12",
               "_pay_bounds": lambda m: (date(2026, 11, 25), min(date(2026, 12, 24), as_date(self.today))),
               "_holidays": lambda *a: {"E1": {"2026-12-01"}}, "_public_holidays": lambda *a: {"E1": {"2026-12-01"}}, "_latest_adjustments": lambda *a: {},
               "_has_half_session": lambda: False, "day_clock": clock.day_clock, "_user_name": str, "_iso": str}
        exec(compile(ast.Module(body=nodes, type_ignores=[]), "api.py", "exec"), env)
        self.export = env["get_attendance_export"]

    def test_every_employee_and_day_up_to_today(self):
        data = self.export()
        self.assertEqual(self.perm, ["attendance.company"])
        self.assertEqual((data["from"], data["until"]), ("2026-11-25", "2026-12-09"))
        self.assertEqual([p["employee"]["id"] for p in data["people"]], ["E1", "E2"])
        a = {d["date"]: d for d in data["people"][0]["days"]}
        self.assertEqual(list(a), sorted(a))
        self.assertEqual(len(a), 15)  # đủ mọi ngày, cả cuối tuần
        # Thứ Bảy tự ghi làm từ xa, Chủ nhật nghỉ; thứ Bảy có chấm công thì hiện giờ, không tính muộn.
        self.assertEqual([a[d]["status"] for d in ("2026-12-05", "2026-11-29", "2026-12-06")], ["wfh", "off", "off"])
        self.assertEqual(a["2026-12-01"]["status"], "holiday")
        self.assertEqual((a["2026-11-28"]["status"], a["2026-11-28"]["in"], a["2026-11-28"]["lateMinutes"]), ("weekend", "09:30", 0))
        self.assertEqual((a["2026-12-02"]["status"], a["2026-12-02"]["in"]), ("absent", None))

    def test_quota_and_missing_out(self):
        r = self.export()["people"][0]
        self.assertEqual((r["total"], r["left"], r["over"]), (150, 0, 30))
        self.assertEqual((r["lateDays"], r["earlyDays"]), (1, 1))
        # Hôm nay chưa chấm ra là đang làm, không tính thiếu giờ ra.
        self.assertEqual([d["date"] for d in r["days"] if d["missingOut"]], ["2026-11-27"])
        self.assertEqual(r["incompleteDays"], 1)

    def test_weekend_follows_real_data_first(self):
        self.tables["Leave Application"] = [Row(employee="E1", from_date="2026-12-04", to_date="2026-12-06", status="Approved", docstatus=1)]
        self.tables["Attendance Request"] = [Row(employee="E1", from_date="2026-11-29", to_date="2026-11-29", reason="On Duty")]
        r = self.export()["people"][0]
        a = {d["date"]: d for d in r["days"]}
        self.assertEqual([a[d]["status"] for d in ("2026-12-05", "2026-12-06", "2026-11-29")], ["leave", "off", "present"])
        self.assertEqual((a["2026-11-29"]["excused"], r["total"]), ("duty", 150))

    def test_days_before_joining_are_left_out(self):
        self.assertEqual([d["date"] for d in self.export()["people"][1]["days"]], ["2026-12-07", "2026-12-08", "2026-12-09"])

    def test_no_direct_edit_endpoint(self):
        self.assertNotIn("def adjust_attendance(", SOURCE)


if __name__ == "__main__":
    unittest.main()
