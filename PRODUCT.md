# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

PWA cài vào màn hình chính, phải chạy tốt trên cả Android và iOS. Theo quy ước của impeccable, PWA vẫn là `web`, nhưng app phải giữ các đảm bảo của hệ điều hành trên từng máy: safe area, nút/cử chỉ Back, bàn phím ảo, cỡ chữ hệ thống.

## Thông báo đẩy — quyết định ngày 17/12/2026

**Bằng chứng / yêu cầu đã chốt từ người dùng:**

- Chấm công: 08:45 nhắc người chưa có giờ vào. Khi Frappe HR nhận lượt chấm công, báo cho nhân viên biết lượt đã được ghi nhận. Tới giờ đủ công của từng người, nhắc nếu còn thiếu giờ ra. Có phiếu ngày công chờ xác nhận thì báo người nhận phiếu.
- Cơm trưa: 10:00 chỉ nhắc người đang Có ăn, chốt 10:20. HR sửa hộ sau giờ chốt thì báo nhân viên bị sửa (sửa trước giờ chốt vẫn báo theo luồng sửa sai hiện có).
- Đơn nghỉ, OT, công tác/làm từ xa, sửa giờ: đơn mới báo trưởng bộ phận trực tiếp; duyệt/từ chối báo người gửi, lý do từ chối đọc trong app; hủy báo trưởng bộ phận và Phòng Nhân sự. Đơn sửa giờ vẫn do Phòng Nhân sự duyệt, thông báo cho trưởng bộ phận không cấp thêm quyền duyệt.
- Đơn còn chờ: nhắc **11:00 và 16:00 mỗi ngày**, gồm cả đơn từ ngày trước còn chờ. Mỗi khung giờ, người có đơn cần duyệt nhận một thông báo ghi tổng số đơn và mở danh sách Duyệt đơn. Hệ thống kiểm tra lại quyền và đơn còn chờ trước khi gửi push. Nhắc đơn sửa giờ chỉ gửi người có quyền duyệt ở Phòng Nhân sự. Hộp thông báo và số chưa đọc bỏ qua các lời nhắc lẻ từ phiên bản cũ.
- Tuyển dụng (đổi ngày 24/12/2026): đề nghị mới báo **Ban Giám đốc** (người duyệt); kết quả duyệt hoặc từ chối báo người tạo đề nghị và Phòng Nhân sự; Phòng Nhân sự đăng tin sau khi Ban Giám đốc duyệt. Thay luồng 23/12/2026 (Phòng Nhân sự duyệt).Hồ sơ cần ý kiến báo trưởng bộ phận được giao xem.
- Bản tin mới phát hành báo tất cả User đang bật, kể cả người đăng; không gửi cho Guest. Không gửi khi chỉ lưu nháp hoặc sửa bản đã đăng.
- Mỗi push có Notification Log, đếm tổng số chưa đọc và mở đúng màn. Nội dung màn hình khóa dùng câu chung; lý do nghỉ, lương và tên ứng viên chỉ đọc sau khi mở app có đăng nhập và đủ quyền.
- **Nhãn và điều khiển (17/12/2026, người dùng):** mục bật/tắt push trên thiết bị đổi tên thành “Thông báo chung”, dùng cùng công tắc với Nhắc chấm công và Nhắc cơm trưa; bỏ nút chữ “Bật trên thiết bị này”.
- Công tắc Nhắc chấm công ở Cá nhân → Thông báo áp dụng cho nhắc giờ vào và giờ ra. Xác nhận đã nhận lượt chấm công dùng Thông báo chung trên thiết bị, cùng với đơn từ, ngày công và tin tức.
- Giờ máy chủ **Asia/Bangkok**. Nhắc chấm công/cơm trưa bỏ ngày nghỉ theo lịch công ty; nghỉ sáng được duyệt không nhận nhắc 08:45. Nhắc đơn còn chờ chạy hằng ngày.

**Triển khai / kiểm chứng:** dùng Notification Log làm bản ghi bền vững, xếp hàng push sau commit; khóa theo User và mã sự kiện để chống tạo trùng. Push nhắc hết hạn được bỏ, kiểm tra lại giờ vào/lựa chọn cơm/quyền nhận trước khi gửi. Đơn công tác/làm từ xa bị từ chối hoặc hủy được giữ để mở từ thông báo. Migration thêm trường thông báo, trạng thái nháp Attendance Request và đặt múi giờ site về Asia/Bangkok. Bản minh họa chỉ tạo nhắc khi mở/tải lại trong khung giờ, không giả chạy nền.

**Diễn giải triển khai:** xác nhận theo bản ghi Employee Checkin mới, có hiệu lực trong vòng một giờ từ lúc quét. Nhắc chấm ra dùng mốc đủ công trên bảng công, mỗi người tối đa một lần mỗi ngày, kiểm tra mỗi 5 phút và hết hiệu lực 10 phút sau mốc đủ công. Áp dụng cho ngày làm có giờ vào và có mốc đủ công. Ngày nghỉ nửa ngày chưa có quy tắc tính mốc đủ công cho buổi còn lại.

**Chưa xác nhận trên môi trường thật:** cấu hình VAPID, pywebpush, scheduler/worker và độ trễ log máy; chưa kiểm push trên thiết bị iOS/Android thật. Quyết định này thay thế các quy tắc nhắc/thông báo cũ mâu thuẫn bên dưới.

## Stack

PWA trên Frappe. Backend là **Frappe HR mà THG đang chạy với dữ liệu nhân sự thật** (người dùng xác nhận ngày 10/12/2026).

Chưa xác định: phiên bản Frappe/Frappe HR, nơi đặt repo client.

**Viết app riêng** (người dùng chốt ngày 10/12/2026): một custom Frappe app của THG, có frontend riêng, đọc và ghi dữ liệu Frappe HR qua API. Không sửa trực tiếp PWA đi kèm Frappe HR. Lý do: tin tuyển dụng và bản tin là tính năng riêng của THG, và giữ nguyên Frappe HR thì cập nhật phiên bản sau dễ hơn.

## Users

- **Nhân viên THG:** xem thông tin cá nhân, số dư phép, gửi đơn nghỉ và các đơn chấm công, đọc bản tin hàng tuần, xem vị trí đang tuyển. Chủ yếu dùng trên điện thoại, trong lúc làm việc hoặc di chuyển.
- **Quản lý / lãnh đạo bộ phận:** thẩm định và phê duyệt đơn của cấp dưới, theo dõi chấm công và quỹ phép bộ phận.
- **Người soạn bản tin:** hiện là một dev của THG, soạn và gửi bản tin nội bộ mỗi tuần.

Chưa xác định: số người dùng, tỉ lệ dùng Android/iOS, vai trò nào được thẩm định và vai trò nào được phê duyệt.

## Product Purpose

App nội bộ di động của THG, gom vào một chỗ các việc nhân sự hằng ngày (thông tin nhân viên, nghỉ phép, chấm công, duyệt đơn) và thông tin chung của công ty (vị trí đang tuyển, bản tin hàng tuần).

Thành công nghĩa là nhân viên gửi và theo dõi đơn trên điện thoại mà không cần mở Frappe HR trên máy tính, quản lý duyệt đơn kịp thời, và bản tin có chỗ đọc lại cố định. Chưa có chỉ số đo cụ thể.

## Positioning

App dùng dữ liệu Frappe HR thật của THG (số dư phép, loại nghỉ, cấp duyệt) và nội dung riêng của công ty (tin tuyển dụng nội bộ dạng PDF, bản tin hàng tuần). Đây là công cụ nội bộ, không phải sản phẩm bán ra ngoài.

## Operating Context

- **App tham chiếu:** `Moodboard/1` (`Moodboard/2` hiện trùng hoàn toàn) là ảnh chụp app HR của một đơn vị khác trên Android. Ảnh chỉ dùng để tham khảo phạm vi tính năng và bố cục, không phải hệ thống của THG.
- **Luồng đơn trong app tham chiếu:** Yêu cầu → Thẩm định → Phê duyệt. Luồng duyệt thật của THG phải theo cấu hình Frappe HR của THG (cần xác nhận).
- **Tin tuyển dụng trong nội bộ** (người dùng đổi quyết định ngày 10/12/2026):
  - Trưởng bộ phận gửi đề nghị tuyển dụng trong app (doctype chuẩn Job Requisition của Frappe HR).
  - Phòng Nhân sự duyệt hoặc từ chối đề nghị. Từ chối phải ghi lý do.
  - Từ đề nghị đã duyệt, Phòng Nhân sự tạo tin tuyển dụng bằng form trong app. Phòng Nhân sự cũng tạo tin không qua đề nghị, và sửa hoặc gỡ tin ngay trong app.
  - Nhân viên thường chỉ xem tin, đọc ngay trong app.
  - Tin tuyển dụng không còn đăng từ PDF. **PDF chỉ dùng cho bản tin hằng ngày**: Phòng Nhân sự tải PDF lên, server tách mỗi mục thành một bài, nhân viên đọc trong app mà không tải file.
- **Tin tuyển dụng trên website** (tham khảo, không phải nguồn dữ liệu của app): https://thehegeo.com/vi/careers (có bản EN tại `/en/careers`). Ngày 10/12/2026 trang có 6 vị trí. Mỗi tin có tiêu đề, mã ngắn, bộ phận, địa điểm, tóm tắt, "Trọng tâm công việc", "Kỹ năng chính", và trang chi tiết `/vi/careers/<slug>`. Trang chi tiết có 7 mục: Giới thiệu, Mô tả công việc, Yêu cầu, Điểm cộng, Quyền lợi, Địa điểm làm việc, Cách ứng tuyển. Trang có form ứng tuyển. Trang dựng HTML phía server, sau Cloudflare. Không thấy API, RSS hay sitemap công khai. Tin không có hạn nộp, ngày đăng hay mức lương.
- **Bản tin hàng tuần** (mẫu: `Moodboard/Docs/News/AI_LLM_Intelligence_Watch_W49_2026.pdf`). Một dev soạn và gửi nội bộ.
  - Tên: "AI/LLM Intelligence Watch", của GEO Intelligence. Ghi rõ "Tài liệu nội bộ".
  - Phát hành mỗi tuần. Ví dụ số tuần 49 (30/11–06/12/2026) xuất bản ngày 09/12/2026.
  - Hình thức: deck 14 slide ngang 16:9 (960×540pt), xuất từ HTML bằng Chromium. Có lớp chữ và 166 liên kết (nguồn bài, mục lục).
  - Cấu trúc:
    - bìa;
    - mục lục chia khoảng 10 chuyên mục, mỗi chuyên mục có số bài: Tin nổi bật trong nước, Quốc tế, AI Lab & Foundation Model, Inference & AI Infrastructure, AI Governance, GitHub Trending, GitHub Releases…;
    - mỗi bài gồm nhãn chủ đề, tiêu đề, nguồn và ngày, "Điểm đáng chú ý", 2–3 gạch đầu dòng số liệu;
    - trang cuối.
  - Mục lục ghi "APPROVED: 33", cho thấy bản tin đi qua một bước duyệt bài trước khi xuất. Đây là diễn giải, cần hỏi lại dev.
  - Chưa rõ kênh gửi hiện tại và nơi lưu các số cũ.
- **Chính sách nghỉ phép của THG** (từ `Moodboard/Docs/LeaveRequest/` và `Moodboard/Docs/LeaveAdvance/`, nhận ngày 11/12/2026; tài liệu có email thật của nhân viên, không chép vào app hay tài liệu khác). App áp dụng từ ngày 11/12/2026, logic ở `frontend/src/lib/leavePolicy.js`, server kiểm tra lại trong `api.py`:
  - Phép năm chỉ cho người đã ký Hợp đồng lao động chính thức. Sau mỗi tháng làm việc đủ được cộng 1 ngày, tối đa 12 ngày/năm trong điều kiện làm việc bình thường.
  - **Bật lại tạm ứng phép ngày 22/12/2026 (người dùng):** `FEATURES.leaveAdvance = true`. Thiếu phép năm thì form hỏi "Xin tạm ứng n ngày phép" hoặc dùng hết phép còn lại và gửi phần thiếu thành đơn Nghỉ không lương đi kèm (hai đơn, duyệt cùng lúc). Không đủ điều kiện tạm ứng thì form nói lý do và chỉ còn cách nghỉ không lương. Ô "Đến hết ngày" không còn bị giới hạn theo số phép. **Tạm ứng là ứng phép của tháng sau, tối đa 1 ngày mỗi lần (người dùng chốt 22/12/2026)**: hết tháng sau nhân viên không được cộng phép để bù ngày đã ứng, còn nợ thì chưa ứng tiếp được. Leave Advance Settings đặt mức thấp hơn thì theo mức đó (`ADVANCE_MAX` trong `api.py`, `POLICY.advanceMax` trong `leavePolicy.js`). **Nghỉ tạm ứng phép là loại nghỉ riêng trên app (người dùng chốt 22/12/2026, "tách hẳn")**: nằm ngay sau Nghỉ có phép trong danh sách Loại nghỉ; chỉ dùng khi đã hết phép (còn từ 0,5 ngày thì phải dùng Nghỉ có phép trước); ứng tối đa 1 ngày, nghỉ dài hơn thì phần còn lại tự tách thành đơn Nghỉ không lương đi kèm. Frappe HR không có loại này: đơn lưu là phép năm kèm nhãn `[Tạm Ứng Phép: n ngày]`, app đọc nhãn để hiện lại "Nghỉ tạm ứng phép" ở Đơn từ, Duyệt đơn và chi tiết đơn. Nghỉ có phép không còn tự hỏi tạm ứng: ô "Đến hết ngày" chỉ tới ngày còn đủ phép, câu nhắc gợi ý gửi thêm Nghỉ tạm ứng phép hoặc Nghỉ không lương. Dưới ô Loại nghỉ form ghi số phép còn lại, hoặc (với Nghỉ tạm ứng phép) số ngày được ứng, tháng bị trừ, hay lý do chưa ứng được. Còn mở: tháng 12 có được ứng phép tháng 1 năm sau không (hiện bị chặn nếu vượt quỹ năm); ngày thâm niên cộng vào tháng nào. Hai câu hỏi ở mục Chưa quyết định (Leave Advance có trừ x1,5 cho đơn từ app không; ai là "Công ty duyệt") vẫn mở. Đoạn dưới ghi cách làm khi tắt cờ.
