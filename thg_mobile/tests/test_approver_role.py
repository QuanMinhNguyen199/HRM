"""Vai trò người duyệt ghi ở Quá trình xử lý của đơn từ (chốt 28/12/2026). Chạy hàm thật của api.py với frappe giả."""
import ast
import unittest
from pathlib import Path
from types import SimpleNamespace

SOURCE = (Path(__file__).parents[1] / "thg_mobile" / "api.py").read_text(encoding="utf-8")
ROLES = {"lead": ["Employee", "Leave Approver"], "boss": ["Employee", "Leave Approver", "THG Director"], "hrlead": ["HR Manager"]}


class ApproverRoleTests(unittest.TestCase):
    def setUp(self):
        env = {"frappe": SimpleNamespace(get_roles=lambda u: ROLES[u]), "DIRECTOR_ROLES": {"THG Director"}}
        nodes = [n for n in ast.parse(SOURCE).body if isinstance(n, ast.FunctionDef) and n.name in {"_approver_role", "_hr_decides", "_is_director"}]
        exec(compile(ast.Module(body=nodes, type_ignores=[]), "api.py", "exec"), env)
        self.role = env["_approver_role"]

    def test_named_approver(self):
        for kind in ("leave", "wfh", "ot"):
            self.assertEqual([self.role(kind, u) for u in ("lead", "boss", "hrlead")], ["manager", "director", "manager"])

    def test_checkin_is_always_hr_even_when_an_old_request_names_a_manager(self):
        self.assertEqual([self.role("checkin", u) for u in (None, "lead", "boss")], ["hr"] * 3)

    def test_no_approver(self):
        self.assertEqual(self.role("leave", None), "")


if __name__ == "__main__":
    unittest.main()
