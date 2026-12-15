<script setup>
// Chi tiết đơn xin nghỉ việc. Người duyệt của bước hiện tại duyệt hoặc từ chối (bắt buộc lý do);
// người gửi rút được đơn khi chưa duyệt xong. Sau khi Ban Giám đốc duyệt, Phòng Nhân sự và Kế toán
// đánh dấu từng mục bàn giao tài sản, tài chính trước khi chốt lương cuối. Cùng lúc đó Phòng Nhân sự hẹn và ghi kết quả
// phỏng vấn nghỉ việc (mốc 30 phút, SlotPicker).
import { computed, nextTick, ref } from 'vue'
import { CircleAlert, ChevronRight, FileText, LoaderCircle, ChevronDown, ChevronUp } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import NextStep from '@/components/NextStep.vue'
import SlotPicker from '@/components/SlotPicker.vue'
import { SLOT_HINT } from '@/lib/slots.js'
import { useRoute } from 'vue-router'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useHistoryPreview } from '@/composables/useHistoryPreview.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDate, fmtDateTime, fmtPlainDateTime, isFutureLocal, relativeTime } from '@/lib/dates.js'
import {
  RES_STATUS, RES_STEPS, RES_ACTION, CLEARANCE_OWNER, CLEARANCE_STATUS, noticeValue, contractText, unitText,
  EXIT_STATUS,
} from '@/lib/resignation.js'

const route = useRoute()
const { data: r, error, loading, run } = useAsync(() => api.getResignation(route.params.id))
const backTo = computed(() => (r.value && !r.value.mine ? { name: 'manage-resignations' } : { name: 'requests' }))
const ex = computed(() => r.value?.exit ?? null)
const exitBar = computed(() => !!ex.value?.canSchedule)
const hasBar = computed(() => r.value?.canDecide || r.value?.canWithdraw || exitBar.value)
const status = computed(() => RES_STATUS[r.value?.status] ?? { label: '', tone: 'neutral' })

const details = computed(() => {
  const x = r.value
  if (!x) return []
  return [
    ['Ngày làm việc cuối', fmtDate(x.lastDay)],
    ['Loại hợp đồng', contractText(x.notice.contract) || 'Chưa có trên hồ sơ'],
    ['Báo trước', noticeValue(x.notice) || 'Chưa rõ'],
    ['Người nhận bàn giao', x.handoverTo || 'Chưa ghi'],
  ]
})

const TONE = { submitted: 'info', approved_manager: 'approved', approved_hr: 'approved', approved_director: 'approved', rejected: 'rejected', withdrawn: 'neutral' }
const timeline = computed(() => {
  const x = r.value
  if (!x) return []
  const items = x.history.map((h) => ({ ...h, label: RES_ACTION[h.action], tone: TONE[h.action] }))
  const at = RES_STEPS.findIndex((s) => s.status === x.status)
  if (at >= 0) {
    RES_STEPS.slice(at).forEach((s, i) => items.push({
      pending: i === 0, later: i > 0,
      label: i === 0 ? `${RES_STATUS[s.status].label} duyệt` : `Sau đó: ${s.who}`,
      by: s.status === 'pending_manager' ? x.approver : '',
    }))
  }
  return items
})
const { tlOpen, tlHidden, tlShown, tlCanToggle } = useHistoryPreview(timeline)