- **Loại nghỉ chỉ nghỉ cả ngày (người dùng chốt 24/12/2026):** Nghỉ thai sản (nghỉ dài, tính theo tháng; Luật BHXH: 6 tháng với lao động nữ sinh con), Nghỉ việc riêng có lương (Bộ luật Lao động cho theo ngày trọn: bản thân kết hôn 3 ngày, con kết hôn 1 ngày, bố mẹ, vợ chồng, con mất 3 ngày) và Nghỉ có giấy chứng nhận bệnh viện (giấy chứng nhận nghỉ việc hưởng BHXH thường ghi số ngày trọn). Không có lựa chọn Nửa ngày. Căn cứ pháp lý là hiểu biết chung, **cần Phòng Nhân sự xác nhận**; riêng giấy chứng nhận bệnh viện, nếu THG dùng cho cả trường hợp đi khám nửa buổi thì phải mở lại Nửa ngày. Nhận diện loại việc riêng theo tên Leave Type (có chữ "việc riêng" hoặc "hiếu"), cần quản trị Frappe xác nhận tên thật.
  - **Tạm bỏ ngày 15/12/2026 (người dùng):** nhiều kỳ nghỉ trong một đơn (nút "Thêm kỳ nghỉ") và tạm ứng phép (cờ `FEATURES.leavePeriods`, `FEATURES.leaveAdvance` trong `frontend/src/lib/features.js`). **Hết phép năm thì phần thiếu tính là nghỉ không lương, nhân viên gửi thành đơn riêng** (người dùng chốt cùng ngày, bản cuối): với đơn phép năm nghỉ cả ngày, ô "Đến hết ngày" chỉ cho chọn tới ngày còn đủ phép (báo muộn x1,5 thì tính theo hệ số), câu gợi ý ghi ngày đó và nhắc tạo thêm một đơn Nghỉ không lương cho những ngày sau; nửa ngày phép lẻ dùng hình thức Nửa ngày. Không còn tự tách một kỳ thành hai đơn, để trưởng bộ phận duyệt hai đơn tách bạch. Không đủ phép cho kỳ đang chọn (còn dưới 1 ngày khi nghỉ cả ngày, dưới nửa ngày khi nghỉ nửa ngày) thì chặn gửi. Không áp cho các loại nghỉ đặc biệt không trừ phép năm (giấy chứng nhận bệnh viện, thai sản, việc riêng có lương).
  - **Giới tính (15/12/2026):** hồ sơ nhân viên hiện Giới tính (trường chuẩn `Employee.gender`). Loại nghỉ thai sản chỉ hiện và chỉ gửi được khi hồ sơ ghi giới tính nữ (`Female` hoặc `Nữ`); server kiểm lại khi tạo đơn. Phòng Nhân sự cần điền giới tính cho mọi hồ sơ, hồ sơ trống sẽ không thấy loại nghỉ thai sản.
  - **Duyệt nhiều đơn (người dùng 15/12/2026):** Quản lý → Duyệt đơn có ô chọn từng đơn và Chọn tất cả; lý do nghỉ hiện ngay trên thẻ. Duyệt hoặc từ chối một lần (từ chối dùng chung một lý do). Server `decide_requests`: mỗi đơn một savepoint, đơn lỗi được báo lại, đơn khác vẫn xử lý; kỳ nghỉ tách hai đơn chỉ xử lý một lần. Đơn sửa giờ vào – ra không chọn nhiều được (phải nhập giờ đã chốt).
  - **Thâm niên (người dùng bổ sung ngày 15/12/2026):** phép năm cơ bản 12 ngày/năm (1 ngày mỗi tháng làm việc), cứ đủ 5 năm thâm niên cộng thêm 1 ngày. App tính quỹ năm = phép cơ bản (`max_leaves_allowed` của Leave Type, mặc định 12) + số mốc 5 năm, dùng cho thẻ Số dư phép và giới hạn tạm ứng. Thẻ ghi số năm thâm niên, ngày được cộng và ngày đủ mốc kế tiếp. **Giả định, cần Phòng Nhân sự xác nhận:** thâm niên tính từ ngày vào làm (`date_of_joining`, gồm cả thời gian thử việc) chứ không từ ngày lên chính thức; ngày thâm niên được cộng ngay khi đủ mốc hay từ đầu năm sau; ai nhập ngày thâm niên vào Frappe HR (app chỉ đọc số đã tích lũy từ Leave Allocation, không tự cấp phép).
  - Chỉ dùng số ngày đã tích lũy. Muốn nghỉ quá thì xin **tạm ứng phép**: nhân viên chính thức, không còn nợ phép cũ, không vượt quỹ phép năm, trong số ngày được ứng mỗi lần; quản lý trực tiếp và Công ty duyệt. Thiếu phép mà không tạm ứng hoặc không đủ điều kiện thì đơn chuyển thành **Nghỉ không lương**. **Đã chốt ngày 14/12/2026:** dùng hết phép còn lại, chỉ phần thiếu là nghỉ không lương (không chuyển cả đơn). Tính theo nửa ngày, kỳ nghỉ theo thứ tự ngày; phép lẻ dưới nửa ngày giữ lại. Kỳ thiếu phép tách thành hai đơn trên Frappe HR: phép năm (nghỉ sáng ngày cắt nếu lẻ nửa ngày) và nghỉ không lương (nghỉ chiều ngày đó). Báo muộn x1,5 thì mỗi ngày nghỉ dùng 1,5 ngày phép. Ví dụ còn 1,5 ngày, xin 2 ngày: 1,5 ngày phép + 0,5 ngày không lương. Cần xác nhận app Leave Advance của Phòng Nhân sự không tự chuyển lại cả đơn. **Cách xử lý trên app (14/12/2026):** server tách kỳ theo Holiday List của nhân viên (đã trừ ngày lễ) và tạo hai đơn trong cùng một request; lỗi ở bất kỳ bước nào thì không đơn nào được tạo. Nếu Leave Advance đổi loại nghỉ của phần phép năm khi tạo hoặc khi duyệt, app dừng và hoàn tác. Hai đơn ghi mã của nhau ở đầu Reason (`[Thiếu phép, đi cùng đơn …]`). Trên app, hủy, duyệt hay từ chối một đơn thì đơn kia đi theo, và Phòng Nhân sự nhận thông báo. Nếu một đơn được xử lý riêng trong Desk mà đơn kia còn chờ, Phòng Nhân sự cũng nhận thông báo. **Chưa kiểm trên Frappe HR thật:** Frappe có nhận hai đơn nửa ngày cùng ngày không; Leave Advance có đổi loại nghỉ khi duyệt không; Holiday List của THG có ghi cả cuối tuần không.
  - Đơn phải được duyệt trước khi nghỉ, trừ nghỉ ốm và nghỉ đột xuất.
  - **Đã chốt ngày 11/12/2026:** trên app, "Nghỉ ốm" được thay bằng hai loại. **Nghỉ có giấy chứng nhận bệnh viện**: được gửi đơn sau khi nghỉ, bắt buộc đính kèm ảnh hoặc PDF giấy chứng nhận (file riêng tư, gắn vào Leave Application; chỉ người duyệt và Phòng Nhân sự xem được). **Nghỉ thai sản**: được gửi sau khi nghỉ, không cần duyệt trước. Cả hai không tính là nghỉ đột xuất và không trừ phép năm.
  - Nghỉ đột xuất báo chậm nhất 08:00 ngày hôm sau. Báo muộn hơn thì trừ phép x1,5 thời gian nghỉ.
  - Ngày phép chưa dùng giải quyết theo quy định Công ty và pháp luật (tài liệu chưa nói chi tiết; app chưa hiển thị).
  - Phòng Nhân sự đang dùng app **Leave Advance** trên Frappe HR: đọc email xin nghỉ theo mẫu tiêu đề (`[Nghỉ Phép]`, `[Tạm Ứng Phép]`, `[Nghỉ Đột Xuất]`, `[Nghỉ Không Lương]`, `[Nghỉ Ốm]`, `[Nghỉ Bù]`) rồi tạo đơn, tự chuyển nghỉ không lương, tự gắn nhãn `[QUÁ HẠN 24H - TRỪ HỆ SỐ X1.5]`, và có báo cáo nợ phép (Leave Advance Debt Report). Cấu hình ở `Leave Advance Settings`. Hồ sơ Employee cần có Email công ty, Ngày lên chính thức (Final Confirmation Date), Leave Approver và Holiday List.
  - Mẫu email xin nghỉ có: thời gian nghỉ, lý do, dự kiến quay lại làm việc, cập nhật tiến độ cho ai, bàn giao việc gấp cho ai. App lấy các ý này thành ô "Người nhận bàn giao việc gấp" (không bắt buộc) và dòng "Đi làm lại".
- **Frappe HR của THG** (từ tài liệu `Moodboard/Docs/EAKRA/`):
  - Môi trường dev: `dev-hrm.thehegeo.com`. Đường dẫn Desk có dạng `/desk/...`.
  - Công ty `THG`, múi giờ `Asia/Ho_Chi_Minh`. Mã nhân viên dạng `GEO000xxx`.
- **Đánh giá nhân viên (phân hệ Performance của Frappe HR).** THG đã cấu hình và chạy thử kỳ "Đánh giá quá trình thử việc 8/10/2026 – 8/12/2026":
  - **KRA thử việc:** 4 mảng việc có trọng số. Hòa nhập văn hóa 15%, Nắm bắt JD và kế hoạch thử việc 15%, Tham gia dự án 35%, Đóng góp độc lập và báo cáo cuối kỳ 35%.
  - **Tiêu chí nhận xét:** 10 tiêu chí, mỗi tiêu chí 10%, chấm từ 1★ đến 5★.
  - **Mẫu đánh giá theo cấp bậc** (người dùng xác nhận ngày 10/12/2026): đánh giá chia theo nhiều cấp, gồm Nhân viên (Staff), Team Lead, Quản lý (Manager), Giám đốc (Director), Ban Giám đốc (BoD) và có thể thêm cấp khác. Mỗi cấp có một **Appraisal Template** riêng (KRA và tiêu chí riêng). Khi mở kỳ đánh giá (Appraisal Cycle), Phòng Nhân sự gán mẫu tương ứng cho từng nhân viên (tài liệu EAKRA mục 2.4). Hiện mới có mẫu thử việc và mẫu Team Lead; mẫu cấp Nhân viên trong bản demo là minh họa.
  - **Trên app:** nhân viên thấy mẫu của mình. Trưởng bộ phận có tab **Quản lý → Đánh giá** xem cả nhóm trong kỳ đang mở, gồm: cấp bậc (tên mẫu) của từng người, đã tự đánh giá chưa, mình đã nhận xét chưa, điểm mình chấm. Danh sách nhóm theo việc cần làm: cần nhận xét, đã nhận xét, chưa có trong kỳ.
  - **Phiếu đánh giá:** gồm Mục tiêu (Goal), Tự đánh giá, và nhiều phiếu nhận xét từ quản lý, đồng nghiệp hoặc cấp dưới. Mỗi phiếu nhận xét có chấm sao và nhận xét chữ bắt buộc.
  - **Quy tắc:** không được tự đánh giá mình; kỳ `Completed` thì khóa mọi phiếu nhận xét; người nhận xét phải có hồ sơ Employee Active và gắn User.
  - **Công thức điểm cuối kỳ:** có thể đặt riêng. Ví dụ trong tài liệu: `goal*0.6 + feedback*0.3 + self*0.1`. Đây là ví dụ, chưa phải công thức đã chốt.

## Capabilities and Constraints

**Phạm vi bản đầu (đã xác nhận):** các tính năng tương đương app tham chiếu, cộng thêm tin tuyển dụng và bản tin.

| Nhóm | Tính năng | Mức hiểu hiện tại |
|---|---|---|
| Nhân viên | Thông tin nhân viên | Chỉ có tên tính năng |
| Nghỉ phép | Đăng ký nghỉ (cả ngày hoặc nửa ngày, nhiều kỳ), số dư phép, loại nghỉ | Bỏ nghỉ theo giờ ngày 11/12/2026 |
| Chấm công | Giờ vào – ra 30 ngày, đi muộn sau 9:00, về sớm khi chưa đủ 9,5 tiếng, quỹ 2 giờ mỗi kỳ lương (25 tháng trước – 24 tháng này) | Chốt ngày 11/12/2026, kỳ tính quỹ đổi ngày 22/12/2026, xem mục "Chưa quyết định" số 13 |
| Chấm công | Đăng ký công tác/WFH, sửa giờ vào–ra, đăng ký OT. **Bỏ đơn đổi ca (14/12/2026):** THG không có chính sách làm ngoài giờ hành chính, làm thêm gửi đơn OT | Có ảnh màn tab và màn OT |
| Duyệt đơn | Quản lý yêu cầu: tab Yêu cầu / Thẩm định / Phê duyệt, bộ lọc, danh sách | Có ảnh màn hình tham chiếu |
| Quản lý bộ phận | Thông tin CBNV cấp dưới, chấm công bộ phận, quỹ phép bộ phận | Chấm công bộ phận đã dựng ngày 11/12/2026, xem mục "Chưa quyết định" số 14 |
| Đánh giá nhân viên | Nhân viên tự đánh giá và xem kết quả. Người được giao nhận xét chấm sao và viết nhận xét. Quản lý theo dõi kỳ đánh giá. **Rà soát 15/12/2026 (người dùng: chỉ hiện phần các bên cùng có và nối với nhau, không tự xây thêm):** app chỉ còn tự đánh giá theo tiêu chí, nhận xét theo tiêu chí (Employee Performance Feedback) và điểm tổng do Frappe tính. Bỏ KRA và mục tiêu tự đặt trong dữ liệu mẫu (mẫu cấp Nhân viên không có KRA thật). **Mục tiêu đủ hai phía bằng Goal của Frappe HR (người dùng chốt cùng ngày):** Quản lý → Đánh giá → mở một người: trưởng bộ phận trực tiếp (hoặc Phòng Nhân sự) giao, sửa, xóa mục tiêu theo KRA có trong mẫu đánh giá của người đó, cập nhật tiến độ; nhân viên thấy cùng mục tiêu, điểm mục tiêu (Appraisal.total_score do Frappe tính) ở Cá nhân → Đánh giá và tự cập nhật tiến độ. Không tự giao mục tiêu cho mình; nhân viên không sửa, xóa mục tiêu. Mẫu chưa có KRA thì app báo Phòng Nhân sự thêm KRA trên Frappe. **Rút gọn và trọng số (người dùng chốt cùng ngày):** phần Mục tiêu chỉ hiện KRA đã có mục tiêu, chưa có thì chỉ còn nút Giao mục tiêu; trong sheet giao mục tiêu trưởng bộ phận đặt % từng KRA cho riêng người đó (ghi vào Appraisal → bảng KRA `appraisal_kra.per_weightage`, tổng đúng 100%, KRA không dùng đặt 0%, API `save_kra_weights`); Frappe không có trọng số cho từng Goal nên không thêm trường. **Chưa kiểm trên Frappe thật:** Appraisal cho sửa per_weightage sau khi tạo phiếu và kiểm tổng 100% khi lưu; kỳ cần chọn KRA Evaluation Method = Automated Based on Goal Progress để điểm mục tiêu tự tính; trường status của Goal để Frappe tự đặt; ai được cập nhật tiến độ (app đang cho cả hai bên, theo mặc định Frappe) cần THG xác nhận | Có tài liệu cấu hình Frappe HR của THG. Đây có thể là phần tương ứng "Quản lý Đánh giá hợp đồng" của app tham chiếu (diễn giải, cần xác nhận) |
| Khác (theo menu tham chiếu) | Tạo đề xuất, Hỗ trợ chuẩn bị nhận việc | Chỉ có tên mục trong menu, chưa rõ nghiệp vụ |
| Tin tuyển dụng | Trưởng bộ phận gửi đề nghị → **Ban Giám đốc duyệt hoặc từ chối** (không tạm hoãn; đề nghị cũ đang tạm hoãn vẫn chờ Ban Giám đốc quyết định) → Phòng Nhân sự tạo tin bằng form (đổi ngày 24/12/2026; quyền "Duyệt đề nghị tuyển dụng" chuyển từ vai trò Phòng Nhân sự sang Ban Giám đốc). Ban Giám đốc duyệt ứng viên vòng cuối sau phỏng vấn: chưa có trong app, xem mục Chưa quyết định. Phòng Nhân sự sửa hoặc gỡ tin bất kỳ lúc nào. **Nhân viên không xem tin tuyển dụng** (đổi ngày 11/12/2026); chỉ Phòng Nhân sự và trưởng bộ phận thấy | Đã chốt ngày 10/12/2026, sửa ngày 11/12/2026 |
| Hồ sơ ứng tuyển | Hồ sơ người ngoài (Job Applicant) gắn với tin đã đăng → Phòng Nhân sự sàng lọc → trưởng bộ phận đã gửi đề nghị xem và gửi ý kiến → Phòng Nhân sự quyết định mời phỏng vấn hay loại, tự liên hệ ứng viên | Đã chốt ngày 11/12/2026, xem mục "Chưa quyết định" số 5 |
| Nghỉ việc | **Tạm ẩn từ 15/12/2026.** Đơn xin nghỉ việc: trưởng bộ phận → Phòng Nhân sự → Ban Giám đốc, tự kiểm báo trước theo loại hợp đồng, bàn giao tài sản, tài chính sau khi duyệt | Đã chốt ngày 14/12/2026, xem mục "Chưa quyết định" số 15 |
| Xác nhận ngày công | **Tự phát hành** từ ngày 25 cho kỳ lương vừa kết thúc (25 tháng trước – 24 tháng này; job `auto_publish_workdays`, không có nút phát hành); app tự tổng hợp từ bảng công và đơn nghỉ đã duyệt; nhân viên xác nhận đúng hoặc báo sai kèm ghi chú; Kế toán theo dõi ở Quản lý → Ngày công và tổng hợp lại phiếu bị báo sai. Cá nhân → Lương gộp theo kỳ: mỗi kỳ có phiếu ngày công và phiếu lương (phiếu lương vẫn hiện khi Frappe đã gửi email, Phòng Nhân sự tự phát hành như cũ). Đã ẩn mục "Chưa có trên app". Doctype `THG Workday Confirmation` | Người dùng chốt ngày 15/12/2026. **Ngày công chuẩn:** thứ Hai – thứ Sáu 1 công, thứ Bảy nửa công (hybrid tại nhà), trừ ngày lễ (khớp email mẫu: 24 ngày kỳ 25/10–24/11/2026). **Giả định chờ Kế toán xác nhận:** thứ Bảy tính là đã làm trừ khi có đơn nghỉ phủ ngày đó; nghỉ không phép = ngày làm việc không có giờ vào và không có đơn nghỉ đã duyệt; nghỉ tạm ứng lấy từ nhãn [Tạm Ứng Phép] trên đơn; thêm dòng Nghỉ không lương so với email |
| Cơm trưa | **Thêm ngày 15/12/2026.** Mọi người (kể cả Ban Giám đốc) đăng ký theo ngày trên lịch theo kỳ lương (25 tháng trước – 24 tháng này; xem lại kỳ cũ, đăng ký trước tới kỳ kế tiếp; đổi ngày 15/12/2026 từ lịch hai tuần), mặc định có ăn, bỏ tích ngày không ăn, đổi được tới 10:20 cùng ngày. Suất 50.000 ₫, công ty hỗ trợ 35.000 ₫, người ăn trả 15.000 ₫; ngày không ăn không trả gì. Tự bỏ ngày lễ, ngày nghỉ cả ngày đã duyệt, làm từ xa và công tác. Phòng Nhân sự và Kế toán xem số suất theo ngày và theo kỳ lương ở Quản lý → Cơm trưa. Khi phiếu ngày công tự phát hành ngày 25, app ghi số suất vào phiếu và tạo Additional Salary khoản "Tiền ăn trưa" | Đã chốt ngày 15/12/2026, xem mục "Chưa quyết định" số 18 |
| Ngày lễ | **Thêm ngày 15/12/2026.** Đọc từ Holiday List trên Frappe HR (hồ sơ, không có thì của công ty; bỏ dòng nghỉ hằng tuần), app chỉ đọc. Bảng công cá nhân ghi ô "Lễ" kèm tên ngày lễ, không tính vào ngày công. Màn Lịch nghỉ lễ (Cá nhân → Lịch nghỉ lễ) theo năm, ngày liền nhau cùng tên gộp thành một kỳ; màn Chấm công có mục "Nghỉ lễ sắp tới" (hai kỳ gần nhất) | Còn chờ Kế toán: công chuẩn trên phiếu ngày công có gồm ngày lễ không. Dữ liệu demo chỉ có ngày lễ dương lịch cố định |
| Quản lý nhân viên | Ban Giám đốc xem, tìm, lọc nhân viên theo bộ phận; gắn vai trò, đổi người quản lý trực tiếp và bộ phận; bật/tắt riêng từng quyền theo tính năng | Đã chốt ngày 14/12/2026, xem mục "Chưa quyết định" số 16 |
| Bản tin hằng ngày | Phòng Nhân sự tải PDF lên → server tách mỗi mục thành một bài → nhân viên đọc trong app | Chưa có PDF bản tin hằng ngày mẫu |
| Bản tin | Danh sách các số theo tuần. Mỗi số đọc theo chuyên mục và từng bài trong app, có link tới nguồn gốc | Có một số mẫu (W49). Chưa chốt cách đưa dữ liệu vào app |

