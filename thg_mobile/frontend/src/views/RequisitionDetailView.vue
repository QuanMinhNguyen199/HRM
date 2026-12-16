<script setup>
// Chi tiết đề nghị tuyển dụng. Phòng Nhân sự duyệt, tạm hoãn hoặc từ chối; Phòng Nhân sự duyệt xong thì
// đề nghị sang Ban Giám đốc duyệt bước cuối (14/12/2026). Đã duyệt thì Phòng Nhân sự tạo tin tuyển dụng từ đây
// và đánh dấu đã tuyển đủ khi xong. Trưởng bộ phận theo dõi và hủy được khi đề nghị chưa xong.
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { CircleAlert, LoaderCircle, ChevronDown, ChevronUp } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import NextStep from '@/components/NextStep.vue'
import { api } from '@/api/index.js'
import { can, session, toast } from '@/stores/session.js'
import { useHistoryPreview } from '@/composables/useHistoryPreview.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDate, fmtDateTime, relativeTime } from '@/lib/dates.js'
import { fmtNumber } from '@/lib/format.js'
import { markSeen } from '@/lib/seen.js'
import { reqCanDecide } from '@/lib/manageTodo.js'

const route = useRoute()
const { data: r, error, loading, run } = useAsync(() => api.getRequisition(route.params.id))
const isHr = can('requisitions.decide')
const mine = computed(() => r.value?.mine ?? r.value?.requestedBy === session.me?.name)
const unresolved = computed(() => ['open', 'on_hold', 'pending_director'].includes(r.value?.status))
// Server biết đề nghị đang ở bước nào và người xem có quyền ở bước đó không.
const canDecide = computed(() => !!r.value && reqCanDecide(r.value) && unresolved.value)
const atDirector = computed(() => r.value?.status === 'pending_director')
const canPost = computed(() => can('jobs.manage') && r.value?.status === 'approved' && !r.value.jobId)
const canFill = computed(() => isHr && r.value?.status === 'approved')
const canCancel = computed(() => mine.value && !canDecide.value && unresolved.value)
watch(canDecide, (v) => v && markSeen('requisition', route.params.id), { immediate: true }) // bỏ dấu "chưa xem" ở màn Quản lý
// Hủy đề nghị không nằm ở thanh dưới (16/12/2026): là thao tác hiếm và phá hủy, đặt cuối nội dung.
const hasBar = computed(() => canDecide.value || canFill.value)

const chip = computed(() => {
  const x = r.value
  if (x?.status === 'approved') return x.jobId ? { tone: 'approved', label: 'Đã đăng tin' } : { tone: 'approved', label: 'Đã duyệt, chưa đăng tin' }
  if (x?.status === 'open') return { tone: 'pending', label: 'Chờ Phòng Nhân sự duyệt' }
  if (x?.status === 'pending_director') return { tone: 'pending', label: 'Chờ Ban Giám đốc duyệt' }
  return null
})
const details = computed(() => {
  const x = r.value
  if (!x) return []
  return [
    ['Bộ phận', x.department],
    ['Số lượng', `${x.positions} người`],
    ['Cần người trước', x.expectedBy ? fmtDate(x.expectedBy) : 'Không đặt hạn'],
    ['Mức lương dự kiến', x.compensation ? `${fmtNumber(x.compensation)}\u00A0đ/tháng` : 'Chưa ghi'],
    // Người xem là người gửi thì không cần ghi tên mình.
    !mine.value && ['Người đề nghị', x.requestedBy],
  ].filter(Boolean)
})
const ACTION = {
  submitted: { label: 'Gửi đề nghị', tone: 'info' },
  approved: { label: 'Đã duyệt', tone: 'approved' },
  approved_hr: { label: 'Phòng Nhân sự duyệt', tone: 'approved' },
  approved_director: { label: 'Ban Giám đốc duyệt', tone: 'approved' },
  rejected: { label: 'Từ chối', tone: 'rejected' },
  rejected_director: { label: 'Ban Giám đốc từ chối', tone: 'rejected' },
  cancelled: { label: 'Đã hủy', tone: 'neutral' },
  on_hold: { label: 'Tạm hoãn', tone: 'hold' },
  posted: { label: 'Đăng tin tuyển dụng', tone: 'approved' },
  unpublished: { label: 'Gỡ tin tuyển dụng', tone: 'neutral' },
  filled: { label: 'Đã tuyển đủ', tone: 'approved' },
}
const timeline = computed(() => {
  const x = r.value
  if (!x) return []
  const items = x.history.map((h) => ({ ...h, ...ACTION[h.action] }))
  if (x.status === 'open') items.push({ pending: true, label: 'Chờ Phòng Nhân sự duyệt' })
  if (x.status === 'pending_director') items.push({ pending: true, label: 'Chờ Ban Giám đốc duyệt' })
  if (x.status === 'on_hold') items.push({ pending: true, label: 'Chờ Phòng Nhân sự xử lý tiếp' })
  if (x.status === 'approved' && !x.jobId) items.push({ pending: true, label: 'Chờ đăng tin tuyển dụng' })
  return items
})
const { tlOpen, tlHidden, tlShown, tlCanToggle } = useHistoryPreview(timeline)

