<script setup>
// Bottom sheet dựa trên <dialog> mở bằng showModal(): trình duyệt lo focus, Esc, cử chỉ Back và inert trang nền.
import { ref, useId } from 'vue'
import { X } from '@/lib/icons.js'

const props = defineProps({
  title: { type: String, required: true },
  dismissible: { type: Boolean, default: true },
})
const emit = defineEmits(['close'])
const dlg = ref(null)
const titleId = useId()

function open() { dlg.value?.showModal() }
function close() { dlg.value?.close() }
function onCancel(e) { if (!props.dismissible) e.preventDefault() }
// Bấm ra ngoài để đóng: dùng closedby="any" khi trình duyệt hỗ trợ, còn lại kiểm tra toạ độ.
let pressedOutside = false
const outside = (e) => {
  const r = dlg.value.getBoundingClientRect()
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
}
const hasClosedBy = typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype
function onDown(e) { pressedOutside = !hasClosedBy && props.dismissible && outside(e) }
function onUp(e) { if (pressedOutside && outside(e)) close() }

defineExpose({ open, close })
</script>

<template>
  <dialog
    ref="dlg"
    class="sheet"
    :aria-labelledby="titleId"
    :closedby="dismissible ? 'any' : 'none'"
    @close="emit('close')"
    @cancel="onCancel"
    @pointerdown="onDown"
    @pointerup="onUp"
  >
    <div class="sheet__grip" aria-hidden="true" />
    <div class="sheet__head">
      <h2 :id="titleId" class="sheet__title">{{ title }}</h2>
      <button v-if="dismissible" type="button" class="icon-btn" aria-label="Đóng" @click="close">
        <X :size="22" aria-hidden="true" />
      </button>
    </div>
    <div class="sheet__body"><slot /></div>
    <div v-if="$slots.footer" class="sheet__foot"><slot name="footer" /></div>
  </dialog>
</template>

<style scoped>
.sheet {
  inline-size: 100%; max-inline-size: var(--content-max);
  max-block-size: min(88dvh, 720px);
  margin: auto auto 0;
  padding: 0;
  border: 0; border-radius: var(--r-sheet) var(--r-sheet) 0 0;
  background: var(--surface); color: var(--ink);
  box-shadow: var(--shadow-sheet);
  overscroll-behavior: contain;
}
.sheet[open] { display: flex; flex-direction: column; }
.sheet::backdrop { background: var(--scrim); overflow: hidden; overscroll-behavior: contain; }
@media (min-width: 600px) {
  .sheet { margin: auto; border-radius: var(--r-sheet); }
}
.sheet[open] { animation: sheet-in 240ms var(--ease-out); }
.sheet[open]::backdrop { animation: fade-in 240ms var(--ease-out); }
@keyframes sheet-in { from { transform: translateY(24px); opacity: 0.4; } }
@keyframes fade-in { from { opacity: 0; } }
.sheet__grip { inline-size: 36px; block-size: 4px; border-radius: 2px; background: var(--hairline); margin: 8px auto 0; }
.sheet__head { display: flex; align-items: center; gap: 8px; padding: 6px 8px 4px 20px; }
.sheet__title { flex: 1; font-size: var(--fs-sheet); line-height: var(--lh-sheet); font-weight: 600; }
.sheet__body { padding: 8px 20px 16px; overflow-y: auto; }
.sheet__foot {
  padding: 12px 20px calc(12px + var(--safe-bottom));
  border-block-start: 1px solid var(--hairline);
}
</style>