**Ràng buộc:**

- Dữ liệu, loại nghỉ, cách tính số dư và cấp duyệt lấy từ Frappe HR của THG. Không lấy từ app tham chiếu, không tự đặt ra.
- Thuật ngữ hiển thị (CBNV, CBQL, CBLĐ, thẩm định…) lấy từ app tham chiếu. Phải đối chiếu với cách gọi trong nội bộ THG trước khi dùng.
- **Đã chốt 16/12/2026 (người dùng):** gọi người nhận báo sai, kiểm phiếu và bàn giao là "Phòng Nhân sự" (không dùng "Kế toán", "Nhân sự"); gọi hình thức làm việc là "Làm từ xa" (không dùng "WFH", "Làm việc từ xa"), loại đơn là "Công tác / Làm từ xa"; gọi người quản lý trực tiếp là "Trưởng bộ phận" (không dùng "quản lý", "Quản lý trực tiếp"). Tab "Quản lý" và quyền "Quản lý nhân viên" giữ tên vì là tên mục và tên việc, không phải tên người. Danh sách đơn, đề nghị, lượt ra ngoài luôn hiện lý do ngắn (tối đa 2 dòng) ngay trên thẻ.
- Số dư phép có số lẻ (ví dụ `2.81` trong app tham chiếu). Giữ độ chính xác và đơn vị.

**Chưa quyết định:**

1. Phiên bản Frappe/Frappe HR của THG, cần người quản trị Frappe xác nhận. Có thể xem trong Frappe Desk ở menu tài khoản → About, hoặc chạy `bench version` trên server. Phiên bản quyết định API và thư viện frontend được dùng.
2. Ánh xạ từng tính năng sang doctype Frappe HR, ví dụ Leave Application, Attendance Request, Employee Checkin (Shift Request không dùng từ 14/12/2026). Cần đối chiếu trên instance của THG. Đánh giá nhân viên đã rõ, dùng Appraisal, Appraisal Cycle, Employee Performance Feedback và Goal. OT, đề xuất và chuẩn bị nhận việc chưa rõ dùng doctype chuẩn hay doctype riêng.
3. Cách server đọc PDF.
   - **Bằng chứng từ bản tin W49:** PDF có lớp chữ nhưng là slide nhiều cột. Khi tách chữ, tiêu đề bị ngắt dòng, và gạch đầu dòng của nhiều bài nằm chung một khối sau phần tiêu đề. Ví dụ trang 4 có 4 bài, phần chữ liệt kê hết 4 tiêu đề rồi mới đến các gạch đầu dòng, nên không biết chắc gạch đầu dòng nào thuộc bài nào. Đọc theo thứ tự chữ là không đủ, phải đọc theo vị trí trên trang hoặc dùng bước phân tích cấu trúc, và vẫn có thể sai.
   - **Đề xuất cho bản tin:** bản tin được xuất từ HTML, nên nguồn có cấu trúc đã có sẵn trước khi thành PDF. Nhờ dev xuất thêm một file JSON (số tuần, chuyên mục, bài, nguồn, link) cùng lúc với PDF. Người phụ trách tải cả hai lên, hoặc pipeline gửi thẳng vào Frappe. App đọc JSON nên chính xác, và PDF vẫn giữ làm bản gốc. Nếu dev không làm được, quay về đọc PDF theo vị trí với mẫu cố định, chấp nhận phải sửa tay khi sai.
   - **Bản tin hằng ngày:** chưa có PDF mẫu. Server tạm tách theo tiêu đề mục (dòng chữ lớn hoặc khớp tên mục quen thuộc), mỗi mục thành một bài. Bản scan hiện dạng ảnh trang. Cần file thật để chỉnh quy tắc. (Tin tuyển dụng không còn đọc từ PDF.)

   Dù chọn cách nào, phải giữ file gốc. Khi không đọc được nội dung, app hiển thị từng trang PDF thành ảnh ngay trong app, vẫn không bắt người dùng tải file. Slide ngang 16:9 đọc rất khó trên điện thoại dọc, nên với bản tin, cách hiển thị bằng ảnh trang chỉ là phương án dự phòng.
4. ~~Có cần bước xem trước khi đăng bản tin từ PDF không.~~ **Đã chốt ngày 10/12/2026: có.** Sau khi tách bài, app lưu bản nháp chưa đăng. Phòng Nhân sự xem trước: sửa tên, bỏ chọn mục không phải bài (lời mở đầu, mục lục), đọc thử từng bài, rồi bấm Đăng bản tin và xác nhận lần nữa. Hủy hoặc rời màn thì bản nháp bị xóa.
   Các việc còn mở khác:
   - ai có quyền tải lên;
   - tin hết hạn thì gỡ tay hay tự ẩn;
   - có gửi thông báo khi có tin mới không.

   Lưu bằng một doctype riêng, file để ở chế độ private để chỉ người đã đăng nhập mới xem được.
5. Hồ sơ ứng tuyển của người ngoài. **Đã chốt ngày 11/12/2026:**
   - Mỗi hồ sơ là một Job Applicant chuẩn của Frappe HR, gắn với tin tuyển dụng của app qua trường tùy chỉnh `thg_job_post`. Giai đoạn sàng lọc lưu ở `thg_stage` (mới, tạm giữ, loại, đạt vòng hồ sơ, mời phỏng vấn, không phù hợp); app đồng bộ thêm trường `status` chuẩn (Open, Hold, Rejected). Nguồn hồ sơ ở `thg_source`, người giới thiệu ở `thg_referrer`. Mỗi quyết định ghi một Comment dạng `[giai đoạn] ghi chú`.
   - Hồ sơ vào app theo hai đường: form trên thehegeo.com gửi vào (khi dev website kết nối), hoặc Phòng Nhân sự bấm Thêm hồ sơ và nhập tay kèm CV cho hồ sơ nhận qua email, người giới thiệu.
   - **Đổi ngày 11/12/2026:** ô Vị trí khi thêm hồ sơ cho gõ tự do, có gợi ý từ tin đang đăng. Tên gõ trùng tên một tin đang đăng thì hồ sơ gắn với tin đó và đi đủ luồng có trưởng bộ phận. Không trùng thì hồ sơ chỉ lưu tên vị trí (trường `thg_position` của Job Applicant) và Phòng Nhân sự tự sàng lọc, không có người cho ý kiến.
   - Phòng Nhân sự sàng lọc: Đạt vòng hồ sơ, Tạm giữ, hoặc Loại (bắt buộc lý do). Hồ sơ đạt chuyển cho trưởng bộ phận đã gửi đề nghị tuyển dụng của tin đó.
   - **Sửa ngày 11/12/2026:** trưởng bộ phận chỉ xem hồ sơ và gửi ý kiến về Phòng Nhân sự: Phù hợp hoặc Chưa phù hợp (bắt buộc lý do). Ý kiến lưu ở trường `thg_opinion`, hồ sơ sang vòng `reviewed`. **Chỉ Phòng Nhân sự** quyết định Mời phỏng vấn hoặc Loại, kể cả khi ý kiến là chưa phù hợp.
   - ~~App không gửi email cho ứng viên.~~ **Sửa ngày 11/12/2026:** khi Phòng Nhân sự xác nhận Mời phỏng vấn hoặc Loại, server gửi email cho ứng viên theo mẫu và báo trên app cho trưởng bộ phận của vị trí.
     - Mời phỏng vấn: Phòng Nhân sự nhập thời gian và địa điểm hoặc link họp (bắt buộc, thời gian phải sau hiện tại), xem trước email rồi xác nhận. Lịch lưu ở `thg_interview_at`, `thg_interview_place`.
     - Loại: mọi lần loại đều gửi thư từ chối, kể cả loại ngay ở vòng sàng lọc. Lý do loại chỉ lưu nội bộ, không đưa vào email.
     - Hai mẫu là Email Template trong Frappe: "THG - Thư mời phỏng vấn", "THG - Thư từ chối ứng viên". Patch tạo bản đầu nếu chưa có; Phòng Nhân sự sửa nội dung trong Desk, patch không ghi đè. Email trả lời về địa chỉ của người bấm xác nhận.
     - Không gửi được email (thường do chưa cấu hình Email Account gửi đi) thì quyết định không được lưu, hồ sơ giữ vòng cũ, app báo lỗi.
     - Trưởng bộ phận nhận thông báo khi hồ sơ chuyển cho họ, và khi hồ sơ họ đã cho ý kiến được mời phỏng vấn hoặc bị loại. Hồ sơ bị loại ngay ở vòng sàng lọc chưa qua tay họ nên không báo.
   - Thư mời nhận việc, kết quả phỏng vấn làm ngoài app.

   Quyết định tạm của bản dựng (đề xuất, chờ THG xác nhận):
   - Trưởng bộ phận không thấy email và số điện thoại ứng viên, chỉ thấy CV, nguồn và ghi chú.
   - **Đổi ngày 11/12/2026:** Phòng Nhân sự chọn được trưởng bộ phận cho ý kiến ngay trên tin (trường `reviewer` của THG Job Post), kể cả tin Phòng Nhân sự tự tạo. Người được chọn nhận thông báo khi có hồ sơ chờ. Để trống thì người gửi đề nghị cho ý kiến; tin không gắn đề nghị và không chọn ai thì Phòng Nhân sự bấm Mời phỏng vấn luôn.
   - Hồ sơ tạm giữ không tính vào số việc cần làm trên tab Quản lý. Hồ sơ đã có ý kiến trưởng bộ phận thì có tính.
   - Khi hồ sơ đang chờ trưởng bộ phận, Phòng Nhân sự không quyết định thay được; phải chờ ý kiến.
   - Chưa có thông báo trong app khi hồ sơ được chuyển cho trưởng bộ phận; người này thấy chấm đỏ và số trên tab Quản lý.

   Còn chờ người quản trị Frappe và dev website:
   - Chạy `bench migrate` để patch `add_job_applicant_fields` tạo các trường `thg_*` trên Job Applicant. Kiểm tra Job Applicant của THG có trường `notes` (trường mới chèn sau trường này) và `cover_letter`.
   - Website gửi hồ sơ bằng `thg_mobile.api.create_applicant` với API key của một tài khoản dịch vụ có vai trò HR User, sau khi tải CV lên bằng `upload_file` của chính tài khoản đó. Không mở endpoint cho khách chưa đăng nhập. Dev website cần xác nhận làm được cách này.
   - Hồ sơ đã có trong Frappe HR mà không gắn `thg_job_post` sẽ không hiện trong app.
6. Bản tin:
   - Dev có xuất thêm được JSON không (xem mục 3).
   - Kênh gửi hiện tại là gì, và có đưa các số cũ vào app không.
   - Có gửi thông báo khi có số mới không.
   - Bản tin chỉ dành cho bộ phận kỹ thuật hay cho toàn công ty.
7. Đánh giá nhân viên trên app:
   - Bản đầu có những vai trò nào: nhân viên tự đánh giá, người nhận xét chấm sao, quản lý xem tổng hợp.
   - Nhân viên có được xem điểm và nhận xét của người khác về mình không. Frappe Desk hiện hiển thị tên người nhận xét. Đây là câu hỏi chính sách nhân sự, không phải câu hỏi giao diện.
   - Mục "Quản lý Đánh giá hợp đồng" của app tham chiếu có phải chính là phần này không.
