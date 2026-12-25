<script setup>
// Chi tiết hồ sơ ứng tuyển. Phòng Nhân sự sàng lọc: đạt vòng hồ sơ, tạm giữ hoặc loại (bắt buộc lý do).
// Hồ sơ đạt thì chuyển cho trưởng bộ phận của vị trí cho ý kiến (phù hợp / chưa phù hợp), rồi Ban Giám đốc duyệt hoặc
// từ chối (người dùng chốt 25/12/2026). Sau đó Phòng Nhân sự chỉ có đúng một nút: đã duyệt thì Mời phỏng vấn (kèm lịch), bị từ
// chối thì Từ chối. Mọi email cho ứng viên do Phòng Nhân sự gửi theo mẫu và xem trước trong sheet; Ban Giám đốc không gửi thư.
// Mỗi bước một người, thanh dưới chỉ hiện nút của người đang giữ bước đó. Lý do không đưa vào email.
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronRight, CircleAlert, FileText, LoaderCircle } from '@/lib/icons.js'
import ProcessTimeline from '@/components/ProcessTimeline.vue'
import AppBar from '@/components/AppBar.vue'
import SlotPicker from '@/components/SlotPicker.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import CvViewer from '@/components/CvViewer.vue'
import { api } from '@/api/index.js'
import { allowed, can, toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDateTime, fmtPlainDateTime, isFutureLocal } from '@/lib/dates.js'
import { markSeen } from '@/lib/seen.js'
import { STAGE, SOURCE, STEP, OPINION, isMine, stageWait } from '@/lib/applicants.js'

const route = useRoute()
const { data: a, error, loading, run } = useAsync(() => api.getApplicant(route.params.id))
markSeen('applicant', route.params.id)
const isHr = can('applicants.manage')
// Tin tuyển dụng của hồ sơ: ai xem được tin thì có link (khớp _can_see_jobs ở server).
const jobLink = computed(() => (a.value?.jobOpen && allowed(['hr', 'manager', 'director', 'jobs.manage']) ? { name: 'job', params: { id: a.value.jobId } } : null))
// Ý kiến gần nhất của trưởng bộ phận, để Ban Giám đốc đọc trước khi duyệt.
const opinion = computed(() => {
  const x = a.value
  if (!x?.opinion) return null
  const step = [...x.history].reverse().find((h) => h.action === 'fit' || h.action === 'unfit')
  return { ...OPINION[x.opinion], by: step?.by ?? x.reviewer, at: step?.at, note: step?.note }
})
const hasBar = computed(() => !!a.value && isMine(a.value))
// Khối "Ý kiến trưởng bộ phận" chỉ cần cho người đang phải duyệt; người khác và sau khi duyệt thì ý kiến đã nằm trong
// Quá trình xử lý.
const showOpinion = computed(() => !!a.value?.canApprove && !!opinion.value)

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
    isHr && x.reviewer && !x.opinion && ['Trưởng bộ phận', x.reviewer],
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
  const wait = stageWait(x.stage)
  if (wait) items.push({ pending: true, label: wait, by: x.stage === 'shortlisted' ? x.reviewer : '' })
  return items
})

