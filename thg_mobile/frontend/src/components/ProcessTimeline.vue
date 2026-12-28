<script setup>
// "Quá trình xử lý" dùng chung cho đơn từ, hồ sơ ứng tuyển, đề nghị tuyển dụng và đơn nghỉ việc (22/12/2026).
// Mỗi bước là chấm tròn 12px theo màu trạng thái, không dùng icon: nhãn bước đã nói việc gì xảy ra, và icon dễ bị dùng
// chung cho hai việc khác nhau. Màu không đứng một mình: nhãn có chữ, bước đang chờ có vòng rỗng và chữ màu chờ.
//
// steps: [{ label, by?, at?, note?, tone?: 'info' | 'approved' | 'rejected' | 'hold' | 'neutral', pending?, later? }]
// - pending: bước đang chờ (luôn ở cuối), vòng rỗng màu chờ.
// - later: bước chưa tới (chỉ đơn nghỉ việc), vòng xám, chữ phụ.
// Luôn hiện đủ mọi bước, không thu gọn (người dùng chốt 25/12/2026).
import { fmtDateTime } from '@/lib/dates.js'

defineProps({ steps: { type: Array, required: true } })
const stateOf = (h) => (h.pending ? 'pending' : h.later ? 'later' : h.tone || 'neutral')
</script>

<template>
  <!-- role="list": Safari bỏ ngữ nghĩa danh sách của <ol> khi list-style: none. -->
  <ol class="card timeline" role="list">
    <li v-for="(h, i) in steps" :key="i" class="tl" :class="`tl--${stateOf(h)}`">
      <span class="tl__dot" aria-hidden="true" />
      <div class="tl__body">
        <p class="tl__title">{{ h.label }}</p>
        <p v-if="h.by" class="tl__by">{{ h.by }}</p>
        <p v-if="h.at" class="meta num">{{ fmtDateTime(h.at) }}</p>
        <p v-if="h.note" class="tl__note">{{ h.note }}</p>
      </div>
    </li>
  </ol>
</template>

<style scoped>
.timeline { list-style: none; padding: 16px 16px 0; margin: 0; }

.tl { position: relative; display: grid; grid-template-columns: 12px 1fr; gap: 12px; padding-block-end: 16px; }
/* Đường nối từ chấm này xuống chấm sau. */
.tl:not(:last-child)::before {
  content: ''; position: absolute; inset-inline-start: 5px; inset-block: 18px 0;
  inline-size: 2px; background: var(--hairline);
}
.tl__dot { box-sizing: border-box; inline-size: 12px; block-size: 12px; border-radius: 50%; margin-block-start: 5px; background: var(--neutral-text); }
.tl--info .tl__dot { background: var(--info-text); }
.tl--approved .tl__dot { background: var(--approved-text); }
.tl--rejected .tl__dot { background: var(--rejected-text); }
.tl--hold .tl__dot { background: var(--hold-text); }
/* Vòng rỗng vẽ bằng border (không dùng box-shadow) để vẫn hiện ở chế độ tương phản cao. */
.tl--pending .tl__dot { background: var(--surface); border: 2px solid var(--pending-text); }
.tl--later .tl__dot { background: var(--surface); border: 2px solid var(--hairline); }
.tl__title { font-weight: 500; text-wrap: wrap; } /* xuống dòng khi hết chỗ, không cân dòng: tên bước không bị tách giữa chừng */
.tl__by { font-weight: 500; } /* tên người ở dòng riêng dưới tên bước (người dùng chốt 25/12/2026) */
.tl--pending .tl__title { color: var(--pending-text); } /* chỉ tên bước mang màu chờ, tên người giữ màu chữ thường như Figma (28/12/2026) */
.tl--later :is(.tl__title, .tl__by) { color: var(--text-2); font-weight: 400; }
.tl__note { margin-block-start: 6px; padding: 8px 12px; border-radius: var(--r-md); background: var(--surface-2); }

/* Trình duyệt ép nền về Canvas ở chế độ tương phản cao, nên chấm đặc và đường nối phải tắt ép màu mới hiện. */
@media (forced-colors: active) {
  .tl__dot, .tl:not(:last-child)::before { forced-color-adjust: none; }
  .tl .tl__dot { background: CanvasText; }
  .tl.tl--pending .tl__dot, .tl.tl--later .tl__dot { background: Canvas; border-color: CanvasText; }
  .tl:not(:last-child)::before { background: CanvasText; }
}
</style>
