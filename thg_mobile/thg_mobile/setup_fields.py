"""Trường tùy chỉnh THG Mobile thêm vào doctype chuẩn của Frappe HR.

Job Applicant chuẩn gắn với Job Opening, còn tin tuyển dụng của app là THG Job Post. Các trường dưới đây
gắn hồ sơ với tin trên app và lưu vòng xử lý theo quy trình THG (chốt ngày 11/12/2026):
Phòng Nhân sự sàng lọc, trưởng bộ phận của vị trí gửi ý kiến (phù hợp / chưa phù hợp), Ban Giám đốc duyệt hoặc từ chối,
rồi Phòng Nhân sự mời phỏng vấn hoặc gửi thư từ chối (sửa ngày 25/12/2026). Khi mời hoặc loại, app gửi email cho ứng viên theo hai
Email Template bên dưới (Phòng Nhân sự sửa được trong Desk; setup() không ghi đè bản đã sửa).
"""
import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields

# reviewed: chờ Ban Giám đốc duyệt; approved: đã duyệt, chờ Phòng Nhân sự mời phỏng vấn;
# declined: Ban Giám đốc từ chối, chờ Phòng Nhân sự gửi thư từ chối (25/12/2026).
STAGES = "new\nhold\nrejected\nshortlisted\nreviewed\napproved\ndeclined\ninterview"
OPINIONS = "\nfit\nunfit"
SOURCES = "website\nemail\nreferral\nother"

# Buổi nghỉ của đơn nửa ngày (quy định THG xác nhận ngày 11/12/2026): Sáng 08:00–12:00, Chiều 13:30–18:00
# (giờ kết thúc buổi chiều đổi từ 18:30 sang 18:00 ngày 22/12/2026).
# Leave Application chuẩn chỉ có half_day và half_day_date, không có buổi. Đơn cũ để trống: app hiện
# "Chưa xác định buổi", không tự đoán. Giá trị lưu là chữ tiếng Việt để Phòng Nhân sự đọc được trong Desk;
# api.py đổi sang 'am', 'pm' cho app (HALF_SESSION).
HALF_DAY_SESSIONS = "\nSáng\nChiều"

# Loại hợp đồng để tính thời hạn báo trước khi nghỉ việc (đơn xin nghỉ việc, 14/12/2026). Frappe HR chuẩn chỉ có
# Employment Type (Full-time, Intern…), không nói thời hạn hợp đồng. Số ngày báo trước theo Bộ luật Lao động 2019
# (Điều 35, Điều 27) nằm ở api.py (CONTRACT_NOTICE). Để trống: app không tự đoán, báo Phòng Nhân sự kiểm tra.
CONTRACT_TYPES = "\nKhông xác định thời hạn\nXác định thời hạn 12–36 tháng\nDưới 12 tháng\nThử việc"
# Vai trò Ban Giám đốc: bước duyệt cuối của đơn nghỉ việc. Người quản trị Frappe gán cho từng người.
DIRECTOR_ROLE = "THG Director"