8. Thông báo đẩy (đơn chờ duyệt, bản tin mới). Trên iOS, PWA chỉ nhận được thông báo đẩy khi đã cài vào màn hình chính. Cần tra lại trước khi hứa.
9. ~~Nghỉ theo giờ.~~ **Đã chốt ngày 11/12/2026:** bỏ nghỉ theo giờ. Đơn nghỉ chỉ có Cả ngày hoặc Nửa ngày, khớp Leave Application chuẩn (`half_day`). Đi muộn được xử lý bằng quỹ đi muộn ở mục 13.
    - **Quy định đã chốt (11/12/2026):**
      - Nghỉ buổi sáng 08:00–12:00. Nghỉ buổi chiều 13:30–18:00 (đổi từ 18:30 ngày 22/12/2026, người dùng chốt). Nghỉ trưa 12:00–13:30.
      - Mỗi đơn nửa ngày tính 0,5 ngày phép, dù buổi sáng dài 4 giờ và buổi chiều dài 5 giờ.
      - Chỉ thời gian nghỉ đã được duyệt mới được miễn khi kiểm tra chấm công.
    - **Đã triển khai (11/12/2026):**
      - **Form nghỉ:** chọn Nửa ngày thì mỗi kỳ bắt buộc chọn Buổi sáng hoặc Buổi chiều, khung giờ ghi ngay trong lựa chọn.
        - Buổi nghỉ hiện ở phần "Trước khi gửi", danh sách đơn, chi tiết đơn và lịch nghỉ sắp tới ở Trang chủ, theo mẫu "Nghỉ buổi sáng · 15/12/2026 · 08:00–12:00 · 0,5 ngày".
        - Không nhận hai kỳ nửa ngày cùng một ngày; nghỉ cả hai buổi thì chọn Cả ngày. Frappe HR cũng chặn đơn trùng ngày.
      - **Lưu dữ liệu:** trường tùy chỉnh `thg_half_day_session` (Select: Sáng, Chiều) trên Leave Application, thêm bằng patch `add_leave_half_day_session`. Vẫn ghi `half_day` và `half_day_date` như chuẩn; mô tả đơn không chứa buổi.
        - Đơn cũ hoặc tạo trong Desk chưa có buổi hiện "Nghỉ nửa ngày · Chưa xác định buổi". App không đoán buổi.
        - Server từ chối đơn nửa ngày thiếu buổi. Nếu chưa chạy migrate, server báo lỗi thay vì lưu đơn mà không có buổi.
      - **Bảng công** (lịch cá nhân, chi tiết ngày, Trang chủ, chấm công bộ phận, mục Hôm nay của trưởng bộ phận):
        - Đơn đã duyệt hiện "Nghỉ sáng" hoặc "Nghỉ chiều", kèm giờ vào – ra thực tế. Ngày đó không tính đi muộn, về sớm và không trừ quỹ.
        - Đơn đang chờ duyệt không được miễn: ngày đó tính như ngày làm đủ, kèm ghi chú "có đơn nghỉ … đang chờ duyệt". Đơn bị từ chối hoặc đã hủy không ảnh hưởng.
        - Attendance `Half Day` không có đơn nửa ngày đã duyệt: không coi là nghỉ có phép, giờ tính như ngày làm đủ, kèm ghi chú.
        - Danh sách chấm công: người nghỉ nửa ngày đã duyệt mà cả ngày không có giờ vào được đưa vào nhóm "Chưa chấm công" khi buổi phải làm đã bắt đầu (nghỉ sáng: từ 13:30, nghỉ chiều: từ 9:00). Nhóm này chỉ để Phòng Nhân sự xem, không tính phạt.
        - Ngày nghỉ nửa ngày đã duyệt đã qua mà thiếu log của buổi phải làm được báo ở "Ngày cần để ý" ("Thiếu giờ ra" hoặc "Không có giờ vào – ra") và ở nhóm "Về sớm, thiếu giờ ra" của danh sách chấm công (hôm nay: sau khi buổi phải làm kết thúc, nghỉ sáng 18:30, nghỉ chiều 12:00). Chỉ báo thiếu dữ liệu để gửi đơn sửa giờ, không tính phút muộn, sớm (bổ sung 14/12/2026).
        - Nhắc chấm công theo buổi phải làm (mục 14, bổ sung 14/12/2026).
    - **Còn cần xác nhận:**
      - Cách tính giờ của buổi còn phải làm: buổi đó được vào linh hoạt hay phải theo khung cố định, và thiếu giờ có trừ quỹ 2 giờ không.
      - Cho tới khi có câu trả lời, app chỉ hiện giờ thực tế, không tính muộn, sớm và không trừ quỹ cho ngày nghỉ nửa ngày đã duyệt. App không chia đôi quy tắc 8 tiếng và không cộng giờ nghỉ trưa để suy ra giờ làm nửa ngày.
10. Người duyệt đơn Công tác/WFH. Attendance Request của Frappe HR không có trường người duyệt và không có trạng thái chờ duyệt: đơn lưu nháp, nộp là có hiệu lực. Bản dựng đầu coi quản lý trực tiếp (Reports To) là người duyệt; duyệt là nộp đơn, từ chối là xóa nháp kèm ghi chú. Nếu THG đã có Workflow cho doctype này thì cần đổi theo Workflow.
11. ~~Loại nghỉ nào là "phép năm".~~ Đã có câu trả lời một phần (11/12/2026): là loại nghỉ chọn ở `Leave Advance Settings` → Leave Type (ví dụ `Annual Leave`). Server đọc trường đó, không có thì lấy Leave Type có Earned Leave. Còn chờ người quản trị Frappe xác nhận:
    - Tên trường trong `Leave Advance Settings` (app đang giả định `leave_type`, `fallback_lwp_leave_type`, `max_advance_days_per_request`).
    - Số ngày được ứng tối đa mỗi lần (tài liệu chỉ ghi "theo quy định"; bản minh họa không đặt con số).
    - Leave Advance có tự trừ x1,5 và tự kiểm tra tạm ứng cho đơn tạo từ app (không qua email) không. App ghi nhãn `[Nghỉ Đột Xuất]`, `[QUÁ HẠN 24H - TRỪ HỆ SỐ X1.5]`, `[Tạm Ứng Phép: n ngày]` vào đầu mô tả đơn; nếu Leave Advance chỉ xử lý đơn từ email thì cần thêm bước trừ phép ở server.
    - "Công ty duyệt" đơn tạm ứng là ai (Phòng Nhân sự hay Ban Giám đốc), và có cần bước duyệt thứ hai trong app không. Bản dựng hiện chỉ có quản lý trực tiếp duyệt.
    - Tên Leave Type thật của "Nghỉ có giấy chứng nhận bệnh viện" và "Nghỉ thai sản" trên Frappe HR. Server nhận diện theo tên (chứa "giấy chứng nhận", "bệnh viện" hoặc "sick"; chứa "thai sản" hoặc "maternity"). Nếu THG đặt tên khác thì phải sửa `_leave_roles` trong `api.py`.
12. Phiếu lương trên app (đã chốt ngày 11/12/2026): Cá nhân → **Lương và chi phí** hiện các phiếu lương (Salary Slip) đã chốt và **đã gửi email** cho nhân viên; Tạm ứng, Chi phí, Tiền lương ghi "Chưa có trên app". Còn chờ người quản trị Frappe xác nhận:
    - THG có gửi phiếu lương bằng email từ Frappe HR không (Payroll Settings → Email Salary Slip to Employee). Server coi phiếu là "đã gửi" khi có Email Queue trạng thái Sent hoặc Communication tham chiếu tới phiếu đó.
    - Email Queue và Communication có bị dọn sau một thời gian không. Nếu bị dọn, phiếu cũ sẽ biến khỏi app; khi đó cần lưu dấu "đã gửi" vào một trường riêng trên Salary Slip.
    - Nhân viên có được xem từng khoản thu nhập và khấu trừ trên điện thoại không, hay chỉ xem số thực nhận.
    - Tạm ứng, Chi phí (Expense Claim, Employee Advance) và Tiền lương sẽ đưa lên app khi nào và theo quy trình nào.
13. Giờ làm và quỹ đi muộn. **Đã chốt ngày 11/12/2026 (sửa lần hai cùng ngày):**
    - Giờ vào tính từ 8:00. Vào sau 9:00 là đi muộn. Mỗi ngày phải có mặt đủ 9,5 tiếng tính từ giờ vào: 8 tiếng làm và 1,5 tiếng nghỉ trưa. Nghỉ trưa không cần chấm, app tự trừ. Vào 8:00 thì về từ 17:30, vào 9:00 thì về từ 18:30. Vào trước 8:00 vẫn tính từ 8:00. Vào sau 9:00 thì giờ về tối thiểu vẫn là 18:30.
    - Phần thiếu trong ngày = phút vào sau 9:00 + phút về trước giờ đủ công. Làm quá giờ không được tính thêm và không cộng vào quỹ.
    - Mỗi tháng mỗi người có quỹ 2 giờ, chỉ trừ phần thiếu ở trên. Dùng hết thì các lần sau bị phạt. Quỹ tính lại từ ngày 1 mỗi tháng, không cộng dồn theo năm. **Sửa ngày 22/12/2026 (người dùng chốt):** quỹ tính lại theo tháng đi làm, tức kỳ lương từ ngày 25 tháng trước tới ngày 24 tháng này, gọi theo tháng kết thúc kỳ (kỳ 25/11–24/12 là tháng 12). Áp cho màn Chấm công của nhân viên, trang chủ, bảng công bộ phận và toàn công ty, màn sửa giờ, và file Excel của Phòng Nhân sự. Khối tổng hợp ở Chấm công ("Thông tin tháng …": ngày công, thiếu giờ, làm từ xa) cũng tính theo kỳ này. App hiện quỹ còn lại ở Cá nhân → Chấm công. **Sửa ngày 16/12/2026 (người dùng chốt):** card Chấm công ở trang chủ bình thường không hiện quỹ, chỉ hiện "Vượt quỹ đi muộn tháng này …" khi đã vượt. Card cũng không ghi dòng "Việc riêng hôm nay … Đã cộng giờ bù": giờ dự kiến đủ công đã cộng sẵn. Mỗi ngày ghi "vào muộn n phút" hoặc "về sớm n phút". Hôm nay chưa chấm ra thì hiện "Chưa chấm ra" và giờ đủ công. App chỉ báo, không tính tiền phạt.
    - Trên server: giờ vào là lần chấm đầu tiên, giờ ra là lần chấm cuối cùng trong ngày (Employee Checkin). Không dùng giờ ca trong Shift Assignment. Ngày nghỉ phép, làm từ xa, công tác đã duyệt không tính muộn/sớm. Nghỉ nửa ngày xử lý theo mục 9: chỉ đơn đã duyệt được miễn, đơn chờ duyệt và Attendance `Half Day` không có đơn vẫn tính như ngày làm đủ.
    - Còn chờ THG xác nhận:
      - Ngày đã qua mà thiếu giờ ra: app hiện "Thiếu giờ ra" và **không trừ quỹ**, chờ nhân viên gửi đơn sửa giờ. Hay phải trừ ngay.
      - Mức phạt và ai ghi nhận phạt (bảng lương hay Phòng Nhân sự). App không hiện số tiền.
      - Tháng tính theo lịch (ngày 1 tới cuối tháng) hay theo kỳ lương. App đang tính theo tháng lịch.
      - Shift Type trong Frappe HR của THG có cần chỉnh cho khớp quy tắc này không, để Attendance tự động đánh dấu đi muộn giống app.


14. Nhắc quên chấm công, Phòng Nhân sự sửa giờ, danh sách đi muộn. **Đã chốt ngày 11/12/2026:**
    - **Nhắc:**
      - Lúc 8:45 chưa có giờ vào thì nhắc "Bạn chưa chấm công vào". Nhắc này chỉ gửi tới 12:00.
      - Nhắc chấm ra đã được bổ sung lại theo yêu cầu ở mục Thông báo đẩy.
      - Không nhắc vào ngày nghỉ theo lịch công ty, hay ngày có đơn nghỉ cả ngày, công tác hoặc WFH đã duyệt.
      - Nghỉ nửa ngày đã duyệt (bổ sung 14/12/2026): nhắc chấm vào theo buổi phải làm. Nghỉ chiều: nhắc vào 8:45–12:00. Nghỉ sáng: nhắc vào 14:15–18:30. Đơn chưa ghi buổi thì không nhắc.
      - Mỗi loại nhắc một lần một ngày.
      - Nhắc luôn hiện trong mục Thông báo. Có thêm thông báo đẩy kèm rung nếu người dùng đã bật trong Cá nhân và máy cho phép.
      - Công tắc chung `thg_attendance_reminder` trong site_config **mặc định tắt**.
    - **Sửa giờ:**
      - Chỉ Phòng Nhân sự được sửa. Lý do là bắt buộc. Không sửa được ngày tương lai.
      - Mỗi lần sửa tạo một bản ghi "THG Attendance Adjustment" và không sửa được về sau. Log máy (Employee Checkin) giữ nguyên.
      - App tính công theo bản sửa mới nhất của ngày. Người được sửa nhận thông báo kèm lý do.
    - **Đơn sửa giờ vào – ra (quên chấm công, máy chấm công lỗi) do Phòng Nhân sự duyệt, không qua trưởng bộ phận** (người dùng chốt 14/12/2026):
      - Ai có quyền "Chấm công toàn công ty" (`attendance.company`, mặc định của Phòng Nhân sự) thấy đơn của cả công ty ở Quản lý → Duyệt đơn và duyệt hoặc từ chối được. Trưởng bộ phận không còn thấy loại đơn này trong Duyệt đơn.
      - Đơn mới không ghi người duyệt; form và chi tiết đơn ghi "Phòng Nhân sự". Người bấm duyệt hoặc từ chối được ghi vào trường `approver`. Không tự duyệt đơn của mình.
      - Khi có đơn mới, các tài khoản có role HR User hoặc HR Manager nhận thông báo. Người chỉ được bật riêng quyền này (không có role HR) chưa nhận thông báo, vẫn thấy đơn trong Duyệt đơn.
      - Đơn tạo trước ngày này còn ghi trưởng bộ phận ở `approver` cũng chuyển sang Phòng Nhân sự duyệt.
      - Doctype THG Checkin Correction: `approver` không còn bắt buộc, thêm quyền HR User (đọc, sửa, duyệt), bỏ quyền của Leave Approver. Cần `bench migrate`.
      - **Duyệt là chốt giờ luôn** (người dùng chốt 14/12/2026, vì máy lỗi thì Phòng Nhân sự vẫn phải đặt lại giờ bằng tay): bấm "Duyệt, chốt giờ" mở sheet sửa giờ, giờ điền sẵn theo đơn (ô nhân viên để trống thì lấy giờ đang tính), kèm log máy và quỹ tháng sau khi sửa. Phòng Nhân sự sửa nếu cần rồi bấm "Duyệt đơn và lưu giờ": đơn được duyệt và một THG Attendance Adjustment được tạo trong cùng request (trường mới `checkin_correction` ghi mã đơn). Ghi chú duyệt là "Giờ đã chốt: vào …, ra …". Người gửi nhận một thông báo "Đơn sửa giờ vào – ra … đã được duyệt" kèm giờ. Từ chối vẫn như cũ, bắt buộc lý do.
      - Bảng công toàn công ty ghi "đơn sửa giờ chờ duyệt" ở ngày có đơn đang chờ. Bấm vào người đó thì sheet mở thẳng chế độ duyệt đơn, không sửa tay riêng, để đơn không bị bỏ lại.
      - Đơn duyệt trong Desk (không qua app) cũng tạo bản sửa giờ theo giờ trong đơn, ô trống giữ giờ máy; không còn thêm Employee Checkin.
    - **Danh sách:** Phòng Nhân sự xem toàn công ty. Trưởng bộ phận xem người báo cáo trực tiếp cho mình (Reports To).
    - **Còn chờ xác nhận:**
      - **IT:** máy chấm công đẩy log về Frappe nhanh tới đâu. Nếu chậm hơn vài phút, người đã chấm vẫn bị nhắc, nên chỉ bật công tắc chung khi IT xác nhận.
      - **IT:** cấu hình thông báo đẩy.
        - Tạo cặp khóa VAPID và ghi `thg_vapid_public_key`, `thg_vapid_private_key`, `thg_vapid_subject` vào site_config.
        - Cài `pywebpush` vào bench. Thiếu phần này thì nhắc chỉ hiện trong app.
        - Kiểm tra Notification Settings: Notification Log loại Alert có gửi kèm email không. Nếu có, mỗi lần nhắc sẽ thành một email.
      - **Phòng Nhân sự:** có được sửa giờ của tháng đã chốt lương không. App đang cho sửa mọi ngày đã qua.
      - **Phòng Nhân sự:** người trong Phòng Nhân sự có được tự sửa giờ của chính mình không. App đang cho phép.
      - **Phòng Nhân sự:** Attendance do Frappe HR tự đánh dấu có cần đọc theo bản sửa không. Hiện bản sửa chỉ áp dụng trên app.
    - **Đã sửa ngày 14/12/2026:** đơn sửa giờ đã duyệt trước đây chỉ *thêm* Employee Checkin, nên sửa giờ vào muộn hơn log máy không có tác dụng. Nay duyệt đơn tạo THG Attendance Adjustment. Employee Checkin đã tạo từ các đơn duyệt trước ngày này vẫn còn (device_id bắt đầu bằng "THG Mobile ·"); Phòng Nhân sự quyết định có xóa không.
