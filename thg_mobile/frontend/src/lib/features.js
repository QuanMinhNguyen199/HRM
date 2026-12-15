// Bật/tắt chức năng theo giai đoạn triển khai. Tắt thì ẩn mọi lối vào trên app (menu, Trang chủ, chọn loại đơn) và
// đường dẫn trực tiếp quay về Trang chủ; code và dữ liệu giữ nguyên để bật lại. Server có cờ tương ứng trong api.py.
export const FEATURES = {
  // Đơn xin nghỉ việc, bàn giao, phỏng vấn nghỉ việc: tạm ẩn, chưa dùng (người dùng 15/12/2026). Server: RESIGNATION_ENABLED.
  resignation: false,
  // Đơn nghỉ phép nhiều kỳ trong một lần gửi (nút "Thêm kỳ nghỉ"): tạm bỏ (người dùng 15/12/2026).
  leavePeriods: false,
  // Tạm ứng phép: tạm bỏ (người dùng 15/12/2026). Đang tắt thì ô "Đến hết ngày" của đơn phép năm chỉ cho chọn tới ngày còn
  // đủ phép; những ngày sau nhân viên tạo thêm một đơn Nghỉ không lương, trưởng bộ phận duyệt hai đơn tách bạch (người dùng
  // chốt cùng ngày, thay cho tự tách đơn). Các loại nghỉ đặc biệt không trừ phép năm không bị ảnh hưởng.
  leaveAdvance: false,
}
