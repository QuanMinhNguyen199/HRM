// Giao diện sáng/tối. Mặc định theo cài đặt của máy; người dùng chọn tay ở Cá nhân → Giao diện.
// Lựa chọn lưu trong localStorage và đặt vào <meta name="color-scheme"> (index.html áp lại trước khi vẽ trang).
// CSS đọc thẻ meta đó (styles/base.css), nên màu không phụ thuộc vào JS: tắt JS thì app vẫn theo máy.
import { ref, computed } from 'vue'

const KEY = 'thg-color-scheme'
const PAPER = { light: '#ffffff', dark: '#121212' } // --paper của từng giao diện, cho thanh trạng thái
// Màn có phần đầu nền tối (Đăng nhập: khối mực) đổi thanh trạng thái theo, rời màn thì trả về --paper.
const BARS = { ink: { light: '#172337', dark: '#262626' } } // --ink-block của từng giao diện
let bar = null

const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null
const read = () => { try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'system' } catch { return 'system' } }

// 'system' | 'light' | 'dark'
export const colorScheme = ref(read())
// Máy đang ở chế độ nào, để mục "Theo máy" ghi rõ "hiện là Tối".
export const systemScheme = ref(media?.matches ? 'dark' : 'light')
// Giao diện đang hiển thị: 'light' | 'dark'. Dùng cho ảnh có hai bản (logo).
export const resolvedScheme = computed(() => (colorScheme.value === 'system' ? systemScheme.value : colorScheme.value))

function apply() {
  const v = colorScheme.value
  const meta = document.querySelector('meta[name="color-scheme"]')
  if (meta) meta.content = v === 'system' ? 'light dark' : v
  // Thanh trạng thái/thanh địa chỉ: hai thẻ theme-color theo media; chọn tay thì cả hai cùng một màu.
  const resolved = v === 'system' ? systemScheme.value : v
  const tags = document.querySelectorAll('meta[name="theme-color"]')
  tags.forEach((m) => {
    const own = m.media?.includes('dark') ? 'dark' : 'light'
    m.content = (BARS[bar] ?? PAPER)[v === 'system' ? own : resolved]
  })
}

// 'ink' khi màn có đầu nền khối mực, null để trở lại màu nền trang.
export function setStatusBar(kind) {
  bar = kind && BARS[kind] ? kind : null
  apply()
}

export function setColorScheme(v) {
  colorScheme.value = v
  try { v === 'system' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, v) } catch { /* không lưu được thì vẫn áp cho phiên này */ }
  apply()
}

export function initTheme() {
  apply()
  media?.addEventListener('change', (e) => { systemScheme.value = e.matches ? 'dark' : 'light'; apply() })
  // Đổi ở tab khác thì tab này theo.
  addEventListener('storage', (e) => { if (e.key === KEY) { colorScheme.value = read(); apply() } })
}
