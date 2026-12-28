"""Duyệt đơn sửa giờ vào – ra (chốt 28/12/2026): Phòng Nhân sự chỉ duyệt hoặc từ chối, giờ lấy từ đơn của nhân viên, ô để
trống giữ giờ đang tính. Chạy các hàm thật của api.py với frappe giả, không cần site Frappe."""
import ast
import inspect
import json
import unittest
from datetime import date
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock

SOURCE = (Path(__file__).parents[1] / "thg_mobile" / "api.py").read_text(encoding="utf-8")
FUNCS = {"decide_request", "create_request", "correction_times", "_hhmm", "_mins", "_hr_decides"}


class Refused(Exception):
    pass


class Doc(dict):
    __getattr__ = dict.get
    __setattr__ = dict.__setitem__


class CheckinApprovalTests(unittest.TestCase):
    def setUp(self):
        self.day = {"date": "2026-12-22", "in": "08:31", "out": None}
        self.saved = []
        self.doc = Doc(name="CC-1", employee="E1", date=date(2026, 12, 22), time_in=None, time_out="17:35:00",
                       reason="Quên chấm công ra", status="Open", flags=SimpleNamespace(), save=Mock(), submit=Mock(),
                       add_comment=Mock(), meta=SimpleNamespace(has_field=lambda f: True))

        def throw(msg, *a):
            raise Refused(msg)

        def get_doc(values):
            return Doc(values, insert=Mock(side_effect=lambda: self.saved.append(values)))
        frappe = SimpleNamespace(whitelist=lambda *a, **k: (lambda fn: fn), throw=throw, PermissionError=Refused,
                                 session=SimpleNamespace(user="hr"), flags=SimpleNamespace(), parse_json=json.loads,
                                 get_doc=get_doc, db=SimpleNamespace(get_value=lambda *a: None))
        self.rows = Mock(side_effect=lambda emps, a, b, with_off=False: {emps[0]: [self.day] if self.day else []})
        self.adjust = Mock()
        nodes = [n for n in ast.parse(SOURCE).body if isinstance(n, ast.FunctionDef) and n.name in FUNCS]
        for n in nodes:  # bỏ import hrms trong create_request
            n.body = [x for x in n.body if not isinstance(x, ast.ImportFrom)]
        self.env = {"frappe": frappe, "_": lambda s: s, "getdate": lambda v: v if isinstance(v, date) else date.fromisoformat(str(v)),
                    "_rows_by_employee": self.rows, "_apply_adjustment": self.adjust, "_require_perm": Mock(), "_find": lambda n: ("checkin", self.doc),
                    "_employee": lambda *a, **k: "E-ME", "_status": lambda *a: "open", "KINDS": {"checkin": "THG Checkin Correction"},
                    "_serialize": lambda *a: {}, "_require_files_requests": Mock(), "_untracked": lambda e: set()}
        exec(compile(ast.Module(body=nodes, type_ignores=[]), "api.py", "exec"), self.env)

    def test_approval_uses_the_request_and_keeps_the_blank_time(self):
        self.env["decide_request"]("CC-1", "approved")
        self.adjust.assert_called_once_with("E1", "2026-12-22", "08:31", "17:35", "Theo đơn CC-1: Quên chấm công ra", correction="CC-1")
        self.assertEqual((self.doc.status, self.doc.approver), ("Approved", "hr"))
        self.assertEqual(self.doc.decision_note, "Giờ đã chốt: vào 08:31, ra 17:35")

    def test_hr_cannot_send_other_times(self):
        self.assertNotIn("times", inspect.signature(self.env["decide_request"]).parameters)

    def test_approval_without_any_clock_in_is_refused_before_saving(self):
        self.day = None
        with self.assertRaisesRegex(Refused, "Từ chối để nhân viên gửi lại"):
            self.env["decide_request"]("CC-1", "approved")
        self.doc.save.assert_not_called()
        self.adjust.assert_not_called()

    def test_rejection_needs_a_reason_and_never_changes_times(self):
        with self.assertRaises(Refused):
            self.env["decide_request"]("CC-1", "rejected", " ")
        self.env["decide_request"]("CC-1", "rejected", "Máy đã có giờ ra")
        self.assertEqual(self.doc.status, "Rejected")
        self.adjust.assert_not_called()

    def test_weekend_and_holiday_rows_are_included(self):
        self.env["correction_times"]("E1", "2026-12-20", None, "12:00")
        self.assertTrue(self.rows.call_args.kwargs["with_off"])

    def create(self, **f):
        self.env["create_request"]("checkin", json.dumps({"date": "2026-12-22", "reason": "Quên", **f}))

    def test_employee_must_send_complete_times(self):
        self.create(timeOut="17:35")
        self.assertEqual(self.saved[0]["time_in"], None)
        self.day = None
        with self.assertRaisesRegex(Refused, "Nhập cả giờ vào đúng"):
            self.create(timeOut="17:35")
        self.create(timeIn="08:30", timeOut="17:35")
        self.assertEqual(len(self.saved), 2)

    def test_employee_time_must_fit_the_recorded_one(self):
        self.day = {"in": "08:31", "out": "17:50"}
        with self.assertRaisesRegex(Refused, "nhập đủ cả hai giờ đúng"):
            self.create(timeIn="18:00")


if __name__ == "__main__":
    unittest.main()
