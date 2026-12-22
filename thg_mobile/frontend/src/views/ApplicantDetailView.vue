<script setup>
// Chi tiết hồ sơ ứng tuyển. Phòng Nhân sự sàng lọc: đạt vòng hồ sơ, tạm giữ hoặc loại (bắt buộc lý do).
// Hồ sơ đạt thì chuyển cho trưởng bộ phận đã gửi đề nghị tuyển dụng. Trưởng bộ phận chỉ xem và gửi ý kiến
// (phù hợp / chưa phù hợp) về Phòng Nhân sự; Phòng Nhân sự quyết định mời phỏng vấn hay loại.
// Khi Phòng Nhân sự mời phỏng vấn (kèm lịch) hoặc loại, app gửi email theo mẫu cho ứng viên và báo trưởng bộ phận.
// Phòng Nhân sự xem trước email trong sheet trước khi xác nhận. Lý do loại không đưa vào email.
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { CircleAlert, ExternalLink, FileText, LoaderCircle, ChevronDown, ChevronUp } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import SlotPicker from '@/components/SlotPicker.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import { api } from '@/api/index.js'
import { can, toast } from '@/stores/session.js'
import { useHistoryPreview } from '@/composables/useHistoryPreview.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDateTime, fmtPlainDateTime, isFutureLocal } from '@/lib/dates.js'
import { markSeen } from '@/lib/seen.js'
import { STAGE, SOURCE, STEP, OPINION } from '@/lib/applicants.js'

const route = useRoute()
const { data: a, error, loading, run } = useAsync(() => api.getApplicant(route.params.id))
markSeen('applicant', route.params.id)
const isHr = can('applicants.manage')
// Hồ sơ chưa qua trưởng bộ phận thì "đạt" là chuyển cho trưởng bộ phận. Đã có ý kiến, hoặc tin không gắn
// đề nghị tuyển dụng (không có ai xem), thì Phòng Nhân sự mời phỏng vấn luôn.
const passTo = computed(() => (a.value?.reviewer && a.value.stage !== 'reviewed' ? 'shortlisted' : 'interview'))
// Ý kiến gần nhất của trưởng bộ phận, để Phòng Nhân sự đọc trước khi quyết định.
const opinion = computed(() => {
  const x = a.value
  if (!x?.opinion) return null
  const step = [...x.history].reverse().find((h) => h.action === 'fit' || h.action === 'unfit')
  return { ...OPINION[x.opinion], by: step?.by ?? x.reviewer, at: step?.at, note: step?.note }
})
const hasBar = computed(() => a.value?.canScreen || a.value?.canReview)
// Khối "Ý kiến trưởng bộ phận" chỉ cần khi Phòng Nhân sự chưa quyết định (16/12/2026); sau khi mời phỏng vấn hoặc loại,
// ý kiến đã nằm trong Quá trình xử lý.
const showOpinion = computed(() => isHr && !!opinion.value && !['interview', 'rejected'].includes(a.value?.stage))

