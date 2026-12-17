"""Lunch-specific scheduling and eligibility; shared persistence/push tested separately."""
import importlib.util
import sys
import types
import unittest
from datetime import datetime, time
from pathlib import Path
from unittest.mock import Mock, patch


class LunchReminderTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026,12,17,10)
        self.people = [types.SimpleNamespace(name="E1",user_id="u1"),types.SimpleNamespace(name="E2",user_id="u2")]
        self.rows = {"E1":[{"eat":True,"reason":None,"locked":False}],"E2":[{"eat":False,"reason":None,"locked":False}]}
        f = types.ModuleType("frappe")
        f.conf = {}
        f.db = Mock()
        f.db.table_exists.return_value = True
        f.get_all = Mock(side_effect=lambda table,**kw:self.people if table=="Employee" else ["u1","u2"] if table=="User" else [])
        u = types.ModuleType("frappe.utils")
        u.now_datetime = lambda:self.now
        u.get_datetime = lambda v:v
        u.get_system_timezone = lambda:"Asia/Bangkok"
        api = types.ModuleType("thg_mobile.api")
        api.LUNCH_CUTOFF = time(10,20)
        api.LUNCH_DOCTYPE = "THG Lunch Choice"
        api._lunch_days = lambda *args:self.rows
        notifications = types.ModuleType("thg_mobile.notifications")
        notifications.emit = Mock(return_value=["N1"])
        notifications.deliver = Mock(return_value=1)
        self.emit = notifications.emit
        self.f = f
        self.patch = patch.dict(sys.modules,{"frappe":f,"frappe.utils":u,"thg_mobile.api":api,"thg_mobile.notifications":notifications})
        self.patch.start(); self.addCleanup(self.patch.stop)
        spec = importlib.util.spec_from_file_location("lunch_target",Path(__file__).parents[1]/"thg_mobile"/"lunch_reminders.py")
        self.mod = importlib.util.module_from_spec(spec);spec.loader.exec_module(self.mod)

    def test_only_eaters_are_reminded(self):
        self.mod.run()
        self.assertEqual(self.emit.call_count,1)
        self.assertEqual(self.emit.call_args.args[0],["u1"])

    def test_personal_opt_out_does_not_receive_reminder(self):
        self.f.get_all.side_effect=lambda table,**kw:self.people if table=="Employee" else ["u1","u2"] if table=="User" else ["u1"]
        self.mod.run()
        self.emit.assert_not_called()

    def test_company_can_disable_reminder(self):
        self.f.conf["thg_lunch_reminder"]=0
        self.mod.run()
        self.f.get_all.assert_not_called()

    def test_changed_cutoff_moves_window(self):
        self.assertFalse(self.mod.reminder_window(datetime(2026,12,17,10,39),time(11)))
        self.assertTrue(self.mod.reminder_window(datetime(2026,12,17,10,40),time(11)))

    def test_outside_window_does_not_query_people(self):
        for h,m in [(9,59),(10,20),(12,0)]:
            self.now=self.now.replace(hour=h,minute=m)
            self.mod.run()
        self.f.get_all.assert_not_called()

    def test_delayed_job_cannot_create_reminder_after_cutoff(self):
        before=self.now
        self.now=self.now.replace(minute=20)
        self.assertFalse(self.mod._notify(self.people[0],time(10,20),before))
        self.emit.assert_not_called()


if __name__=="__main__":unittest.main()
