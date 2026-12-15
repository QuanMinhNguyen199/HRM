"""Lunch reminder window, eligibility, deduplication and late-push checks."""
import importlib.util
import ast
import sys
import types
import unittest
from datetime import datetime, time, timedelta
from pathlib import Path
from unittest.mock import Mock, patch


class LunchReminderTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 15, 10, 0)
        self.notifications = {}
        self.people = [types.SimpleNamespace(name="E1", user_id="u1"), types.SimpleNamespace(name="E2", user_id="u2")]
        self.enabled = ["u1", "u2"]
        self.rows = {"E1": [{"reason": None, "locked": False, "eat": True}], "E2": [{"reason": None, "locked": False, "eat": False}]}
        self.frappe = types.ModuleType("frappe")
        self.frappe.conf = {}
        self.frappe.enqueue = Mock()
        self.frappe.db = Mock()
        self.frappe.db.table_exists.return_value = True
        self.frappe.db.get_value.return_value = 1
        self.frappe.db.sql.side_effect = self.sql
        self.frappe.get_doc = self.get_doc
        self.frappe.get_all = Mock(side_effect=lambda table, **kw: self.people if table == "Employee" else self.enabled)
        utils = types.ModuleType("frappe.utils")
        utils.now_datetime = lambda: self.now
        utils.get_datetime = lambda value: value if isinstance(value, datetime) else datetime.fromisoformat(value)
        utils.get_system_timezone = lambda: "Asia/Ho_Chi_Minh"
        api = types.ModuleType("thg_mobile.api")
        api.LUNCH_CUTOFF = time(10, 20)
        api.LUNCH_DOCTYPE = "THG Lunch Choice"
        api._lunch_days = Mock(side_effect=lambda employees, start, end: self.rows)
        self.api = api
        push = types.ModuleType("thg_mobile.push")
        push.send = Mock(return_value=1)
        self.push = push
        self.modules = patch.dict(sys.modules, {"frappe": self.frappe, "frappe.utils": utils, "thg_mobile.api": api, "thg_mobile.push": push})
        self.modules.start(); self.addCleanup(self.modules.stop)
        path = Path(__file__).parents[1] / "thg_mobile" / "lunch_reminders.py"
        spec = importlib.util.spec_from_file_location("lunch_reminders_target", path)
        self.mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(self.mod)

    def sql(self, query, params):
        if "tabNotification Log" not in query: return []
        user, doctype, subject, start, end = params
        return [(n.name,) for n in self.notifications.values() if n.for_user == user and n.document_type == doctype and n.subject == subject and start <= str(n.creation) < end]

    def get_doc(self, values, name=None):
        if isinstance(values, str): return self.notifications[name]
        n = types.SimpleNamespace(**values, name=f"N{len(self.notifications)+1}", creation=self.now)
        def insert(**kwargs): self.notifications[n.name] = n; return n
        n.insert = insert
        return n

    def test_exact_window_boundaries(self):
        for value, due in [("09:59:59", False), ("10:00:00", True), ("10:19:59", True), ("10:20:00", False)]:
            with self.subTest(value=value): self.assertEqual(self.mod.reminder_window(datetime.fromisoformat("2026-12-15 "+value), time(10,20)), due)

    def test_changed_cutoff_moves_reminder(self):
        self.assertFalse(self.mod.reminder_window(datetime(2026,12,15,10,39), time(11)))
        self.assertTrue(self.mod.reminder_window(datetime(2026,12,15,10,40), time(11)))

    def test_weekends_are_excluded(self):
        for day in [19,20]: self.assertFalse(self.mod.reminder_window(datetime(2026,12,day,10), time(10,20)))

    def test_both_eaters_and_manual_non_eaters_are_reminded(self):
        self.mod.run()
        self.assertEqual({n.for_user for n in self.notifications.values()}, {"u1", "u2"})
        self.assertTrue(all(c.kwargs["enqueue_after_commit"] for c in self.frappe.enqueue.call_args_list))

    def test_daily_record_prevents_duplicate_notifications(self):
        self.mod.run(); self.mod.run()
        self.assertEqual(len(self.notifications), 2)
        self.assertEqual(self.frappe.enqueue.call_count, 2)

    def test_next_day_can_notify_again(self):
        self.mod.run(); self.now += timedelta(days=1); self.mod.run()
        self.assertEqual(len(self.notifications), 4)

    def test_auto_excluded_days_are_not_reminded(self):
        for reason in ["holiday", "leave", "wfh", "duty", "before"]:
            with self.subTest(reason=reason):
                self.rows = {"E1": [{"reason": reason, "locked": False}], "E2": [{"reason": reason, "locked": False}]}
                self.mod.run()
        self.assertFalse(self.notifications)

    def test_disabled_users_are_not_reminded(self):
        self.enabled = ["u1"]
        self.mod.run()
        self.assertEqual([n.for_user for n in self.notifications.values()], ["u1"])

    def test_locked_or_missing_selection_is_skipped(self):
        self.rows = {"E1": [{"reason": None, "locked": True}]}
        self.mod.run()
        self.assertFalse(self.notifications)

    def test_before_window_and_after_cutoff_do_not_query_people(self):
        for hour, minute in [(9,59),(10,20),(12,0)]:
            self.now = self.now.replace(hour=hour, minute=minute); self.mod.run()
        self.frappe.get_all.assert_not_called()

    def test_waiting_for_lock_cannot_send_after_cutoff(self):
        before = self.now; self.now = self.now.replace(minute=20)
        self.assertFalse(self.mod._notify(self.people[0], time(10,20), before))
        self.assertFalse(self.notifications)

    def test_company_can_disable_reminders(self):
        self.frappe.conf["thg_lunch_reminder"] = 0; self.mod.run()
        self.frappe.get_all.assert_not_called()

    def test_push_targets_lunch_and_expires_at_cutoff(self):
        self.mod.run()
        self.assertEqual(self.mod.deliver_push("N1", "2026-12-15 10:20:00"), 1)
        kwargs = self.push.send.call_args.kwargs
        self.assertEqual(kwargs["url"], "/thg/com-trua")
        self.assertEqual(kwargs["ttl"], 1200)
        self.assertEqual(kwargs["expires_at"], "2026-12-15T10:20:00+07:00")

    def test_delayed_push_is_dropped_after_cutoff(self):
        self.mod.run(); self.now = self.now.replace(minute=20)
        self.assertEqual(self.mod.deliver_push("N1", "2026-12-15 10:20:00"), 0)
        self.push.send.assert_not_called()

    def test_push_is_skipped_for_disabled_user(self):
        self.mod.run(); self.frappe.db.get_value.return_value = 0
        self.assertEqual(self.mod.deliver_push("N1", "2026-12-15 10:20:00"), 0)
        self.push.send.assert_not_called()

    def test_lunch_notification_routes_to_lunch_screen(self):
        source = ast.parse((Path(__file__).parents[1] / "thg_mobile" / "api.py").read_text(encoding="utf-8"))
        node = next(n for n in source.body if isinstance(n, ast.FunctionDef) and n.name == "list_notifications")
        node.decorator_list = []
        self.frappe.session = types.SimpleNamespace(user="u1")
        self.frappe.utils = types.SimpleNamespace(strip_html=lambda value: value)
        self.frappe.get_all.side_effect = None
        self.frappe.get_all.return_value = [types.SimpleNamespace(name="N1", document_type="THG Lunch Choice", document_name=None,
            subject="Cơm trưa sắp chốt", email_content="Đổi trước 10:20", creation=self.now, read=0)]
        env = dict(frappe=self.frappe, DOCTYPE_KIND={}, RES_DOCTYPE="THG Resignation Request", WD_DOCTYPE="THG Workday Confirmation",
                   LUNCH_DOCTYPE="THG Lunch Choice", _iso=str)
        exec(compile(ast.Module(body=[node], type_ignores=[]), "api.py", "exec"), env)
        result = env["list_notifications"]()[0]
        self.assertEqual((result["kind"], result["to"]), ("lunch", {"name": "lunch"}))


if __name__ == "__main__": unittest.main()
