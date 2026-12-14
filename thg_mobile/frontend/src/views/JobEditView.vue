<script setup>
// Tạo hoặc sửa tin tuyển dụng ngay trong app (chỉ Phòng Nhân sự).
// Mở từ đề nghị tuyển dụng đã duyệt (?de-nghi=...) thì điền sẵn vị trí, bộ phận, số lượng, yêu cầu.
import { computed, nextTick, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CircleAlert, LoaderCircle, Plus, RotateCcw, Trash2 } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import DateInput from '@/components/DateInput.vue'
import States from '@/components/States.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import SuggestInput from '@/components/SuggestInput.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useFormGuard } from '@/composables/useFormGuard.js'

const route = useRoute()
const router = useRouter()
const editId = route.params.id ?? null
const fromReq = typeof route.query['de-nghi'] === 'string' ? route.query['de-nghi'] : null

const DEFAULT_SECTIONS = ['Mô tả công việc', 'Yêu cầu', 'Quyền lợi', 'Cách ứng tuyển']
const blank = () => ({
  title: '', department: '', location: '', positions: '', deadline: '', summary: '',
  sections: DEFAULT_SECTIONS.map((heading) => ({ heading, body: '' })),
  requisitionId: fromReq,
  reviewerId: null,
})
const form = reactive(blank())
let initial = JSON.stringify(form)
const isDirty = () => JSON.stringify(form) !== initial
const guard = useFormGuard(`draft-job-${editId ?? 'new'}`, form, { isDirty })

// Nội dung một mục: nhiều dòng thành danh sách gạch đầu dòng, một dòng thành đoạn văn.
const toBody = (s) => (s.items?.length ? s.items.join('\n') : s.text ?? '')
function fromBody(heading, body) {
  const lines = body.split('\n').map((l) => l.replace(/^[•\-–*]\s*/, '').trim()).filter(Boolean)
  return lines.length > 1 ? { heading: heading.trim(), items: lines } : { heading: heading.trim(), text: lines[0] ?? '' }
}

const opts = ref(null)
const loadError = ref(null)
const requisition = ref(null)
async function load() {
  loadError.value = null
  try {
    const [o, job, req] = await Promise.all([
      api.getJobFormOptions(),
      editId ? api.getJob(editId) : null,
      fromReq ? api.getRequisition(fromReq) : null,
    ])
    opts.value = o
    requisition.value = req
    if (guard.restored.value) return
    // Tin mới: điền sẵn địa điểm đầu tiên trong danh sách của Frappe HR, HR sửa được.
    if (!job && !form.location) form.location = o.locations?.[0] ?? ''
    if (job) {
      Object.assign(form, {
        title: job.title, department: job.department, location: job.location,
        positions: job.positions ?? '', deadline: job.deadline ?? '', summary: job.summary ?? '',
        sections: job.sections.map((s) => ({ heading: s.heading, body: toBody(s) })),
        requisitionId: job.requisitionId ?? null,
        reviewerId: job.reviewerId ?? null,
      })
    } else if (req) {
      Object.assign(form, {
        title: req.designation, department: req.department, positions: req.positions, summary: '',
        sections: form.sections.map((s) => (s.heading === 'Yêu cầu' ? { ...s, body: req.description } : s)),
      })
    }
    initial = JSON.stringify(form)
  } catch (e) {
    loadError.value = e
  }
}
load()

const errors = reactive({})
const err = (k) => errors[k]
const clearErr = (k) => delete errors[k]
function validate() {
  for (const k of Object.keys(errors)) delete errors[k]
  if (!form.title.trim()) errors.title = 'Nhập tên vị trí.'
  if (!form.department) errors.department = 'Chọn bộ phận.'
  if (!form.location.trim()) errors.location = 'Nhập địa điểm làm việc.'
  if (form.positions !== '' && !(Number(form.positions) >= 1)) errors.positions = 'Số lượng phải từ 1 trở lên.'
  form.sections.forEach((s, i) => {
    if (s.body.trim() && !s.heading.trim()) errors[`h${i}`] = 'Đặt tên cho mục này.'
  })
  if (!form.sections.some((s) => s.heading.trim() && s.body.trim())) errors.sections = 'Viết nội dung cho ít nhất một mục.'
  return Object.keys(errors).length === 0
}

function addSection() {
  form.sections.push({ heading: '', body: '' })
  nextTick(() => document.getElementById(`sec-h-${form.sections.length - 1}`)?.focus())
}
function removeSection(i) {
  form.sections.splice(i, 1)
}

