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
- **Hàng số liệu (`.stats`):** cột ngăn bằng đường mảnh, không đặt ô trắng lồng trong khối xám. Dùng ở Số dư phép, tổng hợp Chấm công theo kỳ lương (25 tháng trước – 24 tháng này); cùng kiểu với điểm ở màn Đánh giá.
- **Giờ chấm công:** **[BC, người dùng chốt 11/12/2026]** giờ máy chấm công ghi nhận dùng `.time` đậm 600: xanh `--approved-text` khi đúng giờ (`.time--ok`), đỏ `--rejected-text` khi vào muộn hoặc về sớm (`.time--off`). Giờ hệ thống tính ra dùng `.time--forecast` (xám `--text-3`, 500) kèm nhãn "Giờ ra dự kiến". Áp cho Trang chủ, chi tiết ngày trên lịch và danh sách ngày cần để ý. Chip trạng thái và câu "muộn n phút" nói cùng nghĩa nên không chỉ dựa vào màu.
- **Ghi chú đi muộn ở Trang chủ (người dùng chốt 29/12/2026):** còn quỹ thì không hiện. Đã vượt quỹ 2 giờ và hôm nay vào muộn thì hiện "Hôm nay đi muộn **12 phút**", số phút là của hôm nay. Ra sớm thì "Hôm nay về sớm **40 phút**"; cả hai thì "Hôm nay đi muộn **12 phút**, về sớm **40 phút**". Nhãn ngày trong Bảng công có cả hai thì ghi "Đi muộn, về sớm". Tổng vượt quỹ của kỳ xem ở Bảng công. Nhãn giờ hệ thống tính là "Giờ ra dự kiến", không ghi "Dự kiến đủ công" vì người vào muộn ra 18:30 vẫn thiếu giờ.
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
  5. Bản tin mới nhất.
  6. Vị trí đang tuyển, chỉ HR và trưởng bộ phận thấy.
- **Bỏ "Đơn của bạn đang chờ" (người dùng chốt 22/12/2026):** Trang chủ không còn danh sách đơn mình đã gửi và đang đợi người khác duyệt. Theo dõi ở tab Đơn từ, kết quả về Thông báo. "Việc cần làm" giữ cho mọi vai trò và chỉ gồm việc đang chờ chính người đăng nhập xử lý; số đếm tính theo trạng thái đơn/phiếu nên đọc thông báo rồi việc vẫn còn, xử lý xong mới mất. Hết việc thì ẩn cả mục. Dòng "Sắp nghỉ" trong thẻ phép chỉ lấy kỳ nghỉ đã duyệt gần nhất. DESIGN.md (mục Dòng danh sách) còn nhắc khối này, sửa khi gộp bản đề xuất.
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
  - **Bảng nhãn – giá trị (`.kv`, 28/12/2026):** nhãn bên trái, giá trị bên phải cùng dòng và canh phải, ở mọi màn kể cả trong form; giá trị dài xuống hàng trong cột của nó, không đẩy nhãn lên trên. Mỗi cặp nằm trong một `.kv__row` tự chia cột, nên nhãn dài ở dòng này không ép hẹp dòng khác. Lịch hẹn và địa điểm dùng `KvValue.vue`: mỗi thứ một dòng, chỉ ngắt sau dấu phẩy. Bảng số ngắn thêm `.kv--nums`. Chữ hệ thống phóng to thì nhãn nằm trên giá trị.
  - Chi tiết đơn: icon loại đơn tròn nền trắng như dòng đơn; bảng nội dung không còn khoảng trống dưới đáy (bỏ margin mặc định của `dl`).
- **Trạng thái:** trạng thái chung của cả mục chỉ nói một lần ở tiêu đề. Ví dụ mục chờ duyệt không gắn chip lên từng dòng.
- **[BC]** Không có nút duyệt hay từ chối nhanh. Người duyệt phải mở đơn.
- **Quản lý dạng menu (phương án C, người dùng chọn 14/12/2026):**
  - `/quan-ly` là danh sách hàng `.row` (icon, tên mục, dòng phụ, mũi tên): Duyệt đơn (trưởng bộ phận; Ban Giám đốc từ 28/12/2026, chỉ đơn của trưởng bộ phận), Bộ phận, Đánh giá (trưởng bộ phận), Chấm công công ty (Phòng Nhân sự), Tuyển dụng (cả hai). Thứ tự cố định.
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