// Dòng "Tiếp theo" ở đầu màn (15/12/2026): bước vừa xong và việc kế tiếp, tách riêng việc của người đang xem.
const next = computed(() => {
  const x = r.value
  if (!x) return null
  const h = x.history.at(-1)
  const last = h ? [RES_ACTION[h.action], h.by, relativeTime(h.at)].filter(Boolean).join(' · ') : ''
  const steps = []
  const step = RES_STEPS.find((s) => s.status === x.status)
  if (step) steps.push(x.canDecide ? { mine: true, text: 'duyệt hoặc từ chối đơn này' } : { text: `${(x.status === 'pending_manager' && x.approver) || step.who} duyệt đơn` })
  if (x.status === 'approved') {
    const e = x.exit
    if (e?.status === 'todo') steps.push(e.canSchedule ? { mine: true, text: 'hẹn phỏng vấn nghỉ việc' } : { text: 'Phòng Nhân sự hẹn phỏng vấn nghỉ việc' })
    if (e?.status === 'scheduled') steps.push(e.canSchedule ? { mine: true, text: `phỏng vấn nghỉ việc lúc ${fmtPlainDateTime(e.at)}` } : { text: `Phỏng vấn nghỉ việc lúc ${fmtPlainDateTime(e.at)}` })
    const pending = x.clearance.filter((c) => c.status === 'pending')
    const minePending = x.mine ? [] : pending.filter((c) => c.canEdit)
    if (minePending.length) steps.push({ mine: true, text: `kiểm ${minePending.length} mục bàn giao` })
    for (const owner of Object.keys(CLEARANCE_OWNER)) {
      const n = pending.filter((c) => c.owner === owner && !minePending.includes(c)).length
      if (n) steps.push({ text: `${CLEARANCE_OWNER[owner]} kiểm ${n} mục bàn giao` })
    }
  }
  return steps.length ? { last, steps } : null
})

// ----- Duyệt / từ chối -----
const decideSheet = ref(null)
const decision = ref('approved')
const note = ref('')
const noteError = ref('')
const deciding = ref(false)
const STEP_DONE = { pending_manager: 'Đã duyệt. Đơn chuyển tới Phòng Nhân sự.', pending_hr: 'Đã duyệt. Đơn chuyển tới Ban Giám đốc.', pending_director: 'Đã duyệt đơn. Phòng Nhân sự và Kế toán bắt đầu bàn giao.' }
function openDecide(d) {
  decision.value = d
  noteError.value = ''
  decideSheet.value.open()
}
async function confirmDecide() {
  if (decision.value === 'rejected' && !note.value.trim()) {
    noteError.value = 'Nhập lý do từ chối để người gửi biết.'
    await nextTick()
    document.getElementById('decide-note')?.focus()
    return
  }
  deciding.value = true
  const was = r.value.status
  try {
    r.value = await api.decideResignation(r.value.id, decision.value, note.value)
    decideSheet.value.close()
    note.value = ''
    toast(decision.value === 'rejected' ? 'Đã từ chối đơn' : STEP_DONE[was], 'success')
  } catch (e) {
    noteError.value = e.message
  } finally {
    deciding.value = false
  }
}

// ----- Rút đơn (người gửi) -----
const withdrawSheet = ref(null)
const withdrawing = ref(false)
async function confirmWithdraw() {
  withdrawing.value = true
  try {
    r.value = await api.withdrawResignation(r.value.id)
    withdrawSheet.value.close()
    toast('Đã rút đơn', 'success')
  } catch (e) {
    withdrawSheet.value.close()
    toast(e.message, 'error')
  } finally {
    withdrawing.value = false
  }
}

// ----- Bàn giao tài sản, tài chính -----
const clearSheet = ref(null)
const clearItem = ref(null)
const clearStatus = ref('pending')
const clearNote = ref('')
const clearing = ref(false)
function openClear(c) {
  clearItem.value = c
  clearStatus.value = c.status
  clearNote.value = c.note ?? ''
  clearSheet.value.open()
}
async function saveClear() {
  clearing.value = true
  try {
    r.value = await api.updateClearance(r.value.id, clearItem.value.key, clearStatus.value, clearNote.value)
    clearSheet.value.close()
    toast('Đã cập nhật bàn giao', 'success')
  } catch (e) {
    clearSheet.value.close()
    toast(e.message, 'error')
  } finally {
    clearing.value = false
  }
}
const clearLine = computed(() => {
  const x = r.value
  if (!x?.clearance?.length) return ''
  return x.clearanceLeft ? `Còn ${x.clearanceLeft} mục chưa xong` : 'Đã xong mọi mục bàn giao'
})

// ----- Phỏng vấn nghỉ việc -----
// Một khung cố định cho mọi đơn (15/12/2026): Trạng thái, Lịch hẹn, Địa điểm. Qua giờ hẹn thì server tính là đã phỏng
// vấn; không có bước ghi kết quả, không có phiếu khảo sát.
const exitStatus = computed(() => (ex.value ? EXIT_STATUS[ex.value.status] : null))
const exitRows = computed(() => {
  const e = ex.value
  if (!e) return []
  return [['Lịch hẹn', e.at ? fmtPlainDateTime(e.at) : 'Chưa hẹn'], ['Địa điểm', e.place || 'Chưa có']]
})