const source = computed(() => (a.value ? SOURCE[a.value.source] ?? SOURCE.other : ''))
// Ứng viên tự nộp qua website là mặc định (người dùng 22/12/2026), không ghi nguồn. Chỉ ghi khi Phòng Nhân sự thêm
// hồ sơ tay (email, khác). Có người giới thiệu thì dòng "Người giới thiệu" đã nói nguồn, không ghi thêm "Nguồn".
const showSource = computed(() => !!a.value && a.value.source !== 'website' && !(a.value.source === 'referral' && a.value.referrer))
const details = computed(() => {
  const x = a.value
  if (!x) return []
  // Vị trí và ngày nộp đã có ở thẻ đầu trang, không nhắc lại ở đây. Đã có ý kiến thì tên trưởng bộ phận đã nằm ở ý kiến
  // và Quá trình xử lý. Lịch phỏng vấn ghi cả giờ và nơi (thay cho thông báo riêng phía trên).
  const interview = x.stage === 'interview' && (x.interviewAt || x.interviewPlace)
    ? [x.interviewAt ? fmtPlainDateTime(x.interviewAt) : '', x.interviewPlace].filter(Boolean).join('\n') : ''
  return [
    showSource.value && ['Nguồn', source.value],
    x.referrer && ['Người giới thiệu', x.referrer],
    isHr && x.reviewer && !x.opinion && ['Trưởng bộ phận xem hồ sơ', x.reviewer],
    // Giờ và nơi (thường là link họp dài) mỗi thứ một dòng, nhãn ở trên như Email.
    interview && ['Lịch phỏng vấn', interview, 'stack'],
  ].filter(Boolean)
})
// Chỉ còn mỗi nguồn hồ sơ: đưa lên dòng meta ở đầu trang, bỏ mục Thông tin.
const onlySource = computed(() => showSource.value && details.value.length === 1 && !a.value?.email && !a.value?.phone)
const hasInfo = computed(() => !onlySource.value && (details.value.length > 0 || !!a.value?.email || !!a.value?.phone))
const timeline = computed(() => {
  const x = a.value
  if (!x) return []
  const items = x.history.map((h) => ({ ...h, ...STEP[h.action] }))
  if (x.stage === 'new') items.push({ pending: true, label: 'Chờ Phòng Nhân sự sàng lọc' })
  if (x.stage === 'hold') items.push({ pending: true, label: 'Chờ Phòng Nhân sự xử lý tiếp' })
  if (x.stage === 'shortlisted') items.push({ pending: true, label: `Chờ ${x.reviewer} cho ý kiến` })
  if (x.stage === 'reviewed') items.push({ pending: true, label: 'Chờ Phòng Nhân sự quyết định' })
  return items
})
const { tlOpen, tlHidden, tlShown, tlCanToggle } = useHistoryPreview(timeline)

// ----- Quyết định -----
const sheet = ref(null)
const decision = ref('shortlisted')
const pick = ref('') // ý kiến trưởng bộ phận chọn trong sheet: 'fit' | 'unfit'
const pickError = ref('')
const note = ref('')
const noteError = ref('')
const deciding = ref(false)
const slot = ref({ at: '', place: '' }) // lịch phỏng vấn Phòng Nhân sự nhập khi mời
const slotError = ref({ at: '', place: '' })
const slotKey = ref(0) // dựng lại ô chọn lịch (mốc 30 phút) mỗi lần mở sheet
const DECIDE = computed(() => {
  const reviewer = a.value?.reviewer
  return {
    shortlisted: { title: 'Đạt vòng hồ sơ', note: 'Ghi chú cho trưởng bộ phận', hint: `${reviewer} nhận thông báo và xem được ghi chú này.`, button: `Chuyển cho ${reviewer}`, cls: 'btn--primary', done: `Đã chuyển hồ sơ cho ${reviewer}` },
    interview: { title: 'Mời phỏng vấn', note: 'Ghi chú nội bộ', hint: 'Chỉ hiện ở Quá trình xử lý của hồ sơ, không gửi cho ứng viên.', button: 'Mời phỏng vấn và gửi email', cls: 'btn--primary', done: 'Đã mời phỏng vấn và gửi email cho ứng viên', mail: true, mailNote: 'không kèm ghi chú' },
    hold: { title: 'Tạm giữ hồ sơ', note: 'Lý do tạm giữ', hint: 'Hồ sơ vẫn ở nhóm Cần xử lý. Ứng viên không nhận email.', button: 'Tạm giữ', cls: 'btn--primary', done: 'Đã tạm giữ hồ sơ' },
    rejected: { title: 'Loại hồ sơ', note: 'Lý do loại (nội bộ)', hint: 'Chỉ hiện ở Quá trình xử lý của hồ sơ, không gửi cho ứng viên.', button: 'Loại hồ sơ và gửi email', cls: 'btn--danger', done: 'Đã loại hồ sơ và gửi email cho ứng viên', required: true, mail: true, mailNote: 'không kèm lý do' },
    opinion: {
      title: 'Gửi ý kiến cho Phòng Nhân sự', note: pick.value === 'unfit' ? 'Lý do chưa phù hợp' : 'Nhận xét',
      hint: 'Phòng Nhân sự đọc ý kiến này rồi quyết định mời phỏng vấn hay không.', button: 'Gửi ý kiến', cls: 'btn--primary',
      done: 'Đã gửi ý kiến cho Phòng Nhân sự', required: pick.value === 'unfit',
    },
  }
})
const d = computed(() => DECIDE.value[decision.value])
function openDecide(v) {
  decision.value = v
  noteError.value = ''
  pickError.value = ''
  slotError.value = { at: '', place: '' }
  slotKey.value++
  preview.value = null
  previewOpen.value = false
  sheet.value.open()
}

