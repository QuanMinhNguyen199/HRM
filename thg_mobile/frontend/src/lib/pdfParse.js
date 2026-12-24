// Đọc PDF bản tin ngay trên trình duyệt. CHỈ dùng ở chế độ minh họa;
// khi nối Frappe, server làm việc này (thg_mobile/utils/pdf_job.py) với cùng quy tắc.
// Tin tuyển dụng không còn đăng từ PDF: Phòng Nhân sự nhập bằng form trong app.
//
// Quy tắc:
// 1. Ghép chữ thành dòng theo toạ độ y, đọc từ trên xuống.
// 2. Tiêu đề tin = dòng có cỡ chữ lớn nhất trong các dòng đầu trang 1.
// 3. Tiêu đề mục = dòng khớp danh sách mục quen thuộc, hoặc dòng ngắn có cỡ chữ lớn hơn chữ thường.
// 4. Dòng bắt đầu bằng ký hiệu gạch đầu dòng thành một ý trong danh sách.
// 5. Không có lớp chữ (PDF scan) → hiển thị từng trang thành ảnh ngay trong app.

const KNOWN_HEADINGS =
  /^(\d+\s*[.)]\s*)?(giới thiệu|về chúng tôi|mô tả công việc|trọng tâm công việc|nhiệm vụ|trách nhiệm|yêu cầu|kỹ năng( chính)?|điểm cộng|ưu tiên|quyền lợi|phúc lợi|chế độ|địa điểm( làm việc)?|thời gian làm việc|cách ứng tuyển|hồ sơ ứng tuyển|liên hệ)\b/i
const BULLET = /^[•●▪◦\-–—·*✓➢►]\s*/
const KV = /^(vị trí|bộ phận|phòng ban|địa điểm|nơi làm việc)\s*[:：]\s*(.+)$/i

// Dùng chung cho popup xem CV (components/CvViewer.vue).
export async function loadPdfjs() {
  const pdfjs = await import('pdfjs-dist')
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  return pdfjs
}

function toLines(items) {
  const rows = new Map()
  for (const it of items) {
    if (!it.str || !it.str.trim()) continue
    const y = Math.round(it.transform[5] / 2) * 2
    const size = Math.abs(it.transform[3]) || it.height || 0
    if (!rows.has(y)) rows.set(y, [])
    rows.get(y).push({ x: it.transform[4], str: it.str, size })
  }
  return [...rows.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, parts]) => {
      parts.sort((a, b) => a.x - b.x)
      return {
        text: parts.map((p) => p.str).join(' ').replace(/\s+/g, ' ').trim(),
        size: Math.max(...parts.map((p) => p.size)),
      }
    })
    .filter((l) => l.text)
}

// Cỡ chữ thân bài = cỡ chữ chiếm nhiều ký tự nhất. Không dùng trung vị: tài liệu có nhiều tiêu đề ngắn
// (bản tin nhiều bài) làm trung vị rơi vào cỡ chữ tiêu đề và không nhận ra tiêu đề nào.
function bodySize(lines) {
  const chars = new Map()
  for (const l of lines) {
    const k = Math.round(l.size * 2) / 2
    chars.set(k, (chars.get(k) ?? 0) + l.text.length)
  }
  return [...chars].sort((a, b) => b[1] - a[1])[0][0]
}

export async function parsePdf(file, { onStage } = {}) {
  onStage?.('reading')
  const pdfjs = await loadPdfjs()
  const data = new Uint8Array(await file.arrayBuffer())
  const doc = await pdfjs.getDocument({ data }).promise

  const lines = []
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    lines.push(...toLines(content.items).map((l) => ({ ...l, page: p })))
  }

  const textLength = lines.reduce((n, l) => n + l.text.length, 0)
  if (textLength < 40) {
    onStage?.('rendering')
    const pages = []
    for (let p = 1; p <= Math.min(doc.numPages, 12); p++) {
      const page = await doc.getPage(p)
      const viewport = page.getViewport({ scale: 1.6 })
      const canvas = document.createElement('canvas')
      canvas.width = viewport.width
      canvas.height = viewport.height
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
      pages.push({ src: canvas.toDataURL('image/jpeg', 0.82), width: viewport.width, height: viewport.height })
    }
    return { parse: 'pages', title: file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '), sections: [], pages, numPages: doc.numPages }
  }

  onStage?.('structuring')
  const body = bodySize(lines)
  const head = lines.filter((l) => l.page === 1).slice(0, 8)
  const titleLine = head.reduce((best, l) => (l.size > best.size ? l : best), head[0])
  const title = titleLine.text

  let department = ''
  let location = ''
  const sections = []
  let current = null
  let paragraph = ''
  const flush = () => {
    if (paragraph && current) {
      current.text = current.text ? `${current.text} ${paragraph}` : paragraph
    }
    paragraph = ''
  }

  for (const l of lines) {
    if (l === titleLine) continue
    const kv = l.text.match(KV)
    if (kv) {
      const key = kv[1].toLowerCase()
      if (key.startsWith('địa') || key.startsWith('nơi')) location ||= kv[2]
      else department ||= kv[2]
      continue
    }
    const isHeading =
      (KNOWN_HEADINGS.test(l.text) && l.text.length < 48) ||
      (l.size > body * 1.15 && l.text.length < 60 && !BULLET.test(l.text))
    if (isHeading) {
      flush()
      current = { heading: l.text.replace(/^\d+\s*[.)]\s*/, '').replace(/[:：]$/, ''), items: [], text: '' }
      sections.push(current)
      continue
    }
    if (!current) {
      current = { heading: 'Giới thiệu', items: [], text: '' }
      sections.push(current)
    }
    if (BULLET.test(l.text)) {
      flush()
      current.items.push(l.text.replace(BULLET, ''))
    } else if (current.items.length && !/[.:;!?]$/.test(current.items.at(-1))) {
      current.items[current.items.length - 1] += ` ${l.text}`
    } else {
      paragraph = paragraph ? `${paragraph} ${l.text}` : l.text
    }
  }
  flush()

  const cleaned = sections
    .map((s) => ({ heading: s.heading, ...(s.items.length ? { items: s.items } : {}), ...(s.text ? { text: s.text } : {}) }))
    .filter((s) => s.items || s.text)
  const firstText = cleaned.find((s) => s.text)?.text ?? cleaned[0]?.items?.join(', ') ?? ''
  const summary = firstText.length > 160 ? `${firstText.slice(0, 157).trimEnd()}…` : firstText

  return { parse: 'text', title, department, location, summary, sections: cleaned, numPages: doc.numPages }
}