const scheduleSheet = ref(null)
const slot = ref({ at: '', place: '' })
const slotError = ref({ at: '', place: '' })
const slotKey = ref(0) // dựng lại ô chọn lịch mỗi lần mở sheet
const scheduling = ref(false)
function openSchedule() {
  // Lịch cũ đã qua thì không đưa vào ô chọn (ô chỉ có mốc trong tương lai).
  slot.value = { at: ex.value.at && isFutureLocal(ex.value.at) ? ex.value.at : '', place: ex.value.place ?? '' }
  slotError.value = { at: '', place: '' }
  slotKey.value++
  scheduleSheet.value.open()
}
async function saveSchedule() {
  const err = { at: '', place: '' }
  if (!slot.value.at) err.at = 'Chọn ngày và giờ phỏng vấn.'
  else if (!isFutureLocal(slot.value.at)) err.at = 'Thời gian phỏng vấn phải sau thời điểm hiện tại.'
  if (!slot.value.place.trim()) err.place = 'Nhập địa điểm hoặc link họp để người nghỉ biết chỗ gặp.'
  slotError.value = err
  if (err.at || err.place) {
    await nextTick()
    const atEl = document.getElementById('exit-at')
    document.getElementById(err.at ? (atEl?.value ? 'exit-at-time' : 'exit-at') : 'exit-place')?.focus()
    return
  }
  scheduling.value = true
  const again = ex.value.status === 'scheduled'
  try {
    r.value = await api.scheduleExitInterview(r.value.id, slot.value.at, slot.value.place)
    scheduleSheet.value.close()
    toast(again ? 'Đã đổi lịch, người nghỉ nhận được thông báo' : 'Đã hẹn lịch, người nghỉ nhận được thông báo', 'success')
  } catch (e) {
    slotError.value = { at: e.message, place: '' }
  } finally {
    scheduling.value = false
  }
}
</script>

