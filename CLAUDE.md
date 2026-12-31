# FrappeMob — hướng dẫn cho agent

File này bổ sung cho `c:\Users\admin\Desktop\CLAUDE.md` (quy trình UX/UI và phân vai bảy skill dùng chung). Chỗ nào hai file mâu thuẫn thì theo file này. Khi đã có, `PRODUCT.md` và `DESIGN.md` của dự án được ưu tiên hơn cả hai.

## 0. Quyết định đã chốt (10/12/2026)

| Mục | Quyết định |
|---|---|
| Sản phẩm | App nội bộ di động **mới** cho THG. App trong moodboard chỉ là app tham chiếu của đơn vị khác |
| Phạm vi bản đầu | Các tính năng như app tham chiếu (thông tin nhân viên, nghỉ phép, chấm công, duyệt đơn, quản lý bộ phận…), cộng tin tuyển dụng và bản tin hàng tuần |
| Tin tuyển dụng | **Đổi ngày 10/12/2026:** Phòng Nhân sự tạo và sửa tin bằng form ngay trong app, không đăng từ PDF. Trưởng bộ phận gửi đề nghị tuyển dụng (Job Requisition), Phòng Nhân sự tạo tin từ đề nghị đã duyệt. **Đổi ngày 24/12/2026:** Ban Giám đốc duyệt hoặc từ chối đề nghị (không tạm hoãn); Phòng Nhân sự không duyệt, chờ Ban Giám đốc duyệt rồi mới đăng tin. **Đổi ngày 11/12/2026:** nhân viên không xem tin tuyển dụng; chỉ Phòng Nhân sự và trưởng bộ phận thấy |
| Hồ sơ ứng tuyển | **Đổi ngày 25/12/2026:** Phòng Nhân sự sàng lọc → trưởng bộ phận cho ý kiến → Ban Giám đốc duyệt hoặc từ chối → Phòng Nhân sự mời phỏng vấn (đã duyệt) hoặc gửi thư từ chối (bị từ chối) |
| PDF | Chỉ dùng cho bản tin hằng ngày. Phòng Nhân sự tải PDF lên, server tách mỗi mục thành một bài. Nhân viên đọc trong app, không tải hay mở file PDF |
| Icon | Phosphor (`@phosphor-icons/vue`), qua `src/lib/icons.js`. Tab đang chọn dùng bản `fill` (đổi từ Lucide ngày 10/12/2026) |
| Đánh giá theo cấp bậc | Mỗi cấp (Nhân viên, Team Lead, Quản lý, Giám đốc, Ban Giám đốc…) một Appraisal Template, HR gán cho từng người trong kỳ. Trưởng bộ phận xem nhóm ở Quản lý → Đánh giá |
| Quyền đăng | Chỉ tài khoản có vai trò HR User hoặc HR Manager trong Frappe HR được đăng bản tin, tạo, sửa, gỡ tin tuyển dụng. Duyệt đề nghị tuyển dụng và hồ sơ ứng tuyển là quyền của Ban Giám đốc (đổi ngày 24 và 25/12/2026) |
| Backend | Frappe HR mà THG đang chạy với dữ liệu thật |
| Stack client | PWA trên Frappe |
| Nền tảng | Android và iOS, cài vào màn hình chính từ trình duyệt |
| Màu | Bộ màu của THG, lấy từ CSS của thehegeo.com (thay cho quyết định dùng màu `Moodboard/2` trước đó) |
| Cách dựng client | Viết app riêng: một custom Frappe app của THG có frontend riêng, gọi API của Frappe HR. Không sửa PWA đi kèm Frappe HR |
| Tài liệu | Viết `PRODUCT.md` và `DESIGN.md` riêng cho dự án **trước khi triển khai** |

**Cổng trước khi viết code UI:** chưa có `PRODUCT.md` và `DESIGN.md` (bản nháp v0 đã được người dùng duyệt) thì không dựng màn hình hay viết component. Trong lúc chờ, chỉ được phân tích, làm wireframe hoặc đặt câu hỏi.