// Dòng "Việc của bạn" ở đầu màn (15/12/2026): bước vừa xong và việc người xem phải làm. Ví dụ Ban Giám đốc vừa duyệt
// thì Phòng Nhân sự thấy ngay "Việc của bạn: Đăng tin tuyển dụng". Việc của người khác (16/12/2026) không ghi thành
// "Tiếp theo" nữa vì chip trạng thái ở đầu màn đã nói ("Chờ Phòng Nhân sự duyệt"), nên chỉ hiện khối này khi là việc của bạn.
const next = computed(() => {
  const x = r.value
  if (!x) return null
  const h = x.history.at(-1)
  const last = h ? [ACTION[h.action]?.label, h.by, relativeTime(h.at)].filter(Boolean).join(' · ') : ''
  const mineOr = (ok, mineText, otherText) => (ok ? { mine: true, text: mineText } : { text: otherText })
  const step =
    x.status === 'open' ? mineOr(canDecide.value, 'duyệt, tạm hoãn hoặc từ chối đề nghị', 'Phòng Nhân sự duyệt đề nghị')
    : x.status === 'on_hold' ? mineOr(canDecide.value, 'xét lại đề nghị đang tạm hoãn', 'Phòng Nhân sự xét lại đề nghị đang tạm hoãn')
    : x.status === 'pending_director' ? mineOr(canDecide.value, 'duyệt hoặc từ chối đề nghị', 'Ban Giám đốc duyệt đề nghị')
    : x.status === 'approved' && !x.jobId ? mineOr(canPost.value, 'đăng tin tuyển dụng', 'Phòng Nhân sự đăng tin tuyển dụng')
    : null
  return step?.mine ? { last, steps: [step] } : null
})

// ----- Duyệt / từ chối (Phòng Nhân sự) -----
const decideSheet = ref(null)
const decision = ref('approved')
const note = ref('')
const noteError = ref('')
const deciding = ref(false)
function openDecide(d) {
  decision.value = d
  noteError.value = ''
  decideSheet.value.open()
}
const DECIDE = {
  approved: { title: 'Duyệt đề nghị', note: 'Ghi chú cho trưởng bộ phận', button: 'Duyệt đề nghị', cls: 'btn--primary', done: 'Đã duyệt, giờ bạn có thể đăng tin' },
  on_hold: { title: 'Tạm hoãn đề nghị', note: 'Lý do tạm hoãn', button: 'Tạm hoãn', cls: 'btn--primary', done: 'Đã tạm hoãn đề nghị' },
  rejected: { title: 'Từ chối đề nghị', note: 'Lý do từ chối', button: 'Từ chối đề nghị', cls: 'btn--danger', done: 'Đã từ chối đề nghị' },
}
const d = computed(() => {
  const base = DECIDE[decision.value]
  if (!atDirector.value) return decision.value === 'approved' ? { ...base, done: 'Đã duyệt, đề nghị chuyển tới Ban Giám đốc' } : base
  // Bước Ban Giám đốc: ghi chú gửi cho cả trưởng bộ phận và Phòng Nhân sự.
  const note = decision.value === 'approved' ? 'Ghi chú cho Phòng Nhân sự và trưởng bộ phận' : 'Lý do từ chối'
  return { ...base, note, done: decision.value === 'approved' ? 'Đã duyệt, Phòng Nhân sự có thể đăng tin' : base.done }
})
async function confirmDecide() {
  if (decision.value === 'rejected' && !note.value.trim()) {
    noteError.value = 'Nhập lý do từ chối để trưởng bộ phận biết cần bổ sung gì.'
    await nextTick()
    document.getElementById('decide-note')?.focus()
    return
  }
  deciding.value = true
  try {
    r.value = await api.decideRequisition(r.value.id, decision.value, note.value)
    decideSheet.value.close()
    note.value = ''
    toast(d.value.done, 'success')
  } catch (e) {
    noteError.value = e.message
  } finally {
    deciding.value = false
  }
}