15. Đơn xin nghỉ việc. **Đã chốt ngày 14/12/2026:**
    - **Tạm ẩn ngày 15/12/2026 (người dùng: chưa sử dụng):** cờ `FEATURES.resignation` (`frontend/src/lib/features.js`) và `RESIGNATION_ENABLED` (`api.py`) đang tắt. Ẩn lựa chọn Đơn xin nghỉ việc, khối đơn của tôi ở Đơn từ, mục Quản lý → Nghỉ việc, các việc nghỉ việc ở Trang chủ và chấm đỏ; link trực tiếp về Trang chủ; server từ chối tạo đơn mới. Code, doctype và dữ liệu giữ nguyên; bật lại cả hai cờ là dùng được như mô tả bên dưới.
    - **Nơi lưu:** doctype riêng `THG Resignation Request` (mã `NV-năm-số`), kèm bảng con bàn giao và lịch sử duyệt.
    - **Luồng duyệt:** trưởng bộ phận (người quản lý trực tiếp, Reports To) → Phòng Nhân sự → Ban Giám đốc. Bước nào cũng duyệt hoặc từ chối được; từ chối bắt buộc ghi lý do. Nhân viên không có người quản lý trực tiếp thì đơn tới thẳng Phòng Nhân sự. **Sửa ngày 15/12/2026 (lỗi lặp người duyệt):** người quản lý trực tiếp thuộc Ban Giám đốc hoặc Phòng Nhân sự (ví dụ trưởng bộ phận báo cáo cho Giám đốc) thì bỏ bước trưởng bộ phận, đơn tới thẳng Phòng Nhân sự; người đó duyệt ở bước của mình. Không ai tự duyệt đơn của chính mình. Patch `fix_resignation_manager_step` chuyển các đơn đang chờ ở bước bị lặp sang Phòng Nhân sự.
    - **Báo trước:** app tự tính theo loại hợp đồng trên hồ sơ (trường mới `thg_contract_type` của Employee), theo Bộ luật Lao động 2019: không xác định thời hạn 45 ngày, 12–36 tháng 30 ngày, dưới 12 tháng 3 ngày làm việc, thử việc không cần. Báo trước thiếu vẫn gửi được; form cảnh báo trước khi gửi và đơn mang cờ "Báo trước thiếu" ở danh sách và chi tiết.
    - **Nội dung đơn:** ngày làm việc cuối, lý do chọn từ danh sách (Lương thưởng, Môi trường làm việc, Định hướng cá nhân, Lý do gia đình, Sức khỏe, Học tập, Khác) kèm ghi chú (bắt buộc khi chọn Khác), người nhận bàn giao, việc cần bàn giao. **Sửa ngày 15/12/2026: bỏ chữ ký trên app.** Nhân viên bắt buộc ký đơn giấy và nộp cho Phòng Nhân sự; đơn trên app mang tính thông báo. Đơn gửi trước ngày này vẫn hiện chữ ký hoặc file đã đính kèm. (Lịch sử: ngày 14/12/2026 từng bắt buộc chữ ký trên app hoặc ảnh/PDF đơn đã ký.) **Sửa ngày 14/12/2026:** mặc định ký thẳng trên màn hình (ảnh PNG lưu vào trường `signature`); ai không ký được trên máy thì tải ảnh hoặc PDF đơn đã ký trên giấy (`letter`). Cần một trong hai. File mở qua `resignation_file` để trưởng bộ phận, Ban Giám đốc, Kế toán xem được dù không có quyền đọc doctype trong Desk.
    - **Rút đơn:** người gửi rút được khi đơn chưa qua bước Ban Giám đốc. Mỗi người chỉ có một đơn đang xử lý hoặc đã duyệt.
    - **Sau khi duyệt:** tạo danh sách bàn giao tài sản, tài chính (Laptop và thiết bị, Thẻ từ — Phòng Nhân sự; Tạm ứng chưa hoàn, Công nợ chưa quyết toán — Kế toán). Mỗi mục: Chưa xong / Đã xong / Không áp dụng, kèm ghi chú và người kiểm. Ghi ngày nộp đơn, ngày nghỉ và lý do vào Employee (`resignation_letter_date`, `relieving_date`, `reason_for_leaving`); **không** đổi trạng thái Employee sang Left.
    - **Trên app:** Đơn từ → Tạo đơn mới → Đơn xin nghỉ việc (nhóm riêng). Quản lý → Nghỉ việc cho người duyệt và Kế toán (Chờ bạn duyệt / Đang duyệt / Đang bàn giao / Đã xong).
    - **Phỏng vấn nghỉ việc** (thêm ngày 15/12/2026, người dùng báo thiếu; đã dựng theo phương án mặc định dưới đây, **chờ Phòng Nhân sự xác nhận**):
      - Mở khi Ban Giám đốc duyệt đơn, chạy song song với bàn giao. Lưu ngay trên `THG Resignation Request` (các trường `exit_*`), không dùng doctype Exit Interview chuẩn của Frappe HR vì chưa biết phiên bản Frappe HR của THG.
      - Trạng thái: Chưa hẹn → Đã hẹn → Đã phỏng vấn. **Sửa cùng ngày (người dùng: giữ đơn giản):** không có bước ghi kết quả hay "Không phỏng vấn"; qua giờ hẹn thì tự tính là Đã phỏng vấn. Việc của Phòng Nhân sự chỉ là hẹn lịch, đổi lịch (trước giờ hẹn) và kiểm bàn giao.
      - Phòng Nhân sự hẹn lịch (thời gian, địa điểm hoặc link họp), đổi lịch được; người nghỉ nhận thông báo. Người của Phòng Nhân sự tự nghỉ thì không tự phỏng vấn mình.
      - **Bỏ phiếu khảo sát (người dùng 15/12/2026):** người nghỉ chỉ xem lịch hẹn. Phòng Nhân sự chỉ cần đặt lịch.
      - **Lịch hẹn theo mốc 30 phút** (người dùng 15/12/2026), dùng chung cho phỏng vấn nghỉ việc và phỏng vấn ứng viên: chọn ngày (không chọn được ngày đã qua) và giờ từ danh sách 08:00–17:30, **bỏ giờ nghỉ trưa 12:00–13:30** (người dùng chốt cùng ngày: không có buổi 12:00, 12:30, 13:00); chọn hôm nay thì chỉ còn các mốc sau giờ hiện tại. Server từ chối giờ ngoài danh sách. Mốc giờ ở `frontend/src/lib/slots.js`.
      - **Lịch phỏng vấn ứng viên** (người dùng 15/12/2026: gửi lịch xong không thấy chỗ xem lại): Quản lý → Tuyển dụng → Hồ sơ ứng tuyển có nhóm "Lịch phỏng vấn", chỉ để xem thông tin. Chia Sắp tới (gần nhất trước) và Đã qua; mỗi dòng ghi tên, giờ hẹn, vị trí và địa điểm. Nhóm "Đã xử lý" cũ của Phòng Nhân sự tách thành "Lịch phỏng vấn" và "Đã loại". Trưởng bộ phận cũng thấy nhóm này cho ứng viên trong phạm vi của mình.
      - Màn chi tiết đơn: mục Phỏng vấn nghỉ việc có một khung cố định cho mọi đơn (Trạng thái, Lịch hẹn, Địa điểm).
      - Ai thấy gì: người nghỉ thấy lịch hẹn; Phòng Nhân sự hẹn và đổi lịch; Ban Giám đốc chỉ thấy trạng thái và lịch hẹn; trưởng bộ phận và Kế toán không thấy phần này.
      - Quản lý → Nghỉ việc: đơn đã duyệt còn bàn giao **hoặc** chưa xong phỏng vấn nằm ở Đang xử lý (chip "Chờ phỏng vấn"). Trang chủ của Phòng Nhân sự đếm người nghỉ chưa được hẹn.
      - **Cần Phòng Nhân sự xác nhận:** phỏng vấn có bắt buộc trước ngày làm việc cuối không (app đang không chặn); đơn đã duyệt trước ngày 15/12/2026 không có phần phỏng vấn, cần mở bổ sung hay bỏ qua.
    - **Còn chờ xác nhận:**
      - **Phòng Nhân sự:** ai giữ vai trò Ban Giám đốc. App tạo role `THG Director`; cần gán cho đúng người.
      - **Kế toán:** dùng role chuẩn `Accounts User` / `Accounts Manager` của Frappe. **Người dùng cho biết ngày 14/12/2026:** ở THG, kế toán và Phòng Nhân sự là một, nên bản minh họa chỉ còn tài khoản HR Executive (giữ cả vai trò Phòng Nhân sự và Kế toán). Vai trò Kế toán vẫn có trong app cho trường hợp tách người sau này.
      - **Phòng Nhân sự:** THG đã lưu loại hợp đồng ở chỗ khác chưa (Employee Contract, trường riêng). Nếu chưa, HR phải điền `thg_contract_type` cho từng người; trống thì app không tính được báo trước.
      - **Phòng Nhân sự:** danh sách mục bàn giao là mẫu theo ví dụ (laptop, thẻ từ, tạm ứng). Cần danh sách thật.
      - ~~Chữ ký vẽ trên app có hợp lệ không.~~ Đã trả lời 15/12/2026: không ký trên app, nhân viên ký đơn giấy.
      - Ngày làm việc (hợp đồng dưới 12 tháng) chỉ trừ thứ Bảy, Chủ nhật, chưa trừ ngày lễ.
      - Người gửi có được rút đơn sau khi Ban Giám đốc đã duyệt không. App đang không cho, phải liên hệ Phòng Nhân sự.

16. Ban Giám đốc, quyền theo tính năng. **Đã chốt ngày 14/12/2026** (tạm thời, theo yêu cầu người dùng):
    - **Ban Giám đốc là người quản lý danh sách nhân viên:** Quản lý → Nhân viên. Xem, tìm (tên, chức danh, mã), lọc theo bộ phận, danh sách nhóm theo bộ phận. Mở một người để gắn vai trò (Trưởng bộ phận, Phòng Nhân sự, Ban Giám đốc, Kế toán), đổi người quản lý trực tiếp (`reports_to`), đổi bộ phận, bật/tắt riêng từng quyền. Bấm Lưu thì hiện danh sách thay đổi để xác nhận.
    - **Quyền theo tính năng:** mỗi vai trò cho sẵn một bộ quyền; bật/tắt riêng lưu thành ngoại lệ của người đó (trường mới `Employee.thg_permission_overrides`, JSON). Danh sách quyền: Chấm công toàn công ty, sửa giờ và duyệt đơn sửa giờ vào – ra (thêm 14/12/2026), Đăng bản tin, Tạo/sửa/gỡ tin tuyển dụng, Duyệt đề nghị tuyển dụng (bước Phòng Nhân sự), Sàng lọc hồ sơ ứng tuyển, Quản lý nhân viên. Năm quyền đầu mặc định của Phòng Nhân sự, quyền cuối của Ban Giám đốc. Các bước duyệt theo chuỗi (đơn của nhóm, ba bước đơn nghỉ việc, bước Ban Giám đốc của đề nghị tuyển dụng) vẫn đi theo vai trò, không bật riêng được.
    - **Vai trò ↔ role Frappe:** Trưởng bộ phận ↔ `Leave Approver`; Phòng Nhân sự ↔ `HR User`, `HR Manager`; Ban Giám đốc ↔ `THG Director`; Kế toán ↔ `Accounts User`, `Accounts Manager`. Gắn vai trò thì thêm role đầu tiên của nhóm; gỡ thì gỡ mọi role trong nhóm. App không đụng `System Manager`. Người có người báo cáo trực tiếp tự là Trưởng bộ phận trên app.
    - **Chặn:** không tự gỡ vai trò Ban Giám đốc, không tự tắt quyền Quản lý nhân viên của chính mình; không chọn người quản lý đang báo cáo (trực tiếp hoặc gián tiếp) cho chính nhân viên đó; nhân viên chưa có User thì không gắn vai trò được.
    - **Ban Giám đốc không bị chấm công:** không có khối Chấm công ở Trang chủ, không có Bảng công, không nhắc chấm công, không tính đi muộn, không nằm trong bảng chấm công bộ phận và công ty. Ở Tạo đơn mới chỉ còn Nghỉ phép và Đơn xin nghỉ việc (bốn loại đơn còn lại đều ghi vào bảng công).
    - **Ban Giám đốc tạm thời không gửi đơn, chỉ làm việc quản lý** (người dùng 14/12/2026): không có tab Đơn từ, không có thẻ phép và "Đơn chờ duyệt" của mình ở Trang chủ, không nhận thông báo kết quả đơn. Mở link tạo đơn, danh sách đơn, số dư phép thì về Trang chủ; server từ chối `create_request` và `create_resignation` với role `THG Director`. Thanh tab của Ban Giám đốc còn bốn mục: Trang chủ, Quản lý, Tin tức, Cá nhân.
    - **(Đã bỏ ngày 23/12/2026, người dùng: Ban Giám đốc chỉ duyệt ứng viên vòng cuối sau phỏng vấn. Phòng Nhân sự duyệt là bước cuối của đề nghị; patch `retire_requisition_director_step` chuyển đề nghị đang chờ Ban Giám đốc sang `Open & Approved`.)** **Đề nghị tuyển dụng thêm bước Ban Giám đốc:** Phòng Nhân sự duyệt thì đề nghị sang "Chờ Ban Giám đốc duyệt" (Job Requisition giữ trạng thái `Pending`, bật cờ mới `thg_director_pending`); Ban Giám đốc duyệt mới thành `Open & Approved` để Phòng Nhân sự đăng tin, hoặc từ chối (bắt buộc ghi lý do). Ban Giám đốc không tạm hoãn. Ban Giám đốc nhận thông báo khi có đề nghị chờ.
    - **Tab Quản lý:** việc chờ chỉ hiện bằng chấm đỏ trên icon, không ghi số (thay cho số và "9+").
    - **Còn chờ xác nhận:**
      - **Phòng Nhân sự:** ai giữ role `THG Director`. Người đầu tiên phải được quản trị Frappe gán trong Desk; sau đó Ban Giám đốc tự gắn cho người khác trên app.
      - **Phòng Nhân sự, quản trị Frappe:** gỡ vai trò Phòng Nhân sự trên app gỡ luôn cả `HR Manager`. Có chấp nhận không, hay chỉ Desk mới được gỡ `HR Manager`.
      - **Phòng Nhân sự:** Trưởng bộ phận trên app ứng với role `Leave Approver`. THG có dùng role khác cho người duyệt không.
      - Danh sách sáu quyền là đề xuất. Cần THG xác nhận có tách thêm hay gộp bớt.
      - Người dùng Desk vẫn thấy đề nghị ở trạng thái `Pending` trong lúc chờ Ban Giám đốc (trạng thái chuẩn của Job Requisition không có bước này). Nếu cần thấy trong Desk thì dùng Workflow của Frappe thay cho cờ.
      - Khi Ban Giám đốc cần gửi đơn trở lại: ai duyệt đơn nghỉ của Ban Giám đốc (đặt Leave Approver trên hồ sơ, hay Phòng Nhân sự duyệt trong Desk). Form đơn hiện ghi "Chưa đặt người duyệt, Phòng Nhân sự xử lý" cho người không có người duyệt.
      - Trên Frappe thật, người trong Ban Giám đốc có người báo cáo trực tiếp cũng là Trưởng bộ phận trên app, nên thấy thêm Duyệt đơn, Bộ phận, Đánh giá của những người đó. Bản minh họa chưa thể hiện phần này.
      - "Không bị chấm công" hiện áp cho mọi người giữ role `THG Director`. Nếu có người trong Ban Giám đốc vẫn chấm công thì cần một cờ riêng trên Employee.
