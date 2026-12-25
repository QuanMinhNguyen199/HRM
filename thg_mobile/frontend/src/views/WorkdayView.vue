<script setup>
// Phiếu xác nhận ngày công của một kỳ lương (15/12/2026). Bố cục theo email "Thông báo ngày công và ngày nghỉ" của
// Phòng Tài chính – Kế toán: bảng tổng hợp, chi tiết ngày nghỉ, chi tiết công. Nhân viên xác nhận đúng hoặc báo sai
// (bắt buộc ghi chú). Phòng Nhân sự mở phiếu bị báo sai rồi Xác nhận (tính lại phiếu) hoặc Từ chối kèm lý do; cả hai đưa phiếu
// về Chờ xác nhận để nhân viên xem lại (người dùng chốt 25/12/2026).
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronRight, CircleAlert, FileText, LoaderCircle } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDate, fmtDateShort, fmtDateTime, instantToDate } from '@/lib/dates.js'
import { fmtMoney, fmtNumber } from '@/lib/format.js'
import { WD_STATUS, WD_KIND, periodTitle, monthLabel } from '@/lib/workdays.js'

const route = useRoute()
const { data: w, error, loading, run } = useAsync(() => api.getWorkday(route.params.id))
// Quay lại app khi phiếu đang mở (vd. vừa nhận thông báo Phòng Nhân sự từ chối): tải lại để không xem trạng thái cũ.
const refreshVisible = () => { if (document.visibilityState === 'visible' && w.value && !busy.value) run() }
onMounted(() => document.addEventListener('visibilitychange', refreshVisible))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', refreshVisible))
// Phiếu lương cùng kỳ (gộp theo kỳ lương, 15/12/2026): chỉ người có phiếu xem, hiện khi Frappe đã gửi email phiếu.
const slips = useAsync(() => api.listPayslips().catch(() => []), { immediate: false })
const slip = computed(() => (w.value?.mine ? (slips.data.value ?? []).find((s) => s.to.slice(0, 7) === w.value.to.slice(0, 7)) : null))
watch(() => w.value?.mine, (m) => m && slips.run())
const back = computed(() => (w.value && !w.value.mine ? { name: 'manage-workdays', query: { ky: w.value.to.slice(0, 7) } } : { name: 'pay' }))
const status = computed(() => WD_STATUS[w.value?.status] ?? WD_STATUS.pending)
// Báo sai và lý do từ chối luôn đi liền nhau, theo thứ tự xảy ra, giống nhau ở tài khoản nhân viên và Phòng Nhân sự
// (25/12/2026). Phiếu còn việc thì hai khối này ở đầu; đã xác nhận thì xuống cuối. Khối không có nội dung tự ẩn.
const sections = computed(() => (w.value?.status === 'confirmed' ? ['det', 'sum', 'slip', 'note', 'reply', 'done'] : ['note', 'reply', 'det', 'sum', 'slip']))
// Phiếu xử lý trước 25/12/2026 có phản hồi khi tổng hợp lại, không phải lý do từ chối.
const replyTitle = computed(() => (w.value?.review !== 'rejected' ? 'Phòng Nhân sự phản hồi' : w.value.status === 'disputed' ? 'Lý do từ chối lần trước' : 'Lý do từ chối'))
const hasBar = computed(() => w.value?.canRespond || w.value?.canReview)

