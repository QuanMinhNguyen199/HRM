---
name: THG Nội bộ
description: App nội bộ di động của THG trên Frappe HR. Bản v0, viết trước khi dựng.
colors:
  brand-red: "#c1152b"
  brand-red-hover: "#ab1227"
  brand-red-pressed: "#9a1023"
  brand-red-dark: "#9a1023"
  brand-red-tint: "#fbe9eb"
  on-brand: "#ffffff"
  ink: "#18181b"
  text-2: "#52525b"
  text-3: "#686872"
  placeholder: "#71717a"
  paper: "#f4f4f5"
  surface: "#ffffff"
  surface-2: "#f4f4f5"
  interactive-hover: "#e4e4e7"
  interactive-pressed: "#d4d4d8"
  danger-hover: "#fbe6e9"
  danger-pressed: "#f6d3d8"
  hairline: "rgb(24 24 27 / 0.08)"
  control-border: "#8a8a93"
  btn-border: "rgb(24 24 27 / 0.16)"
  pending-text: "#2456c8"
  pending-bg: "#e8effc"
  approved-text: "#167a4a"
  approved-bg: "#e3f4ea"
  rejected-text: "#b4132b"
  rejected-bg: "#fbe6e9"
  neutral-status-text: "#52525b"
  neutral-status-bg: "#e4e4e7"
  hold-text: "#9a5b00"
  hold-bg: "#fdf1dc"
  info-text: "#0e6a78"
  info-bg: "#e2f3f5"
  warning-text: "#a14800"
  warning-bg: "#fff2e2"
  star-fill: "#f5a524"
  star-stroke: "#8a5a00"
  star-empty: "#686872"
  on-ink: "#ffffff"
  on-ink-2: "#a1a1aa"
typography:
  page:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.25
  read-title:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.3
  group:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  row:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.4
  reading:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
  row-sub:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4
  hint:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  meta:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.4
  tab:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.3
  display:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 600
    lineHeight: 1.1
  entity:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.3
  stat:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.2
  sheet:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
  secondary:
    fontFamily: "Manrope Variable, Manrope, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "6px"
  md: "10px"
  lg: "14px"
  sheet: "20px"
  pill: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
components:
  button-primary:
    backgroundColor: "{colors.brand-red}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 20px"
  button-primary-hover:
    backgroundColor: "{colors.brand-red-hover}"
  button-primary-pressed:
    backgroundColor: "{colors.brand-red-pressed}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "48px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 14px"
  list-group:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
  status-pending:
    textColor: "{colors.pending-text}"
  status-approved:
    textColor: "{colors.approved-text}"
  status-rejected:
    textColor: "{colors.rejected-text}"
  notice-info:
    backgroundColor: "{colors.info-bg}"
    textColor: "{colors.info-text}"
    rounded: "{rounded.md}"
  notice-warning:
    backgroundColor: "{colors.warning-bg}"
    textColor: "{colors.warning-text}"
    rounded: "{rounded.md}"
  tab-bar:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-3}"
    height: "64px"
---

# DESIGN.md — THG Nội bộ (v0)

Bản v0 viết ngày 10/12/2026, trước khi dựng app. Sau khi dựng, chạy `impeccable-documenter` để cập nhật thành v1 theo giao diện thật. Nguồn token: CSS của thehegeo.com (đo ngày 10/12/2026) và PRODUCT.md.

## Overview

**Cảnh dùng:** nhân viên văn phòng kỹ thuật của THG ở Hà Nội mở app trên điện thoại trong giờ làm, trong văn phòng sáng đèn, hoặc lúc di chuyển ngoài trời. Thao tác ngắn: xem còn bao nhiêu ngày phép, gửi một đơn, duyệt vài đơn, đọc bản tin lúc rảnh. Vì vậy app dùng nền sáng, chữ đậm và tương phản cao.

**Hướng thị giác:** kế thừa nhận diện có sẵn của website THG, không tạo một thế giới hình ảnh mới. Theo `impeccable`, đây là trường hợp "thương hiệu đã có, mở rộng cho app". Website dùng đỏ THG trên nền giấy ấm và chữ gần đen. App giữ nguyên ba màu đó, chuyển sang chế độ làm việc (Operate): màu đỏ chỉ dùng cho hành động chính và trạng thái đang chọn, không dùng để trang trí.

**Tính cách:** gọn, chắc, giống một công cụ nội bộ đáng tin. Không gradient, không glow, không hình minh họa trang trí. Chi tiết thương hiệu nằm ở những chỗ nhỏ: tab đang chọn dùng icon đặc và chữ màu đỏ THG, số dùng chữ số đều cột, nền xám lạnh để đỏ THG nổi rõ (đổi từ nền giấy ấm, xem mục Colors).

## Colors

Chiến lược màu: **Restrained**, tức nền trung tính cộng một màu nhấn.

> **Cập nhật 10/12/2026 (người dùng duyệt):** bỏ nền giấy be, chuyển sang thang xám trung tính để app trông bớt "AI làm" và đỏ THG nổi rõ hơn. Đỏ chỉ dùng cho nút chính, tab đang chọn và số đếm chưa đọc. Header đặc cùng màu nền và trùng `theme-color`, chỉ hiện đường kẻ khi đã cuộn. Ẩn thanh cuộn. Độ đậm chữ chỉ dùng 400, 500, 600. Trạng thái đơn hiện bằng chấm màu cộng chữ, không dùng pill.

- **Đỏ THG `#c1152b`**: nút chính, tab đang chọn, liên kết, vòng focus. Chữ trắng trên nền đỏ đạt 6.16:1. Mỗi màn chỉ có một nút đỏ đặc.
- **Nút đỏ khi rê chuột `#ab1227`, khi nhấn `#9a1023`** (chữ trắng 7.38:1 và 8.49:1). `#9a1023` (`brand-red-dark`) còn dùng cho chữ đỏ trên nền đỏ nhạt và dấu `*` bắt buộc.
- **Đỏ sáng `#ff1644` của website không dùng trong app.** Chữ trắng trên nền này chỉ đạt 3.85:1.
> **Cập nhật lần 2, 10/12/2026 (người dùng: "màu phối chưa đẹp mắt"):** giữ hướng xám trung tính nhưng đổi sang một thang xám hơi lạnh duy nhất (zinc), vì trước đó nền xám thuần trộn với `surface-2` xám lạnh nên lệch tông. Trạng thái "Chờ duyệt" đổi từ nâu sang xanh dương (nâu đứng cạnh xanh rêu và đỏ sẫm làm cả màn đục). Vàng hổ phách để dành cho "Tạm hoãn". Thẻ phép năm ở Trang chủ thành khối nền mực, là điểm nhấn duy nhất của màn, theo ngôn ngữ mực + đỏ của thehegeo.com. Đã so sánh ba phương án bằng ảnh chụp trước khi chọn.

