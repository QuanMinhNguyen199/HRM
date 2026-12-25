<script setup>
// Phòng Nhân sự thêm hồ sơ nhận ngoài website (email, người giới thiệu) vào Job Applicant của Frappe HR.
// Gọn lại cho điện thoại (23/12/2026): bốn mục bắt buộc hiện sẵn theo thứ tự Vị trí ứng tuyển, CV, Họ và tên, Email;
// Số điện thoại, Nguồn hồ sơ, Thư ứng tuyển nằm trong mục thu gọn "Thêm thông tin (không bắt buộc)". Hồ sơ tạo ra có trạng
// thái Mới; quyết định Đạt vòng hồ sơ vẫn làm khi sàng lọc.
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CircleAlert, FileText, FileUp, LoaderCircle, X } from '@/lib/icons.js'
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

// source '': chưa chọn nguồn. Bỏ qua thì lưu "Khác" (other), giá trị API đã nhận sẵn.
const form = reactive({
  position: '',
  name: '', email: '', phone: '', source: '', referrer: '', note: '',
})
const isDirty = () => !!(form.position.trim() || form.name || form.email || form.phone || form.source || form.referrer || form.note)
const guard = useFormGuard('draft-applicant', form, { isDirty, restoredMessage: 'Đã khôi phục hồ sơ bạn đang nhập dở. Chọn lại file CV.' })

// Vị trí: gõ tự do hoặc chọn gợi ý từ tin đang đăng (người dùng 11/12/2026). Gõ trùng tên một tin thì hồ sơ gắn
// với tin đó (trưởng bộ phận của tin cho ý kiến); không trùng thì lưu tên vị trí, Phòng Nhân sự chọn trưởng bộ phận khi sàng lọc.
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

// Mục thu gọn: các ô không bắt buộc. Tự mở khi bản nháp khôi phục có dữ liệu ở đây, hoặc khi lỗi nằm trong mục này.
const MORE = ['phone', 'source', 'referrer', 'note']
const moreOpen = ref(MORE.some((k) => form[k]))
const moreFilled = computed(() => MORE.filter((k) => k !== 'referrer' && form[k]).length)
// Bản nháp khôi phục lúc mount (useFormGuard): có dữ liệu trong mục thu gọn thì mở sẵn.
watch(() => guard.restored.value, (v) => { if (v && MORE.some((k) => form[k])) moreOpen.value = true }, { immediate: true })

// CV chỉ giữ trong bộ nhớ, không lưu vào bản nháp. Một ô chọn file ẩn; nút Chọn CV / Đổi mở ô này.
const CV_MAX = 10 * 1024 * 1024
const CV_TYPES = /\.(pdf|docx?|jpe?g|png|heic|webp)$/i
const cv = ref(null)
const cvInput = ref(null)
const cvSize = computed(() => (cv.value ? `${fmtNumber(Math.max(0.1, Math.round(cv.value.size / 1024 / 102.4) / 10))} MB` : ''))
const pickCv = () => cvInput.value?.click()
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
  nextTick(() => document.getElementById('cv-change')?.focus())
}
function removeCv() {
  cv.value = null
  nextTick(() => document.getElementById('cv')?.focus())
}

const errors = reactive({})
const err = (k) => errors[k]
const clearErr = (k) => delete errors[k]
// Thứ tự kiểm = thứ tự trên màn, để focus vào lỗi đầu tiên người dùng thấy.
const ORDER = ['position', 'cv', 'name', 'email', 'referrer']
function validate() {
  for (const k of Object.keys(errors)) delete errors[k]
  if (!form.position.trim()) errors.position = 'Nhập vị trí ứng tuyển.'
  if (!cv.value) errors.cv = 'Đính kèm CV của ứng viên.'
  if (!form.name.trim()) errors.name = 'Nhập họ và tên ứng viên.'
  if (!form.email.trim()) errors.email = 'Nhập email ứng viên.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Email chưa đúng dạng, ví dụ ten@congty.vn.'
  if (form.source === 'referral' && !form.referrer.trim()) errors.referrer = 'Nhập tên người giới thiệu.'
  return ORDER.filter((k) => errors[k])
}
// Đưa focus tới ô lỗi; ô nằm trong mục thu gọn thì mở mục trước.
async function focusField(k) {
  if (MORE.includes(k)) moreOpen.value = true
  await nextTick()
  document.getElementById(k)?.focus()
}
// Lỗi server gắn vào ô liên quan khi nhận ra được (api.py create_applicant, mock.js createApplicant).
function fieldOfError(msg) {
  if (/^Còn thiếu/i.test(msg)) return null
  if (/người giới thiệu/i.test(msg)) return 'referrer'
  if (/email|đã có hồ sơ/i.test(msg)) return 'email'
  if (/\bCV\b|tải lên|file/i.test(msg)) return 'cv'
  if (/tin tuyển dụng|vị trí/i.test(msg)) return 'position'
  return null
}