// Bảng tổng hợp theo bảng chuẩn của Phòng Nhân sự (người dùng gửi 24/12/2026): sáu dòng chuẩn, rồi ba loại nghỉ đặc biệt
// (luôn hiện đủ, kể cả 0). Nghỉ không lương có đơn gộp vào Tổng ngày nghỉ không phép (người dùng chốt); Chi tiết ngày nghỉ
// vẫn ghi từng ngày là Nghỉ không lương hay Nghỉ không phép. Tổng ngày nghỉ có phép không gồm ba loại đặc biệt.
const rows = computed(() => {
  const x = w.value
  if (!x) return []
  const sp = x.special ?? { sick: 0, maternity: 0, personal: 0 }
  return [
    ['Tổng ngày công trong tháng', x.standard],
    ['Tổng ngày công đi làm thực tế', x.worked],
    ['Tổng ngày nghỉ trong tháng', x.leave],
    ['Tổng ngày nghỉ có phép', Math.max(0, x.paidLeave - sp.sick - sp.maternity - sp.personal)],
    ['Tổng ngày nghỉ không phép', x.absent + x.unpaidLeave],
    ['Tổng ngày nghỉ tạm ứng', x.advance],
    ['Nghỉ có giấy chứng nhận bệnh viện', sp.sick],
    ['Nghỉ thai sản', sp.maternity],
    ['Nghỉ việc riêng có lương', sp.personal],
    // Cơm trưa (15/12/2026): số suất của kỳ, tiền trừ lương in ở dòng dưới bảng.
    ['Suất ăn trưa', x.lunchCount ?? 0],
  ]
})
// Ngày mới nhất lên đầu (người dùng 25/12/2026). Xếp ở đây để phiếu đã phát hành cũng theo thứ tự này.
const details = computed(() => [...(w.value?.details ?? [])].sort((a, b) => b.date.localeCompare(a.date)))
const detailText = (d) => [WD_KIND[d.kind], d.type && d.kind !== 'absent' && d.type !== WD_KIND[d.kind] ? d.type : ''].filter(Boolean).join(' · ')

// ----- Xác nhận / báo sai (nhân viên) -----
function noteLunch() {
  const prefix = 'Sai số suất ăn: ngày '
  if (!note.value.startsWith(prefix)) note.value = prefix + note.value
  noteError.value = ''
  const el = document.getElementById('wd-note')
  el?.focus()
  el?.setSelectionRange(prefix.length, prefix.length)
}
const busy = ref(false)
async function confirm() {
  busy.value = true
  try {
    w.value = await api.respondWorkday(w.value.id, 'confirmed', '')
    toast('Đã xác nhận ngày công', 'success')
  } catch (e) {
    toast(e.message, 'error')
  } finally {
    busy.value = false
  }
}
const disputeSheet = ref(null)
const note = ref('')
const noteError = ref('')
async function sendDispute() {
  if (!note.value.trim()) {
    noteError.value = 'Ghi rõ ngày hoặc số chưa đúng.'
    await nextTick()
    document.getElementById('wd-note')?.focus()
    return
  }
  busy.value = true
  try {
    w.value = await api.respondWorkday(w.value.id, 'disputed', note.value)
    disputeSheet.value.close()
    note.value = ''
    toast('Đã gửi báo sai cho Phòng Nhân sự', 'success')
  } catch (e) {
    noteError.value = e.message
  } finally {
    busy.value = false
  }
}

