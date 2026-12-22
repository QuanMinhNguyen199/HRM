<script setup>
// Chi tiết một đơn. Dùng chung cho người gửi (route "request") và người duyệt (route "approval-detail").
import { computed, ref, nextTick, watch } from 'vue'
import { useRoute } from 'vue-router'
import { LoaderCircle, CircleAlert, Send, Check, X, Ban, FileText, ChevronDown, ChevronUp, Info } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import AdjustSheet from '@/components/AdjustSheet.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useHistoryPreview } from '@/composables/useHistoryPreview.js'
import { useAsync } from '@/composables/useAsync.js'
import { REQUEST_KINDS, STATUS } from '@/lib/requests.js'
import { fmtDate, fmtRange, fmtDateTime } from '@/lib/dates.js'
import { fmtNumber, fmtDuration, initials } from '@/lib/format.js'
import { markSeen } from '@/lib/seen.js'
import { HALF_SESSIONS, halfFrame } from '@/lib/attendance.js'

const route = useRoute()
const asApprover = route.name === 'approval-detail'
const backTo = asApprover ? { name: 'manage-approvals' } : { name: 'requests' }
const { data: r, error, loading, run } = useAsync(() => api.getRequest(route.params.id))
// Người duyệt đã mở đơn này: bỏ dấu "chưa xem" ở màn Quản lý.
if (asApprover) markSeen('approval', route.params.id)
// Mở đơn đi cùng (cùng màn, khác mã đơn): tải lại theo mã mới.
watch(() => route.params.id, (id, old) => {
  if (!id || id === old) return
  if (asApprover) markSeen('approval', id)
  r.value = null
  run()
})

// Kỳ nghỉ thiếu phép tách thành hai đơn (phép năm + không lương): đọc đơn đi cùng để biết trạng thái của nó.
const pair = ref(null)
async function loadPair() {
  const id = r.value?.fields?.pairId
  pair.value = null
  if (!id) return
  try { pair.value = await api.getRequest(id) } catch { pair.value = { id, status: null } }
}
watch(() => r.value?.fields?.pairId, loadPair)
// Hủy, duyệt hay từ chối đơn này thì đơn đi cùng đi theo, nếu nó còn chờ duyệt.
const together = computed(() => pair.value?.status === 'open')
const pairPart = computed(() => (r.value?.fields?.convertedFrom ? 'phần phép năm' : 'phần nghỉ không lương'))

const kind = computed(() => (r.value ? REQUEST_KINDS[r.value.kind] : null))