// ----- Quyết định -----
const sheet = ref(null)
// Xem CV trong popup (24/12/2026). cvOpen dựng CvViewer chỉ khi popup mở, đóng thì dọn ảnh trang.
const cvSheet = ref(null)
const cvOpen = ref(false)
function openCv() { cvOpen.value = true; cvSheet.value?.open() }
const decision = ref('shortlisted')
const pick = ref('') // ý kiến trưởng bộ phận chọn trong sheet: 'fit' | 'unfit'
const pickError = ref('')
const note = ref('')
const noteError = ref('')
const deciding = ref(false)
const slot = ref({ at: '', place: '' }) // lịch phỏng vấn Phòng Nhân sự nhập khi mời
const slotError = ref({ at: '', place: '' })
// Tin cũ hoặc hồ sơ không gắn tin chưa có người cho ý kiến: Phòng Nhân sự chọn trong popup Đạt vòng hồ sơ.
const reviewerId = ref('')
const reviewerError = ref('')
const needsReviewer = computed(() => decision.value === 'shortlisted' && !!a.value && !a.value.reviewer)
const slotKey = ref(0) // dựng lại ô chọn lịch (mốc 30 phút) mỗi lần mở sheet
const DECIDE = computed(() => {
  // Hồ sơ đạt luôn chuyển cho trưởng bộ phận (người dùng chốt 25/12/2026).
  return {
    shortlisted: { title: 'Đạt vòng hồ sơ', note: 'Ghi chú cho trưởng bộ phận', button: 'Chuyển cho trưởng bộ phận', cls: 'btn--primary', done: 'Đã chuyển hồ sơ cho trưởng bộ phận' },
    // Cùng cách ghi với duyệt đề nghị tuyển dụng (RequisitionDetailView).
    approved: { title: 'Duyệt hồ sơ', note: 'Ghi chú cho Phòng Nhân sự', button: 'Xác nhận', cls: 'btn--primary', done: 'Đã duyệt, Phòng Nhân sự sẽ mời phỏng vấn' },
    declined: { title: 'Từ chối hồ sơ', note: 'Lý do từ chối', button: 'Xác nhận', cls: 'btn--danger', done: 'Đã từ chối, Phòng Nhân sự sẽ gửi thư cho ứng viên', required: true },
    // Phòng Nhân sự gửi thư theo quyết định của Ban Giám đốc: lý do đã có ở các bước trước nên hai popup gửi thư (từ chối, mời
    // phỏng vấn) không có ô ghi chú (người dùng chốt 25/12/2026).
    sendRejection: { title: 'Từ chối ứng viên', button: 'Xác nhận và gửi email', cls: 'btn--danger', done: 'Đã gửi email từ chối cho ứng viên', mail: true },
    interview: { title: 'Mời phỏng vấn', button: 'Xác nhận và gửi email', cls: 'btn--primary', done: 'Đã mời phỏng vấn và gửi email cho ứng viên', mail: true },
    hold: { title: 'Tạm giữ hồ sơ', note: 'Lý do tạm giữ', button: 'Xác nhận', cls: 'btn--primary', done: 'Đã tạm giữ hồ sơ' },
    rejected: { title: 'Loại hồ sơ', note: 'Lý do loại (nội bộ)', button: 'Xác nhận và gửi email', cls: 'btn--danger', done: 'Đã loại hồ sơ và gửi email cho ứng viên', required: true, mail: true, mailNote: 'không kèm lý do' },
    opinion: {
      title: 'Gửi ý kiến cho Ban Giám đốc', note: pick.value === 'unfit' ? 'Lý do chưa phù hợp' : 'Nhận xét',
      button: 'Xác nhận', cls: 'btn--primary',
      done: 'Đã gửi ý kiến cho Ban Giám đốc', required: pick.value === 'unfit',
    },
  }
})
const d = computed(() => DECIDE.value[decision.value])
function openDecide(v) {
  decision.value = v
  noteError.value = ''
  pickError.value = ''
  reviewerError.value = ''
  slotError.value = { at: '', place: '' }
  slotKey.value++
  preview.value = null
  // Popup từ chối chỉ còn bức thư nên mở sẵn để đọc trước khi gửi.
  previewOpen.value = v === 'sendRejection'
  sheet.value.open()
}