// ----- Giải quyết phiếu bị báo sai (Phòng Nhân sự) -----
const rejectSheet = ref(null)
const reply = ref('')
const replyError = ref('')
const reviewError = ref('') // tính lại vẫn ra số cũ: hiện ngay trên hai nút, không trôi mất như thông báo nhanh
async function accept() {
  busy.value = true
  reviewError.value = ''
  try {
    w.value = await api.reviewWorkday(w.value.id, 'accepted')
    toast(`Đã tính lại và gửi ${w.value.employee.name} xác nhận`, 'success')
  } catch (e) {
    reviewError.value = e.message
  } finally {
    busy.value = false
  }
}
function openReject() { replyError.value = ''; reviewError.value = ''; rejectSheet.value.open() }
async function reject() {
  if (!reply.value.trim()) {
    replyError.value = 'Nhập lý do từ chối.'
    await nextTick()
    document.getElementById('wd-reply')?.focus()
    return
  }
  busy.value = true
  try {
    w.value = await api.reviewWorkday(w.value.id, 'rejected', reply.value)
    rejectSheet.value.close()
    reply.value = ''
    toast(`Đã gửi lý do cho ${w.value.employee.name}`, 'success')
  } catch (e) {
    replyError.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AppBar :heading="false" title="Phiếu ngày công" :back="back" />
  <main id="main" class="page" :class="{ 'page--with-action': hasBar }">
    <States v-if="loading && !w" kind="loading" :rows="3" />
    <States v-else-if="error && !w" kind="error" :error="error" @retry="run" />

    <template v-else-if="w">
      <section class="card head" aria-labelledby="wd-title">
        <StatusChip :tone="status.tone" :label="status.label" />
        <h1 id="wd-title" class="head__title">{{ w.mine ? periodTitle(w.to) : w.employee.name }}</h1>
        <p v-if="!w.mine" class="meta">{{ [periodTitle(w.to), w.employee.department].filter(Boolean).join(' · ') }}</p>
        <p v-if="w.mine" class="meta num">Từ {{ fmtDate(w.from) }} đến hết {{ fmtDate(w.to) }} · phát hành {{ fmtDate(instantToDate(w.publishedOn)) }}</p>
      </section>

      <!-- Chi tiết ngày nghỉ trước Tổng hợp ở mọi phiếu (24/12/2026, người dùng chốt). -->
      <template v-for="key in sections" :key="key">
        <section v-if="key === 'note' && w.note" class="section" aria-labelledby="note-title">
          <h2 id="note-title" class="section__title">{{ w.mine ? 'Bạn đã báo sai' : 'Nội dung báo sai' }}</h2>
          <div class="text-card">
            <p class="pre">{{ w.note }}</p>
            <p v-if="w.mine && w.status === 'disputed'" class="meta num">Gửi lúc {{ fmtDateTime(w.respondedOn) }} · Phòng Nhân sự sẽ kiểm tra và gửi lại phiếu</p>
            <p v-else-if="w.mine && w.review === 'accepted'" class="meta num">Phòng Nhân sự đã tính lại phiếu lúc {{ fmtDateTime(w.reviewedOn) }}</p>
          </div>
        </section>
        <section v-if="key === 'reply' && w.reply" class="section" aria-labelledby="reply-title">
          <h2 id="reply-title" class="section__title">{{ replyTitle }}</h2>
          <div class="text-card">
            <p class="pre">{{ w.reply }}</p>
            <p class="meta num">Phòng Nhân sự gửi lúc {{ fmtDateTime(w.reviewedOn ?? w.publishedOn) }}</p>
          </div>
        </section>
        <section v-if="key === 'done'" class="section" aria-labelledby="done-title">
          <h2 id="done-title" class="section__title">Đã xác nhận</h2>
          <div class="text-card"><p class="meta num">Xác nhận lúc {{ fmtDateTime(w.respondedOn) }}</p></div>
        </section>
        <template v-if="key === 'det'">
        <section class="section" aria-labelledby="det-title">
          <h2 id="det-title" class="section__title">Chi tiết ngày nghỉ</h2>
          <p v-if="!details.length" class="text-card is-empty">Không có</p>
          <ul v-else class="group days">
            <li v-for="d in details" :key="d.date" class="row">
              <span class="row__body">
                <span class="row__title num">{{ fmtDateShort(d.date) }}</span>
                <span class="row__sub">{{ detailText(d) }}</span>
              </span>
              <span class="num days__n">{{ fmtNumber(d.days) }} ngày</span>
            </li>
          </ul>
        </section>
        </template>
        <template v-if="key === 'sum'">
        <section class="section" aria-labelledby="sum-title">
          <h2 id="sum-title" class="section__title">Tổng hợp</h2>
          <div class="group">
            <dl class="kv kv--nums">
              <template v-for="[k, v] in rows" :key="k">
                <dt>{{ k }}</dt>
                <dd class="num">{{ fmtNumber(v) }}</dd>
              </template>
            </dl>
          </div>
          <p v-if="w.lunchCount" class="meta num chips-meta foot">
            Tiền ăn trưa trừ lương <strong>{{ fmtMoney(w.lunchAmount) }}</strong> ({{ w.lunchCount }} × {{ fmtMoney(w.lunchAmount / w.lunchCount) }})
            <template v-if="w.mine"> · <RouterLink :to="{ name: 'lunch', query: { ky: w.to.slice(0, 7) } }" class="lunch-link">Xem từng ngày</RouterLink></template>
          </p>
        </section>
        </template>
        <template v-if="key === 'slip'">
        <section v-if="w.mine" class="section" aria-labelledby="slip-title">
          <h2 id="slip-title" class="section__title">Phiếu lương</h2>
          <div v-if="slip" class="group">
            <RouterLink :to="{ name: 'payslip', params: { id: slip.id } }" class="row row--has-icon">
              <span class="row__icon" aria-hidden="true"><FileText :size="20" /></span>
              <span class="row__body">
                <span class="row__title">Phiếu lương tháng {{ monthLabel(w.to.slice(0, 7)) }}</span>
                <span class="row__sub num">Gửi email {{ fmtDate(instantToDate(slip.emailedAt)) }}</span>
              </span>
              <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
            </RouterLink>
          </div>
          <p v-else-if="slips.data.value" class="text-card is-empty">Chưa có. Phiếu lương hiện sau khi Phòng Nhân sự gửi email.</p>
        </section>
        </template>
      </template>
    </template>
  </main>

  <div v-if="w?.canRespond" class="action-bar" v-bar-height="'--action-space'">
    <div class="btn-row">
      <button type="button" class="btn btn--secondary" :disabled="busy" @click="noteError = ''; disputeSheet.open()">Báo sai</button>
      <button type="button" class="btn btn--primary" :disabled="busy" @click="confirm">
        <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" /> Xác nhận đúng
      </button>
    </div>
  </div>
  <div v-else-if="w?.canReview" class="action-bar" v-bar-height="'--action-space'">
    <p v-if="reviewError" class="notice notice--error review-error" role="alert"><CircleAlert :size="18" aria-hidden="true" /><span>{{ reviewError }}</span></p>
    <div class="btn-row">
      <button type="button" class="btn btn--secondary" :disabled="busy" @click="openReject">Từ chối</button>
      <button type="button" class="btn btn--primary" :disabled="busy" @click="accept">
        <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" /> Xác nhận
      </button>
    </div>
  </div>

  <BottomSheet ref="disputeSheet" title="Báo sai ngày công">
    <div class="field">
      <label class="field__label" for="wd-note">Chỗ chưa đúng <span class="field__req" aria-hidden="true">*</span></label>
      <textarea id="wd-note" v-model="note" class="textarea" rows="4" maxlength="1000" required :aria-invalid="!!noteError || undefined" aria-describedby="wd-note-err" @input="noteError = ''" />

      <!-- Sai số suất ăn (16/12/2026): điền sẵn đầu câu để Kế toán biết sửa ở Cơm trưa. -->
      <button v-if="w?.lunchCount != null" type="button" class="btn btn--secondary btn--sm quick" @click="noteLunch">Sai số suất ăn</button>
      <span v-if="noteError" id="wd-note-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ noteError }}</span>
    </div>
    <template #footer>
      <button type="button" class="btn btn--primary btn--block" :disabled="busy" @click="sendDispute">
        <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" /> Gửi cho Phòng Nhân sự
      </button>
    </template>
  </BottomSheet>

  <BottomSheet ref="rejectSheet" title="Lý do từ chối?">
    <div class="field">
      <label class="field__label" for="wd-reply">Phản hồi cho {{ w?.employee.name }} <span class="field__req" aria-hidden="true">*</span></label>
      <textarea id="wd-reply" v-model="reply" class="textarea" rows="3" maxlength="500" required :aria-invalid="!!replyError || undefined" :aria-describedby="replyError ? 'wd-reply-err' : undefined" @input="replyError = ''" />
      <span v-if="replyError" id="wd-reply-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ replyError }}</span>
    </div>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--secondary" @click="rejectSheet.close()">Hủy</button>
        <button type="button" class="btn btn--primary" :disabled="busy" @click="reject">
          <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" /> Xác nhận
        </button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
/* Bảng Tổng hợp: giá trị chỉ là số ngắn, nên nhường gần hết bề ngang cho nhãn để mỗi nhãn một dòng ở 360px
   (người dùng 24/12/2026). Chữ phóng to vẫn chuyển một cột như .kv chung. */
.kv--nums { grid-template-columns: minmax(0, 1fr) auto; }
@container page (inline-size < 15em) { .kv--nums { grid-template-columns: 1fr; } }
.review-error { margin-block-end: 12px; }
.lunch-link { color: var(--brand-red-dark); font-weight: 600; }
.quick { justify-self: start; margin-block-start: 4px; }
.card { box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-lg); }
.head { padding: 16px; margin-block-end: 8px; display: grid; gap: 8px; justify-items: start; }
.head__title { font-size: var(--fs-entity); font-weight: 600; text-wrap: balance; line-height: var(--lh-entity); }
.head .meta + .meta { margin-block-start: -6px; }
.text-card { box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-lg); padding: 12px 16px; display: grid; gap: 4px; }
.is-empty { color: var(--text-3); }
.pre { white-space: pre-wrap; }
.foot { padding-block: 8px 0; }
.days { list-style: none; margin: 0; padding: 0; }
.days__n { margin-inline-start: auto; font-weight: 500; white-space: nowrap; }
</style>
