"""Tài sản được cấp ở tab Cá nhân (29/12/2026): chỉ trả tài sản của người đang đăng nhập, không trả ghi chú của Phòng Nhân sự."""
import ast
import types
import unittest
from datetime import date
from pathlib import Path


class Row(dict):
    __getattr__ = dict.get


class MyAssetsTests(unittest.TestCase):
    def test_only_own_assets_without_internal_fields(self):
        rows = [Row(name="LT-1", asset_name="Laptop", description=None, issued_on=date(2026, 12, 1), employee="E1"),
                Row(name="LT-2", asset_name="Laptop", description="Kèm sạc", issued_on=None, employee="E2")]
        asked = {}

        def get_all(doctype, filters, fields, order_by):
            asked.update(doctype=doctype, fields=fields)
            return [Row({k: r[k] for k in fields}) for r in rows if all(r[k] == v for k, v in filters.items())]

        env = {"frappe": types.SimpleNamespace(whitelist=lambda: lambda fn: fn, get_all=get_all), "_d": str,
               "_employee": lambda: "E1"}
        tree = ast.parse((Path(__file__).parents[1] / "thg_mobile" / "api.py").read_text(encoding="utf-8"))
        node = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == "list_my_assets")
        exec(compile(ast.Module([node], []), "api.py", "exec"), env)
        self.assertEqual(env["list_my_assets"](), [{"id": "LT-1", "name": "Laptop", "description": "", "issuedOn": "2026-12-01"}])
        self.assertEqual(asked["doctype"], "THG Asset")
        self.assertNotIn("history", asked["fields"])


if __name__ == "__main__":
    unittest.main()
