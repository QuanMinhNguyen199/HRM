# DESIGN.proposed.md: hệ thống giao diện sau đợt thiết kế lại (11/12/2026)

File này mô tả giao diện **đã dựng** trong `thg_mobile/frontend` sau đợt thiết kế lại theo ảnh trong `Inspire/`. Bản này chưa thay `DESIGN.md`. Khi người dùng duyệt, hãy gộp từng mục vào `DESIGN.md` và xóa file này.

Nhãn dùng trong file:

- **[BC] Bằng chứng:** đo được hoặc có sẵn trong code hay tài liệu.
- **[DG] Diễn giải:** cách đọc bằng chứng.
- **[GĐ] Giả định:** chưa kiểm chứng với người dùng.
- **[ĐX] Đề xuất:** quyết định thiết kế cần người dùng chốt.

## 1. Hướng thị giác

- **[BC]** Ảnh tham chiếu trong `Inspire/`: nền sáng, thẻ bo tròn mềm, phân cấp rõ, con số nổi bật, một khối tối làm điểm nhấn. Lịch trong `image.png`.
- **[ĐX]** Ghép vào nhận diện THG theo các nguyên tắc sau:
  - Nền trang trắng.
  - Khối nội dung xám trung tính `#f4f4f5`, bo 24px, không đổ bóng.
  - Chữ màu than `#18181b`.
  - Đỏ THG `#c1152b` chỉ dùng cho nút chính, chấm báo và tiêu điểm bàn phím.
  - Đỏ nhạt `#fbe9eb` kèm chữ đỏ đậm `#9a1023` dùng cho trạng thái đang chọn.
  - Mỗi màn có tối đa một khối tối, ví dụ số dư phép ở Trang chủ hay bản tin mới nhất ở Tin tức. Thanh tab cũng tối nhưng nổi riêng ở đáy màn.
  - **[ĐX, đổi 11/12/2026 theo yêu cầu người dùng]** Khối tối dùng xanh than `#172337` (`--ink-block`, lấy từ màu chữ logo THG) thay cho đen `#18181b`. Áp cho thanh tab, thẻ phép năm, bản tin mới nhất, ngày đang chọn trên lịch, toast, nút `--ink`. Chữ vẫn màu than `--ink`.
- **[BC]** Không lấy màu tím, cam hay xanh của ảnh Inspire. Không đưa vào các tính năng ngoài phạm vi có trong Inspire (lương, họp video, xếp hạng, chấm điểm ứng viên).
- **[BC]** Hướng visual được chốt theo brief, không chạy bước chọn hướng ngẫu nhiên của `impeccable`.

## 2. Token (`src/styles/base.css`)

| Nhóm | Token | Giá trị | Ghi chú |
|---|---|---|---|
| Nền | `--paper` | `#ffffff` | Nền trang, sheet, thanh hành động |
| | `--surface` | `#f4f4f5` | Khối, nhóm danh sách, form-card |
| | `--field` | `#ffffff` | Ô nhập; ô icon tròn trong dòng; mục chọn của segmented trong khối xám |
| | `--skeleton` | `#e4e4e7` | Khung chờ, rãnh thanh tiến độ |
| Chữ | `--ink` / `--text-2` / `--text-3` | `#18181b` / `#3f3f46` / `#686872` | **[BC]** `--text-3` trên `#f4f4f5` đạt 5.01:1. **[ĐX, 11/12/2026]** `--text-2` đổi từ `#52525b` sang `#3f3f46` để dòng sự kiện tách hẳn khỏi dòng meta |
| Thương hiệu | `--brand-red` / `--brand-red-dark` / `--brand-red-tint` | `#c1152b` / `#9a1023` / `#fbe9eb` | **[BC]** Chữ trắng trên đỏ 6.16:1; đỏ đậm trên đỏ nhạt 7.26:1 |
| Khối tối | `--ink-block` / `--ink-block-hover` / `--ink-block-pressed` | `#172337` / `#1f2d45` / `#2a3a56` | Đỏ THG trên nền này chỉ 2.56:1: không dùng đỏ làm chữ hay icon trên khối tối |
| Trên khối tối | `--on-ink` / `--on-ink-2` / `--on-ink-track` | `#fff` / `#a8b3c7` / `#34435e` | **[BC]** 15.77:1 / 7.46:1. Dữ liệu: `#d4d4d8` 10.67:1, `#6f9bff` 5.86:1, `#7fd9a8` 9.30:1, `#ff9aa6` 7.83:1 |
| Bo góc | `--r-sm` / `--r-md` / `--r-inner` / `--r-lg` / `--r-sheet` / `--r-pill` | 8 / 14 / 16 / 24 / 28 / 999px | |
| Bóng | `--shadow-card`, `--shadow-control`, `--shadow-raised` | `none` | Chỉ thanh tab nổi dùng `--shadow-float` |
| Vùng chạm | `--target-size` | 48px | Áp cho mọi nền tảng, không chỉ màn cảm ứng |

**Màu trạng thái** giữ theo nghĩa. Chip là nền nhạt, chữ đậm, có chấm và luôn có chữ.

| Tone | Dùng cho | Tương phản chữ/nền |
|---|---|---|
| pending | Chờ duyệt | 5.61:1 |
| approved | Đã duyệt, đủ công | 4.70:1 |
| rejected | Từ chối, vắng | 5.73:1 |
| neutral | Đã hủy, nghỉ phép | 6.09:1 |
| hold | Tạm hoãn | 4.86:1 |
| info | Làm từ xa, kỳ đang mở | 5.48:1 |
| warning | Đi muộn, về sớm | 5.53:1 |

**Font:** giữ quy ước hiện có. Android và trình duyệt khác dùng Manrope; iOS dùng font hệ thống (`data-platform="ios"`).

## 3. Component

- **Thanh tiêu đề:** nút Back là nút tròn xám 48px. Trang chủ có logo THG và nút chuông tròn.
- **Thanh tab:**
  - Khối than bo 30px, nổi cách đáy theo safe area.
  - Mỗi mục có icon và chữ, cao 56px.
  - Mục đang chọn có nền đỏ nhạt, chữ đỏ đậm, icon dạng `fill` và `aria-current="page"`.
  - **[DG]** Đỏ thuần trên nền than chỉ đạt 2.88:1, nên mục đang chọn dùng nền đỏ nhạt.
  - Phần đệm đáy trang tính bằng `v-bar-height` (`--tabbar-space`), nên tab không che nội dung.
