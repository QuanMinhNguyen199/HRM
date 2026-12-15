<script setup>
// Mục tiêu trong kỳ đánh giá (Goal của Frappe HR, 15/12/2026), dùng chung cho hai phía:
// - Trưởng bộ phận (canManage): giao, sửa, xóa mục tiêu theo KRA của mẫu đánh giá, cập nhật tiến độ, và đặt % từng KRA
//   cho riêng người đó (Appraisal → bảng KRA, tổng 100%; KRA không dùng đặt 0%), ngay trong sheet giao mục tiêu.
// - Nhân viên (canProgress): xem mục tiêu, cập nhật tiến độ của mình.
// Nhóm theo KRA của mẫu, kèm trọng số. Chỉ giao được theo KRA có trong mẫu; mẫu chưa có KRA thì nói rõ cần Phòng Nhân sự
// thêm trên Frappe HR. Đổi xong thì phát 'changed' để màn cha tải lại (điểm mục tiêu do Frappe tính lại).
import { computed, nextTick, ref } from 'vue'
import { CircleAlert, LoaderCircle, Plus, Trash2 } from '@/lib/icons.js'
import BottomSheet from '@/components/BottomSheet.vue'
import DateInput from '@/components/DateInput.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { fmtNumber } from '@/lib/format.js'
import { fmtDate } from '@/lib/dates.js'

const props = defineProps({
  goals: { type: Array, default: () => [] },
  kras: { type: Array, default: () => [] },
  employeeId: { type: String, default: '' },
  period: { type: Object, default: null },
  canManage: { type: Boolean, default: false },
  canProgress: { type: Boolean, default: false },
})
const emit = defineEmits(['changed'])

// Nhóm theo KRA của mẫu, chỉ KRA đã có mục tiêu (rút gọn 15/12/2026: chưa có mục tiêu thì chỉ còn nút Giao mục tiêu);
// mục tiêu có KRA ngoài mẫu (dữ liệu cũ) nằm ở nhóm cuối.
const groups = computed(() => {
  const list = props.kras.map((k) => ({ ...k, goals: props.goals.filter((g) => g.kra === k.title) }))
  const known = new Set(props.kras.map((k) => k.title))
  const other = props.goals.filter((g) => !known.has(g.kra))
  if (other.length) list.push({ title: 'KRA khác', weight: null, goals: other })
  return list.filter((g) => g.goals.length)
})
const editable = computed(() => props.canManage || props.canProgress)

