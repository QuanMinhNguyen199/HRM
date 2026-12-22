<script setup>
// "Quá trình xử lý" dùng chung cho đơn từ, hồ sơ ứng tuyển, đề nghị tuyển dụng và đơn nghỉ việc (22/12/2026).
// Mỗi bước là chấm tròn 12px theo màu trạng thái, không dùng icon: nhãn bước đã nói việc gì xảy ra, và icon dễ bị dùng
// chung cho hai việc khác nhau. Màu không đứng một mình: nhãn có chữ, bước đang chờ có vòng rỗng và chữ màu chờ.
//
// steps: [{ label, by?, at?, note?, tone?: 'info' | 'approved' | 'rejected' | 'hold' | 'neutral', pending?, later? }]
// - pending: bước đang chờ (luôn ở cuối), vòng rỗng màu chờ.
// - later: bước chưa tới (chỉ đơn nghỉ việc), vòng xám, chữ phụ.
// Dài hơn `keep` bước thì chỉ hiện các bước cuối, các bước cũ mở bằng nút ở đầu danh sách (useHistoryPreview).
import { toRef } from 'vue'
import { ChevronDown, ChevronUp } from '@/lib/icons.js'
import { useHistoryPreview } from '@/composables/useHistoryPreview.js'
import { fmtDateTime } from '@/lib/dates.js'

const props = defineProps({
  steps: { type: Array, required: true },
  keep: { type: Number, default: 3 },
})
const { tlOpen, tlHidden, tlShown, tlCanToggle } = useHistoryPreview(toRef(props, 'steps'), props.keep)
const stateOf = (h) => (h.pending ? 'pending' : h.later ? 'later' : h.tone || 'neutral')
</script>

<template>
  <!-- role="list": Safari bỏ ngữ nghĩa danh sách của <ol> khi list-style: none. -->
  <ol class="card timeline" role="list">
    <li v-if="tlCanToggle" class="tl-more-row">
      <button type="button" class="tl-more" :aria-expanded="tlOpen" @click="tlOpen = !tlOpen">
        <component :is="tlOpen ? ChevronUp : ChevronDown" :size="18" aria-hidden="true" />{{ tlOpen ? 'Thu gọn các bước trước' : `Xem ${tlHidden} bước trước` }}
      </button>
    </li>
    <li v-for="(h, i) in tlShown" :key="i" class="tl" :class="`tl--${stateOf(h)}`">
      <span class="tl__dot" aria-hidden="true" />
      <div class="tl__body">
        <p class="tl__title">{{ h.label }}<template v-if="h.by"> · <span class="tl__by">{{ h.by }}</span></template></p>
        <p v-if="h.at" class="meta num">{{ fmtDateTime(h.at) }}</p>
        <p v-if="h.note" class="tl__note">{{ h.note }}</p>
      </div>
    </li>
  </ol>
</template>

<style scoped>
.timeline { list-style: none; padding: 16px 16px 0; margin: 0; }
.tl-more-row { padding-block-start: 0; }
/* Nút mở các bước cũ. Nằm đầu dòng thời gian, vì bước cũ ở trên. */
.tl-more {
  display: flex; align-items: center; gap: 6px; inline-size: 100%; min-block-size: var(--target-size);
  margin-block: -12px 4px; padding: 0; border: 0; background: none; font: inherit;
  font-size: var(--fs-label); line-height: var(--lh-label); font-weight: 600; color: var(--ink);
  text-align: start; cursor: pointer;
}
.tl-more:focus-visible { outline: 3px solid var(--brand-red-ui); outline-offset: 2px; border-radius: var(--r-sm, 6px); }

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
.tl__title { font-weight: 500; }
.tl__by { white-space: nowrap; } /* tên người không bị ngắt giữa họ và tên */
.tl--pending .tl__title { color: var(--pending-text); }
.tl--later .tl__title { color: var(--text-2); font-weight: 400; }
.tl__note { margin-block-start: 6px; padding: 8px 12px; border-radius: var(--r-md); background: var(--surface-2); }

/* Trình duyệt ép nền về Canvas ở chế độ tương phản cao, nên chấm đặc và đường nối phải tắt ép màu mới hiện. */
@media (forced-colors: active) {
  .tl__dot, .tl:not(:last-child)::before { forced-color-adjust: none; }
  .tl .tl__dot { background: CanvasText; }
  .tl.tl--pending .tl__dot, .tl.tl--later .tl__dot { background: Canvas; border-color: CanvasText; }
  .tl:not(:last-child)::before { background: CanvasText; }
}
</style>