// ----- Xem trước email gửi ứng viên -----
const preview = ref(null)
const previewError = ref('')
const previewLoading = ref(false)
const previewOpen = ref(false)
const slotReady = computed(() => !!slot.value.at && !!slot.value.place.trim())
const canPreview = computed(() => decision.value === 'rejected' || (decision.value === 'interview' && slotReady.value))
let previewTimer = 0
let previewSeq = 0
async function loadPreview() {
  if (!previewOpen.value || !canPreview.value) return
  const seq = ++previewSeq
  previewLoading.value = true
  previewError.value = ''
  try {
    const mail = await api.previewApplicantEmail(a.value.id, decision.value, decision.value === 'interview' ? { ...slot.value } : null)
    if (seq === previewSeq) preview.value = mail
  } catch (e) {
    if (seq === previewSeq) previewError.value = e.message
  } finally {
    if (seq === previewSeq) previewLoading.value = false
  }
}
function onPreviewToggle(e) {
  previewOpen.value = e.target.open
  loadPreview()
}
watch(slot, () => {
  clearTimeout(previewTimer)
  previewTimer = setTimeout(loadPreview, 400)
}, { deep: true })

function checkSlot() {
  const err = { at: '', place: '' }
  if (!slot.value.at) err.at = 'Chọn ngày và giờ phỏng vấn.'
  else if (!isFutureLocal(slot.value.at)) err.at = 'Thời gian phỏng vấn phải sau thời điểm hiện tại.'
  if (!slot.value.place.trim()) err.place = 'Nhập địa điểm hoặc link họp.'
  slotError.value = err
  if (err.at) return document.getElementById('decide-at')?.value ? 'decide-at-time' : 'decide-at'
  return err.place ? 'decide-place' : null
}
async function confirmDecide() {
  if (decision.value === 'opinion' && !pick.value) {
    pickError.value = 'Chọn phù hợp hoặc chưa phù hợp.'
    await nextTick()
    document.getElementById('pick-fit')?.focus()
    return
  }
  if (decision.value === 'interview') {
    const bad = checkSlot()
    if (bad) {
      await nextTick()
      document.getElementById(bad)?.focus()
      return
    }
  }
  if (d.value.required && !note.value.trim()) {
    noteError.value = decision.value === 'opinion' ? 'Nhập lý do chưa phù hợp.' : 'Nhập lý do loại hồ sơ.'
    await nextTick()
    document.getElementById('decide-note')?.focus()
    return
  }
  deciding.value = true
  try {
    const done = d.value.done
    const interview = decision.value === 'interview' ? { at: slot.value.at, place: slot.value.place.trim() } : null
    a.value = await api.decideApplicant(a.value.id, decision.value === 'opinion' ? pick.value : decision.value, note.value, interview)
    sheet.value.close()
    note.value = ''
    pick.value = ''
    slot.value = { at: '', place: '' }
    toast(done, 'success')
  } catch (e) {
    noteError.value = e.message
  } finally {
    deciding.value = false
  }
}
</script>