- **Nền `#f4f4f5`**: nền chung của app, cũng là màu header và `theme-color`. **Trắng `#ffffff`**: các khối nội dung đặt trên nền.
- **Chữ:** `ink #18181b` cho chữ chính (17.72:1 trên trắng), `text-2 #52525b` cho chữ phụ (7.73:1), `text-3 #686872` cho thông tin meta (5.51:1 trên trắng, 5.01:1 trên nền).
- **Viền:** `hairline` là màu chữ chính ở 8% độ đậm, chỉ để chia dòng. Ô nhập dùng `control-border #8a8a93` (3.42:1 trên trắng), đủ ngưỡng 3:1 cho thành phần không phải chữ. Icon trong danh sách không có ô nền, dùng màu `text-2`.
- **Trạng thái:** chấm màu cộng chữ cùng màu. Chữ luôn có, không chỉ dựa vào màu.

| Trạng thái | Chữ / nền | Tương phản chữ trên trắng |
|---|---|---|
| Chờ duyệt | `#2456c8` / `#e8effc` | 6.48:1 |
| Đã duyệt, Đã tuyển đủ | `#167a4a` / `#e3f4ea` | 5.36:1 |
| Từ chối | `#b4132b` / `#fbe6e9` | 6.84:1 |
| Tạm hoãn | `#9a5b00` / `#fdf1dc` | 5.43:1 |
| Đã hủy, nháp | `#52525b` / `#e4e4e7` (chấm rỗng) | 7.73:1 |

Trạng thái "Từ chối" cũng là màu đỏ, gần màu thương hiệu. Chữ "Từ chối" là thứ giúp phân biệt.

> **Cập nhật 10/12/2026 (rà soát phối màu theo vai trò):** màu thông báo trong trang tách khỏi màu trạng thái duyệt. Trước đó "Thông tin" và cảnh báo dùng lại đúng màu xanh của "Chờ duyệt", nên chip "Làm từ xa" đứng cạnh "Chờ duyệt" ở tab Quản lý trông như cùng một trạng thái, và cảnh báo "Vượt số ngày phép" trông như thông tin thường.

**Thông báo trong trang** (khối `.notice`, banner mất mạng). Đây không phải trạng thái đơn: luôn có icon và câu nói rõ chuyện gì đang xảy ra.

| Vai trò | Chữ / nền | Tương phản chữ trên nền riêng / trên trắng | Dùng cho |
|---|---|---|---|
| Thông tin | `--info-text #0e6a78` / `--info-bg #e2f3f5` | 5.48:1 / 6.27:1 | Đã khôi phục bản nháp, ghi chú về số dư. Chip "Làm từ xa", "Đang mở" và bước "Gửi đơn" trong dòng thời gian cũng dùng màu này |
| Cảnh báo | `--warning-text #a14800` / `--warning-bg #fff2e2` | 5.53:1 / 6.10:1 | Vượt số ngày phép còn lại, PDF không tách được bài, mất mạng, trạng thái "Đi muộn" ở Chấm công (trước đây dùng màu Chờ duyệt, đổi ngày 11/12/2026) |
| Lỗi | cặp `rejected` | 5.73:1 / 6.84:1 | Lỗi gửi, lỗi tải, thiếu trường bắt buộc |

Cảnh báo (cam đất) và Tạm hoãn (vàng hổ phách `#9a5b00`) cùng họ ấm nhưng khác tông, và không xuất hiện ở cùng kiểu thành phần: cảnh báo luôn là khối có icon, Tạm hoãn luôn là chip chấm + chữ.

**Phản hồi tương tác.** Rê chuột chỉ áp dụng khi thiết bị có chuột (`@media (hover: hover)`). Trạng thái nhấn luôn đậm hơn trạng thái rê và được khai báo sau, nên khi vừa rê vừa nhấn thì thấy trạng thái nhấn. Nút vô hiệu (`:disabled` hoặc `aria-disabled="true"`) không đổi màu, không co lại khi nhấn. Mục đang chọn (tab hiện tại, lựa chọn đang bật của bộ chọn phân đoạn) không đổi khi rê hay nhấn. Không đổi `surface-2` để làm màu rê: token này còn dùng cho skeleton và nền khác.

| Thành phần | Rê chuột | Nhấn |
|---|---|---|
| Nút chính | `--brand-red-hover #ab1227` | `--brand-red-pressed #9a1023`, co 98% |
| Nút phụ, nút ghost, nút icon, dòng danh sách, thẻ bản tin, dòng chọn loại đơn, sao | `--interactive-hover #e4e4e7` | `--interactive-pressed #d4d4d8` |
| Nút nguy hiểm | `--danger-hover #fbe6e9` | `--danger-pressed #f6d3d8` (chữ đỏ 4.96:1) |
| Tab chưa chọn, lựa chọn chưa bật của bộ chọn phân đoạn | chữ chuyển `ink` | nền `--interactive-pressed`, chữ `ink` |
| Nút đóng của toast (trên nền mực) | `--on-ink-hover` (trắng 12%) | `--on-ink-pressed` (trắng 20%) |

Không yêu cầu chênh lệch 3:1 giữa trạng thái rê và trạng thái thường. Vòng focus đỏ THG 3px (6.16:1 trên trắng) luôn có khi dùng bàn phím, độc lập với rê và nhấn.

**Token trên nền mực** (thẻ phép năm, toast, ô số tuần của bản tin): `--on-ink #fff`, `--on-ink-2 #a1a1aa` (6.91:1), `--on-ink-success #7fd9a8` (10.46:1), `--on-ink-error #ff9aa6` (8.80:1), thanh `--on-ink-data-used #d4d4d8` / `--on-ink-data-pending #6f9bff` trên rãnh `--on-ink-track #3f3f46`. Nền mờ sau bottom sheet là `--scrim`. Component không viết mã màu trực tiếp; mọi màu lấy từ token trong `base.css`.

**Màu dữ liệu** (bổ sung khi dựng bản đầu, 10/12/2026; đã tính tương phản):