const busy = ref(false)
const serverError = ref('')
async function submit() {
  serverError.value = ''
  if (!validate()) {
    await nextTick()
    document.querySelector('[aria-invalid="true"], #sections-err')?.focus()
    return
  }
  busy.value = true
  const data = {
    title: form.title, department: form.department, location: form.location,
    positions: form.positions === '' ? null : Number(form.positions), deadline: form.deadline, summary: form.summary,
    sections: form.sections.filter((s) => s.heading.trim() && s.body.trim()).map((s) => fromBody(s.heading, s.body)),
    requisitionId: form.requisitionId,
    reviewerId: form.reviewerId,
  }
  try {
    if (editId) {
      await api.updateJob(editId, data)
      guard.done()
      toast('Đã lưu thay đổi', 'success')
      router.replace({ name: 'job', params: { id: editId } })
    } else {
      const job = await api.createJob(data)
      guard.done()
      toast('Đã đăng tin tuyển dụng', 'success')
      router.replace({ name: 'job', params: { id: job.id } })
    }
  } catch (e) {
    serverError.value = e.message
    await nextTick()
    document.getElementById('server-error')?.focus()
  } finally {
    busy.value = false
  }
}
// Người cho ý kiến hồ sơ: trưởng bộ phận cùng bộ phận với tin đứng đầu danh sách.
const reviewers = computed(() => {
  const list = opts.value?.reviewers ?? []
  return [...list.filter((r) => r.department === form.department), ...list.filter((r) => r.department !== form.department)]
})
const reviewerDefault = computed(() => (form.requisitionId ? 'Người gửi đề nghị tuyển dụng' : 'Phòng Nhân sự tự sàng lọc'))
const backTo = computed(() => (editId ? { name: 'job', params: { id: editId } } : { name: 'news', query: { tab: 'jobs' } }))
</script>

