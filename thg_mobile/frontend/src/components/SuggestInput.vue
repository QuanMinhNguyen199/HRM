<script setup>
// Ô nhập chữ tự do kèm gợi ý (người dùng 11/12/2026): gõ gì cũng được; danh sách gợi ý lọc theo chữ đã gõ và
// ẩn khi chữ đã trùng một gợi ý. Danh sách nằm trong luồng trang ngay dưới ô (không nổi đè), tên dài xuống dòng,
// nên không bao giờ tràn khung như <select> hay <datalist>. Chỉ hiện khi con trỏ ở trong ô hoặc trong danh sách.
import { computed, ref } from 'vue'

const model = defineModel({ type: String, required: true })
// Danh sách đang hiện hay không, để màn gọi đổi câu gợi ý bên dưới ô.
const open = defineModel('open', { type: Boolean, default: false })
const props = defineProps({
  id: { type: String, required: true },
  options: { type: Array, default: () => [] }, // chuỗi
  groupLabel: { type: String, required: true }, // tên nhóm cho trình đọc màn hình, ví dụ "Tin đang đăng"
  max: { type: Number, default: 6 },
  invalid: { type: Boolean, default: false },
  describedby: { type: String, default: undefined },
  maxlength: { type: Number, default: 140 },
})
const emit = defineEmits(['input', 'pick'])

const norm = (t = '') => t.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi')
const fold = (t) => norm(t).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
const focused = ref(false)
const list = computed(() => {
  const q = norm(model.value)
  const all = [...new Set(props.options.filter(Boolean))]
  if (q && all.some((o) => norm(o) === q)) return []
  if (!q) return all.slice(0, props.max)
  // Khớp đúng dấu trước; không có thì tìm không dấu ("do quang" ra "Đỗ Quang").
  const exact = all.filter((o) => norm(o).includes(q))
  return (exact.length ? exact : all.filter((o) => fold(o).includes(fold(q)))).slice(0, props.max)
})
const shown = computed(() => focused.value && list.value.length > 0)

function sync() {
  open.value = shown.value
}
function onFocusIn() {
  focused.value = true
  sync()
}
function onFocusOut(e) {
  if (!e.currentTarget.contains(e.relatedTarget)) {
    focused.value = false
    sync()
  }
}
function onInput(e) {
  model.value = e.target.value
  emit('input')
  sync()
}
function pick(o) {
  model.value = o
  emit('pick', o)
  document.getElementById(props.id)?.focus()
  sync()
}
</script>

<template>
  <div class="suggest" @focusin="onFocusIn" @focusout="onFocusOut">
    <input
      :id="id" :value="model" class="input" type="text" autocomplete="off" :maxlength="maxlength" enterkeyhint="next"
      required :aria-invalid="invalid || undefined" :aria-describedby="describedby" @input="onInput"
    />
    <div v-if="shown" class="sugg" role="group" :aria-label="groupLabel">
      <button v-for="o in list" :key="o" type="button" class="sugg__opt" @click="pick(o)">{{ o }}</button>
    </div>
  </div>
</template>

<style scoped>
.suggest { display: grid; gap: 8px; }
.sugg { display: grid; padding: 4px; border-radius: var(--r-md); background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--hairline); }
.sugg__opt {
  position: relative; display: flex; align-items: center; min-block-size: var(--target-size); padding: 8px 12px;
  border: 0; border-radius: calc(var(--r-md) - 4px); background: transparent; color: var(--ink);
  font: inherit; text-align: start; overflow-wrap: anywhere; cursor: pointer;
}
.sugg__opt + .sugg__opt::before { content: ''; position: absolute; inset: 0 12px auto; block-size: 1px; background: var(--hairline); }
/* Rê một dòng thì ẩn đường kẻ trên nó và của dòng ngay sau, như danh sách nhóm. */
@media (hover: hover) {
  .sugg__opt:hover { background: var(--interactive-soft); }
  .sugg__opt:hover::before, .sugg__opt:hover + .sugg__opt::before { opacity: 0; }
}
.sugg__opt:active { background: var(--interactive-hover); }
.sugg__opt:focus-visible { outline: 3px solid var(--brand-red-ui); outline-offset: -3px; }
</style>