<template>
  <AppBar :heading="false" title="Hồ sơ ứng tuyển" :back="{ name: 'applicants' }" />
  <main id="main" class="page" :class="{ 'page--with-action': hasBar }">
    <States v-if="loading && !a" kind="loading" :rows="3" />
    <States v-else-if="error && !a" kind="error" :error="error" @retry="run" />

    <template v-else-if="a">
      <section class="card head" aria-labelledby="ap-name">
        <StatusChip :tone="STAGE[a.stage].tone" :label="STAGE[a.stage].label" />
        <h1 id="ap-name" class="head__title">{{ a.name }}</h1>
        <p class="meta">{{ a.jobTitle }}<template v-if="onlySource"> · nguồn {{ source }}</template></p>
      </section>

      <section v-if="showOpinion" class="section" aria-labelledby="ap-op">
        <h2 id="ap-op" class="section__title">Ý kiến trưởng bộ phận</h2>
        <div class="card opinion">
          <StatusChip :tone="opinion.tone" :label="opinion.label" />
          <p v-if="opinion.note" class="opinion__note">{{ opinion.note }}</p>
          <p class="meta num">{{ opinion.by }}<template v-if="opinion.at"> · {{ fmtDateTime(opinion.at) }}</template></p>
        </div>
      </section>

      <section v-if="hasInfo" class="section" aria-labelledby="ap-info">
        <h2 id="ap-info" class="section__title">Thông tin</h2>
        <div class="group">
          <dl class="kv">
            <template v-for="[k, v, layout] in details" :key="k">
              <dt :class="{ 'kv-stack': layout === 'stack' }">{{ k }}</dt>
              <dd class="num" :class="{ 'kv-stack place': layout === 'stack' }">{{ v }}</dd>
            </template>
            <template v-if="a.email">
              <!-- Email dài: nhãn ở trên, địa chỉ ở dưới chiếm cả hàng, không bẻ giữa địa chỉ ở 375px. -->
              <dt class="kv-stack">Email</dt>
              <dd class="kv-stack"><a class="contact" :href="`mailto:${a.email}`">{{ a.email.split('@')[0] }}@<wbr />{{ a.email.split('@').slice(1).join('@') }}</a></dd>
            </template>
            <template v-if="a.phone">
              <dt>Điện thoại</dt>
              <dd><a class="contact num" :href="`tel:${a.phone.replace(/\s/g, '')}`">{{ a.phone }}</a></dd>
            </template>
          </dl>
        </div>
      </section>

      <section class="section" aria-labelledby="ap-cv">
        <h2 id="ap-cv" class="section__title">CV</h2>
        <a v-if="a.cv?.url" class="card file" :href="a.cv.url" target="_blank" rel="noopener">
          <FileText :size="22" aria-hidden="true" class="file__icon" />
          <span class="file__name">{{ a.cv.name }}</span>
          <ExternalLink :size="18" aria-hidden="true" class="file__icon" />
          <span class="visually-hidden">(mở trong tab mới)</span>
        </a>
        <p v-else-if="a.cv" class="card file">
          <FileText :size="22" aria-hidden="true" class="file__icon" />
          <span class="file__text">
            <span class="file__name">{{ a.cv.name }}</span>
          </span>
        </p>
        <p v-else class="meta aside">Hồ sơ không kèm CV.</p>
      </section>

      <section v-if="a.coverLetter" class="section" aria-labelledby="ap-letter">
        <h2 id="ap-letter" class="section__title">Thư ứng tuyển, ghi chú</h2>
        <p class="text-card pre">{{ a.coverLetter }}</p>
      </section>

      <section class="section" aria-labelledby="ap-steps">
        <h2 id="ap-steps" class="section__title">Quá trình xử lý</h2>
        <ol class="card timeline">
          <li v-if="tlCanToggle" class="tl-more-row">
            <button type="button" class="tl-more" :aria-expanded="tlOpen" @click="tlOpen = !tlOpen">
              <component :is="tlOpen ? ChevronUp : ChevronDown" :size="18" aria-hidden="true" />{{ tlOpen ? 'Thu gọn các bước trước' : `Xem ${tlHidden} bước trước` }}
            </button>
          </li>
          <li v-for="(h, i) in tlShown" :key="i" class="tl" :class="h.pending ? 'tl--pending' : `tl--${h.tone}`">
            <span class="tl__dot" aria-hidden="true" />
            <div>
              <p class="tl__title">{{ h.label }}<template v-if="h.by"> · {{ h.by }}</template></p>
              <p v-if="h.at" class="meta num">{{ fmtDateTime(h.at) }}</p>
              <p v-if="h.note" class="tl__note">{{ h.note }}</p>
            </div>
          </li>
        </ol>
      </section>
    </template>
  </main>

  <div v-if="a?.canScreen" class="action-bar" v-bar-height="'--action-space'">
    <div class="btn-row">
      <button type="button" class="btn btn--secondary" @click="openDecide('rejected')">Loại</button>
      <button v-if="a.stage === 'new'" type="button" class="btn btn--secondary" @click="openDecide('hold')">Tạm giữ</button>
      <button type="button" class="btn btn--primary" @click="openDecide(passTo)">{{ passTo === 'shortlisted' ? 'Đạt vòng hồ sơ' : 'Mời phỏng vấn' }}</button>
    </div>
  </div>
  <div v-else-if="a?.canReview" class="action-bar" v-bar-height="'--action-space'">
    <button type="button" class="btn btn--primary btn--block" @click="openDecide('opinion')">Gửi ý kiến cho Phòng Nhân sự</button>
  </div>

  <BottomSheet ref="sheet" :title="d.title">
    <p v-if="a" class="lead sheet-lead">{{ a.name }} · {{ a.jobTitle }}</p>
    <fieldset v-if="decision === 'opinion'" class="field pick" aria-describedby="pick-err">
      <legend class="field__label">Hồ sơ này <span class="field__req" aria-hidden="true">*</span></legend>
      <label v-for="(o, v) in OPINION" :key="v" class="pick__opt">
        <input :id="`pick-${v}`" v-model="pick" type="radio" name="pick" :value="v" class="radio-dot" @change="pickError = ''; noteError = ''" />
        <span>{{ o.label }}</span>
      </label>
      <span v-if="pickError" id="pick-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ pickError }}</span>
    </fieldset>
    <template v-if="decision === 'interview'">
      <fieldset class="field slot-field">
        <legend class="field__label">Thời gian phỏng vấn <span class="field__req" aria-hidden="true">*</span></legend>
        <SlotPicker id="decide-at" :key="slotKey" v-model="slot.at" :invalid="!!slotError.at" describedby="decide-at-err" @update:model-value="slotError.at = ''" />

        <span v-if="slotError.at" id="decide-at-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ slotError.at }}</span>
      </fieldset>
      <div class="field">
        <label class="field__label" for="decide-place">Địa điểm hoặc link họp <span class="field__req" aria-hidden="true">*</span></label>
        <input id="decide-place" v-model="slot.place" type="text" class="input" maxlength="300" autocomplete="off" required :aria-invalid="!!slotError.place || undefined" aria-describedby="decide-place-err" @input="slotError.place = ''" />

        <span v-if="slotError.place" id="decide-place-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ slotError.place }}</span>
      </div>
    </template>
    <div class="field">
      <label class="field__label" for="decide-note">
        {{ d.note }}
        <span v-if="d.required" class="field__req" aria-hidden="true">*</span>
      </label>
      <textarea id="decide-note" v-model="note" class="textarea" rows="3" maxlength="500" :required="d.required" :aria-invalid="!!noteError || undefined" aria-describedby="decide-err" @input="noteError = ''" />

      <span v-if="noteError" id="decide-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ noteError }}</span>
    </div>
    <details v-if="d.mail && a" class="mail" :open="previewOpen" @toggle="onPreviewToggle">
      <summary class="mail__sum">
        Xem email gửi ứng viên<template v-if="d.mailNote"> ({{ d.mailNote }})</template>
        <span class="meta mail__to">{{ a.email }}</span>
      </summary>
      <div class="mail__body" aria-live="polite">
        <p v-if="!canPreview" class="meta">Nhập thời gian và địa điểm để xem thư mời.</p>
        <p v-else-if="previewError" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ previewError }}</p>
        <p v-else-if="previewLoading && !preview" class="meta">Đang tạo bản xem trước…</p>
        <template v-else-if="preview">
          <p class="mail__subject">{{ preview.subject }}</p>
          <p class="pre mail__text">{{ preview.body }}</p>
        </template>
      </div>
    </details>
    <template #footer>
      <button type="button" class="btn btn--block" :class="d.cls" :disabled="deciding" @click="confirmDecide">
        <LoaderCircle v-if="deciding" :size="18" class="spin" aria-hidden="true" />
        {{ d.button }}
      </button>
    </template>
  </BottomSheet>
