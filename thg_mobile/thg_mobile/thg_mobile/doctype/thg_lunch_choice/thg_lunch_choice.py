from frappe.model.document import Document


class THGLunchChoice(Document):
    """Lựa chọn cơm trưa của một người cho một ngày, chỉ lưu khi khác mặc định (thứ Hai – thứ Sáu có ăn, cuối tuần không ăn).
    Đổi được tới 10:20 cùng ngày (thg_mobile.api.set_lunch_days)."""
