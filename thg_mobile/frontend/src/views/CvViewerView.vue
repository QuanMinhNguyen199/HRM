<script setup>
// Xem CV ngay trong app (người dùng chốt 24/12/2026), thay cho mở tab mới: ở app cài trên màn hình chính, tab mới mở
// ra trình duyệt ngoài app. Màn riêng (route) để nút Back và cử chỉ Back của Android về đúng hồ sơ.
// PDF vẽ từng trang bằng pdf.js (không dùng iframe: Safari iOS chỉ hiện trang đầu). Ảnh hiện thẳng. Word không xem
// trước được trên trình duyệt điện thoại: báo rõ và cho tải file. Quyền xem kiểm ở server (applicant_cv).
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { FileText } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { loadPdfjs } from '@/lib/pdfParse.js'

const route = useRoute()
const { data: a, error, loading, run } = useAsync(() => api.getApplicant(route.params.id))
const cv = computed(() => a.value?.cv ?? null)
const kind = computed(() => {
  const n = (cv.value?.name ?? '').toLowerCase()
  if (n.endsWith('.pdf')) return 'pdf'
  if (/\.(jpe?g|png|webp|gif|heic)$/.test(n)) return 'image'
  return 'other'
})

// CV thường 1–4 trang; vẽ tối đa MAX trang để máy yếu không treo, phần còn lại tải file để xem.
const MAX = 20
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
    const res = await fetch(cv.value.url, { credentials: 'same-origin' })
    if (!res.ok) throw new Error('Không tải được CV. Kiểm tra kết nối rồi thử lại.')
    const data = new Uint8Array(await res.arrayBuffer())
    const pdfjs = await loadPdfjs()
    const doc = await pdfjs.getDocument({ data }).promise
    total.value = doc.numPages
    // Vẽ theo bề ngang màn và mật độ điểm ảnh để chữ nét; phóng to bằng hai ngón như mọi trang web.
    const width = Math.min(document.getElementById('main')?.clientWidth ?? 360, 800)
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
watch([cv, kind], ([c, k]) => { if (c?.url && k === 'pdf') renderPdf() }, { immediate: true })
onBeforeUnmount(() => { stopped = true; clearPages() })
</script>

<template>
  <AppBar title="CV" :back="{ name: 'applicant', params: { id: route.params.id } }" />
  <main id="main" class="page">
    <States v-if="loading && !a" kind="loading" :rows="3" />
    <States v-else-if="error && !a" kind="error" :error="error" @retry="run" />
    <template v-else-if="a">
      <p class="cv-head">
        <span class="cv-head__name">{{ cv?.name ?? 'CV' }}</span>
        <span class="meta">{{ a.name }}</span>
      </p>

      <States v-if="!cv?.url" :icon="FileText" title="Hồ sơ này chưa có file CV" />

      <template v-else-if="kind === 'pdf'">
        <States v-if="fileError" kind="error" title="Không mở được CV" :error="fileError" @retry="renderPdf" />
        <template v-else>
          <figure v-for="(p, i) in pages" :key="p.src" class="cv-page">
            <img :src="p.src" :alt="`Trang ${i + 1} của CV`" :width="p.w" :height="p.h" />
          </figure>
          <States v-if="rendering" kind="loading" :rows="2" />
          <p v-if="!rendering && total > MAX" class="meta cv-more">Đang hiện {{ MAX }}/{{ total }} trang. Tải file để xem đủ.</p>
        </template>
      </template>

      <template v-else-if="kind === 'image' && !imageFailed">
        <figure class="cv-page"><img :src="cv.url" :alt="`CV của ${a.name}`" @error="imageFailed = true" /></figure>
      </template>

      <States v-else :icon="FileText" title="Không xem trước được file này trong app" text="File Word và một số loại ảnh chỉ mở được bằng ứng dụng trên máy. Tải file để xem." />

      <a :href="cv?.url" :download="cv?.name" class="btn btn--secondary btn--block cv-download" v-if="cv?.url">Tải file</a>
    </template>
  </main>
</template>

<style scoped>
.cv-head { display: grid; gap: 2px; padding: 0 4px 12px; }
.cv-head__name { font-weight: 600; overflow-wrap: anywhere; }
/* Mỗi trang một tấm giấy trắng trên nền trang, kể cả giao diện tối (CV vốn in trên nền trắng). */
.cv-page { margin: 0 0 12px; border-radius: var(--r-md); overflow: hidden; background: #fff; box-shadow: var(--shadow-card); }
.cv-page img { display: block; inline-size: 100%; block-size: auto; }
.cv-more { padding-inline: 4px; }
.cv-download { margin-block-start: 8px; }
</style>
