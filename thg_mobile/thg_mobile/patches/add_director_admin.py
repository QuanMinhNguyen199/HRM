"""Ban Giám đốc quản lý nhân viên và duyệt cuối đề nghị tuyển dụng (14/12/2026):
thêm Employee.thg_permission_overrides và Job Requisition.thg_director_pending."""
from thg_mobile.setup_fields import setup


def execute():
    setup()
