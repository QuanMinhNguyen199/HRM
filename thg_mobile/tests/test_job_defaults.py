"""Nội dung điền sẵn của form tin tuyển dụng (29/12/2026). Chạy hàm thật của api.py với frappe giả, không cần site Frappe."""
import ast
import json
import types
import unittest
from pathlib import Path


def sections(**kw):
    return json.dumps([{"heading": h, **({"items": v} if isinstance(v, list) else {"text": v})} for h, v in kw.items()],
                      ensure_ascii=False)


class JobDefaultsTests(unittest.TestCase):
    def run_with(self, posts):
        frappe = types.SimpleNamespace(get_all=lambda *a, **k: posts, parse_json=json.loads)
        tree = ast.parse((Path(__file__).parents[1] / "thg_mobile" / "api.py").read_text(encoding="utf-8"))
        node = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == "_section_defaults")
        env = {"frappe": frappe}
        exec(compile(ast.Module([node], []), "api.py", "exec"), env)
        return env["_section_defaults"]()

    def test_shared_text_is_used_even_when_the_newest_post_is_different(self):
        own = sections(**{"Giới thiệu": "Tìm Business Analyst", "Quyền lợi": ["Senior BA"], "Cách ứng tuyển": "Gửi CV [BA]"})
        common = sections(**{"Giới thiệu": "Chung", "Quyền lợi": ["A", "B"], "Cách ứng tuyển": "Gửi CV"})
        self.assertEqual(self.run_with([own, common, common]), {"intro": "Chung", "benefits": "A\nB", "apply": "Gửi CV [BA]"})

    def test_text_of_a_single_post_is_not_copied(self):
        one = sections(**{"Giới thiệu": "Riêng", "Quyền lợi": "Riêng", "Cách ứng tuyển": "Gửi CV"})
        self.assertEqual(self.run_with([one]), {"intro": "", "benefits": "", "apply": "Gửi CV"})

    def test_no_posts_or_empty_sections(self):
        self.assertEqual(self.run_with([None, "[]"]), {"intro": "", "benefits": "", "apply": ""})


if __name__ == "__main__":
    unittest.main()
