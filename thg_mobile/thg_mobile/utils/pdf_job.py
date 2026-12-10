"""Đọc PDF tin tuyển dụng thành nội dung có cấu trúc.

Cùng quy tắc với frontend/src/lib/pdfParse.js (bản chạy trên trình duyệt ở chế độ minh họa):
1. Ghép chữ thành dòng theo toạ độ y, đọc từ trên xuống.
2. Tiêu đề tin = dòng có cỡ chữ lớn nhất trong 8 dòng đầu trang 1.
3. Tiêu đề mục = dòng khớp danh sách mục quen thuộc, hoặc dòng ngắn có cỡ chữ lớn hơn chữ thường.
4. Dòng bắt đầu bằng ký hiệu gạch đầu dòng thành một ý trong danh sách.
5. Không có lớp chữ (PDF scan) → render từng trang thành ảnh (cần PyMuPDF).

CHƯA chạy với PDF tin tuyển dụng thật của THG (chưa có file mẫu). Cần thử và chỉnh quy tắc khi có file.
"""

import io
import re

from pypdf import PdfReader

KNOWN_HEADINGS = re.compile(
    r"^(\d+\s*[.)]\s*)?(giới thiệu|về chúng tôi|mô tả công việc|trọng tâm công việc|nhiệm vụ|trách nhiệm|yêu cầu|"
    r"kỹ năng( chính)?|điểm cộng|ưu tiên|quyền lợi|phúc lợi|chế độ|địa điểm( làm việc)?|thời gian làm việc|"
    r"cách ứng tuyển|hồ sơ ứng tuyển|liên hệ)\b",
    re.I,
)
BULLET = re.compile(r"^[•●▪◦\-–—·*✓➢►]\s*")
KV = re.compile(r"^(vị trí|bộ phận|phòng ban|địa điểm|nơi làm việc)\s*[:：]\s*(.+)$", re.I)
MIN_TEXT_CHARS = 40
MAX_PAGES_AS_IMAGES = 12


def _page_lines(page, page_no):
    rows = {}

    def visit(text, cm, tm, font_dict, font_size):
        if not text or not text.strip():
            return
        # Vị trí thực = ma trận chữ nhân ma trận biến đổi hiện tại.
        y = tm[5] * cm[3] + cm[5]
        x = tm[4] * cm[0] + cm[4]
        size = abs(font_size * (tm[3] or 1) * (cm[3] or 1))
        key = round(y / 2) * 2
        rows.setdefault(key, []).append((x, text, size))

    page.extract_text(visitor_text=visit)
    lines = []
    for _, parts in sorted(rows.items(), key=lambda r: -r[0]):
        parts.sort(key=lambda p: p[0])
        text = re.sub(r"\s+", " ", " ".join(p[1] for p in parts)).strip()
        if text:
            lines.append({"text": text, "size": max(p[2] for p in parts), "page": page_no})
    return lines


def _body_size(lines):
    """Cỡ chữ thân bài = cỡ chữ chiếm nhiều ký tự nhất (trung vị lệch khi có nhiều tiêu đề ngắn)."""
    chars = {}
    for line in lines:
        k = round(line["size"] * 2) / 2
        chars[k] = chars.get(k, 0) + len(line["text"])
    return max(chars.items(), key=lambda kv: kv[1])[0]


def parse_job_pdf(content: bytes) -> dict:
    reader = PdfReader(io.BytesIO(content))
    if reader.is_encrypted:
        raise ValueError("PDF có mật khẩu.")
    lines = []
    for i, page in enumerate(reader.pages, start=1):
        lines.extend(_page_lines(page, i))

    if sum(len(line["text"]) for line in lines) < MIN_TEXT_CHARS:
        return {"parse": "pages", "num_pages": len(reader.pages), "pages": render_pages(content)}

    body = _body_size(lines)
    head = [line for line in lines if line["page"] == 1][:8]
    title_line = max(head, key=lambda line: line["size"])

    department = location = ""
    sections = []
    current = None
    paragraph = ""

    def flush():
        nonlocal paragraph
        if paragraph and current is not None:
            current["text"] = f'{current["text"]} {paragraph}'.strip()
        paragraph = ""

    for line in lines:
        if line is title_line:
            continue
        text = line["text"]
        kv = KV.match(text)
        if kv:
            key = kv.group(1).lower()
            if key.startswith(("địa", "nơi")):
                location = location or kv.group(2)
            else:
                department = department or kv.group(2)
            continue
        is_heading = (KNOWN_HEADINGS.match(text) and len(text) < 48) or (
            line["size"] > body * 1.15 and len(text) < 60 and not BULLET.match(text)
        )
        if is_heading:
            flush()
            heading = re.sub(r"[:：]$", "", re.sub(r"^\d+\s*[.)]\s*", "", text))
            current = {"heading": heading, "items": [], "text": ""}
            sections.append(current)
            continue
        if current is None:
            current = {"heading": "Giới thiệu", "items": [], "text": ""}
            sections.append(current)
        if BULLET.match(text):
            flush()
            current["items"].append(BULLET.sub("", text))
        elif current["items"] and not re.search(r"[.:;!?]$", current["items"][-1]):
            current["items"][-1] += f" {text}"
        else:
            paragraph = f"{paragraph} {text}".strip()
    flush()

    cleaned = []
    for s in sections:
        item = {"heading": s["heading"]}
        if s["items"]:
            item["items"] = s["items"]
        if s["text"]:
            item["text"] = s["text"]
        if len(item) > 1:
            cleaned.append(item)

    first = next((s["text"] for s in cleaned if s.get("text")), None) or ", ".join(cleaned[0].get("items", [])) if cleaned else ""
    summary = first if len(first) <= 160 else first[:157].rstrip() + "…"
    return {
        "parse": "text",
        "title": title_line["text"],
        "department": department,
        "location": location,
        "summary": summary,
        "sections": cleaned,
        "num_pages": len(reader.pages),
    }


def render_pages(content: bytes) -> list[bytes]:
    """Render PDF scan thành ảnh JPEG. Cần cài PyMuPDF: bench pip install pymupdf."""
    try:
        import fitz  # PyMuPDF
    except ImportError as e:
        raise RuntimeError(
            "PDF không có lớp chữ (bản scan) và server chưa cài PyMuPDF để chuyển trang thành ảnh."
        ) from e
    images = []
    with fitz.open(stream=content, filetype="pdf") as doc:
        for page in list(doc)[:MAX_PAGES_AS_IMAGES]:
            pix = page.get_pixmap(dpi=144)
            images.append(pix.tobytes("jpeg", jpg_quality=82))
    return images