| Dùng cho | Màu | Tương phản |
|---|---|---|
| Thanh số dư: phần đã dùng | `--data-used #3f3f46` trên rãnh `#e4e4e7` | 8.23:1 |
| Thanh số dư: phần chờ duyệt | `--data-pending #2f6bf0` (cùng nghĩa với trạng thái Chờ duyệt) | 3.69:1 trên rãnh |
| Thẻ phép năm nền mực (Trang chủ) | nền `ink`, các token `--on-ink-*` ở trên | chữ phụ 6.91:1 |
| Sao đã chấm | ruột `--star-fill #f5a524` chồng dưới viền `--star-stroke #8a5a00`, có chữ đánh giá ("Tốt") | viền 5.93:1 trên trắng, 4.67:1 / 4.01:1 trên nền rê / nhấn. Ruột vàng (2.04:1) chỉ để nhận nhanh, không mang hình dạng |
| Sao chưa chấm | icon nét `--star-empty #686872` | 5.51:1 trên trắng, 4.34:1 / 3.73:1 trên nền rê / nhấn |
| Khối "Điểm đáng chú ý" trong bản tin | nền `brand-red-tint #fbe9eb`, tiêu đề `#9a1023`, chữ `ink` | 7.26:1 và 16.02:1 |

Số dư luôn có số bằng chữ ngay cạnh thanh. Thanh chỉ để nhìn tỉ lệ nhanh. Không tô màu cảnh báo cho số dư bình thường.

**Chế độ tối:** chưa làm trong v0. App khai báo `color-scheme: light`.

## Typography

**Cập nhật 10/12/2026** (người dùng yêu cầu chuẩn hóa typography). Nguồn duy nhất là khối token `--fs-*` / `--lh-*` ở đầu `src/styles/base.css`. Component không viết cỡ chữ trực tiếp, trừ chữ cái trong avatar (xem Ngoại lệ).

### Họ chữ theo nền tảng

- **Android và máy khác: Manrope Variable**, tự host qua `@fontsource-variable/manrope`. *Bằng chứng:* gói khai báo `@font-face` riêng cho bộ tiếng Việt (`unicode-range` gồm U+1EA0–1EF9, U+0102–0103, U+0110–0111, U+01A0–01B0…), bản build có tệp `manrope-vietnamese-wght-normal-*.woff2`. Trình duyệt chỉ tải tệp này khi trang có ký tự trong dải đó.
- **iOS và iPadOS: font hệ thống** (SF Pro). App gắn `data-platform="ios"` lên `html` khi khởi động, `--font` đổi sang `-apple-system, system-ui`. Manrope không được dùng nên không bị tải. Không tự host SF Pro (giấy phép của Apple).
- Không thêm họ chữ thứ hai.

### Token theo vai trò

Cỡ chữ dùng `rem` (tính theo cỡ chữ người dùng chọn), line-height không đơn vị. Quy đổi ở root 16px:

| Vai trò | Token | Cỡ / đậm / giãn dòng | Dùng ở |
|---|---|---|---|
| Tiêu đề trang chính | `--fs-page` | 28px / 600 / 1.25 | Thanh tiêu đề lớn ở tab, màn đăng nhập |
| Tiêu đề bài đọc | `--fs-read-title` | 24px / 600 / 1.3 | Bài bản tin, đầu bản tin, tin tuyển dụng |
| Tiêu đề nhóm nghiệp vụ | `--fs-group` | 17px / 600 / 1.4 | Tiêu đề mục, tiêu đề thanh trên màn con, tiêu đề khối trong tin tuyển dụng |
| Nội dung thao tác | `--fs-body` | 16px / 400 / 1.5 | Chữ thường, ô nhập, nút (nút dùng 600, giãn dòng `--lh-control` 1.25) |
| Tiêu đề dòng danh sách | `--fs-row` | 16px / 500 / 1.4 | Dòng danh sách, tên tiêu chí đánh giá |
| Nội dung đọc dài | `--fs-reading` | 17px / 400 / 1.65 | `.prose`, tối đa 65ch mỗi dòng |
| Nhãn form | `--fs-label` | 14px / 500 / 1.4 | Nhãn ô nhập, nhãn khóa–giá trị (400), segmented, link "Tất cả" |
| Dòng phụ của danh sách | `--fs-row-sub` | 14px / 400 / 1.4 | Dòng thứ hai của mỗi dòng danh sách |
| Hướng dẫn và lỗi form | `--fs-hint` | 14px / 400–500 / 1.5 | Gợi ý dưới ô nhập, lỗi (500), khối thông báo trong trang |
| Meta | `--fs-meta` | 13px / 400–500 / 1.4 | Thời gian, mã, chú thích số liệu, chip trạng thái (500) |
| Nhãn tab | `--fs-tab` | 12px / 500–600 / 1.3 | Thanh tab (tab đang chọn 600), số trên badge |

### Ngoại lệ có chủ đích

| Token | Cỡ / đậm / giãn dòng | Lý do |
|---|---|---|
| `--fs-display` | 48px / 600 / 1.1 | Số phép còn lại ở Trang chủ, con số người dùng mở app để xem. Chỉ có chữ số, nên giãn dòng thấp vẫn không cắt dấu |
| `--fs-entity` | 22px / 600 / 1.3 | Tên người, tên đơn, tên kỳ đánh giá ở đầu màn chi tiết và hồ sơ. Lớn hơn tiêu đề nhóm để phân biệt "đang xem cái gì" với các mục bên dưới, nhỏ hơn tiêu đề trang |
| `--fs-stat` | 22px / 600 / 1.2 | Số trong ô thống kê (chấm công, quỹ phép bộ phận, điểm đánh giá), luôn có `tabular-nums`. Trước đây có ba cỡ 20/22/24px cho cùng vai trò, nay gộp làm một |
| `--fs-sheet` | 18px / 600 / 1.35 | Tiêu đề bottom sheet: sheet là lớp nổi, không có thanh tiêu đề riêng |
| `--fs-secondary` | 15px / 400 / 1.5 | Đoạn tóm tắt dưới tiêu đề (`.lead`, tóm tắt bản tin), toast, trạng thái rỗng, nút nhỏ, nhãn trên thẻ phép năm. *Diễn giải:* cần một bậc dưới nội dung 16px mà không đọc thành hướng dẫn 14px |
| Avatar chữ cái | 13px và 18px | Chữ viết tắt trong vòng tròn, trang trí (`aria-hidden`). Khung tính theo `em` và có trần 48px/72px để không chiếm chỗ của tên khi chữ to |

