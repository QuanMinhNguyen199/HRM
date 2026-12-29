# thg_mobile

**Xem thử:** [khung điện thoại trên máy tính](https://quanminhnguyen199.github.io/HRM/m/) · [mở trên điện thoại](https://quanminhnguyen199.github.io/HRM/)

Mã nguồn của app nhân sự nội bộ chạy dạng PWA trên Frappe HR. Gồm hai phần: giao diện viết bằng Vue 3 + Vite, và một custom app Frappe cung cấp API cho giao diện.

## Cấu trúc

```
thg_mobile/
├── frontend/              giao diện (PWA)
│   ├── src/api/           mock.js: dữ liệu giả lưu trong trình duyệt · frappe.js: gọi API thật
│   ├── src/views/         các màn hình
│   ├── src/lib/icons.js   icon Phosphor; mọi màn import icon từ đây
│   ├── src/styles/        token màu, chữ và component dùng chung
│   └── scripts/           script tiện ích (đẩy bản xem thử lên GitHub Pages)
└── thg_mobile/            custom app Frappe: API, doctype, xử lý PDF bản tin
```

## Chạy trên máy

```sh
cd frontend
npm install
npm run dev          # http://localhost:5180, khung điện thoại ở /m
npm run phone        # như trên, tự mở khung điện thoại trên trình duyệt
```

Từ thư mục gốc của repo cũng chạy được `npm run phone` và `npm run dev` (sau khi đã `npm install` trong `frontend`).

Bản chạy trên máy dùng dữ liệu giả. Màn đăng nhập có sẵn tài khoản thử cho ba vai trò: nhân viên, trưởng bộ phận và Phòng Nhân sự. Mật khẩu nào cũng vào được. Muốn làm lại từ đầu thì vào Cá nhân → Đặt lại dữ liệu minh họa.

| Lệnh | Kết quả |
|---|---|
| `npm run build` | Bản giả lập, build vào `dist/` |
| `npm run build:pages` | Bản giả lập cho GitHub Pages, build vào `dist-pages/` |
| `npm run build:frappe` | Bản chạy với Frappe thật, build vào `thg_mobile/public/frontend/` |

## Đưa bản xem thử lên GitHub Pages

Bản xem thử chỉ có dữ liệu giả, không gọi Frappe.

- **Tự động:** bật Settings → Pages → Source: GitHub Actions trong repo. Sau đó mỗi lần push vào `main` có sửa `thg_mobile/frontend/`, workflow ở `.github/workflows/` tự build và deploy.
- **Thủ công:** chạy `scripts/deploy-pages.sh <địa-chỉ-repo-GitHub>` trong thư mục `frontend`. Script chỉ đẩy bản build sang nhánh `gh-pages`, mã nguồn không lên GitHub. Sau đó chọn Settings → Pages → Deploy from a branch → `gh-pages`.

Trang GitHub Pages ai có link cũng xem được, kể cả khi repo để riêng tư. Đừng đưa dữ liệu thật vào bản xem thử.

Nếu build tay trong Git Bash, thêm `MSYS_NO_PATHCONV=1` trước `PAGES_BASE=/<tên-repo>/`. Thiếu biến này, Git Bash sẽ đổi đường dẫn sang dạng Windows.

## Cài lên Frappe HR

> Phần backend chưa chạy thử trên hệ thống thật. Cài lên bản dev trước.

```sh
cd frontend && npm run build:frappe
cd ~/frappe-bench
bench get-app /đường/dẫn/thg_mobile
bench --site <site> install-app thg_mobile
bench --site <site> migrate
```

App chạy tại `https://<site>/thg`. Khi phát triển cùng Frappe thật: `FRAPPE_URL=http://localhost:8000 npm run dev -- --mode frappe`.

Sau khi cài:

- **Phân quyền:** app không tạo role riêng.
  - Tài khoản có HR User hoặc HR Manager được coi là Phòng Nhân sự.
  - Trưởng bộ phận là người có quyền Leave Approver, hoặc có nhân viên báo cáo trực tiếp.
- **Người duyệt đơn:** app lấy từ Leave Approver của từng nhân viên. Kiểm tra cấu hình này trước khi dùng.
- **Bản tin:** ngoài tải PDF lên trong app, có thể nhập bằng JSON qua doctype THG Newsletter Issue, theo định dạng các file trong `frontend/src/data/`.
- **Tài sản (trong Desk):** Phòng Nhân sự mở `/desk/thg-asset` (site Frappe v15: `/app/thg-asset`), hoặc bấm Ctrl+K rồi gõ "Tài sản"; tìm bằng ô Mã tài sản ở đầu danh sách. Người được cấp xem tài sản của mình trong app: Cá nhân → Tài sản được cấp (chỉ xem). Phòng Nhân sự làm trên app ở Quản lý → Tài sản (quyền `assets.manage`): tìm theo mã, thêm, cấp, thu hồi, ngừng dùng. Danh sách mã có sẵn do quản trị (System Manager) nhập từ Excel bằng Data Import: cần Mã tài sản, Tên tài sản; tài sản đang có người giữ thì điền thêm Nhân viên (mã GEO) và Ngày cấp.
- **PDF bản tin dạng ảnh scan:** cần `bench pip install pymupdf` để chuyển trang thành ảnh. Không có gói này thì server báo lỗi cho người đăng.
- **Service worker:** phục vụ qua `/api/method/thg_mobile.api.service_worker`, vì file tĩnh của Frappe nằm dưới `/assets/`.

Những điểm backend còn đang giả định được ghi ở [PRODUCT.md](../PRODUCT.md), mục "Chưa quyết định".

## Thông báo đẩy

Sau khi cập nhật mã, chạy `bench --site <site> migrate` rồi khởi động lại các tiến trình bench. Migration thêm trường cho Notification Log / Attendance Request và đặt System Settings.time_zone thành **Asia/Bangkok**. Build frontend bằng `npm run build:frappe` trước khi đưa bản mới lên site.

- Cài `pywebpush` trong môi trường bench; cấu hình `thg_vapid_public_key`, `thg_vapid_private_key`, `thg_vapid_subject` trong site_config. Khóa riêng chỉ đặt trên server. Site phải dùng HTTPS.
- Bật scheduler của site và chạy worker `short`/`long`. Từ thứ Hai đến thứ Sáu, hệ thống nhắc chấm vào lúc 08:45, nhắc chấm ra theo giờ đủ công và nhắc người Có ăn lúc 10:00. Các job bỏ qua ngày nghỉ. Hằng ngày lúc 11:00 và 16:00, mỗi người có đơn cần duyệt nhận một lời nhắc tổng hợp. Dùng `thg_attendance_reminder=0` để tắt nhắc giờ vào và ra, hoặc `thg_lunch_reminder=0` để tắt nhắc cơm trưa.
- Người dùng bật Thông báo chung trong Cá nhân → Thông báo để nhận push, gồm xác nhận lượt chấm công mới. Nhắc chấm công và Nhắc cơm trưa có công tắc riêng. iPhone cần cài app vào màn hình chính và cho phép thông báo.
- Trên site dev, kiểm thử bằng tài khoản thử và lượt quét từ thiết bị thật. Kiểm tra xác nhận sau khi tạo Employee Checkin, nhắc lúc tới giờ đủ công khi thiếu giờ ra, và tình huống lượt chấm ra đồng bộ trước khi worker gửi nhắc.
- Kiểm thử dev bằng tài khoản giả: tạo/duyệt/từ chối/hủy đơn; chuyển hai bước tuyển dụng; giao xem hồ sơ; phát hành bản tin và phiếu ngày công; sửa cơm sau giờ chốt. Kiểm tra đúng người nhận, chỉ một log mỗi sự kiện, số chưa đọc, bấm push mở đúng màn, và màn hình khóa không có nội dung riêng tư.
- Thiếu cấu hình push vẫn lưu Notification Log. Bản minh họa không gửi push từ server; chưa kiểm chứng trên Frappe và thiết bị thật.