17. Xuất Excel đi muộn, về sớm, thiếu giờ ra. **Đã chốt ngày 14/12/2026:**
    - **Ai:** chỉ người có quyền "Chấm công toàn công ty" (mặc định Phòng Nhân sự). Trưởng bộ phận không xuất được.
    - **Ở đâu:** Quản lý → Chấm công công ty, cuối mục quỹ đi muộn của tháng. Xuất theo bộ phận đang lọc, hoặc toàn công ty.
    - **Nội dung:** cả tháng, hai sheet, thời lượng ghi bằng giờ và phút. "Tổng hợp": mỗi người một dòng (tình trạng quỹ, số lần đi muộn, về sớm, số ngày thiếu giờ ra, tổng thời gian muộn + sớm, quỹ còn lại, vượt quỹ). "Chi tiết": mỗi lần một dòng (ngày, thứ, giờ vào, giờ ra, số phút, ghi chú: thiếu giờ ra, nghỉ nửa ngày đã duyệt, đơn chờ duyệt, đã sửa giờ kèm lý do).
    - **Không tính** ngày không có giờ vào, ngày nghỉ phép hay làm từ xa đã duyệt. Hôm nay chưa chấm ra không tính là thiếu giờ ra.
    - Server trả dữ liệu (`get_attendance_export`), app dựng file .xlsx ngay trên máy, không cần thư viện. File chứa dữ liệu nhân sự thật; người xuất tự chịu trách nhiệm lưu và gửi.
    - **Còn chờ xác nhận:** Phòng Nhân sự có cần thêm cột (lương, mức trừ) hay mẫu riêng để nhập vào phần mềm lương không.
18. Cơm trưa. **Đã chốt ngày 15/12/2026:** hạn 10:20 cùng ngày; mặc định có ăn; tự tạo Additional Salary khi phiếu ngày công phát hành; Phòng Nhân sự và Kế toán xem số suất.
    - **Lối vào:** công tắc "Hôm nay" ở Trang chủ, kèm liên kết "Cả tháng"; Cá nhân → Cơm trưa. Không thêm tab riêng: thanh dưới của Phòng Nhân sự, trưởng bộ phận, Ban Giám đốc đã đủ 5 tab.
    - **Màn Cơm trưa (15/12/2026):** số chính là tiền trừ lương cả kỳ = (ngày đã ăn + ngày sắp tới đang để có ăn) × 15.000 ₫, kèm phép tính; ví dụ kỳ 25/10 – 24/11 có 22 ngày T2–T6, ăn đủ thì 330.000 ₫. Có nút "Chọn tất cả / Bỏ chọn tất cả" cho các ngày còn đổi được trong kỳ đang xem.
    - **Bổ sung 15/12/2026 (theo góp ý UX, bản đã chỉnh):** Trang chủ chỉ hiện cơm trưa **hôm nay** (người dùng chốt: không hiện ngày mai): trước 10:20 bật/tắt được, qua 10:20 hiện "Đã chốt lúc 10:20" và khóa công tắc; ngày nghỉ / từ xa / công tác / lễ ghi rõ lý do, không có công tắc; cuối tuần không có khối này. Nút hàng loạt "Bỏ ăn các ngày tới" / "Ăn tất cả ngày tới" chỉ áp cho ngày còn mở của kỳ đang xem, kèm toast "Hoàn tác" trả đúng các ngày vừa đổi. Chạm ô đã khóa thì báo lý do. Không cho bật lại "Có ăn" ở ngày từ xa, nghỉ, công tác đã duyệt (dữ liệu lấy từ Frappe; muốn ăn thì hủy đơn trước). Không hiện toast sau mỗi lần chạm. Mất mạng: không lưu, ô quay về trạng thái cũ. Mở lại app sau khi để nền hoặc tới 10:20: tải lại dữ liệu.
    - **Lưu ở đâu:** doctype `THG Lunch Choice` chỉ lưu ngày người dùng bỏ ăn. Ngày không có bản ghi được tính là có ăn.
    - **Tính tiền:** số suất của kỳ = số ngày T2–T6 có ăn và đã qua 10:20, trong kỳ lương 25–24. Phiếu ngày công thêm hai trường `lunch_count`, `lunch_amount`. Phát hành lại kỳ thì Additional Salary cũ của cùng khoản và cùng ngày bị hủy rồi tạo lại.
    - **Ngày bắt đầu:** `thg_lunch_start` trong site_config (dạng YYYY-MM-DD). Chưa đặt thì không trừ lương; ngày trước mốc hiện "Chưa áp dụng". Mục này tránh tính tiền cho những ngày trước khi có tính năng.
    - **Còn chờ xác nhận:**
      - **Kế toán:** tạo Salary Component "Tiền ăn trưa" loại Deduction trong Frappe. Chưa có thì app ghi lỗi vào Error Log và không trừ.
      - **Kế toán:** ngày vắng không có đơn (không nghỉ phép, không làm từ xa) hiện vẫn tính là có ăn nếu người đó không bỏ tích. Có giữ vậy không.
      - **Kế toán:** nghỉ nửa ngày vẫn tính có ăn. Thứ Bảy không có cơm.
      - **Đã chốt ngày 15/12/2026:** nhắc trước giờ khóa cơm trưa 20 phút cho mọi người còn có thể đổi lựa chọn hôm đó, không chỉ người đã đổi.

### Phương án mặc định cho bản dựng đầu (đề xuất, chờ THG xác nhận)

Người dùng yêu cầu dựng app hoàn chỉnh ngày 10/12/2026. Những chỗ trên chưa có quyết định thì bản dựng dùng phương án dưới đây. Mỗi dòng có thể đổi mà không phải làm lại cấu trúc app.

| Chủ đề | Phương án trong bản dựng | Lý do |
|---|---|---|
| Điều hướng | 5 tab: Trang chủ, Đơn từ, Quản lý (chỉ hiện với quản lý; từ 14/12/2026 là menu, mỗi mục một màn; mục có việc chờ chỉ có chấm đỏ, không ghi số; tab Quản lý cũng chỉ có chấm đỏ trên icon từ 14/12/2026; tab hiện với người có vai trò quản lý hoặc được bật riêng một quyền quản lý), Tin tức, Cá nhân | Thao tác nhân viên dùng nhiều nhất nằm ở tab thứ hai. Phần duyệt đơn tách riêng nên nhân viên không thấy mục thừa |
| Vai trò | Nhân viên (xem bản tin, không xem tin tuyển dụng), Trưởng bộ phận (duyệt đơn, xem bộ phận, đánh giá nhân viên trong nhóm, gửi đề nghị tuyển dụng, xem tin tuyển dụng, gửi ý kiến về hồ sơ ứng tuyển), Phòng Nhân sự (đăng bản tin từ PDF, duyệt đề nghị tuyển dụng, tạo/sửa/gỡ tin tuyển dụng), Ban Giám đốc (duyệt bước cuối đơn xin nghỉ việc và đề nghị tuyển dụng, quản lý nhân viên, vai trò và quyền, không bị chấm công; role `THG Director`), Kế toán (kiểm bàn giao tài chính khi nghỉ việc, role `Accounts User`/`Accounts Manager`). Một người có thể giữ nhiều vai trò. Phòng Nhân sự ánh xạ sang vai trò chuẩn HR User / HR Manager của Frappe HR, không tạo vai trò riêng | Người dùng chốt ngày 10/12/2026: chỉ HR được đăng, nhân viên chỉ xem |
| Loại đơn | Nghỉ phép, Công tác/WFH, Sửa giờ vào–ra, Làm thêm giờ (OT). Đổi ca bỏ ngày 14/12/2026 | Theo app tham chiếu. Danh sách loại nghỉ trong dữ liệu minh họa không phải danh sách thật của THG |
| Luồng duyệt | Một cấp: người duyệt nghỉ phép của nhân viên trong Frappe HR (Leave Approver) | Frappe HR mặc định một cấp. App tham chiếu có hai cấp (thẩm định → phê duyệt), THG cần cho biết có dùng không |
| Đánh giá | Nhân viên xem kỳ đánh giá của mình, làm tự đánh giá, xem điểm tổng hợp. Người được giao nhận xét thì chấm sao và viết nhận xét. **Nhân viên không thấy tên người nhận xét mình**, chỉ thấy điểm trung bình và nội dung nhận xét | Đây là phương án an toàn hơn, chờ HR quyết định chính sách |
| Bản tin | App đọc dữ liệu có cấu trúc (JSON) của từng số. PDF giữ làm bản gốc. Bản dựng dùng nội dung thật của số W49 | Tách chữ PDF bản tin lẫn gạch đầu dòng giữa các bài (xem mục 3) |
| Tin tuyển dụng | Form tạo/sửa tin trong app (tên vị trí, bộ phận, địa điểm, số lượng, hạn nhận hồ sơ, tóm tắt, các mục nội dung). Nội dung minh họa lấy từ 6 vị trí trên thehegeo.com | Theo quyết định của người dùng ngày 10/12/2026 |
| Đề nghị tuyển dụng | Job Requisition chuẩn, đủ sáu trạng thái: Pending ↔ Chờ duyệt, On Hold ↔ Tạm hoãn, Open & Approved ↔ Đã duyệt, Filled ↔ Đã tuyển đủ, Rejected ↔ Từ chối, Cancelled ↔ Đã hủy. Phòng Nhân sự duyệt, tạm hoãn hoặc từ chối (từ chối bắt buộc ghi lý do); đề nghị tạm hoãn vẫn duyệt hoặc từ chối được sau. Đánh dấu Đã tuyển đủ thì mặc định gỡ luôn tin tuyển dụng đang đăng (bỏ chọn được). Mức lương nhập bằng ô số (lương tháng, đơn vị đồng), lưu vào `expected_compensation` | Người dùng chốt ngày 10/12/2026. Việc tự gỡ tin khi tuyển đủ là đề xuất, cần THG xác nhận |
| Thông báo | Trung tâm thông báo trong app (đơn được duyệt hoặc bị từ chối, đơn chờ mình duyệt, bản tin mới, tin tuyển dụng mới). Chưa làm thông báo đẩy | Thông báo đẩy trên iOS cần cài PWA và cần cấu hình server riêng |
| Ngôn ngữ | Chỉ tiếng Việt | Chưa có yêu cầu song ngữ |
| Chưa làm | Tạo đề xuất, Hỗ trợ chuẩn bị nhận việc, chấm công vào–ra bằng app (check-in) | Chưa có mô tả nghiệp vụ. Không tự đặt ra |


### Dọn app (16/12/2026, người dùng chốt)

- **Tin tuyển dụng chỉ ở một nơi:** Quản lý → Tuyển dụng có thêm nhóm "Tin đăng" (danh sách tin và nút + tạo tin). Tab Tin tức chỉ còn bản tin, bỏ thanh chọn Bản tin / Tuyển dụng. Trang chủ bỏ khối "Vị trí đang tuyển". Link cũ `?tab=jobs` chuyển sang chỗ mới.
- **Giữ:** khối "Bản tin mới nhất" trên trang chủ; khối Ra ngoài đã gỡ theo quyết định 17/12/2026; nhãn trạng thái dạng viên có nền màu. DESIGN.md (mục Màu và Components) còn ghi "chấm + chữ, không nền pill" — lệch với quyết định này, cần cập nhật DESIGN.md khi chạy `impeccable-documenter` (không tự ghi đè).
- **Gọn lại (không đổi tính năng):** mục của mình trên trang chủ đổi tên "Đơn của bạn đang chờ"; liên kết đầu mục trên trang chủ dùng một kiểu chữ; menu Quản lý bỏ dòng phụ lặp tên; nút + ở thanh trên cùng nền xám (chỉ còn một nút đỏ đặc mỗi màn); nút hủy đơn, hủy đề nghị đặt cuối nội dung thay vì thanh dưới; quá quỹ, quá 20 phút dùng màu cảnh báo; bỏ các dòng, icon và khối lặp lại thông tin đã có trên cùng màn.

- **Chỉ hiện thông tin Frappe có (16/12/2026, người dùng nhắc lại):** bỏ những gì chỉ bản demo tạo ra hoặc app tự nghĩ ra: "kèm thông báo" khi đăng bản tin (server không gửi), "Đã nghỉ năm nay" của loại nghỉ không trừ quỹ (server luôn trả 0), câu "Số còn lại đã tạm trừ ngày chờ duyệt", dòng "Đang thử việc" ở phép năm của nhóm, "Phòng Nhân sự xử lý" khi đơn chưa có người duyệt (đổi thành "Liên hệ Phòng Nhân sự"), "Số ngày làm việc" của đơn Công tác / Làm từ xa, "sửa …" ở tin tuyển dụng, bước "Gỡ tin tuyển dụng", "Công ty duyệt" ở tạm ứng phép, "/tháng" ở mức lương dự kiến. Dòng "Người duyệt" bỏ khỏi Nội dung đơn ở mọi trạng thái (Quá trình xử lý đã ghi). Server sửa cho khớp: form Công tác / Làm từ xa hiện đúng trưởng bộ phận trực tiếp; lý do duyệt, từ chối đơn nghỉ (lưu ở Comment) hiện lại trong Quá trình xử lý; người xác nhận Ra ngoài hiện họ tên.

- **Đăng nhập bằng Keycloak (16/12/2026, người dùng chốt, thay quyết định 11/12/2026 bỏ SSO):** bản chạy thật đăng nhập bằng Keycloak qua trang `/login` của Frappe (Social Login Key), trang ngoài nên app không vẽ; xong thì quay lại đúng màn đang mở (`redirect-to`). Màn Đăng nhập của app theo phương án B: phần trên là khối mực (như thẻ phép Trang chủ) với logo bản nền tối, đường mặt cắt địa tầng nét mảnh, tiêu đề và một câu giới thiệu; tấm trắng bo hai góc trên chứa một nút "Đăng nhập" và dòng "Cần hỗ trợ? Liên hệ Phòng Nhân sự". Thanh trạng thái cùng màu khối mực khi ở màn này. Bỏ ô email, mật khẩu và thẻ "tài khoản đã nhớ". Bản minh họa: dòng "Tài khoản thử" mở bottom sheet chọn tài khoản. Câu giới thiệu "Đơn từ, chấm công, cơm trưa và bản tin của THG" do app đặt, chờ người dùng sửa nếu cần.

## Brand Commitments

- Tên công ty: THG / THEHEGEO.
- **App dùng bộ màu của THG** (người dùng chốt ngày 10/12/2026, thay cho quyết định dùng màu `Moodboard/2`). Màu lấy từ CSS của thehegeo.com: màu thương hiệu chính là đỏ `--brand-red #c1152b`. Font của website là Manrope. Chi tiết token thuộc về DESIGN.md.
- Chưa có file logo hay hướng dẫn nhận diện chính thức của THG trong dự án.

## Evidence on Hand

- `Moodboard/1/`: 9 ảnh app tham chiếu (menu quản lý, quản lý yêu cầu, đăng ký nghỉ, danh sách loại nghỉ, đăng ký OT). Các ảnh có tên nhân viên thật của đơn vị khác. Không chép vào sản phẩm.
- Trang tuyển dụng thehegeo.com: nội dung thật, đã đọc ngày 10/12/2026.
- CSS của thehegeo.com (đọc ngày 10/12/2026): biến màu thương hiệu, font Manrope (có bộ ký tự tiếng Việt), `--radius: .625rem`.
- `Moodboard/Docs/News/`: một số bản tin thật (W49/2026). Dùng làm nội dung mẫu cho màn bản tin.
- `Moodboard/Docs/EAKRA/`: tài liệu cấu hình phân hệ Performance (`employee-performance-feedback.md`), danh sách KRA và tiêu chí nhận xét (`KRA.xlsx`, `Employee Feedback Criteria.xlsx`), 15 ảnh chụp Frappe Desk. Ảnh có tên, mã nhân viên và email thật. Không chép vào sản phẩm.
- **Chưa có, không được bịa:** số liệu sử dụng, khảo sát hay phản hồi nhân viên, PDF tin tuyển dụng mẫu, ảnh chụp Frappe HR của THG, danh sách loại nghỉ thật của THG, file logo THG.

## Product Principles

