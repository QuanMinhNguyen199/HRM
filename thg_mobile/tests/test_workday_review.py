"""Phòng Nhân sự giải quyết phiếu ngày công bị báo sai (chốt 25/12/2026): xác nhận thì tính lại phiếu, từ chối thì giữ số
liệu và bắt buộc lý do. Chạy các hàm thật của api.py với frappe giả, không cần site Frappe."""
import ast
import json
import unittest
from datetime import date, datetime
from pathlib import Path
from types import SimpleNamespace

SOURCE = (Path(__file__).parents[1] / "thg_mobile" / "api.py").read_text(encoding="utf-8")
FUNCS = {"review_workday", "respond_workday", "_wd_publish", "_wd_same", "_wd_out", "_wd_get", "_wd_period"}
CONSTS = {"WD_DOCTYPE", "WD_STATUS", "WD_STATUS_VALUE", "WD_REVIEW"}
NOW = datetime(2026, 12, 25, 9)


class Refused(Exception):
    pass


class Slip(dict):
    __getattr__ = dict.get

    def db_set(self, values):
        self.update(values)


class WorkdayReviewTests(unittest.TestCase):
    def setUp(self):
        self.me, self.can = "E-HR", True
        self.notes = []
        absent = [{"date": "2026-11-20", "days": 1, "type": "", "kind": "absent"}]
        self.slip = Slip(name="W1", employee="E1", employee_name="Demo", department="X", period_start=date(2026, 10, 25),
                         period_end=date(2026, 11, 24), status="Báo sai", published_on=NOW, responded_on=NOW, standard_days=24,
                         worked_days=23, leave_days=1, paid_leave_days=0, unpaid_leave_days=0, absent_days=1, advance_days=0,
                         lunch_count=22, lunch_amount=330000, note="Ngày 20/11 đã có đơn", leave_details=json.dumps(absent))
        self.fresh = {"standard": 24, "worked": 23, "paid": 1, "unpaid": 0, "absent": 0, "advance": 0,
                      "details": [{"date": "2026-11-20", "days": 1, "type": "Nghỉ có phép", "kind": "paid"}]}

        def throw(msg, *a):
            raise Refused(msg)
        frappe = SimpleNamespace(
            whitelist=lambda *a, **k: (lambda fn: fn), throw=throw, PermissionError=Refused, DoesNotExistError=Refused,
            session=SimpleNamespace(user="hr"), get_doc=lambda *a: self.slip, parse_json=json.loads, log_error=lambda **k: None,
            db=SimpleNamespace(set_value=lambda dt, n, v: self.slip.update(v),
                               get_value=lambda dt, *a: "W1" if dt == "THG Workday Confirmation" else "staff"))
        nodes = [n for n in ast.parse(SOURCE).body if (isinstance(n, ast.FunctionDef) and n.name in FUNCS)
                 or (isinstance(n, ast.Assign) and getattr(n.targets[0], "id", None) in CONSTS)]
        self.assertEqual(len(nodes), len(FUNCS) + len(CONSTS))
        env = {"frappe": frappe, "_": lambda s: s, "json": json, "datetime": datetime, "flt": lambda v: float(v or 0),
               "cint": lambda v: int(v or 0), "_d": str, "_iso": str, "now_datetime": lambda: NOW, "nowdate": lambda: "2026-12-25",
               "getdate": lambda v: v if isinstance(v, date) else date.fromisoformat(str(v)), "add_months": lambda d, n: date(2026, 10, 24),
               "add_days": lambda d, n: date(2026, 10, 25), "_leave_roles": dict, "_employee": lambda required=True: self.me,
               "_wd_can_publish": lambda: self.can, "_wd_summaries": lambda *a: {"E1": self.fresh}, "_lunch_count": lambda *a: {"E1": 22},
               "_lunch_salary": lambda *a: None, "LUNCH_EMPLOYEE": 15000, "_perm_users": lambda k: set(), "_role_users": lambda r: [],
               "ACCOUNTS_ROLES": (), "_wd_notify": lambda users, subject, name, body="": self.notes.append((subject, body))}
        exec(compile(ast.Module(body=nodes, type_ignores=[]), "api.py", "exec"), env)
        self.review, self.respond = env["review_workday"], env["respond_workday"]

    def test_accept_recomputes_and_keeps_the_report(self):
        out = self.review("W1", "accepted")
        self.assertEqual((out["status"], out["review"], out["paidLeave"], out["absent"]), ("pending", "accepted", 1, 0))
        self.assertEqual((out["note"], out["reply"], out["canReview"]), ("Ngày 20/11 đã có đơn", "", False))

    def test_accept_refuses_to_resend_identical_figures(self):
        self.fresh.update(paid=0, absent=1, details=json.loads(self.slip.leave_details))
        with self.assertRaisesRegex(Refused, "vẫn ra số cũ"):
            self.review("W1", "accepted")
        self.assertEqual((self.slip.status, self.notes), ("Báo sai", []))

    def test_reject_needs_reason_and_keeps_figures(self):
        with self.assertRaisesRegex(Refused, "lý do"):
            self.review("W1", "rejected", "  ")
        out = self.review("W1", "rejected", "Đơn ngày 20/11 đã bị hủy")
        self.assertEqual((out["status"], out["review"], out["reply"], out["absent"]), ("pending", "rejected", "Đơn ngày 20/11 đã bị hủy", 1))
        self.assertEqual(self.notes, [("Phòng Nhân sự từ chối báo sai phiếu ngày công kỳ 11/2026", "Lý do: Đơn ngày 20/11 đã bị hủy")])
        with self.assertRaisesRegex(Refused, "đã được xử lý"):
            self.review("W1", "accepted")

    def test_first_report_is_still_allowed(self):
        self.slip.update(status="Chờ xác nhận", note="")
        self.me, self.can = "E1", False
        out = self.respond("W1", "disputed", "Ngày 20/11 sai")
        self.assertEqual((out["status"], out["canDispute"]), ("disputed", False))

    def test_only_hr_and_never_own_slip(self):
        self.can = False
        with self.assertRaises(Refused):
            self.review("W1", "accepted")
        self.can, self.me = True, "E1"
        with self.assertRaises(Refused):
            self.review("W1", "rejected", "x")

    def test_employee_sees_reason_then_confirms(self):
        self.review("W1", "rejected", "Lý do mẫu")
        self.me, self.can = "E1", False
        with self.assertRaisesRegex(Refused, "báo sai một lần"):
            self.respond("W1", "disputed", "Vẫn sai")
        out = self.respond("W1", "confirmed")
        self.assertEqual((out["status"], out["reply"], out["note"]), ("confirmed", "Lý do mẫu", "Ngày 20/11 đã có đơn"))


if __name__ == "__main__":
    unittest.main()