// Các dòng nhãn – giá trị theo từng loại đơn.
const details = computed(() => {
  const x = r.value
  if (!x) return []
  const f = x.fields
  switch (x.kind) {
    case 'leave': {
      const base = f.mode === 'hours'
        ? [['Loại nghỉ', f.leaveType], ['Ngày', fmtDate(f.date)], ['Thời gian', `${f.fromTime}–${f.toTime}`], ['Quy đổi', `${fmtNumber(f.totalDays)} ngày`]]
        : f.halfDay && f.to && f.to !== f.from
          // Đơn nhiều ngày có một nửa ngày (vd. phần phép năm hoặc phần không lương của kỳ thiếu phép).
          ? [['Loại nghỉ', f.leaveType], ['Thời gian', fmtRange(f.from, f.to)], ['Nửa ngày', `${fmtDate(f.halfDayDate ?? f.from)} · ${f.halfDaySession ? HALF_SESSIONS[f.halfDaySession].off.toLowerCase() : 'chưa xác định buổi'}`], ['Số ngày', `${fmtNumber(f.totalDays)} ngày`]]
        : f.halfDay
          // Cùng bốn dòng như đơn cả ngày (người dùng 22/12/2026): ngày và buổi gộp vào "Thời gian", không tách
          // "Ngày" và "Buổi nghỉ". Khoảng trắng không ngắt để màn hẹp xuống dòng ngay trước khung giờ.
          ? [['Loại nghỉ', f.leaveType], ['Thời gian', f.halfDaySession
            ? `${HALF_SESSIONS[f.halfDaySession].label.replace('Buổi ', '').replace(/^./, (c) => c.toUpperCase())}\u00A0${fmtDate(f.from)}\u00A0· ${halfFrame(f.halfDaySession)}`
            : `${fmtDate(f.from)}\u00A0· chưa xác định buổi`], ['Số ngày', `${fmtNumber(f.totalDays)} ngày`]]
          : [['Loại nghỉ', f.leaveType], ['Thời gian', fmtRange(f.from, f.to)], ['Số ngày', `${fmtNumber(f.totalDays)} ngày`]]
      const leaveMode = f.mode === 'hours' ? 'Theo giờ'
        : (f.halfDay || f.mode === 'half')
          ? (f.from && f.to && f.from !== f.to ? 'Cả ngày và nửa ngày' : 'Nửa ngày')
          : 'Cả ngày'
      base.splice(1, 0, ['Hình thức nghỉ', leaveMode])
      // Thông tin theo chính sách nghỉ phép của THG (lib/leavePolicy.js).
      const policy = []
      if (f.deductDays != null && f.deductDays !== f.totalDays) policy.push(['Trừ phép năm', `${fmtNumber(f.deductDays)} ngày (x1,5 do báo muộn)`])
      if (f.advanceDays) policy.push(['Tạm ứng phép', `${fmtNumber(f.advanceDays)} ngày`])
      if (f.convertedFrom) policy.push(['Ghi chú', f.pairId ? `Phần thiếu ${f.convertedFrom.toLowerCase()} của kỳ nghỉ, gửi thành nghỉ không lương` : `Thiếu ${f.convertedFrom.toLowerCase()} nên gửi thành nghỉ không lương`])
      if (f.handover) policy.push(['Bàn giao việc gấp', f.handover])
      return [...base, ...policy]
    }
    case 'wfh':
      return [['Hình thức', f.reasonType === 'On Duty' ? 'Công tác' : 'Làm từ xa'], ['Thời gian', fmtRange(f.from, f.to)]]
    case 'checkin':
      return [['Ngày', fmtDate(f.date)], ['Giờ vào đúng', f.timeIn || 'Giữ nguyên'], ['Giờ ra đúng', f.timeOut || 'Giữ nguyên']]
    case 'ot':
      return [['Ngày', fmtDate(f.date)], ['Thời gian', `${f.fromTime}–${f.toTime}`], ['Tổng', fmtDuration(f.minutes)]]
    default:
      return []
  }
})

const ACTION = {
  submitted: { label: 'Gửi đơn', icon: Send, tone: 'info' },
  approved: { label: 'Đã duyệt', icon: Check, tone: 'approved' },
  rejected: { label: 'Từ chối', icon: X, tone: 'rejected' },
  cancelled: { label: 'Hủy đơn', icon: Ban, tone: 'neutral' },
}
const timeline = computed(() => {
  const x = r.value
  if (!x) return []
  const items = x.history.map((h) => ({ ...h, ...ACTION[h.action] }))
  if (x.status === 'open') items.push({ pending: true, label: `Chờ ${x.approver} duyệt` })
  return items
})
const { tlOpen, tlHidden, tlShown, tlCanToggle } = useHistoryPreview(timeline)

// ----- Hủy đơn (người gửi) -----
const cancelSheet = ref(null)
const cancelling = ref(false)
async function confirmCancel() {
  cancelling.value = true
  try {
    const both = together.value
    r.value = await api.cancelRequest(r.value.id).then((x) => ({ ...x, mine: true, canDecide: false }))
    cancelSheet.value.close()
    toast(both ? 'Đã hủy cả 2 đơn của kỳ nghỉ' : 'Đã hủy đơn', 'success')
    loadPair()
  } catch (e) {
    cancelSheet.value.close()
    toast(e.message, 'error')
  } finally {
    cancelling.value = false
  }
}