// ----- Đã tuyển đủ (Phòng Nhân sự) -----
const fillSheet = ref(null)
const unpublish = ref(true)
const filling = ref(false)
async function confirmFill() {
  filling.value = true
  try {
    r.value = await api.markRequisitionFilled(r.value.id, { unpublish: unpublish.value })
    fillSheet.value.close()
    toast('Đã đánh dấu đã tuyển đủ', 'success')
  } catch (e) {
    fillSheet.value.close()
    toast(e.message, 'error')
  } finally {
    filling.value = false
  }
}

// ----- Hủy (người gửi) -----
const cancelSheet = ref(null)
const cancelling = ref(false)
async function confirmCancel() {
  cancelling.value = true
  try {
    await api.cancelRequisition(r.value.id)
    await run()
    cancelSheet.value.close()
    toast('Đã hủy đề nghị', 'success')
  } catch (e) {
    cancelSheet.value.close()
    toast(e.message, 'error')
  } finally {
    cancelling.value = false
  }
}
</script>

<template>
  <AppBar :heading="false" title="Đề nghị tuyển dụng" :back="{ name: 'manage-hiring' }" />
  <main id="main" class="page" :class="{ 'page--with-action': hasBar }">
    <States v-if="loading && !r" kind="loading" :rows="3" />
    <States v-else-if="error && !r" kind="error" :error="error" @retry="run" />

    <template v-else-if="r">
      <!-- Đầu đề nghị: một khối trắng gom trạng thái, vị trí và mã. -->
      <section class="card head" aria-labelledby="req-title">
        <StatusChip v-if="chip" :tone="chip.tone" :label="chip.label" />
        <StatusChip v-else :status="r.status" />
        <h1 id="req-title" class="head__title">{{ r.designation }}</h1>
        <p class="meta">Gửi {{ relativeTime(r.createdAt) }} · <span class="num">{{ r.id }}</span></p>
      </section>

      <NextStep v-if="next" :last="next.last" :steps="next.steps" />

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
        <h2 id="w-title" class="section__title">Lý do cần tuyển</h2>
        <p class="text-card pre">{{ r.reason }}</p>
      </section>
      <section v-if="r.description" class="section" aria-labelledby="y-title">
        <h2 id="y-title" class="section__title">Yêu cầu chính</h2>
        <p class="text-card pre">{{ r.description }}</p>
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
            <span class="tl__dot" aria-hidden="true" />
            <div>
              <p class="tl__title">{{ h.label }}<template v-if="h.by"> · <span class="tl__by">{{ h.by }}</span></template></p>
              <p v-if="h.at" class="meta num">{{ fmtDateTime(h.at) }}</p>
              <p v-if="h.note" class="tl__note">{{ h.note }}</p>
            </div>
          </li>
        </ol>
        <RouterLink v-if="r.jobId" :to="{ name: 'job', params: { id: r.jobId } }" class="btn btn--secondary btn--block job-link">Xem tin đã đăng</RouterLink>
      </section>

      <button v-if="canCancel" type="button" class="btn btn--danger btn--block cancel" @click="cancelSheet.open()">Hủy đề nghị</button>
    </template>
  </main>

  <div v-if="canDecide" class="action-bar" v-bar-height="'--action-space'">
    <div class="btn-row">
      <button type="button" class="btn btn--secondary" @click="openDecide('rejected')">Từ chối</button>
      <!-- Ban Giám đốc chỉ duyệt hoặc từ chối; tạm hoãn là việc của Phòng Nhân sự. -->
      <button v-if="r.status === 'open'" type="button" class="btn btn--secondary" @click="openDecide('on_hold')">Tạm hoãn</button>
      <button type="button" class="btn btn--primary" @click="openDecide('approved')">Duyệt</button>
    </div>
  </div>
  <div v-else-if="canFill" class="action-bar" v-bar-height="'--action-space'">
    <div class="btn-row">
      <button type="button" class="btn btn--secondary" @click="fillSheet.open()">Đã tuyển đủ</button>
      <RouterLink v-if="canPost" :to="{ name: 'job-new', query: { 'de-nghi': r.id } }" class="btn btn--primary">Đăng tin</RouterLink>
    </div>
  </div>

  <BottomSheet ref="decideSheet" :title="d.title">
    <p v-if="r" class="lead sheet-lead">{{ r.designation }} · {{ r.department }}</p>
    <div class="field">
      <label class="field__label" for="decide-note">
        {{ d.note }}
        <span v-if="decision === 'rejected'" class="field__req" aria-hidden="true">*</span>
      </label>
      <textarea id="decide-note" v-model="note" class="textarea" rows="3" maxlength="500" :required="decision === 'rejected'" :aria-invalid="!!noteError || undefined" aria-describedby="decide-err" @input="noteError = ''" />
      <span v-if="noteError" id="decide-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ noteError }}</span>
    </div>
    <template #footer>
      <button type="button" class="btn btn--block" :class="d.cls" :disabled="deciding" @click="confirmDecide">
        <LoaderCircle v-if="deciding" :size="18" class="spin" aria-hidden="true" />
        {{ d.button }}
      </button>
    </template>
  </BottomSheet>

  <BottomSheet ref="fillSheet" title="Đánh dấu đã tuyển đủ?">
    <p class="lead">Đề nghị sẽ đóng lại. Muốn tuyển thêm thì trưởng bộ phận gửi đề nghị mới.</p>
    <label v-if="r?.jobId" class="check">
      <input v-model="unpublish" type="checkbox" />
      <span>Gỡ luôn tin tuyển dụng đang đăng</span>
    </label>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--secondary" autofocus @click="fillSheet.close()">Để sau</button>
        <button type="button" class="btn btn--primary" :disabled="filling" @click="confirmFill">
          <LoaderCircle v-if="filling" :size="18" class="spin" aria-hidden="true" /> Đã tuyển đủ
        </button>
      </div>
    </template>
  </BottomSheet>

  <BottomSheet ref="cancelSheet" title="Hủy đề nghị này?">
    <p class="lead">Phòng Nhân sự sẽ không xử lý đề nghị này nữa. Muốn tuyển lại thì gửi đề nghị mới.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--secondary" autofocus @click="cancelSheet.close()">Giữ đề nghị</button>
        <button type="button" class="btn btn--danger" :disabled="cancelling" @click="confirmCancel">
          <LoaderCircle v-if="cancelling" :size="18" class="spin" aria-hidden="true" /> Hủy đề nghị
        </button>
      </div>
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
.cancel { margin-block-start: 28px; }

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
.check { display: flex; align-items: center; gap: 12px; min-block-size: 48px; margin-block-start: 8px; font-weight: 500; }
.check input { inline-size: 22px; block-size: 22px; margin: 0; }
.tl--pending .tl__dot { background: var(--surface); box-shadow: inset 0 0 0 2px var(--pending-text); }
.tl__title { font-weight: 500; }
.tl--pending .tl__title { color: var(--pending-text); }
.tl__note { margin-block-start: 6px; padding: 8px 12px; border-radius: var(--r-md); background: var(--surface-2); }
.tl__by { white-space: nowrap; } /* tên người duyệt không bị ngắt giữa họ và tên */
</style>
