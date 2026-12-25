<script setup>
// Tạo hoặc sửa tin tuyển dụng ngay trong app (chỉ Phòng Nhân sự).
// Mở từ đề nghị tuyển dụng đã duyệt (?de-nghi=...) thì điền sẵn vị trí, bộ phận, số lượng, yêu cầu.
import { computed, nextTick, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CircleAlert, LoaderCircle } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import DateInput from '@/components/DateInput.vue'
import States from '@/components/States.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import SuggestInput from '@/components/SuggestInput.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useFormGuard } from '@/composables/useFormGuard.js'
import { JOB_FIELDS, LOCATION_HEADING, jobFieldOf } from '@/lib/jobSections.js'

const route = useRoute()
const router = useRouter()
const editId = route.params.id ?? null
const fromReq = typeof route.query['de-nghi'] === 'string' ? route.query['de-nghi'] : null

// Mục nội dung cố định, dùng chung với màn tin (lib/jobSections.js).
const FIELDS = JOB_FIELDS
const fieldOfHeading = jobFieldOf
const blank = () => ({
  title: '', department: '', location: '', positions: '', deadline: '', summary: '',
  body: Object.fromEntries(FIELDS.map((f) => [f.key, ''])),
  // Mục không thuộc danh sách cố định (tin cũ): giữ nguyên khi lưu để không mất nội dung.
  extra: [],
  requisitionId: fromReq,
  reviewerId: null,
})
const form = reactive(blank())
let initial = JSON.stringify(form)
const isDirty = () => JSON.stringify(form) !== initial
const guard = useFormGuard(`draft-job2-${editId ?? 'new'}`, form, { isDirty, restoredMessage: 'Đã khôi phục nội dung bạn đang soạn dở.' })