- **Bỏ thẻ "Thông tin đơn" cuối form (người dùng chốt 23/12/2026).** Ngày đã thấy ở ô ngày; tạm ứng, phần không lương, trừ x1,5 khi báo muộn có thông báo riêng ngay dưới ô ngày; nút gửi ghi "Gửi 2 đơn nghỉ" khi kỳ nghỉ tách đơn. Không còn hiện trên form: tổng số ngày (đã bỏ cuối tuần, ngày lễ), ngày đi làm lại và người duyệt.
- **Lý do không bắt buộc với Nghỉ có giấy chứng nhận bệnh viện và Nghỉ thai sản (người dùng chốt 24/12/2026).** Ô Lý do vẫn hiện, không có dấu *, để trống vẫn gửi được; chi tiết đơn không hiện dòng Lý do khi trống. Giấy chứng nhận đã là bằng chứng, tên loại nghỉ đã nói lý do; tránh buộc nhân viên ghi bệnh tình mà người duyệt đều đọc được. Các loại khác (có phép, bù, tạm ứng, không lương, việc riêng có lương) vẫn bắt buộc.
- **Loại nghỉ chỉ nghỉ cả ngày (người dùng chốt 24/12/2026):** Nghỉ có giấy chứng nhận bệnh viện, Nghỉ thai sản, Nghỉ việc riêng có lương (hiếu, hỉ). Form ẩn ô Hình thức nghỉ và chỉ có Từ ngày → Đến hết ngày; đang chọn Nửa ngày mà đổi sang các loại này thì tự về Cả ngày. Server chặn đơn nửa ngày của ba loại này.
- **Nút trong popup xác nhận ghi "Xác nhận" (người dùng chốt 24/12/2026).** Popup mở từ một nút đã nói thao tác (Duyệt, Từ chối, Hủy đơn, Gỡ tin, Bỏ đơn đang soạn…) thì tiêu đề nói thao tác, nút chính hoặc nút đỏ chỉ ghi "Xác nhận"; có tác động ra ngoài thì ghi thêm ("Xác nhận và gửi email"). Nút phụ nói rõ lựa chọn còn lại (Giữ đơn, Soạn tiếp, Xem lại). Popup biểu mẫu mở từ một dòng (Sửa giờ chấm công, Báo sai ngày công, Bàn giao, Hẹn phỏng vấn, Sửa mục tiêu) giữ Lưu/Gửi; "Chuyển cho [người]" giữ vì nói người nhận. Popup duyệt nhiều đơn có tiêu đề "Duyệt n đơn"/"Từ chối n đơn".
- **Lịch ăn bảy cột (25/12/2026, người dùng chốt):** T2–CN, khe 4px, ô cao tối thiểu 60px. Cuối tuần chưa đăng ký: viền nét đứt nhạt và dấu cộng, chú giải "Đăng ký cuối tuần"; không dùng dấu X vì X là người dùng tự bỏ ăn. Đăng ký rồi thì giống ô Có ăn. Cuối tuần đã qua mà không đăng ký chỉ còn số ngày. Ở máy 360px ô rộng khoảng 41px, vùng chạm phủ thêm khe thành khoảng 44px: thấp hơn mốc 48px của dự án theo chiều ngang, đổi lại không cuộn ngang và giữ đủ bảy cột.
- **Phiếu ngày công bị báo sai (người dùng chốt 24/12/2026):** dưới đầu phiếu là Nội dung báo sai, rồi Chi tiết ngày nghỉ, cuối là Tổng hợp, để người đọc thấy ngay báo sai gì và đối chiếu với ngày nghỉ trước khi xem số tổng. Áp dụng cho cả Phòng Nhân sự và người báo sai. Phiếu chờ xác nhận và đã xác nhận cũng xếp Chi tiết ngày nghỉ trước Tổng hợp (người dùng chốt cùng ngày); trong Chi tiết ngày nghỉ, ngày mới nhất lên đầu (người dùng chốt 25/12/2026); khối Đã xác nhận ở cuối. **Đổi ngày 25/12/2026 (theo mẫu của người dùng):** Phòng Nhân sự có hai nút Từ chối (phụ) và Xác nhận (chính) ở thanh dưới; đầu phiếu của Phòng Nhân sự chỉ còn trạng thái, tên, kỳ lương và bộ phận. Sau khi xử lý, phiếu vẫn giữ Nội dung báo sai, ngay dưới là thẻ "Lý do từ chối" nếu bị từ chối, giống nhau ở cả hai tài khoản; khi nhân viên đã xác nhận thì hai khối này xuống cuối. Popup Báo sai ngày công của nhân viên chỉ có một ô "Nội dung" bắt buộc và nút "Gửi cho Phòng Nhân sự", bỏ nút điền sẵn "Sai số suất ăn"; đầu phiếu của nhân viên chỉ ghi khoảng ngày của kỳ, bỏ ngày phát hành. Sau khi gửi báo sai, phiếu của nhân viên không còn nút ở thanh dưới; Phòng Nhân sự xử lý xong thì chỉ còn một nút Xác nhận đúng rộng hết thanh (mỗi phiếu báo sai một lần); khối "Nội dung báo sai" (cùng tên với màn Phòng Nhân sự) chỉ có nội dung; phiếu lương chưa có thì không hiện khối trống; "Xem từng ngày" nằm dòng riêng dưới tiền ăn trưa. Lỗi "tính lại vẫn ra số cũ" hiện ngay trên hai nút, không dùng thông báo nhanh vì cần đọc kỹ.
- **Bỏ khối "Việc của bạn" / "Tiếp theo" đầu màn chi tiết (người dùng chốt 23/12/2026).** Khối lặp lại chip trạng thái và thanh nút cuối màn nên không thêm thông tin. Đã gỡ ở chi tiết đề nghị tuyển dụng và chi tiết đơn nghỉ việc; component `NextStep` bị xóa. Bước vừa xong vẫn xem ở Quá trình xử lý. Không thêm lại khối tóm tắt việc cần làm ở đầu màn chi tiết.
- **Form tin tuyển dụng: mục nội dung cố định (người dùng chốt 23/12/2026).** Theo trang careers của THG: Giới thiệu, Mô tả công việc *, Yêu cầu *, Điểm cộng, Quyền lợi, Cách ứng tuyển; Địa điểm làm việc lấy từ ô Địa điểm. Không thêm, xóa hay đổi tên mục. Không có dòng gợi ý dưới ô (người dùng bỏ 23/12/2026); xuống dòng thành gạch đầu dòng. Cách ứng tuyển điền sẵn theo tin gần nhất. Tin cũ có tên mục khác: "Trọng tâm công việc" vào Mô tả công việc, "Kỹ năng chính" vào Yêu cầu, mục lạ giữ nguyên khi lưu.
- **Thêm hồ sơ ứng tuyển gọn cho điện thoại (23/12/2026).** Hiện sẵn bốn mục bắt buộc: Vị trí ứng tuyển, CV (nút "Chọn CV"; có file thì hiện tên, dung lượng và nút X để bỏ, không có nút Đổi, người dùng chốt 28/12/2026; dùng chung `FileRow.vue` với giấy chứng nhận ở đơn nghỉ), Họ và tên, Email. Số điện thoại, Nguồn hồ sơ, Ghi chú nằm trong mục thu gọn "Thêm thông tin (không bắt buộc)" (details/summary). Nguồn không mặc định Email: "Chọn nguồn (không bắt buộc)", bỏ qua thì lưu Khác; chọn Người giới thiệu thì tên người giới thiệu bắt buộc. Lỗi trong mục thu gọn tự mở mục rồi focus ô lỗi. Nút gửi "Đang thêm…" trong lúc gửi.
- **Tiêu đề khối ngày nghỉ là "Thời gian nghỉ" (người dùng chốt 22/12/2026)**, thay cho "Kỳ nghỉ". Khớp nhãn "Thời gian" ở chi tiết đơn, không lẫn với kỳ lương, kỳ đánh giá. Khi bật lại nhiều kỳ trong một đơn (`FEATURES.leavePeriods`) mới ghi "Kỳ nghỉ 1", "Kỳ nghỉ 2". Nửa ngày: "Ngày nghỉ" (một ô), Buổi nghỉ ghi khung giờ dạng "08:00–12:00".
- **Ô giờ luôn 24 giờ (người dùng chốt 22/12/2026).** Mọi ô nhập giờ (Đơn OT: Từ giờ, Đến giờ; Đơn sửa giờ vào – ra; sheet sửa giờ của Phòng Nhân sự) dùng `TimeInput`, không dùng `<input type="time">` vì ô đó hiện AM/PM theo ngôn ngữ máy. Người dùng gõ số (1830, 18:30, 18h30), app hiện lại "18:30". Giờ ra/giờ kết thúc đoán buổi theo giờ bắt đầu ("9" sau 18:00 thành 21:00). Gõ không đọc được thì báo ngay khi rời ô: "Chưa hiểu giờ này. Gõ số như 830, 8:30 hoặc 17:30."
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
  - Mỗi kỳ có nhóm radio "Buổi nghỉ" bắt buộc, hai dòng xếp dọc: "Buổi sáng" và "Buổi chiều". Khung giờ (08:00–12:00, 13:30–18:00) ghi ngay dưới tên buổi.
  - Dùng dòng lựa chọn (`.option`) thay segmented, vì cần hai dòng chữ và vẫn đọc được khi phóng to.
  - "Trước khi gửi" liệt kê từng kỳ trên một dòng đủ nghĩa, ví dụ "Nghỉ buổi sáng · 15/12/2026 · 08:00–12:00 · 0,5 ngày".
  - Khung giờ dùng dấu nối chữ (U+2060) sau gạch nối và "0,5 ngày" dùng khoảng trắng không ngắt, để không tách cụm khi xuống dòng.

### Chấm công