<template>
  <AppBar :title="editId ? 'Sửa tin tuyển dụng' : 'Tin tuyển dụng mới'" :back="backTo" />
  <main id="main" class="page page--with-action">
    <States v-if="!opts && !loadError" kind="loading" :rows="4" />
    <States v-else-if="loadError" kind="error" :error="loadError" @retry="load" />

    <form v-else id="job-form" novalidate class="stack" @submit.prevent="submit">
      <p v-if="guard.restored.value" class="notice notice--info">
        <RotateCcw :size="18" aria-hidden="true" /> Đã khôi phục nội dung bạn đang soạn dở.
      </p>
      <p v-if="requisition" class="notice notice--info">
        Tạo từ đề nghị {{ requisition.id }} của {{ requisition.requestedBy }}. Kiểm tra lại trước khi đăng.
      </p>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="title">Tên vị trí <span class="field__req" aria-hidden="true">*</span></label>
          <!-- Gợi ý từ chức danh đã có trong Frappe HR (Designation); vị trí chưa có vẫn gõ được như thường. -->
          <SuggestInput
            id="title" v-model="form.title" :options="opts.designations ?? []" group-label="Chức danh có sẵn"
            :invalid="!!err('title')" describedby="title-err" @input="clearErr('title')" @pick="clearErr('title')"
          />
          <span v-if="err('title')" id="title-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('title') }}</span>
        </div>
        <div class="field">
          <label class="field__label" for="department">Bộ phận <span class="field__req" aria-hidden="true">*</span></label>
          <select id="department" v-model="form.department" class="select" required :aria-invalid="!!err('department') || undefined" aria-describedby="department-err" @change="clearErr('department')">
            <option value="" disabled>Chọn bộ phận</option>
            <option v-for="d in opts.departments" :key="d" :value="d">{{ d }}</option>
          </select>
          <span v-if="err('department')" id="department-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('department') }}</span>
        </div>
        <div class="field">
          <label class="field__label" for="location">Địa điểm <span class="field__req" aria-hidden="true">*</span></label>
          <input id="location" v-model="form.location" class="input" list="location-list" autocomplete="off" required :aria-invalid="!!err('location') || undefined" aria-describedby="location-err" @input="clearErr('location')" />
          <datalist id="location-list"><option v-for="l in opts?.locations ?? []" :key="l" :value="l" /></datalist>
          <span v-if="err('location')" id="location-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('location') }}</span>
        </div>
        <div class="field-row">
          <div class="field">
            <label class="field__label" for="positions">Số lượng</label>
            <input id="positions" v-model="form.positions" class="input num" type="number" inputmode="numeric" min="1" :aria-invalid="!!err('positions') || undefined" aria-describedby="positions-err" @input="clearErr('positions')" />
          </div>
          <div class="field">
            <label class="field__label" for="deadline">Hạn nhận hồ sơ</label>
            <DateInput id="deadline" v-model="form.deadline" type="date" />
          </div>
        </div>
        <span v-if="err('positions')" id="positions-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('positions') }}</span>
        <div class="field">
          <label class="field__label" for="summary">Tóm tắt</label>
          <textarea id="summary" v-model="form.summary" class="textarea" rows="2" aria-describedby="summary-hint" />
          <span id="summary-hint" class="field__hint">Một hai câu, hiện dưới tên vị trí trong danh sách tin.</span>
        </div>
      </div>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="reviewer">Trưởng bộ phận cho ý kiến hồ sơ</label>
          <select id="reviewer" v-model="form.reviewerId" class="select" aria-describedby="reviewer-hint">
            <option :value="null">{{ reviewerDefault }}</option>
            <option v-for="r in reviewers" :key="r.id" :value="r.id">{{ r.name }} · {{ r.department }}</option>
          </select>
          <span id="reviewer-hint" class="field__hint">Hồ sơ đạt vòng sàng lọc được gửi người này cho ý kiến trước khi Phòng Nhân sự mời phỏng vấn. Người được chọn nhận thông báo khi có hồ sơ chờ.</span>
        </div>
      </div>

      <h2 class="section__title sections-title">Nội dung tin</h2>
      <p class="field__hint sections-hint">Mỗi dòng là một ý. Viết liền một đoạn thì hiện thành đoạn văn.</p>

      <fieldset v-for="(s, i) in form.sections" :key="i" class="form-card sec">
        <legend class="visually-hidden">Mục {{ i + 1 }}</legend>
        <div class="field">
          <div class="sec__top">
            <label class="field__label" :for="`sec-h-${i}`">Tên mục</label>
            <button type="button" class="btn btn--ghost btn--sm sec__remove" :aria-label="`Xóa mục ${s.heading || i + 1}`" @click="removeSection(i)">
              <Trash2 :size="16" aria-hidden="true" /> Xóa
            </button>
          </div>
          <input :id="`sec-h-${i}`" v-model="s.heading" class="input" :aria-invalid="!!err(`h${i}`) || undefined" :aria-describedby="`sec-h-${i}-err`" @input="clearErr(`h${i}`)" />
          <span v-if="err(`h${i}`)" :id="`sec-h-${i}-err`" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err(`h${i}`) }}</span>
        </div>
        <div class="field">
          <label class="field__label" :for="`sec-b-${i}`">Nội dung</label>
          <textarea :id="`sec-b-${i}`" v-model="s.body" class="textarea" rows="4" @input="clearErr('sections')" />
        </div>
      </fieldset>
      <p v-if="err('sections')" id="sections-err" class="field__error" tabindex="-1"><CircleAlert :size="16" aria-hidden="true" />{{ err('sections') }}</p>
      <button type="button" class="btn btn--secondary" @click="addSection"><Plus :size="18" aria-hidden="true" /> Thêm mục</button>

      <p v-if="serverError" id="server-error" class="notice notice--error" role="alert" tabindex="-1">
        <CircleAlert :size="18" aria-hidden="true" />{{ serverError }}
      </p>
    </form>
  </main>

  <div v-if="opts" class="action-bar" v-bar-height="'--action-space'">
    <button type="submit" form="job-form" class="btn btn--primary btn--block" :disabled="busy">
      <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
      {{ busy ? 'Đang lưu…' : editId ? 'Lưu thay đổi' : 'Đăng tin' }}
    </button>
  </div>

  <BottomSheet :ref="(el) => (guard.confirmSheet.value = el)" title="Bỏ nội dung đang soạn?">
    <p class="lead">Những gì bạn vừa nhập sẽ không được lưu.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--danger" @click="guard.discard">Bỏ thay đổi</button>
        <button type="button" class="btn btn--secondary" autofocus @click="guard.keepEditing">Soạn tiếp</button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.stack { display: grid; gap: 12px; }
.sections-title { margin: 20px 0 0; }
.sections-hint { padding-inline: 4px; margin-block-start: -8px; }
.sec { gap: 16px; }
.sec__top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.sec__remove { color: var(--rejected-text); margin-block: -8px; margin-inline-end: -8px; }
</style>
