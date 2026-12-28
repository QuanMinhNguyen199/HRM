"""Notification routing, recipients, privacy, retry safety and scheduled eligibility."""
import ast
import importlib.util
import json
import sys
import types
import unittest
from datetime import datetime, time, timedelta
from pathlib import Path
from unittest.mock import Mock, patch

ROOT = Path(__file__).parents[1] / "thg_mobile"


class Row(dict):
    __getattr__ = dict.get
    __setattr__ = dict.__setitem__


class NotificationTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 17, 10)
        self.logs = {}
        self.records = {}
        self.enabled = {"staff", "manager", "hr", "director1", "director2"}
        self.people = [Row(name="E1", user_id="staff")]
        self.choices = {"E1": [Row(eat=True, reason=None, locked=False)]}
        self.days = {"E1": [Row(date="2026-12-17", status="absent", excused=None, **{"in": None})]}
        self.f = types.ModuleType("frappe")
        self.f.conf = {}
        self.f.session = Row(user="hr")
        self.f.flags = Row()
        self.f.defaults = Row(get_user_default=Mock(return_value="1"))
        self.f.db = Mock()
        self.f.db.sql.side_effect = self.sql
        self.f.db.exists.side_effect = self.exists
        self.f.db.get_value.side_effect = self.value
        self.f.get_doc = self.doc
        self.f.enqueue = Mock()
        self.f.get_all = Mock(side_effect=self.get_all)
        utils = types.ModuleType("frappe.utils")
        utils.now_datetime = lambda: self.now
        utils.nowdate = lambda: str(self.now.date())
        utils.get_datetime = lambda v: v if isinstance(v, datetime) else datetime.fromisoformat(str(v))
        utils.get_system_timezone = lambda: "Asia/Bangkok"
        utils.cint = lambda v: int(v or 0)
        utils.strip_html = lambda v: v
        self.f.utils = utils
        api = types.ModuleType("thg_mobile.api")
        api.HR_ROLES = {"HR User"}
        api.DIRECTOR_ROLES = {"THG Director"}
        api.REMINDER_DEFAULT = "thg_attendance_reminder"
        api.LUNCH_CUTOFF = time(10, 20)
        api.LUNCH_DOCTYPE = "THG Lunch Choice"
        api.KINDS = {"leave": "Leave Application", "wfh": "Attendance Request", "checkin": "THG Checkin Correction", "ot": "THG Overtime Request"}
        api.DOCTYPE_KIND = {v: k for k, v in api.KINDS.items()}
        api._manager_user = api._line_manager = lambda e: "manager"
        api._decides_requests = lambda roles: "manager" in roles or "director" in roles
        api._role_users = lambda roles: ["director1", "director2"] if "THG Director" in roles else ["hr"]
        api._perm_users = lambda key: ["director1", "director2"] if key.endswith(".decide") else ["hr"]
        api._approver_user = lambda kind, doc: doc.leave_approver if kind == "leave" else doc.approver
        api._employee = lambda user, required=False: {"staff": "E1", "manager": "E2", "hr": "E3"}.get(user)
        api._roles = lambda user: ["manager"] if user.endswith("manager") else ["hr"] if user == "hr" else []
        api._overrides = lambda employee: {}
        api._perms_for = lambda roles, overrides: {"attendance.company"} if "hr" in roles else set()
        api._untracked = lambda es: []
        api._pair_of = lambda doc: None
        api._req_status = lambda doc: doc.status
        api._lunch_reminder_on = lambda user: True
        api._lunch_days = lambda *args: self.choices
        api._rows_by_employee = lambda *args: self.days
        self.api = api
        self.push = types.ModuleType("thg_mobile.push")
        self.push.send = Mock(return_value=1)
        self.patch = patch.dict(sys.modules, {"frappe": self.f, "frappe.utils": utils, "thg_mobile.api": api,
            "thg_mobile.push": self.push,
            "frappe.desk.doctype.notification_log.notification_log": types.SimpleNamespace(enqueue_create_notification=Mock())})
        self.patch.start()
        self.addCleanup(self.patch.stop)
        self.n = self.load("notifications")
        self.notify = self.load("notify")
        self.lunch = self.load("lunch_reminders")
        self.remind = self.load("reminders")
        self.checkins = self.load("checkin_notifications")

    def load(self, name):
        spec = importlib.util.spec_from_file_location("thg_mobile." + name, ROOT / (name + ".py"))
        m = importlib.util.module_from_spec(spec)
        sys.modules["thg_mobile." + name] = m
        spec.loader.exec_module(m)
        return m

    def exists(self, table, name):
        if table == "Notification Log":
            return next((n.name for n in self.logs.values() if n.thg_mobile_event == name["thg_mobile_event"]), None)
        return (table, name) in self.records

    def sql(self, query, params):
        if "tabUser" in query:
            return [(int(params[0] in self.enabled),)]
        if "tabNotification Log" in query:
            return [(n.name,) for n in self.logs.values() if n.thg_mobile_event == params[0]]
        return []

    def value(self, table, name, field=None, **kwargs):
        if table == "User": return int(name in self.enabled)
        if table == "Employee": return "staff"
        if table == "THG Attendance Adjustment": return "2026-12-16"
        return None

    def get_all(self, table, **kwargs):
        if table == "Employee": return self.people
        if table == "User": return list(self.enabled)
        if table == "DefaultValue": return []
        rows = [row for (dt, _), row in self.records.items() if dt == table]
        for field, value in kwargs.get("filters", {}).items():
            if isinstance(value, list):
                op, operand = value
                rows = [row for row in rows if row[field] != operand] if op == "!=" else [row for row in rows if row[field] in operand]
            else:
                rows = [row for row in rows if row.get(field) == value]
        return [row.name for row in rows]

    def doc(self, values, name=None):
        if isinstance(values, str):
            return self.logs[name] if values == "Notification Log" else self.records[(values, name)]
        row = Row(values, name=f"N{len(self.logs)+1}")
        def insert(**kwargs):
            self.logs[row.name] = row
            self.n.on_log_insert(row)
            return row
        row.insert = insert
        return row

    def request(self, doctype="Leave Application", state="Open", before=None, name="REQ-1", **kwargs):
        d = Row(doctype=doctype, name=name, employee="E1", docstatus=0, status=state, modified=str(self.now),
                flags=Row(), leave_approver="manager", approver="manager")
        d.update(kwargs)
        d.get_doc_before_save = lambda: before
        d.has_value_changed = lambda field: not before or before.get(field) != d.get(field)
        self.records[(doctype, d.name)] = d
        return d

    def emit(self, **kwargs):
        return self.n.emit(["staff"], "Leave Application", "REQ-1", "Private reason", "Sensitive salary/candidate", event="new", **kwargs)

    def test_event_retry_and_duplicate_recipients_create_one_log_and_push(self):
        self.emit(); self.emit()
        self.assertEqual(len(self.logs), 1)
        self.assertEqual(self.f.enqueue.call_count, 1)
        self.assertTrue(self.f.enqueue.call_args.kwargs["enqueue_after_commit"])

    def test_waiting_on_user_lock_past_cutoff_creates_no_late_reminder(self):
        def delayed(query, params):
            if "tabUser" in query:
                self.now = self.now.replace(minute=21)
            return self.sql(query, params)
        self.f.db.sql.side_effect = delayed
        self.lunch.run()
        self.assertFalse(self.logs)
        self.f.enqueue.assert_not_called()

    def test_disabled_and_guest_users_receive_nothing(self):
        self.n.emit(["Guest", "disabled"], "Employee", "E1", "Reminder", event="new")
        self.assertFalse(self.logs)

    def test_push_contains_no_detail_and_opens_exact_document(self):
        self.emit()
        self.n.deliver("N1")
        args, kwargs = self.push.send.call_args
        self.assertEqual(args[1], "THG Nội bộ")
        self.assertNotIn("Sensitive", args[2])
        self.assertEqual(kwargs["url"], "/thg/don-tu/REQ-1?thong_bao=N1")
        self.assertIn("Sensitive", self.logs["N1"].email_content)

    def test_url_escapes_ids_and_uses_correct_routes(self):
        for kind, prefix in [("request", "/don-tu/"), ("issue", "/tin-tuc/ban-tin/"),
                             ("requisition", "/quan-ly/de-nghi-tuyen-dung/"), ("applicant", "/quan-ly/ung-vien/"),
                             ("workday", "/ngay-cong/"), ("job", "/tin-tuc/tuyen-dung/")]:
            self.assertEqual(self.n.target_url({"name": kind, "params": {"id": "A/B ?"}}), "/thg"+prefix+"A%2FB%20%3F")

    def test_saved_lunch_period_target_is_shared_by_inbox_and_push(self):
        route = {"name": "lunch", "query": {"ky": "2026-12"}}
        self.n.emit(["staff"], "THG Lunch Choice", None, "Lunch changed", event="edit", route=route)
        self.assertEqual(self.n.target(self.logs["N1"]), route)
        self.n.deliver("N1")
        self.assertIn("/thg/com-trua?ky=2026-12&thong_bao=N1", self.push.send.call_args.kwargs["url"])

    def test_expired_and_disabled_user_push_are_dropped(self):
        self.emit(expires=self.now + timedelta(minutes=1))
        self.now += timedelta(minutes=1)
        self.assertEqual(self.n.deliver("N1"), 0)
        self.push.send.assert_not_called()
        self.logs["N1"].thg_push_expires_at = None
        self.enabled.remove("staff")
        self.assertEqual(self.n.deliver("N1"), 0)

    def test_submission_notifies_direct_manager_and_hr_for_correction(self):
        self.notify.on_request_update(self.request("THG Checkin Correction"))
        self.assertEqual({n.for_user for n in self.logs.values()}, {"manager", "hr"})

    def test_approved_and_rejected_requests_notify_owner_with_reason(self):
        for doctype in self.api.KINDS.values():
            for state in ("Approved", "Rejected"):
                self.logs.clear(); self.f.enqueue.reset_mock()
                before = Row(doctype=doctype, docstatus=0, status="Open")
                d = self.request(doctype, state, before, decision_note="Please correct dates")
                if doctype == "Attendance Request":
                    d.thg_request_status = state if state == "Rejected" else None
                    d.docstatus = 1 if state == "Approved" else 0
                self.notify.on_request_update(d)
                self.assertEqual({n.for_user for n in self.logs.values()}, {"staff"})
                self.assertIn("Please correct dates", self.logs["N1"].email_content)

    def test_cancellation_notifies_manager_and_hr(self):
        self.notify.on_request_update(self.request(state="Cancelled", before=Row(doctype="Leave Application", status="Open", docstatus=0)))
        self.assertEqual({n.for_user for n in self.logs.values()}, {"manager", "hr"})

    def test_unchanged_save_does_not_notify_again(self):
        self.notify.on_request_update(self.request(before=Row(doctype="Leave Application", status="Open", docstatus=0)))
        self.assertFalse(self.logs)

    def test_requisition_result_notifies_hr_and_author(self):
        for state in ("approved", "rejected"):
            self.logs.clear()
            d = self.request("Job Requisition", state, Row(status="open"), requested_by="E1")
            self.notify.on_requisition_update(d)
            self.assertEqual({n.for_user for n in self.logs.values()}, {"hr", "staff"})

    def test_new_requisition_only_notifies_directors(self):
        self.notify.on_requisition_update(self.request("Job Requisition", "open"))
        self.assertEqual({n.for_user for n in self.logs.values()}, {"director1", "director2"})

    def test_newsletter_publish_notifies_all_enabled_users_once(self):
        d = self.request("THG Newsletter Issue", published=1, title="Weekly")
        self.notify.publish_newsletter_notifications(d.name)
        self.notify.publish_newsletter_notifications(d.name)
        self.assertEqual({n.for_user for n in self.logs.values()}, self.enabled)
        self.assertEqual(len(self.logs), len(self.enabled))

    def test_lunch_only_eaters_and_no_repeat_before_cutoff(self):
        self.lunch.run(); self.lunch.run()
        self.assertEqual(len(self.logs), 1)
        self.assertEqual(self.logs["N1"].thg_reminder_employee, "E1")
        self.assertEqual(self.n.deliver("N1"), 1)
        self.assertEqual(self.push.send.call_args.kwargs["expires_at"], "2026-12-17T10:20:00+07:00")

    def test_lunch_skips_non_eaters_locked_and_excluded(self):
        for row in [Row(eat=False), Row(eat=True, locked=True), Row(eat=True, reason="leave")]:
            self.choices = {"E1": [row]}
            self.lunch.run()
            self.assertFalse(self.logs)

    def test_queued_lunch_drops_if_employee_changes_mind_or_turns_off(self):
        self.lunch.run()
        self.choices["E1"][0].eat = False
        self.assertEqual(self.n.deliver("N1"), 0)
        self.choices["E1"][0].eat = True
        self.api._lunch_reminder_on = lambda user: False
        self.assertEqual(self.n.deliver("N1"), 0)

    def test_lunch_window(self):
        for clock, expected in [("09:59:59", False), ("10:00:00", True), ("10:19:59", True), ("10:20:00", False)]:
            self.assertEqual(self.lunch.reminder_window(datetime.fromisoformat("2026-12-17 "+clock), time(10,20)), expected)
        self.assertFalse(self.lunch.reminder_window(datetime(2026,12,19,10), time(10,20)))

    def test_0845_skips_existing_clockin_excused_days_and_wrong_time(self):
        row = self.days["E1"][0]
        self.assertEqual(self.remind._due(row, 525), "in")
        self.assertIsNone(self.remind._due(row, 524))
        self.assertIsNone(self.remind._due(row, 530))
        row["in"] = "08:40"
        self.assertIsNone(self.remind._due(row, 525))
        row["in"] = None
        for excuse in ("leave", "wfh", "duty"):
            row.excused = excuse
            self.assertIsNone(self.remind._due(row, 525))

    def test_0845_half_day_leave_only_reminds_if_working_morning(self):
        for session, expected in [("am", None), ("pm", "half_in"), (None, None)]:
            row = Row(excused="half", half={"session":session}, **{"in":None})
            self.assertEqual(self.remind._due(row, 525), expected)

    def test_queued_attendance_rechecks_clockin_and_preference(self):
        self.now = self.now.replace(hour=8, minute=45)
        self.remind._notify(self.people[0], "in")
        self.days["E1"][0]["in"] = "08:44"
        self.assertEqual(self.n.deliver("N1"), 0)
        self.days["E1"][0]["in"] = None
        self.f.defaults.get_user_default.return_value = "0"
        self.assertEqual(self.n.deliver("N1"), 0)

    def test_checkout_reminder_uses_required_out_and_deduplicates_per_day(self):
        self.now = self.now.replace(hour=18, minute=4)
        self.days["E1"][0].update({"in": "08:35", "out": None, "requiredOut": "18:05", "status": "working"})
        self.f.get_all.side_effect = lambda table, **kwargs: ["staff"] if table == "DefaultValue" else self.get_all(table, **kwargs)
        self.f.db.get_value.side_effect = lambda table, *args, **kwargs: (
            Row(user_id="staff", status="Active") if table == "Employee" else self.value(table, *args, **kwargs)
        )
        self.remind.run_checkout()
        self.assertFalse(self.logs)
        self.now += timedelta(minutes=1)
        self.remind.run_checkout()
        self.now += timedelta(minutes=5)
        self.remind.run_checkout()
        self.assertEqual(len(self.logs), 1)
        self.assertEqual(self.n.deliver("N1"), 1)
        self.assertIn("chưa chấm công ra", self.push.send.call_args.args[2])
        self.assertIn("ngay=2026-12-17", self.push.send.call_args.kwargs["url"])
        self.days["E1"][0]["out"] = "18:09"
        self.assertEqual(self.n.deliver("N1"), 0)
        self.days["E1"][0]["out"] = None
        self.f.defaults.get_user_default.return_value = "0"
        self.assertEqual(self.n.deliver("N1"), 0)

    def test_checkout_deadline_skips_excused_days_and_people_without_required_out(self):
        now = self.now.replace(hour=18, minute=30)
        row = Row(date=str(now.date()), requiredOut="18:30", excused=None, status="working", **{"in": "09:00", "out": None})
        self.assertEqual(self.remind.checkout_deadline(row, now), now + timedelta(minutes=10))
        self.assertIsNone(self.remind.checkout_deadline(row, now + timedelta(minutes=10)))
        for values in [{"excused": "leave"}, {"excused": "half"}, {"excused": "wfh"}, {"excused": "duty"},
                       {"in": None}, {"out": "18:29"}, {"requiredOut": None}]:
            with self.subTest(values=values):
                self.assertIsNone(self.remind.checkout_deadline(Row(row, **values), now))

    def test_checkin_confirmation_queues_after_commit_and_sends_once_per_scan(self):
        scan = Row(name="SCAN-1", employee="E1", time=self.now, log_type="IN")
        scans = {scan.name: scan, "SCAN-2": Row(scan, name="SCAN-2", log_type="OUT")}

        def value(table, name, *args, **kwargs):
            if table == "Employee Checkin":
                return scans.get(name)
            if table == "Employee":
                return Row(user_id="staff", status="Active")
            return self.value(table, name, *args, **kwargs)

        self.f.db.get_value.side_effect = value
        self.checkins.on_checkin_insert(scan)
        self.f.enqueue.assert_called_once_with("thg_mobile.checkin_notifications.confirm", queue="short",
                                               enqueue_after_commit=True, checkin_name="SCAN-1")
        self.assertFalse(self.logs)
        self.checkins.confirm("SCAN-1")
        self.checkins.confirm("SCAN-1")
        self.checkins.confirm("SCAN-2")
        self.assertEqual(len(self.logs), 2)
        self.assertEqual({n.for_user for n in self.logs.values()}, {"staff"})
        self.assertIn("chấm công vào", self.logs["N1"].subject)
        self.assertIn("chấm công ra", self.logs["N2"].subject)
        self.assertEqual(self.n.deliver("N1"), 1)
        self.assertNotIn("10:00", self.push.send.call_args.args[2])
        self.assertIn("ngay=2026-12-17", self.push.send.call_args.kwargs["url"])
        self.now += timedelta(hours=1)
        self.f.enqueue.reset_mock()
        self.checkins.on_checkin_insert(scan)
        self.f.enqueue.assert_not_called()
        self.assertEqual(self.n.deliver("N2"), 0)

    def test_pending_requests_create_one_summary_per_approver_and_slot(self):
        self.now = self.now.replace(hour=11)
        leave = self.request()
        overtime = self.request("THG Overtime Request", name="OT-1")
        self.request(name="REQ-2", leave_approver="other_manager")
        self.enabled.add("other_manager")
        self.notify.remind_pending(); self.notify.remind_pending()
        self.assertEqual({n.for_user: n.subject for n in self.logs.values()},
                         {"manager": "Bạn có 2 đơn chờ duyệt", "other_manager": "Bạn có 1 đơn chờ duyệt"})
        self.assertEqual(len(self.logs), 2)
        self.assertEqual(self.f.enqueue.call_count, 2)
        self.assertEqual(self.n.deliver("N1"), 1)
        args, kwargs = self.push.send.call_args
        self.assertIn("/thg/quan-ly/duyet-don?thong_bao=N1", kwargs["url"])
        self.assertNotIn("2", args[2])
        leave.status = "Approved"
        overtime.status = "Approved"
        self.assertEqual(self.n.deliver("N1"), 0)
        leave.status = "Open"
        self.now = self.now.replace(hour=16)
        self.notify.remind_pending()
        self.assertEqual(len(self.logs), 4)
        self.assertEqual(self.logs["N3"].subject, "Bạn có 1 đơn chờ duyệt")

    def test_pending_checkin_summary_only_goes_to_hr_and_never_reminds_on_own_request(self):
        self.now = self.now.replace(hour=11)
        self.request("THG Checkin Correction")
        self.request("THG Checkin Correction", name="HR-OWN", employee="E3")
        self.notify.remind_pending()
        self.assertEqual([(n.for_user, n.subject) for n in self.logs.values()], [("hr", "Bạn có 1 đơn chờ duyệt")])
        self.api._perms_for = lambda roles, overrides: set()
        self.assertEqual(self.n.deliver("N1"), 0)

    def test_pending_legacy_log_stays_stored_but_does_not_send_push(self):
        self.emit(reminder="pending")
        self.assertEqual(len(self.logs), 1)
        self.f.enqueue.assert_not_called()
        self.assertEqual(self.n.deliver("N1"), 0)
        self.push.send.assert_not_called()

    def test_rejected_wfh_draft_is_not_reminded(self):
        self.now = self.now.replace(hour=11)
        self.request("Attendance Request", thg_request_status="Rejected")
        self.notify.remind_pending()
        self.assertFalse(self.logs)

    def api_function(self, name, env):
        tree = ast.parse((ROOT / "api.py").read_text(encoding="utf-8"))
        node = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == name)
        node.decorator_list = []
        exec(compile(ast.Module(body=[node], type_ignores=[]), "api.py", "exec"), env)
        return env[name]

    def test_wfh_rejection_and_cancel_keep_document_for_notification_link(self):
        d = self.request("Attendance Request")
        d.add_comment, d.save, d.delete = Mock(), Mock(), Mock()
        self.f.session.user = "manager"
        env = dict(frappe=self.f, _=lambda s:s, _find=lambda name:("wfh",d), _hr_decides=lambda kind:False,
                   _require=Mock(), _roles=lambda: ["manager"], _decides_requests=self.api._decides_requests, _approver_user=lambda *args:"manager", _status=lambda *args:"open",
                   KINDS=self.api.KINDS, _serialize=lambda *args: {})
        decide = self.api_function("decide_request", env)
        decide(d.name, "rejected", "Fix the dates")
        self.assertEqual(d.thg_request_status, "Rejected")
        self.assertEqual(d.decision_note, "Fix the dates")
        d.save.assert_called_once()
        d.delete.assert_not_called()
        d.save.reset_mock()
        env["_employee"] = lambda:d.employee
        cancel = self.api_function("cancel_request", env)
        cancel(d.name)
        self.assertEqual(d.thg_request_status, "Cancelled")
        d.save.assert_called_once()
        d.delete.assert_not_called()

    def test_inbox_uses_saved_target_and_paginates_with_total_unread_separate(self):
        from html import unescape
        route = {"name":"lunch","query":{"ky":"2026-12"}}
        self.n.emit(["staff"], "THG Lunch Choice", None, "Lunch update", "A < B", event="edit", route=route)
        row = self.logs["N1"]
        row.read, row.creation = 0, self.now
        self.f.get_all = Mock(side_effect=[[row], [Row(total=93)]])
        env = dict(frappe=self.f, cint=int, html_unescape=unescape, _iso=str,
                   DOCTYPE_KIND=self.api.DOCTYPE_KIND, RES_DOCTYPE="THG Resignation Request",
                   WD_DOCTYPE="THG Workday Confirmation", LUNCH_DOCTYPE="THG Lunch Choice")
        listing = self.api_function("list_notifications",env)
        result = listing(50)
        self.assertEqual(result[0]["to"],route)
        self.assertEqual(result[0]["body"],"A < B")
        self.assertEqual(self.f.get_all.call_args.kwargs["limit_start"],50)
        scope = self.n.inbox_scope()
        self.assertIn(["thg_push_reminder", "!=", "pending"], self.f.get_all.call_args.kwargs["or_filters"])
        count = self.api_function("get_notification_count",env)
        self.assertEqual(count(),{"unread":93})
        self.assertEqual(self.f.get_all.call_args.kwargs["filters"], {"for_user": "hr", "read": 0})
        self.assertEqual(self.f.get_all.call_args.kwargs["or_filters"], scope["or_filters"])

    def test_raw_push_final_boundary_strips_legacy_sensitive_details(self):
        webpush = Mock()
        pywebpush = types.ModuleType("pywebpush")
        pywebpush.webpush = webpush
        pywebpush.WebPushException = type("WebPushException", (Exception,), {})
        self.f.conf = {"thg_vapid_private_key":"private", "thg_vapid_subject":"mailto:test@example.com"}
        self.f.get_all = Mock(return_value=[Row(name="SUB", endpoint="https://push.example", p256dh="key", auth="auth")])
        with patch.dict(sys.modules, {"pywebpush": pywebpush}):
            m = self.load("push")
            m.send("staff", "Candidate Alice / salary", "Reason for leave: illness")
        payload = json.loads(webpush.call_args.args[1])
        self.assertEqual(payload["title"], "THG Nội bộ")
        self.assertNotIn("Alice", json.dumps(payload))
        self.assertNotIn("illness", json.dumps(payload))


if __name__ == "__main__": unittest.main()
