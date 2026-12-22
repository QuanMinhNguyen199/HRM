// Bật/tắt chức năng theo giai đoạn triển khai. Tắt thì ẩn mọi lối vào trên app (menu, Trang chủ, chọn loại đơn) và
// đường dẫn trực tiếp quay về Trang chủ; code và dữ liệu giữ nguyên để bật lại. Server có cờ tương ứng trong api.py.
export const FEATURES = {
  // Đơn xin nghỉ việc, bàn giao, phỏng vấn nghỉ việc: tạm ẩn, chưa dùng (người dùng 15/12/2026). Server: RESIGNATION_ENABLED.
  resignation: false,
  // Đơn nghỉ phép nhiều kỳ trong một lần gửi (nút "Thêm kỳ nghỉ"): tạm bỏ (người dùng 15/12/2026).
  leavePeriods: false,
  // Tạm ứng phép: tạm bỏ 15/12/2026, bật lại 22/12/2026 (người dùng). Bật: danh sách Loại nghỉ có "Nghỉ tạm ứng phép" ngay
  // sau phép năm (ứng phép tháng sau, tối đa 1 ngày, chỉ khi đã hết phép; nghỉ dài hơn thì phần còn lại tách thành đơn
  // Nghỉ không lương). Nghỉ có phép luôn chỉ cho chọn tới ngày còn đủ phép, bật hay tắt đều vậy.
  leaveAdvance: true,
}