Đã bỏ các giá trị cũ: 11px (badge, nay 12px), 12px ngoài thanh tab (nay 13px meta), 13px cho hướng dẫn và lỗi form (nay 14px), 26px (đăng nhập lên 28px, đầu bản tin xuống 24px).

### Quy tắc dùng

- Độ đậm chỉ 400, 500, 600. Không dùng 700 trở lên. Đoạn văn không in đậm; toast giảm từ 600 xuống 500.
- **Số liệu** (ngày phép, giờ, điểm, ngày tháng) dùng `font-variant-numeric: tabular-nums` (lớp `.num`).
- Không tăng letter-spacing. Chỉ số 48px và tiêu đề đăng nhập có −0.02em, vì chữ lớn.
- Tiêu đề ngắn dùng `text-wrap: balance`, đoạn văn dùng `text-wrap: pretty`.
- Không viết hoa toàn bộ, không dùng nhãn nhỏ phía trên tiêu đề (eyebrow).
- Không đổi thẻ heading (`h1`–`h3`) chỉ để đạt cỡ chữ: cỡ do token quyết định, cấp heading theo cấu trúc trang.
- Ô nhập không dưới 16px (`max(var(--fs-body), 1em)`), để iOS không tự phóng màn khi chạm vào ô.

### Phóng chữ

- **Không đặt `font-size` cho `html`/`:root`.** Cỡ gốc do trình duyệt quyết định. `index.html` có `<meta name="text-scale" content="scale">`: Chrome Android 146+ theo cỡ chữ hệ điều hành, trình duyệt khác bỏ qua (theo Modern Web Guidance). Giữ khả năng zoom của trình duyệt (viewport không có `maximum-scale` hay `user-scalable=no`).
- **Khối chứa chữ không khóa chiều cao.** Nút, tab, segmented, chip dùng `min-block-size`. Badge thanh tab tính theo `em` và lớn theo số bên trong.
- **Thanh cố định đo chiều cao thật.** Thanh tab và thanh hành động dùng directive `v-bar-height` (ResizeObserver) để ghi `--tabbar-space` / `--action-space`. Khoảng đệm cuối trang và `scroll-padding-bottom` lấy theo hai biến này. *Bằng chứng (giả lập):* ở chữ 200%, thanh tab cao 105px thay vì 64px, nội dung cuối trang vẫn nằm trên thanh.
- **Bố cục một cột khi chữ to.** Vùng nội dung `.page` là container (`container: page / inline-size`). Khi khung hẹp hơn 15em (khoảng ≥ 140% cỡ chữ trên màn 360px), bố cục chuyển như sau:
  - Nhãn khóa–giá trị nằm trên giá trị.
  - Chip trạng thái xuống dòng riêng.
  - Hai ô ngày xếp dọc.
  - Hai nút chuyển bài xếp dọc.
  - Hàng hai nút tự xuống hàng (`flex-wrap` và `min-inline-size: fit-content`).

  Ở cỡ chữ mặc định không có gì thay đổi.
- **Xuống dòng:** chữ dùng `overflow-wrap: break-word`. `anywhere` chỉ dùng cho URL trong bài và email; không áp cho mọi thẻ `a`, vì dòng danh sách là link và tên người sẽ bị ngắt giữa từ. Không cắt tiêu đề bằng dấu "…". Chỗ cắt có chủ đích duy nhất là tóm tắt bản tin ở Trang chủ (2 dòng, bài đầy đủ mở được bằng một chạm).
- Link "Bỏ qua tới nội dung" ẩn bằng `translateY(-100%)` theo chiều cao của chính nó, không dùng số px.

### Đã kiểm chứng và chưa kiểm chứng

- *Bằng chứng (giả lập Chrome headless):* 6 màn (Trang chủ, Đơn từ, Tạo đơn nghỉ, Quản lý, Bài đọc, Tin tuyển dụng) × 4 khổ (360, 375, 393, 412px) × 3 chế độ: mặc định, chữ 200% (`Page.setFontSizes`, tương đương chỉnh cỡ chữ trong cài đặt Chrome), bộ giãn chữ WCAG 1.4.12. Kết quả: không cuộn ngang, không chữ bị cắt hay tràn khỏi hộp, không chữ chồng chữ, không nội dung cuối bị thanh che, tương phản chữ ≥ 4.5:1. Còn một số chỗ xuống dòng tại dấu gạch nối ("18:00–21:00"), là điểm ngắt hợp lệ.
- *Giả định, chưa kiểm:*
  - Dynamic Type trên iOS không áp cho trang web (Safari không hỗ trợ `text-scale`). Người dùng iPhone phóng chữ bằng zoom trang hoặc nút "Aa" của Safari.
  - Chưa kiểm font hệ thống trên Safari iOS thật, chưa kiểm cỡ chữ hệ thống trên Android thật.
- *Đề xuất:* thử trên một máy Android với cỡ chữ hệ thống lớn nhất, và một iPhone dùng "Aa" ở mức 200%, trên các màn đã liệt kê.

## Layout

