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
    "Notification Log": {"after_insert": "thg_mobile.notifications.on_log_insert"},
    "Employee Checkin": {"after_insert": "thg_mobile.checkin_notifications.on_checkin_insert"},
    **{doctype: {"on_update": "thg_mobile.notify.on_request_update", "on_cancel": "thg_mobile.notify.on_request_update"}
       for doctype in ("Leave Application", "Attendance Request", "THG Checkin Correction", "THG Overtime Request")},
    "THG Newsletter Issue": {"on_update": "thg_mobile.notify.on_newsletter_update"},
    "Job Requisition": {"on_update": "thg_mobile.notify.on_requisition_update"},
}

# Scheduler follows System Settings.time_zone (Asia/Bangkok, set by migration).
scheduler_events = {
    "cron": {
        # Nhắc cơm trưa trước giờ khóa 20 phút; hàm tự bỏ ngày nghỉ và chống gửi trùng.
        "0 10 * * 1-5": ["thg_mobile.lunch_reminders.run"],
        "45 8 * * 1-5": ["thg_mobile.reminders.run"],
        "*/5 17-18 * * 1-5": ["thg_mobile.reminders.run_checkout"],
        "0 11,16 * * *": ["thg_mobile.notify.remind_pending"],
        # Phiếu xác nhận ngày công: từ ngày 25 tự phát hành kỳ vừa kết thúc (15/12/2026).
        "30 0 * * *": ["thg_mobile.api.auto_publish_workdays"],
    },
}
