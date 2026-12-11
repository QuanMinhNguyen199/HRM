// Mẫu email gửi ứng viên trong bản minh họa. Trên Frappe, Phòng Nhân sự sửa hai mẫu này ở Email Template
// ("THG - Thư mời phỏng vấn", "THG - Thư từ chối ứng viên"); server tạo bản đầu giống hệt nội dung dưới đây.
export const EMAIL_TEMPLATES = {
  interview: {
    subject: 'Thư mời phỏng vấn vị trí {{ job_title }}',
    body: `Chào {{ applicant_name }},

Cảm ơn bạn đã ứng tuyển vị trí {{ job_title }} tại {{ company }}. Hồ sơ của bạn đã qua vòng xét duyệt, chúng tôi mời bạn tham gia phỏng vấn:

Thời gian: {{ interview_time }}
Địa điểm hoặc link họp: {{ interview_place }}

Nếu thời gian này chưa phù hợp, bạn vui lòng trả lời email này để chúng tôi sắp xếp lại.

Trân trọng,
Phòng Nhân sự {{ company }}`,
  },
  rejected: {
    subject: 'Kết quả ứng tuyển vị trí {{ job_title }}',
    body: `Chào {{ applicant_name }},

Cảm ơn bạn đã quan tâm và dành thời gian ứng tuyển vị trí {{ job_title }} tại {{ company }}. Sau khi xem xét, chúng tôi rất tiếc chưa thể tiếp tục với hồ sơ của bạn ở thời điểm này.

Chúc bạn sớm tìm được công việc phù hợp.

Trân trọng,
Phòng Nhân sự {{ company }}`,
  },
}

export const renderTemplate = (text, ctx) => text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => ctx[k] ?? '')