**Đề xuất luôn phải hợp với app mobile** (người dùng yêu cầu ngày 16/12/2026). FrappeMob là app dùng trên điện thoại, không phải web desktop. Mọi đề xuất UI/UX (phương án bố cục, lọc, điều hướng, thao tác) phải được cân theo cách dùng trên điện thoại trước khi đưa ra, và nói rõ vì sao hợp với mobile:

- Màn hẹp 360–412px và chữ hệ thống phóng to: không cuộn ngang; nội dung xuống hàng không làm vỡ hay giãn lệch bố cục.
- Vùng chạm 48px. Thao tác hay dùng nằm trong tầm ngón cái hoặc ở chỗ luôn thấy; không giấu lối vào quan trọng ở cuối danh sách dài.
- Theo mẫu quen thuộc của iOS và Android (thanh tab tối đa 5 mục, chip lọc, bottom sheet, snackbar có Hoàn tác, vuốt quay lại), không mang mẫu chỉ hợp với chuột và màn rộng (hover, bảng nhiều cột, menu chuột phải).
- Tính tới điều kiện dùng thật: một tay, mạng chập chờn, app để nền rồi mở lại, thông báo đẩy trên iPhone chỉ có khi đã cài app.
- Đưa nhiều phương án thì nêu cái giá trên mobile của từng phương án và chỗ cần thử trên máy thật.

`PRODUCT.md` là bản ghi chính về người dùng, phạm vi và các quyết định còn mở. Đọc file đó trước, mục 1 bên dưới chỉ tóm tắt app tham chiếu.

## 1. Bối cảnh

**Bằng chứng** (từ ảnh chụp app tham chiếu chạy trên Android, ngày 09/12/2026):

- App tự phục vụ nhân sự của một đơn vị khác. THG chỉ mượn phạm vi tính năng và bố cục. Các màn đã thấy:
  - **Quản lý công việc** (menu cấp quản lý): Quản lý yêu cầu, Thông tin CBNV cấp dưới, Chấm công bộ phận, Quỹ phép bộ phận, Tạo đề xuất, Hỗ trợ chuẩn bị nhận việc, Quản lý Đánh giá hợp đồng.
  - **Quản lý yêu cầu**: ba tab Yêu cầu / Thẩm định / Phê duyệt, bộ lọc (từ khóa, loại, trạng thái, khoảng ngày), danh sách dạng cặp nhãn–giá trị.
  - **Chấm công**: Đăng ký nghỉ, Đăng ký công tác/WFH, Thay đổi phân ca, Sửa giờ vào – ra, Đăng ký OT.
  - **Đăng ký nghỉ**: ô số dư (Ngày phép tồn, Ngày phép năm, Ngày phép tạm ứng, Giờ bù tồn, Giờ nghỉ bù), loại nghỉ, nghỉ cả ngày/theo giờ, nhiều kỳ nghỉ, lý do, thông tin CBLĐ thẩm định.
- `Moodboard/2` trùng hoàn toàn với `Moodboard/1`. Chỉ dùng `Moodboard/1` để tham khảo tính năng. Không lấy màu từ moodboard.

**Giả định, chưa xác nhận:**

- Client PWA của Frappe HR thường dùng Vue 3, Ionic và frappe-ui. Khi có repo, kiểm tra `package.json` rồi mới dùng các thư viện này. Chưa chốt giữa mở rộng PWA sẵn có và viết client riêng (PRODUCT.md, mục "Chưa quyết định").

**Tài liệu bổ sung** (`Moodboard/Docs/`, nhận ngày 10/12/2026). PRODUCT.md mục Operating Context đã tóm tắt; đọc file gốc khi làm đúng phần đó:

- `EAKRA/`: phân hệ đánh giá nhân viên trên Frappe HR của THG (KRA, tiêu chí 1–5★, mẫu đánh giá, kỳ đánh giá, tự đánh giá, phiếu nhận xét).
- `News/`: một số bản tin "AI/LLM Intelligence Watch" (W49). Đây là deck slide ngang, không phải tài liệu đọc dọc. Trên app phải chuyển thành danh sách bài theo chuyên mục. Không nhúng nguyên slide làm giao diện chính.