</template>

<style scoped>
.card { box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-lg); }
.head { padding: 16px; margin-block-end: 8px; display: grid; gap: 8px; justify-items: start; }
.head__title { font-size: var(--fs-entity); font-weight: 600; text-wrap: balance; line-height: var(--lh-entity); }
.text-card { box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-lg); padding: 12px 16px; }
.pre { white-space: pre-wrap; }
.sheet-lead { margin-block-end: 16px; }
.aside { padding: 8px 4px 0; }
.opinion { padding: 12px 16px; display: grid; gap: 8px; justify-items: start; }
.opinion__note { white-space: pre-wrap; }
.pick { border: 0; padding: 0; margin: 0 0 12px; }
.pick__opt { display: flex; align-items: center; gap: 12px; min-block-size: var(--target-size); font-weight: 500; cursor: pointer; }
.place { overflow-wrap: anywhere; font-weight: 500; white-space: pre-line; }
.mail { margin-block-start: 4px; border-radius: var(--r-inner); background: var(--surface); }
.mail__sum { padding: 12px 16px; min-block-size: var(--target-size); font-weight: 600; cursor: pointer; }
.mail__to { display: block; font-weight: 400; padding-inline-start: 1.1em; overflow-wrap: anywhere; }
.mail__body { padding: 0 16px 14px; display: grid; gap: 8px; }
.mail__subject { font-weight: 600; }
.mail__text { color: var(--text-2); }
.contact { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; overflow-wrap: break-word; }
.kv dd:has(.contact) { min-inline-size: 0; }
.kv dt.kv-stack { grid-column: 1 / -1; padding-block-end: 0; }
.kv dd.kv-stack { grid-column: 1 / -1; text-align: start; padding-inline-start: 0; padding-block: 2px 12px; border-block-start: 0; }