- **Lịch Chấm công theo kỳ lương (30/12/2026, người dùng chốt):** Tháng 12/2026 là 25/11 – 24/12/2026, có dòng khoảng ngày dưới tên tháng; ô lịch chỉ ghi số ngày ("25", không ghi "25/11"), riêng mùng 1 kèm tháng ("1/12"), áp cho cả lịch Cơm trưa và hàng ngày của file Excel Quỹ cơm. Tên tháng luôn hai chữ số ("Tháng 01/2027"). Ô chọn kỳ ở Quản lý → Cơm trưa và Ngày công ghi kèm khoảng ngày: "Tháng 12/2026 (25/11 – 24/12)". Khối "Thông tin tháng" và "Ngày cần để ý" đổi theo kỳ đang xem trên lịch; quỹ đi muộn luôn là của kỳ đang chạy.
- **Lịch tháng đủ T2–CN** (đổi ngày 25/12/2026, người dùng chốt; trước đó chỉ T2–T6). Thứ Bảy tự ghi "Từ xa", Chủ nhật ghi "Nghỉ" với ô viền mảnh, nhẹ hơn ngày nghỉ phép. Có giờ chấm công cuối tuần thì ghi "Đi làm" và hiện giờ, không đánh giá muộn, sớm. Bảy cột ở 360px: ô rộng khoảng 41px, vùng chạm phủ thêm khe thành khoảng 45px; nhãn hai chữ ("Nghỉ chiều", "Đang làm") xuống hai dòng, không thu nhỏ chữ.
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
  - Lưới dùng khe 4px và lề 8px; "Nghỉ chiều" xuống hai dòng ở cỡ 11px (đổi ngày 25/12/2026 khi lịch thêm T7, CN).
  - Giờ vào – ra của ngày nghỉ nửa ngày đã duyệt dùng chữ mực thường, không tô xanh/đỏ, vì app không đánh giá giờ của buổi còn lại.
  - Chi tiết ngày và Trang chủ có khung ghi chú (`DayLeaveNote.vue`):
    - Khung thông tin: nghỉ nửa ngày đã duyệt; Attendance "Half Day" không có đơn.
    - Khung cảnh báo: đơn nghỉ đang chờ duyệt, ngày đó vẫn tính như ngày làm đủ.
  - "Ngày cần để ý" có thêm các ngày có đơn chờ duyệt hoặc ghi nửa ngày mà không có đơn, kèm một dòng giải thích.
  - Danh sách chấm công bộ phận: dòng nghỉ nửa ngày ghi "Nghỉ sáng 08:00–12:00 · Vào … · Ra …", không ghi số phút; đơn chờ duyệt thêm "đơn nghỉ … chờ duyệt"; thiếu giờ ra thêm "thiếu giờ ra".
- **Bớt chữ phụ (14/12/2026, người dùng yêu cầu):**
  - Bỏ: dòng "Vào muộn n phút · về sớm n phút" ở chi tiết ngày (số phút vẫn ở "Ngày cần để ý"); câu giải thích giờ làm dưới "30 ngày gần nhất"; câu giải thích quỹ (chỉ còn "Đã dùng X / 2 giờ"); câu "Mỗi người có 2 giờ…" ở quỹ đi muộn của bảng công; câu quy định tích lũy phép ở Trang chủ; gợi ý ô bàn giao; dòng "Nửa ngày, tính 0,5 ngày phép…" của kỳ nghỉ.
  - Khung ghi chú nghỉ nửa ngày còn một câu: "Nghỉ buổi chiều 13:30–18:00, đơn đã duyệt. Chưa tính đi muộn, về sớm."
  - Tiêu đề mục ngắn lại: "Chấm công", "Đơn chờ duyệt", "Quỹ đi muộn tháng 12/2026", "Những người còn lại", tab "Cần nhận xét", "Đã nhận", "Chờ Nhân sự duyệt", "Đã xử lý".
  - Trang chủ, mục Chấm công: icon mũi tên thay bằng link chữ "Bảng công" (`.section__link` sẵn có, vùng chạm 48px). Các mục khác của Trang chủ vẫn dùng nút mũi tên; cần chốt có đổi đồng loạt không.

### Cá nhân và Hồ sơ

Khối xám chứa avatar chữ cái cỡ vừa (56px ở cỡ chữ mặc định). Thẻ ở tab Cá nhân có ba dòng: tên, team (Department), mã nhân sự · chức vụ (người dùng chốt 29/12/2026). Chức vụ là cấp bậc: Ban Giám đốc, Trưởng bộ phận, còn lại là Nhân viên; trùng tên team thì bỏ. Màn Hồ sơ ghi tên, chức danh, bộ phận; mã nằm ở mục Công việc. Không dùng ảnh chân dung lớn.

### Đánh giá

Thứ tự trên màn (đổi ngày 14/12/2026, việc cần làm lên trước điểm):

1. Tên kỳ, mẫu đánh giá, khoảng thời gian và trạng thái kỳ, không đặt trong thẻ.
2. "Cần bạn làm": chỉ Tự đánh giá (khi kỳ mở và chưa làm). Không có việc thì bỏ cả mục.
3. "Điểm của bạn": ba điểm thành phần cạnh nhau. Điểm tổng chỉ hiện khi Frappe HR đã tính (`Appraisal.final_score`, server trả `finalScore`). App không tự lấy trung bình ba điểm vì công thức do kỳ đánh giá quyết định. Chưa có điểm tổng thì ghi một câu nói khi nào có.
4. Mục tiêu.
5. Nhận xét đã nhận: lời nhận xét đứng trước, điểm từng tiêu chí nằm trong bảng mở bằng "Điểm từng tiêu chí". Câu ẩn tên người nhận xét nói một lần ở đầu danh sách.

**Phiếu nhận xét cấp dưới chỉ ở Quản lý → Đánh giá (người dùng chốt 22/12/2026).** Màn Đánh giá ở Cá nhân là của riêng người đăng nhập: tự đánh giá, mục tiêu, điểm và nhận xét mình nhận. Phiếu chờ gửi và đã gửi nằm ở Quản lý → Đánh giá, nhóm "Cần nhận xét" và "Đã nhận xét". Người đã nghỉ việc mà mình đã gửi phiếu trong kỳ đang mở vẫn nằm ở "Đã nhận xét", dòng ghi "Đã nghỉ việc" và mở thẳng phiếu. Mỗi dòng người có hai dòng phụ: tình trạng của người đó ("Đã tự đánh giá · 2 mục tiêu", người đã nghỉ ghi "Đã nghỉ việc"), rồi việc của bạn ("Hạn 26/12/2026" hoặc "Điểm bạn chấm 4,0/5"); người dùng chốt 22/12/2026. Trang chủ → Việc cần làm mở thẳng nhóm "Cần nhận xét"; số phiếu chỉ đếm cấp dưới đang làm, cho khớp nhóm đó. Thông báo về phiếu: người nhận xét mở thẳng phiếu, người được đánh giá mở Đánh giá của tôi. Đọc thông báo chỉ đổi trạng thái đã đọc; gửi phiếu xong thông báo vẫn còn và mở lại phiếu đã gửi.

Form chấm sao (Tự đánh giá, Phiếu nhận xét):

- Tiêu chí chưa chấm không ghi "Chưa chấm" trên từng dòng. Chữ đó chỉ hiện (màu lỗi) sau khi bấm gửi mà còn thiếu. Số đã chấm nằm ở dòng tổng cuối.
- Mọi tiêu chí cùng trọng số thì ghi một lần dưới tiêu đề "Tiêu chí" ("Mỗi tiêu chí 10%"); trọng số khác nhau mới ghi trên từng dòng.
- Phần đang soạn giữ trong sessionStorage theo tài khoản và kỳ/phiếu, xóa khi lưu, gửi, bỏ hoặc đăng xuất. Mở lại thì có dòng "Đã mở lại phần bạn soạn dở". Rời màn khi còn nội dung chưa lưu thì hỏi "Bỏ phần đang soạn?".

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

- Form tin có ô "Trưởng bộ phận cho ý kiến hồ sơ". **Bắt buộc từ 25/12/2026**, không còn lựa chọn "Không cần ý kiến". Tin từ đề nghị chọn sẵn người gửi đề nghị; tin Phòng Nhân sự tự tạo thì phải chọn.
- Tin cũ hoặc hồ sơ không gắn tin chưa có ai: popup "Đạt vòng hồ sơ" có thêm ô chọn "Trưởng bộ phận cho ý kiến" (bắt buộc). Nút luôn ghi vai trò, "Chuyển cho trưởng bộ phận", không ghi tên người (người dùng chốt 25/12/2026); tên người nhận xem ở mục Thông tin và Quá trình xử lý.
- Trang tin hiện người cho ý kiến cho Phòng Nhân sự; trưởng bộ phận được chọn thấy dòng "Hồ sơ ứng tuyển · n hồ sơ chờ ý kiến của bạn".

### Ô nhập có gợi ý (`SuggestInput.vue`)