**Tin tuyển dụng:** nguồn của app là file PDF do người phụ trách tải lên. Không lấy tin từ website bằng cách đọc HTML. Trang https://thehegeo.com/vi/careers chỉ dùng để tham khảo cách THG trình bày tin (tiêu đề, bộ phận, địa điểm, trọng tâm công việc, kỹ năng chính).

**Diễn giải về app tham chiếu** (để tránh lặp lại khi làm app THG, chưa phải kết luận):

- Một màn dùng tới bốn màu hành động (cam cho tab đang chọn, xanh dương và vàng cho nút Tìm kiếm, xanh lá cho Thêm), nên khó biết đâu là thao tác chính.
- Số `0` trong ô số dư tô đỏ, đọc như cảnh báo dù đó là giá trị bình thường.
- Danh sách yêu cầu là khối nhãn–giá trị dài. Không thấy trạng thái của yêu cầu, và mã con (`19852245.1`) khó tách khỏi mã cha.
- Màn Đăng ký OT sau khi tìm kiếm để trống, không có trạng thái rỗng.
- Thông tin CBLĐ thẩm định nằm cuối form dài, kèm ghi chú đỏ "bỏ qua bước này nếu…".

## 2. Nghiệp vụ và thuật ngữ

- **Nguồn đúng là Frappe HR của THG.** Loại nghỉ, cách tính số dư, cấp duyệt và trạng thái đơn đều đọc từ instance của THG. Không chép danh sách loại nghỉ của app tham chiếu.
- **Thuật ngữ trong app tham chiếu** (CBNV, CBQL, CBLĐ, thẩm định, phê duyệt, quỹ phép, phép tồn, phép tạm ứng, giờ bù, OT, phân ca, WFH) chỉ là gợi ý. Phải đối chiếu với cách gọi nội bộ của THG trước khi đưa vào giao diện. Khi đã chốt, không tự đổi sang từ khác.
- Luồng Yêu cầu → Thẩm định → Phê duyệt là của app tham chiếu. Luồng thật theo cấu hình phê duyệt trong Frappe HR của THG.
- Số dư phép có thể có số lẻ. Giữ độ chính xác và đơn vị (ngày, giờ) theo Frappe HR.
- Tin tuyển dụng giữ nguyên nội dung và tên vị trí trên website THG, không viết lại.

## 3. Dữ liệu và quyền riêng tư

- Ảnh moodboard có tên và chức danh của nhân viên thật. Không chép các tên đó vào mockup, code, dữ liệu mẫu hay tài liệu.
- Ảnh trong `Moodboard/Docs/EAKRA/attachments/` có tên, mã nhân viên và email thật của THG. Áp dụng cùng quy tắc như ảnh moodboard.
- Dữ liệu Frappe HR của THG là dữ liệu nhân sự thật. Không đưa vào ảnh chụp, mockup hay tài liệu chia sẻ. Khi cần thử nghiệm, dùng tài khoản thử hoặc dữ liệu giả.
- Dữ liệu mẫu dùng tên giả và ghi rõ là dữ liệu minh họa. Không tạo số liệu sử dụng, khảo sát hay phản hồi người dùng.

## 4. Viết PRODUCT.md và DESIGN.md

### PRODUCT.md — đã viết ngày 10/12/2026 bằng `impeccable init`

- `Platform: web`. Theo quy ước của `impeccable`, PWA vẫn là `web`, không phải `adaptive`.
- Khi người dùng trả lời một mục "Chưa quyết định", cập nhật PRODUCT.md tại mục đó. Không viết thêm một file khác. Không mở lại các mục đã xác nhận nếu không có lý do.

### DESIGN.md — bản nháp v0 trước khi code

`impeccable` mặc định viết DESIGN.md sau khi dựng xong. Người dùng muốn có trước, nên dự án làm theo hai bước:

