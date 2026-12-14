<script setup>
// Phòng Nhân sự thêm hồ sơ nhận ngoài website (email, người giới thiệu) vào Job Applicant của Frappe HR.
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CircleAlert, FileText, FileUp, LoaderCircle, RotateCcw, X } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import SuggestInput from '@/components/SuggestInput.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { useFormGuard } from '@/composables/useFormGuard.js'
import { fmtNumber } from '@/lib/format.js'
import { SOURCE } from '@/lib/applicants.js'

const route = useRoute()
const router = useRouter()
const { data: jobs, error: jobsError, run } = useAsync(() => api.listJobs())

const form = reactive({
  position: '',
  name: '', email: '', phone: '', source: 'email', referrer: '', note: '',
})
const isDirty = () => !!(form.position.trim() || form.name || form.email || form.phone || form.referrer || form.note)
const guard = useFormGuard('draft-applicant', form, { isDirty })

// Vị trí: gõ tự do hoặc chọn gợi ý từ tin đang đăng (người dùng 11/12/2026). Gõ trùng tên một tin thì hồ sơ gắn
// với tin đó (trưởng bộ phận của tin cho ý kiến); không trùng thì lưu tên vị trí, Phòng Nhân sự tự sàng lọc.
const norm = (t) => t.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi')
const matched = computed(() => (jobs.value ?? []).find((j) => norm(j.title) === norm(form.position)))
const jobTitles = computed(() => (jobs.value ?? []).map((j) => j.title))
const posOpen = ref(false)
// Mở từ một tin (?tin=): điền sẵn tên tin.
watch(jobs, (list) => {
  const id = route.query.tin
  const j = typeof id === 'string' && list?.find((x) => x.id === id)
  if (j && !form.position) form.position = j.title
}, { immediate: true })

// CV chỉ giữ trong bộ nhớ, không lưu vào bản nháp.
const CV_MAX = 10 * 1024 * 1024
const CV_TYPES = /\.(pdf|docx?|jpe?g|png|heic|webp)$/i
const cv = ref(null)
const cvSize = computed(() => (cv.value ? `${fmtNumber(Math.max(0.1, Math.round(cv.value.size / 1024 / 102.4) / 10))} MB` : ''))
function onCvChange(e) {
  const f = e.target.files?.[0]
  e.target.value = ''
  if (!f) return
  if (!(f.type.startsWith('image/') || CV_TYPES.test(f.name))) {
    errors.cv = 'Chỉ nhận file PDF, Word hoặc ảnh.'
    return
  }
  if (f.size > CV_MAX) {
    errors.cv = 'File lớn hơn 10 MB. Hãy nén file hoặc xin ứng viên bản nhỏ hơn.'
    return
  }
  cv.value = f
  clearErr('cv')
}
function removeCv() {
  cv.value = null
  nextTick(() => document.getElementById('cv')?.focus())
}

const errors = reactive({})
const err = (k) => errors[k]
const clearErr = (k) => delete errors[k]
function validate() {
  for (const k of Object.keys(errors)) delete errors[k]
  if (!form.position.trim()) errors.position = 'Nhập vị trí ứng viên ứng tuyển.'
  if (!form.name.trim()) errors.name = 'Nhập họ và tên ứng viên.'
  if (!form.email.trim()) errors.email = 'Nhập email ứng viên.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Email chưa đúng dạng, ví dụ ten@congty.vn.'
  if (form.source === 'referral' && !form.referrer.trim()) errors.referrer = 'Nhập tên người giới thiệu.'
  if (!cv.value) errors.cv = 'Đính kèm CV của ứng viên.'
  return ['position', 'name', 'email', 'referrer', 'cv'].filter((k) => errors[k])
}

