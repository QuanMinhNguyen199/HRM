from frappe.model.document import Document


class THGWorkdayConfirmation(Document):
    """Phiếu xác nhận ngày công của một người trong một kỳ lương (25 tháng trước tới 24 tháng này).
    Số liệu chụp lại lúc phát hành (job thg_mobile.api.auto_publish_workdays, từ ngày 25); nhân viên xác nhận hoặc báo sai trên app."""