1. **v0 (trước khi triển khai):** lấy token từ CSS của thehegeo.com, không ước lượng từ ảnh. Đã đo ngày 10/12/2026:
   - Màu: `--brand-red #c1152b` (màu chính), `--brand-red-dark #9a1023`, `--brand-red-bright #ff1644`, `--brand-ink #121212`, `--brand-paper #f2f1ef`, `--secondary #f5f3f0`, `--border #e5e5e5`, chữ phụ `#555`.
   - Font Manrope (có bộ ký tự tiếng Việt). Bo góc `--radius .625rem`.
   - Tương phản đã tính: chữ trắng trên `#c1152b` đạt 6.16:1, trên `#9a1023` đạt 8.49:1. Chữ trắng trên `#ff1644` chỉ đạt 3.85:1, nên màu này không dùng làm nền cho chữ thường. `#555` trên nền trắng đạt 7.46:1.
   - Màu trạng thái của website (`--success`, `--warning`, `--error`) là màu nhạt, không đủ tương phản cho chữ. Phải chỉnh lại khi dùng cho trạng thái đơn.

   Đây là token cho website (chế độ Persuade). Khi đưa vào app nghiệp vụ, chỉ dùng một màu hành động chính và tách riêng nhóm màu trạng thái (chờ duyệt, đã duyệt, từ chối, bị trả lại). Tách riêng nhóm màu trạng thái (chờ duyệt, đã duyệt, từ chối, bị trả lại). Kiểm tương phản ≥ 4.5:1 cho chữ. Viết theo định dạng trong `~/.claude/skills/impeccable/reference/document.md`. Đưa người dùng duyệt trước khi dùng.
2. **v1 (sau khi dựng):** chạy `impeccable-documenter` trên bản đã dựng để DESIGN.md mô tả đúng giao diện thật. Nếu có chỗ lệch với v0, báo người dùng, không tự ghi đè.

Nếu DESIGN.md đã tồn tại, không ghi đè mà không hỏi.

## 5. Skill dùng cho dự án

Đây là app nghiệp vụ trên điện thoại, không phải landing page. Chọn skill theo việc cần làm:

| Skill | Vai trò trong FrappeMob | Lưu ý riêng |
|---|---|---|
| `grill-me` (`/grill-me`) | Rà kỹ kế hoạch, ý tưởng hoặc quyết định thiết kế cùng người dùng | Chỉ dùng khi người dùng gọi. Skill chuyển sang `grilling`: tự tra các dữ kiện có sẵn, hỏi theo vòng về những quyết định đã đủ thông tin, kèm phương án đề xuất cho từng câu. Chờ người dùng xác nhận hai bên đã hiểu thống nhất trước khi triển khai |
| `impeccable` | **Chủ trì UX**: `init` (PRODUCT.md), flow đăng ký và duyệt, hierarchy của form dài, các trạng thái, `clarify` cho nhãn và thông báo lỗi | Đầu mỗi phiên chạy `scripts/context.mjs`. Đọc thêm `reference/ios.md` và `reference/android.md` để lấy các đảm bảo của hệ điều hành mà PWA vẫn phải giữ |
| `apple-design` | Chuẩn mobile trên iPhone: safe area, vùng chạm 44pt, cỡ chữ hệ thống, vuốt cạnh để quay lại | Đọc `references/cross-platform.md` trước. Với từng component (tab bar, sheet, nút back, picker ngày giờ), ghi rõ theo quy ước từng nền tảng hay dùng chung một kiểu. Ghi quyết định vào DESIGN.md |
| `modern-web-guidance` | **Bắt buộc** trước khi viết HTML/CSS/JS | Tra riêng từng mảng: web app manifest và cài đặt PWA, service worker và offline, safe area (`viewport-fit=cover`, `env(safe-area-inset-*)`), bàn phím ảo che input, form và validation, input ngày giờ, bottom sheet và dialog, push notification trên iOS PWA |
| `unslop` | Rà các màn đã dựng xem có dấu hiệu "AI làm" không (màu hành động lộn xộn, spacing lệch, icon và chữ thiếu nhất quán), rồi sửa theo DESIGN.md | App làm mới nên hướng visual do `impeccable` (new-work, chế độ Operate) và DESIGN.md quyết định. `unslop` không tự chọn hướng khác. Không thêm gradient, glow, hero hay ảnh minh họa vào màn nghiệp vụ |
| `design-taste-frontend` | Hỗ trợ: kiểm tra hệ thống (`references/system.md`), icon (`icons.md`), giọng văn (`copy*.md`) | Skill này thiết kế cho website công ty. Không áp chỉ tiêu ảnh, hero, moment, shader hay "một section một màn hình" vào app |
| `dataviz` | Ô số dư phép, tổng hợp chấm công bộ phận, quỹ phép bộ phận | Dùng cho stat tile và biểu đồ. Số dư bình thường không tô màu cảnh báo |
| `humanizer` | Microcopy tiếng Việt: nhãn, gợi ý, thông báo lỗi, xác nhận gửi | Giữ nguyên thuật ngữ ở mục 2 |
| `motion` | Chuyển cảnh có nghĩa: mở bottom sheet, chuyển tab Yêu cầu/Thẩm định/Phê duyệt, phản hồi khi gửi đơn | Ưu tiên CSS. Nếu dự án đã dùng Vue thì xem thêm `motion-v`, nhưng không cài thư viện khi chưa cần. Tôn trọng reduced motion |
| `design-ops` | Chụp và đo trên trình duyệt ở viewport mobile, so trước/sau | Script thực tế: `~/.claude/skills/design-ops/scripts/cdp.mjs`. Đọc cách dùng trước khi chạy |
| `logo-design` | Chỉ khi được yêu cầu icon app (icon PWA, apple-touch-icon) hoặc logo | Không tự đề xuất đổi nhận diện |

