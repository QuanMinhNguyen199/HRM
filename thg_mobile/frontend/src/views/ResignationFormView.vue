<script setup>
// Đơn xin nghỉ việc (THG Resignation Request), chốt với người dùng ngày 14/12/2026.
// Duyệt ba bước: trưởng bộ phận → Phòng Nhân sự → Ban Giám đốc. Báo trước thiếu so với loại hợp đồng
// vẫn gửi được; form nói rõ trước khi gửi và đơn mang cờ để người duyệt thấy. Đơn có chữ ký là bắt buộc.
import { computed, nextTick, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { CircleAlert, DoorOpen, FileText, FileUp, LoaderCircle, RotateCcw, Trash2 } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import DateInput from '@/components/DateInput.vue'
import States from '@/components/States.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import SignaturePad from '@/components/SignaturePad.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { useFormGuard } from '@/composables/useFormGuard.js'
import { fmtDate } from '@/lib/dates.js'
import { fmtNumber } from '@/lib/format.js'
import { noticeOf, earliestLastDay, unitText, contractText } from '@/lib/resignation.js'

const router = useRouter()
const { data: opts, error: optsError, run } = useAsync(() => api.getResignationOptions())

const form = reactive({ lastDay: '', reasonCategory: '', reasonNote: '', handoverTo: '', handoverNotes: '' })
const isDirty = () => !!(form.lastDay || form.reasonCategory || form.reasonNote || form.handoverTo || form.handoverNotes || letter.value || sigVersion.value > 0)
const guard = useFormGuard('draft-resignation', form, { isDirty })

const contract = computed(() => opts.value?.contract ?? { label: '', required: null, unit: 'days' })
const ruleText = computed(() => {
  const c = contract.value
  if (!c.label) return 'Hồ sơ chưa có loại hợp đồng'
  if (c.required === 0) return 'Không cần báo trước'
  return `${c.required} ${unitText(c.unit)}`
})
const notice = computed(() => (form.lastDay && opts.value ? noticeOf(contract.value.label, opts.value.today, form.lastDay) : null))
const earliest = computed(() => (opts.value ? earliestLastDay(contract.value.label, opts.value.today) : ''))

// ----- Chữ ký: ký thẳng trên màn hình (mặc định), hoặc tải ảnh/PDF đơn đã ký trên giấy -----
const signMode = ref('draw') // 'draw' | 'upload'
const pad = ref(null)
const sigVersion = ref(0) // tăng mỗi nét ký; 0 là chưa ký
function onSign(has) {
  sigVersion.value = has ? sigVersion.value + 1 : 0
  if (has) clearErr('letter')
}
function resign() {
  pad.value.clear()
  sigVersion.value = 0
}
async function switchMode(m) {
  signMode.value = m
  clearErr('letter')
  await nextTick()
  document.getElementById(m === 'draw' ? 'sig-pad' : 'letter')?.focus()
}

const LETTER_MAX = 10 * 1024 * 1024
const letter = ref(null)
const letterSize = computed(() => (letter.value ? `${fmtNumber(Math.max(0.1, Math.round(letter.value.size / 1024 / 102.4) / 10))} MB` : ''))
function onLetterChange(e) {
  const f = e.target.files?.[0]
  e.target.value = ''
  if (!f) return
  if (!(f.type.startsWith('image/') || f.type === 'application/pdf' || /\.pdf$/i.test(f.name))) {
    errors.letter = 'Chỉ nhận ảnh hoặc file PDF.'
    return
  }
  if (f.size > LETTER_MAX) {
    errors.letter = 'File lớn hơn 10 MB. Hãy chụp lại hoặc nén file.'
    return
  }
  letter.value = f
  clearErr('letter')
}
function removeLetter() {
  letter.value = null
  nextTick(() => document.getElementById('letter')?.focus())
}

const errors = reactive({})
const err = (k) => errors[k]
const clearErr = (k) => delete errors[k]
function validate() {
  for (const k of Object.keys(errors)) if (k !== 'letter' || letter.value) delete errors[k]
  if (!form.lastDay) errors.lastDay = 'Chọn ngày làm việc cuối.'
  else if (form.lastDay < opts.value.today) errors.lastDay = 'Chọn từ hôm nay trở đi.'
  if (!form.reasonCategory) errors.reasonCategory = 'Chọn lý do nghỉ việc.'
  if (form.reasonCategory === 'Khác' && !form.reasonNote.trim()) errors.reasonNote = 'Ghi rõ lý do khi chọn Khác.'
  if (signMode.value === 'draw' && !sigVersion.value) errors.letter = 'Ký tên vào ô trên, hoặc tải ảnh đơn đã ký.'
  if (signMode.value === 'upload' && !letter.value) errors.letter = errors.letter || 'Đính kèm ảnh hoặc PDF đơn đã ký.'
  return Object.keys(errors).length === 0
}

// Gửi qua một bước xác nhận: đơn nghỉ việc nặng hơn đơn nghỉ phép, và báo trước thiếu cần được nói lại một lần.
const confirmSheet = ref(null)
async function review() {
  serverError.value = ''
  if (!validate()) {
    await nextTick()
    document.querySelector('[aria-invalid="true"]')?.focus()
    return
  }
  confirmSheet.value.open()
}

const busy = ref(false)
const serverError = ref('')
let uploaded = null // giữ file đã tải lên để gửi lại không tải lần nữa
async function submit() {
  busy.value = true
  try {
    let files
    if (signMode.value === 'draw') {
      if (uploaded?.sig !== sigVersion.value) uploaded = { sig: sigVersion.value, ...(await api.uploadAttachment(await pad.value.toFile())) }
      files = { signatureUrl: uploaded.url }
    } else {
      if (uploaded?.file !== letter.value) uploaded = { file: letter.value, ...(await api.uploadAttachment(letter.value)) }
      files = { letterUrl: uploaded.url, letterName: uploaded.name }
    }
    const r = await api.createResignation({ ...form, ...files })
    guard.done()
    confirmSheet.value.close()
    toast(`Đã gửi đơn cho ${opts.value.approvers[0]}`, 'success')
    router.replace({ name: 'resignation', params: { id: r.id } })
  } catch (e) {
    confirmSheet.value.close()
    serverError.value = e.message
    await nextTick()
    document.getElementById('server-error')?.focus()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AppBar title="Đơn xin nghỉ việc" :back="{ name: 'request-pick' }" />
  <main id="main" class="page" :class="{ 'page--with-action': opts && !opts.active }">
    <States v-if="!opts && !optsError" kind="loading" :rows="3" />
    <States v-else-if="optsError && !opts" kind="error" :error="optsError" @retry="run" />

    <template v-else-if="opts.active">
      <States :icon="DoorOpen" title="Bạn đã có một đơn xin nghỉ việc" text="Đơn đang được xử lý hoặc đã duyệt. Muốn đổi ngày nghỉ, rút đơn cũ khi chưa duyệt xong hoặc liên hệ Phòng Nhân sự." />
      <RouterLink :to="{ name: 'resignation', params: { id: opts.active } }" class="btn btn--primary btn--block">Xem đơn đã gửi</RouterLink>
    </template>

    <form v-else id="res-form" novalidate class="stack" @submit.prevent="review">
      <p v-if="guard.restored.value" class="notice notice--info">
        <RotateCcw :size="18" aria-hidden="true" /> Đã khôi phục đơn bạn đang soạn dở. Ký lại hoặc chọn lại file đơn đã ký.
      </p>

      <div class="form-card">
        <dl class="kv">
          <dt>Loại hợp đồng</dt>
          <dd>{{ contractText(contract.label) || 'Chưa có trên hồ sơ' }}</dd>
          <dt>Báo trước</dt>
          <dd class="num">{{ ruleText }}</dd>
        </dl>
        <div class="field">
          <label class="field__label" for="lastDay">Ngày làm việc cuối <span class="field__req" aria-hidden="true">*</span></label>
          <DateInput id="lastDay" v-model="form.lastDay" type="date" :min="opts.today" required :aria-invalid="!!err('lastDay') || undefined" aria-describedby="lastDay-note lastDay-err" @change="clearErr('lastDay')" @input="clearErr('lastDay')" />
          <span v-if="err('lastDay')" id="lastDay-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('lastDay') }}</span>
          <template v-else-if="notice && notice.given != null">
            <p v-if="notice.short" id="lastDay-note" class="notice notice--warn" role="status">
              <CircleAlert :size="18" aria-hidden="true" />
              <span>Mới báo trước {{ notice.given }}/{{ notice.required }}&nbsp;{{ unitText(notice.unit) }}. Đơn vẫn gửi được, người duyệt sẽ thấy lưu ý này. Đủ báo trước nếu làm&nbsp;đến&nbsp;<span class="num">{{ fmtDate(earliest) }}</span>.</span>
            </p>
            <span v-else-if="notice.required == null" id="lastDay-note" class="field__hint">Phòng Nhân sự sẽ kiểm tra thời hạn báo trước.</span>
            <span v-else-if="notice.required > 0" id="lastDay-note" class="field__hint num">Đủ báo trước: {{ notice.given }}/{{ notice.required }}&nbsp;{{ unitText(notice.unit) }}.</span>
          </template>
        </div>
      </div>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="reasonCategory">Lý do nghỉ việc <span class="field__req" aria-hidden="true">*</span></label>
          <select id="reasonCategory" v-model="form.reasonCategory" class="select" required :aria-invalid="!!err('reasonCategory') || undefined" aria-describedby="reasonCategory-err" @change="clearErr('reasonCategory'); clearErr('reasonNote')">
            <option value="" disabled>Chọn lý do</option>
            <option v-for="x in opts.reasons" :key="x" :value="x">{{ x }}</option>
          </select>
          <span v-if="err('reasonCategory')" id="reasonCategory-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('reasonCategory') }}</span>
        </div>
        <div class="field">
          <label class="field__label" for="reasonNote">
            {{ form.reasonCategory === 'Khác' ? 'Ghi rõ lý do' : 'Ghi chú' }}
            <span v-if="form.reasonCategory === 'Khác'" class="field__req" aria-hidden="true">*</span>
          </label>
          <textarea id="reasonNote" v-model="form.reasonNote" class="textarea" rows="3" maxlength="1000" :required="form.reasonCategory === 'Khác'" :aria-invalid="!!err('reasonNote') || undefined" aria-describedby="reasonNote-hint reasonNote-err" @input="clearErr('reasonNote')" />
          <span id="reasonNote-hint" class="field__hint">Chỉ người duyệt và Phòng Nhân sự đọc được.</span>
          <span v-if="err('reasonNote')" id="reasonNote-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('reasonNote') }}</span>
        </div>
      </div>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="handoverTo">Người nhận bàn giao</label>
          <input id="handoverTo" v-model="form.handoverTo" class="input" type="text" autocomplete="off" maxlength="140" />
        </div>
        <div class="field">
          <label class="field__label" for="handoverNotes">Việc cần bàn giao</label>
          <textarea id="handoverNotes" v-model="form.handoverNotes" class="textarea" rows="3" maxlength="2000" aria-describedby="handoverNotes-hint" />
          <span id="handoverNotes-hint" class="field__hint">Đầu việc, tài liệu, tài khoản đang giữ.</span>
        </div>
      </div>

      <div class="form-card">
        <div class="field">
          <span id="letter-label" class="field__label">{{ signMode === 'draw' ? 'Chữ ký' : 'Đơn có chữ ký' }} <span class="field__req" aria-hidden="true">*</span></span>
          <template v-if="signMode === 'draw'">
            <SignaturePad
              id="sig-pad"
              ref="pad"
              tabindex="-1"
              label="Ô ký tên. Ký bằng ngón tay, bút hoặc chuột. Không ký được thì chọn Tải đơn đã ký."
              :invalid="!!err('letter')"
              @change="onSign"
            />
            <div class="sig-actions">
              <button type="button" class="btn btn--ghost btn--sm" :disabled="!sigVersion" @click="resign">Ký lại</button>
              <button type="button" class="section__link" @click="switchMode('upload')">Tải đơn đã ký trên giấy</button>
            </div>
          </template>
          <template v-else>
          <div v-if="letter" class="cert">
            <FileText :size="22" aria-hidden="true" class="cert__icon" />
            <span class="cert__text">
              <span class="cert__name">{{ letter.name }}</span>
              <span class="meta num">{{ letterSize }}</span>
            </span>
            <button id="letter" type="button" class="btn btn--ghost btn--sm" :aria-label="`Bỏ file ${letter.name}`" @click="removeLetter">
              <Trash2 :size="18" aria-hidden="true" /> Bỏ
            </button>
          </div>
          <label v-else class="drop" :class="{ 'is-invalid': err('letter') }">
            <FileUp :size="24" aria-hidden="true" />
            <span class="drop__title">Chụp ảnh hoặc chọn file</span>
            <span class="meta">Ảnh hoặc PDF, tối đa 10&nbsp;MB</span>
            <input id="letter" type="file" accept="image/*,application/pdf,.pdf" class="visually-hidden" aria-labelledby="letter-label" :aria-invalid="!!err('letter') || undefined" aria-describedby="letter-err" @change="onLetterChange" />
          </label>
          <div class="sig-actions">
            <button type="button" class="section__link" @click="switchMode('draw')">Ký trên màn hình</button>
          </div>
          </template>
          <span v-if="err('letter')" id="letter-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('letter') }}</span>
        </div>
      </div>

      <section class="section" aria-labelledby="flow-title">
        <h2 id="flow-title" class="section__title">Người duyệt</h2>
        <ol class="group flow">
          <li v-for="(a, i) in opts.approvers" :key="a" class="flow__step">
            <span class="flow__n num" aria-hidden="true">{{ i + 1 }}</span>
            <span>{{ a }}</span>
          </li>
        </ol>
      </section>

      <p v-if="serverError" id="server-error" class="notice notice--error" role="alert" tabindex="-1">
        <CircleAlert :size="18" aria-hidden="true" />{{ serverError }}
      </p>
    </form>
  </main>

  <div v-if="opts && !opts.active" class="action-bar" v-bar-height="'--action-space'">
    <button type="submit" form="res-form" class="btn btn--primary btn--block">Gửi đơn</button>
  </div>

  <BottomSheet ref="confirmSheet" title="Gửi đơn xin nghỉ việc?">
    <template v-if="opts && form.lastDay">
      <p class="lead">Làm đến <strong class="num">{{ fmtDate(form.lastDay) }}</strong>. Đơn tới {{ opts.approvers[0] }} trước. Bạn rút được đơn khi chưa duyệt xong.</p>
      <p v-if="notice?.short" class="notice notice--warn confirm-warn">
        <CircleAlert :size="18" aria-hidden="true" />
        <span>Báo trước {{ notice.given }}/{{ notice.required }}&nbsp;{{ unitText(notice.unit) }}, thiếu so với hợp đồng.</span>
      </p>
    </template>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--secondary" autofocus @click="confirmSheet.close()">Xem lại</button>
        <button type="button" class="btn btn--primary" :disabled="busy" @click="submit">
          <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
          {{ busy ? 'Đang gửi…' : 'Gửi đơn' }}
        </button>
      </div>
    </template>
  </BottomSheet>

  <BottomSheet :ref="(el) => (guard.confirmSheet.value = el)" title="Bỏ đơn đang soạn?">
    <p class="lead">Nội dung bạn đã nhập sẽ bị xóa.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--danger" @click="guard.discard">Bỏ đơn</button>
        <button type="button" class="btn btn--secondary" autofocus @click="guard.keepEditing">Soạn tiếp</button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.stack { display: grid; gap: 12px; }
.kv dd { text-align: start; }
.notice { margin-block-start: 8px; }
.confirm-warn { margin-block-start: 12px; }

.sig-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; margin-block-start: 8px; }
.sig-actions .section__link:only-child { margin-inline-start: auto; }
/* Nút dạng link chữ (cùng kiểu link "Bảng công" ở Trang chủ): bỏ viền, nền mặc định của button. */
.sig-actions .section__link { border: 0; cursor: pointer; font-family: inherit; }
.sig-actions .section__link:not(:hover, :active) { background: none; }

.flow { list-style: none; margin: 0; padding: 4px 16px; }
.flow__step { display: flex; align-items: center; gap: 12px; min-block-size: 44px; }
.flow__step + .flow__step { border-block-start: 1px solid var(--hairline); }
.flow__n {
  flex: none; inline-size: 24px; block-size: 24px; border-radius: 50%;
  display: grid; place-items: center; font-size: var(--fs-meta); font-weight: 600;
  background: var(--surface-2); color: var(--text-2);
}

.drop {
  display: grid; justify-items: center; gap: 4px; text-align: center;
  padding: 20px 16px; border-radius: var(--r-md);
  border: 1.5px dashed var(--control-border); background: var(--surface-2);
  color: var(--text-2); cursor: pointer;
}
.drop.is-invalid { border-color: var(--rejected-text); }
.drop:has(input:focus-visible) { outline: 3px solid var(--brand-red-ui); outline-offset: 2px; }
.drop__title { font-weight: 600; color: var(--ink); }
.cert { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: center; padding: 8px 4px 8px 12px; border-radius: var(--r-md); background: var(--surface-2); }
.cert__icon { flex: none; color: var(--text-2); }
.cert__text { flex: 1 1 10rem; display: grid; min-inline-size: 0; }
.cert .btn { margin-inline-start: auto; }
.cert__name { font-weight: 600; overflow-wrap: anywhere; }
</style>
