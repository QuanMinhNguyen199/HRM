"""Cấp và thu hồi tài sản theo mã (29/12/2026). Chạy hàm thật của doctype THG Asset, giả lập phần Frappe."""
import importlib.util
import json
import sys
import types
import unittest
from datetime import date
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

DOCTYPE = Path(__file__).parents[1] / "thg_mobile" / "thg_mobile" / "doctype" / "thg_asset"
TODAY = date(2026, 12, 29)


def getdate(value):
    return value if isinstance(value, date) else date.fromisoformat(value)


class Row(SimpleNamespace):
    def update(self, values):
        self.__dict__.update(values)


class Document:
    """Phần tối thiểu của frappe Document: lưu là chạy validate rồi giữ bản cũ để so."""

    def __init__(self, **values):
        self.employee = self.employee_name = self.issued_on = None
        self.disabled, self.history, self.flags, self._saved = 0, [], SimpleNamespace(handover=False), None
        self.__dict__.update(values)

    def append(self, table, values):
        getattr(self, table).append(Row(**{"returned_on": None, **values}))

    def get_doc_before_save(self):
        return self._saved

    def check_permission(self, _kind):
        pass

    def insert(self):
        self.before_insert()
        self.name = self.asset_code
        return self.save()

    def save(self):
        self.validate()
        self.flags.handover = False
        self._saved = SimpleNamespace(employee=self.employee)
        return self


class AssetTests(unittest.TestCase):
    def setUp(self):
        people = {"NV-A": ("Người A", "Active"), "NV-B": ("Người B", "Active"), "NV-C": ("Người C", "Left")}

        def get_value(_dt, name, _fields, as_dict=False):
            return SimpleNamespace(employee_name=people[name][0], status=people[name][1]) if name in people else None

        def throw(message, *_a):
            raise ValueError(message)

        self.docs = {}
        frappe = types.ModuleType("frappe")
        frappe._ = lambda s: s
        frappe.throw = throw
        frappe.whitelist = lambda **_k: lambda fn: fn
        frappe.has_permission = lambda *_a, **_k: True
        frappe.session = SimpleNamespace(user="hr@example.com")
        frappe.db = SimpleNamespace(get_value=get_value)
        frappe.get_doc = lambda _dt, name, for_update=False: self.docs[name]
        utils = types.ModuleType("frappe.utils")
        utils.cstr = lambda v: "" if v is None else str(v)
        utils.getdate, utils.today, utils.formatdate = getdate, lambda: TODAY.isoformat(), str
        model, document = types.ModuleType("frappe.model"), types.ModuleType("frappe.model.document")
        document.Document = Document
        patcher = patch.dict(sys.modules, {"frappe": frappe, "frappe.utils": utils, "frappe.model": model,
                                           "frappe.model.document": document})
        patcher.start()
        self.addCleanup(patcher.stop)
        spec = importlib.util.spec_from_file_location("thg_asset", DOCTYPE / "thg_asset.py")
        self.m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.m)

    def asset(self, code="TS-001", **values):
        doc = self.m.THGAsset(asset_code=code, **values).insert()
        self.docs[doc.name] = doc
        return doc

    def test_issue_then_return_keeps_history(self):
        doc = self.asset("  TS-001 ")
        self.assertEqual((doc.name, doc.status), ("TS-001", "Chưa cấp"))
        self.m.issue_asset("TS-001", "NV-A", "2026-12-20", "Kèm sạc")
        self.assertEqual((doc.status, doc.employee_name, doc.history[0].issue_note), ("Đã cấp", "Người A", "Kèm sạc"))
        self.m.return_asset("TS-001", "2026-12-28", "Còn tốt")
        self.assertEqual((doc.status, doc.employee, doc.issued_on), ("Chưa cấp", None, None))
        self.assertEqual((doc.history[0].employee, doc.history[0].returned_on), ("NV-A", date(2026, 12, 28)))
        self.m.issue_asset("TS-001", "NV-B")
        self.assertEqual([h.employee for h in doc.history], ["NV-A", "NV-B"])

    def test_one_code_has_one_holder(self):
        self.asset(employee="NV-A")
        with self.assertRaisesRegex(ValueError, "đang do Người A giữ"):
            self.m.issue_asset("TS-001", "NV-B")

    def test_new_record_with_holder_logs_first_issue(self):
        doc = self.asset(employee="NV-A", issued_on="2026-01-05")
        self.assertEqual((doc.status, len(doc.history), doc.history[0].issued_on), ("Đã cấp", 1, date(2026, 1, 5)))

    def test_holder_cannot_be_edited_directly(self):
        doc = self.asset(employee="NV-A")
        doc.employee = "NV-B"
        with self.assertRaisesRegex(ValueError, "nút Cấp hoặc Thu hồi"):
            doc.save()

    def test_retired_asset(self):
        doc = self.asset(employee="NV-A")
        doc.disabled = 1
        with self.assertRaisesRegex(ValueError, "Thu hồi trước khi ngừng dùng"):
            doc.save()
        doc.disabled = 0
        self.m.return_asset("TS-001")
        doc.disabled = 1
        self.assertEqual(doc.save().status, "Ngừng dùng")
        with self.assertRaisesRegex(ValueError, "đã ngừng dùng"):
            self.m.issue_asset("TS-001", "NV-A")

    def test_people_who_left_and_wrong_dates_are_rejected(self):
        self.asset()
        for args, message in ((("NV-C",), "không còn làm việc"), (("NV-X",), "Không tìm thấy"),
                              (("NV-A", "2026-12-30"), "sau hôm nay")):
            with self.assertRaisesRegex(ValueError, message):
                self.m.issue_asset("TS-001", *args)
        self.m.issue_asset("TS-001", "NV-A", "2026-12-20")
        with self.assertRaisesRegex(ValueError, "trước ngày cấp"):
            self.m.return_asset("TS-001", "2026-12-19")
        self.m.return_asset("TS-001", "2026-12-25")
        with self.assertRaisesRegex(ValueError, "lần thu hồi gần nhất"):
            self.m.issue_asset("TS-001", "NV-B", "2026-12-24")
        with self.assertRaisesRegex(ValueError, "chưa cấp cho ai"):
            self.m.return_asset("TS-001")

    def test_code_is_searchable_and_only_hr_has_access(self):
        meta = json.loads((DOCTYPE / "thg_asset.json").read_text(encoding="utf-8"))
        code = next(f for f in meta["fields"] if f["fieldname"] == "asset_code")
        self.assertEqual(meta["autoname"], "field:asset_code")
        self.assertTrue(code["unique"] and code["in_standard_filter"])
        self.assertEqual({p["role"] for p in meta["permissions"]}, {"HR User", "HR Manager", "System Manager"})


if __name__ == "__main__":
    unittest.main()
