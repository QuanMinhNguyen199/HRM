"""Ban Giám đốc duyệt đơn của trưởng bộ phận, không duyệt đơn của nhân viên (chốt 28/12/2026). Chạy hàm thật của api.py."""
import ast
import sys
import types
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

SOURCE = (Path(__file__).parents[1] / "thg_mobile" / "api.py").read_text(encoding="utf-8")
FUNCS = {"_is_director", "_is_head", "_decides_requests", "_line_manager", "_request_approver", "_need_approver", "_manager_user"}
HRMS = "hrms.hr.doctype.leave_application.leave_application"


class DirectorApprovalTests(unittest.TestCase):
    def setUp(self):
        # nhân viên: (tài khoản, quản lý trực tiếp, người duyệt theo Frappe HR)
        self.people = {
            "BOSS": ("boss", None, None),
            "LEAD": ("lead", "BOSS", "boss"),
            "SELF": ("self", "BOSS", "self"),       # bộ phận đặt chính trưởng bộ phận làm người duyệt
            "SUB": ("sub", "LEAD", "lead"),         # trưởng nhóm dưới trưởng bộ phận
            "STAFF": ("staff", "LEAD", "lead"),
            "ROUTED": ("routed", "LEAD", "boss"),   # Frappe HR trỏ nhân viên tới Ban Giám đốc
            "ALONE": ("alone", "BOSS", "boss"),     # nhân viên báo cáo thẳng cho Ban Giám đốc
            "NONE": ("none", None, None),
        }
        heads = {"boss", "lead", "self", "sub"}

        def get_value(_dt, name, field):
            user, manager, _a = self.people[name]
            return {"user_id": user, "reports_to": manager}[field]

        def throw(message, *_a):
            raise ValueError(message)

        frappe = SimpleNamespace(db=SimpleNamespace(get_value=get_value), throw=throw,
                                 get_roles=lambda u: ["THG Director"] if u == "boss" else [])
        self.env = {"frappe": frappe, "DIRECTOR_ROLES": {"THG Director"}, "_": lambda s: s,
                    "_roles": lambda u: ["employee"] + (["manager"] if u in heads else [])}
        nodes = [n for n in ast.parse(SOURCE).body if isinstance(n, ast.FunctionDef) and n.name in FUNCS]
        self.assertEqual({n.name for n in nodes}, FUNCS)
        exec(compile(ast.Module(body=nodes, type_ignores=[]), "api.py", "exec"), self.env)
        leave = types.ModuleType(HRMS)
        leave.get_leave_approver = lambda e: self.people[e][2]
        parts = HRMS.split(".")
        mods = {".".join(parts[:i]): types.ModuleType(".".join(parts[:i])) for i in range(1, len(parts))}
        patcher = patch.dict(sys.modules, {**mods, HRMS: leave})
        patcher.start()
        self.addCleanup(patcher.stop)

    def approver(self, employee):
        return self.env["_request_approver"](employee)

    def test_head_goes_to_the_director(self):
        self.assertEqual([self.approver(e) for e in ("LEAD", "SELF")], ["boss", "boss"])
        self.assertEqual(self.env["_line_manager"]("LEAD"), "boss")

    def test_team_lead_below_a_head_stays_with_that_head(self):
        self.assertEqual(self.approver("SUB"), "lead")

    def test_staff_never_goes_to_the_director(self):
        self.assertEqual([self.approver(e) for e in ("STAFF", "ROUTED")], ["lead", "lead"])
        self.assertIsNone(self.approver("ALONE"))
        self.assertIsNone(self.env["_line_manager"]("ALONE"))

    def test_staff_without_a_head_is_told_before_sending(self):
        with self.assertRaisesRegex(ValueError, "chưa có trưởng bộ phận"):
            self.env["_need_approver"]("ALONE", self.approver("ALONE"))
        # Hồ sơ chưa đặt ai ở trên: giữ như trước, không chặn.
        self.assertIsNone(self.env["_need_approver"]("NONE", self.approver("NONE")))
        self.assertEqual(self.env["_need_approver"]("STAFF", "lead"), "lead")

    def test_who_opens_the_approval_list(self):
        self.assertEqual([self.env["_decides_requests"](r) for r in (["employee", "director"], ["employee", "manager"], ["employee", "hr"])],
                         [True, True, False])


if __name__ == "__main__":
    unittest.main()
