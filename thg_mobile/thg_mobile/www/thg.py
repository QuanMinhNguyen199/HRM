import frappe

no_cache = 1


def get_context(context):
    # Trang vỏ của PWA. Đăng nhập do app tự xử lý (màn Đăng nhập gọi /api/method/login).
    context.csrf_token = frappe.sessions.get_csrf_token()
    context.no_header = 1
    context.no_breadcrumbs = 1
    frappe.db.commit()
    return context
