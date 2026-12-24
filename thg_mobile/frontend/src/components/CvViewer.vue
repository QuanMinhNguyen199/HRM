<script setup>
// Nội dung xem CV trong popup ở Hồ sơ ứng tuyển (người dùng chốt 24/12/2026: mở popup, không mở màn riêng hay tab mới).
// PDF vẽ từng trang bằng pdf.js (không dùng iframe: Safari iOS chỉ hiện trang đầu). Ảnh hiện thẳng. Word không xem
// trước được trên trình duyệt điện thoại: báo rõ, nút Tải file ở chân popup. Quyền xem kiểm ở server (applicant_cv).
// Cha chỉ dựng component này khi popup mở (v-if), nên ảnh trang được dọn khi đóng.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { FileText } from '@/lib/icons.js'
import States from '@/components/States.vue'
import { loadPdfjs } from '@/lib/pdfParse.js'

const props = defineProps({
  cv: { type: Object, required: true }, // { name, url }
  owner: { type: String, default: '' },
})
const kind = computed(() => {
  const n = (props.cv?.name ?? '').toLowerCase()
  if (n.endsWith('.pdf')) return 'pdf'
  if (/\.(jpe?g|png|webp|gif|heic)$/.test(n)) return 'image'
  return 'other'
})

// CV thường 1–4 trang; vẽ tối đa MAX trang để máy yếu không treo, phần còn lại tải file để xem.
const MAX = 20
const root = ref(null)
const pages = ref([])
const total = ref(0)
const rendering = ref(false)
const fileError = ref(null)
const imageFailed = ref(false)
let stopped = false
function clearPages() {
  for (const p of pages.value) URL.revokeObjectURL(p.src)
  pages.value = []
}
async function renderPdf() {
  clearPages()
  fileError.value = null
  rendering.value = true
  try {
    const res = await fetch(props.cv.url, { credentials: 'same-origin' })
    if (!res.ok) throw new Error('Không tải được CV. Kiểm tra kết nối rồi thử lại.')
    const data = new Uint8Array(await res.arrayBuffer())
    const pdfjs = await loadPdfjs()
    const doc = await pdfjs.getDocument({ data }).promise
    total.value = doc.numPages
    // Vẽ theo bề ngang popup và mật độ điểm ảnh để chữ nét; phóng to bằng hai ngón như mọi trang web.
    const width = Math.min(root.value?.clientWidth || 340, 800)
    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    for (let p = 1; p <= Math.min(doc.numPages, MAX); p++) {
      if (stopped) return
      const page = await doc.getPage(p)
      const base = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: (width / base.width) * dpr })
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
      if (stopped) return
      pages.value.push({ src: URL.createObjectURL(blob), w: canvas.width, h: canvas.height })
    }
  } catch (e) {
    fileError.value = e instanceof Error ? e : new Error('Không mở được file CV.')
  } finally {
    rendering.value = false
  }
}
onMounted(() => { if (props.cv?.url && kind.value === 'pdf') renderPdf() })
onBeforeUnmount(() => { stopped = true; clearPages() })
</script>

<template>
  <div ref="root" class="cv">
    <p class="cv__head">
      <span class="cv__name">{{ cv.name }}</span>
      <span v-if="owner" class="meta">{{ owner }}</span>
    </p>
    <template v-if="kind === 'pdf'">
      <States v-if="fileError" kind="error" title="Không mở được CV" :error="fileError" @retry="renderPdf" />
      <template v-else>
        <figure v-for="(p, i) in pages" :key="p.src" class="cv__page">
          <img :src="p.src" :alt="`Trang ${i + 1} của CV`" :width="p.w" :height="p.h" />
        </figure>
        <States v-if="rendering" kind="loading" :rows="2" />
        <p v-if="!rendering && total > MAX" class="meta">Đang hiện {{ MAX }}/{{ total }} trang. Tải file để xem đủ.</p>
      </template>
    </template>
    <figure v-else-if="kind === 'image' && !imageFailed" class="cv__page">
      <img :src="cv.url" :alt="`CV của ${owner}`" @error="imageFailed = true" />
    </figure>
    <States v-else :icon="FileText" title="Không xem trước được file này trong app" text="File Word và một số loại ảnh chỉ mở được bằng ứng dụng trên máy. Tải file để xem." />
  </div>
</template>

<style scoped>
.cv { display: grid; gap: 12px; }
.cv__head { display: grid; gap: 2px; }
.cv__name { font-weight: 600; overflow-wrap: anywhere; }
/* Mỗi trang một tấm giấy trắng, kể cả giao diện tối (CV vốn in trên nền trắng). */
.cv__page { margin: 0; border-radius: var(--r-md); overflow: hidden; background: #fff; box-shadow: 0 0 0 1px var(--hairline-strong), var(--shadow-card); }
/* Nền xám nhạt quanh trang để thấy mép giấy trắng trên nền popup trắng. */
.cv { background: var(--surface); margin-inline: -20px; padding: 12px 16px 16px; }
.cv__head { padding-inline: 4px; }
.cv__page img { display: block; inline-size: 100%; block-size: auto; }
</style>
