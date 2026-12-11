# Thiết kế chức năng ứng dụng nội bộ THG

## 1. Tổng quan

Ứng dụng nội bộ THG tập hợp các công việc nhân sự thường ngày trên điện thoại: xem chấm công, gửi đơn, theo dõi phép, đánh giá và đọc thông tin công ty. Trưởng bộ phận dùng ứng dụng để xử lý công việc của nhóm; Phòng Nhân sự quản lý tuyển dụng và bản tin.

Người dùng có thể truy cập bằng trình duyệt hoặc cài ứng dụng vào màn hình chính. Dữ liệu nhân sự được kết nối với Frappe HR, quyền xem và xử lý thông tin phụ thuộc vào tài khoản.

Tài liệu này mô tả chức năng và cách tổ chức ứng dụng. Khi triển khai, các quy định về phép, chấm công và phê duyệt phải đối chiếu với cấu hình và chính sách của THG.

## 2. Đối tượng sử dụng và phân quyền

| Vai trò | Phạm vi sử dụng |
|---|---|
| Nhân viên | Xem hồ sơ, chấm công, số dư phép và phiếu lương của mình; gửi đơn; thực hiện đánh giá theo phân công; đọc bản tin. Không xem tin tuyển dụng. |
| Trưởng bộ phận | Sử dụng các chức năng cá nhân; duyệt đơn thuộc thẩm quyền; theo dõi chấm công, quỹ phép và đánh giá của nhóm; gửi đề nghị tuyển dụng và cho ý kiến về ứng viên được giao. |
| Phòng Nhân sự | Quản lý đề nghị và tin tuyển dụng, sàng lọc hồ sơ ứng viên, quyết định mời phỏng vấn hoặc từ chối; đăng bản tin nội bộ. |

Một tài khoản có thể đồng thời giữ nhiều vai trò. Nhân viên thông thường không thấy chức năng quản lý bộ phận hoặc tin tuyển dụng. Trưởng bộ phận chỉ xem hồ sơ ứng viên trong phạm vi được phân công.

## 3. Cấu trúc ứng dụng

Ứng dụng được tổ chức thành năm khu vực chính:

| Khu vực | Nội dung chính |
|---|---|
| Trang chủ | Số dư phép, việc cần làm, chấm công trong ngày và thông tin mới. |
| Đơn từ | Tạo đơn, theo dõi quá trình xử lý và tra cứu số dư phép. |
| Quản lý | Duyệt đơn, theo dõi bộ phận, đánh giá và tuyển dụng; chỉ hiện với người có quyền. |
| Tin tức | Đọc bản tin. Phòng Nhân sự và trưởng bộ phận xem hoặc quản lý tin tuyển dụng theo vai trò; nhân viên thường không thấy khu vực tuyển dụng. |
| Cá nhân | Hồ sơ nhân viên, đánh giá cá nhân, phiếu lương và quản lý tài khoản. |

Thông báo là lối vào các công việc hoặc nội dung cần chú ý. Từ danh sách, người dùng mở chi tiết để xem đầy đủ thông tin và thực hiện thao tác phù hợp.

## 4. Chức năng chi tiết

### 4.1. Đăng nhập và tài khoản

- Đăng nhập bằng email và mật khẩu của hệ thống nhân sự.
- Ghi nhớ tài khoản gần nhất để giảm thao tác khi đăng nhập lại, cho phép chuyển sang tài khoản khác.
- Hiển thị chức năng theo vai trò sau khi đăng nhập.
- Đăng xuất và xem hướng dẫn cài ứng dụng vào màn hình chính.
- Chỉ tài khoản HR User hoặc HR Manager trong Frappe HR được tải hoặc đăng bản tin và tạo, sửa, gỡ tin tuyển dụng.

### 4.2. Trang chủ

Trang chủ ghi lại các thông tin cá nhân và công việc cần xử lý:

- Xem số ngày phép còn lại, số đã sử dụng và số đang chờ duyệt.
- Tạo đơn nghỉ phép hoặc mở chi tiết số dư các loại nghỉ.
- Xem lịch nghỉ sắp tới và trạng thái duyệt.
- Xem giờ vào, giờ ra hoặc giờ dự kiến đủ công trong ngày.
- Theo dõi quỹ đi muộn, về sớm còn lại trong tháng.
- Mở các đơn, hồ sơ ứng tuyển hoặc phiếu nhận xét đang chờ mình xử lý.
- Đọc bản tin mới nhất. Không hiển thị tin tuyển dụng với tài khoản nhân viên thường.

Danh sách việc cần làm thay đổi theo vai trò và dữ liệu của từng người.

### 4.3. Đơn từ và nghỉ phép

Người dùng chọn loại đơn, điền thông tin, kiểm tra trước khi gửi và theo dõi kết quả xử lý.

| Loại đơn | Nội dung |
|---|---|
| Nghỉ phép | Chọn loại nghỉ, nghỉ cả ngày hoặc nửa ngày, thời gian nghỉ, lý do và thông tin bàn giao. Có thể khai báo nhiều kỳ nghỉ trong một lần soạn. |
| Công tác hoặc làm việc từ xa | Chọn hình thức, khoảng thời gian và lý do. |
| Đổi ca | Chọn ca đề nghị thay đổi và thời gian áp dụng. |
| Sửa giờ vào ra | Gửi ngày và giờ cần điều chỉnh khi quên chấm công hoặc dữ liệu bị sai. |
| Làm thêm giờ | Khai báo ngày, khung giờ và lý do làm thêm. |

Với đơn nghỉ phép, ứng dụng hiển thị số dư, tổng thời gian nghỉ và người duyệt. Phép năm chỉ tính theo số ngày đã tích lũy; sau mỗi tháng làm việc đủ, nhân viên có thể được cộng một ngày, tối đa theo chính sách công ty.

Nếu số ngày nghỉ vượt phép năm và nhân viên đáp ứng điều kiện, ứng dụng có thể đề xuất tạm ứng phép. Tạm ứng chỉ áp dụng cho nhân viên chính thức, không còn nợ phép cũ và trong giới hạn được công ty cho phép; quản lý trực tiếp và Công ty duyệt. Khi không tạm ứng hoặc không đủ điều kiện, đơn chuyển thành Nghỉ không lương theo quy tắc server.

Nghỉ thai sản được gửi sau khi nghỉ, không cần duyệt trước và không trừ phép năm. Nghỉ có giấy chứng nhận bệnh viện cũng được gửi sau khi nghỉ. Đơn phải đính kèm ảnh hoặc PDF giấy chứng nhận. Chỉ người duyệt và Phòng Nhân sự được xem file này.

Đơn nghỉ thường phải được duyệt trước khi nghỉ, trừ trường hợp bệnh viện và thai sản theo quy định được phép gửi sau. Khi ngày nghỉ đã duyệt, ứng dụng không tự ghi là đi muộn hoặc về sớm.

Danh sách đơn được nhóm theo tháng và lọc theo trạng thái. Trong chi tiết, người gửi xem nội dung, lịch sử xử lý và lý do từ chối; hủy đơn khi trạng thái cho phép. Bản nháp được lưu để tiếp tục soạn. Nếu gửi nhiều kỳ bị lỗi giữa chừng, ứng dụng phân biệt phần đã gửi và phần cần gửi lại.

### 4.4. Chấm công cá nhân

- Tra cứu giờ vào ra và tình hình chấm công trong 30 ngày gần nhất.
- Xem lịch theo tháng, chọn từng ngày để đọc chi tiết.
- Nhận biết ngày đủ công, đi muộn sau 9:00, về sớm khi chưa đủ 9,5 giờ, thiếu giờ ra, nghỉ phép hoặc làm từ xa.
- Xem giờ dự kiến đủ công và quỹ đi muộn, về sớm trong tháng.
- Mở nhanh đơn sửa giờ nếu phát hiện dữ liệu cần điều chỉnh.
- Khi ngày đã qua mà thiếu giờ ra, ứng dụng hiển thị trạng thái "Thiếu giờ ra" và chuyển sang luồng đề nghị sửa giờ thay vì tự trừ quỹ trước khi nhân viên hoặc người duyệt xử lý.
- Bản đầu không ghi nhận chấm công vào ra bằng ứng dụng. Nếu THG chưa cấu hình Employee Checkin, app chỉ tra cứu dữ liệu chấm công đã có.

