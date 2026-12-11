// Gộp chuyên mục của một số bản tin thành vài nhóm lớn (người dùng 11/12/2026: "nhiều chuyên mục quá").
// Nhóm lấy từ trường `group` của chuyên mục khi có (Phòng Nhân sự hoặc bộ tách PDF gán). Không có thì lấy phần
// tiêu đề trước " · " hoặc " — ", nên "Các chủ đề AI/LLM · D1 / D2 / D3" và "… · D3 / D4" về chung một nhóm.
// Thứ tự nhóm theo lần xuất hiện đầu; bài trong nhóm giữ thứ tự gốc. Màn bài đọc dùng cùng thứ tự để nút
// Bài trước / Bài sau đi đúng như danh sách.
export const groupName = (s) => s.group || s.title.split(/ · | — /)[0].trim()

export function groupSections(sections = []) {
  const map = new Map()
  for (const s of sections) {
    const name = groupName(s)
    if (!map.has(name)) map.set(name, { id: s.id, title: name, articles: [] })
    map.get(name).articles.push(...s.articles.map((a) => ({ ...a, section: s.title })))
  }
  return [...map.values()]
}

// Đoạn trích dưới tiêu đề ở danh sách bài: ý đầu của bài (đoạn mở đầu hoặc gạch đầu dòng đầu), không viết thêm chữ.
export const excerpt = (a) => a?.lede || a?.points?.[0] || a?.highlight || ''
// Bài dẫn đầu số bản tin: ưu tiên "Điểm đáng chú ý" vì đó là lý do nên đọc bài.
export const leadExcerpt = (a) => a?.highlight || excerpt(a)