const busy = ref(false)
const serverError = ref('')
async function submit() {
  if (busy.value) return
  serverError.value = ''
  const bad = validate()
  if (bad.length) return focusField(bad[0])
  busy.value = true
  try {
    let file
    try {
      file = await api.uploadAttachment(cv.value)
    } catch (e) {
      errors.cv = `Chưa tải được CV. ${e.message ?? ''}`.trim()
      return focusField('cv')
    }
    const a = await api.createApplicant({
      jobId: matched.value?.id ?? '', position: matched.value ? '' : form.position.trim().replace(/\s+/g, ' '), name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(),
      source: form.source || 'other', referrer: form.source === 'referral' ? form.referrer.trim() : '', note: form.note.trim(), cv: file,
    })
    guard.done()
    toast('Đã thêm hồ sơ', 'success')
    router.replace({ name: 'applicant', params: { id: a.id } })
  } catch (e) {
    // Giữ nguyên dữ liệu đã nhập. Lỗi gắn được vào một ô thì hiện tại ô đó, không thì hiện ở cuối form.
    const k = fieldOfError(e.message ?? '')
    if (k) {
      errors[k] = e.message
      await focusField(k)
    } else {
      serverError.value = e.message
      await nextTick()
      document.getElementById('server-error')?.focus()
    }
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
      <div class="form-card">
        <div class="field">
          <label class="field__label" for="position">Vị trí ứng tuyển <span class="field__req" aria-hidden="true">*</span></label>
          <SuggestInput
            id="position" v-model="form.position" v-model:open="posOpen" :options="jobTitles" group-label="Tin đang đăng"
            :invalid="!!err('position')" describedby="position-err" @input="clearErr('position')" @pick="clearErr('position')"
          />
          <span v-if="err('position')" id="position-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('position') }}</span>
        </div>

        <div class="field">
          <span id="cv-label" class="field__label">CV <span class="field__req" aria-hidden="true">*</span></span>
          <input
            ref="cvInput" type="file" class="visually-hidden" tabindex="-1" aria-hidden="true"
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*"
            @change="onCvChange"
          />
          <div v-if="cv" class="cv">
            <FileText :size="22" aria-hidden="true" class="cv__icon" />
            <span class="cv__text">
              <span class="cv__name">{{ cv.name }}</span>
              <span class="meta num">{{ cvSize }}</span>
            </span>
            <span class="cv__actions">
              <button id="cv-change" type="button" class="btn btn--ghost btn--sm" :aria-label="`Đổi file ${cv.name}`" @click="pickCv">Đổi</button>
              <button type="button" class="btn btn--ghost btn--sm" :aria-label="`Bỏ file ${cv.name}`" @click="removeCv">
                <X :size="18" aria-hidden="true" /> Bỏ
              </button>
            </span>
          </div>
          <button
            v-else id="cv" type="button" class="btn btn--secondary cv-pick" :class="{ 'is-invalid': err('cv') }"
            aria-describedby="cv-label cv-err" @click="pickCv"
          >
            <FileUp :size="20" aria-hidden="true" /> Chọn CV
          </button>
          <span v-if="err('cv')" id="cv-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('cv') }}</span>
        </div>

        <div class="field">
          <label class="field__label" for="name">Họ và tên <span class="field__req" aria-hidden="true">*</span></label>
          <input id="name" v-model="form.name" class="input" type="text" autocomplete="off" autocapitalize="words" maxlength="140" required :aria-invalid="!!err('name') || undefined" aria-describedby="name-err" @input="clearErr('name')" />
          <span v-if="err('name')" id="name-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('name') }}</span>
        </div>
        <div class="field">
          <label class="field__label" for="email">Email <span class="field__req" aria-hidden="true">*</span></label>
          <input id="email" v-model="form.email" class="input" type="email" inputmode="email" autocomplete="off" autocapitalize="off" spellcheck="false" required :aria-invalid="!!err('email') || undefined" aria-describedby="email-err" @input="clearErr('email')" />
          <span v-if="err('email')" id="email-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('email') }}</span>
        </div>
      </div>

      <details class="form-card more" :open="moreOpen" @toggle="moreOpen = $event.target.open">
        <summary class="more__sum">
          <span class="more__text">
            <span class="more__title">Thêm thông tin (không bắt buộc)</span>
            <span v-if="!moreOpen && moreFilled" class="meta num">Đã nhập {{ moreFilled }} mục</span>
          </span>
        </summary>
        <div class="more__body">
          <div class="field">
            <label class="field__label" for="phone">Số điện thoại</label>
            <input id="phone" v-model="form.phone" class="input num" type="tel" inputmode="tel" autocomplete="off" maxlength="20" />
          </div>
          <div class="field">
            <label class="field__label" for="source">Nguồn hồ sơ</label>
            <select id="source" v-model="form.source" class="select" @change="clearErr('referrer')">
              <option value="" data-placeholder>Chọn nguồn (không bắt buộc)</option>
              <option v-for="(label, v) in SOURCE" :key="v" :value="v">{{ label }}</option>
            </select>
          </div>
          <div v-if="form.source === 'referral'" class="field">
            <label class="field__label" for="referrer">Người giới thiệu <span class="field__req" aria-hidden="true">*</span></label>
            <input id="referrer" v-model="form.referrer" class="input" type="text" autocomplete="off" maxlength="140" required :aria-invalid="!!err('referrer') || undefined" aria-describedby="referrer-err" @input="clearErr('referrer')" />
            <span v-if="err('referrer')" id="referrer-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('referrer') }}</span>
          </div>
          <div class="field">
            <label class="field__label" for="note">Thư ứng tuyển</label>
            <textarea id="note" v-model="form.note" class="textarea" rows="3" maxlength="2000" />
          </div>
        </div>
      </details>

      <p v-if="serverError" id="server-error" class="notice notice--error" role="alert" tabindex="-1">
        <CircleAlert :size="18" aria-hidden="true" />{{ serverError }}
      </p>
    </form>
  </main>

  <div v-if="jobs" class="action-bar" v-bar-height="'--action-space'">
    <button type="submit" form="applicant-form" class="btn btn--primary btn--block" :disabled="busy" :aria-busy="busy || undefined">
      <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
      {{ busy ? 'Đang thêm…' : 'Thêm hồ sơ' }}
    </button>
  </div>

  <BottomSheet :ref="(el) => (guard.confirmSheet.value = el)" @close="guard.keepEditing" title="Bỏ hồ sơ đang nhập?">
    <p class="lead">Thông tin bạn đã nhập sẽ bị xóa.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--danger" @click="guard.discard">Xác nhận</button>
        <button type="button" class="btn btn--secondary" autofocus @click="guard.keepEditing">Nhập tiếp</button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.stack { display: grid; gap: 12px; }

/* Nút Chọn CV gọn, rộng theo chữ; lỗi thì viền đỏ như ô nhập lỗi. */
.cv-pick { justify-self: start; }
.cv-pick.is-invalid { box-shadow: inset 0 0 0 1.5px var(--rejected-text); }
.cv { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: center; padding: 8px 4px 8px 12px; border-radius: var(--r-md); background: var(--surface-2); }
.cv__icon { flex: none; color: var(--text-2); }
.cv__text { flex: 1 1 10rem; display: grid; min-inline-size: 0; }
.cv__name { font-weight: 600; overflow-wrap: anywhere; }
.cv__actions { display: flex; gap: 4px; margin-inline-start: auto; }

/* Mục thu gọn: dòng tóm tắt cao 48px, mũi tên xoay khi mở (như "Những người còn lại" ở Chấm công). */
.more { display: block; padding-block: 4px; }
.more__sum {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; min-block-size: var(--target-size);
  margin-inline: -4px; padding: 4px; border-radius: var(--r-md); cursor: pointer; list-style: none;
}
.more__sum::-webkit-details-marker { display: none; }
.more__sum::after {
  content: ''; flex: none; inline-size: 8px; block-size: 8px; border: solid var(--text-3); border-width: 0 2px 2px 0;
  transform: rotate(45deg); margin-inline-end: 6px; transition: transform var(--dur) var(--ease-out);
}
.more[open] .more__sum::after { transform: rotate(-135deg); }
.more__sum:focus-visible { outline: 3px solid var(--brand-red-ui); outline-offset: 2px; }
.more__text { display: grid; gap: 2px; min-inline-size: 0; }
.more__title { font-weight: 600; }
.more__body { display: grid; gap: 20px; padding-block: 12px 14px; }
@media (prefers-reduced-motion: reduce) { .more__sum::after { transition: none; } }
</style>