<template>
  <AppBar :heading="false" title="Đơn xin nghỉ việc" :back="backTo" />
  <main id="main" class="page" :class="{ 'page--with-action': hasBar }">
    <States v-if="loading && !r" kind="loading" :rows="3" />
    <States v-else-if="error && !r" kind="error" :error="error" @retry="run" />

    <template v-else-if="r">
      <section class="card head" aria-labelledby="res-title">
        <StatusChip :tone="status.tone" :label="status.label" />
        <h1 id="res-title" class="head__title">{{ r.mine ? 'Đơn của bạn' : r.employee.name }}</h1>
        <p class="meta">{{ [r.employee.designation, r.employee.department].filter(Boolean).join(' · ') }}</p>
        <p class="meta">Gửi {{ relativeTime(r.createdAt) }} · <span class="num">{{ r.id }}</span></p>
      </section>

      <NextStep v-if="next" :last="next.last" :steps="next.steps" />

      <p v-if="r.notice.short" class="notice notice--warn">
        <CircleAlert :size="18" aria-hidden="true" />
        <span>Báo trước thiếu: {{ r.notice.given }}/{{ r.notice.required }}&nbsp;{{ unitText(r.notice.unit) }} theo hợp đồng {{ r.notice.contract.toLowerCase() }}.</span>
      </p>

      <section class="section" aria-labelledby="d-title">
        <h2 id="d-title" class="section__title">Thông tin</h2>
        <div class="group">
          <dl class="kv">
            <template v-for="[k, v] in details" :key="k">
              <dt>{{ k }}</dt>
              <dd class="num">{{ v }}</dd>
            </template>
          </dl>
        </div>
      </section>

      <section class="section" aria-labelledby="w-title">
        <h2 id="w-title" class="section__title">Lý do</h2>
        <div class="text-card">
          <p class="reason">{{ r.reasonCategory }}</p>
          <p v-if="r.reasonNote" class="pre">{{ r.reasonNote }}</p>
        </div>
      </section>

      <section class="section" aria-labelledby="h-title">
        <h2 id="h-title" class="section__title">Việc cần bàn giao</h2>
        <p class="text-card pre" :class="{ 'is-empty': !r.handoverNotes }">{{ r.handoverNotes || 'Chưa ghi' }}</p>
      </section>

      <section v-if="r.signature" class="section" aria-labelledby="s-title">
        <h2 id="s-title" class="section__title">Chữ ký</h2>
        <figure class="text-card sig-card">
          <img :src="r.signature.url" :alt="`Chữ ký của ${r.employee.name}`" class="sig-img" />
          <figcaption class="meta num">{{ r.employee.name }} · ký trên app ngày {{ fmtDate(r.submittedOn) }}</figcaption>
        </figure>
      </section>

      <section v-if="r.letter" class="section" aria-labelledby="l-title">
        <h2 id="l-title" class="section__title">Đơn có chữ ký</h2>
        <div class="group">
          <a v-if="r.letter.url" :href="r.letter.url" target="_blank" rel="noopener" class="row row--has-icon">
            <span class="row__icon" aria-hidden="true"><FileText :size="20" /></span>
            <span class="row__body"><span class="row__title file-name">{{ r.letter.name }}</span></span>
            <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
          </a>
          <div v-else class="row row--has-icon">
            <span class="row__icon" aria-hidden="true"><FileText :size="20" /></span>
            <span class="row__body">
              <span class="row__title file-name">{{ r.letter.name }}</span>
            </span>
          </div>
        </div>
      </section>

      <section v-if="r.clearance?.length" class="section" aria-labelledby="c-title">
        <h2 id="c-title" class="section__title">Bàn giao tài sản, tài chính</h2>
        <p class="meta num chips-meta"><strong v-if="r.clearanceLeft">{{ clearLine }}</strong><template v-else>{{ clearLine }}</template></p>
        <div class="group">
          <component
            :is="c.canEdit ? 'button' : 'div'"
            v-for="c in r.clearance"
            :key="c.key"
            :type="c.canEdit ? 'button' : undefined"
            class="item clear"
            @click="c.canEdit && openClear(c)"
          >
            <span class="item__title">{{ c.label }}</span>
            <StatusChip :tone="CLEARANCE_STATUS[c.status].tone" :label="CLEARANCE_STATUS[c.status].label" />
            <span class="item__line">{{ CLEARANCE_OWNER[c.owner] }}<template v-if="c.note"> · {{ c.note }}</template></span>
            <span v-if="c.by" class="item__meta num">{{ c.by }} · {{ fmtDateTime(c.at) }}</span>
          </component>
        </div>
      </section>

      <section v-if="ex" class="section" aria-labelledby="x-title">
        <h2 id="x-title" class="section__title">Phỏng vấn nghỉ việc</h2>
        <div class="group">
          <dl class="kv">
            <dt>Trạng thái</dt>
            <dd><StatusChip :tone="exitStatus.tone" :label="exitStatus.label" /></dd>
            <template v-for="[k, v] in exitRows" :key="k">
              <dt>{{ k }}</dt>
              <dd class="num exit-val">{{ v }}</dd>
            </template>
          </dl>
        </div>
      </section>

      <section class="section" aria-labelledby="t-title">
        <h2 id="t-title" class="section__title">Quá trình xử lý</h2>
        <ol class="card timeline">
          <li v-if="tlCanToggle" class="tl-more-row">
            <button type="button" class="tl-more" :aria-expanded="tlOpen" @click="tlOpen = !tlOpen">
              <component :is="tlOpen ? ChevronUp : ChevronDown" :size="18" aria-hidden="true" />{{ tlOpen ? 'Thu gọn các bước trước' : `Xem ${tlHidden} bước trước` }}
            </button>
          </li>
          <li v-for="(h, i) in tlShown" :key="i" class="tl" :class="h.pending ? 'tl--pending' : h.later ? 'tl--later' : `tl--${h.tone}`">
            <span class="tl__dot" aria-hidden="true" />
            <div>
              <p class="tl__title">{{ h.label }}<template v-if="h.by"> · <span class="tl__by">{{ h.by }}</span></template></p>
              <p v-if="h.at" class="meta num">{{ fmtDateTime(h.at) }}</p>
              <p v-if="h.note" class="tl__note">{{ h.note }}</p>
            </div>
          </li>
        </ol>
      </section>
    </template>
  </main>

  <div v-if="r?.canDecide" class="action-bar" v-bar-height="'--action-space'">
    <div class="btn-row">
      <button type="button" class="btn btn--secondary" @click="openDecide('rejected')">Từ chối</button>
      <button type="button" class="btn btn--primary" @click="openDecide('approved')">Duyệt</button>
    </div>
  </div>
  <div v-else-if="r?.canWithdraw" class="action-bar" v-bar-height="'--action-space'">
    <button type="button" class="btn btn--secondary btn--block" @click="withdrawSheet.open()">Rút đơn</button>
  </div>
  <!-- Phỏng vấn nghỉ việc (đơn đã duyệt): Phòng Nhân sự hẹn hoặc đổi lịch. -->
  <div v-else-if="exitBar" class="action-bar" v-bar-height="'--action-space'">
    <button type="button" class="btn btn--block" :class="ex.status === 'scheduled' ? 'btn--secondary' : 'btn--primary'" @click="openSchedule">
      {{ ex.status === 'scheduled' ? 'Đổi lịch phỏng vấn' : 'Hẹn phỏng vấn' }}
    </button>
  </div>

  <BottomSheet ref="decideSheet" :title="decision === 'rejected' ? 'Từ chối đơn' : 'Duyệt đơn'">
    <p v-if="r" class="lead sheet-lead">{{ r.employee.name }} · làm đến <span class="num">{{ fmtDate(r.lastDay) }}</span></p>
    <p v-if="r?.notice.short && decision === 'approved'" class="notice notice--warn sheet-lead">
      <CircleAlert :size="18" aria-hidden="true" />
      <span>Báo trước thiếu: {{ r.notice.given }}/{{ r.notice.required }}&nbsp;{{ unitText(r.notice.unit) }}.</span>
    </p>
    <div class="field">
      <label class="field__label" for="decide-note">
        {{ decision === 'rejected' ? 'Lý do từ chối' : 'Ghi chú' }}
        <span v-if="decision === 'rejected'" class="field__req" aria-hidden="true">*</span>
      </label>
      <textarea id="decide-note" v-model="note" class="textarea" rows="3" maxlength="500" :required="decision === 'rejected'" :aria-invalid="!!noteError || undefined" aria-describedby="decide-hint decide-err" @input="noteError = ''" />
      <span id="decide-hint" class="field__hint">Người gửi và các bước duyệt sau sẽ thấy ghi chú này.</span>
      <span v-if="noteError" id="decide-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ noteError }}</span>
    </div>
    <template #footer>
      <button type="button" class="btn btn--block" :class="decision === 'rejected' ? 'btn--danger' : 'btn--primary'" :disabled="deciding" @click="confirmDecide">
        <LoaderCircle v-if="deciding" :size="18" class="spin" aria-hidden="true" />
        {{ decision === 'rejected' ? 'Từ chối đơn' : 'Duyệt đơn' }}
      </button>
    </template>
  </BottomSheet>

  <BottomSheet ref="withdrawSheet" title="Rút đơn xin nghỉ việc?">
    <p class="lead">Đơn dừng ở bước hiện tại và không ai duyệt tiếp. Muốn nghỉ việc sau này thì gửi đơn mới.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--secondary" autofocus @click="withdrawSheet.close()">Giữ đơn</button>
        <button type="button" class="btn btn--danger" :disabled="withdrawing" @click="confirmWithdraw">
          <LoaderCircle v-if="withdrawing" :size="18" class="spin" aria-hidden="true" /> Rút đơn
        </button>
      </div>
    </template>
  </BottomSheet>

  <BottomSheet ref="clearSheet" :title="clearItem?.label ?? 'Bàn giao'">
    <fieldset class="clear-pick">
      <legend class="visually-hidden">Trạng thái</legend>
      <label v-for="(s, k) in CLEARANCE_STATUS" :key="k" class="check">
        <input v-model="clearStatus" type="radio" name="clear-status" :value="k" />
        <span>{{ s.label }}</span>
      </label>
    </fieldset>
    <div class="field">
      <label class="field__label" for="clear-note">Ghi chú</label>
      <textarea id="clear-note" v-model="clearNote" class="textarea" rows="2" maxlength="300" aria-describedby="clear-hint" />
      <span id="clear-hint" class="field__hint">Ví dụ: đã nhận laptop và sạc, còn tạm ứng 2 triệu.</span>
    </div>
    <template #footer>
      <button type="button" class="btn btn--primary btn--block" :disabled="clearing" @click="saveClear">
        <LoaderCircle v-if="clearing" :size="18" class="spin" aria-hidden="true" /> Lưu
      </button>
    </template>
  </BottomSheet>

  <BottomSheet ref="scheduleSheet" :title="ex?.status === 'scheduled' ? 'Đổi lịch phỏng vấn' : 'Hẹn phỏng vấn nghỉ việc'">
    <p v-if="r" class="lead sheet-lead">{{ r.employee.name }} · làm đến <span class="num">{{ fmtDate(r.lastDay) }}</span></p>
    <fieldset class="field slot-field">
      <legend class="field__label">Thời gian <span class="field__req" aria-hidden="true">*</span></legend>
      <SlotPicker id="exit-at" :key="slotKey" v-model="slot.at" :invalid="!!slotError.at" describedby="exit-at-hint exit-at-err" @update:model-value="slotError.at = ''" />
      <span id="exit-at-hint" class="field__hint">{{ SLOT_HINT }}</span>
      <span v-if="slotError.at" id="exit-at-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ slotError.at }}</span>
    </fieldset>
    <div class="field">
      <label class="field__label" for="exit-place">Địa điểm hoặc link họp <span class="field__req" aria-hidden="true">*</span></label>
      <input id="exit-place" v-model="slot.place" type="text" class="input" maxlength="300" autocomplete="off" required :aria-invalid="!!slotError.place || undefined" aria-describedby="exit-place-hint exit-place-err" @input="slotError.place = ''" />
      <span id="exit-place-hint" class="field__hint">Người nghỉ nhận thông báo kèm thời gian và địa điểm này.</span>
      <span v-if="slotError.place" id="exit-place-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ slotError.place }}</span>
    </div>
    <template #footer>
      <button type="button" class="btn btn--primary btn--block" :disabled="scheduling" @click="saveSchedule">
        <LoaderCircle v-if="scheduling" :size="18" class="spin" aria-hidden="true" /> Lưu lịch hẹn
      </button>
    </template>
  </BottomSheet>