Không cần dùng cho việc thiết kế thông thường: `llm-council`, `deep-research`, các skill tài liệu (`docx`, `pptx`, `xlsx`, `pdf`), trừ khi người dùng yêu cầu.

### Chỗ lệch giữa CLAUDE.md chung và bản cài thực tế

- CLAUDE.md chung nhắc `references/app-screens.md` và inspector `--app` của taste. Bản `design-taste-frontend` đang cài (2.5.1) **không có** hai thứ này. Thay bằng `apple-design/references/cross-platform.md` cùng checklist `audit` của `impeccable`.
- `unslop` nằm trong plugin (`~/.claude/plugins/marketplaces/heydamir/skills/unslop/`), không nằm trong `~/.claude/skills/`.
- `DESIGN.md` ở thư mục Desktop không thuộc dự án này. Không lấy token từ file đó.

## 6. Tuyến xử lý theo loại việc

| Việc | Cách làm |
|---|---|
| Bắt đầu dự án | `impeccable init` → PRODUCT.md → người dùng duyệt → DESIGN.md v0 (mục 4) → người dùng duyệt → mới triển khai |
| Dựng một màn có trong app tham chiếu (vd. Đăng ký nghỉ) | Đối chiếu ảnh tham chiếu với doctype Frappe HR tương ứng → `impeccable shape` xác định thao tác chính, thứ tự trường, trạng thái → `apple-design` và `reference/android.md` kiểm chuẩn hai nền tảng → dựng theo DESIGN.md → `unslop` rà lại → `humanizer` sửa nhãn → `design-ops` chụp ở các viewport trong mục 7 |
| Tin tuyển dụng, bản tin | Chế độ Read của `impeccable` (ưu tiên dễ đọc trên điện thoại). Chốt nguồn dữ liệu trước (PRODUCT.md, mục "Chưa quyết định") |
| Dựng flow mới (vd. duyệt nhiều đơn cùng lúc) | `impeccable shape` trước, chốt flow và trạng thái với người dùng rồi mới làm visual |
| Danh sách yêu cầu, thẩm định, phê duyệt | Áp mục "Trang kết quả nhiều thông tin" trong CLAUDE.md chung: trạng thái đơn hiện trên thẻ, chi tiết mở bằng bottom sheet, nhóm theo thời gian hoặc trạng thái |
| Ô số dư, báo cáo bộ phận | `dataviz` cho tile và biểu đồ, `tabular-nums` cho số |
| Viết code client | `modern-web-guidance` theo từng mảng → triển khai bằng component và token sẵn có của dự án → kiểm tra theo mục 7 |
| Chỉ review | `impeccable critique`/`audit` + `apple-design`. Trả danh sách phát hiện, không tự sửa |