- **Nhóm và dòng:**
  - `.group` là khối xám, không bóng.
  - `.row` cao từ 60px; ô icon là vòng tròn trắng 40px.
- **Dòng hai tầng `.item`** dùng cho đơn, đề nghị, ứng viên, phiếu nhận xét và tin tuyển dụng:
  - Tầng 1: tên người hoặc loại đơn, kèm trạng thái hoặc mũi tên.
  - Tầng 2 (`.item__line`): ngày giờ và thời lượng, trải hết bề ngang, nên không bị icon và chip ép.
  - Tầng 3 (`.item__meta`): chi tiết và thời gian gửi.
  - Khi chữ phóng to (container hẹp hơn 15em), chip xuống dưới tên và mũi tên trang trí ẩn đi.
  - Nội dung chia tầng qua `requestParts()` trong `lib/requests.js`.
- **Nút:**
  - Nút cao 52px, dạng viên thuốc.
  - Biến thể: `--primary` (đỏ), `--secondary` (trắng, viền mảnh), `--danger`, `--ghost`, `--ink`.
  - `.icon-btn` là nút tròn xám 48px.
  - Mỗi màn chỉ có một nút chính.
- **Ô nhập:**
  - Cao 52px, nền trắng trong form-card xám, nhãn đậm 600.
  - Lỗi hiện ngay dưới ô, có icon và chữ.
- **Segmented:**
  - Rãnh xám `--surface` (trong khối xám thì rãnh `#e4e4e7`); mỗi lựa chọn cao 48px.
  - **[ĐX, 11/12/2026]** Mục đang chọn là con trượt trắng, viền mảnh và bóng sát mép trung tính, chữ mực 600. Thay cho nền đỏ nhạt mà người dùng thấy xấu. Nhờ vậy segmented (chuyển phần trong màn) khác hẳn chip lọc (đỏ nhạt). Đỏ trong segmented chỉ còn là chấm báo việc chờ.
  - **[BC, người dùng chốt 11/12/2026]** Mọi mục luôn hiện đủ trong khung hình, không cuộn ngang, nhãn một dòng. Khung hẹp hơn 21em thì nhãn 13px (bốn mục Quản lý vừa một hàng ở 360px); hẹp hơn 19.5em (chữ phóng to) thì bốn mục chia 2×2.
- **Chip lọc (`FilterChips.vue`):**
  - Thay cho việc xếp nhiều mục dài nối nhau trong một màn. Chọn một chip thì chỉ hiện danh sách của nhóm đó.
  - Áp cho: Quản lý → Duyệt đơn (Chờ bạn duyệt / Đã xử lý gần đây), Bộ phận (Hôm nay / Lịch nghỉ), Đánh giá, Đề nghị tuyển dụng (Đang mở / Đã xử lý); Hồ sơ ứng tuyển (theo vòng); màn Đánh giá cá nhân (Cần bạn nhận xét / Mục tiêu / Nhận xét đã nhận / Đã xong).
  - Hàng chip xuống hàng khi thiếu chỗ, không cuộn ngang.
  - **[ĐX, 11/12/2026]** Chip giãn ra lấp phần trống của hàng (`flex: 1 1 auto`, chữ canh giữa), không để khoảng trắng thừa cuối hàng. Nhãn chip ngắn; nghĩa đầy đủ đặt ở dòng meta. Ví dụ Hồ sơ ứng tuyển của Phòng Nhân sự: Sàng lọc / Có ý kiến / Chờ ý kiến / Đã xử lý, dòng meta giải thích nhóm đang chọn ("Trưởng bộ phận đã cho ý kiến, chờ bạn quyết định").
  - Pill cao 40px trong vùng chạm 48px, nền xám; đang chọn dùng đỏ nhạt và chữ đỏ đậm. Chấm đỏ báo nhóm có việc cần làm.
  - Không ghi số trên chip. Số lượng nằm ở dòng meta ngay dưới hàng chip (`.chips-meta`).
  - Nhóm đang chọn lưu ở `?nhom=` (`useQueryState`) để quay lại từ màn chi tiết vẫn đúng nhóm.
- **Nút "đi tới" (`.section__go`):** thay chữ "Tất cả", "Bảng công", "Chi tiết" bằng icon mũi tên ↗ trong ô tròn (theo ảnh Inspire), vùng chạm 48px, tên đầy đủ ở `aria-label`. Không dùng chữ đỏ cho liên kết.
- **Rê chuột và nhấn trên dòng:** khối nhóm có lề trong 4px, dòng bo `calc(--r-lg - 4px)`; rê chuột nền `--interactive-soft #ebebed`, nhấn `--interactive-hover`. Đường ngăn của dòng đang sáng và dòng ngay dưới ẩn đi. Thẻ bấm được (bản tin, loại đơn) dùng cùng cặp màu.
- **Hàng số liệu (`.stats`):** cột ngăn bằng đường mảnh, không đặt ô trắng lồng trong khối xám. Dùng ở Số dư phép, Chấm công 30 ngày; cùng kiểu với điểm ở màn Đánh giá.
- **Giờ chấm công:** **[BC, người dùng chốt 11/12/2026]** giờ máy chấm công ghi nhận dùng `.time` đậm 600: xanh `--approved-text` khi đúng giờ (`.time--ok`), đỏ `--rejected-text` khi vào muộn hoặc về sớm (`.time--off`). Giờ hệ thống tính ra dùng `.time--forecast` (xám `--text-3`, 500) kèm nhãn "Dự kiến đủ công". Áp cho Trang chủ, chi tiết ngày trên lịch và danh sách ngày cần để ý. Chip trạng thái và câu "muộn n phút" nói cùng nghĩa nên không chỉ dựa vào màu.
- **Lịch chấm công:** bỏ chú thích màu. Hôm nay đánh dấu bằng viền xanh than 2px quanh ô (không gạch chân số); hôm nay đang được chọn thì thêm vòng trắng bên trong nền xanh than.
- **Cử chỉ vuốt quay lại:** không tự làm; dùng cử chỉ của hệ điều hành và trình duyệt (người dùng chốt 11/12/2026).
- **Mục lục bản tin:** thu trong khối "Chuyên mục trong số này" (`details`), mặc định đóng để bài viết hiện trước; mở ra thì chip xuống hàng, hiện đủ.
- **Bottom sheet:** nền trắng, tay nắm 40×5px, bo 28px.
- **Toast:** bo 20px, nút đóng 48px, nằm ngay trên thanh tab.

## 4. Quyết định cấu trúc theo nhóm màn

### Trang chủ