// ----- Duyệt / từ chối (người duyệt) -----
const decideSheet = ref(null)
const decision = ref('approved')
const note = ref('')
const noteError = ref('')
const deciding = ref(false)
// Đơn sửa giờ vào – ra: Duyệt mở sheet chốt giờ (giờ theo đơn, log máy, quỹ của kỳ lương sau khi sửa). Lưu là đơn được duyệt
// và giờ được sửa cùng lúc, Phòng Nhân sự không phải sang Chấm công sửa tay lần nữa (người dùng chốt 14/12/2026).
const adjSheet = ref(null)
const opening = ref(false)
async function openFix() {
  opening.value = true
  try {
    const row = await api.getAttendanceRow(r.value.employeeId, r.value.fields.date)
    adjSheet.value.openForRequest(row, r.value)
  } catch (e) {
    toast(e.message, 'error')
  } finally {
    opening.value = false
  }
}
function onFixed(updated) {
  r.value = { ...updated, mine: false, canDecide: false }
}
function openDecide(d) {
  if (d === 'approved' && r.value?.kind === 'checkin') return openFix()
  decision.value = d
  noteError.value = ''
  decideSheet.value.open()
}
async function confirmDecide() {
  if (decision.value === 'rejected' && !note.value.trim()) {
    noteError.value = 'Nhập lý do để người gửi biết cần sửa gì.'
    await nextTick()
    document.getElementById('decide-note')?.focus()
    return
  }
  deciding.value = true
  try {
    const both = together.value
    const updated = await api.decideRequest(r.value.id, decision.value, note.value)
    r.value = { ...updated, mine: false, canDecide: false }
    decideSheet.value.close()
    note.value = ''
    const what = both ? 'cả 2 đơn của kỳ nghỉ' : 'đơn'
    toast(decision.value === 'approved' ? `Đã duyệt ${what}` : `Đã từ chối ${what}`, 'success')
    loadPair()
  } catch (e) {
    noteError.value = e.message
  } finally {
    deciding.value = false
  }
}
</script>