// Nội dung một mục: nhiều dòng thành danh sách gạch đầu dòng, một dòng thành đoạn văn.
const toBody = (s) => (s.items?.length ? s.items.join('\n') : s.text ?? '')
// Tách mục của tin đã có vào các ô cố định; mục Địa điểm làm việc bỏ qua (lấy từ ô Địa điểm), mục lạ giữ ở extra.
function splitSections(list = []) {
  const body = Object.fromEntries(FIELDS.map((f) => [f.key, '']))
  const extra = []
  for (const sec of list) {
    if (sec.heading.trim().toLowerCase() === LOCATION_HEADING.toLowerCase()) continue
    const f = fieldOfHeading(sec.heading)
    if (f && !body[f.key]) body[f.key] = toBody(sec)
    else extra.push(sec)
  }
  return { body, extra }
}
function fromBody(heading, body, list = true) {
  const lines = body.split('\n').map((l) => l.replace(/^[•\-–*]\s*/, '').trim()).filter(Boolean)
  if (!list) return { heading, text: lines.join(' ') }
  return lines.length > 1 ? { heading, items: lines } : { heading, text: lines[0] ?? '' }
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
    // Cách ứng tuyển gần như không đổi giữa các tin: tin mới điền sẵn theo tin gần nhất.
    if (!job && !form.body.apply) form.body.apply = o.applyText ?? ''
    if (job) {
      Object.assign(form, {
        title: job.title, department: job.department, location: job.location,
        positions: job.positions ?? '', deadline: job.deadline ?? '', summary: job.summary ?? '',
        ...splitSections(job.sections),
        requisitionId: job.requisitionId ?? null,
        // Tin cũ từ đề nghị chưa lưu người chọn: hiện người đang cho ý kiến (người gửi đề nghị). Người không còn trong
        // danh sách thì để trống để chọn lại.
        reviewerId: o.reviewers.find((r) => r.id === job.reviewerId)?.id ?? reviewerIdByName(job.reviewer),
      })
    } else if (req) {
      Object.assign(form, {
        title: req.designation, department: req.department, positions: req.positions, summary: '',
        reviewerId: reviewerIdByName(req.requestedBy),
        body: { ...form.body, reqs: req.description ?? '', apply: o.applyText ?? '' },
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
  if (!form.reviewerId) errors.reviewer = 'Chọn trưởng bộ phận cho ý kiến hồ sơ.'
  for (const f of FIELDS) if (f.required && !form.body[f.key].trim()) errors[f.key] = `Nhập ${f.heading.toLowerCase()}.`
  return Object.keys(errors).length === 0
}

const busy = ref(false)
const serverError = ref('')
async function submit() {
  serverError.value = ''
  if (!validate()) {
    await nextTick()
    document.querySelector('[aria-invalid="true"]')?.focus()
    return
  }
  busy.value = true
  const data = {
    title: form.title, department: form.department, location: form.location,
    positions: form.positions === '' ? null : Number(form.positions), deadline: form.deadline, summary: form.summary,
    // Thứ tự như trang careers: 1–5, rồi Địa điểm làm việc, rồi Cách ứng tuyển. Mục trống không gửi.
    sections: [
      ...FIELDS.filter((f) => f.key !== 'apply').map((f) => fromBody(f.heading, form.body[f.key], f.list)),
      { heading: LOCATION_HEADING, text: form.location.trim() },
      fromBody('Cách ứng tuyển', form.body.apply),
      ...form.extra,
    ].filter((sec) => sec.text || sec.items?.length),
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
// Người cho ý kiến hồ sơ: bắt buộc, vì hồ sơ đạt sàng lọc luôn qua trưởng bộ phận rồi mới tới Ban Giám đốc (người dùng chốt
// 25/12/2026). Tin từ đề nghị chọn sẵn trưởng bộ phận gửi đề nghị; tin tự tạo thì Phòng Nhân sự chọn.
const reviewerIdByName = (name) => (opts.value?.reviewers ?? []).find((r) => r.name === name)?.id ?? null
// Bộ phận của tin cũ không còn trong danh sách vẫn hiện, để ô không bị trống.
const departments = computed(() => [...new Set([...(opts.value?.departments ?? []), form.department])].filter(Boolean))
const backTo = computed(() => (editId ? { name: 'job', params: { id: editId } } : { name: 'manage-hiring', query: { xem: 'tin-dang' } }))
</script>

<template>
  <AppBar :title="editId ? 'Sửa tin tuyển dụng' : 'Tin tuyển dụng mới'" :back="backTo" />
  <main id="main" class="page page--with-action">
    <States v-if="!opts && !loadError" kind="loading" :rows="4" />
    <States v-else-if="loadError" kind="error" :error="loadError" @retry="load" />

    <form v-else id="job-form" novalidate class="stack" @submit.prevent="submit">
      <p v-if="requisition" class="notice notice--info">
        Tạo từ đề nghị {{ requisition.id }} của {{ requisition.requestedBy }}.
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
            <option v-for="d in departments" :key="d" :value="d">{{ d }}</option>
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
          <textarea id="summary" v-model="form.summary" class="textarea" rows="2" />
        </div>
      </div>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="reviewer">Trưởng bộ phận cho ý kiến hồ sơ <span class="field__req" aria-hidden="true">*</span></label>
          <select id="reviewer" v-model="form.reviewerId" class="select" required :aria-invalid="!!err('reviewer') || undefined" aria-describedby="reviewer-err" @change="clearErr('reviewer')">
            <option :value="null" disabled>Chọn trưởng bộ phận</option>
            <option v-for="r in reviewers" :key="r.id" :value="r.id">{{ r.name }} · {{ r.department }}</option>
          </select>
          <span v-if="err('reviewer')" id="reviewer-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('reviewer') }}</span>
        </div>
      </div>

      <h2 class="section__title sections-title">Nội dung tin</h2>

      <div class="form-card">
        <div v-for="f in FIELDS" :key="f.key" class="field">
          <label class="field__label" :for="`f-${f.key}`">{{ f.heading }}<span v-if="f.required" class="field__req" aria-hidden="true"> *</span></label>
          <textarea
            :id="`f-${f.key}`" v-model="form.body[f.key]" class="textarea" :rows="f.rows ?? 4" :required="f.required"
            :aria-invalid="!!err(f.key) || undefined" :aria-describedby="err(f.key) ? `f-${f.key}-err` : undefined"
            @input="clearErr(f.key)"
          />
          <span v-if="err(f.key)" :id="`f-${f.key}-err`" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err(f.key) }}</span>
        </div>
      </div>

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

  <BottomSheet :ref="(el) => (guard.confirmSheet.value = el)" @close="guard.keepEditing" title="Bỏ nội dung đang soạn?">
    <p class="lead">Nội dung vừa nhập sẽ không được lưu.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--danger" @click="guard.discard">Xác nhận</button>
        <button type="button" class="btn btn--secondary" autofocus @click="guard.keepEditing">Soạn tiếp</button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.stack { display: grid; gap: 12px; }
.sections-title { margin: 20px 0 0; }
</style>
