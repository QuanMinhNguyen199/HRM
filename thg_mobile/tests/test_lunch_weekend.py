"""Cơm trưa cuối tuần (chốt 25/12/2026): thứ Bảy, Chủ nhật mặc định tắt, nhân viên tự đăng ký khi có ngày làm bù.
Chạy các hàm thật của api.py với frappe giả, không cần site Frappe."""
import ast
import json
import unittest
from datetime import date, datetime, time, timedelta
from pathlib import Path
from types import SimpleNamespace

SOURCE = (Path(__file__).parents[1] / "thg_mobile" / "api.py").read_text(encoding="utf-8")
FUNCS = {"_lunch_start", "_lunch_locked", "_lunch_days", "_lunch_count", "_lunch_today", "_current_period", "_next_month", "_wd_period",
         "get_lunch", "set_lunch_days", "get_lunch_day", "get_lunch_period"}
CONSTS = {"LUNCH_DOCTYPE", "LUNCH_CUTOFF"}
FRI, SAT, SUN = "2026-12-18", "2026-12-19", "2026-12-20"


def as_date(v):
    return v.date() if isinstance(v, datetime) else v if isinstance(v, date) else date.fromisoformat(str(v))


def add_months(d, n):
    d = as_date(d)
    y, m = divmod(d.year * 12 + d.month - 1 + n, 12)
    return date(y, m + 1, d.day)


class LunchWeekendTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 17, 9)  # thứ Năm
        self.choice, self.leaves = {}, []

        def get_all(table, **kw):
            if table == "Employee":
                return [SimpleNamespace(name="E1", employee_name="Demo 1", department="X"),
                        SimpleNamespace(name="E2", employee_name="Demo 2", department="X")]
            if table == "Leave Application":
                return self.leaves
            if table == "THG Lunch Choice":
                return [SimpleNamespace(employee=e, date=d, eat=v) for (e, d), v in self.choice.items()]
            return []

        def insert(values):
            self.choice[(values["employee"], values["date"])] = values["eat"]
        key = lambda f: (f["employee"], f["date"])
        frappe = SimpleNamespace(
            whitelist=lambda *a, **k: (lambda fn: fn), conf={"thg_lunch_start": "2026-10-25"}, get_all=get_all, parse_json=json.loads,
            session=SimpleNamespace(user="u1"), delete_doc=lambda dt, name, **k: self.choice.pop(name),
            get_doc=lambda v: SimpleNamespace(insert=lambda **k: insert(v)),
            db=SimpleNamespace(table_exists=lambda t: True, get_value=lambda dt, f: key(f) if key(f) in self.choice else None,
                               set_value=lambda dt, name, v: self.choice.update({name: v["eat"]})))
        nodes = [n for n in ast.parse(SOURCE).body if (isinstance(n, ast.FunctionDef) and n.name in FUNCS)
                 or (isinstance(n, ast.Assign) and getattr(n.targets[0], "id", None) in CONSTS)]
        self.assertEqual(len(nodes), len(FUNCS) + len(CONSTS))
        env = {"frappe": frappe, "_": lambda s: s, "time": time, "datetime": datetime, "getdate": as_date, "nowdate": lambda: str(self.now.date()),
               "now_datetime": lambda: self.now, "add_days": lambda d, n: as_date(d) + timedelta(days=n), "add_months": add_months,
               "cint": lambda v: int(v or 0), "_d": str, "_employee": lambda *a, **k: "E1", "_public_holidays": lambda *a: {},
               "_lunch_edits": lambda *a: {}, "_lunch_can_view": lambda: True,
               "LUNCH_PRICE": 50000, "LUNCH_COMPANY": 35000, "LUNCH_EMPLOYEE": 15000}
        exec(compile(ast.Module(body=nodes, type_ignores=[]), "api.py", "exec"), env)
        self.api = SimpleNamespace(**{n: env[n] for n in FUNCS})

    def day(self, ds):
        return next(r for r in self.api.get_lunch("2026-12")["days"] if r["date"] == ds)

    def test_weekend_is_listed_but_off_by_default(self):
        self.assertEqual([self.day(d)["eat"] for d in (FRI, SAT, SUN)], [True, False, False])
        self.assertEqual(self.api.get_lunch("2026-12")["planned"], 6)  # 17, 18, 21–24/12

    def test_register_then_cancel_weekend(self):
        self.assertEqual(self.api.set_lunch_days([SAT], 1, "2026-12")["planned"], 7)
        self.assertEqual(self.choice, {("E1", SAT): 1})
        self.assertFalse(self.day(SUN)["eat"])
        self.api.set_lunch_days([SAT], 0, "2026-12")
        self.assertEqual(self.choice, {})

    def test_weekday_opt_out_still_works_even_after_hr_edit(self):
        self.api.set_lunch_days([FRI], 0, "2026-12")
        self.assertEqual(self.choice, {("E1", FRI): 0})
        self.choice[("E1", FRI)] = 1  # Phòng Nhân sự bật lại
        self.api.set_lunch_days([FRI], 0, "2026-12")
        self.assertFalse(self.day(FRI)["eat"])

    def test_weekend_locks_at_cutoff(self):
        self.now = datetime(2026, 12, 19, 10, 20)
        self.assertEqual(self.api.set_lunch_days([SAT], 1, "2026-12")["skipped"], [SAT])

    def test_registered_weekend_is_counted_and_exported(self):
        self.now = datetime(2026, 12, 21, 9)
        before = self.api._lunch_count(["E1"], "2026-11-25", "2026-12-24")["E1"]
        self.choice[("E1", SAT)] = 1
        self.assertEqual(self.api._lunch_count(["E1"], "2026-11-25", "2026-12-24")["E1"], before + 1)
        rows = {r["id"]: r for r in self.api.get_lunch_period("2026-12")["rows"]}
        self.assertEqual((rows["E1"]["marks"][SAT], rows["E1"]["marks"][SUN], rows["E2"]["marks"][SAT]), (1, "", ""))
        self.assertEqual(sum(v == 1 for v in rows["E1"]["marks"].values()), rows["E1"]["count"])

    def test_hr_day_lists_only_registered_people(self):
        self.choice[("E1", SAT)] = 1
        out = self.api.get_lunch_day(SAT)
        self.assertEqual((out["workday"], out["count"], [p["id"] for p in out["eaters"]]), (False, 1, ["E1"]))
        self.assertEqual([(p["id"], p["reason"]) for p in out["skippers"]], [("E2", "off")])

    def test_home_shows_weekend_only_when_registered(self):
        self.now = datetime(2026, 12, 19, 9)
        self.assertIsNone(self.api._lunch_today("E1"))
        self.choice[("E1", SAT)] = 1
        self.assertTrue(self.api._lunch_today("E1")["eat"])

    def test_approved_leave_blocks_weekend(self):
        self.leaves = [SimpleNamespace(employee="E1", from_date=FRI, to_date=SUN, half_day=0, half_day_date=None)]
        self.assertEqual(self.api.set_lunch_days([SAT], 1, "2026-12")["skipped"], [SAT])


if __name__ == "__main__":
    unittest.main()
