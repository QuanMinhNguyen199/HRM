# Đơn xin nghỉ việc (14/12/2026): trường Loại hợp đồng (THG) trên Employee và vai trò THG Director (Ban Giám đốc).
# Doctype THG Resignation Request được tạo khi migrate (thư mục doctype); patch này chỉ thêm phần nằm ngoài app.
from thg_mobile.setup_fields import setup


def execute():
    setup()