- **Việc chính:** xem số phép còn lại và tạo đơn nghỉ.
  - **[GĐ]** Lấy từ PRODUCT.md: số dư phép là việc nhân viên xem nhiều nhất. Chưa đo.
- **Thứ tự nội dung:**
  1. Lời chào và ngày.
  2. Khối than phép năm:
     - Số lớn kèm đơn vị "ngày".
     - Cách tính: đã tích lũy, trừ đơn đã duyệt và đang chờ.
     - Thanh tỉ lệ.
     - Đã nghỉ, đang chờ duyệt, nghỉ bù còn.
     - Quy tắc cộng phép.
     - Nút Tạo đơn nghỉ phép.
     - Lịch nghỉ sắp tới.
  3. Việc cần làm, với con số đứng đầu dòng.
  4. Chấm công hôm nay.
  5. Đơn đang chờ duyệt.
  6. Bản tin mới nhất.
  7. Vị trí đang tuyển, chỉ HR và trưởng bộ phận thấy.
- **Trạng thái:**
  - Đang tải và lỗi dùng `States`.
  - Chưa chấm công thì hiện câu "Chưa có giờ vào hôm nay".
  - Mục nào không có dữ liệu thì ẩn.
- **[ĐX]** Bỏ ba ô thống kê ngang hàng. Số liệu phụ là một hàng chữ trong khối than.

### Đơn từ và Quản lý

- **Việc chính:** tìm đúng đơn và mở ra xem.
- **Bố cục:**
  - Danh sách `.item` nằm trong khối nhóm.
  - Đơn từ nhóm theo tháng.
  - Quản lý tách "Chờ bạn duyệt" và "Đã xử lý gần đây" thành hai chip lọc, mỗi lúc hiện một danh sách.
  - Đơn từ lọc Tất cả / Chờ duyệt / Đã xử lý bằng chip (lưu ở `?nhom=`), số đơn ở dòng meta. Khi lọc Chờ duyệt, các dòng không gắn chip trạng thái vì đã nói ở dòng meta.
  - Chi tiết đơn: icon loại đơn tròn nền trắng như dòng đơn; bảng nội dung không còn khoảng trống dưới đáy (bỏ margin mặc định của `dl`).
- **Trạng thái:** trạng thái chung của cả mục chỉ nói một lần ở tiêu đề. Ví dụ mục chờ duyệt không gắn chip lên từng dòng.
- **[BC]** Không có nút duyệt hay từ chối nhanh. Người duyệt phải mở đơn.
- **Quản lý dạng menu (phương án C, người dùng chọn 14/12/2026):**
  - `/quan-ly` là danh sách hàng `.row` (icon, tên mục, dòng phụ, mũi tên): Duyệt đơn, Bộ phận, Đánh giá (trưởng bộ phận), Chấm công công ty (Phòng Nhân sự), Tuyển dụng (cả hai). Thứ tự cố định.
  - Mục có việc chờ: chỉ chấm đỏ cạnh tên (`AlertText`), dòng phụ luôn là mô tả mục, không ghi số (người dùng chọn 14/12/2026, bớt bốn dòng chữ đậm cùng lúc). Số việc xem khi mở mục. Chấm trên menu và trên tab tính chung một hàm `lib/manageTodo.js` từ `get_home`, nên không lệch nhau.
  - **Tab Quản lý (người dùng chọn 14/12/2026, thay cho số và "9+"):** chỉ một chấm đỏ `.tabbar__dot` ở góc icon, viền màu nền thanh tab, kèm chữ ẩn ", có việc chờ xử lý" cho trình đọc màn hình.
  - Mục hiện theo quyền, không chỉ theo vai trò (`allowed()` trong `stores/session.js`): Chấm công công ty khi có quyền `attendance.company`, Tuyển dụng khi có một trong các quyền tuyển dụng hoặc là trưởng bộ phận / Ban Giám đốc, Nhân viên khi có `employees.manage`.
  - Mỗi mục là một màn riêng có nút quay lại, không có thanh tab dưới: `/quan-ly/duyet-don`, `/bo-phan`, `/danh-gia`, `/cham-cong`, `/tuyen-dung` (`ManageSectionView.vue`). Bên trong giữ chip lọc như cũ; Tuyển dụng còn một hàng Đề nghị / Hồ sơ, tức hai tầng thay vì ba.
  - Link cũ `/quan-ly?tab=…` tự chuyển sang màn của mục, giữ các tham số khác.
- **Đơn xin nghỉ việc (14/12/2026):**
  - Chọn ở Tạo đơn mới, nhóm riêng dưới năm loại đơn thường (luồng duyệt khác, tránh chọn nhầm cạnh Nghỉ phép).
  - Form: ô nhãn–giá trị Loại hợp đồng / Báo trước ở đầu, rồi Ngày làm việc cuối. Chọn ngày xong thì hiện ngay dòng đủ báo trước (gợi ý xám) hoặc khối `notice--warn` có icon và chữ "Mới báo trước 17/30 ngày… Đủ báo trước nếu làm đến …". Không chặn gửi.
  - Người duyệt hiện dạng danh sách đánh số 1–2–3 cuối form. Bấm Gửi đơn mở sheet xác nhận (nhắc lại ngày cuối, người duyệt đầu, cảnh báo báo trước nếu có); nút chính duy nhất ở action bar.
  - Chi tiết: thẻ đầu (chip trạng thái, tên, chức danh), khối cảnh báo báo trước thiếu, Thông tin, Lý do, Việc cần bàn giao, Đơn có chữ ký, Bàn giao tài sản, tài chính (sau khi duyệt), Quá trình xử lý. Timeline hiện cả bước sắp tới: bước đang chờ viền màu chờ duyệt, bước sau viền hairline và chữ xám "Sau đó: …".
  - Mục bàn giao: hàng `.item` có chip Chưa xong / Đã xong / Không áp dụng; người được sửa bấm vào hàng để mở sheet chọn trạng thái và ghi chú.
  - Quản lý → Nghỉ việc: chip Chờ bạn duyệt / Đang duyệt / Đang bàn giao / Đã xong. Cờ báo trước thiếu và số mục bàn giao còn lại in đậm ở dòng meta, không chỉ bằng màu.
  - "12–36 tháng" giữ trên một dòng bằng ký tự nối từ (U+2060) quanh gạch ngang.
  - Chữ ký (14/12/2026): ô ký cao 168px nền trắng, viền đứt khi trống, viền liền khi đã ký, có đường kẻ chân và chữ mờ "Ký tên vào đây". Dưới ô: nút "Ký lại" (ghost, tắt khi chưa ký) và link chữ "Tải đơn đã ký trên giấy" để đổi sang ô tải file; ô tải file có link ngược "Ký trên màn hình". Màn chi tiết hiện ảnh chữ ký cắt sát nét, cao tối đa 120px, kèm "Tên · ký trên app ngày …".