<template>
  <AppBar :heading="false" :title="kind ? kind.title : 'Chi tiết đơn'" :back="backTo" />
  <main id="main" class="page" :class="{ 'page--with-action': r?.canDecide }">
    <States v-if="loading && !r" kind="loading" :rows="3" />
    <States v-else-if="error && !r" kind="error" :error="error" @retry="run" />

    <template v-else-if="r">
      <!-- Đầu đơn: một khối trắng gom loại đơn, trạng thái và người gửi (khi xem với tư cách người duyệt). Ngày gửi đã có ở Quá trình xử lý, mã đơn là mã nội bộ nên không hiện (16/12/2026). -->
      <section class="card head" aria-labelledby="req-title">
        <div class="head__top">
          <span class="head__icon" aria-hidden="true"><component :is="kind.icon" :size="22" /></span>
          <StatusChip :status="r.status" />
        </div>
        <h1 id="req-title" class="head__title">{{ kind.label }}</h1>
        <div v-if="!r.mine" class="head__person">
          <span class="avatar" aria-hidden="true">{{ initials(r.employeeName) }}</span>
          <span class="row__body">
            <span class="row__title"><span class="visually-hidden">Người gửi: </span>{{ r.employeeName }}</span>
            <span class="row__sub">{{ r.designation }}</span>
          </span>
        </div>
      </section>

      <section class="section" aria-labelledby="d-title">
        <h2 id="d-title" class="section__title">Nội dung</h2>
        <div class="group">
          <dl class="kv kv--card">
            <template v-for="[k, v] in details" :key="k">
              <dt>{{ k }}</dt>
              <dd class="num">{{ v }}</dd>
            </template>
            <dt>Lý do</dt>
            <dd class="pre">{{ r.fields.reason }}</dd>
            <!-- Không có dòng Người duyệt: Quá trình xử lý đã ghi "Chờ … duyệt" hoặc "Đã duyệt · …", như các màn chi tiết khác (16/12/2026). -->
            <template v-if="r.fields.pairId">
              <dt>Đi cùng đơn</dt>
              <dd>
                <RouterLink class="file-link" :to="{ name: route.name, params: { id: r.fields.pairId } }">
                  <span class="num">{{ r.fields.pairId }}</span>
                </RouterLink>
                <span class="pair-sub">{{ pairPart.replace(/^./, (c) => c.toUpperCase()) }} của cùng kỳ nghỉ<template v-if="pair?.status"> · {{ STATUS[pair.status]?.label }}</template></span>
              </dd>
            </template>
            <template v-if="r.fields.certificate">
              <dt>Giấy chứng nhận</dt>
              <dd>
                <a v-if="r.fields.certificate.url" class="file-link" :href="r.fields.certificate.url" target="_blank" rel="noopener">
                  <FileText :size="18" aria-hidden="true" /><span>{{ r.fields.certificate.name }}</span>
                </a>
                <template v-else>{{ r.fields.certificate.name }}</template>
              </dd>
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
          <li v-for="(h, i) in tlShown" :key="i" class="tl" :class="h.pending ? 'tl--pending' : `tl--${h.tone}`">
            <span class="tl__dot" aria-hidden="true"><component :is="h.icon" v-if="h.icon" :size="14" /></span>
            <div class="tl__body">
              <p class="tl__title">{{ h.label }}<template v-if="h.by"> · {{ h.by }}</template></p>
              <p v-if="h.at" class="meta num">{{ fmtDateTime(h.at) }}</p>
              <p v-if="h.note" class="tl__note">“{{ h.note }}”</p>
            </div>
          </li>
        </ol>
      </section>

      <!-- Hủy đơn là thao tác hiếm và không hoàn tác được: nút nằm cuối nội dung, không ghim ở thanh dưới. -->
      <button v-if="r.mine && r.status === 'open'" type="button" class="btn btn--danger btn--block cancel" @click="cancelSheet.open()">Hủy đơn</button>
    </template>
  </main>

  <!-- Người duyệt: một nút chính (Duyệt), Từ chối là nút phụ. -->
  <div v-if="r?.canDecide" class="action-bar" v-bar-height="'--action-space'">
    <div class="btn-row">
      <button type="button" class="btn btn--secondary" @click="openDecide('rejected')"><X :size="18" aria-hidden="true" /> Từ chối</button>
      <button type="button" class="btn btn--primary" :disabled="opening" :aria-busy="opening || undefined" @click="openDecide('approved')">
        <LoaderCircle v-if="opening" :size="18" class="spin" aria-hidden="true" /><Check v-else :size="18" aria-hidden="true" /> {{ r.kind === 'checkin' ? 'Duyệt, chốt giờ' : 'Duyệt' }}
      </button>
    </div>
  </div>

  <AdjustSheet v-if="r?.kind === 'checkin' && asApprover" ref="adjSheet" @approved="onFixed" />

  <BottomSheet ref="cancelSheet" :title="together ? 'Hủy kỳ nghỉ này?' : 'Hủy đơn này?'">
    <p v-if="together" class="lead">Cả 2 đơn (phần phép năm và phần nghỉ không lương) chuyển sang “Đã hủy”. Phòng Nhân sự nhận thông báo. Muốn nghỉ lại thì tạo đơn mới.</p>
    <p v-else class="lead">Đơn chuyển sang “Đã hủy”, người duyệt không cần xử lý nữa. Cần lại thì tạo đơn mới.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--secondary" autofocus @click="cancelSheet.close()">Giữ đơn</button>
        <button type="button" class="btn btn--danger" :disabled="cancelling" @click="confirmCancel">
          <LoaderCircle v-if="cancelling" :size="18" class="spin" aria-hidden="true" /> {{ together ? 'Hủy 2 đơn' : 'Hủy đơn' }}
        </button>
      </div>
    </template>
  </BottomSheet>

  <BottomSheet ref="decideSheet" :title="decision === 'approved' ? 'Duyệt đơn' : 'Từ chối đơn'">
    <p v-if="r" class="lead sheet-lead">{{ r.employeeName }} · {{ kind?.label }}</p>
    <p v-if="r && together" class="notice notice--info sheet-pair">
      <Info :size="18" aria-hidden="true" />
      <span>Áp dụng cho cả 2 đơn: phần phép năm và phần nghỉ không lương. Phòng Nhân sự nhận thông báo.</span>
    </p>
    <div class="field">
      <label class="field__label" for="decide-note">
        {{ decision === 'approved' ? 'Ghi chú (không bắt buộc)' : 'Lý do từ chối' }}
        <span v-if="decision === 'rejected'" class="field__req" aria-hidden="true">*</span>
      </label>
      <textarea id="decide-note" v-model="note" class="textarea" rows="3" maxlength="500" :required="decision === 'rejected'" :aria-invalid="!!noteError || undefined" aria-describedby="decide-err" @input="noteError = ''" />
      <span v-if="noteError" id="decide-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ noteError }}</span>
    </div>
    <template #footer>
      <button type="button" class="btn btn--block" :class="decision === 'approved' ? 'btn--primary' : 'btn--danger'" :disabled="deciding" @click="confirmDecide">
        <LoaderCircle v-if="deciding" :size="18" class="spin" aria-hidden="true" />
        {{ decision === 'approved' ? (together ? 'Duyệt 2 đơn' : 'Xác nhận duyệt') : (together ? 'Từ chối 2 đơn' : 'Xác nhận từ chối') }}
      </button>
    </template>
  </BottomSheet>
