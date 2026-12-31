import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

// Manifest sinh theo chế độ build: start_url và scope phải trùng đường dẫn app (/ hoặc /thg/).
// Đường dẫn icon tương đối so với file manifest, nên luôn đúng với thư mục assets.
function manifestPlugin(routerBase) {
  const manifest = {
    id: routerBase,
    name: 'THG Nội bộ',
    short_name: 'THG',
    description: 'Nghỉ phép, đơn từ, chấm công, cơm trưa, ngày công và lương, duyệt đơn, đánh giá, bản tin của THG.',
    lang: 'vi',
    dir: 'ltr',
    start_url: routerBase,
    scope: routerBase,
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f5f5f5',
    theme_color: '#f5f5f5',
    categories: ['business', 'productivity'],
    icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Lối tắt khi nhấn giữ icon app (Android; iOS không hỗ trợ). Giống nhau cho mọi người: ai không có quyền
    // vào màn đó thì router đưa về Trang chủ. Cơm trưa đứng đầu vì mọi người (kể cả Ban Giám đốc) dùng hằng ngày.
    shortcuts: [
      { name: 'Cơm trưa', short_name: 'Cơm trưa', url: `${routerBase}com-trua`, icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Tạo đơn nghỉ phép', short_name: 'Nghỉ phép', url: `${routerBase}don-tu/nghi-phep/moi`, icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Duyệt đơn', short_name: 'Duyệt đơn', url: `${routerBase}quan-ly/duyet-don`, icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
    ],
  }
  const json = JSON.stringify(manifest, null, 2)
  return {
    name: 'thg-manifest',
    configureServer(server) {
      server.middlewares.use('/manifest.webmanifest', (_req, res) => {
        res.setHeader('Content-Type', 'application/manifest+json')
        res.end(json)
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: json })
    },
  }
}

// Hai chế độ build:
// - mặc định: chạy độc lập bằng dữ liệu minh họa (npm run dev / npm run build)
// - --mode frappe: build vào thg_mobile/public/frontend để Frappe phục vụ tại /thg
// Chế độ frappe: chép index.html đã build thành trang www/thg.html của Frappe,
// chèn CSRF token để các lệnh POST tới /api/method được chấp nhận.
function frappePagePlugin() {
  return {
    name: 'thg-frappe-page',
    apply: 'build',
    closeBundle() {
      const out = fileURLToPath(new URL('../thg_mobile/public/frontend/index.html', import.meta.url))
      const dest = fileURLToPath(new URL('../thg_mobile/www/thg.html', import.meta.url))
      const html = readFileSync(out, 'utf8').replace(
        '</head>',
        "  <script>window.csrf_token = '{{ csrf_token }}'</script>\n  </head>",
      )
      mkdirSync(fileURLToPath(new URL('../thg_mobile/www/', import.meta.url)), { recursive: true })
      writeFileSync(dest, `{# Sinh tự động bởi "npm run build:frappe". Không sửa tay. #}\n${html}`)
    },
  }
}

// Chế độ pages: bản giả lập tĩnh cho GitHub Pages (chỉ dữ liệu minh họa, không gọi Frappe).
// - 404.html là bản sao index.html: Pages trả trang này cho mọi đường dẫn không có file (vd. /repo/don-tu),
//   router đọc URL và mở đúng màn.
// - .nojekyll: Pages không chạy Jekyll trên thư mục build.
// - m/index.html: link ngắn <base>m/ mở trang giả lập điện thoại, giống /m khi chạy dev.
function pagesPlugin() {
  return {
    name: 'thg-pages',
    apply: 'build',
    closeBundle() {
      const dir = fileURLToPath(new URL('./dist-pages/', import.meta.url))
      writeFileSync(`${dir}404.html`, readFileSync(`${dir}index.html`, 'utf8'))
      writeFileSync(`${dir}.nojekyll`, '')
      mkdirSync(`${dir}m`, { recursive: true })
      const go = '../preview.html'
      writeFileSync(`${dir}m/index.html`, `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=${go}"><title>Giả lập điện thoại</title></head><body><a href="${go}">Mở giả lập điện thoại</a></body></html>`)
    },
  }
}

// Base của bản Pages: "/<tên-repo>/" (project site) hoặc "/" (repo <user>.github.io). Luôn có "/" hai đầu.
function pagesBase() {
  const b = (process.env.PAGES_BASE || '/').trim()
  // Git Bash trên Windows tự đổi "/repo/" thành "C:/Program Files/Git/repo/". Báo lỗi thay vì build sai đường dẫn.
  if (/[:\\]/.test(b)) throw new Error(`PAGES_BASE không hợp lệ: "${b}". Trên Git Bash chạy: MSYS_NO_PATHCONV=1 PAGES_BASE=/ten-repo/ npm run build:pages`)
  return `/${b.replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/')
}

// Link ngắn khi chạy dev: /m mở trang giả lập điện thoại (preview.html). Chỉ có ở server dev, không vào bản build.
function shortLinkPlugin() {
  return {
    name: 'thg-short-link',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/m' || req.url === '/m/') {
          res.statusCode = 302
          res.setHeader('Location', '/preview.html')
          return res.end()
        }
        next()
      })
    },
  }
}

// Phiên bản hiện ở cuối màn Cá nhân, lấy từ package.json.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig(({ mode }) => {
  const frappe = mode === 'frappe'
  const pages = mode === 'pages'
  const routerBase = frappe ? '/thg/' : pages ? pagesBase() : '/'
  return {
    base: frappe ? '/assets/thg_mobile/frontend/' : routerBase,
    plugins: [vue(), manifestPlugin(routerBase), shortLinkPlugin(), ...(frappe ? [frappePagePlugin()] : []), ...(pages ? [pagesPlugin()] : [])],
    resolve: {
      alias: {
        '@api-impl': fileURLToPath(new URL(frappe ? './src/api/frappe.js' : './src/api/mock.js', import.meta.url)),
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    define: {
      __DATA_MODE__: JSON.stringify(frappe ? 'frappe' : 'mock'),
      __ROUTER_BASE__: JSON.stringify(routerBase),
      __APP_VERSION__: JSON.stringify(version),
    },
    build: {
      target: 'esnext',
      outDir: frappe ? '../thg_mobile/public/frontend' : pages ? 'dist-pages' : 'dist',
      // Bản Pages build thêm trang giả lập khung điện thoại.
      rolldownOptions: pages
        ? { input: { main: fileURLToPath(new URL('./index.html', import.meta.url)), preview: fileURLToPath(new URL('./preview.html', import.meta.url)) } }
        : undefined,
      emptyOutDir: true,
    },
    server: {
      port: 5180,
      host: true,
      // Khi chạy dev với Frappe thật: đặt FRAPPE_URL=http://localhost:8000
      proxy: process.env.FRAPPE_URL
        ? { '/api': process.env.FRAPPE_URL, '/files': process.env.FRAPPE_URL, '/private': process.env.FRAPPE_URL }
        : undefined,
    },
  }
})