- **[BC, người dùng 11/12/2026]** Gõ tự do, kèm danh sách gợi ý ngay dưới ô (trong luồng trang, không nổi đè, tên dài xuống dòng, dòng cao tối thiểu 48px). Lọc theo chữ đã gõ, tối đa 6 mục, ẩn khi chữ đã trùng một gợi ý. Giá trị không có trong gợi ý vẫn nhận như thường.
- Dùng ở: Thêm hồ sơ → Vị trí (gợi ý: tin đang đăng); Tin tuyển dụng → Tên vị trí (gợi ý: Designation trong Frappe HR).
- Chip lọc: lề ngang 12px (trước 16px) để bảy chip bản tin xếp 4 + 3 ở 360px.

### Tuyển dụng: ô Vị trí khi thêm hồ sơ

- **[BC, người dùng 11/12/2026]** Danh sách chọn tin bị tràn màn hình. Ô đổi thành "Vị trí": gõ tự do hoặc chọn gợi ý.
- Gợi ý (tối đa 6 tin đang đăng, lọc theo chữ đã gõ) nằm ngay dưới ô, trong luồng trang, không nổi đè. Tên dài xuống dòng; mỗi dòng cao tối thiểu 48px. Gợi ý chỉ hiện khi con trỏ ở trong ô hoặc trong danh sách, và ẩn khi chữ đã trùng một tin.
- Dòng gợi ý dưới ô nói hệ quả: trùng tin thì "Gắn với tin đang đăng. Trưởng bộ phận của tin sẽ cho ý kiến hồ sơ."; không trùng thì "Không có tin đang đăng cho vị trí này. Phòng Nhân sự tự sàng lọc hồ sơ." (Đổi ngày 25/12/2026: không trùng thì Phòng Nhân sự chọn trưởng bộ phận khi sàng lọc; form hiện không còn dòng gợi ý này.)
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
  - Bên dưới là quỹ đi muộn của tháng: người dùng quỹ nhiều nhất lên đầu, hiện 5 người, có nút xem hết. Người vượt quỹ có chip "Hết quỹ" màu cam (`warning`), vì đỏ trong app là "Từ chối". Số lần muộn, về sớm luôn ở dòng riêng dưới số giờ, viết hoa chữ đầu. Tiêu đề mục này to hơn tiêu đề nhóm trong ngày (`section__title`), vì đây là số liệu cả kỳ (người dùng chốt 25/12/2026).
  - Bộ lọc bộ phận: "Tất cả bộ phận" luôn nằm đầu danh sách chọn. Trong `.select`, chỉ dòng nhắc `disabled` mới bị ẩn.
  - Không có ai cần để ý thì hiện câu bình thường, không dùng màu cảnh báo.
- **Xuất Excel (`AttendanceBoard.vue`, chỉ màn Chấm công công ty, 14/12/2026)**:
  - Nút ở góc phải AppBar (xem mục Xuất Excel bên dưới). Có dữ liệu là có nút, kể cả khi chưa ai đi muộn (đổi ngày 25/12/2026).
  - File (`lib/xlsx.js`, `lib/attendanceExport.js`, làm lại ngày 25/12/2026):
    - Đầu mỗi sheet: tiêu đề, bộ phận và khoảng ngày, rồi hai dòng chú giải màu (ô màu kèm chữ).
    - **Bảng chấm công:** mỗi người một dòng, mỗi ngày một ô, giờ vào ở trên, giờ ra ở dưới; tiêu đề ngày ghi "T4 / 25/11". Cố định dòng tiêu đề và ba cột STT, mã, tên khi cuộn. Xếp theo mã nhân viên.
    - Đỏ nhạt `#FFC7CE`: ngày đi muộn hoặc về sớm. Vàng `#FFE566`: mã, tên và ô Vượt quỹ của người vượt quỹ. Xám `#D9D9D9`: cuối tuần, ngày lễ, ngày trước khi vào làm. Màu luôn đi kèm chữ hoặc số (cột tổng hợp, cột Tình trạng).
    - Ô không có đủ giờ thì ghi chữ: "thiếu ra", "Chưa chấm", "Nghỉ phép", "Làm từ xa", "Nghỉ sáng", "Công tác", "Nghỉ lễ".
    - **Chi tiết:** mỗi người mỗi ngày một dòng, giờ là số của Excel nên lọc và tính được; chỉ tô đúng ô giờ vào (đi muộn) hoặc giờ ra (về sớm).
    - Thời lượng hiện "41 phút" hoặc "10 giờ 55 phút" bằng định dạng số, vẫn cộng được. In A4 ngang, vừa một trang theo chiều ngang.
  - iPhone chạy app đã cài: mở bảng chia sẻ (Lưu vào Tệp, gửi Zalo…), vì app cài trên iOS không tải file bằng link được. Nơi khác tải về như thường.
- **Duyệt đơn và chốt giờ (`AdjustSheet.vue`, bottom sheet)**:
  - Chỉ mở từ nút "Duyệt" ở chi tiết đơn sửa giờ. Thẻ ở Chấm công công ty chỉ hiện thông tin, không bấm được, không có mũi tên (người dùng chốt 25/12/2026).
  - Chỉ hiện thông tin, không có ô nhập (người dùng chốt 28/12/2026): người gửi và ngày; thẻ viền "Nhân viên đề nghị"; khối xám "Yêu cầu sửa" ghi giờ sẽ được lưu; rồi Giờ vào, Giờ ra, Lý do sửa trong ô nền `--interactive-hover`, chữ `--text-2`. Các ô này là `dl`, không phải input bị khóa.
  - Một nút chính, "Xác nhận". Đơn thiếu giờ vào thì nút tắt, kèm câu báo từ chối để nhân viên gửi lại.
  - Dòng đã sửa có chip "Đã sửa". Log máy không bị đổi.
  - **Ô giờ gõ tay (`TimeInput.vue`, `lib/clock.js`, 14/12/2026)**: thay `<input type="time">`, vì ô đó hiện AM/PM theo ngôn ngữ máy và bắt chọn buổi. Ô là `type="text" inputmode="decimal"`. Ô nhận `830`, `0830`, `8:30`, `8.30`, `8,30`, `8h30`, `17:30` và cả đuôi sáng/chiều, am/pm.
    - Giờ từ 1 đến 6 được hiểu là buổi chiều.
    - Giờ ra so với giờ vào: không sau giờ vào thì cộng 12 (vào 08:00, ra `5:30` → 17:30; ra `7` → 19:00). 12 là 12 giờ trưa.
    - Khi rời ô, giá trị hiện lại dạng 24 giờ để người nhập thấy app đã hiểu thế nào.
    - Gõ sai (`8:75`, chữ) thì báo lỗi khi rời ô, không báo trong lúc gõ.
    - Hai form của nhân viên (Sửa giờ vào – ra, OT) vẫn dùng ô giờ có sẵn của máy. Chưa đổi.
- **Nhắc chấm công (`ReminderSetting.vue`, Cá nhân → Thông báo)**:
  - Một công tắc (`input type=checkbox switch`, `role=switch`). Màu đỏ khi bật, vì đây là trạng thái đang chọn. Có xử lý forced-colors.
  - Quyền thông báo chỉ được xin khi người dùng bật công tắc.
  - Dòng ghi chú đổi theo hoàn cảnh: công ty chưa bật, máy chặn thông báo, iPhone chưa cài app vào màn hình chính (có nút mở hướng dẫn cài), trình duyệt không hỗ trợ.
  - Bản minh họa có nút "Gửi thử một lần nhắc".