1. **Dữ liệu Frappe HR là nguồn đúng duy nhất.** App hiển thị và ghi dữ liệu Frappe HR, không giữ bản sao số dư hay trạng thái đơn tự tính.
2. **Việc nhân viên làm nhiều nhất phải nhanh nhất.** Xem số dư phép và gửi đơn nghỉ là tác vụ chính, các mục khác không được chen lên trước. Đây là giả định, cần kiểm chứng bằng cách hỏi nhân viên.
3. **Người duyệt thấy ngay việc của mình.** Đơn đang chờ mình thẩm định hoặc phê duyệt hiện rõ, có trạng thái, không phải dò trong danh sách dài. **Mở rộng ngày 15/12/2026 (người dùng: sau khi Ban Giám đốc duyệt, Phòng Nhân sự không biết thông tin mới ở đâu và cần làm gì):** việc *sau* khi duyệt cũng phải hiện như việc chờ duyệt. Đã chốt bốn phần:
   - **Thông báo cho người làm bước tiếp theo**, câu thông báo ghi việc cần làm ("Ban Giám đốc đã duyệt đề nghị tuyển X" · "Việc tiếp theo: đăng tin tuyển dụng"). Không báo thêm cho người gửi.
   - **Việc cần làm ở Trang chủ** đếm cả việc sau khi duyệt: đề nghị tuyển dụng đã duyệt chờ đăng tin, người nghỉ việc chưa hẹn phỏng vấn, mục bàn giao nghỉ việc người đó phải kiểm. Mỗi dòng mở thẳng nhóm "Việc của bạn" của danh sách tương ứng.
   - **"Việc của bạn"** là phần đầu của Quản lý → Nghỉ việc và Quản lý → Tuyển dụng → Đề nghị tuyển dụng, chia nhóm theo việc cần làm. Đề nghị: chờ bạn duyệt, đã duyệt chờ đăng tin. Nghỉ việc (**sửa cùng ngày** vì phải dò nhiều): hai nhóm, "Chờ bạn duyệt" và "Bàn giao và phỏng vấn". Nhóm sau mỗi người nghỉ một dòng, dòng ghi luôn các việc người xem phải làm ("Hẹn phỏng vấn · Kiểm 4 mục bàn giao"), ngày làm việc cuối gần nhất xếp trước, còn từ 3 ngày trở xuống thì có chip "Còn n ngày". "Đang xử lý"/"Đang xét duyệt" chỉ còn việc đang ở người khác. Trưởng bộ phận chỉ gửi đề nghị thì không có phần này.
   - **Dòng "Tiếp theo" ở đầu màn chi tiết** (đơn nghỉ việc, đề nghị tuyển dụng): bước vừa xong (ai, lúc nào) và việc kế tiếp; việc của người đang xem ghi là "Việc của bạn", khớp với nút chính cuối màn.
   - Không làm nhóm "Sắp phỏng vấn" cho hồ sơ ứng tuyển và không thêm bước sau buổi phỏng vấn ứng viên (người dùng 15/12/2026).
4. **Tin tức là phần phụ, không che tác vụ nhân sự.** Tin tuyển dụng và bản tin có chỗ riêng, đọc thoải mái trên điện thoại.
5. **Mượn tính năng từ app tham chiếu, không mượn cách gọi hay dữ liệu.** Mọi nhãn, loại nghỉ và cấp duyệt phải khớp cách THG đang dùng.

## Accessibility & Inclusion

Tiếng Việt có dấu là ngôn ngữ chính. Trang tuyển dụng có bản EN, nhưng chưa rõ app có cần song ngữ không. Ngoài mức tối thiểu trong CLAUDE.md, chưa có yêu cầu riêng.


## Ra ngoài — đã gỡ ngày 17/12/2026

- **Bỏ chức năng Ra ngoài (17/12/2026, người dùng chốt):** gỡ khỏi Trang chủ, Quản lý và các màn lịch sử/xác nhận; ngừng tạo, cập nhật, duyệt lượt ra ngoài và ngừng cộng giờ làm bù từ lượt ra ngoài vào mốc đủ công, bảng công và quỹ giờ. Quyết định này thay thế toàn bộ quy tắc Ra ngoài trước đó, kể cả việc công ty được lead xác nhận. Giữ dữ liệu THG Outing cũ để đối chiếu; API cũ báo chức năng đã gỡ. Giờ vào–ra từ máy và quy tắc đi muộn/về sớm thông thường giữ nguyên. Chưa kiểm chứng trên Frappe thật.

Các mục dưới đây là lịch sử quyết định, không còn áp dụng.

- **Đề xuất được người dùng yêu cầu triển khai thử:** Trang chủ, dưới Chấm công có thẻ Ra ngoài. Chọn Việc riêng hoặc Đi họp, việc công ty, nhập nội dung ngắn; giờ ra và giờ về lấy từ server. Họp trong văn phòng không ghi nhận. Người không thuộc diện chấm công không có luồng cá nhân này.
- **Quên bấm:** tách Đã quay lại (giờ hiện tại) với Bổ sung giờ trước đó. Có thể bổ sung cả lượt hoặc đề nghị sửa giờ, mục đích, nội dung; bắt buộc lý do. Thông tin gốc giữ nguyên tới khi quản lý xác nhận. Track Changes của THG Outing giữ lịch sử sửa và kết quả.
- **Phương án tạm để xem thử, chưa phải nội quy được xác nhận:** ngưỡng 20 phút cho mỗi lượt việc riêng; vượt mốc, việc công ty và bản bổ sung chuyển xác nhận. Chưa trừ giờ nghỉ trưa khỏi thời lượng, chưa kết nối lịch công tác để tự xác nhận, chưa cộng dồn theo ngày, không tự trừ công hay tiền lương. Chỉ nhận bổ sung/sửa trong 31 ngày gần nhất, kỳ cũ liên hệ HR.
- **Quyền:** nhân viên chỉ đọc/ghi lượt của mình. Quản lý trực tiếp xem và xác nhận người báo cáo trực tiếp; người có quyền attendance.company xem toàn công ty. Không tự xác nhận lượt của mình. API kiểm quyền, chống hai lượt đang mở và khoảng giờ khai báo trùng; kiểm phiên bản khi xác nhận.
- **Màn quản lý:** Quản lý → Ra ngoài; Cần xem xét / Đang ra ngoài / Lịch sử. Lịch sử 31 ngày và mọi lượt chưa xử lý, nhóm theo ngày. Lượt chưa về từ ngày trước hoặc sau 18:30 hiện lời nhắc bổ sung tại chỗ; không suy diễn là vi phạm, chưa gửi thông báo đẩy nhắc cuối ca.
- **Cần xác nhận:** 20 phút mỗi lượt hay cả ngày; khung giờ làm việc và loại trừ nghỉ trưa; hạn bổ sung thực tế; phạm vi giám đốc xem; cách xử lý theo nội quy. Cần thử với ba nhiệm vụ ra việc riêng, họp ngoài và quên bấm về, kiểm tra hoàn thành, chọn đúng loại và hiểu đúng giờ ghi nhận.
- **Triển khai Frappe:** DocType THG Outing và API thg_mobile.outings; chạy migrate trên môi trường dev trước. Chưa kiểm trên Frappe HR thật; bản xem thử dùng adapter mock và dữ liệu minh họa.

- **Chỉnh theo người dùng (15/12/2026):** Nút bắt đầu và bổ sung lượt chỉ nằm ở Trang chủ. Lượt đang mở có nút Đã quay lại ở cả Trang chủ và Lịch sử, chốt giờ hiện tại sau xác nhận; lượt đã kết thúc chỉ còn Đề nghị sửa. Trang cá nhân của tính năng đổi tên thành Lịch sử, bỏ sub-header và mô tả dài; xem thông tin, đề nghị sửa và kết thúc lượt đang mở. Lượt đang mở hiện đầu Lịch sử. Trang chủ và Lịch sử cùng có bộ đếm giờ cập nhật mỗi giây, ngưỡng tối đa 20 phút luôn hiện cho việc riêng; vượt 20:00 chuyển chữ thời gian sang đỏ và ghi Vượt ngưỡng. Lượt đã xong dừng bộ đếm. Việc công ty giữ ngoại lệ không áp dụng ngưỡng việc riêng. Timer dùng giờ server làm mốc, không đọc từng giây qua live region.

- **Rút gọn và kết thúc lượt (15/12/2026, người dùng):** thẻ chưa ra ngoài chỉ còn ngưỡng, nút Ra ngoài và Bổ sung giờ. Đã quay lại chốt giờ trực tiếp, không mở xác nhận/giải trình cho việc riêng trong 20 phút hoặc việc công ty. Chỉ việc riêng vượt 20:00 mở giải trình sau khi giờ về đã được ghi, thời lượng không tăng trong lúc nhập lý do. Lý do lúc bắt đầu vẫn giữ trên bản ghi; giải trình chỉ bổ sung lý do vượt thời gian.

- **Quản lý ra ngoài (15/12/2026, người dùng):** Lịch sử chỉ gồm lượt đã kết thúc, được duyệt (approved), không có đề nghị sửa chờ xử lý. Cần xem xét chứa lượt đã ghi nhận nhưng chưa duyệt, đang chờ, chưa được xác nhận hoặc có đề nghị sửa; Đang ra ngoài chứa lượt chưa có giờ về. Lượt recorded đã kết thúc được quản lý duyệt để chuyển vào Lịch sử. Bố cục quản lý thu gọn: tên, bộ phận và mục đích, nội dung, khung giờ và thời lượng nhỏ; không lặp trạng thái chờ trên mọi dòng. Trạng thái rỗng theo từng nhóm, tách khoảng cách với thanh chuyển.
- **Ra ngoài bằng quét mặt (16/12/2026, người dùng chốt):** nhân viên không tự bấm Ra ngoài / Đã quay lại / Bổ sung giờ trong app nữa, mà quét mặt ở máy chấm công khi ra và khi quay lại (máy ghi IN/OUT vào Employee Checkin). Giờ vào = lần quét IN sớm nhất trong ngày; giờ ra = lần quét OUT muộn nhất, với điều kiện sau nó không còn lần quét IN (nếu còn, lần OUT đó là lượt ra ngoài; ngày đó thiếu giờ ra và gửi đơn sửa giờ như hiện nay, không bị tính về sớm giữa ngày). Mỗi lần OUT có lần IN sau nó trong cùng ngày là một lượt ra ngoài; quét lặp liền nhau lấy lần đầu; không ghép qua nửa đêm. Lượt mặc định là việc riêng, cộng bù ngay vào mốc đủ công theo quy tắc 20 phút/lượt bên dưới, vượt 20 phút thì chờ quản lý xem xét. Giờ theo máy, không sửa trong app; nhân viên chỉ ghi nội dung, lý do (bắt buộc khi vượt 20 phút); đổi sang Đi họp, việc công ty là đề nghị chờ trưởng bộ phận xác nhận, tới lúc đó vẫn tính là việc riêng. Đề nghị này chỉ cần ghi nội dung hoặc địa điểm, không bắt ghi thêm lý do; đổi ngược về việc riêng hay sửa lượt đã xác nhận thì vẫn phải ghi lý do. Trang chủ có nút Cập nhật ở từng lượt hôm nay để báo việc công ty ngay trong ngày (16/12/2026).
- **Bớt việc cho trưởng bộ phận và nhân viên (16/12/2026, người dùng chốt):** trưởng bộ phận chỉ xác nhận lượt nhân viên báo là việc công ty; chọn nhiều hoặc chọn tất cả rồi bấm "Xác nhận n lượt" như Duyệt đơn, muốn trả lại thì mở từng lượt và ghi lý do. Lượt việc riêng (kể cả quá 20 phút) không chờ duyệt: giờ bù đã cộng vào mốc đủ công; lượt quá 20 phút trong 7 ngày gần nhất hiện ở mục "Việc riêng quá 20 phút" kèm lý do, chỉ để nắm. Phía nhân viên, mỗi lượt chỉ còn hai nút, mỗi nút một ô nhập: "Việc công ty" (họp gì, ở đâu) và "Ghi lý do" (khi quá 20 phút). Bỏ khung Cập nhật ba ô. Lượt việc riêng cũ đang "chờ xác nhận" được chuyển về "đã ghi nhận" khi đồng bộ. API mới `thg_mobile.outings.review_outings` (xác nhận nhiều lượt, lượt lỗi báo lại, các lượt khác vẫn xử lý).
- **Chỉ báo trong ngày (16/12/2026, người dùng chốt):** nhân viên chỉ báo việc công ty hoặc ghi lý do cho lượt của chính ngày hôm đó; qua ngày thì lượt chỉ còn xem, server từ chối sửa (`update_outing`). Đề nghị đã gửi trong ngày vẫn được trưởng bộ phận xác nhận sau. Mỗi lượt có tối đa một nút: "Ghi lý do" nếu việc riêng quá 20 phút chưa có lý do, còn lại "Việc công ty"; trong sheet Ghi lý do có nút chuyển sang Việc công ty. Lịch sử bỏ lý do và phần giải thích dài, chỉ còn giờ, loại, số phút, nội dung việc công ty và phản hồi khi chưa được xác nhận. Quản lý còn Cần xem xét và Lịch sử; bỏ nhóm Đang ra ngoài vì máy không biết ai đang ở ngoài. THG Outing thêm nguồn `scan`, bản ghi tạo từ log khi mở danh sách; bản tự bấm cũ (live, manual) vẫn xem được nhưng không còn được cộng bù. Cần migrate DocType trên Frappe dev; chưa kiểm với log máy quét thật.
- **Ai xem và xác nhận (16/12/2026, người dùng):** chỉ trưởng bộ phận và Ban Giám đốc, với người báo cáo trực tiếp cho mình. Phòng Nhân sự (quyền Chấm công toàn công ty) không xem, không duyệt lượt ra ngoài; bảng chấm công công ty vẫn hiện số phút việc riêng vì nó làm đổi giờ đủ công.
- **Việc công ty được xác nhận (17/12/2026, người dùng):** khi trưởng bộ phận xác nhận, lượt đó không tính giờ làm bù; tính lại mốc đủ công và phần thiếu giờ theo các lượt việc riêng còn lại. Nếu không còn lượt việc riêng thì mốc đủ công trở về mốc ban đầu. Đề nghị đang chờ hoặc chưa được xác nhận vẫn tính việc riêng. **Diễn giải triển khai:** “reset chấm công ra” là tính lại mốc dự kiến đủ công, giữ nguyên giờ quét OUT thực tế theo quy tắc nguồn giờ đã chốt; chưa kiểm chứng trên Frappe thật.

- **Quản lý cơm trưa (15/12/2026, người dùng):** Theo ngày có lựa chọn Có ăn / Không ăn, nhóm theo bộ phận; Không ăn hiện lý do tự bỏ hoặc nghỉ, làm từ xa, công tác. Theo kỳ lương có nút Excel ở thanh tiêu đề, xuất đúng kỳ đang chọn, khóa khi đang tải/đổi kỳ. Phần tổng hợp không hiển thị tổng tiền trừ lương nhân viên; giữ tổng suất và hỗ trợ của công ty. File Excel gồm mã, tên, bộ phận, số suất và tiền ăn từng người để đối chiếu kỳ lương.

- **Nghỉ phép của nhóm trong 3 ngày (15/12/2026, người dùng):** chưa có trong app trước yêu cầu này, đã bổ sung Nghỉ phép sắp tới ở đầu Quản lý cho trưởng bộ phận. Bắt đầu từ hôm nay và lấy đủ 3 ngày T2–T6; cuối tuần được bỏ qua, nhãn ngày ghi ngày thực tế, không gọi thứ Hai là Ngày mai khi hôm nay là thứ Sáu. Chỉ lấy Leave Application Approved và docstatus 1 của nhân viên Active báo cáo trực tiếp (reports_to); không lấy đơn chờ duyệt, hủy/từ chối, WFH hay công tác. Mỗi ngày đếm người, gộp các đơn của cùng người; hiện loại nghỉ, cả ngày/nửa ngày, buổi nghỉ nếu có. Không suy ra lịch nghỉ từ số dư phép hoặc tình trạng chưa chấm công. Chưa mở rộng phạm vi toàn công ty cho HR trong khối này.

- **Rà layout ngày 15/12/2026:** kiểm tra các màn đang bật theo Nhân viên, Trưởng bộ phận, Nhân sự – Kế toán, Ban Giám đốc. Bằng chứng trước sửa: 185 trạng thái, khoảng cách 4px giữa bộ lọc và nội dung lặp ở Tuyển dụng và chuyên mục bản tin. Đã đặt khoảng cách mặc định 16px cho Segmented/FilterChips, giữ khoảng cách riêng khi nằm trong form có grid gap; màn Ra ngoài dùng thông báo rỗng riêng, không dính thanh chuyển. Kiểm tra lại 303 trạng thái (gồm cỡ chữ 130%) ở 375px: không phát hiện tràn ngang, khoảng cách dưới 8px theo bộ kiểm tra hoặc lỗi JavaScript; bổ sung kiểm tra màn đánh giá cá nhân trong nhóm, đăng nhập và trang không tìm thấy. Đây là kiểm chứng kỹ thuật bằng dữ liệu minh họa trên Chrome, chưa phải thử nghiệm với người dùng hoặc kiểm chứng Frappe thật/iOS Safari.

