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
    "THG Checkin Correction": {"on_update": "thg_mobile.notify.on_request_update"},
    "THG Overtime Request": {"on_update": "thg_mobile.notify.on_request_update"},
}

# Nhắc quên chấm công vào: 5 phút một lần, 08:00–18:59, T2–T6 (muộn nhất là nhắc vào buổi chiều, tới 18:30). Hàm tự dừng khi công tắc chung
# thg_attendance_reminder trong site_config chưa bật (mặc định tắt, chờ IT xác nhận tốc độ đồng bộ log).
scheduler_events = {
    "cron": {
        # Nhắc cơm trưa trước giờ khóa 20 phút; hàm tự bỏ ngày nghỉ và chống gửi trùng.
        "* * * * 1-5": ["thg_mobile.lunch_reminders.run"],
        "*/5 8-18 * * 1-5": ["thg_mobile.reminders.run"],
        # Phiếu xác nhận ngày công: từ ngày 25 tự phát hành kỳ vừa kết thúc (15/12/2026).
        "30 0 * * *": ["thg_mobile.api.auto_publish_workdays"],
    },
}