</template>

<style scoped>
.card { box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-lg); }
.head { padding: 16px; margin-block-end: 8px; }
.head__top { display: flex; align-items: center; justify-content: space-between; margin-block-end: 10px; }
.head__icon {
  display: grid; place-items: center; inline-size: 44px; block-size: 44px;
  border-radius: 50%; background: var(--field); color: var(--ink);
}
.head__person {
  display: flex; align-items: center; gap: 12px;
  margin-block-start: 14px; padding-block-start: 14px; border-block-start: 1px solid var(--hairline);
}
.head__title { font-size: var(--fs-entity); font-weight: 600; text-wrap: balance; margin-block-end: 4px; line-height: var(--lh-entity); }
.kv--card { padding: 2px 12px; }
.pre { white-space: pre-wrap; }
.sheet-lead { margin-block-end: 14px; }
.cancel { margin-block-start: 24px; }
.sheet-pair { margin-block-end: 14px; }
.pair-sub { display: block; color: var(--text-2); font-weight: 400; font-size: var(--fs-secondary); }

.timeline { list-style: none; padding: 16px 16px 0; margin: 0; }
.tl-more-row { padding-block-start: 0; }
.tl { position: relative; display: grid; grid-template-columns: 24px 1fr; gap: 12px; padding-block-end: 18px; }
.tl:not(:last-child)::before {
  content: ''; position: absolute; inset-inline-start: 11px; inset-block: 26px 0;
  inline-size: 2px; background: var(--hairline);
}
.tl__dot {
  display: grid; place-items: center; inline-size: 24px; block-size: 24px; border-radius: 50%;
  background: var(--neutral-bg); color: var(--neutral-text);
}
.tl--info .tl__dot { background: var(--info-bg); color: var(--info-text); }
.tl--approved .tl__dot { background: var(--approved-bg); color: var(--approved-text); }
.tl--rejected .tl__dot { background: var(--rejected-bg); color: var(--rejected-text); }
.tl--pending .tl__dot { background: var(--surface); border: 2px dashed var(--pending-text); }
.tl__title { font-weight: 600; padding-block-start: 1px; }
.tl--pending .tl__title { color: var(--pending-text); }
.tl__note {
  margin-block-start: 6px; padding: 8px 12px; border-radius: var(--r-md);
  background: var(--surface-2);
}
.file-link { display: inline-flex; align-items: center; gap: 6px; min-block-size: var(--target-size); color: var(--ink); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; overflow-wrap: anywhere; }
.file-link svg { flex: none; color: var(--text-2); }
</style>
