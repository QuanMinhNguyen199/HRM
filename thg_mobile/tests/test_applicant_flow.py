"""Hồ sơ ứng tuyển (chốt 25/12/2026): Phòng Nhân sự sàng lọc → trưởng bộ phận cho ý kiến → Ban Giám đốc duyệt →
Phòng Nhân sự mời phỏng vấn. Chạy các hàm thật của api.py với frappe giả, không cần site Frappe."""
import ast
import re
import sys
import types
import unittest
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

FUNCS = {"_applicant_access", "_applicant_recipients", "_applicant", "decide_applicant",
         "preview_applicant_email"}
CONSTS = {"APP_STAGE_STATUS", "APP_NOTIFY", "APP_NOTE_RE", "APP_FIELDS"}
WHO = {"hr": ("E-HR", {"applicants.manage"}, ["employee", "hr"]),
       "manager": ("E-M", set(), ["employee", "manager"]),
       "director": ("E-D", {"applicants.decide"}, ["employee", "manager", "director"]),
       "staff": ("E-S", set(), ["employee"])}
USER_OF = {v[0]: k for k, v in WHO.items()}


class Row(dict):
    __getattr__ = dict.get


class Refused(Exception):
    pass


class ApplicantFlowTests(unittest.TestCase):
    def setUp(self):
        self.app = Row(name="APP-1", applicant_name="Demo", email_id="demo@example.com", thg_job_post="JOB-1", thg_stage="new",
                       thg_opinion=None, creation=datetime(2026, 12, 20), thg_source="website")
        self.reviewer = "E-M"
        self.comments, self.mails, self.notes = [], [], []
        self.f = types.ModuleType("frappe")
        self.f.session = Row(user="hr")
        self.f.PermissionError = self.f.DoesNotExistError = Refused
        self.f.throw = Mock(side_effect=lambda msg, *a: (_ for _ in ()).throw(Refused(msg)))
        self.f.whitelist = lambda *a, **k: (lambda fn: fn)
        self.f.log_error = Mock()
        self.f.utils = SimpleNamespace(strip_html=lambda v: v)
        self.f.db = SimpleNamespace(get_value=self.value, set_value=lambda dt, n, v: self.app.update(v))
        self.f.get_doc = lambda d: SimpleNamespace(insert=lambda **k: self.comments.append(Row(content=d["content"], owner=self.f.session.user)))
        self.f.sendmail = lambda **k: self.mails.append(Row(k))
        log = types.SimpleNamespace(enqueue_create_notification=lambda users, d: self.notes.append((set(users), d["subject"])))
        patcher = patch.dict(sys.modules, {"frappe": self.f, "frappe.desk.doctype.notification_log.notification_log": log})
        patcher.start()
        self.addCleanup(patcher.stop)
        source = ast.parse((Path(__file__).parents[1] / "thg_mobile" / "api.py").read_text(encoding="utf-8"))
        nodes = [n for n in source.body if (isinstance(n, ast.FunctionDef) and n.name in FUNCS)
                 or (isinstance(n, ast.Assign) and getattr(n.targets[0], "id", None) in CONSTS)]
        self.assertEqual(len(nodes), len(FUNCS) + len(CONSTS))
        env = {"frappe": self.f, "_": lambda s: s, "re": re, "datetime": datetime, "get_datetime": lambda v: v,
               "_perms": lambda: WHO[self.f.session.user][1], "_roles": lambda: WHO[self.f.session.user][2],
               "_employee": lambda required=True: WHO[self.f.session.user][0],
               "_perm_users": lambda key: {u for u, v in WHO.items() if key in v[1]},
               "_require_perm": self.require, "_applicant_reviewer": lambda a: self.reviewer or a.thg_reviewer,
               "_check_reviewer": self.check_reviewer, "_reviewer_options": lambda: [{"id": "E-M"}], "_app_job_title": lambda a: "Job",
               "_iso": str, "_applicant_history": lambda a: [c.content for c in self.comments], "_can_see_jobs": lambda: True,
               "_parse_interview": lambda i: (datetime(2027, 1, 4, 9), "Room"), "_html_to_text": lambda h: h,
               "_applicant_email": lambda a, d, s=None: {"to": a.email_id, "subject": d, "html": d} if d in ("interview", "rejected") else None}
        exec(compile(ast.Module(body=nodes, type_ignores=[]), "api.py", "exec"), env)
        self.env = env

    def value(self, doctype, name, field, as_dict=False):
        if doctype == "Job Applicant":
            return Row(self.app)
        if doctype == "Employee":
            return USER_OF[name] if field == "user_id" else name
        if doctype == "User":
            return f"{name}@thg.example"
        return "Published"

    def require(self, key):
        if key not in WHO[self.f.session.user][1]:
            raise Refused(key)

    def check_reviewer(self, employee):
        if employee != "E-M":
            raise Refused(employee)
        return employee

    def act(self, user, decision, **kw):
        self.f.session.user = user
        return self.env["decide_applicant"]("APP-1", decision, **kw)

    def refuse(self, user, *decisions):
        for d in decisions:
            with self.subTest(user=user, decision=d, stage=self.app.thg_stage), self.assertRaises(Refused):
                self.act(user, d)

    def test_full_flow_one_owner_per_step(self):
        self.refuse("staff", "shortlisted")
        self.refuse("manager", "fit")
        self.refuse("director", "approved", "rejected")
        self.refuse("hr", "interview", "approved")
        self.act("hr", "shortlisted")
        self.assertEqual(self.app.thg_stage, "shortlisted")
        self.assertEqual(self.notes[-1][0], {"manager"})
        self.refuse("hr", "interview", "rejected", "fit")
        self.refuse("director", "approved")
        self.act("manager", "unfit")
        self.assertEqual((self.app.thg_stage, self.app.thg_opinion), ("reviewed", "unfit"))
        self.assertEqual(self.notes[-1], ({"director"}, "Hồ sơ ứng tuyển chờ Ban Giám đốc duyệt: Demo"))
        self.refuse("hr", "interview", "rejected", "approved")
        self.refuse("manager", "approved", "fit")
        self.act("director", "approved")  # duyệt được cả khi ý kiến là chưa phù hợp
        self.assertEqual(self.app.thg_stage, "approved")
        self.assertEqual(self.notes[-1][0], {"hr", "manager"})
        self.assertFalse(self.mails)
        self.refuse("director", "interview")
        self.refuse("hr", "rejected", "hold", "shortlisted")
        self.act("hr", "interview")
        self.assertEqual((self.app.thg_stage, self.app.thg_interview_place), ("interview", "Room"))
        self.assertEqual(self.notes[-1][0], {"manager"})
        self.assertEqual([c.content.split("]")[0][1:] for c in self.comments],
                         ["shortlisted", "unfit", "approved_director", "interview", "emailed"])
        for c in self.comments:
            self.assertTrue(self.env["APP_NOTE_RE"].match(c.content))

    def test_director_rejection_waits_for_hr_to_send_the_letter(self):
        self.act("hr", "shortlisted")
        self.act("manager", "fit")
        self.act("director", "rejected")
        self.assertEqual((self.app.thg_stage, self.app.status), ("declined", "Open"))
        self.assertFalse(self.mails)
        self.assertEqual(self.notes[-1][0], {"hr", "manager"})
        self.refuse("director", "approved", "rejected")
        self.refuse("manager", "rejected", "fit")
        self.refuse("hr", "interview", "approved", "shortlisted", "hold")  # không đảo quyết định của Ban Giám đốc
        self.f.session.user = "hr"
        self.assertTrue(self.env["_applicant"](Row(self.app))["canSendRejection"])
        self.act("hr", "rejected")
        self.assertEqual((self.app.thg_stage, self.app.status), ("rejected", "Rejected"))
        self.assertEqual([c.content for c in self.comments[2:]], ["[rejected_director]", "[declined]", "[emailed] rejected"])
        self.assertEqual((len(self.mails), self.mails[0].reply_to), (1, "hr@thg.example"))
        for c in self.comments:
            self.assertTrue(self.env["APP_NOTE_RE"].match(c.content))

    def test_hr_must_pick_a_reviewer_when_job_has_none(self):
        self.reviewer = None
        self.f.session.user = "hr"
        out = self.env["_applicant"](Row(self.app), full=True)
        self.assertTrue(out["reviewers"])
        for bad in (None, "E-D"):
            with self.assertRaises(Refused):
                self.act("hr", "shortlisted", reviewer=bad)
        self.assertEqual(self.app.thg_stage, "new")
        self.act("hr", "shortlisted", reviewer="E-M")
        self.assertEqual((self.app.thg_stage, self.app.thg_reviewer), ("shortlisted", "E-M"))
        self.assertEqual(self.notes[-1][0], {"manager"})
        self.refuse("director", "approved")
        self.act("manager", "fit")
        self.assertEqual(self.app.thg_stage, "reviewed")

    def test_job_reviewer_cannot_be_overridden_when_screening(self):
        self.act("hr", "shortlisted", reviewer="E-S")
        self.assertIsNone(self.app.thg_reviewer)
        self.assertEqual(self.notes[-1][0], {"manager"})

    def load(self, *names):
        source = ast.parse((Path(__file__).parents[1] / "thg_mobile" / "api.py").read_text(encoding="utf-8"))
        nodes = [n for n in source.body if isinstance(n, ast.FunctionDef) and n.name in names]
        self.assertEqual(len(nodes), len(names))
        env = {**self.env, "_require": lambda role: self.assertIn(role, WHO[self.f.session.user][2])}
        exec(compile(ast.Module(body=nodes, type_ignores=[]), "api.py", "exec"), env)
        return env

    def test_director_never_gives_the_opinion(self):
        self.f.local = SimpleNamespace()
        env = self.load("_applicant_reviewer", "_job_reviewer", "_decides_applicants")
        job, requester = Row(reviewer=None, job_requisition="JR-1"), "E-D"
        base = self.f.db.get_value
        self.f.db.get_value = lambda dt, n, f, **k: job if dt == "THG Job Post" else requester if dt == "Job Requisition" else base(dt, n, f, **k)
        a = Row(thg_job_post="JOB-1")
        self.assertIsNone(env["_applicant_reviewer"](a))  # giám đốc gửi đề nghị cũ: Phòng Nhân sự phải chọn
        self.assertEqual(env["_applicant_reviewer"](Row(a, thg_reviewer="E-M")), "E-M")
        job.reviewer = "E-D"
        self.assertIsNone(env["_applicant_reviewer"](a))
        requester = "E-M"
        self.assertEqual(env["_applicant_reviewer"](a), "E-M")
        self.assertIsNone(env["_applicant_reviewer"](Row()))

    def test_director_cannot_send_a_requisition(self):
        self.f.parse_json = Mock(side_effect=Refused("tới bước kiểm nội dung"))
        create = self.load("create_requisition")["create_requisition"]
        for user, message in (("director", "Ban Giám đốc duyệt"), ("manager", "tới bước")):
            self.f.session.user = user
            with self.assertRaisesRegex(Refused, message):
                create({})

    def test_no_step_keeps_a_note(self):
        self.act("hr", "hold")
        self.act("hr", "shortlisted")
        self.act("manager", "unfit")
        self.act("director", "approved")
        self.assertEqual([c.content for c in self.comments], ["[hold]", "[shortlisted]", "[unfit]", "[approved_director]"])

    def test_hr_can_reject_at_screening_without_a_reason(self):
        self.act("hr", "rejected")
        self.assertEqual((self.app.thg_stage, len(self.mails)), ("rejected", 1))

    def test_contact_details_only_for_hr(self):
        self.app.update(thg_stage="reviewed", thg_opinion="fit")
        self.f.session.user = "director"
        out = self.env["_applicant"](Row(self.app), full=True)
        self.assertNotIn("email", out)
        self.assertTrue(out["canApprove"] and not out["canScreen"] and not out["canInvite"])
        for decision in ("interview", "rejected"):
            with self.assertRaises(Refused):
                self.env["preview_applicant_email"]("APP-1", decision)
        self.f.session.user = "hr"
        self.assertEqual(self.env["_applicant"](Row(self.app), full=True)["email"], "demo@example.com")


if __name__ == "__main__":
    unittest.main()