### Form đơn nghỉ

- **Đã sửa lỗi vượt số dư.**
  - **[BC]** Trước đây form chỉ cảnh báo khi vượt số dư của loại nghỉ có giới hạn mà không phải phép năm (ví dụ Nghỉ bù), rồi vẫn cho gửi.
  - Nay `validate()` báo lỗi ngay tại ô Loại nghỉ và chuyển tiêu điểm vào đó.
  - **[DG]** Quy tắc không đổi: server (Frappe HR và bản mock) vẫn từ chối các đơn này.
- **Đã sửa lỗi gửi nhiều kỳ bị lỗi giữa chừng.**
  - Kỳ đã gửi được bỏ khỏi form và liệt kê trong thông báo ở đầu form.
  - Nút đổi thành "Gửi lại kỳ còn lại".
  - Lần gửi lại dùng lại mã lô (`batch`) và file giấy chứng nhận đã tải, nên không tạo đơn trùng.
  - Số dư được tải lại sau lỗi.
- **Khối "Trước khi gửi"** đứng riêng ngay trên nút gửi. Khối này nêu:
  - Tổng ngày nghỉ và số kỳ.
  - Số ngày trừ phép năm.
  - Số ngày tạm ứng.
  - Số ngày nghỉ không lương.
  - Ngày đi làm lại.
  - Người duyệt.
- **Giữ nguyên:** lưu nháp, chặn rời form khi đang soạn, và form một bước.

- **Buổi nghỉ khi nghỉ nửa ngày (11/12/2026):**
  - Mỗi kỳ có nhóm radio "Buổi nghỉ" bắt buộc, hai dòng xếp dọc: "Buổi sáng" và "Buổi chiều". Khung giờ (08:00–12:00, 13:30–18:30) ghi ngay dưới tên buổi.
  - Dùng dòng lựa chọn (`.option`) thay segmented, vì cần hai dòng chữ và vẫn đọc được khi phóng to.
  - "Trước khi gửi" liệt kê từng kỳ trên một dòng đủ nghĩa, ví dụ "Nghỉ buổi sáng · 15/12/2026 · 08:00–12:00 · 0,5 ngày".
  - Khung giờ dùng dấu nối chữ (U+2060) sau gạch nối và "0,5 ngày" dùng khoảng trắng không ngắt, để không tách cụm khi xuống dòng.

### Chấm công

- **Lịch tháng chỉ hiện T2–T6**, vì công tính theo ngày làm việc.
- **Ô ngày:**
  - Có nền theo trạng thái và nhãn ngắn ("Đủ", "Muộn", "Sớm", "Thiếu", "WFH", "Vắng", "Nghỉ", "Đang làm").
  - Nhãn ngắn ẩn khi phóng to chữ.
  - Có chú giải bằng chữ.
  - Nhãn cho trình đọc màn hình đọc đầy đủ ngày và trạng thái.
- **Chọn ngày:** dùng nhóm radio gốc của trình duyệt. Cả lịch là một điểm Tab và phím mũi tên đổi ngày. Ngày đang chọn có nền than và chi tiết giờ vào, giờ ra viết bằng chữ.
- **Ngày cần để ý:** danh sách riêng các ngày đi muộn, về sớm, thiếu giờ ra hoặc vắng.
- **[BC]** Màn này không cho nhân viên tự chấm công. Ngày Phòng Nhân sự đã sửa giờ có khung thông tin: ai sửa, khi nào, lý do, và log máy gốc. Mở từ thông báo (`?ngay=`) thì chọn sẵn ngày đó.

- **Nghỉ nửa ngày trên bảng công (11/12/2026):**
  - Ô lịch ghi "Nghỉ sáng", "Nghỉ chiều" hoặc "Nửa ngày" (đơn cũ chưa ghi buổi), nền xám trung tính như ngày nghỉ, vì trạng thái đọc bằng chữ.
  - Ở khung hẹp (container `cal` < 22rem) lưới thu khoảng cách 6→4px và lề 12→8px để "Nghỉ chiều" vừa một dòng ở cỡ 11px; không thu nhỏ chữ, không bẻ nhãn.
  - Giờ vào – ra của ngày nghỉ nửa ngày đã duyệt dùng chữ mực thường, không tô xanh/đỏ, vì app không đánh giá giờ của buổi còn lại.
  - Chi tiết ngày và Trang chủ có khung ghi chú (`DayLeaveNote.vue`):
    - Khung thông tin: nghỉ nửa ngày đã duyệt; Attendance "Half Day" không có đơn.
    - Khung cảnh báo: đơn nghỉ đang chờ duyệt, ngày đó vẫn tính như ngày làm đủ.
  - "Ngày cần để ý" có thêm các ngày có đơn chờ duyệt hoặc ghi nửa ngày mà không có đơn, kèm một dòng giải thích.
  - Danh sách chấm công bộ phận: dòng nghỉ nửa ngày ghi "Nghỉ sáng 08:00–12:00 · Vào … · Ra …", không ghi số phút; đơn chờ duyệt thêm "đơn nghỉ … chờ duyệt"; thiếu giờ ra thêm "thiếu giờ ra".
- **Bớt chữ phụ (14/12/2026, người dùng yêu cầu):**
  - Bỏ: dòng "Vào muộn n phút · về sớm n phút" ở chi tiết ngày (số phút vẫn ở "Ngày cần để ý"); câu giải thích giờ làm dưới "30 ngày gần nhất"; câu giải thích quỹ (chỉ còn "Đã dùng X / 2 giờ"); câu "Mỗi người có 2 giờ…" ở quỹ đi muộn của bảng công; câu quy định tích lũy phép ở Trang chủ; gợi ý ô bàn giao; dòng "Nửa ngày, tính 0,5 ngày phép…" của kỳ nghỉ.
  - Khung ghi chú nghỉ nửa ngày còn một câu: "Nghỉ buổi chiều 13:30–18:30, đơn đã duyệt. Chưa tính đi muộn, về sớm."
  - Tiêu đề mục ngắn lại: "Chấm công", "Đơn chờ duyệt", "Quỹ đi muộn tháng 12/2026", "Những người còn lại", tab "Cần nhận xét", "Đã nhận", "Chờ Nhân sự duyệt", "Đã xử lý".
  - Trang chủ, mục Chấm công: icon mũi tên thay bằng link chữ "Bảng công" (`.section__link` sẵn có, vùng chạm 48px). Các mục khác của Trang chủ vẫn dùng nút mũi tên; cần chốt có đổi đồng loạt không.