// ----- Sheet: giao / sửa (trưởng bộ phận) hoặc chỉ cập nhật tiến độ -----
const sheet = ref(null)
const form = ref({})
const original = ref(null)
const errors = ref({})
const busy = ref(false)
const confirmDelete = ref(false)
// % từng KRA trong sheet (trưởng bộ phận). Tổng phải 100%.
const weights = ref({})
const weightTotal = computed(() => Math.round(Object.values(weights.value).reduce((n, v) => n + (Number(v) || 0), 0) * 100) / 100)
const weightsChanged = computed(() => props.kras.some((k) => (Number(weights.value[k.title]) || 0) !== k.weight))
const resetWeights = () => { weights.value = Object.fromEntries(props.kras.map((k) => [k.title, k.weight])) }
const mode = computed(() => (!original.value ? 'new' : props.canManage ? 'edit' : 'progress'))
function openNew(kra = '') {
  original.value = null
  // Chọn sẵn KRA đầu tiên đang có % (KRA 0% là KRA người này không dùng).
  form.value = { title: '', kra: kra || (props.kras.find((k) => k.weight > 0) ?? props.kras[0])?.title || '', description: '', from: props.period?.from ?? '', to: props.period?.to ?? '', progress: 0 }
  resetWeights()
  errors.value = {}
  confirmDelete.value = false
  sheet.value.open()
}
function openGoal(g) {
  if (!editable.value) return
  original.value = g
  form.value = { ...g }
  resetWeights()
  errors.value = {}
  confirmDelete.value = false
  sheet.value.open()
}
async function save() {
  const f = form.value
  const err = {}
  if (mode.value !== 'progress') {
    if (!f.title.trim()) err.title = 'Nhập tên mục tiêu.'
    if (!f.kra) err.kra = 'Chọn KRA.'
    if (f.from && f.to && f.to < f.from) err.to = 'Ngày kết thúc phải sau ngày bắt đầu.'
    if (props.canManage) {
      if (Object.values(weights.value).some((v) => !(Number(v) >= 0 && Number(v) <= 100))) err.weights = 'Mỗi KRA từ 0 đến 100%.'
      else if (Math.abs(weightTotal.value - 100) > 0.01) err.weights = `Tổng các KRA đang ${String(weightTotal.value).replace('.', ',')}%, cần đúng 100%.`
      else if (!(Number(weights.value[f.kra]) > 0)) err.weights = 'KRA của mục tiêu này đang 0%. Đặt % cho KRA đó.'
    }
  }
  errors.value = err
  if (Object.keys(err).length) {
    await nextTick()
    document.getElementById(`goal-${Object.keys(err)[0]}`)?.focus()
    return
  }
  busy.value = true
  try {
    let g = original.value
    if (mode.value !== 'progress' && weightsChanged.value) await api.saveKraWeights(props.employeeId, Object.fromEntries(Object.entries(weights.value).map(([k, v]) => [k, Number(v) || 0])))
    if (mode.value !== 'progress') g = await api.saveGoal({ id: g?.id, employee: props.employeeId, title: f.title, kra: f.kra, description: f.description, from: f.from, to: f.to })
    if (mode.value !== 'new' && Number(f.progress) !== original.value.progress) await api.updateGoalProgress(g.id, Number(f.progress))
    sheet.value.close()
    toast(mode.value === 'new' ? 'Đã giao mục tiêu' : 'Đã lưu mục tiêu', 'success')
    emit('changed')
  } catch (e) {
    errors.value = { server: e.message }
  } finally {
    busy.value = false
  }
}
async function remove() {
  if (!confirmDelete.value) { confirmDelete.value = true; return }
  busy.value = true
  try {
    await api.deleteGoal(original.value.id)
    sheet.value.close()
    toast('Đã xóa mục tiêu', 'success')
    emit('changed')
  } catch (e) {
    errors.value = { server: e.message }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="goals">
    <p v-if="!kras.length && canManage" class="text-card is-empty">Mẫu đánh giá của nhân viên chưa có KRA. Phòng Nhân sự thêm KRA vào mẫu trên Frappe HR thì mới giao được mục tiêu.</p>
    <p v-else-if="!goals.length && !canManage" class="text-card is-empty">Chưa có mục tiêu. Trưởng bộ phận giao mục tiêu cho bạn trong kỳ này.</p>

    <section v-for="k in groups" :key="k.title" class="kra" :aria-label="`KRA ${k.title}`">
      <p class="kra__head"><span class="kra__title">{{ k.title }}</span><span v-if="k.weight != null" class="meta num">{{ fmtNumber(k.weight) }}%</span></p>
      <div class="group">
        <component :is="editable ? 'button' : 'div'" v-for="g in k.goals" :key="g.id" :type="editable ? 'button' : undefined" class="goal" @click="openGoal(g)">
          <span class="goal__title">{{ g.title }}</span>
          <span v-if="g.description" class="meta goal__desc">{{ g.description }}</span>
          <span class="goal__row">
            <progress :value="g.progress" max="100" class="goal__bar" aria-hidden="true" />
            <span class="num goal__pct">{{ fmtNumber(g.progress) }}%</span>
          </span>
          <span class="visually-hidden">Tiến độ {{ fmtNumber(g.progress) }}%{{ editable ? ', bấm để cập nhật' : '' }}</span>
        </component>
      </div>
    </section>

    <button v-if="canManage && kras.length" type="button" class="btn btn--secondary btn--block add" @click="openNew()">
      <Plus :size="20" aria-hidden="true" /> Giao mục tiêu
    </button>
  </div>

  <BottomSheet ref="sheet" :title="mode === 'new' ? 'Giao mục tiêu' : mode === 'edit' ? 'Sửa mục tiêu' : 'Cập nhật tiến độ'">
    <template v-if="mode === 'progress'">
      <p class="lead sheet-lead">{{ form.title }}</p>
    </template>
    <template v-else>
      <div class="field">
        <label class="field__label" for="goal-title">Mục tiêu <span class="field__req" aria-hidden="true">*</span></label>
        <input id="goal-title" v-model="form.title" class="input" maxlength="140" required :aria-invalid="!!errors.title || undefined" aria-describedby="goal-title-err" />
        <span v-if="errors.title" id="goal-title-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ errors.title }}</span>
      </div>
      <div class="field">
        <label class="field__label" for="goal-kra">KRA <span class="field__req" aria-hidden="true">*</span></label>
        <select id="goal-kra" v-model="form.kra" class="select" required :aria-invalid="!!errors.kra || undefined">
          <option v-for="k in kras" :key="k.title" :value="k.title">{{ k.title }}</option>
        </select>
      </div>
      <!-- % từng KRA cho riêng người này (Appraisal → bảng KRA). Tổng 100%; KRA không dùng để 0. -->
      <fieldset class="field weights" aria-describedby="goal-weights-hint goal-weights-err">
        <legend class="field__label">% từng KRA <span class="field__req" aria-hidden="true">*</span></legend>
        <label v-for="k in kras" :key="k.title" class="weight">
          <span class="weight__name">{{ k.title }}</span>
          <span class="weight__in">
            <input :id="k.title === kras[0]?.title ? 'goal-weights' : undefined" v-model.number="weights[k.title]" type="number" inputmode="decimal" min="0" max="100" step="5" class="input num" :aria-invalid="!!errors.weights || undefined" @input="delete errors.weights" />
            <span aria-hidden="true">%</span>
          </span>
        </label>
        <span id="goal-weights-hint" class="field__hint num" :class="{ 'is-off': Math.abs(weightTotal - 100) > 0.01 }">Tổng: {{ fmtNumber(weightTotal) }}%<template v-if="Math.abs(weightTotal - 100) > 0.01">, cần đúng 100%</template>. Điểm mục tiêu tính theo % này.</span>
        <span v-if="errors.weights" id="goal-weights-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ errors.weights }}</span>
      </fieldset>
      <div class="field">
        <label class="field__label" for="goal-desc">Mô tả, cách đo</label>
        <textarea id="goal-desc" v-model="form.description" class="textarea" rows="2" maxlength="1000" />
      </div>
      <div class="field-row field">
        <div class="field">
          <label class="field__label" for="goal-from">Từ ngày</label>
          <DateInput id="goal-from" v-model="form.from" type="date" />
        </div>
        <div class="field">
          <label class="field__label" for="goal-to">Đến ngày</label>
          <DateInput id="goal-to" v-model="form.to" type="date" :min="form.from || undefined" :aria-invalid="!!errors.to || undefined" />
        </div>
      </div>
      <span v-if="errors.to" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ errors.to }}</span>
      <p v-if="period" class="field__hint num">Kỳ đánh giá: {{ fmtDate(period.from) }} – {{ fmtDate(period.to) }}</p>
    </template>
    <div v-if="mode !== 'new'" class="field">
      <label class="field__label" for="goal-progress">Tiến độ: <span class="num">{{ fmtNumber(Number(form.progress)) }}%</span></label>
      <input id="goal-progress" v-model.number="form.progress" type="range" min="0" max="100" step="5" class="range" />
    </div>
    <p v-if="errors.server" class="notice notice--error" role="alert"><CircleAlert :size="18" aria-hidden="true" />{{ errors.server }}</p>
    <button v-if="mode === 'edit'" type="button" class="btn btn--ghost btn--sm del" :disabled="busy" @click="remove">
      <Trash2 :size="18" aria-hidden="true" /> {{ confirmDelete ? 'Bấm lần nữa để xóa mục tiêu' : 'Xóa mục tiêu' }}
    </button>
    <template #footer>
      <button type="button" class="btn btn--primary btn--block" :disabled="busy" @click="save">
        <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
        {{ mode === 'new' ? 'Giao mục tiêu' : 'Lưu' }}
      </button>
    </template>
  </BottomSheet>