- **Rung**: thông báo đẩy dùng mẫu rung 200-100-200ms. Android rung theo cài đặt của máy. iOS không cho web tự chọn rung, máy tự quyết.
- **Thông báo**: thêm hai loại có icon riêng: nhắc (chuông reo) và đã sửa giờ (đồng hồ). Bấm vào sẽ mở Cá nhân → Chấm công.
- **Dòng thông báo cao bằng nhau (người dùng chốt 29/12/2026):** phần chữ cao đúng hai dòng, dưới là thời gian. Tiêu đề một dòng thì có thêm một dòng nội dung; tiêu đề dài chiếm cả hai dòng thì không hiện nội dung. Chữ hệ thống rất to thì thôi giới hạn.

## 5. Chuyển động

- Chỉ có đổi màu và nền khi rê chuột hoặc nhấn (150ms), cùng chuyển động sẵn có của sheet và toast.
- `prefers-reduced-motion` tắt các chuyển cảnh, gồm cả ô lịch.

### Quản lý → Nhân viên (Ban Giám đốc, 14/12/2026)

- **Danh sách** (`EmployeeAdminListView.vue`): ô tìm (icon kính lúp trong ô, nhãn hiện) và chọn bộ phận, xếp hai cột khi đủ rộng, một cột dưới 26em. Bộ lọc nằm trong URL (`q`, `bp`) nên quay lại vẫn giữ. Dòng meta "16 nhân viên đang làm việc" hoặc "3 trên 16 nhân viên khớp bộ lọc". Nhóm theo bộ phận, mỗi nhóm một `.group` hàng `.item`: avatar, tên, chức danh, dòng meta là vai trò. Ai cũng là Nhân viên nên người chỉ có vai trò đó không có dòng meta, người có vai trò khác nổi lên. Người chưa có User ghi "Chưa có tài khoản đăng nhập".
- **Chi tiết** (`EmployeeAdminView.vue`): thẻ đầu (avatar, tên, chức danh, bộ phận · mã, dòng "Vai trò: …" chỉ để xem vì vai trò gán trong Frappe Desk, người dùng chốt 29/12/2026), rồi hai mục: Bộ phận và người quản lý (hai `select` trong `form-card`, không có tiêu đề mục vì lặp lại nhãn ô, người dùng chốt 29/12/2026), Quyền theo tính năng (công tắc từng quyền, dòng phụ là nguồn: "Có theo vai trò …", "Bật riêng cho người này", "Tắt riêng cho người này"; không có theo vai trò thì để trống).
- Công tắc dùng chung `.toggle-switch` (chuyển từ `ReminderSetting.vue` sang `base.css`; không đặt tên `.switch` vì `Segmented` ở Tin tức và Tuyển dụng đã dùng class đó để canh lề, trùng tên làm vỡ hai thanh chọn này). Cả dòng là vùng chạm vì nhãn gắn với công tắc.
- Thanh hành động chỉ hiện khi có thay đổi: "Hoàn tác" (phụ) và "Lưu thay đổi" (chính). Lưu mở sheet liệt kê thay đổi bằng kết quả ("Bật quyền …", "Quản lý trực tiếp: A → B", tên giữ một dòng) rồi mới ghi. Rời màn khi chưa lưu thì hỏi "Bỏ thay đổi chưa lưu?".

### Ban Giám đốc: chỉ quản lý (14/12/2026)

- Thanh tab bốn mục (Trang chủ, Quản lý, Tin tức, Cá nhân), không có Đơn từ. Quản lý có ba mục: Duyệt đơn (chỉ đơn của trưởng bộ phận, 28/12/2026), Tuyển dụng, Nhân viên. Trang chủ bắt đầu bằng Việc cần làm, không có thẻ phép, khối Chấm công hay danh sách đơn của mình. Cá nhân không có mục Thông báo (nhắc chấm công).

### Đề nghị tuyển dụng: bước Ban Giám đốc (14/12/2026)

> **Đổi lại ngày 24/12/2026:** Ban Giám đốc là người duyệt duy nhất, chỉ có Từ chối và Duyệt, không có Tạm hoãn (chip "Chờ Ban Giám đốc duyệt", Timeline "Ban Giám đốc duyệt · tên" rồi "Chờ đăng tin tuyển dụng"); Phòng Nhân sự không duyệt, chỉ đăng tin và đánh dấu đã tuyển đủ. **Đã bỏ ngày 23/12/2026.** Ban Giám đốc không duyệt đề nghị; Phòng Nhân sự duyệt xong thì chip ghi "Đã duyệt, chưa đăng tin", Timeline ghi "Phòng Nhân sự duyệt · tên" rồi "Chờ đăng tin tuyển dụng". Nhãn "Ban Giám đốc duyệt / từ chối" chỉ còn để đọc lịch sử đề nghị cũ. Phần dưới giữ làm lịch sử. Thanh dưới mỗi lúc một nút (theo Figma, người dùng chốt 23/12/2026): đã duyệt chưa đăng tin chỉ có "Đăng tin tuyển dụng"; đã đăng tin mới có "Đã tuyển đủ".

- Chip trạng thái thêm "Chờ Ban Giám đốc duyệt"; đề nghị đang ở bước Phòng Nhân sự ghi "Chờ Phòng Nhân sự duyệt" ở chi tiết, "Chờ Phòng Nhân sự" ở danh sách của người không duyệt bước đó.
- Danh sách Tuyển dụng: đề nghị chờ chính người xem có mũi tên (và chấm nếu chưa xem); đề nghị ở bước khác có chip nói đang ở đâu.
- Timeline thêm "Phòng Nhân sự duyệt", "Ban Giám đốc duyệt", "Ban Giám đốc từ chối"; tên người duyệt không ngắt dòng.
- Ban Giám đốc chỉ có Từ chối và Duyệt, không có Tạm hoãn.

### Khối bản tin: nền giấy, dải đỏ (14/12/2026)

Người dùng thấy khối bản tin xanh than trùng màu thanh tab và chưa nổi. Chốt phương án "nền giấy, dải đỏ":

- Token `--news-paper #f2f1ef` (màu `--brand-paper` của thehegeo.com), `--news-paper-hover #efeeeb`, `--news-paper-pressed #ebe9e5`, `--news-rule` = đỏ thương hiệu. Class chung `.news-card` trong `base.css`: nền giấy, dải đỏ 4px cạnh trên (bóng trong, đi theo bo góc), viền mảnh.
- Áp cho: số mới nhất ở Tin tức (gồm "Trong số này"), bài dẫn đầu ở trang số bản tin, thẻ "Bản tin mới nhất" ở Trang chủ. Chữ dùng màu chữ thường (`--ink`, `--text-2`, `--text-3`), không còn nhóm `--on-ink-*`.
- Tương phản trên nền giấy: chữ chính 15.7:1, chữ phụ 9.25:1, meta 4.88:1 (4.54:1 khi nhấn).
- Dải đỏ là nhận diện của bản tin, không bấm được. Ngoại lệ có chủ đích của quy tắc "đỏ chỉ cho nút chính, mục đang chọn, chấm báo".
- Xanh than giờ dùng cho thanh tab, toast, ô ngày đang chọn ở lịch chấm công và khối phép năm ở Trang chủ (Trang chủ giữ nguyên theo yêu cầu).

### Thanh chọn kiểu ứng dụng thay chip lọc (14/12/2026)

Góp ý của người dùng: hàng chip xếp nhiều hàng và màn chia nhóm kiểu "Xem cả N" hợp web, không hợp app iOS/Android. Quy ước mới:

- Màn có **một tầng** chọn nhóm dùng `Segmented` ở đầu (segmented control của iOS, segmented buttons của Material 3; một kiểu chung cho hai nền tảng), tối đa 3 phần, nhãn ngắn để vừa một hàng ở 360px. Chữ phóng to thì thanh xuống hai hàng, không cuộn ngang. Đổi phần dùng `router.replace` nên Back về màn trước, không đi qua từng phần.
- Danh sách dài vẽ 20 dòng, cuộn gần cuối tự vẽ thêm (`useProgressiveList`, IntersectionObserver). Không có nút "Xem thêm" trừ khi trình duyệt thiếu IntersectionObserver.
- Đã áp: Đơn từ (Tất cả, Chờ duyệt, Đã xử lý), Duyệt đơn (Chờ bạn duyệt, Đã xử lý), Bộ phận (Chấm công, Phép năm), Đánh giá của nhóm (Cần nhận xét, Đã nhận xét, Chưa vào kỳ), Đánh giá của bạn (Mục tiêu, Nhận xét, Phiếu đã gửi), Nghỉ việc.
- Giữ chip: Tuyển dụng (đã có thanh Đề nghị/Hồ sơ ở trên, chồng hai segmented không phải mẫu của iOS/Android), danh sách hồ sơ ứng tuyển, chuyên mục bản tin (7 chuyên mục, là bộ lọc nội dung chứ không phải trạng thái).
- **Bộ phận:** bỏ phần "Hôm nay" vì trùng Chấm công (Chấm công mở sẵn hôm nay, có ngày trước/sau và quỹ đi muộn tháng). Khối số Có mặt/Làm từ xa/Nghỉ phép/Chưa chấm công thay bằng dòng tóm tắt dưới "Những người còn lại" ("2 có mặt · 1 làm từ xa · 1 nghỉ phép"); người chưa chấm công đã có nhóm riêng ở trên. "Quỹ phép năm" đổi nhãn thành "Phép năm".
- **Phép năm của bộ phận (người dùng chốt 29/12/2026):** chỉ có Đã dùng và Còn lại, không có phần Chờ duyệt. Còn lại = số được cấp trừ đơn đã duyệt, như `remaining_leaves` của Frappe.
- **Thanh tab:** chữ phóng to thì nhãn xuống hai dòng, không ẩn nhãn (trước đây chỉ còn icon).

### Gọn thông tin (14/12/2026)

- "Quá trình xử lý" ở chi tiết đơn, đề nghị tuyển dụng, hồ sơ ứng tuyển và đơn nghỉ việc luôn hiện đủ mọi bước, không thu gọn (người dùng chốt 25/12/2026, thay cách chỉ hiện 3 bước cuối kèm nút "Xem N bước trước").
- **Quá trình xử lý dùng chung (người dùng chốt 22/12/2026):** bốn màn trên dùng một component `ProcessTimeline.vue`, thay cho bốn bản CSS chép riêng đã lệch nhau (đơn từ có icon trong vòng tròn 24px, ba màn kia chấm 12px). Quy tắc:
  - Mỗi bước là chấm 12px theo màu trạng thái (`info`, `approved`, `rejected`, `hold`, `neutral`), **không icon**: nhãn bước đã nói việc gì xảy ra, và icon dễ bị dùng chung cho hai việc khác nhau.
  - Bước đang chờ: vòng rỗng viền 2px màu `pending-text`, tên bước màu chờ, tên người màu `ink` (28/12/2026), không có thời gian, luôn ở cuối. Bước chưa tới (đơn nghỉ việc): vòng viền `hairline`, chữ `text-2` đậm 400.
  - Tên bước đậm 500 cỡ chữ thường; tên người ở dòng riêng ngay dưới, cùng cỡ và độ đậm, không có dấu "·" (người dùng chốt 25/12/2026); ghi chú trong khối `surface-2`, không thêm ngoặc kép.
  - Đường nối 2px `hairline` từ chấm xuống bước sau. Danh sách có `role="list"` (Safari bỏ ngữ nghĩa của `<ol>` khi `list-style: none`).
  - Chế độ tương phản cao: chấm đặc và đường nối màu `CanvasText`, vòng rỗng vẽ bằng `border` (không dùng `box-shadow`, vốn bị xóa ở chế độ này).
  - Figma: component **Timeline step** (plugin `figma/code.js`) có cùng 7 trạng thái.
- **Một cách ghi cho mọi quá trình xử lý (người dùng chốt 25/12/2026).** Áp cho đề nghị tuyển dụng, hồ sơ ứng tuyển, đơn nghỉ việc và đơn từ:
  - Bước đã xong: "<Vai trò> <việc>", tên người ở dòng dưới, ví dụ "Ban Giám đốc duyệt", "Phòng Nhân sự đăng tin". Bước đang chờ: "Chờ <vai trò> <việc>", ví dụ "Chờ Ban Giám đốc duyệt".
  - Đơn từ ghi như trên (người dùng chốt 28/12/2026, thay cách ghi "Duyệt đơn", "Chờ duyệt" không có vai trò): "Gửi đơn", "Chờ trưởng bộ phận duyệt", "Trưởng bộ phận duyệt", "Trưởng bộ phận từ chối", "Hủy đơn". Người duyệt có vai trò Ban Giám đốc thì thay bằng "Ban Giám đốc"; đơn sửa giờ là "Phòng Nhân sự". Vai trò do server trả (`approverRole`), nhãn lấy từ `lib/requests.js`. Chip đầu màn vẫn là "Chờ duyệt".
  - **Tên người ở bước đang chờ (áp dụng thử từ 28/12/2026), giống nhau với mọi tài khoản, không đổi theo người xem:** việc của cả phòng (Phòng Nhân sự, Ban Giám đốc) chỉ ghi vai trò; việc của đích danh một người (người duyệt đơn, trưởng bộ phận) ghi thêm tên ở dòng dưới. Bước đã xong luôn ghi tên người làm.
  - Chip đầu màn và bước đang chờ dùng cùng một câu, lấy từ một nơi trong code (`lib/requisitions.js`, `lib/applicants.js`, `lib/resignation.js`). Không gõ lại nhãn trong màn.
  - Danh sách Đề nghị và Hồ sơ chia nhóm giống nhau cho mọi vai trò: Việc của bạn, Đang xét (việc ở người khác, dòng phụ ghi bước đang chờ), nhóm lưu trữ mở bằng link. Việc còn người phải làm không nằm ở Đã xử lý.
  - **Luồng tuyển dụng (đề nghị và hồ sơ) không có ghi chú** ở popup nào và ở bước nào của Quá trình xử lý, với mọi vai trò (người dùng chốt 25/12/2026). Popup chỉ có tên và nút xác nhận; popup gửi thư có thêm bức thư. Khối ghi chú của `ProcessTimeline` chỉ còn dùng cho đơn từ và đơn nghỉ việc.
  - Bước đầu của mọi hồ sơ ứng tuyển là "Phòng Nhân sự thêm hồ sơ", không còn "Ứng viên nộp hồ sơ" (người dùng chốt 25/12/2026). Hồ sơ từ website không ghi tên người.
  - Hồ sơ ứng tuyển: trưởng bộ phận có hai nút Chưa phù hợp / Phù hợp, Ban Giám đốc có Từ chối / Duyệt. Bấm nút mở popup xác nhận, không có ô ghi chú hay nhận xét (người dùng chốt 25/12/2026). Ý kiến xem ở Quá trình xử lý và nhãn trong danh sách, không có khối riêng.
  - Nút của Ban Giám đốc luôn là Từ chối / Duyệt, cho cả đề nghị và hồ sơ. Sau quyết định đó, Phòng Nhân sự chỉ thấy một nút: Mời phỏng vấn nếu được duyệt, Từ chối nếu bị từ chối. Trong danh sách, hai loại này có nhãn theo kết quả: "Đã duyệt" (xanh lá), "Từ chối" (đỏ); dòng phụ ghi việc cần làm ("Chờ mời phỏng vấn", "Chờ gửi thư từ chối"). Hồ sơ chờ sàng lọc giữ nhãn xanh dương. Popup Mời phỏng vấn và Từ chối của Phòng Nhân sự không có ô ghi chú, vì lý do đã có ở các bước trước (người dùng chốt 25/12/2026); popup Từ chối mở sẵn thư để đọc trước khi gửi.
  - Đề nghị, tin, hồ sơ nối nhau hai chiều: đề nghị và hồ sơ có nút "Xem tin tuyển dụng", tin có dòng "Đề nghị tuyển dụng" và "Hồ sơ ứng tuyển".