Nhắc giờ và thông báo quên chấm công không tự thay đổi số công, quỹ đi muộn/về sớm hoặc tạo đơn thay nhân viên. Khi dữ liệu thiếu, ứng dụng ghi rõ vấn đề và mở luồng sửa giờ.

Ứng dụng chỉ hiển thị dữ liệu từ hệ thống chấm công. Nó không thay thao tác chấm công vào ra và không tính tiền phạt.

### 4.5. Duyệt đơn và quản lý bộ phận

Trưởng bộ phận có danh sách đơn chờ mình duyệt và các đơn đã xử lý. Khi mở một đơn, người duyệt xem nhân viên gửi, loại đơn, thời gian, lý do và thông tin liên quan trước khi quyết định.

- Duyệt hoặc từ chối đơn trong phạm vi được phân quyền.
- Nhập lý do khi từ chối để nhân viên biết kết quả và hướng xử lý.
- Xem lịch sử quyết định và các đơn đã xử lý gần đây.
- Theo dõi tình hình chấm công trong ngày của bộ phận.
- Tra cứu quỹ phép và hồ sơ nhân viên trong nhóm.

Chấm công bộ phận hiển thị từng nhân viên trong phạm vi quản lý: giờ vào–ra, trạng thái ngày công, đi muộn, về sớm, thiếu giờ ra, nghỉ phép và làm từ xa. Người dùng có thể lọc danh sách theo nhân viên, ngày và trạng thái.

Quỹ phép bộ phận hiển thị số dư theo từng loại nghỉ và dữ liệu chính thức từ Frappe HR. Số ước tính không được hiển thị thay cho số dư thực tế hoặc quy ra đơn vị khác mà chưa có xác nhận.

Với đơn thay đổi giờ chấm công, người duyệt xem nhân viên gửi, ngày, giờ gốc, giờ đề nghị thay đổi, lý do và bằng chứng đính kèm khi có; sau đó duyệt hoặc từ chối. Lịch sử quyết định được lưu cùng đơn.

### 4.6. Đánh giá nhân viên

Ứng dụng hỗ trợ theo dõi kỳ đánh giá, mục tiêu và các phiếu nhận xét được giao.

- Nhân viên xem kỳ đánh giá của mình, mẫu áp dụng và tiến độ mục tiêu.
- Thực hiện tự đánh giá, nhập điểm và nội dung theo mẫu.
- Người được phân công gửi nhận xét và chấm điểm theo tiêu chí.
- Trưởng bộ phận theo dõi ai đã tự đánh giá, ai còn cần nhận xét và phần việc mình đã hoàn thành.
- Các phiếu được phân nhóm theo công việc cần làm và đã gửi.

Kỳ đã khóa không tiếp tục nhận chỉnh sửa. Việc hiển thị điểm và nhận xét tuân theo quyền truy cập; chính sách công bố kết quả cần được Phòng Nhân sự xác nhận.

### 4.7. Đề nghị và tin tuyển dụng

Trưởng bộ phận gửi đề nghị khi có nhu cầu bổ sung nhân sự. Phòng Nhân sự xem xét, duyệt, tạm hoãn hoặc từ chối; khi từ chối phải ghi lý do.

Sau khi đề nghị được duyệt, Phòng Nhân sự có thể tạo tin tuyển dụng từ thông tin đã có hoặc tạo tin độc lập bằng form trong app. Nội dung tin gồm vị trí, bộ phận, địa điểm, số lượng, hạn nhận hồ sơ và các mục mô tả công việc, yêu cầu, quyền lợi, cách ứng tuyển.

Phòng Nhân sự được chỉnh sửa, gỡ tin và chọn người cho ý kiến về hồ sơ của vị trí. Tin tuyển dụng trong ứng dụng chỉ hiển thị với Phòng Nhân sự và trưởng bộ phận.

Tin tuyển dụng không dùng PDF làm nguồn. Nhân viên không xem các tin này, và ứng dụng không cho tải file tuyển dụng. Phòng Nhân sự nhập nội dung trong form rồi lưu vào Job Requisition hoặc Job Opening của Frappe HR.