</template>

<style scoped>
.goals { display: grid; gap: 16px; }
.kra { display: grid; gap: 8px; }
.kra__head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding-inline: 4px; }
.kra__title { font-weight: 600; }
.goal { display: grid; gap: 4px; inline-size: 100%; padding: 14px 16px; text-align: start; font: inherit; color: inherit; background: none; border: 0; }
button.goal { cursor: pointer; }
@media (hover: hover) { button.goal:hover { background: var(--interactive-soft); } }
.goal + .goal { border-block-start: 1px solid var(--hairline); }
.goal__title { font-weight: 500; }
.goal__desc { white-space: pre-wrap; }
.goal__row { display: flex; align-items: center; gap: 10px; margin-block-start: 4px; }
.goal__bar { flex: 1; block-size: 8px; appearance: none; border: 0; border-radius: 4px; overflow: hidden; background: var(--skeleton); }
.goal__bar::-webkit-progress-bar { background: var(--skeleton); }
.goal__bar::-webkit-progress-value { background: var(--neutral-text); border-radius: 4px; }
.goal__bar::-moz-progress-bar { background: var(--neutral-text); }
.goal__pct { font-weight: 600; min-inline-size: 4ch; text-align: end; }
.text-card { background: var(--surface); border-radius: var(--r-lg); padding: 12px 16px; }
.is-empty { color: var(--text-2); }
.range { inline-size: 100%; min-block-size: 44px; accent-color: var(--brand-red); }
.sheet-lead { margin-block-end: 16px; }
.del { margin-block-start: 12px; color: var(--rejected-text); }
.weights { border: 0; padding: 0; margin: 0; min-inline-size: 0; display: grid; gap: 8px; }
.weights legend { padding: 0; margin-block-end: 2px; }
.weight { display: flex; align-items: center; gap: 12px; }
.weight__name { flex: 1; min-inline-size: 0; }
.weight__in { display: inline-flex; align-items: center; gap: 6px; flex: none; }
.weight__in .input { inline-size: 5.5rem; text-align: end; }
.is-off { color: var(--rejected-text); font-weight: 600; }
</style>