- Hồ sơ ứng tuyển: bỏ dòng Vị trí và Ngày nộp ở khối Thông tin vì thẻ đầu trang đã có.
- Danh sách đơn: đơn nghỉ nửa ngày ghi "Buổi sáng · 18/12/2026 · 0,5 ngày", không lặp khung giờ của buổi; khung giờ vẫn có ở chi tiết đơn.
- Chấm công cá nhân, "Ngày cần để ý": một dòng nói đúng vấn đề và giờ liên quan ("Ra 12:05, sớm 5 giờ 45 phút"), không lặp đủ giờ vào – ra đã có ở chi tiết ngày. Thời lượng ghi giờ và phút.
- Tuyển dụng: nhóm đề nghị đang mở đổi tên "Đang xét duyệt" vì có cả đề nghị tạm hoãn và đề nghị ở bước người khác; đề nghị chờ chính người xem lên đầu.
- Nghỉ việc (Quản lý), đổi lại ngày 14/12/2026 theo góp ý "kiểu chia nhóm hợp web, không hợp app iOS/Android": thanh chọn `Segmented` ở đầu màn (segmented control của iOS, segmented buttons của Material 3, dùng chung một kiểu cho hai nền tảng), một danh sách mỗi lúc, tự vẽ thêm 20 đơn khi cuộn gần cuối (IntersectionObserver). Ba phần: **Cần duyệt** (chấm đỏ khi có đơn chờ), **Đang xử lý** (chờ người khác duyệt hoặc đã duyệt còn bàn giao; mỗi dòng có chip "Chờ …" hoặc "Đang bàn giao"), **Đã kết thúc** (bàn giao xong, từ chối, đã rút; chip trên từng dòng). Kế toán chỉ có Đang bàn giao và Đã kết thúc. Đổi phần dùng `router.replace`, nên Back luôn về Quản lý. Mặc định mở Cần duyệt khi có đơn chờ, không thì Đang xử lý.
- Bản tin, xem "Tất cả": mỗi bài chỉ còn tiêu đề và nguồn; đoạn trích hiện khi chọn một chuyên mục. Bài dẫn đầu trích tối đa 3 dòng. Không nhắc lại tổng số bài dưới hàng chip.
- Form nghỉ phép: rút gọn ba thông báo nghỉ đột xuất/báo muộn/gửi sau khi nghỉ, giữ hạn 08:00, hệ số x1,5 và số ngày bị trừ.

### Thao tác tạo mới lên thanh trên cùng (14/12/2026)

Góp ý của người dùng về phần đầu màn Tuyển dụng: một màn có hai thanh chọn, một nút đỏ to và chấm đỏ trên phần đang mở thì rối mắt. Quy ước:

- Thao tác **tạo mới không làm hằng ngày** đặt ở góc phải AppBar (`.bar-action`): nút tròn 48px **chỉ có icon**, nền đỏ THG `--brand-red`, icon trắng 24px (6.16:1), không dùng nút đỏ cả hàng trong trang. Đổi theo góp ý ngày 14/12/2026 (trước đó là viên thuốc trắng xám có chữ). Vì không có chữ, `aria-label` và `title` nói đủ việc ("Thêm hồ sơ ứng tuyển", "Đề nghị tuyển dụng mới", "Đăng bản tin từ PDF", "Tạo tin tuyển dụng"). Đây là nút chính duy nhất của các màn này.
- Đã áp: Tuyển dụng → Hồ sơ ứng tuyển (+, Phòng Nhân sự), Tuyển dụng → Đề nghị tuyển dụng (+, trưởng bộ phận), Tin tức → Bản tin (icon tải file lên, Phòng Nhân sự), Tin tức → Tuyển dụng (+, Phòng Nhân sự). Nút đổi theo phần đang xem; người không có quyền không thấy nút. Thông báo khi danh sách trống chỉ tới "nút + ở góc trên".
- **Xuất Excel** ở Chấm công công ty lên góc phải AppBar: cùng kiểu nút tròn, icon file XLS, nền xanh Excel `--excel-green #107c41` (chữ trắng 5.3:1), chỉ dùng cho nút này. Tên nút nêu tháng và phạm vi ("Tải Excel chấm công tháng 12/2026, toàn công ty, tính đến hôm nay"). Đang tạo file thì icon đổi thành vòng quay và nút khóa; lỗi hiện ở đầu bảng chấm công. Nút hiện khi kỳ có dữ liệu nhân viên (đổi ngày 25/12/2026).
- Nút icon xám ở thanh trên giữ nguyên vì không phải thao tác tạo: chuông thông báo (Trang chủ), đọc hết (Thông báo), sửa và gỡ tin (chi tiết tin tuyển dụng). Tô đỏ các nút này sẽ có hai nút chính trên một màn, và nút gỡ tin đỏ dễ đọc như cảnh báo.
- Giữ nút trong trang: "Tạo đơn mới" ở Đơn từ và "Tạo đơn nghỉ phép" ở Trang chủ (việc chính hằng ngày), cùng các nút quyết định ở chi tiết đơn (Duyệt, Gửi ý kiến, Lưu).
- Thanh chọn và chip không hiện chấm cảnh báo trên phần đang mở, vì nội dung cần xử lý đã nằm ngay bên dưới. Chấm vẫn hiện trên phần chưa mở (`Segmented`, `FilterChips`).
- **(Thay ngày 25/12/2026 bằng Việc của bạn / Đang xét / Lịch PV.)** Hồ sơ ứng tuyển của Phòng Nhân sự gộp từ 4 nhóm còn 3 để vừa một hàng ở 360px: **Cần xử lý** (hồ sơ mới, tạm giữ, hồ sơ trưởng bộ phận đã cho ý kiến; ý kiến xếp trước, chip ghi ý kiến), **Chờ ý kiến**, **Đã xử lý**.

### Thẻ phép năm ở Trang chủ bấm được cả thẻ (14/12/2026)

- Bấm vào bất kỳ đâu trên thẻ mở **Số dư phép** (cùng đích với nút mũi tên). Link mũi tên phủ cả thẻ bằng `::after`; nút "Tạo đơn nghỉ phép" nằm trên lớp phủ nên vẫn mở form như cũ.
- Hover và nhấn đổi nền thẻ sang `--ink-block-hover` / `--ink-block-pressed` (chữ phụ `--on-ink-2` trên nền nhấn vẫn đạt khoảng 5.4:1). Focus bàn phím vẽ viền đỏ quanh cả thẻ. Thứ tự Tab giữ nguyên: mũi tên, rồi nút Tạo đơn.
- Trình đọc màn hình vẫn đọc tên link "Xem số dư các loại nghỉ", không đọc lại cả nội dung thẻ.

### Bỏ trùng và trang Đánh giá (14/12/2026)

