app_name = "thg_mobile"
app_title = "THG Mobile"
app_publisher = "THG"
app_description = "App di động nội bộ của THG (PWA) chạy trên Frappe HR"
app_email = "it@example.com"
app_license = "proprietary"
required_apps = ["frappe/hrms"]

# PWA được phục vụ tại /thg; mọi đường dẫn con (/thg/don-tu/...) trả cùng một trang để Vue Router xử lý.
website_route_rules = [
    {"from_route": "/thg/<path:app_path>", "to_route": "thg"},
]

after_install = "thg_mobile.install.after_install"

# Gửi thông báo trong app khi đơn được duyệt hoặc từ chối.
doc_events = {
    "Leave Application": {"on_update": "thg_mobile.notify.on_request_update"},
    "Shift Request": {"on_update": "thg_mobile.notify.on_request_update"},
    "THG Checkin Correction": {"on_update": "thg_mobile.notify.on_request_update"},
    "THG Overtime Request": {"on_update": "thg_mobile.notify.on_request_update"},
}
