"""API tài sản cho app (29/12/2026): cần quyền assets.manage, mã không trùng, cấp và thu hồi theo quy tắc của THG Asset."""
import ast
import types
import unittest
from datetime import date
from pathlib import Path

NAMES = {"_asset_row", "_asset_doc", "_asset", "list_assets", "get_asset", "list_asset_people", "create_asset", "update_asset",
         "issue_asset", "return_asset"}
CALLS = {"list_assets": (), "get_asset": ("TS-1",), "list_asset_people": (), "create_asset": ("TS-9", "Laptop"),
         "update_asset": ("TS-1", "Laptop"), "issue_asset": ("TS-1", "E1"), "return_asset": ("TS-1",)}


class Refused(Exception):
    pass


class Doc(types.SimpleNamespace):
    def issue_to(self, employee, issued_on, note):
        self.calls.append(("issue", employee, issued_on, note))

    def take_back(self, returned_on, note):
        self.calls.append(("return", returned_on, note))

    def save(self, ignore_permissions=False):
        self.calls.append(("save", ignore_permissions))

    def insert(self, ignore_permissions=False):
        self.name = self.asset_code
        return self


class AssetApiTests(unittest.TestCase):
    def setUp(self):
        self.allowed = True
        base = dict(status="Đã cấp", employee="E1", employee_name="Người A", issued_on=date(2026, 12, 1), description=None, history=[])
        self.doc = Doc(name="TS-1", asset_name="Laptop", calls=[], **base)
        self.locked = []

        def throw(message, *_a):
            raise Refused(message)

        def get_doc(arg, name=None, for_update=False):
            if isinstance(arg, dict):
                return Doc(**{**base, "status": "Chưa cấp", "employee": None, "employee_name": None, "issued_on": None}
                           | {k: v for k, v in arg.items() if k != "doctype"})
            self.locked.append(for_update)
            return self.doc

        def require(_key):
            if not self.allowed:
                raise Refused("quyền")

        self.people = []
        frappe = types.SimpleNamespace(
            whitelist=lambda **_k: lambda fn: fn, throw=throw, get_doc=get_doc, DoesNotExistError=Refused,
            db=types.SimpleNamespace(exists=lambda _dt, name: name.upper() == "TS-1"), get_all=lambda *_a, **_k: self.people)
        env = {"frappe": frappe, "_": lambda s: s, "_d": lambda v: str(v) if v else None, "_user_name": lambda u: u or "",
               "_require_perm": require, "cint": lambda v: int(v or 0)}
        tree = ast.parse((Path(__file__).parents[1] / "thg_mobile" / "api.py").read_text(encoding="utf-8"))
        nodes = [n for n in tree.body if (isinstance(n, ast.FunctionDef) and n.name in NAMES)
                 or (isinstance(n, ast.Assign) and getattr(n.targets[0], "id", "") == "ASSET_STATUS")]
        self.assertEqual(len(nodes), len(NAMES) + 1)
        exec(compile(ast.Module(nodes, []), "api.py", "exec"), env)
        self.api = types.SimpleNamespace(**{n: env[n] for n in NAMES})

    def test_every_call_needs_the_permission(self):
        self.allowed = False
        for name, args in CALLS.items():
            with self.subTest(name), self.assertRaisesRegex(Refused, "quyền"):
                getattr(self.api, name)(*args)
        self.assertEqual(self.doc.calls, [])

    def test_issue_and_return_lock_the_record_and_use_shared_rules(self):
        self.api.issue_asset("TS-1", "E2", "2026-12-02", "Kèm sạc")
        self.api.return_asset("TS-1", "2026-12-03", "Tốt")
        self.assertEqual(self.doc.calls, [("issue", "E2", "2026-12-02", "Kèm sạc"), ("save", True), ("return", "2026-12-03", "Tốt"), ("save", True)])
        self.assertEqual(self.locked, [True, True])

    def test_create_trims_and_rejects_used_codes(self):
        out = self.api.create_asset(" TS-2 ", " Màn hình ")
        self.assertEqual((out["id"], out["name"], out["status"], out["holder"]), ("TS-2", "Màn hình", "available", ""))
        with self.assertRaisesRegex(Refused, "đã có"):
            self.api.create_asset("ts-1", "Laptop")
        with self.assertRaisesRegex(Refused, "Nhập mã"):
            self.api.create_asset(" ", "Laptop")

    def test_people_carry_the_department_without_the_company_suffix(self):
        self.people = [types.SimpleNamespace(name="E1", employee_name="Người A", department="Kinh doanh - THG"),
                       types.SimpleNamespace(name="E2", employee_name="Người B", department=None)]
        self.assertEqual(self.api.list_asset_people(), [
            {"id": "E1", "name": "Người A", "department": "Kinh doanh"}, {"id": "E2", "name": "Người B", "department": ""}])

    def test_unknown_asset(self):
        with self.assertRaisesRegex(Refused, "Không tìm thấy"):
            self.api.get_asset("TS-404")


if __name__ == "__main__":
    unittest.main()