### Cá nhân và Hồ sơ

Khối xám chứa avatar chữ cái cỡ vừa (56px ở cỡ chữ mặc định), tên, chức danh, bộ phận và mã nhân viên. Không dùng ảnh chân dung lớn.

### Đánh giá

Thứ tự trên màn:

1. Kỳ đánh giá: ba điểm đặt cạnh nhau, ngăn bằng đường mảnh, không lồng thẻ.
2. "Cần bạn nhận xét".
3. Mục tiêu.
4. Nhận xét bạn nhận được (vẫn ẩn tên người nhận xét).
5. "Đã gửi".

### Phân cấp chữ (11/12/2026)

- **[ĐX]** Người dùng thấy chữ "một màu", không biết đâu là thông tin cần xem. Ba bậc trong mỗi dòng danh sách: tiêu đề 16px/600 mực, dòng sự kiện 14px `--text-2`, dòng meta 13px `--text-3`. Tiêu đề dòng trước đây 500.
- Tiêu đề mục trên nền trang (`.section__title`) lên 20px/600 (token `--fs-section`), tách khỏi tiêu đề thẻ 16px.
- Trong dòng meta, phần cần làm hoặc cần chú ý được bọc `<strong>`: mực, 600. Ví dụ "**6 đơn chờ bạn duyệt**, mới nhất ở trên", "Quỹ đi muộn… còn **38 phút**", "**4 hồ sơ cần bạn xử lý**". Vượt quỹ đi muộn dùng chữ đỏ `--rejected-text`, kèm chữ "Đã vượt".
- Dòng chưa xem không còn phân biệt bằng độ đậm (mọi tiêu đề đã 600); chấm đỏ cùng chữ ẩn "chưa xem" cho trình đọc màn hình vẫn giữ.

### Tin tức

- **[ĐX, 11/12/2026]** Thẻ bản tin mở bằng icon ↗ ở góc trên phải, cùng kiểu Trang chủ. Chip mục lục nằm trong khối thu gọn "Chuyên mục trong số này", mở ra thì xuống hàng, hiện đủ.
- **[ĐX, 11/12/2026]** Chuyên mục của một số gộp thành vài nhóm lớn (`src/lib/newsletter.js`). Nhóm lấy từ trường `group` của chuyên mục; không có thì lấy phần tiêu đề trước " · " hoặc " — ". Số W49 từ 11 chuyên mục còn 6 nhóm tên ngắn: Nổi bật, Mô hình, Hạ tầng, Chính sách, Ứng dụng, GitHub. Chủ đề gốc của từng bài hiện ở cuối bài đọc ("Mục … · chủ đề"). **[GĐ]** Tên nhóm do Claude đặt, chưa hỏi người soạn bản tin; trên Frappe cần thêm trường `group` cho chuyên mục hoặc quy tắc gộp ở bộ tách PDF.
- **[BC, người dùng 11/12/2026]** Chọn chip chuyên mục thì lọc luôn danh sách, không nhảy tới mục. Chip: Tất cả + các nhóm (`?muc=`), thay cho khối "Chuyên mục trong số này". "Tất cả" mở đầu bằng bài dẫn đầu, rồi mỗi nhóm 3 bài, nút "Xem cả n bài" chọn chip nhóm đó. Dòng meta: "33 bài trong 6 chuyên mục" hoặc "12 bài".
- **[BC, người dùng 11/12/2026]** Thẻ bấm được cả thẻ (thẻ bản tin ở Tin tức và Trang chủ) không có icon ↗ riêng. Nút ↗ chỉ còn ở đầu mục (`.section__go`) và ở thẻ phép năm, nơi nó là liên kết riêng.
- Bài đọc: chấm đầu dòng màu `--ink-block` (bỏ đỏ).
- **[ĐX, người dùng 11/12/2026: "layout tin tức quá basic, thiết kế lại để user có hứng thú đọc hơn"]** Bản tin không có ảnh, nên sức hút lấy từ chính nội dung, không thêm chữ hay số liệu mới:
  - **Trang Tin tức:** số mới nhất là khối mực: tên số, một dòng meta (tuần, khoảng ngày, số bài), tóm tắt 3 dòng, rồi "Trong số này" với 3 bài đầu. Mỗi bài trong đó là link riêng mở thẳng bài đọc; phần còn lại của thẻ mở số bản tin (stretched link). API tóm tắt bản tin có thêm `headlines` (id, tiêu đề, nguồn của 3 bài đầu), cả mock và `api.py`.
  - **Số bản tin:** tên số cỡ tiêu đề trang (28px); meta gom hai dòng (tuần · khoảng ngày · số bài, rồi đơn vị phát hành). Sau chip lọc, ở "Tất cả" có **bài dẫn đầu** (bài đầu của số) trong khối mực: tiêu đề lớn, "Điểm đáng chú ý" (hoặc ý đầu) 4 dòng, nguồn và ngày. Mỗi nhóm hiện 3 bài kế tiếp; mỗi bài có tiêu đề, **hai dòng trích** (ý đầu của bài) và nguồn · ngày. Bỏ nhãn chủ đề phía trên tiêu đề (craft floor của impeccable cấm eyebrow) và bỏ mũi tên ở dòng bài.
  - **Bài đọc:** tiêu đề, nguồn · ngày, rồi **"Điểm đáng chú ý" ngay dưới** (khối xám, chữ cỡ đọc, bỏ vạch màu bên trái). Sau nội dung: nút "Đọc bài gốc", dòng "Mục … · chủ đề" và "Bài n/33 của số này", thẻ mực **"Đọc tiếp"** (tiêu đề và nguồn bài kế), link nhỏ "Bài trước". Bài cuối: khối "Đây là bài cuối của số này" + "Về danh sách bài".
  - Mỗi màn chỉ một khối mực. Thẻ bài dùng mẫu stretched link: chỉ tiêu đề là link, vùng bấm phủ cả thẻ, vòng focus vẽ trên thẻ (Modern Web Guidance, mục card).
  - **[GĐ]** Chưa thử với người đọc thật. Cách kiểm chứng đề xuất: so số bài mở mỗi lượt vào bản tin trước và sau khi có đoạn trích và "Đọc tiếp".