- **Ra ngoài việc riêng ảnh hưởng giờ công (15/12/2026, người dùng xác nhận):** mỗi lượt tối đa 20 phút, không giới hạn số lượt; thời gian làm bù cộng dồn cả ngày và có thể vượt 20 phút. Mốc đủ công = mốc đủ công ban đầu + tổng phút việc riêng trong giờ làm, không cắt phần cộng bù ở 18:30. Họp/việc công ty, nghỉ trưa 12:00–13:30, trước giờ vào và sau giờ ra thực tế không cộng bù. Tổng hợp các khoảng giao nhau, tính theo giây rồi làm tròn lên phút một lần cho cả ngày; không làm tròn riêng mỗi lượt. Chỉ cập nhật mốc dự kiến, không ghi đè log máy hoặc tự ghi giờ chấm công ra. Nếu ra trước mốc mới, thiếu giờ được tính trong cùng phép tính về sớm, không cộng phạt/thiếu giờ thêm lần nữa.
- **Phạm vi đã chốt:** trước mắt chỉ ngày làm đủ ngày; giữ nguyên cách tính ngày nghỉ nửa ngày. Ngày nghỉ cả ngày, làm từ xa, công tác không sinh giờ làm bù ở bảng công. Trang chủ cập nhật mốc đủ công khi đồng hồ việc riêng chạy và sau khi quay lại; bảng công cá nhân, bảng công quản lý, quỹ tháng, Excel chấm công và nhắc chấm ra dùng cùng dữ liệu. Mốc qua nửa đêm có ghi (+1 ngày), không hiển thị giờ 25:00.
- **Nguồn giờ và duyệt:** THG Outing thêm time_source (live/manual). Giờ bấm trực tiếp được cộng ngay, không chờ duyệt giải trình; bản bổ sung chỉ cộng sau duyệt. Đề nghị sửa đang chờ giữ nguyên giờ gốc; duyệt xong tính lại, không cộng cả bản cũ và bản mới. Lượt qua đêm quên bấm về chưa chốt không tự suy diễn thời gian vắng. Bản cũ chưa có nguồn và đang chờ cần duyệt mới tính. Cần migrate trên Frappe dev để có time_source; chưa kiểm trên hệ thống thật.

- **Nhắc cơm trưa (15/12/2026, người dùng xác nhận):** gửi cho mọi nhân viên Active có User được bật và còn đổi lựa chọn hôm đó, kể cả người đang chọn Không ăn và Ban Giám đốc. Giờ khóa hiện tại 10:20, bắt đầu nhắc lúc 10:00; lấy mốc từ LUNCH_CUTOFF, không gắn cứng 10:00 trong lịch cron. Không gửi cuối tuần, ngày lễ, nghỉ cả ngày, WFH, công tác hoặc trước ngày áp dụng. Nội dung: Cơm trưa sắp chốt — Nếu cần đổi lựa chọn cơm trưa hôm nay, hãy cập nhật trước HH:MM. Bấm mở Cơm trưa.
- **Cách gửi:** Notification Log trong app, mỗi người tối đa một lần/ngày; dùng bản ghi bền vững và khóa User để chống gửi trùng khi job chạy lại. Push vào hàng đợi sau commit, chỉ tới thiết bị đã đăng ký; giới hạn TTL tới giờ khóa và service worker bỏ thông báo hết hạn. Không gửi mới từ giờ khóa trở đi. Cron kiểm tra mỗi phút T2–T6; có thể tắt chung bằng thg_lunch_reminder=0 trong site_config. Cần migrate hooks và scheduler/worker đang chạy trên Frappe thật; chưa phát thông báo tới người dùng thật trong phiên này. Bản minh họa tạo nhắc khi mở/tải lại trong cửa sổ trước giờ khóa, không giả lập chạy nền khi app đã đóng.
- **Tắt riêng từng người (16/12/2026):** Cá nhân → Thông báo có công tắc "Nhắc cơm trưa", mặc định bật (lựa chọn lưu ở user default `thg_lunch_reminder`); job bỏ qua người đã tắt. Mục Thông báo giờ hiện với mọi người; Ban Giám đốc chỉ thấy nhắc cơm trưa. Thiết bị nhận push dùng chung cho nhắc chấm công và nhắc cơm trưa: tắt một loại không bỏ đăng ký thiết bị, chỉ khi tắt cả hai.
- **Quỹ cơm và sửa sai (16/12/2026, người dùng chốt):** file Excel "Quỹ cơm" theo mẫu Kế toán (Moodboard/Docs/formatTCT) nhưng cột ngày theo kỳ lương 25–24: mỗi ngày một cột (1 = có ăn, 0 = không ăn với mọi lý do: tự bỏ, làm từ xa, nghỉ, lễ, công tác; trống = cuối tuần hoặc chưa tới giờ chốt; cuối tuần và ngày lễ tô xám), TỔNG, Đơn giá thu hồi/suất/người 15.000, Thành tiền; dòng 4 cộng suất từng ngày; không có tổng trừ lương. Theo góp ý của Kế toán (16/12/2026, file `quy-com-ky-2026-12_gop y.xlsx`): file chỉ có bảng chi tiết, bỏ sheet Tổng hợp; tiêu đề trên các cột ngày là "BẢNG TÍNH - THU HỒI TIỀN CƠM TRƯA THEO CHƯƠNG TRÌNH “ĐỒNG HÀNH, ĐÓNG GÓP CÙNG DOANH NGHIỆP ĐỂ CHI TRẢ SUẤT ĂN TRƯA CHO NHÂN VIÊN”", dòng dưới "(Từ ngày … đến ngày …)"; ô ngày chỉ ghi số ngày (25, 26, …, 1, 2, …). Sửa sai làm trong app, không sửa file: Phòng Nhân sự / Kế toán bật/tắt có ăn của từng người ở Quản lý → Cơm trưa → Theo ngày (cả ngày đã chốt; không sửa ngày lễ, nghỉ, làm từ xa, công tác), ghi người sửa, báo nhân viên; kỳ đã có phiếu ngày công thì cập nhật số suất, tiền trừ và Additional Salary ngay. Phiếu ngày công có link "Xem từng ngày" (lịch cơm trưa đúng kỳ) và nút điền nhanh "Sai số suất ăn" khi báo sai. Hàng tổng (dưới tiêu đề) có thêm tổng tiền thu hồi cả kỳ ở cột Thành tiền (Phòng Nhân sự yêu cầu 16/12/2026); cột đơn giá ghi "Đơn giá thu hồi (đồng/người/suất)". Dưới bảng có phần ký (17/12/2026): trái "Người chấm công ăn", phải "Đại diện người lao động", mỗi bên một dòng "(Họ tên, ký)", để trống tên cho ký tay.

- **Căn thông tin ngày 16/12/2026 (người dùng):** thông tin và dòng tổng hợp trên danh sách luôn bắt đầu bên trái. Màn Duyệt đơn đặt số đơn và số đã chọn trước thao tác Chọn tất cả, bỏ margin tự đẩy số đơn sang phải. Khi chữ lớn hoặc màn hẹp, nội dung xuống dòng và vẫn căn trái.

- **Vị trí link phụ ngày 16/12/2026 (người dùng):** dòng tổng hợp dưới tab giữ thông tin bên trái, link Đã xử lý / Đã loại / Lịch sử bên phải trên mọi tab. Rút gọn câu đếm; chữ lớn xuống dòng trong cột thông tin, không đẩy link thành hàng riêng bên trái. Tiêu đề mục cũng giữ link ở bên phải.

- **Khoảng trống đầu card ngày 16/12/2026 (người dùng):** chỉ chừa cột đầu dòng khi thực sự có avatar, icon hoặc ô chọn. Đơn sửa giờ không hỗ trợ duyệt hàng loạt bỏ ô giữ chỗ 48px, dùng lề nội dung chuẩn của item; các đơn chọn được giữ vùng chạm 48px cho ô chọn.
- **Kiểm chứng khoảng trống card:** 4 tài khoản minh họa, 271 trạng thái màn/tab ở 375px và chữ 130%, đo 796 dòng card: không phát hiện cột đầu trống, tràn ngang hoặc lỗi JavaScript. Kiểm tra riêng Duyệt đơn thêm ở 360/375/412px: dòng không có ô chọn bắt đầu ở padding chuẩn 12px; dòng có ô chọn giữ cột chạm 48px. Build frontend qua; chưa kiểm trên điện thoại và Frappe thật.

- **Tiêu đề và lý do trên danh sách (16/12/2026, người dùng):** bỏ dòng helper đếm/tóm tắt lặp lại trạng thái tab trên các tài khoản. Link Đã xử lý / Đã loại / Lịch sử nằm ngang tiêu đề nhóm; nhóm Việc của bạn đặt link ở tiêu đề nhóm việc đầu tiên. Thay quyết định đặt link cạnh dòng đếm trước đây. Đơn cá nhân, đơn quản lý đã xử lý, đề nghị tuyển dụng và đơn nghỉ việc hiện lý do ngay trên card, tối đa hai dòng; vẫn mở chi tiết để đọc đầy đủ. Giữ cảnh báo nghiệp vụ và thông tin cần cho thao tác, không xóa hướng dẫn nhập liệu.
- **Kiểm chứng tiêu đề và lý do:** 4 tài khoản minh họa, 293 trạng thái, 845 dòng card ở 375px/chữ 130%: không phát hiện tràn ngang, sai vị trí link tiêu đề, cột trống hoặc lỗi JavaScript. Bổ sung 60 trạng thái tập trung ở 360/412px, chữ 100/130%; đối chiếu lý do trên card đơn HR đã xử lý với dữ liệu API: đúng. Build frontend và py_compile qua. Bộ unittest hiện có 49/55 qua, 4 fail và 2 error ở test_lunch_reminders; không sửa phần nhắc cơm trưa trong thay đổi này. Chưa kiểm trên Frappe thật hoặc điện thoại thật.

- **Cài đặt thông báo (16/12/2026):** bỏ câu mô tả chung về màn hình khóa/kêu/rung và nút Gửi nhắc thử theo yêu cầu người dùng; không để lại khoảng trống khi bỏ nội dung.

- **Bỏ helper text toàn app (16/12/2026, người dùng):** xóa các dòng diễn giải/gợi ý dưới ô nhập, câu ví dụ, dòng đếm số ngày lặp với thông tin đơn và các đoạn hướng dẫn phụ tương tự trên mọi tài khoản. Xóa phần tử và liên kết mô tả tới nó, không ẩn bằng CSS; giữ nhãn trường, dữ liệu chính, lỗi xác thực và cảnh báo theo tình huống. Quyết định này thay quy tắc giữ helper text của các lần rà trước.
- **Kiểm chứng bỏ helper:** rà 4 tài khoản minh họa, 297 trạng thái màn/tab ở 375px và chữ 130%; không phát hiện tràn ngang hoặc lỗi JavaScript. Đã xử lý các dòng phụ còn sót ở thống kê nghỉ phép và liên kết mô tả cũ của form ứng viên/SlotPicker. Kiểm tra riêng form 96 trạng thái ở 360/375/412px, chữ 100/130%, và xác nhận lại 48 trạng thái của các màn vừa sửa: không phát hiện helper mục tiêu hoặc liên kết hint/help bị thiếu. Build frontend qua; chưa kiểm trên điện thoại thật.

- **Nhãn chi tiết đơn nghỉ phép (16/12/2026):** Hình thức nghỉ thể hiện Cả ngày / Nửa ngày, thống nhất với form gửi đơn; Có kế hoạch / Nghỉ đột xuất chuyển sang Tính chất nghỉ. Đơn nhiều ngày có nửa ngày ghi Cả ngày và nửa ngày; dữ liệu cũ theo giờ ghi Theo giờ. Áp dụng chung màn xem đơn cá nhân và màn duyệt.

- **Bỏ Tính chất nghỉ (16/12/2026, người dùng):** không hiển thị dòng Có kế hoạch / Nghỉ đột xuất ở màn xem và duyệt đơn vì không có trường tương ứng trong form. Thay quyết định hiển thị Tính chất nghỉ trước đó; giữ Hình thức nghỉ theo đơn đã gửi.
- **Bỏ dòng Hình thức nghỉ ở chi tiết đơn (24/12/2026, người dùng):** thay hai mục trên. Màn xem đơn cá nhân và màn duyệt không còn dòng Hình thức nghỉ: "Thời gian" đã ghi buổi và khung giờ, "Số ngày" ghi 0,5 hay số ngày nguyên, và các loại chỉ nghỉ cả ngày thì dòng đó luôn là Cả ngày. Form gửi đơn vẫn giữ ô Hình thức nghỉ cho các loại được nghỉ nửa ngày. Danh sách "Đơn của tôi" dùng tiêu đề chung "Nghỉ phép"; loại nghỉ cụ thể chỉ hiện trong chi tiết đơn.

- **Back và bỏ bản nháp (16/12/2026, người dùng):** bước chọn loại đơn được thay bằng form trong cùng mục lịch sử; Back từ form thoát luồng soạn về màn đã mở nó. Khi có bản nháp, chờ quyết định ngay trong navigation guard rồi hoàn tất thao tác Back/replace ban đầu, không hủy Back rồi push lại trang đích. Bỏ đơn xóa nháp; Soạn tiếp, đóng bằng X/Esc hoặc chạm ngoài giữ nháp và ở lại form. Áp dụng cùng cơ chế cho các form có useFormGuard. Sau gửi thành công, nếu đích là màn ngay trước thì quay về mục có sẵn, không tạo bản sao danh sách; tương thích lịch sử cũ còn bước chọn loại đơn.
- **Kiểm chứng Back:** 4 test hồi quy Node/Vue Router qua; trên Chrome mobile 375px đã kiểm tra 4 loại đơn × 3 tài khoản có quyền tạo đơn, gồm Soạn tiếp, đóng X, Bỏ đơn, nút Back trên app và history Back; thêm mở form từ link trực tiếp và điều hướng sau gửi với lịch sử mới/cũ. Không có lỗi JavaScript trong vòng kiểm tra. Build frontend qua; chưa kiểm cử chỉ Back trên điện thoại thật/iOS Safari.

- **Tiêu đề hồ sơ ứng tuyển (16/12/2026):** dùng Ứng viên cho tiêu đề danh sách, không lặp trạng thái đang chọn ở chip. Nhóm Đã loại dùng Ứng viên đã loại; lịch phỏng vấn có dữ liệu giữ nhóm thời gian Sắp tới / Đã qua, không thêm tiêu đề lặp Lịch PV. Áp dụng chung HR và trưởng bộ phận.

- **Tránh trùng tiêu đề với tab/chip (16/12/2026, người dùng):** tab thể hiện trạng thái hoặc cách xem; tiêu đề gọi tên nội dung hay tiêu chí nhóm thực tế. Phần đề nghị tuyển dụng dùng Nhu cầu tuyển dụng và Đề nghị đã xử lý, thay việc lặp Đang xét duyệt / Việc của bạn. Giữ các nhóm thời gian Sắp tới / Đã qua và tên bộ phận khi chúng thực sự phân chia danh sách; quy tắc áp dụng mọi tài khoản.
- **Kiểm chứng tiêu đề/tab:** rà 294 trạng thái trên 4 tài khoản mẫu; các trường hợp tên chuyên mục lặp ở Bản tin → Tất cả là tiêu đề chia nhóm, còn khi lọc riêng thì đã ẩn. Xác nhận thêm 88 trạng thái với tab đang chọn ở cỡ chữ 100/130%: không phát hiện tiêu đề hiển thị trùng nhãn tab đang chọn hoặc tràn ngang. Tiêu đề mới của đề nghị được kiểm tra riêng 36 trạng thái tại 360/375/412px. Build frontend qua; chưa kiểm trên điện thoại thật.