const busy = ref(false)
const serverError = ref('')
async function submit() {
  serverError.value = ''
  const bad = validate()
  if (bad.length) {
    await nextTick()
    document.getElementById(bad[0])?.focus()
    return
  }
  busy.value = true
  try {
    const file = await api.uploadAttachment(cv.value)
    const a = await api.createApplicant({
      jobId: matched.value?.id ?? '', position: matched.value ? '' : form.position.trim().replace(/\s+/g, ' '), name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(),
      source: form.source, referrer: form.source === 'referral' ? form.referrer.trim() : '', note: form.note.trim(), cv: file,
    })
    guard.done()
    toast('Đã thêm hồ sơ', 'success')
    router.replace({ name: 'applicant', params: { id: a.id } })
  } catch (e) {
    serverError.value = e.message
    await nextTick()
    document.getElementById('server-error')?.focus()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AppBar title="Thêm hồ sơ ứng tuyển" :back="{ name: 'applicants' }" />
  <main id="main" class="page page--with-action">
    <States v-if="!jobs && !jobsError" kind="loading" :rows="3" />
    <States v-else-if="jobsError && !jobs" kind="error" :error="jobsError" @retry="run" />

    <form v-else id="applicant-form" novalidate class="stack" @submit.prevent="submit">
      <p v-if="guard.restored.value" class="notice notice--info">
        <RotateCcw :size="18" aria-hidden="true" /> Đã khôi phục hồ sơ bạn đang nhập dở. Chọn lại file CV.
      </p>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="position">Vị trí <span class="field__req" aria-hidden="true">*</span></label>
          <SuggestInput
            id="position" v-model="form.position" v-model:open="posOpen" :options="jobTitles" group-label="Tin đang đăng"
            :invalid="!!err('position')" describedby="position-hint position-err" @input="clearErr('position')" @pick="clearErr('position')"
          />
          <span v-if="err('position')" id="position-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('position') }}</span>
          <p id="position-hint" class="field__hint" aria-live="polite">
            <template v-if="matched">Gắn với tin đang đăng. Trưởng bộ phận của tin sẽ cho ý kiến hồ sơ.</template>
            <template v-else-if="form.position.trim() && posOpen">Chọn một tin ở trên, hoặc giữ tên vị trí bạn gõ.</template>
            <template v-else-if="form.position.trim()">Không có tin đang đăng cho vị trí này. Phòng Nhân sự tự sàng lọc hồ sơ.</template>
            <template v-else-if="jobs.length">Gõ tên vị trí hoặc chọn một tin đang đăng.</template>
            <template v-else>Gõ tên vị trí. Hiện chưa có tin nào đang đăng.</template>
          </p>
        </div>
      </div>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="name">Họ và tên <span class="field__req" aria-hidden="true">*</span></label>
          <input id="name" v-model="form.name" class="input" type="text" autocomplete="off" autocapitalize="words" maxlength="140" required :aria-invalid="!!err('name') || undefined" aria-describedby="name-err" @input="clearErr('name')" />
          <span v-if="err('name')" id="name-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('name') }}</span>
        </div>
        <div class="field">
          <label class="field__label" for="email">Email <span class="field__req" aria-hidden="true">*</span></label>
          <input id="email" v-model="form.email" class="input" type="email" inputmode="email" autocomplete="off" autocapitalize="off" spellcheck="false" required :aria-invalid="!!err('email') || undefined" aria-describedby="email-hint email-err" @input="clearErr('email')" />
          <span id="email-hint" class="field__hint">Dùng để kiểm tra trùng hồ sơ. Ứng viên nhận email khi Phòng Nhân sự mời phỏng vấn hoặc loại hồ sơ.</span>
          <span v-if="err('email')" id="email-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('email') }}</span>
        </div>
        <div class="field">
          <label class="field__label" for="phone">Số điện thoại</label>
          <input id="phone" v-model="form.phone" class="input num" type="tel" inputmode="tel" autocomplete="off" maxlength="20" />
        </div>
      </div>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="source">Nhận hồ sơ qua <span class="field__req" aria-hidden="true">*</span></label>
          <select id="source" v-model="form.source" class="select" @change="clearErr('referrer')">
            <option v-for="(label, v) in SOURCE" :key="v" :value="v">{{ label }}</option>
          </select>
        </div>
        <div v-if="form.source === 'referral'" class="field">
          <label class="field__label" for="referrer">Người giới thiệu <span class="field__req" aria-hidden="true">*</span></label>
          <input id="referrer" v-model="form.referrer" class="input" type="text" autocomplete="off" maxlength="140" required :aria-invalid="!!err('referrer') || undefined" aria-describedby="referrer-err" @input="clearErr('referrer')" />
          <span v-if="err('referrer')" id="referrer-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('referrer') }}</span>
        </div>
        <div class="field">
          <span id="cv-label" class="field__label">CV <span class="field__req" aria-hidden="true">*</span></span>
          <div v-if="cv" class="cv">
            <FileText :size="22" aria-hidden="true" class="cv__icon" />
            <span class="cv__text">
              <span class="cv__name">{{ cv.name }}</span>
              <span class="meta num">{{ cvSize }}</span>
            </span>
            <button id="cv" type="button" class="btn btn--ghost btn--sm" :aria-label="`Bỏ file ${cv.name}`" @click="removeCv">
              <X :size="18" aria-hidden="true" /> Bỏ
            </button>
          </div>
          <label v-else class="drop" :class="{ 'is-invalid': err('cv') }">
            <FileUp :size="24" aria-hidden="true" />
            <span class="drop__title">Chọn file CV</span>
            <span class="meta">PDF, Word hoặc ảnh, tối đa 10 MB</span>
            <input id="cv" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*" class="visually-hidden" aria-labelledby="cv-label" :aria-invalid="!!err('cv') || undefined" aria-describedby="cv-err" @change="onCvChange" />
          </label>
          <span v-if="err('cv')" id="cv-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('cv') }}</span>
        </div>
        <div class="field">
          <label class="field__label" for="note">Ghi chú</label>
          <textarea id="note" v-model="form.note" class="textarea" rows="3" maxlength="2000" aria-describedby="note-hint" />
          <span id="note-hint" class="field__hint">Ví dụ: nội dung email ứng viên gửi, nhận xét của người giới thiệu.</span>
        </div>
      </div>

      <p v-if="serverError" id="server-error" class="notice notice--error" role="alert" tabindex="-1">
        <CircleAlert :size="18" aria-hidden="true" />{{ serverError }}
      </p>
    </form>
  </main>

  <div v-if="jobs" class="action-bar" v-bar-height="'--action-space'">
    <button type="submit" form="applicant-form" class="btn btn--primary btn--block" :disabled="busy">
      <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
      {{ busy ? 'Đang lưu…' : 'Thêm hồ sơ' }}
    </button>
  </div>

  <BottomSheet :ref="(el) => (guard.confirmSheet.value = el)" title="Bỏ hồ sơ đang nhập?">
    <p class="lead">Thông tin bạn đã nhập sẽ bị xóa.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--danger" @click="guard.discard">Bỏ hồ sơ</button>
        <button type="button" class="btn btn--secondary" autofocus @click="guard.keepEditing">Nhập tiếp</button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.stack { display: grid; gap: 12px; }
.drop {
  display: grid; justify-items: center; gap: 4px; text-align: center;
  padding: 20px 16px; border-radius: var(--r-md);
  border: 1.5px dashed var(--control-border); background: var(--surface-2);
  color: var(--text-2); cursor: pointer;
}
.drop.is-invalid { border-color: var(--rejected-text); }
.drop:has(input:focus-visible) { outline: 3px solid var(--brand-red-ui); outline-offset: 2px; }
.drop__title { font-weight: 600; color: var(--ink); }
.cv { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: center; padding: 8px 4px 8px 12px; border-radius: var(--r-md); background: var(--surface-2); }
.cv__icon { flex: none; color: var(--text-2); }
.cv__text { flex: 1 1 10rem; display: grid; min-inline-size: 0; }
.cv .btn { margin-inline-start: auto; }
.cv__name { font-weight: 600; overflow-wrap: anywhere; }
</style>