- Các số cũ là thẻ xám.
- Không có ảnh minh họa hay nội dung bịa.
- **[BC]** Lỗi tràn ngang ở 375px với chữ 200% đã hết. Tiêu đề và tóm tắt dùng `overflow-wrap: anywhere`, và bỏ ô huy hiệu `W49` có chiều rộng cố định theo em.

### Đăng nhập

- **Tài khoản thử (14/12/2026):** nhóm theo cấp: Cấp nhân viên (Nhân viên), Cấp quản lý (Trưởng bộ phận, Ban Giám đốc), Phòng chức năng (Nhân sự – Kế toán). Tên vai trò đứng đầu dòng, dòng phụ là tên người (chữ mực) rồi việc chính. Bỏ tài khoản Kế toán riêng vì ở THG kế toán và Phòng Nhân sự là một. Thẻ "đăng nhập lần trước" của tài khoản thử đã bỏ thì tự xóa.

- **[BC]** Người dùng chốt ngày 11/12/2026: từ lần đăng nhập thứ hai chỉ hỏi mật khẩu. Máy lưu email và tên của lần đăng nhập thành công gần nhất (`localStorage` khóa `thg-last-user`, không lưu mật khẩu). Màn hiện thẻ tài khoản (chữ viết tắt, tên, email) với nút X "Đổi tài khoản"; con trỏ đặt sẵn ở ô mật khẩu. Bấm X thì xóa tài khoản đã nhớ, hiện lại ô email. Ô email vẫn nằm trong form (ẩn, `autocomplete="username"`) để trình quản lý mật khẩu điền đúng.
- **[BC]** Người dùng chốt ngày 11/12/2026: chỉ đăng nhập bằng email và mật khẩu Frappe HR. App nội bộ nên không có SSO hay đăng nhập qua dịch vụ ngoài.
- **[ĐX]** Bố cục theo ảnh `Inspire/38d24bb0…webp`: logo trên trái (cao 30px như Trang chủ), hình minh họa, tiêu đề và một câu ngắn, form, nút "Đăng nhập" bo tròn.
- **[ĐX, người dùng 11/12/2026: hình đường đồng mức "trông rất xấu"]** Thay bằng **mặt cắt địa tầng**: bốn lớp đất lượn nhẹ trải hết bề ngang, xám trung tính đậm dần theo độ sâu (`#f1f1f3` → `#cbcdd3`), ranh giới lớp là nét `--ink-block` mảnh (mặt đất đậm hơn), một lỗ khoan (chấm trên mặt đất, nét đứt cắm xuống, chấm nhỏ ở chỗ chuyển lớp). Mép dưới tan vào nền trắng. Không dùng đỏ. Hình sinh từ công thức cố định, `aria-hidden`. **[GĐ]** Chưa hỏi THG có muốn hình gợi nghề địa kỹ thuật không.

### Tuyển dụng: người cho ý kiến hồ sơ

- Form tin có ô "Trưởng bộ phận cho ý kiến hồ sơ". Để trống: tin từ đề nghị thì người gửi đề nghị cho ý kiến; tin Phòng Nhân sự tự tạo thì Phòng Nhân sự tự sàng lọc.
- Trang tin hiện người cho ý kiến cho Phòng Nhân sự; trưởng bộ phận được chọn thấy dòng "Hồ sơ ứng tuyển · n hồ sơ chờ ý kiến của bạn".

### Ô nhập có gợi ý (`SuggestInput.vue`)

- **[BC, người dùng 11/12/2026]** Gõ tự do, kèm danh sách gợi ý ngay dưới ô (trong luồng trang, không nổi đè, tên dài xuống dòng, dòng cao tối thiểu 48px). Lọc theo chữ đã gõ, tối đa 6 mục, ẩn khi chữ đã trùng một gợi ý. Giá trị không có trong gợi ý vẫn nhận như thường.
- Dùng ở: Thêm hồ sơ → Vị trí (gợi ý: tin đang đăng); Tin tuyển dụng → Tên vị trí (gợi ý: Designation trong Frappe HR).
- Chip lọc: lề ngang 12px (trước 16px) để bảy chip bản tin xếp 4 + 3 ở 360px.

### Tuyển dụng: ô Vị trí khi thêm hồ sơ

- **[BC, người dùng 11/12/2026]** Danh sách chọn tin bị tràn màn hình. Ô đổi thành "Vị trí": gõ tự do hoặc chọn gợi ý.
- Gợi ý (tối đa 6 tin đang đăng, lọc theo chữ đã gõ) nằm ngay dưới ô, trong luồng trang, không nổi đè. Tên dài xuống dòng; mỗi dòng cao tối thiểu 48px. Gợi ý chỉ hiện khi con trỏ ở trong ô hoặc trong danh sách, và ẩn khi chữ đã trùng một tin.
- Dòng gợi ý dưới ô nói hệ quả: trùng tin thì "Gắn với tin đang đăng. Trưởng bộ phận của tin sẽ cho ý kiến hồ sơ."; không trùng thì "Không có tin đang đăng cho vị trí này. Phòng Nhân sự tự sàng lọc hồ sơ."
- Không còn trạng thái rỗng "Chưa có tin nào đang đăng" chặn form; khi không có tin, form vẫn mở và chỉ không có gợi ý.

### Không để một chữ một dòng (11/12/2026)

Người dùng yêu cầu sau khi thấy ô "Chưa chấm công" vỡ thành ba dòng. Quy tắc áp cho cả app:

- **Hàng số liệu (`dl.stats`)**: nhãn và số không bao giờ xuống dòng. Bản thân `dl.stats` là container; số ô tự chọn bố cục theo bề rộng thật: 4 ô một hàng (≥ 30em), 2×2 (≥ 15em), hoặc xếp dọc nhãn trái, số phải khi chữ hệ thống to. Ô đầu mỗi hàng sát mép, không có vạch. Quản lý → Bộ phận → Hôm nay dùng bố cục này trong một thẻ nền `--surface`.
- **Thanh tab**: nhãn không xuống dòng. Khi chữ to tới mức "Trang chủ" không vừa 1/5 thanh (container `tabbar` < 20rem; đo: 360px từ 112.5%, 412px từ 125%), thanh chỉ hiện icon, icon phóng theo cỡ chữ (1.5rem), nhãn ẩn thị giác nhưng vẫn là tên truy cập. Tab đang chọn vẫn có viên nền đỏ nhạt.
- **Cụm ngắn không tách**: "Tháng 12/2026" (`fmtMonth`) và "18.000.000 đ/tháng" dùng khoảng trắng không ngắt; "hạn 15/12/2026" dùng lớp `.nowrap`. Khi không vừa, cả cụm xuống dòng.
- **Tiêu đề lịch chấm công**: khi chữ to, tên tháng lên hàng riêng, hai nút chuyển tháng xuống hàng dưới (container `cal` < 12rem).
- **Trình duyệt chưa có `text-wrap: pretty`** (Safari trước 26, Firefox): `@supports not (text-wrap: pretty)` dùng `balance` cho p, li, dt, dd, summary, `.item__line`, `.item__meta`, `.notice span`. Số và đơn vị đi liền bằng khoảng trắng không ngắt ("23 phút", "đủ công lúc 18:30", "Sáng 08:00–12:00"). (14/12/2026)
- **Được phép**: tiêu đề cỡ lớn có từ dài ("AI/LLM Intelligence Watch", "MLOps Engineer") và nhãn kỹ năng dài hơn cả dòng vẫn xuống dòng ở 200%, vì riêng một từ đã gần bằng bề ngang màn hình. Không thu nhỏ chữ của người dùng để tránh việc này.

