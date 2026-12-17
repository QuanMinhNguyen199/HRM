"""Machine attendance clock rules remain after removing the outings feature."""
import ast
import importlib.util
import unittest
from pathlib import Path
from datetime import datetime

ROOT = Path(__file__).parents[1] / "thg_mobile"
spec = importlib.util.spec_from_file_location("attendance_outings", ROOT / "attendance_outings.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class AttendanceClockTests(unittest.TestCase):
    def setUp(self):
        self.day = "2026-12-15"
        source = ast.parse((ROOT / "api.py").read_text(encoding="utf-8"))
        nodes = [n for n in source.body if isinstance(n, ast.FunctionDef) and n.name in ("_work_day", "_day_item")]
        env = dict(DAY_START_MIN=480, LATE_AFTER_MIN=540, WORK_MIN=480, LUNCH_MIN=90,
                   _hhmm=lambda n: f"{n // 60:02d}:{n % 60:02d}",
                   _mins=lambda value: sum(int(v) * factor for v, factor in zip(str(value).split(":")[:2], [60, 1])))
        exec(compile(ast.Module(body=nodes, type_ignores=[]), "api.py", "exec"), env)
        self.work_day = env["_work_day"]
        self.day_item = env["_day_item"]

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


    def test_removed_outing_records_do_not_change_attendance(self):
        old = [{"kind": "personal", "source": "scan", "review": "recorded",
                "start": f"{self.day} 10:00:00", "end": f"{self.day} 11:00:00"}]
        item = self.day_item(self.day, {"in": 480, "out": 1050}, None, None, None, self.day, outings=old)
        self.assertEqual((item["requiredOut"], item["shortMinutes"], item["status"]), ("17:30", 0, "present"))
        self.assertEqual(item["machine"], {"in": "08:00", "out": "17:30"})

    def test_standard_late_and_early_rules(self):
        self.assertEqual(self.work_day(480, 1050), ("17:30", 0, 0))
        self.assertEqual(self.work_day(480, 1040), ("17:30", 0, 10))
        self.assertEqual(self.work_day(550, 1110), ("18:30", 10, 0))


if __name__ == "__main__": unittest.main()