- Hồ sơ nhân viên: mục Công việc bỏ Chức danh và Bộ phận vì đầu màn đã có.
- Lương: bỏ câu "Các phiếu đã gửi qua email cho bạn" ở đầu danh sách; mỗi phiếu vẫn ghi "Gửi email dd/mm/yyyy". Câu giải thích chỉ còn ở trạng thái rỗng.
- Bảng công bộ phận/công ty: ngày không ai bất thường chỉ còn một câu có dấu tích ("Không ai đi muộn, vắng không phép hay thiếu giờ ra trong N người."); dòng tóm tắt phía trên không nhắc lại.
- Đề nghị tuyển dụng, ô Mức lương: gợi ý rút còn "Có thể để trống."; đơn vị "đ/tháng" vẫn hiện cạnh ô, và trình đọc màn hình đọc "Đơn vị: đồng mỗi tháng" qua phần mô tả của ô.
- Form nghỉ phép, "Trước khi gửi": một kỳ thì dòng kỳ chỉ ghi khoảng ngày (số ngày nằm ở Tổng cộng); nhiều kỳ thì mỗi dòng giữ số ngày. Tổng cộng, Trừ phép năm, tạm ứng, không lương giữ nguyên.
- **Trang Đánh giá:** tên kỳ đứng đầu, dưới là một dòng "Đang mở · 05/10/2026 – 03/01/2027" (trạng thái bằng chữ đậm, không dùng chip màu), rồi tên mẫu đánh giá. Thanh chọn Mục tiêu/Nhận xét cách nội dung 12px. Ô điểm chưa có chỉ hiện "—", không kèm "/5"; ghi chú dưới điểm ngắn để không xuống dòng. Dòng Tự đánh giá dùng cùng khung avatar với các dòng nhận xét để tên thẳng cột.

**Đề xuất chưa làm, chờ chốt:** rút thẻ phép ở Trang chủ (chuyển biểu đồ và Đã nghỉ/Chờ duyệt/Nghỉ bù sang Số dư phép); thu gọn phần Quyền tùy chỉnh; gom nhóm "Chưa có trên app" ở Lương thành một dòng; ẩn tên kỳ trên phiếu nhận xét khi trùng kỳ ở đầu màn.

### Giao diện tối (14/12/2026)

Người dùng gửi trang tham chiếu tối (yoin-fragrance.netlify.app) và yêu cầu "dark theme như này nhưng 10% là màu brand". Đã đo bằng computed style: nền `#121212`, khối `#1a1a1a`, chân trang `#0c0c0c`, chữ `#eae8e6`, chữ phụ `#c5c3c0`, chữ mờ `#8e8c89`, viền là màu chữ ở 10%, một màu nhấn vàng đồng `#b88d5c` dùng rất ít. Chỉ lấy bảng màu. Không lấy font Outfit 200, chữ serif hay nhãn in hoa giãn chữ của trang đó: app nghiệp vụ giữ Manrope và thang chữ hiện có.

- **Người dùng chốt:** mặc định theo cài đặt sáng/tối của máy. Cá nhân → Giao diện có ba lựa chọn: Theo máy, Sáng, Tối. Lựa chọn lưu trên máy (`localStorage`), không theo tài khoản.
- **60–30–10:** nền và khối xám gần đen chiếm khoảng 60%, chữ trắng ngả ấm và viền khoảng 30%. Đỏ THG thay chỗ màu vàng đồng, khoảng 10%, và chỉ ở các vai trò đã có: nút chính, mục đang chọn (tab, chip, segmented), chấm báo, dải bản tin, vòng focus, dấu * bắt buộc, link.
- **Đỏ trên nền tối (người dùng chốt):** nền nút giữ `#c1152b` (chữ trắng 6,16:1). Chữ, icon, chấm và nét đỏ không nằm trên nền đỏ dùng `#ff5c70`, là đỏ THG làm sáng lên (6,26:1 trên nền, 5,25:1 trên khối lồng). Token mới `--brand-red-ui` cho các nét này: sáng `#c1152b`, tối `#ff5c70`. `#c1152b` trên `#1a1a1a` chỉ đạt 2,83:1, không đủ cho vòng focus hay chấm báo.
- **Khối nhấn** (thanh tab, thẻ phép năm, toast): trên nền tối là một bậc xám sáng hơn (`#262626`), không dùng xanh than `#172337`, để cả màn chỉ có một màu nhấn.
- **Màu trạng thái** có bộ riêng cho nền tối, chữ sáng trên nền thẫm cùng tông, tất cả ≥ 6,4:1 trên khối lồng. Chấm và chữ vẫn đi cùng nhau như bản sáng.
- **Logo:** thêm `thg-logo-on-dark.png`, phần chữ THE HE đổi từ xanh than sang `#eae8e6`, phần đỏ giữ nguyên. Đây là bản đảo màu do app tạo. **Cần THG xác nhận** hoặc gửi logo đảo màu chính thức để thay.
- **Kỹ thuật:** token viết bằng `light-dark()` trong `@supports`, `color-scheme` đặt ở `:root` và đọc theo `<meta name="color-scheme">`. Script nhỏ trong `index.html` áp lựa chọn trước khi vẽ trang để không nháy màu. Trình duyệt chưa có `light-dark()` (Safari dưới 17.5) luôn hiện bản sáng. Chữ ký vẽ trên app vẫn xuất ra nét mực tối như cũ.
- **Chưa làm:** màn khởi động của PWA (manifest `background_color`, ảnh splash iOS) vẫn sáng. Thanh trạng thái iOS ở chế độ standalone chưa kiểm trên máy thật.

## 6. Việc cần chốt

1. **[ĐX]** Xanh than `#172337` cho thanh tab và mọi khối tối. Chỉ đổi thanh tab hay đổi cả các khối khác? Hiện đổi tất cả cho đồng bộ.
2. **[ĐX]** Chip lọc không ghi số (theo quy tắc không đặt `(n)` cạnh nhãn); số nằm ở dòng meta. Có muốn số trên chip không?
3. ~~Lịch chấm công chỉ hiện T2–T6. THG có ngày làm thứ Bảy không?~~ Đã chốt 25/12/2026: lịch có đủ T7 (làm từ xa) và CN (nghỉ).
4. **[GĐ]** Câu "Mỗi tháng làm việc chính thức cộng 1 ngày, tối đa 12 ngày/năm" trên Trang chủ lấy từ màn Số dư phép hiện có. Cần Phòng Nhân sự xác nhận câu chữ.
5. Có gộp file này vào `DESIGN.md` không?

## Cập nhật 15/12/2026 (theo yêu cầu người dùng, đã áp vào code, chờ gộp vào DESIGN.md)

- **Thanh tab chỉ còn icon.** Bỏ nhãn chữ dưới icon (DESIGN.md mục Thanh tab và token `--fs-tab` đang ghi có nhãn). Icon 26px, ô chạm cao 52px; tên tab vẫn có cho trình đọc màn hình (chữ ẩn) và hiện khi rê chuột (`title`). Tab đang chọn giữ viên đỏ nhạt và icon đặc. Lưu ý: ghi chú cũ (14/12/2026) từng bỏ phương án chỉ icon vì người dùng chữ to mất tên tab; nay người dùng chủ động chọn chỉ icon.
- **Danh sách chọn nhiều (Duyệt đơn).** Cột ô chọn 48px bên trái thẻ, ô "Chọn tất cả" có trạng thái lửng, thanh hành động cuối màn chỉ hiện khi đã chọn ("Từ chối" phụ, "Duyệt n đơn" chính). Lý do của đơn hiện trên thẻ, tối đa 2 dòng.
- **Bộ chọn lịch hẹn** (`SlotPicker`): ô ngày + danh sách giờ theo mốc 30 phút, thay cho ô datetime-local.
- **Câu hỏi 3 ở trên (thứ Bảy)** gặp lại ở phiếu xác nhận ngày công: email mẫu của Kế toán ghi 24 ngày công cho kỳ 25/10–24/11/2026, app (T2–T6) tính 22.
- **Icon thanh tab (15/12/2026, người dùng: icon hơi xấu; giữ Phosphor):** Quản lý đổi `UsersThree` → `SquaresFour` (lưới bốn ô), Cá nhân đổi `UserCircle` → `User`; Trang chủ, Đơn từ, Tin tức giữ nguyên. Cỡ 24px. Tab đang chọn vẫn bản `fill`.
