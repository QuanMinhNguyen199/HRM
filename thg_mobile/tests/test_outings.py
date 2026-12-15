"""Isolated API checks. Run: python -m unittest discover -s thg_mobile/tests -p test_outings.py"""
import importlib.util
import sys
import types
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import Mock, patch


class ValidationError(Exception):
    pass


class OutingTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 15, 16, 0)
        self.frappe = types.ModuleType("frappe")
        self.frappe.whitelist = lambda: lambda fn: fn
        self.frappe.PermissionError = PermissionError
        self.frappe.throw = lambda text, kind=ValidationError: (_ for _ in ()).throw(kind(text))
        self.frappe.get_all = Mock(return_value=[])
        self.frappe.db = Mock()
        self.frappe.session = types.SimpleNamespace(user="reviewer@example.com")
        self.frappe.parse_json = __import__("json").loads
        utils = types.ModuleType("frappe.utils")
        utils.get_datetime = lambda value: value if isinstance(value, datetime) else datetime.fromisoformat(str(value))
        utils.now_datetime = lambda: self.now
        utils.add_days = lambda value, days: value + timedelta(days=days)
        api = types.ModuleType("thg_mobile.api")
        api._employee = lambda: "EMP-1"
        api._roles = Mock(return_value=["employee"])
        api._perms = Mock(return_value=[])
        self.api = api
        self.modules = patch.dict(sys.modules, {"frappe": self.frappe, "frappe.utils": utils, "thg_mobile.api": api})
        self.modules.start()
        self.addCleanup(self.modules.stop)
        spec = importlib.util.spec_from_file_location("outings_test_target", Path(__file__).parents[1] / "thg_mobile" / "outings.py")
        self.mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.mod)

    def test_staff_cannot_read_team(self):
        with self.assertRaises(PermissionError): self.mod._scope()

    def test_manager_scope_is_direct_reports(self):
        self.api._roles.return_value = ["employee", "manager"]
        self.mod._scope()
        self.frappe.get_all.assert_called_once_with("Employee", filters={"reports_to": "EMP-1", "status": "Active"}, pluck="name")

    def test_missing_future_reversed_and_old_times(self):
        for start, end in [(None, None), ("2026-12-15 15:00", "2026-12-15 17:00"), ("2026-12-15 15:00", "2026-12-15 14:00"), ("2026-10-01 08:00", "2026-10-01 09:00")]:
            with self.subTest(start=start), self.assertRaises(ValidationError): self.mod._times(start, end, "EMP-1")

    def test_overlap_blocked_but_adjacent_allowed(self):
        row = types.SimpleNamespace(name="OTHER", started_at="2026-12-15 14:00", ended_at="2026-12-15 14:30", review="recorded")
        self.frappe.get_all.return_value = [row]
        with self.assertRaises(ValidationError): self.mod._times("2026-12-15 14:20", "2026-12-15 15:00", "EMP-1")
        self.mod._times("2026-12-15 14:30", "2026-12-15 15:00", "EMP-1")

    def test_owner_cannot_edit_another_employee(self):
        self.frappe.get_doc = Mock(return_value=types.SimpleNamespace(employee="EMP-2"))
        with self.assertRaises(PermissionError): self.mod._doc("OUT-1")

    def test_cannot_review_own_outing(self):
        self.frappe.get_doc = Mock(return_value=types.SimpleNamespace(employee="EMP-1"))
        with self.assertRaises(PermissionError): self.mod._doc("OUT-1", manage=True)

    def test_business_time_never_has_personal_overage(self):
        doc = types.SimpleNamespace(name="OUT-1", employee="EMP-1", employee_name="Demo", department="Demo", kind="business", detail="Meeting", started_at="2026-12-15 13:00", ended_at="2026-12-15 14:00", review="pending", reason="", review_note="", reviewed_by=None, reviewed_at=None, proposal=None, modified="v1")
        result = self.mod._out(doc, "EMP-1")
        self.assertEqual((result["minutes"], result["over"]), (60, 0))

    def test_stale_review_cannot_write(self):
        doc = types.SimpleNamespace(modified="new")
        with patch.object(self.mod, "_doc", return_value=doc), self.assertRaises(ValidationError):
            self.mod.review_outing("OUT-1", "approved", modified="old")

    def test_rejected_edit_preserves_original(self):
        doc = Mock(employee="EMP-2", modified="v1", review="recorded", proposal='{"kind":"personal"}')
        doc.started_at, doc.ended_at = "2026-12-15 14:00", "2026-12-15 14:30"
        with patch.object(self.mod, "_doc", return_value=doc), patch.object(self.mod, "_out", return_value={}):
            self.mod.review_outing("OUT-1", "rejected", "Please check", "v1")
        self.assertEqual(doc.review, "recorded")
        self.assertEqual(doc.ended_at, "2026-12-15 14:30")
        self.assertIsNone(doc.proposal)
        doc.update.assert_not_called()

    def test_second_active_outing_cannot_be_created(self):
        self.frappe.db.exists.return_value = True
        with self.assertRaises(ValidationError): self.mod.start_outing({"kind": "personal", "detail": "Private errand"})
        self.frappe.db.sql.assert_called_once()

    def test_explanation_does_not_change_stopped_time(self):
        doc = Mock(ended_at="2026-12-15 14:30", review="pending", proposal=None)
        with patch.object(self.mod, "_doc", return_value=doc), patch.object(self.mod, "_out", return_value={}):
            self.mod.finish_outing("OUT-1", "Delayed return")
        self.assertEqual(doc.ended_at, "2026-12-15 14:30")
        self.assertEqual(doc.reason, "Delayed return")
        doc.save.assert_called_once()

    def test_explanation_cannot_change_reviewed_record(self):
        doc = Mock(ended_at="2026-12-15 14:30", review="approved", proposal=None)
        with patch.object(self.mod, "_doc", return_value=doc), self.assertRaises(ValidationError):
            self.mod.finish_outing("OUT-1", "New explanation")
        doc.save.assert_not_called()

    def test_manager_can_approve_completed_recorded_outing(self):
        doc = Mock(ended_at="2026-12-15 14:15", review="recorded", proposal=None, modified="v1")
        with patch.object(self.mod, "_doc", return_value=doc), patch.object(self.mod, "_out", return_value={}):
            self.mod.review_outing("OUT-1", "approved", modified="v1")
        self.assertEqual(doc.review, "approved")
        doc.save.assert_called_once()

    def test_active_record_cannot_be_approved_without_return_time(self):
        doc = Mock(ended_at=None, review="pending", proposal=None, modified="v1")
        with patch.object(self.mod, "_doc", return_value=doc), self.assertRaises(ValidationError):
            self.mod.review_outing("OUT-1", "approved", modified="v1")
        doc.save.assert_not_called()


if __name__ == "__main__":
    unittest.main()
