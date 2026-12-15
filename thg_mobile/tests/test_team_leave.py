"""Query scope and 3-day leave rules; no Frappe instance required."""
import ast
import unittest
from datetime import date, timedelta
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock


class Row(dict):
    __getattr__ = dict.get


class TeamLeaveTests(unittest.TestCase):
    def setUp(self):
        source = ast.parse((Path(__file__).parents[1] / "thg_mobile" / "api.py").read_text(encoding="utf-8"))
        node = next(n for n in source.body if isinstance(n, ast.FunctionDef) and n.name == "get_team_leave_outlook")
        node.decorator_list = []
        self.today = "2026-12-18"  # Friday
        self.team = [Row(name="E2", employee_name="Demo Staff", department="Engineering - THG")]
        self.requests = []
        self.db = Mock(side_effect=lambda doctype, **kwargs: self.team if doctype == "Employee" else self.requests)
        def getdate(value): return value if isinstance(value, date) else date.fromisoformat(str(value))
        self.require = Mock()
        env = dict(frappe=SimpleNamespace(get_all=self.db), _require=self.require, _employee=lambda: "MANAGER",
                   nowdate=lambda: self.today, getdate=getdate, add_days=lambda value, n: getdate(value) + timedelta(days=n),
                   _has_half_session=lambda: True, HALF_SESSION_FIELD="half_session", HALF_SESSION={"AM": "am", "PM": "pm"})
        exec(compile(ast.Module(body=[node], type_ignores=[]), "api.py", "exec"), env)
        self.run_query = env["get_team_leave_outlook"]

    def test_friday_skips_weekend(self):
        self.assertEqual([d["date"] for d in self.run_query()["days"]], ["2026-12-18", "2026-12-21", "2026-12-22"])

    def test_weekend_starts_on_monday(self):
        self.today = "2026-12-19"
        self.assertEqual([d["date"] for d in self.run_query()["days"]], ["2026-12-21", "2026-12-22", "2026-12-23"])

    def test_query_only_direct_reports_and_submitted_approved_leaves(self):
        self.run_query()
        self.require.assert_called_once_with("manager")
        self.assertEqual(self.db.call_args_list[0].kwargs["filters"], {"reports_to": "MANAGER", "status": "Active"})
        filters = self.db.call_args_list[1].kwargs["filters"]
        self.assertEqual(filters["employee"], ["in", ["E2"]])
        self.assertEqual((filters["status"], filters["docstatus"]), ("Approved", 1))
        self.assertEqual((filters["from_date"], filters["to_date"]), (["<=", "2026-12-22"], [">=", "2026-12-18"]))

    def test_multi_day_leave_and_half_day_only_on_half_date(self):
        self.requests = [Row(employee="E2", from_date="2026-12-17", to_date="2026-12-22", half_day=1,
                             half_day_date="2026-12-21", half_session="PM", leave_type="Annual")]
        days = self.run_query()["days"]
        self.assertEqual([len(d["people"]) for d in days], [1, 1, 1])
        self.assertEqual([d["people"][0]["leaves"][0]["half"] for d in days], [False, True, False])
        self.assertEqual(days[1]["people"][0]["leaves"][0]["session"], "pm")

    def test_two_half_leaves_count_one_employee(self):
        self.requests = [Row(employee="E2", from_date=self.today, to_date=self.today, half_day=1,
                             half_day_date=self.today, half_session=session, leave_type=kind)
                         for session, kind in [("AM", "Annual"), ("PM", "Unpaid")]]
        person = self.run_query()["days"][0]["people"]
        self.assertEqual(len(person), 1)
        self.assertEqual(len(person[0]["leaves"]), 2)

    def test_empty_team_does_not_query_leave_data(self):
        self.team = []
        self.assertEqual([d["people"] for d in self.run_query()["days"]], [[], [], []])
        self.assertEqual(self.db.call_count, 1)


if __name__ == "__main__": unittest.main()