- **Khung app:** thanh tiêu đề trên cùng (56px, cộng `safe-area-inset-top`), vùng nội dung cuộn, thanh tab dưới cùng (tối thiểu 64px, cộng `safe-area-inset-bottom`; cao lên khi chữ to, xem Typography → Phóng chữ). Khai báo `viewport-fit=cover`.
- **Thanh tiêu đề dùng `position: fixed`**, có khối giữ chỗ cao bằng header (đo bằng `ResizeObserver`), không dùng `sticky`. Lý do: với tỉ lệ điểm ảnh lẻ (Pixel 2,625, màn Windows 125% khi thu nhỏ), Chrome vẽ nội dung đang cuộn đè lên mép trên của header sticky, tạo khe hở. Thông báo mất mạng nằm trong header để không đè lên tiêu đề. Mỗi màn chỉ có một `h1`: màn có tiêu đề riêng trong nội dung (chi tiết đơn, tin tuyển dụng, bài bản tin, phiếu lương, hồ sơ) đặt `:heading="false"` để tiêu đề thanh trên là chữ thường; tiêu đề bottom sheet là `h2` (rà soát 11/12/2026).
- **Trang chủ dùng logo THE HE GEO** thay cho chữ "Trang chủ" (cao 30px trong thanh 64px; thẻ `h1` vẫn có chữ "Trang chủ" cho trình đọc màn hình). Các màn khác giữ tên màn. File hiện tại là PNG tách nền từ ảnh người dùng gửi; khi có SVG chính thức thì thay.
- **Thanh tab**, tối đa 5 mục: Trang chủ, Đơn từ, Quản lý (chỉ hiện với quản lý), Tin tức, Cá nhân. Màn con (form, chi tiết) ẩn thanh tab và có nút quay lại trên thanh tiêu đề.
- **Lề:** 16px ở hai bên. Khoảng trống phía trên tiêu đề nhóm lớn hơn phía dưới.
- **Nhịp dọc (đo lại 29/12/2026):** mục → mục 28px (`.section`). Tiêu đề mục → khối bên dưới 10px, có link bên phải hay không cũng vậy: link giữ vùng chạm 48px bằng margin âm, không đẩy hàng cao lên. Tiêu đề nhóm → khối 8–10px; nhóm → nhóm trong một mục 20px. Thanh chuyển (segmented) hoặc chip → nội dung 16px. Khối → khối liền nhau 12px; khối cuối → nút phụ 16px, nút hủy 24px. `.page > * + *` có sẵn 12px với độ ưu tiên 0, nên khối mới thêm không dính vào khối trước.
- **Nút của trạng thái rỗng** (Xóa bộ lọc, Về trang chủ, Thử lại) nằm trong khối trạng thái, qua slot của `States`, không đặt rời bên dưới.
- **Màn rộng** (máy tính bảng, desktop): nội dung giữ cột tối đa 560px ở giữa.
- **Cuộn:** `scroll-padding-bottom` lấy theo chiều cao đo được của thanh tab hoặc thanh hành động (`--tabbar-space`, `--action-space`), để ô đang focus không bị thanh che kể cả khi chữ to.
- **Danh sách** đi theo nhóm (ví dụ đơn chờ duyệt gom theo ngày gửi). Trạng thái chung của cả danh sách chỉ nói một lần ở đầu.
- **Tạo đơn** (người dùng chốt 10/12/2026): tab Đơn từ chỉ có một nút chính "Tạo đơn mới" (kèm nút phụ "Số dư phép"), danh sách "Đơn của tôi" lên ngay dưới. Nút mở màn "Tạo đơn mới": chọn một loại đơn bằng nút radio rồi bấm "Tiếp tục" mới mở form. Bấm "Tiếp tục" khi chưa chọn thì báo lỗi tại chỗ. Gửi đơn xong, màn chọn loại bị bỏ khỏi lịch sử để Back không quay lại bước chọn.

## Elevation & Depth