CUSTOM_FIELDS = {
    "Employee": [
        {"fieldname": "thg_contract_type", "fieldtype": "Select", "options": CONTRACT_TYPES,
         "label": "Loại hợp đồng (THG)", "insert_after": "employment_type",
         "description": "Dùng để tính thời hạn báo trước khi nghỉ việc trên app THG Nội bộ.", "translatable": 0},
        # Quyền theo tính năng Ban Giám đốc bật/tắt riêng cho người này trên app (JSON {"news.publish": true}).
        # Trống: theo vai trò. Danh sách quyền ở api.py (PERMS).
        {"fieldname": "thg_permission_overrides", "fieldtype": "Small Text", "label": "Quyền riêng trên app (THG)",
         "insert_after": "thg_contract_type", "hidden": 1, "read_only": 1, "translatable": 0},
    ],
    # Đề nghị tuyển dụng: Phòng Nhân sự duyệt xong thì chờ Ban Giám đốc duyệt cuối (14/12/2026).
    "Job Requisition": [
        {"fieldname": "thg_director_pending", "fieldtype": "Check", "label": "Chờ Ban Giám đốc duyệt",
         "insert_after": "status", "read_only": 1, "default": "0",
         "description": "Bật khi Phòng Nhân sự đã duyệt trên app THG Nội bộ; tắt khi Ban Giám đốc duyệt hoặc từ chối."},
    ],
    "Leave Application": [
        {"fieldname": "thg_half_day_session", "fieldtype": "Select", "options": HALF_DAY_SESSIONS,
         "label": "Buổi nghỉ (nửa ngày)", "insert_after": "half_day_date", "depends_on": "eval:doc.half_day",
         "description": "Sáng 08:00–12:00, Chiều 13:30–18:00. Mỗi đơn nửa ngày tính 0,5 ngày phép.",
         "in_list_view": 0, "in_standard_filter": 0, "translatable": 0},
    ],
    "Job Applicant": [
        {"fieldname": "thg_section", "fieldtype": "Section Break", "label": "THG Mobile", "insert_after": "notes",
         "collapsible": 1},
        {"fieldname": "thg_job_post", "fieldtype": "Link", "options": "THG Job Post", "label": "Tin tuyển dụng (app)",
         "insert_after": "thg_section", "in_standard_filter": 1},
        # Vị trí Phòng Nhân sự gõ tự do khi không có tin đang đăng cho vị trí đó (11/12/2026).
        # Hồ sơ gắn với tin thì để trống; khi đó tên vị trí lấy từ tin.
        {"fieldname": "thg_position", "fieldtype": "Data", "label": "Vị trí (không có tin)", "length": 140,
         "insert_after": "thg_job_post", "depends_on": "eval:!doc.thg_job_post"},
        {"fieldname": "thg_stage", "fieldtype": "Select", "options": STAGES, "default": "new",
         "label": "Vòng xử lý (app)", "insert_after": "thg_position", "in_list_view": 1, "in_standard_filter": 1},
        {"fieldname": "thg_opinion", "fieldtype": "Select", "options": OPINIONS,
         "label": "Ý kiến trưởng bộ phận (app)", "insert_after": "thg_stage", "read_only": 1},
        # Phòng Nhân sự chọn khi sàng lọc hồ sơ chưa có ai cho ý kiến (tin cũ, hồ sơ không gắn tin; 25/12/2026).
        {"fieldname": "thg_reviewer", "fieldtype": "Link", "options": "Employee",
         "label": "Trưởng bộ phận cho ý kiến (app)", "insert_after": "thg_opinion", "read_only": 1},
        {"fieldname": "thg_source", "fieldtype": "Select", "options": SOURCES, "default": "website",
         "label": "Nguồn hồ sơ (app)", "insert_after": "thg_reviewer"},
        {"fieldname": "thg_referrer", "fieldtype": "Data", "label": "Người giới thiệu", "insert_after": "thg_source",
         "depends_on": "eval:doc.thg_source=='referral'"},
        {"fieldname": "thg_interview_at", "fieldtype": "Datetime", "label": "Lịch phỏng vấn (app)",
         "insert_after": "thg_referrer", "read_only": 1},
        {"fieldname": "thg_interview_place", "fieldtype": "Data", "label": "Địa điểm hoặc link phỏng vấn (app)",
         "insert_after": "thg_interview_at", "read_only": 1},
    ],
}

# Tên Email Template ↔ quyết định trong app. Nội dung giống frontend/src/data/emailTemplates.js (bản minh họa).
# Biến Jinja: applicant_name, job_title, company, interview_time, interview_place. Giá trị đã được escape.
EMAIL_TEMPLATES = {
    "interview": {
        "name": "THG - Thư mời phỏng vấn",
        "subject": "Thư mời phỏng vấn vị trí {{ job_title }}",
        "response": (
            "<p>Chào {{ applicant_name }},</p>"
            "<p>Cảm ơn bạn đã ứng tuyển vị trí {{ job_title }} tại {{ company }}. Hồ sơ của bạn đã qua vòng xét duyệt, "
            "chúng tôi mời bạn tham gia phỏng vấn:</p>"
            "<p>Thời gian: {{ interview_time }}<br>Địa điểm hoặc link họp: {{ interview_place }}</p>"
            "<p>Nếu thời gian này chưa phù hợp, bạn vui lòng trả lời email này để chúng tôi sắp xếp lại.</p>"
            "<p>Trân trọng,<br>Phòng Nhân sự {{ company }}</p>"
        ),
    },
    "rejected": {
        "name": "THG - Thư từ chối ứng viên",
        "subject": "Kết quả ứng tuyển vị trí {{ job_title }}",
        "response": (
            "<p>Chào {{ applicant_name }},</p>"
            "<p>Cảm ơn bạn đã quan tâm và dành thời gian ứng tuyển vị trí {{ job_title }} tại {{ company }}. "
            "Sau khi xem xét, chúng tôi rất tiếc chưa thể tiếp tục với hồ sơ của bạn ở thời điểm này.</p>"
            "<p>Chúc bạn sớm tìm được công việc phù hợp.</p>"
            "<p>Trân trọng,<br>Phòng Nhân sự {{ company }}</p>"
        ),
    },
}


def setup():
    create_custom_fields(CUSTOM_FIELDS, update=True)
    setup_email_templates()
    setup_roles()


def setup_roles():
    """Tạo vai trò Ban Giám đốc nếu chưa có. Không gán cho ai: người quản trị Frappe tự gán."""
    if not frappe.db.exists("Role", DIRECTOR_ROLE):
        frappe.get_doc({"doctype": "Role", "role_name": DIRECTOR_ROLE, "desk_access": 0}).insert(ignore_permissions=True)


def setup_email_templates():
    """Tạo hai mẫu email nếu chưa có. Mẫu đã có (kể cả do Phòng Nhân sự sửa) giữ nguyên."""
    for t in EMAIL_TEMPLATES.values():
        if frappe.db.exists("Email Template", t["name"]):
            continue
        frappe.get_doc({"doctype": "Email Template", "name": t["name"], "subject": t["subject"],
                        "use_html": 0, "response": t["response"]}).insert(ignore_permissions=True)