### Chấm công nhiều người, sửa giờ, nhắc chấm công (11/12/2026)

Người dùng yêu cầu: nhắc khi quên chấm công (có rung), Phòng Nhân sự sửa được giờ của mọi người, có danh sách người đi muộn và chưa đủ giờ. Brief đã duyệt ngày 11/12/2026.

- **Danh sách chấm công (`AttendanceBoard.vue`)**:
  - Phòng Nhân sự: tab "Chấm công" trong Quản lý, toàn công ty, lọc theo bộ phận. Trưởng bộ phận: chip "Chấm công" trong Quản lý → Bộ phận, chỉ người báo cáo cho mình, không sửa được.
  - Đầu trang là bộ chọn ngày (T2–T6, không qua hôm nay). Hôm nay ghi "Hôm nay, 11/12/2026", ngày khác ghi đủ thứ.
  - Ngay dưới là một dòng tóm tắt in đậm phần cần xử lý, ví dụ "1 đi muộn · 2 chưa chấm công trên 13 người". Trước 9:00 có thêm câu "chưa tính là chưa chấm công".
  - Ba nhóm: Đi muộn, Chưa chấm công, Về sớm, thiếu giờ ra. Trạng thái chỉ ghi ở tiêu đề nhóm. Mỗi dòng ghi giờ, số phút và quỹ tháng còn lại. Người đủ giờ, đang làm hoặc nghỉ nằm trong một mục thu gọn.
  - Bên dưới là quỹ đi muộn của tháng: người dùng quỹ nhiều nhất lên đầu, hiện 5 người, có nút xem hết. Người vượt quỹ có chip "Hết quỹ" (vừa có chữ vừa có màu).
  - Không có ai cần để ý thì hiện câu bình thường, không dùng màu cảnh báo.
- **Xuất Excel (`AttendanceBoard.vue`, chỉ màn Chấm công công ty, 14/12/2026)**:
  - Một nút phụ `btn--secondary btn--block` có icon `FileXls`, cuối mục quỹ tháng: "Xuất Excel tháng 12/2026". Không dùng nút đỏ vì đây không phải thao tác chính của màn.
  - Dòng meta dưới nút nói phạm vi (toàn công ty hoặc bộ phận đang lọc, "tính đến hôm nay" nếu là tháng hiện tại) và hai sheet có gì.
  - Đang tạo: nút khóa, icon quay, chữ "Đang tạo file…". Xong: toast có tên file. Lỗi: hộp lỗi ngay dưới nút. Tháng không có ai đi muộn hay thiếu giờ thì không hiện nút.
  - File (`lib/xlsx.js`, `lib/attendanceExport.js`, sửa ngày 14/12/2026 theo góp ý "hiện rõ giờ phút, bảng khó hiểu"):
    - Đầu mỗi sheet: tiêu đề, phạm vi và hai câu giải thích quỹ (2 giờ/tháng, cộng chung đi muộn và về sớm; thiếu giờ ra chưa trừ quỹ). Dòng tiêu đề bảng cố định khi cuộn, có bộ lọc, cao hai dòng để nút lọc không che chữ.
    - Thời lượng hiện "41 phút" hoặc "10 giờ 55 phút" bằng định dạng số của Excel, nên vẫn cộng, sắp xếp được (đã thử SUM trên Excel 16).
    - Tổng hợp: STT, mã, họ tên, bộ phận, **Tình trạng** (Vượt quỹ chữ đỏ đậm, Trong quỹ, Chỉ thiếu giờ ra), số lần đi muộn, số lần về sớm, số ngày thiếu giờ ra, tổng thời gian muộn + sớm, quỹ còn lại, vượt quỹ. Bỏ cột chức danh và cột phút tách riêng.
    - Chi tiết: xếp theo người (cùng thứ tự sheet Tổng hợp) rồi theo ngày; cột **Vấn đề** ghi "Đi muộn", "Về sớm", "Thiếu giờ ra" bằng chữ; hôm nay chưa chấm ra ghi "chưa chấm ra", không tính thiếu giờ ra.
    - Cột số, ngày, giờ canh phải cả tiêu đề. Số 0 để trống. In ra A4 ngang, vừa một trang theo chiều ngang.
  - iPhone chạy app đã cài: mở bảng chia sẻ (Lưu vào Tệp, gửi Zalo…), vì app cài trên iOS không tải file bằng link được. Nơi khác tải về như thường.
- **Sửa giờ (`AdjustSheet.vue`, bottom sheet)**:
  - Phòng Nhân sự mở bằng cách bấm một dòng. Sheet có log máy, giờ vào (bắt buộc), giờ ra, lý do (bắt buộc, tối đa 280 ký tự).
  - Khung "Sau khi sửa" xem trước số phút muộn hoặc sớm và quỹ tháng trước và sau khi sửa.
  - Chỉ có một nút chính, "Lưu giờ đã sửa". Lỗi đưa focus về ô đầu tiên bị sai. Bản nháp được giữ theo người và ngày.
  - Dòng đã sửa có chip "Đã sửa". Log máy không bị đổi.
  - **Ô giờ gõ tay (`TimeInput.vue`, `lib/clock.js`, 14/12/2026)**: thay `<input type="time">`, vì ô đó hiện AM/PM theo ngôn ngữ máy và bắt chọn buổi. Ô là `type="text" inputmode="decimal"`. Ô nhận `830`, `0830`, `8:30`, `8.30`, `8,30`, `8h30`, `17:30` và cả đuôi sáng/chiều, am/pm.
    - Giờ từ 1 đến 6 được hiểu là buổi chiều.
    - Giờ ra so với giờ vào: không sau giờ vào thì cộng 12 (vào 08:00, ra `5:30` → 17:30; ra `7` → 19:00). 12 là 12 giờ trưa.
    - Khi rời ô, giá trị hiện lại dạng 24 giờ để Phòng Nhân sự thấy app đã hiểu thế nào. Phần "Sau khi sửa" cập nhật ngay khi gõ đủ (3–4 số hoặc có dấu phân cách).
    - Gõ sai (`8:75`, chữ) thì báo lỗi khi rời ô, không báo trong lúc gõ.
    - Hai form của nhân viên (Sửa giờ vào – ra, OT) vẫn dùng ô giờ có sẵn của máy. Chưa đổi.
