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
        root = Path(__file__).parents[1] / "thg_mobile"
        math_spec = importlib.util.spec_from_file_location("thg_mobile.attendance_outings", root / "attendance_outings.py")
        math = importlib.util.module_from_spec(math_spec)
        math_spec.loader.exec_module(math)
        package = types.ModuleType("thg_mobile")
        package.__path__ = []
        self.modules = patch.dict(sys.modules, {"frappe": self.frappe, "frappe.utils": utils, "thg_mobile": package,
                                                "thg_mobile.api": api, "thg_mobile.attendance_outings": math})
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

    def test_self_tap_api_is_closed(self):
        # Ra ngoài chỉ ghi bằng quét mặt (16/12/2026); bản app cũ còn gọi API cũ nhận thông báo rõ ràng.
        for call in (lambda: self.mod.start_outing({"kind": "personal", "detail": "Errand"}),
                     lambda: self.mod.finish_outing("OUT-1", "Back"),
                     lambda: self.mod.propose_outing({"kind": "personal", "start": "2026-12-15 10:00", "end": "2026-12-15 10:10"})):
            with self.assertRaises(ValidationError) as caught:
                call()
            self.assertIn("quét mặt", str(caught.exception))
        self.frappe.db.sql.assert_not_called()

    def scan_doc(self, **changes):
        values = dict(kind="personal", review="recorded", proposal=None, detail="", reason="",
                      started_at="2026-12-15 14:00:00", ended_at="2026-12-15 14:10:00")
        values.update(changes)
        return Mock(**values)

    def test_kind_change_is_a_proposal_and_keeps_machine_times(self):
        doc = self.scan_doc()
        with patch.object(self.mod, "_doc", return_value=doc), patch.object(self.mod, "_out", return_value={}):
            self.mod.update_outing("OUT-1", {"kind": "business", "detail": "Customer meeting", "reason": "Meeting at client office"})
        self.assertEqual(doc.kind, "personal")
        self.assertEqual(__import__("json").loads(doc.proposal)["kind"], "business")
        self.assertEqual((doc.started_at, doc.ended_at), ("2026-12-15 14:00:00", "2026-12-15 14:10:00"))
        doc.save.assert_called_once()

    def test_business_proposal_needs_content_not_reason(self):
        doc = self.scan_doc()
        with patch.object(self.mod, "_doc", return_value=doc), self.assertRaises(ValidationError):
            self.mod.update_outing("OUT-1", {"kind": "business", "detail": "", "reason": ""})
        doc.save.assert_not_called()
        with patch.object(self.mod, "_doc", return_value=doc), patch.object(self.mod, "_out", return_value={}):
            self.mod.update_outing("OUT-1", {"kind": "business", "detail": "Customer meeting", "reason": ""})
        self.assertEqual(__import__("json").loads(doc.proposal)["detail"], "Customer meeting")

    def test_change_back_to_personal_needs_reason(self):
        doc = self.scan_doc(kind="business", review="approved", detail="Customer meeting")
        with patch.object(self.mod, "_doc", return_value=doc), self.assertRaises(ValidationError):
            self.mod.update_outing("OUT-1", {"kind": "personal", "detail": "", "reason": ""})
        doc.save.assert_not_called()

    def test_past_day_outing_cannot_be_changed(self):
        doc = self.scan_doc(started_at="2026-12-14 14:00:00", ended_at="2026-12-14 14:10:00")
        with patch.object(self.mod, "_doc", return_value=doc), self.assertRaises(ValidationError):
            self.mod.update_outing("OUT-1", {"kind": "business", "detail": "Customer meeting", "reason": ""})
        doc.save.assert_not_called()

    def test_over_limit_personal_needs_reason_but_no_review(self):
        doc = self.scan_doc(ended_at="2026-12-15 14:30:00")
        with patch.object(self.mod, "_doc", return_value=doc), self.assertRaises(ValidationError):
            self.mod.update_outing("OUT-1", {"kind": "personal", "detail": "", "reason": ""})
        with patch.object(self.mod, "_doc", return_value=doc), patch.object(self.mod, "_out", return_value={}):
            self.mod.update_outing("OUT-1", {"kind": "personal", "detail": "", "reason": "Queue at the bank"})
        self.assertEqual((doc.reason, doc.review), ("Queue at the bank", "recorded"))

    def test_approved_proposal_changes_purpose_not_times(self):
        doc = self.scan_doc(employee="EMP-2", modified="v1", review="pending",
                            proposal='{"kind": "business", "detail": "Site visit", "reason": "Checked the drill site"}')
        with patch.object(self.mod, "_doc", return_value=doc), patch.object(self.mod, "_out", return_value={}):
            self.mod.review_outing("OUT-1", "approved", modified="v1")
        doc.update.assert_called_once_with({"kind": "business", "detail": "Site visit", "reason": "Checked the drill site"})
        self.assertEqual((doc.review, doc.proposal), ("approved", None))
        self.assertEqual(doc.ended_at, "2026-12-15 14:10:00")

    def test_sync_creates_one_record_per_out_in_pair(self):
        log = lambda t, k: types.SimpleNamespace(employee="EMP-1", time=datetime.fromisoformat(f"2026-12-15 {t}"), log_type=k)
        logs = [log("08:01:00", "IN"), log("10:00:00", "OUT"), log("10:00:20", "OUT"), log("10:25:00", "IN"), log("17:40:00", "OUT")]
        self.frappe.get_all = Mock(side_effect=[logs, []])
        self.frappe.db.exists.return_value = False
        self.frappe.db.get_value.return_value = {"employee_name": "Demo", "department": "Demo"}
        created = []
        self.frappe.get_doc = Mock(side_effect=lambda values: created.append(values) or Mock())
        self.mod._sync_scans(["EMP-1"], datetime(2026, 11, 14))
        self.assertEqual(len(created), 1)
        self.assertEqual((str(created[0]["started_at"]), str(created[0]["ended_at"])), ("2026-12-15 10:00:00", "2026-12-15 10:25:00"))
        self.assertEqual((created[0]["kind"], created[0]["review"], created[0]["time_source"]), ("personal", "recorded", "scan"))

    def test_sync_drops_vanished_untouched_record_only(self):
        old = lambda name, **kw: types.SimpleNamespace(name=name, employee="EMP-1", started_at=datetime(2026, 12, 15, 9, 0),
                                                       ended_at=datetime(2026, 12, 15, 9, 10), detail="", reason="", proposal=None, review="recorded", **kw)
        rows = [old("A")]
        touched = types.SimpleNamespace(**{**vars(old("B")), "started_at": datetime(2026, 12, 15, 15, 0), "reason": "Bank"})
        self.frappe.get_all = Mock(side_effect=[[], rows + [touched]])
        self.frappe.delete_doc = Mock()
        self.mod._sync_scans(["EMP-1"], datetime(2026, 11, 14))
        self.frappe.delete_doc.assert_called_once_with("THG Outing", "A", ignore_permissions=True, force=True)

    def test_personal_outing_is_not_in_review_queue(self):
        doc = Mock(kind="personal", ended_at="2026-12-15 14:45", review="recorded", proposal=None, modified="v1")
        with patch.object(self.mod, "_doc", return_value=doc), self.assertRaises(ValidationError):
            self.mod.review_outing("OUT-1", "approved", modified="v1")
        doc.save.assert_not_called()

    def test_bulk_confirm_keeps_going_after_a_stale_item(self):
        self.frappe.utils = types.SimpleNamespace(strip_html=lambda text: text)
        self.frappe.local = types.SimpleNamespace(message_log=[])
        fresh = self.scan_doc(modified="v1", proposal='{"kind": "business", "detail": "Site visit", "reason": ""}')
        stale = self.scan_doc(modified="v2", proposal='{"kind": "business", "detail": "Bank", "reason": ""}')
        docs = {"A": fresh, "B": stale}
        with patch.object(self.mod, "_doc", side_effect=lambda name, manage=False: docs[name]):
            res = self.mod.review_outings([{"id": "A", "modified": "v1"}, {"id": "B", "modified": "v1"}])
        self.assertEqual(res["done"], ["A"])
        self.assertEqual([f["id"] for f in res["failed"]], ["B"])
        self.assertEqual(fresh.review, "approved")
        stale.save.assert_not_called()
        self.frappe.db.rollback.assert_called_once_with(save_point="thg_outing_1")

    def test_sync_clears_old_pending_on_personal_outing(self):
        log = lambda t, k: types.SimpleNamespace(employee="EMP-1", time=datetime.fromisoformat(f"2026-12-15 {t}"), log_type=k)
        old = types.SimpleNamespace(name="A", employee="EMP-1", kind="personal", started_at=datetime(2026, 12, 15, 10, 0),
                                    ended_at=datetime(2026, 12, 15, 10, 40), detail="", reason="", proposal=None, review="pending")
        self.frappe.get_all = Mock(side_effect=[[log("10:00:00", "OUT"), log("10:40:00", "IN")], [old]])
        self.mod._sync_scans(["EMP-1"], datetime(2026, 11, 14))
        self.frappe.db.set_value.assert_called_once_with("THG Outing", "A", "review", "recorded")

    def test_active_record_cannot_be_approved_without_return_time(self):
        doc = Mock(kind="business", ended_at=None, review="pending", proposal=None, modified="v1")
        with patch.object(self.mod, "_doc", return_value=doc), self.assertRaises(ValidationError):
            self.mod.review_outing("OUT-1", "approved", modified="v1")
        doc.save.assert_not_called()


if __name__ == "__main__":
    unittest.main()
