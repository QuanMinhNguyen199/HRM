"""Daily outing accumulation and checkout math, independent of Frappe runtime."""
import ast
import importlib.util
import unittest
from pathlib import Path
from datetime import datetime

ROOT = Path(__file__).parents[1] / "thg_mobile"
spec = importlib.util.spec_from_file_location("attendance_outings", ROOT / "attendance_outings.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class AttendanceOutingTests(unittest.TestCase):
    def setUp(self):
        self.day = "2026-12-15"
        self.now = "2026-12-15 18:00:00"
        source = ast.parse((ROOT / "api.py").read_text(encoding="utf-8"))
        node = next(n for n in source.body if isinstance(n, ast.FunctionDef) and n.name == "_work_day")
        env = dict(DAY_START_MIN=480, LATE_AFTER_MIN=540, WORK_MIN=480, LUNCH_MIN=90,
                   _hhmm=lambda n: f"{n // 60:02d}:{n % 60:02d}")
        exec(compile(ast.Module(body=[node], type_ignores=[]), "api.py", "exec"), env)
        self.work_day = env["_work_day"]
        day_node = next(n for n in source.body if isinstance(n, ast.FunctionDef) and n.name == "_day_item")
        env.update(personal_outing_time=module.personal_outing_time, now_datetime=lambda: datetime.fromisoformat(self.now),
                   _mins=lambda value: sum(int(v) * factor for v, factor in zip(str(value).split(":")[:2], [60, 1])),
                   _user_name=lambda value: value, _iso=str)
        exec(compile(ast.Module(body=[day_node], type_ignores=[]), "api.py", "exec"), env)
        self.day_item = env["_day_item"]

    def row(self, clock_from, clock_to=None, **changes):
        return {"start": f"{self.day} {clock_from}", "end": f"{self.day} {clock_to}" if clock_to else None,
                "kind": "personal", "source": "live", "review": "recorded", **changes}

    def total(self, rows, time_in="08:00", time_out=None, now=None):
        return module.personal_outing_time(self.day, time_in, time_out, rows, now or self.now)

    def test_multiple_trips_accumulate_beyond_twenty_minutes(self):
        result = self.total([self.row("10:00:00", "10:15:00"), self.row("15:00:00", "15:10:00")])
        self.assertEqual(result, {"seconds": 1500, "minutes": 25})
        self.assertEqual(self.work_day(480, None, result["minutes"])[0], "17:55")

    def test_makeup_is_not_capped_at_1830(self):
        self.assertEqual(self.work_day(540, None, 15)[0], "18:45")

    def test_working_until_updated_checkout_clears_shortfall_once(self):
        self.assertEqual(self.work_day(480, 1050, 15), ("17:45", 0, 15))
        self.assertEqual(self.work_day(480, 1065, 15), ("17:45", 0, 0))
        self.assertEqual(self.work_day(550, 1125, 15), ("18:45", 10, 0))

    def test_meeting_never_adds_makeup(self):
        self.assertEqual(self.total([self.row("10:00:00", "11:00:00", kind="business")])["minutes"], 0)

    def test_lunch_is_excluded(self):
        self.assertEqual(self.total([self.row("11:50:00", "12:10:00"), self.row("13:20:00", "13:40:00"), self.row("12:20:00", "13:00:00")])["minutes"], 20)

    def test_scan_outing_counts_without_approval(self):
        self.assertEqual(self.total([self.row("10:00:00", "10:12:00", source="scan", review="pending")])["minutes"], 12)

    def scans(self, *pairs):
        return [(datetime.fromisoformat(f"{self.day} {t}"), k) for t, k in pairs]

    def test_scan_pairs_take_first_scan_of_each_run(self):
        logs = self.scans(("08:01:00", "IN"), ("10:00:00", "OUT"), ("10:00:30", "OUT"), ("10:14:00", "IN"),
                          ("10:14:20", "IN"), ("17:40:00", "OUT"), ("17:41:00", "OUT"))
        pairs = module.scan_pairs(logs)
        self.assertEqual([(str(a), str(b)) for a, b in pairs], [(f"{self.day} 10:00:00", f"{self.day} 10:14:00")])

    def test_scan_pairs_ignore_untyped_and_never_cross_midnight(self):
        logs = self.scans(("09:00:00", None), ("17:30:00", "OUT")) + [(datetime.fromisoformat("2026-12-16 08:00:00"), "IN")]
        self.assertEqual(module.scan_pairs(logs), [])

    def clock(self, *pairs):
        return module.day_clock(("EMP", datetime.fromisoformat(f"{self.day} {t}"), k) for t, k in pairs)[("EMP", self.day)]

    def test_day_clock_earliest_in_latest_out(self):
        self.assertEqual(self.clock(("08:05:00", "IN"), ("08:06:00", "IN"), ("10:00:00", "OUT"), ("10:15:00", "IN"),
                                    ("17:40:00", "OUT"), ("17:42:00", "OUT")), {"in": 485, "out": 1062})

    def test_out_followed_by_in_is_an_outing_not_check_out(self):
        # Đang ra ngoài rồi quay lại, chưa quét ra về: không có giờ ra, không bị tính về sớm lúc 10:00.
        self.assertEqual(self.clock(("08:05:00", "IN"), ("10:00:00", "OUT"), ("10:15:00", "IN")), {"in": 485, "out": None})

    def test_untyped_device_keeps_first_in_last_out(self):
        self.assertEqual(self.clock(("08:05:00", None), ("12:00:00", None), ("17:40:00", None)), {"in": 485, "out": 1060})

    def test_clip_to_clock_in_and_clock_out(self):
        rows = [self.row("07:50:00", "08:10:00"), self.row("17:25:00", "17:45:00")]
        self.assertEqual(self.total(rows, time_in="08:05", time_out="17:30")["minutes"], 10)
        self.assertEqual(self.total(rows, time_in=None)["minutes"], 0)

    def test_overlapping_intervals_are_not_double_counted(self):
        rows = [self.row("10:00:00", "10:15:00"), self.row("10:10:00", "10:20:00", source="manual", review="approved")]
        self.assertEqual(self.total(rows)["minutes"], 20)

    def test_round_daily_total_once(self):
        rows = [self.row("10:00:00", "10:00:20"), self.row("15:00:00", "15:00:20")]
        self.assertEqual(self.total(rows), {"seconds": 40, "minutes": 1})

    def test_pending_manual_changes_do_not_affect_attendance(self):
        rows = [self.row("10:00:00", "10:15:00", source="manual", review="pending"),
                self.row("10:30:00", "10:45:00", source="manual", review="approved")]
        self.assertEqual(self.total(rows)["minutes"], 15)

    def test_live_times_count_before_explanation_is_approved(self):
        for review in ["pending", "recorded", "approved", "rejected"]:
            with self.subTest(review=review):
                self.assertEqual(self.total([self.row("10:00:00", "10:15:00", review=review)])["minutes"], 15)

    def test_live_timer_updates_without_waiting_for_return(self):
        row = self.row("10:00:00")
        self.assertEqual(self.total([row], now="2026-12-15 10:15:00")["minutes"], 15)
        self.assertEqual(self.total([row], now="2026-12-15 10:16:00")["minutes"], 16)

    def test_forgotten_overnight_timer_does_not_infer_absence(self):
        row = self.row("16:00:00", start="2026-12-14 16:00:00")
        self.assertEqual(self.total([row])["minutes"], 0)

    def test_legacy_pending_times_wait_for_review(self):
        row = self.row("10:00:00", "10:15:00", source=None, review="pending")
        self.assertEqual(self.total([row])["minutes"], 0)
        row["review"] = "approved"
        self.assertEqual(self.total([row])["minutes"], 15)

    def test_timezone_instants_match_local_time(self):
        row = self.row("10:00:00", "10:15:00", start="2026-12-15T03:00:00Z", end="2026-12-15T03:15:00Z")
        self.assertEqual(self.total([row])["minutes"], 15)

    def test_daily_attendance_uses_makeup_and_preserves_machine_logs(self):
        rows = [self.row("10:00:00", "10:15:00")]
        item = self.day_item(self.day, {"in": 480, "out": 1050}, None, None, None, self.day, outings=rows)
        self.assertEqual((item["requiredOut"], item["earlyMinutes"], item["shortMinutes"]), ("17:45", 15, 15))
        self.assertEqual(item["machine"], {"in": "08:00", "out": "17:30"})
        self.assertEqual(item["out"], "17:30")

    def test_leave_and_wfh_do_not_create_makeup_checkout(self):
        rows = [self.row("10:00:00", "10:15:00")]
        for leave, excused in [({"approved": {"kind": "full"}}, None), ({}, "wfh")]:
            item = self.day_item(self.day, {"in": 480, "out": None}, None, excused, None, self.day, leave, rows)
            self.assertIsNone(item["requiredOut"])
            self.assertEqual(item["personalOutingMinutes"], 0)

    def test_forecast_crossing_midnight_has_valid_clock_and_day_offset(self):
        rows = [self.row("08:00:00", "12:00:00"), self.row("13:30:00", "17:00:00")]
        item = self.day_item(self.day, {"in": 480, "out": None}, None, None, None, self.day, outings=rows)
        self.assertEqual((item["requiredOut"], item["requiredOutDayOffset"]), ("01:00", 1))

    def test_subsecond_storage_precision_does_not_add_a_minute(self):
        row = self.row("10:00:00.000100", "10:15:00.000200")
        self.assertEqual(self.total([row])["minutes"], 15)

    def test_half_day_policy_is_unchanged(self):
        rows = [self.row("10:00:00", "10:15:00")]
        item = self.day_item(self.day, {"in": 480, "out": None}, None, None, None, self.day,
                             {"approved": {"kind": "half", "session": "pm"}}, rows)
        self.assertIsNone(item["requiredOut"])
        self.assertEqual(item["personalOutingMinutes"], 0)


if __name__ == "__main__": unittest.main()