- **Nhắc chấm công (`ReminderSetting.vue`, Cá nhân → Thông báo)**:
  - Một công tắc (`input type=checkbox switch`, `role=switch`). Màu đỏ khi bật, vì đây là trạng thái đang chọn. Có xử lý forced-colors.
  - Quyền thông báo chỉ được xin khi người dùng bật công tắc.
  - Dòng ghi chú đổi theo hoàn cảnh: công ty chưa bật, máy chặn thông báo, iPhone chưa cài app vào màn hình chính (có nút mở hướng dẫn cài), trình duyệt không hỗ trợ.
  - Bản minh họa có nút "Gửi thử một lần nhắc".
- **Rung**: thông báo đẩy dùng mẫu rung 200-100-200ms. Android rung theo cài đặt của máy. iOS không cho web tự chọn rung, máy tự quyết.
- **Thông báo**: thêm hai loại có icon riêng: nhắc (chuông reo) và đã sửa giờ (đồng hồ). Bấm vào sẽ mở Cá nhân → Chấm công.

## 5. Chuyển động

- Chỉ có đổi màu và nền khi rê chuột hoặc nhấn (150ms), cùng chuyển động sẵn có của sheet và toast.
- `prefers-reduced-motion` tắt các chuyển cảnh, gồm cả ô lịch.

### Quản lý → Nhân viên (Ban Giám đốc, 14/12/2026)

- **Danh sách** (`EmployeeAdminListView.vue`): ô tìm (icon kính lúp trong ô, nhãn hiện) và chọn bộ phận, xếp hai cột khi đủ rộng, một cột dưới 26em. Bộ lọc nằm trong URL (`q`, `bp`) nên quay lại vẫn giữ. Dòng meta "16 nhân viên đang làm việc" hoặc "3 trên 16 nhân viên khớp bộ lọc". Nhóm theo bộ phận, mỗi nhóm một `.group` hàng `.item`: avatar, tên, chức danh, dòng meta là vai trò. Ai cũng là Nhân viên nên người chỉ có vai trò đó không có dòng meta, người có vai trò khác nổi lên. Người chưa có User ghi "Chưa có tài khoản đăng nhập".
- **Chi tiết** (`EmployeeAdminView.vue`): thẻ đầu (avatar, tên, chức danh, bộ phận · mã), rồi ba mục: Vai trò trên app (công tắc từng vai trò, dòng phụ là mô tả hoặc lý do khóa), Bộ phận và người quản lý (hai `select` trong `form-card`), Quyền theo tính năng (công tắc từng quyền, dòng phụ là nguồn: "Có theo vai trò …", "Bật riêng cho người này", "Tắt riêng cho người này"; không có theo vai trò thì để trống). Bật vai trò Ban Giám đốc hiện `notice--info` "không bị chấm công".
- Công tắc dùng chung `.toggle-switch` (chuyển từ `ReminderSetting.vue` sang `base.css`; không đặt tên `.switch` vì `Segmented` ở Tin tức và Tuyển dụng đã dùng class đó để canh lề, trùng tên làm vỡ hai thanh chọn này). Cả dòng là vùng chạm vì nhãn gắn với công tắc.
- Thanh hành động chỉ hiện khi có thay đổi: "Hoàn tác" (phụ) và "Lưu thay đổi" (chính). Lưu mở sheet liệt kê thay đổi bằng kết quả ("Thêm vai trò Phòng Nhân sự", "Bật quyền …", "Quản lý trực tiếp: A → B", tên giữ một dòng) rồi mới ghi. Rời màn khi chưa lưu thì hỏi "Bỏ thay đổi chưa lưu?".

### Ban Giám đốc: chỉ quản lý (14/12/2026)

- Thanh tab bốn mục (Trang chủ, Quản lý, Tin tức, Cá nhân), không có Đơn từ. Trang chủ bắt đầu bằng Việc cần làm, không có thẻ phép, khối Chấm công hay danh sách đơn của mình. Cá nhân không có mục Thông báo (nhắc chấm công).

### Đề nghị tuyển dụng: bước Ban Giám đốc (14/12/2026)

- Chip trạng thái thêm "Chờ Ban Giám đốc duyệt"; đề nghị đang ở bước Phòng Nhân sự ghi "Chờ Phòng Nhân sự duyệt" ở chi tiết, "Chờ Phòng Nhân sự" ở danh sách của người không duyệt bước đó.
- Danh sách Tuyển dụng: đề nghị chờ chính người xem có mũi tên (và chấm nếu chưa xem); đề nghị ở bước khác có chip nói đang ở đâu.
- Timeline thêm "Phòng Nhân sự duyệt", "Ban Giám đốc duyệt", "Ban Giám đốc từ chối"; tên người duyệt không ngắt dòng.
- Ban Giám đốc chỉ có Từ chối và Duyệt, không có Tạm hoãn.

## 6. Việc cần chốt

1. **[ĐX]** Xanh than `#172337` cho thanh tab và mọi khối tối. Chỉ đổi thanh tab hay đổi cả các khối khác? Hiện đổi tất cả cho đồng bộ.
2. **[ĐX]** Chip lọc không ghi số (theo quy tắc không đặt `(n)` cạnh nhãn); số nằm ở dòng meta. Có muốn số trên chip không?
3. **[ĐX]** Lịch chấm công chỉ hiện T2–T6. THG có ngày làm thứ Bảy không?
4. **[GĐ]** Câu "Mỗi tháng làm việc chính thức cộng 1 ngày, tối đa 12 ngày/năm" trên Trang chủ lấy từ màn Số dư phép hiện có. Cần Phòng Nhân sự xác nhận câu chữ.
5. Có gộp file này vào `DESIGN.md` không?
