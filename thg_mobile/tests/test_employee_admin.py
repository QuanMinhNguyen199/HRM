"""Quản lý nhân viên trên app (29/12/2026): vai trò chỉ gán trong Frappe Desk, app chỉ đổi bộ phận, người quản lý và quyền riêng."""
import ast
import json
import types
import unittest
from pathlib import Path

NAMES = {"update_employee_admin", "_reports_cycle"}


class Refused(Exception):
    pass


class EmployeeAdminTests(unittest.TestCase):
    def setUp(self):
        self.loaded, self.saved, self.written = [], [], []
        self.employee = types.SimpleNamespace(
            name="E1", user_id="a@example.com", reports_to=None, department="Kỹ thuật", flags=types.SimpleNamespace(),
            save=lambda: self.saved.append((self.employee.reports_to, self.employee.department)))

        def throw(message, *_a):
            raise Refused(message)

        def get_doc(doctype, _name):
            self.loaded.append(doctype)
            return self.employee

        frappe = types.SimpleNamespace(
            whitelist=lambda **_k: lambda fn: fn, throw=throw, get_doc=get_doc, PermissionError=Refused,
            parse_json=json.loads, as_json=json.dumps, local=types.SimpleNamespace(thg_perms=None),
            db=types.SimpleNamespace(exists=lambda *_a: True, get_value=lambda *_a: None,
                                     set_value=lambda *a: self.written.append(a)))
        env = {"frappe": frappe, "_": lambda s: s, "_require_perm": lambda _k: None, "_employee": lambda required=True: "E9",
               "_overrides": lambda _e: {}, "PERMS": {"news.publish": (), "employees.manage": ()},
               "get_employee_admin": lambda name: name}
        tree = ast.parse((Path(__file__).parents[1] / "thg_mobile" / "api.py").read_text(encoding="utf-8"))
        body = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in NAMES]
        exec(compile(ast.Module(body=body, type_ignores=[]), "api.py", "exec"), env)
        self.update = env["update_employee_admin"]

    def test_role_change_is_refused_and_nothing_is_saved(self):
        for roles in (["hr"], []):
            with self.assertRaisesRegex(Refused, "Frappe Desk"):
                self.update("E1", json.dumps({"roles": roles, "department": "Kinh doanh", "overrides": {"news.publish": True}}))
        self.assertNotIn("User", self.loaded)
        self.assertEqual((self.saved, self.written), ([], []))

    def test_department_manager_and_overrides_still_save(self):
        self.update("E1", json.dumps({"reportsTo": "E2", "department": "Kinh doanh", "overrides": {"news.publish": True}}))
        self.assertEqual(self.saved, [("E2", "Kinh doanh")])
        self.assertEqual(json.loads(self.written[0][3]), {"news.publish": True})
        self.assertNotIn("User", self.loaded)


if __name__ == "__main__":
    unittest.main()
