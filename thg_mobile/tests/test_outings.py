"""Old app clients cannot use retired outings endpoints."""
import importlib.util
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import Mock, patch


class RetiredOutingTests(unittest.TestCase):
    def test_all_old_endpoints_reject_without_accessing_data(self):
        frappe = types.ModuleType("frappe")
        frappe.whitelist = lambda: lambda fn: fn
        frappe.throw = Mock(side_effect=ValueError("Chức năng Ra ngoài đã được gỡ"))
        frappe.get_all = Mock()
        frappe.get_doc = Mock()
        frappe.db = Mock()
        spec = importlib.util.spec_from_file_location("retired_outings", Path(__file__).parents[1] / "thg_mobile" / "outings.py")
        module = importlib.util.module_from_spec(spec)
        with patch.dict(sys.modules, {"frappe": frappe}):
            spec.loader.exec_module(module)
            calls = [lambda: module.list_outings(), lambda: module.start_outing(),
                     lambda: module.finish_outing(), lambda: module.propose_outing(),
                     lambda: module.update_outing("OLD", {}), lambda: module.review_outing("OLD", "approved"),
                     lambda: module.review_outings([{"id": "OLD"}])]
            for call in calls:
                with self.assertRaisesRegex(ValueError, "đã được gỡ"):
                    call()
        self.assertEqual(frappe.throw.call_count, len(calls))
        frappe.get_all.assert_not_called()
        frappe.get_doc.assert_not_called()
        self.assertEqual(frappe.db.mock_calls, [])


if __name__ == "__main__": unittest.main()