</template>

<style scoped>
.card { box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-lg); }
.head { padding: 16px; margin-block-end: 8px; display: grid; gap: 8px; justify-items: start; }
.head__title { font-size: var(--fs-entity); font-weight: 600; text-wrap: balance; line-height: var(--lh-entity); }
.head .meta + .meta { margin-block-start: -6px; }
.notice { margin-block: 4px 8px; }
.text-card { box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-lg); padding: 12px 16px; display: grid; gap: 4px; }
.reason { font-weight: 600; }
.pre { white-space: pre-wrap; }
.file-name { overflow-wrap: anywhere; }
.sig-card { margin: 0; justify-items: start; gap: 8px; }
.sig-img { display: block; max-inline-size: 100%; max-block-size: 120px; inline-size: auto; block-size: auto; }
.sheet-lead { margin-block-end: 16px; }
.exit-val { overflow-wrap: anywhere; }
.is-empty { color: var(--text-3); }

.clear { inline-size: 100%; text-align: start; font: inherit; color: inherit; background: none; border: 0; }
button.clear { cursor: pointer; }
@media (hover: hover) { button.clear:hover { background: var(--interactive-soft); } }
.clear-pick { border: 0; padding: 0; margin: 0 0 8px; }
.check { display: flex; align-items: center; gap: 12px; min-block-size: 48px; font-weight: 500; }
.check input { inline-size: 22px; block-size: 22px; margin: 0; accent-color: var(--brand-red); }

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
.tl--pending .tl__dot { background: var(--surface); box-shadow: inset 0 0 0 2px var(--pending-text); }
.tl--later .tl__dot { background: var(--surface); box-shadow: inset 0 0 0 2px var(--hairline); }
.tl__title { font-weight: 500; }
.tl__by { white-space: nowrap; }
.tl--pending .tl__title { color: var(--pending-text); }
.tl--later .tl__title { color: var(--text-2); font-weight: 400; }
.tl__note { margin-block-start: 6px; padding: 8px 12px; border-radius: var(--r-md); background: var(--surface-2); }
</style>