## 7. Nghiệm thu riêng cho FrappeMob

Ngoài mức tối thiểu trong CLAUDE.md chung:

- **Viewport:** 360px và 412px (Android), 375px và 393px (iPhone). Đây là mốc đề xuất, chưa có số liệu thiết bị thật của người dùng. Không cuộn ngang.
- **Hai nền tảng:**
  - Nội dung không nằm dưới tai thỏ, Dynamic Island, thanh trạng thái hay thanh home indicator khi chạy ở chế độ standalone.
  - Nút Back và cử chỉ Back của Android đưa người dùng về đúng màn trước. Vuốt cạnh trên iOS không làm mất dữ liệu form.
  - Vùng chạm ≥ 48dp trên Android và ≥ 44pt trên iOS. Dùng 48px chung cho cả hai.
  - Bàn phím ảo không che ô đang nhập hay nút gửi.
  - Picker ngày giờ dùng được trên cả Safari iOS và Chrome Android.
- **PWA:** cài được vào màn hình chính trên cả hai hệ điều hành, có icon và màn khởi động. Khi mất mạng có thông báo rõ, form không mất dữ liệu đã nhập.
- **Nội dung:** nhãn dài không bị cắt hay chồng chữ ("Đăng ký công tác/WFH", "Nghỉ dưỡng sức (ốm, TS)", "Quản lý Đánh giá hợp đồng", chức danh dài). Kiểm tra cả khi phóng to chữ hệ thống.
- **Trạng thái:** chưa có đơn, không có kết quả lọc, đang tải, lỗi mạng, gửi thành công, đơn bị từ chối.
- **Luồng bản tin từ PDF:**
  - Phòng Nhân sự thấy rõ PDF đang được xử lý, đã đăng, hay không đọc được và đang hiển thị dạng ảnh trang.
  - Nhân viên không bao giờ gặp màn tải file hay trình xem PDF ngoài app.
  - Danh sách khi chưa có bản tin nào có trạng thái rỗng.
- **Luồng tuyển dụng:** đề nghị → Ban Giám đốc duyệt hoặc từ chối (không ghi chú, không cần lý do, đổi ngày 25/12/2026) → Phòng Nhân sự tạo tin từ đề nghị → sửa → gỡ. Nhân viên thường không thấy nút đăng, sửa hay gỡ ở bất kỳ màn nào.
- Mỗi màn chỉ có một kiểu nút chính. Trạng thái đơn không chỉ phân biệt bằng màu.
- Không ghi số đếm `(n)` cạnh tên lựa chọn, tên chủ đề, nhãn tab hay tiêu đề mục. Đưa số vào câu gợi ý hoặc dòng meta. Chi tiết trong DESIGN.md, mục Do's and Don'ts.
- Chưa có thiết bị thật thì nói rõ đã kiểm trên giả lập trình duyệt, chưa kiểm trên Safari iOS hay Chrome Android thật.

## 8. Còn mở

Danh sách đầy đủ ở PRODUCT.md, mục "Chưa quyết định". Ba việc chặn bước tiếp theo:

1. Phiên bản Frappe HR của THG. Cần người quản trị Frappe xác nhận.
2. Một file PDF bản tin hằng ngày mẫu, để chỉnh quy tắc tách bài của server cho sát nội dung thật. (Tin tuyển dụng không còn cần PDF mẫu.)
3. Dev soạn bản tin có xuất thêm được JSON cùng với PDF không. Tách chữ từ PDF bản tin đã cho thấy gạch đầu dòng bị lẫn giữa các bài.
4. Chính sách hiển thị kết quả đánh giá: nhân viên có được xem điểm và tên người nhận xét không.
5. Nghiệp vụ của Tạo đề xuất và Hỗ trợ chuẩn bị nhận việc (mới chỉ có tên mục).

DESIGN.md v0 không còn bị chặn bởi việc nào ở trên.

Các nhận định ở mục 1 cần kiểm chứng với người dùng thật, ví dụ: đo thời gian hoàn thành một đơn nghỉ theo giờ, và tỉ lệ CBQL tìm được đơn đang chờ mình duyệt.