.file { display: flex; align-items: center; gap: 12px; padding: 12px 16px; min-block-size: var(--target-size); color: var(--ink); text-decoration: none; }
.file__icon { flex: none; color: var(--text-2); }
.file__text { flex: 1; display: grid; min-inline-size: 0; }
.file__name { flex: 1; min-inline-size: 0; font-weight: 600; overflow-wrap: anywhere; }
a.file .file__name { text-decoration: underline; text-underline-offset: 3px; }

.timeline { list-style: none; padding: 16px 16px 0; margin: 0; }
.tl-more-row { padding-block-start: 0; }
.tl { position: relative; display: grid; grid-template-columns: 12px 1fr; gap: 12px; padding-block-end: 16px; }
.tl:not(:last-child)::before {
  content: ''; position: absolute; inset-inline-start: 5px; inset-block: 18px 0;
  inline-size: 2px; background: var(--hairline);
}
.tl__dot { inline-size: 12px; block-size: 12px; border-radius: 50%; margin-block-start: 5px; background: var(--neutral-text); }
.tl--info .tl__dot { background: var(--info-text); }
.tl--approved .tl__dot { background: var(--approved-text); }
.tl--rejected .tl__dot { background: var(--rejected-text); }
.tl--hold .tl__dot { background: var(--hold-text); }
.tl--pending .tl__dot { background: var(--surface); box-shadow: inset 0 0 0 2px var(--pending-text); }
.tl__title { font-weight: 500; }
.tl--pending .tl__title { color: var(--pending-text); }
.tl__note { margin-block-start: 6px; padding: 8px 12px; border-radius: var(--r-md); background: var(--surface-2); }
</style>
