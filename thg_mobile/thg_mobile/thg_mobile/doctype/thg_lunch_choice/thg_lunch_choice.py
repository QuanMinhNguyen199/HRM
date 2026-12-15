from frappe.model.document import Document


class THGLunchChoice(Document):
    """Lựa chọn cơm trưa của một người cho một ngày, chỉ lưu khi khác mặc định (mặc định có ăn).
    Đổi được tới 10:20 cùng ngày (thg_mobile.api.set_lunch_days)."""
