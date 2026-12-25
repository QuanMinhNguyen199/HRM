# Hồ sơ ứng tuyển do Ban Giám đốc duyệt (người dùng chốt 25/12/2026): thêm vòng "approved" và "declined" vào thg_stage,
# và thg_reviewer (người cho ý kiến do Phòng Nhân sự chọn khi sàng lọc).
# Hồ sơ đang ở vòng "reviewed" (đã có ý kiến trưởng bộ phận, trước đây chờ Phòng Nhân sự quyết định) giữ nguyên vòng
# và từ nay chờ Ban Giám đốc duyệt, nên không cần đổi dữ liệu.
from thg_mobile.setup_fields import setup


def execute():
    setup()