**Cập nhật 10/12/2026 (người dùng yêu cầu thêm bóng):** khối trắng trên nền xám có thêm bóng nhẹ để tách khỏi nền. Bóng luôn trung tính (màu mực `#18181b`), hai lớp: một lớp sát mép tạo cạnh, một lớp mềm tạo độ nổi. Không dùng bóng có màu hay bóng phát sáng. Token trong `base.css`:

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--shadow-card` | `0 1px 2px /.06, 0 6px 16px -6px /.12` | Nhóm danh sách, form, thẻ bản tin, ô số dư, trạng thái rỗng |
| `--shadow-control` | `0 1px 2px /.06` | Nút phụ, chip mục lục |
| `--shadow-raised` | `0 2px 4px /.08, 0 12px 28px -10px /.32` | Thẻ phép năm nền mực ở Trang chủ (điểm nhấn duy nhất) |
| `--shadow-bar` | viền hairline phía trên + `0 -6px 20px -10px /.14` | Thanh tab, thanh hành động cuối form (nền trắng) |
| `--shadow-pop` | `0 12px 32px -12px /.24` | Menu của ô chọn |

- Khối lồng trong khối (ô số liệu trong thẻ số dư, ghi chú trong dòng thời gian) không có bóng.
- Bottom sheet và toast giữ bóng riêng: `--shadow-sheet` (`0 -8px 32px -12px`, mực 22%) và `--shadow-toast` (`0 8px 28px -10px`, mực 45%).
- Nền mờ phía sau sheet: `--scrim` (mực 40%), không làm mờ (blur).

## Shapes

- Bo góc 10px cho nút và ô nhập (theo `--radius` của website), 14px cho khối danh sách, 20px cho góc trên của bottom sheet. Bo tròn hẳn (pill) chỉ dùng cho chấm đếm trên thanh tab; nhãn trạng thái là chấm + chữ, không có nền (xem Components).
- **Icon: Phosphor** (`@phosphor-icons/vue`, MIT; người dùng yêu cầu đổi ngày 10/12/2026, thay Lucide). Lý do chọn: có 6 độ đậm, trong đó bản `fill` dùng cho tab đang chọn theo quy ước iOS và Android; nét bo tròn hợp với Manrope và SF Pro; đủ icon cho nghiệp vụ nhân sự. Mặc định độ đậm `regular`, 24px ở thanh tab, 20px trong danh sách và nút icon, 16px trong dòng thông tin phụ. Cỡ icon và vùng chạm là hai thông số riêng: icon 16–24px vẫn nằm trong vùng chạm tối thiểu 44–48px. Không trộn bộ icon khác. Mọi màn import qua `src/lib/icons.js`, không import thẳng thư viện. Không dùng emoji hay ký tự Unicode thay icon; mũi tên của ô chọn cũng là chevron cùng bộ.
- **Icon thay nhãn** (10/12/2026, người dùng thấy app nhiều chữ): trong dòng meta, icon 16px màu `text-3` thay cho nhãn đứng trước giá trị: bộ phận (`Buildings`), địa điểm (`MapPin`), số người cần tuyển (`UsersThree`), hạn nhận hồ sơ (`HourglassMedium`), email, điện thoại. Lớp CSS chung `.icon-facts`. Nhãn đầy đủ vẫn có trong `visually-hidden` cho trình đọc màn hình.
- **Icon cần chữ đi kèm** (rà soát 10/12/2026): giờ chấm công hiện chữ "Vào 08:24", "Ra 17:40" hoặc "Chưa ra" cạnh icon `SignIn`/`SignOut`, vì mũi tên vào/ra cửa không đủ rõ khi đứng một mình. Loại đơn Công tác/WFH luôn có nhãn chữ đầy đủ; icon `Laptop` không đứng một mình thay cho hai khái niệm.
- **Icon lịch theo vai trò** (alias trong `src/lib/icons.js`, không dùng lẫn): `CalendarDate` (`CalendarBlank`) cho ngày trung tính như ngày đăng tin và lịch nghỉ đang chờ duyệt; `CalendarClock` (`CalendarCheck`, có dấu tích) chỉ cho lịch nghỉ đã duyệt; `CalendarDays` (`CalendarDots`) cho loại đơn Nghỉ phép.
- **Icon thanh tab:** Trang chủ `House`, Đơn từ `FileText` (tờ đơn: đại diện mọi loại đơn, không trùng icon lịch của Nghỉ phép), Quản lý `UsersThree` (việc của trưởng bộ phận và Phòng Nhân sự với nhóm; trước đó là bìa kẹp hồ sơ, dễ lẫn với tờ đơn đứng cạnh và trùng icon phiếu đánh giá), Tin tức `Newspaper`, Cá nhân `UserCircle`. Chấm đếm trên tab neo mép trái gần mép phải icon, nên khi chữ to chấm chỉ che góc icon. Không thay chữ bằng icon ở nhãn trạng thái, nút hành động chính, tab và tiêu đề mục: ở đó chữ mới nói đúng nghĩa. Nút chỉ có icon trên thanh tiêu đề (Đánh dấu tất cả đã đọc, Sửa tin, Gỡ tin) phải có `aria-label` và `title`.
- **Bớt dòng phụ:** dòng điều hướng có tên đủ rõ thì không thêm dòng giải thích bên dưới (Hồ sơ nhân viên, Đánh giá của tôi, việc cần làm ở Trang chủ). Dòng phụ chỉ giữ khi báo hệ quả mà tên chưa nói (ví dụ "Đặt lại dữ liệu minh họa" sẽ xóa gì).

## Components

- **Nút chính:** nền đỏ, chữ trắng, cao 48px, chiếm hết chiều ngang ở cuối form. Có đủ trạng thái rê chuột, nhấn, focus, vô hiệu và đang gửi (màu ở mục Colors, "Phản hồi tương tác") (hiện vòng quay nhỏ cạnh chữ "Đang gửi…"). Chỉ khóa nút sau khi đã bấm gửi hợp lệ, không khóa để chặn kiểm tra lỗi.
- **Nút phụ:** nền trắng, viền `--btn-border` (mực 16%), chữ `ink`, bóng `--shadow-control`.
- **Nút nguy hiểm** (Từ chối, Hủy đơn, Gỡ tin): chữ `rejected-text` trên nền trắng, rê chuột `--danger-hover`, nhấn `--danger-pressed`. Luôn có bước xác nhận.
- **Dòng danh sách:** cao tối thiểu 56px. Bên trái là icon hoặc avatar chữ cái, ở giữa là tiêu đề và dòng meta, bên phải là trạng thái hoặc mũi tên. Chỉ đặt icon khi nó phân biệt được các dòng với nhau (loại đơn, loại thông báo, mục điều hướng). Danh sách người dùng dùng avatar chữ cái. Không đặt icon cho dòng đứng một mình. Riêng dòng đơn (Trang chủ → Đơn của bạn đang chờ, tab Đơn từ) luôn có icon loại đơn, kể cả khi mọi đơn cùng một loại, để dòng đơn trông như nhau ở mọi danh sách và chữ không xô lệch khi thêm hoặc bớt một loại đơn (người dùng chốt 18/12/2026; trước đó bỏ icon khi mọi dòng cùng loại).
- **Nhãn trạng thái:** chấm tròn 8px cộng chữ 13px độ đậm 500, cùng màu chữ trạng thái. "Đã hủy" dùng chấm rỗng. Không có nền pill.
- **Ô nhập:** nhãn nằm trên ô, cao 48px, chữ 16px. Lỗi chỉ hiện sau khi người dùng rời ô (`:user-invalid`), kèm icon và lời nhắn nói rõ cách sửa. Dùng ô chọn ngày giờ gốc của hệ điều hành (`type=date`, `type=time`).
- **Bộ chọn phân đoạn:** nhóm radio cho 2–4 lựa chọn (ví dụ Cả ngày / Nửa ngày). Không dùng select.
- **Chấm báo việc chờ** (`.alert-dot`, component `AlertText`): chấm đỏ 8px cùng màu badge thanh tab, đặt ngay sau chữ, dính với từ cuối nên xuống dòng cùng chữ. Dùng ở hai chỗ, để người dùng lần theo badge của tab Quản lý: mục con đang góp vào số trên badge (Duyệt đơn; Tuyển dụng với Phòng Nhân sự), và tên đơn hoặc đề nghị chờ duyệt mà người dùng chưa mở (tiêu đề đậm 600). Luôn kèm chữ ẩn cho trình đọc màn hình ("có đơn chờ bạn duyệt", "chưa xem"). Không kèm số. Trạng thái "đã xem" lưu trên máy theo tài khoản, vì Frappe HR không ghi người duyệt đã mở đơn nào. Đỏ `#c1152b` trên nền trắng 6.16:1, trên nền segmented `#e4e4e7` 4.85:1.
- **Màn Cá nhân:** chỉ giữ mục không có ở chỗ khác (Hồ sơ nhân viên, Đánh giá của tôi) và mục cài đặt app. Chấm công và Số dư phép đã có ở Trang chủ và tab Đơn từ nên không lặp lại (quyết định 10/12/2026).
- **Ô chọn (select):** dùng `<select class="select">` gốc. Trình duyệt hỗ trợ `appearance: base-select` (Chrome 135+, Safari 27) hiện danh sách tùy biến: nền `surface`, bo 12px, mỗi lựa chọn cao 48px, dấu chọn màu đỏ ở bên phải, mũi tên xoay khi mở. Trình duyệt cũ hơn dùng bảng chọn gốc của hệ điều hành. Lựa chọn trống ("Chọn…") chỉ là chữ gợi ý, không hiện trong danh sách. Thông tin phụ của lựa chọn (ví dụ số ngày phép còn lại) đặt ở dòng gợi ý dưới ô, không ghép vào tên lựa chọn.
- **Chọn một trong danh sách dài** (loại đơn, tài khoản thử): danh sách radio dạng dòng với chấm `.radio-dot`, nút "Tiếp tục" ở cuối. Không mở form ngay khi chạm.
- **Dòng thời gian xử lý** (đơn, đề nghị tuyển dụng, hồ sơ ứng tuyển): chấm đơn giản theo thứ tự thời gian, bước đang chờ dùng chấm rỗng. Mỗi bước ghi ai làm, lúc nào, kèm ghi chú nếu có. Sheet duyệt đơn không có ô ghi chú, chỉ từ chối mới có ô lý do (29/12/2026).
- **Chấm sao 1–5:** nhóm radio, mỗi sao là một nhãn 48×48px, có tên đọc được ("4 trên 5 sao, Tốt"), chuyển sao bằng phím mũi tên, vòng focus đỏ 3px quanh sao. Sao đã chấm là bản `fill` màu vàng chồng dưới viền nâu đậm; sao chưa chấm là bản `regular` màu xám. Chữ mô tả mức ("Chưa chấm", "Tốt"…) luôn hiện. Khi khung hẹp hơn 21rem (màn 360–393px, hoặc khi chữ to) chữ mô tả nằm dưới hàng sao cho mọi tiêu chí; khung rộng hơn thì nằm cùng hàng.
- **Tab Tuyển dụng (Quản lý):** nút chuyển hai phần ở đầu tab, "Đề nghị tuyển dụng" và "Hồ sơ ứng tuyển". Mặc định mở Đề nghị tuyển dụng; phần nào có việc chờ người xem thì có chấm đỏ, không ghi số. Trạng thái lưu trên URL (`?xem=ho-so`) để nút Back quay về đúng phần. Trưởng bộ phận thấy hai hàng nút chuyển chồng nhau (mục quản lý, rồi phần tuyển dụng).
- **Hồ sơ ứng tuyển:** danh sách chia nhóm theo việc của người xem (Phòng Nhân sự: Cần sàng lọc, Trưởng bộ phận đã cho ý kiến, Chờ trưởng bộ phận, Đã xử lý; trưởng bộ phận: Cần bạn cho ý kiến, Đã gửi ý kiến). Trưởng bộ phận chỉ có một nút chính "Gửi ý kiến cho Phòng Nhân sự", mở sheet chọn Phù hợp / Chưa phù hợp kèm ghi chú. Với Phòng Nhân sự, ý kiến hiện thành khối riêng phía trên Thông tin, trước khi bấm Mời phỏng vấn hoặc Loại. Dòng có avatar chữ cái đầu, tên, vị trí, nguồn và thời gian nộp. Chỉ gắn nhãn cho dòng khác với tiêu đề nhóm (hồ sơ tạm giữ, dòng đã xử lý). Nhãn giai đoạn: Mới (`info`), Tạm giữ (`hold`), Chờ trưởng bộ phận và Chờ Phòng Nhân sự quyết định (`pending`), Mời phỏng vấn (`approved`), Loại (`rejected`). Ý kiến: Phù hợp (`approved`), Chưa phù hợp (`rejected`). CV hiện thành một khối trắng có icon file, mở trong tab mới. Loại dùng nút `danger` trong bottom sheet, bắt buộc lý do; Chưa phù hợp cũng bắt buộc lý do.
- **Email gửi ứng viên (sheet Mời phỏng vấn / Loại):** Mời phỏng vấn có hai ô bắt buộc trước ghi chú: "Thời gian phỏng vấn" (`datetime-local`, `min` là bây giờ) và "Địa điểm hoặc link họp". Ghi chú đổi thành "Ghi chú nội bộ"; gợi ý nói rõ ghi chú và lý do loại không vào email. Cuối sheet là một `<details>` nền `surface-2` "Xem email gửi ứng viên", dòng phụ là địa chỉ email; mở ra thấy tiêu đề (đậm) và nội dung thư dạng chữ thường, tải lại sau 400ms khi sửa lịch. Chưa nhập đủ lịch thì chỉ có một dòng meta nhắc nhập. Nút chính ghi rõ hậu quả: "Mời phỏng vấn và gửi email", "Loại hồ sơ và gửi email". Sau khi mời, màn chi tiết có `notice--info` "Đã gửi thư mời cho ứng viên. Phỏng vấn tại: …" và dòng "Lịch phỏng vấn" trong Thông tin; quá trình xử lý thêm bước "Gửi email cho ứng viên" (`info`).
- **Quỹ đi muộn (Chấm công):** khối trắng dưới ô thống kê: tiêu đề "Quỹ đi muộn tháng m/yyyy", số còn lại bên phải, một thanh tiến độ màu `data-used` (mức dùng bình thường không tô màu cảnh báo), dòng meta giải thích quy định. Chỉ khi vượt quỹ mới hiện `notice--warn`. Ngày đi muộn ghi thêm "vào muộn n phút", ngày về sớm "về sớm n phút" ở dòng phụ. Trạng thái ngày: Đủ công (`approved`), Đi muộn, Về sớm, Thiếu giờ ra (`warning`), Chưa chấm ra (`neutral`, chỉ hôm nay), Làm từ xa (`info`), Vắng (`rejected`), Nghỉ phép (`neutral`).
- **Đầu màn chi tiết** (đơn, duyệt đơn, đề nghị tuyển dụng, tin tuyển dụng, hồ sơ ứng tuyển): luôn là một khối trắng, không đặt tiêu đề và trạng thái thẳng trên nền xám. Ô icon trong khối dùng nền `neutral-bg`, không đổ bóng. Khi người duyệt xem đơn, người gửi (avatar, tên, chức danh) nằm cuối khối đầu, ngăn bằng đường kẻ mảnh. "Quá trình xử lý" cũng nằm trong khối trắng, ghi chú của người duyệt dùng nền `surface-2`.
- **Tin tuyển dụng (màn đọc), một khung cho mọi tin (chốt 23/12 và 29/12/2026):** (1) Đầu tin: ngày đăng, tên vị trí, tóm tắt màu `ink`. (2) Link tới Đề nghị tuyển dụng và Hồ sơ ứng tuyển, theo quyền người xem. (3) Thông tin: dòng nhãn – giá trị (Bộ phận, Địa điểm, Số lượng, Hạn nhận hồ sơ). (4) Nội dung tin: một khối, sáu mục theo đúng thứ tự Giới thiệu, Mô tả công việc, Yêu cầu, Điểm cộng, Quyền lợi, Cách ứng tuyển, ngăn bằng đường kẻ mảnh. Riêng Yêu cầu hiện thành thẻ nền `neutral-bg` khi mọi dòng đều ngắn (≤ 40 ký tự, không có `;`, `:` và không kết thúc bằng dấu chấm; dấu phẩy và tên như "Node.js" vẫn là thẻ). Câu dài giữ gạch đầu dòng. Nội dung tin giữ nguyên chữ, chỉ đổi cách trình bày.
- **Đơn nghỉ phép theo chính sách THG:** gợi ý dưới ô Loại nghỉ ghi số ngày đã tích lũy và quy tắc cộng phép. Ngày bắt đầu không sau hôm nay thì hiện thông báo nghỉ đột xuất (`notice--info`); quá hạn 08:00 hôm sau thì `notice--warn` ghi rõ số ngày bị trừ x1,5. Thiếu phép năm: một khối chọn bằng `.radio-dot` (Xin tạm ứng / Gửi thành nghỉ không lương), bắt buộc chọn; không đủ điều kiện tạm ứng thì khối chỉ có câu giải thích lý do. Phần tổng kết thêm Trừ phép năm, Trong đó tạm ứng, Nghỉ không lương, Đi làm lại khi có. Màn chi tiết đơn và dòng tóm tắt trong danh sách ghi "đột xuất", "báo muộn", "tạm ứng n ngày" để người duyệt thấy ngay.
- **Đính kèm giấy tờ trong form:** khi chưa có file là khối `.drop` viền đứt nét (icon tải lên, "Chụp ảnh hoặc chọn file", dòng meta về định dạng, dung lượng và ai xem được), `<input type="file" accept="image/*,application/pdf">` ẩn bằng `visually-hidden`, viền chuyển màu lỗi khi thiếu file. Có file rồi thì thay bằng dòng nền `surface-2`: icon, tên file, dung lượng và nút ghost "Bỏ". Chữ phóng to thì nút "Bỏ" xuống dòng riêng. Ở màn chi tiết, file hiện là liên kết gạch chân màu chữ chính, mở ở tab mới. Dùng cho "Nghỉ có giấy chứng nhận bệnh viện" (bắt buộc).
- **Phiếu lương:** danh sách dạng `.group`, mỗi dòng ghi tháng và ngày gửi email, không hiện số tiền ở danh sách. Màn chi tiết có thẻ đầu (tiêu đề tháng, kỳ lương, ngày gửi email, "Thực nhận" cỡ `--fs-stat`, ngày công), rồi hai nhóm khóa–giá trị Thu nhập và Khấu trừ, dòng tổng in đậm màu chữ chính. Tiền định dạng `vi-VN` theo đơn vị của phiếu, không lẻ với VND, luôn `tabular-nums`. Số tiền không tô màu xanh/đỏ. Mục chưa làm trên app nằm trong một nhóm tiêu đề "Chưa có trên app", dòng không bấm được, chữ màu phụ, không có mũi tên.
- **Bottom sheet:** dùng `<dialog>` mở bằng `showModal()`, nằm sát đáy màn hình, có tiêu đề, nút đóng và vùng an toàn phía dưới. Dùng cho xác nhận duyệt hoặc từ chối và cho bộ lọc.
- **Ô tìm kiếm** (`SearchInput`, 29/12/2026): kính lúp bên trái, nút xóa 48px bên phải chỉ hiện khi có chữ; ẩn dấu x của trình duyệt. Dùng cho Nhân viên, Tài sản và chọn người nhận.
- **Tài sản** (29/12/2026): dòng gồm icon theo loại (suy từ tên, `lib/assets.js`), mã, tên, rồi người giữ đậm kèm ngày. Tài sản chưa cấp có nút **Cấp** ngay trên dòng thay cho mũi tên; link của mã phủ cả dòng, nút nằm trên lớp phủ. Cấp đi hai bước trong một sheet: chạm chọn người trong danh sách có ô tìm dính ở đầu, rồi xác nhận ngày và ghi chú. Màn chi tiết đặt người đang giữ ngay trong khối đầu; lịch sử mỗi lượt giữ một dòng, mới nhất trước.
- **Toast:** báo kết quả thao tác qua `role="status"`, nằm phía trên thanh tab, tự ẩn sau 4 giây.
- **Khung chờ tải (skeleton):** khối xám nhạt `surface-2` đúng hình dạng nội dung, không đặt vòng quay giữa màn hình.
- **Trạng thái rỗng:** nói rõ vì sao trống và việc nên làm tiếp (ví dụ "Chưa có đơn nào. Tạo đơn nghỉ phép").