### 4.8. Hồ sơ ứng tuyển

Hồ sơ được quản lý theo từng vị trí và giai đoạn xử lý. Phòng Nhân sự có thể nhập thông tin ứng viên, nguồn hồ sơ, người giới thiệu và đính kèm CV. Vị trí có thể chọn từ tin đang đăng hoặc nhập tên riêng khi chưa có tin tương ứng.

Luồng xử lý chính:

1. Phòng Nhân sự tiếp nhận và sàng lọc hồ sơ.
2. Hồ sơ được tạm giữ, loại hoặc chuyển cho trưởng bộ phận xem xét.
3. Trưởng bộ phận đọc CV và gửi ý kiến phù hợp hoặc chưa phù hợp; trường hợp chưa phù hợp phải có lý do.
4. Phòng Nhân sự xem ý kiến và quyết định mời phỏng vấn hoặc từ chối.

Khi mời phỏng vấn, Phòng Nhân sự nhập thời gian và địa điểm hoặc đường dẫn họp. Email mời hoặc từ chối có phần xem trước trước khi xác nhận gửi. Lý do loại và ghi chú nội bộ không đưa vào thư gửi ứng viên.

Chi tiết hồ sơ lưu lịch sử xử lý và người phụ trách. Việc nhận hồ sơ tự động từ website cần kết nối thêm với hệ thống tuyển dụng của công ty.

### 4.9. Bản tin nội bộ

- Nhân viên xem các số bản tin đã đăng, chọn chuyên mục và mở từng bài để đọc.
- Bài viết có tiêu đề, nội dung chính và liên kết đến nguồn khi có.
- Danh sách dài được chia nhóm, hiển thị một phần trước và cho phép xem thêm.
- Phòng Nhân sự tải bản tin PDF, xem trước nội dung đã tách, chỉnh tên hoặc bỏ các mục không cần đăng rồi xác nhận xuất bản.
- PDF chỉ được xử lý ở phía server; nhân viên đọc bài trong app và không được mở trình xem PDF hoặc tải file.
- Nếu server không tách được bài, ứng dụng hiển thị ảnh từng trang trong app làm phương án dự phòng thay vì yêu cầu người dùng tải PDF.
- Màn xem trước lưu bản nháp chưa đăng. Phòng Nhân sự có thể chỉnh tiêu đề, loại mục không phải bài và xem từng bài; hủy hoặc rời màn thì bản nháp bị xóa.

### 4.10. Thông báo

Thông báo trong ứng dụng giúp người dùng biết khi có đơn cần duyệt, đơn đã có kết quả, hồ sơ cần cho ý kiến hoặc nội dung mới. Người dùng mở thông báo để đến nội dung liên quan; các mục chưa đọc có dấu nhận biết.

Phạm vi hiện tại là trung tâm thông báo trong ứng dụng. Thông báo đẩy lên điện thoại cần cấu hình và triển khai riêng.

### 4.11. Hồ sơ cá nhân và phiếu lương

- Xem thông tin nhân viên, chức danh, bộ phận và thông tin liên hệ theo dữ liệu được phép truy cập.
- Mở phần đánh giá cá nhân.
- Tra cứu danh sách Salary Slip đã chốt và đã gửi email cho nhân viên; với mỗi phiếu, hiển thị dữ liệu theo quyền truy cập đã xác nhận.
- Frappe Payroll là nguồn dữ liệu. Ứng dụng không tính lại thu nhập, khấu trừ hoặc thực nhận.
- Tạm ứng, chi phí và tiền lương chưa nằm trong phần “Lương và chi phí” của bản đầu.
- Truy cập hướng dẫn cài ứng dụng và đăng xuất tài khoản.

Trước khi triển khai phiếu lương, cần xác nhận THG đã bật gửi Salary Slip qua email và cách xác định email đã gửi thành công. Dữ liệu đang chờ gửi, gửi lỗi hoặc chưa chốt không được coi là phiếu lương đã công bố.

## 5. Các luồng sử dụng chính