// ----- Xem trước email gửi ứng viên -----
const preview = ref(null)
const previewError = ref('')
const previewLoading = ref(false)
const previewOpen = ref(false)
const slotReady = computed(() => !!slot.value.at && !!slot.value.place.trim())
// Gửi server: từ chối của Ban Giám đốc, thư từ chối và "Loại" của Phòng Nhân sự cùng là rejected, server phân biệt theo bước.
const apiDecision = computed(() => (decision.value === 'opinion' ? pick.value : ['declined', 'sendRejection'].includes(decision.value) ? 'rejected' : decision.value))
const canPreview = computed(() => apiDecision.value === 'rejected' || (decision.value === 'interview' && slotReady.value))
let previewTimer = 0
let previewSeq = 0
async function loadPreview() {
  if (!previewOpen.value || !canPreview.value) return
  const seq = ++previewSeq
  previewLoading.value = true
  previewError.value = ''
  try {
    const mail = await api.previewApplicantEmail(a.value.id, apiDecision.value, decision.value === 'interview' ? { ...slot.value } : null)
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
  if (needsReviewer.value && !reviewerId.value) {
    reviewerError.value = 'Chọn trưởng bộ phận cho ý kiến.'
    await nextTick()
    document.getElementById('decide-reviewer')?.focus()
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
    noteError.value = { opinion: 'Nhập lý do chưa phù hợp.', declined: 'Nhập lý do từ chối hồ sơ.' }[decision.value] ?? 'Nhập lý do loại hồ sơ.'
    await nextTick()
    document.getElementById('decide-note')?.focus()
    return
  }
  deciding.value = true
  try {
    const done = d.value.done
    const interview = decision.value === 'interview' ? { at: slot.value.at, place: slot.value.place.trim() } : null
    a.value = await api.decideApplicant(a.value.id, apiDecision.value, d.value.note ? note.value : '', interview, needsReviewer.value ? reviewerId.value : null)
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
          <dl class="kv kv--fit">
            <template v-for="[k, v, layout] in details" :key="k">
              <dt :class="{ 'kv-stack': layout === 'stack' }">{{ k }}</dt>
              <dd class="num" :class="{ 'kv-stack place': layout === 'stack' }">{{ v }}</dd>
            </template>
            <template v-if="a.email">
              <!-- Email cùng kiểu dòng nhãn – giá trị như các dòng khác (24/12/2026); dài thì xuống dòng ngay sau @. -->
              <dt>Email</dt>
              <dd class="contact">{{ a.email.split('@')[0] }}@<wbr />{{ a.email.split('@').slice(1).join('@') }}</dd>
            </template>
            <template v-if="a.phone">
              <dt>Điện thoại</dt>
              <dd class="num">{{ a.phone }}</dd>
            </template>
          </dl>
        </div>
      </section>

      <section class="section" aria-labelledby="ap-cv">
        <h2 id="ap-cv" class="section__title">CV</h2>
        <!-- Mở CV trong popup ngay trên màn hồ sơ (24/12/2026), không ra trình duyệt ngoài. -->
        <button v-if="a.cv?.url" type="button" class="card file file--btn" :aria-label="`Xem CV ${a.cv.name}`" aria-haspopup="dialog" @click="openCv">
          <FileText :size="22" aria-hidden="true" class="file__icon" />
          <span class="file__name">{{ a.cv.name }}</span>
          <ChevronRight :size="20" aria-hidden="true" class="file__icon" />
        </button>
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
        <ProcessTimeline :steps="timeline" />
        <RouterLink v-if="jobLink" :to="jobLink" class="btn btn--secondary btn--block job-link">Xem tin tuyển dụng</RouterLink>
      </section>
    </template>
  </main>

  <div v-if="a?.canScreen" class="action-bar" v-bar-height="'--action-space'">
    <div class="btn-row">
      <button type="button" class="btn btn--secondary" @click="openDecide('rejected')">Loại</button>
      <button v-if="a.stage === 'new'" type="button" class="btn btn--secondary" @click="openDecide('hold')">Tạm giữ</button>
      <button type="button" class="btn btn--primary" @click="openDecide('shortlisted')">Đạt vòng hồ sơ</button>
    </div>
  </div>
  <div v-else-if="a?.canApprove" class="action-bar" v-bar-height="'--action-space'">
    <div class="btn-row">
      <button type="button" class="btn btn--secondary" @click="openDecide('declined')">Từ chối</button>
      <button type="button" class="btn btn--primary" @click="openDecide('approved')">Duyệt</button>
    </div>
  </div>
  <div v-else-if="a?.canInvite" class="action-bar" v-bar-height="'--action-space'">
    <button type="button" class="btn btn--primary btn--block" @click="openDecide('interview')">Mời phỏng vấn</button>
  </div>
  <div v-else-if="a?.canSendRejection" class="action-bar" v-bar-height="'--action-space'">
    <button type="button" class="btn btn--danger btn--block" @click="openDecide('sendRejection')">Từ chối</button>
  </div>
  <div v-else-if="a?.canReview" class="action-bar" v-bar-height="'--action-space'">
    <button type="button" class="btn btn--primary btn--block" @click="openDecide('opinion')">Gửi ý kiến</button>
  </div>

  <BottomSheet ref="cvSheet" title="CV" class="cv-sheet" @close="cvOpen = false">
    <CvViewer v-if="cvOpen && a?.cv?.url" :cv="a.cv" :owner="a.name" />
    <template #footer>
      <a v-if="a?.cv?.url" :href="a.cv.url" :download="a.cv.name" class="btn btn--secondary btn--block">Tải file</a>
    </template>
  </BottomSheet>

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
    <div v-if="needsReviewer" class="field">
      <label class="field__label" for="decide-reviewer">Trưởng bộ phận cho ý kiến <span class="field__req" aria-hidden="true">*</span></label>
      <select id="decide-reviewer" v-model="reviewerId" class="select" required :aria-invalid="!!reviewerError || undefined" aria-describedby="decide-reviewer-err" @change="reviewerError = ''">
        <option value="" disabled>Chọn trưởng bộ phận</option>
        <option v-for="r in a.reviewers" :key="r.id" :value="r.id">{{ r.name }} · {{ r.department }}</option>
      </select>
      <span v-if="reviewerError" id="decide-reviewer-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ reviewerError }}</span>
    </div>
    <template v-if="decision === 'interview'">
      <fieldset class="field slot-field">
        <legend class="field__label">Thời gian <span class="field__req" aria-hidden="true">*</span></legend>
        <SlotPicker id="decide-at" :key="slotKey" v-model="slot.at" :invalid="!!slotError.at" describedby="decide-at-err" @update:model-value="slotError.at = ''" />

        <span v-if="slotError.at" id="decide-at-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ slotError.at }}</span>
      </fieldset>
      <div class="field">
        <label class="field__label" for="decide-place">Địa điểm hoặc link họp <span class="field__req" aria-hidden="true">*</span></label>
        <input id="decide-place" v-model="slot.place" type="text" class="input" maxlength="300" autocomplete="off" required :aria-invalid="!!slotError.place || undefined" aria-describedby="decide-place-err" @input="slotError.place = ''" />

        <span v-if="slotError.place" id="decide-place-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ slotError.place }}</span>
      </div>
    </template>
    <div v-if="d.note" class="field">
      <label class="field__label" for="decide-note">
        {{ d.note }}
        <span v-if="d.required" class="field__req" aria-hidden="true">*</span>
      </label>
      <textarea id="decide-note" v-model="note" class="textarea" rows="3" maxlength="500" :required="d.required" :aria-invalid="!!noteError || undefined" aria-describedby="decide-err" @input="noteError = ''" />

      <span v-if="noteError" id="decide-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ noteError }}</span>
    </div>
    <!-- Popup không có ô ghi chú: lỗi từ server hiện riêng ở đây. -->
    <p v-else-if="noteError" class="field__error send-error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ noteError }}</p>
    <details v-if="d.mail && a" class="mail" :open="previewOpen" @toggle="onPreviewToggle">
      <summary class="mail__sum">
        Xem email gửi ứng viên<template v-if="d.mailNote"> ({{ d.mailNote }})</template>
        <span v-if="a.email" class="meta mail__to">{{ a.email }}</span>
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
.job-link { margin-block-start: 12px; }
.send-error { margin-block-end: 12px; }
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
/* Email, điện thoại chỉ là thông tin, không phải link (người dùng 24/12/2026). Email dài xuống dòng sau @. */
.kv dd.contact { min-inline-size: 0; overflow-wrap: break-word; }
/* Nhãn ngắn (Nguồn, Email, Điện thoại): cột nhãn rộng vừa chữ để email đủ một dòng ở 360–412px (24/12/2026). */
.kv--fit { grid-template-columns: max-content minmax(0, 1fr); }
.kv dt.kv-stack { grid-column: 1 / -1; padding-block-end: 0; }
.kv dd.kv-stack { grid-column: 1 / -1; text-align: start; padding-inline-start: 0; padding-block: 2px 12px; border-block-start: 0; }

.file { display: flex; align-items: center; gap: 12px; padding: 12px 16px; min-block-size: var(--target-size); color: var(--ink); text-decoration: none; }
.file--btn { inline-size: 100%; border: 0; font: inherit; text-align: start; cursor: pointer; }
.file--btn .file__name { flex: 1; }
.file--btn:focus-visible { outline: 3px solid var(--brand-red-ui); outline-offset: 2px; }
.file__icon { flex: none; color: var(--text-2); }
.file__text { flex: 1; display: grid; min-inline-size: 0; }
.file__name { flex: 1; min-inline-size: 0; font-weight: 600; overflow-wrap: anywhere; }
a.file .file__name { text-decoration: underline; text-underline-offset: 3px; }

</style>