## Do's and Don'ts

- **Nên:** mỗi màn chỉ một nút đỏ đặc. Trạng thái luôn có icon và chữ. Số liệu dùng chữ số đều cột. Nhãn nút gọi đúng hành động ("Gửi đơn nghỉ", "Duyệt", "Từ chối").
- **Nên:** giữ nguyên thuật ngữ Frappe HR và tên vị trí tuyển dụng của THG. Gắn nhãn "Dữ liệu minh họa" khi app chạy bằng dữ liệu giả.
- **Không nên:** dùng nhiều màu cho nút như app tham chiếu (cam, xanh, vàng, xanh lá). Không tô đỏ số 0. Không dùng đỏ sáng `#ff1644`.
- **Không nên:** dùng gradient, glow, glassmorphism, emoji, nhãn chữ hoa giãn cách phía trên tiêu đề. Không xếp lưới thẻ giống hệt nhau làm trang chủ. Không mở modal khi thao tác có thể làm ngay trên trang.
- **Không nên:** nhúng nguyên slide bản tin làm giao diện đọc. Slide ngang chỉ dùng làm phương án dự phòng.
- **Không nên:** ghi số đếm trong ngoặc, hay số đứng trơ, cạnh tên lựa chọn, tên chủ đề, nhãn tab hay tiêu đề mục ("Nghỉ phép năm (còn 2,5 ngày)", "Chờ duyệt 3", "Mô hình 4"). Số đặt trong câu gợi ý hoặc dòng meta ("Còn 2,5 ngày, đã trừ các đơn đang chờ duyệt", "5 đơn"). Ngoại lệ duy nhất là chấm đếm trên thanh tab dưới cùng.
- **Không nên:** đặt dòng chữ phụ đếm hoặc tóm tắt danh sách dưới bộ lọc ("9 tài sản, 2 chưa cấp"), hay câu gợi ý dưới ô nhập. Người dùng chốt bỏ toàn app ngày 16/12/2026, nhắc lại 29/12/2026. Chỉ giữ lỗi xác thực và cảnh báo theo tình huống.
- **Chuyển động:** 150–250ms, ease-out, chỉ để báo đổi trạng thái (mở sheet, đổi tab, gửi xong). Tắt khi người dùng bật `prefers-reduced-motion`. Chọn ngày trên lịch Chấm công: chi tiết ngày trượt ngang 24px và hiện dần trong 240ms (ngày sau vào từ phải, ngày trước vào từ trái); nếu chi tiết còn khuất thì trang cuộn vừa đủ để thấy (31/12/2026).