| Luồng | Trình tự |
|---|---|
| Gửi đơn | Chọn loại đơn → nhập thông tin → kiểm tra nội dung → gửi → theo dõi kết quả. |
| Duyệt đơn | Mở việc chờ xử lý → đọc chi tiết → duyệt hoặc từ chối kèm lý do → cập nhật trạng thái. |
| Tuyển dụng | Gửi đề nghị → Phòng Nhân sự xem xét → tạo tin → tiếp nhận hồ sơ → sàng lọc và lấy ý kiến → quyết định và gửi email. |
| Đánh giá | Xem kỳ và mẫu → tự đánh giá hoặc nhận xét theo phân công → gửi → theo dõi tiến độ và kết quả được phép xem. |
| Đăng bản tin | Tải tài liệu → kiểm tra nội dung → chỉnh sửa hoặc loại mục → xác nhận đăng → nhân viên đọc trên ứng dụng. |

## 6. Nguyên tắc thiết kế và vận hành

- Thiết kế ưu tiên điện thoại và dùng nhận diện, màu thương hiệu THG.
- Chia nội dung thành các nhóm dễ đọc; mỗi màn giữ một thao tác chính rõ ràng.
- Trạng thái luôn có nhãn chữ; thông tin quan trọng không chỉ thể hiện bằng màu.
- Có thông báo khi đang tải, chưa có dữ liệu, xảy ra lỗi hoặc mất mạng.
- Lưu bản nháp ở form cho phép và xác nhận trước khi người dùng rời khỏi nội dung đang soạn.
- Bàn phím ảo không che ô nhập hoặc nút gửi; đối chiếu tại viewport 360px, 375px, 393px và 412px.
- Form và nội dung không cuộn ngang. Nút Back trên Android và cử chỉ quay lại trên iOS không làm mất dữ liệu đã nhập.
- Nội dung không nằm dưới tai thỏ, Dynamic Island, thanh trạng thái hoặc thanh home indicator khi chạy standalone.
- Tôn trọng safe area, trạng thái giảm chuyển động, vùng chạm tối thiểu và hỗ trợ phóng to chữ hệ thống.
- Định nghĩa rõ trạng thái rỗng, đang tải, lỗi mạng, gửi thành công, hủy, từ chối và bản nháp.
- Dữ liệu nhân sự, CV và phiếu lương chỉ hiển thị cho tài khoản có quyền.
- Đối chiếu số dư, trạng thái và quyền xử lý với Frappe HR; các con số ước tính trên giao diện cần được phân biệt với kết quả chính thức.

## 7. Những phần cần xác nhận trước khi sử dụng thực tế

Trước khi sử dụng thực tế, THG cần xác nhận với dữ liệu trên Frappe HR:

- Phiên bản Frappe/Frappe HR và mapping doctype thật của từng nghiệp vụ.
- Quy tắc nghỉ theo nửa ngày, nghỉ đột xuất, trễ báo nghỉ và trừ hệ số 1,5.
- Cách xử lý ngày đã qua thiếu giờ ra, đi muộn sau 9:00 và về sớm chưa đủ 9,5 giờ.
- Chính sách hiển thị điểm và tên người nhận xét trong phiếu đánh giá.
- THG có gửi Salary Slip qua email và nhân viên được xem từng khoản thu nhập hay chỉ số thực nhận.
- Cấu hình email và mẫu thư mời phỏng vấn, thư từ chối ứng viên.
- Quyền truy cập hồ sơ ứng viên, CV và giấy chứng nhận bệnh viện.
- Cách nhận hồ sơ từ website: form ứng tuyển có kết nối hệ thống hay Phòng Nhân sự nhập tay.
- Chính sách thông báo đẩy; trên iOS PWA cần cài vào màn hình chính và cấu hình riêng.
- Bản tin hằng ngày cần PDF mẫu để chỉnh quy tắc tách bài.

Bản đầu chưa có Tạo đề xuất, Hỗ trợ chuẩn bị nhận việc, thâm niên/hợp đồng, tạm ứng, chi phí, chấm công vào ra trên app và thông báo đẩy. Việc nhận hồ sơ tự động từ website cũng nằm ngoài phạm vi nếu chưa có kết nối hệ thống.
