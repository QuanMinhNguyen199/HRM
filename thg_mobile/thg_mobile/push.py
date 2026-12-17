"""Gửi Web Push tới các thiết bị đã đăng ký nhận thông báo (doctype THG Push Subscription).

Cần cấu hình trong site_config.json (IT tạo cặp khóa VAPID, ví dụ bằng `vapid --gen` của py-vapid):
- thg_vapid_public_key: khóa công khai (base64url), app dùng khi đăng ký nhận thông báo;
- thg_vapid_private_key: khóa riêng, chỉ server giữ;
- thg_vapid_subject: "mailto:<hộp thư IT>" hoặc URL của site.
và cài gói pywebpush vào môi trường của bench. Thiếu một trong các thứ trên thì không gửi push, thông báo vẫn
nằm trong mục Thông báo của app (Notification Log).
"""

import json

import frappe

ICON = "/assets/thg_mobile/frontend/icons/icon-192.png"


def send(user, title, body, url="/thg/ca-nhan/cham-cong", tag="thg-reminder", ttl=3600, expires_at=None):
    """Trả số thiết bị đã gửi được. Đăng ký hết hạn (404, 410) bị xóa."""
    try:
        from pywebpush import WebPushException, webpush
    except ImportError:
        return 0
    private_key = frappe.conf.get("thg_vapid_private_key")
    subject = frappe.conf.get("thg_vapid_subject")
    if not private_key or not subject:
        return 0
    subs = frappe.get_all("THG Push Subscription", filters={"user": user}, fields=["name", "endpoint", "p256dh", "auth"])
    from thg_mobile.notifications import SAFE_BODY
    # Final privacy boundary also protects legacy jobs queued with detailed text.
    safe_body = body if body in SAFE_BODY.values() else "Bạn có thông báo mới. Mở app để xem chi tiết."
    payload = json.dumps({"title": "THG Nội bộ", "body": safe_body, "url": url, "tag": tag, "icon": ICON,
                          **({"expiresAt": expires_at} if expires_at else {})}, ensure_ascii=False)
    sent = 0
    for s in subs:
        try:
            webpush({"endpoint": s.endpoint, "keys": {"p256dh": s.p256dh, "auth": s.auth}}, payload,
                    vapid_private_key=private_key, vapid_claims={"sub": subject}, ttl=ttl)
            sent += 1
        except WebPushException as e:
            status = getattr(getattr(e, "response", None), "status_code", None)
            if status in (404, 410):
                frappe.delete_doc("THG Push Subscription", s.name, ignore_permissions=True, force=True)
            else:
                frappe.log_error(title="THG Mobile: gửi push lỗi", message=f"{s.name}: {e}")
    return sent
