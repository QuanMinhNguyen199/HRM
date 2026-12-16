<script setup>
// Phiếu xác nhận ngày công của một kỳ lương (15/12/2026). Bố cục theo email "Thông báo ngày công và ngày nghỉ" của
// Phòng Tài chính – Kế toán: bảng tổng hợp, chi tiết ngày nghỉ, chi tiết công. Nhân viên xác nhận đúng hoặc báo sai
// (bắt buộc ghi chú). Kế toán mở phiếu của người khác để đọc nội dung báo sai và tổng hợp lại sau khi sửa dữ liệu.
import { computed, nextTick, ref, watch } from 'vue'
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
// Phiếu lương cùng kỳ (gộp theo kỳ lương, 15/12/2026): chỉ người có phiếu xem, hiện khi Frappe đã gửi email phiếu.
const slips = useAsync(() => api.listPayslips().catch(() => []), { immediate: false })
const slip = computed(() => (w.value?.mine ? (slips.data.value ?? []).find((s) => s.to.slice(0, 7) === w.value.to.slice(0, 7)) : null))
watch(() => w.value?.mine, (m) => m && slips.run())
const back = computed(() => (w.value && !w.value.mine ? { name: 'manage-workdays', query: { ky: w.value.to.slice(0, 7) } } : { name: 'pay' }))
const status = computed(() => WD_STATUS[w.value?.status] ?? WD_STATUS.pending)
const hasBar = computed(() => w.value?.canRespond || (w.value?.canRecompute && w.value.status === 'disputed'))

// Bảng tổng hợp: cùng thứ tự với email của Kế toán, thêm dòng Nghỉ không lương.
const rows = computed(() => {
  const x = w.value
  if (!x) return []
  return [
    ['Tổng ngày công trong kỳ', x.standard],
    ['Ngày công đi làm thực tế', x.worked],
    ['Tổng ngày nghỉ', x.leave],
    ['Nghỉ có phép', x.paidLeave],
    ['Nghỉ không lương', x.unpaidLeave],
    ['Nghỉ không phép', x.absent],
    ['Nghỉ tạm ứng', x.advance],
    // Cơm trưa (15/12/2026): số suất của kỳ, tiền trừ lương in ở dòng dưới bảng.
    ['Suất ăn trưa', x.lunchCount ?? 0],
  ]
})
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
    noteError.value = 'Ghi rõ ngày hoặc số nào chưa đúng để Kế toán kiểm tra.'
    await nextTick()
    document.getElementById('wd-note')?.focus()
    return
  }
  busy.value = true
  try {
    w.value = await api.respondWorkday(w.value.id, 'disputed', note.value)
    disputeSheet.value.close()
    note.value = ''
    toast('Đã gửi báo sai cho Kế toán', 'success')
  } catch (e) {
    noteError.value = e.message
  } finally {
    busy.value = false
  }
}

// ----- Tổng hợp lại (Kế toán, sau khi sửa dữ liệu cho người báo sai) -----
const recomputeSheet = ref(null)
async function recompute() {
  busy.value = true
  try {
    await api.publishWorkdays(w.value.to.slice(0, 7), w.value.employee.id)
    recomputeSheet.value.close()
    await run()
    toast('Đã tổng hợp lại, phiếu về Chờ xác nhận', 'success')
  } catch (e) {
    recomputeSheet.value.close()
    toast(e.message, 'error')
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
        <p class="meta num">Từ {{ fmtDate(w.from) }} đến hết {{ fmtDate(w.to) }} · có từ {{ fmtDate(instantToDate(w.publishedOn)) }}</p>
      </section>

      <section class="section" aria-labelledby="sum-title">
        <h2 id="sum-title" class="section__title">Tổng hợp</h2>
        <div class="group">
          <dl class="kv">
            <template v-for="[k, v] in rows" :key="k">
              <dt>{{ k }}</dt>
              <dd class="num">{{ fmtNumber(v) }}</dd>
            </template>
          </dl>
        </div>
        <p class="meta num chips-meta foot">Chi tiết công: <strong>{{ fmtNumber(w.worked) }}/{{ fmtNumber(w.standard) }}</strong><template v-if="w.lunchCount"> · Tiền ăn trưa trừ lương: <strong>{{ fmtMoney(w.lunchAmount) }}</strong> ({{ w.lunchCount }} × {{ fmtMoney(w.lunchAmount / w.lunchCount) }})<template v-if="w.mine"> · <RouterLink :to="{ name: 'lunch', query: { ky: w.to.slice(0, 7) } }" class="lunch-link">Xem từng ngày</RouterLink></template></template></p>
      </section>

      <section class="section" aria-labelledby="det-title">
        <h2 id="det-title" class="section__title">Chi tiết ngày nghỉ</h2>
        <p v-if="!w.details.length" class="text-card is-empty">Không có</p>
        <ul v-else class="group days">
          <li v-for="d in w.details" :key="d.date" class="row">
            <span class="row__body">
              <span class="row__title num">{{ fmtDateShort(d.date) }}</span>
              <span class="row__sub">{{ detailText(d) }}</span>
            </span>
            <span class="num days__n">{{ fmtNumber(d.days) }} ngày</span>
          </li>
        </ul>
      </section>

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
        <p v-else-if="slips.data.value" class="text-card is-empty">Chưa có. Phiếu lương hiện ở đây sau khi Phòng Nhân sự gửi email phiếu lương.</p>
      </section>

      <section v-if="w.status !== 'pending'" class="section" aria-labelledby="resp-title">
        <h2 id="resp-title" class="section__title">{{ w.status === 'disputed' ? (w.mine ? 'Bạn đã báo sai' : 'Nội dung báo sai') : 'Đã xác nhận' }}</h2>
        <div class="text-card">
          <p v-if="w.note" class="pre">{{ w.note }}</p>
          <p class="meta num">{{ w.status === 'disputed' ? 'Gửi' : 'Xác nhận' }} lúc {{ fmtDateTime(w.respondedOn) }}<template v-if="w.status === 'disputed' && w.mine"> · Kế toán sẽ kiểm tra và gửi lại phiếu</template></p>
        </div>
      </section>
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
  <div v-else-if="w?.canRecompute && w.status === 'disputed'" class="action-bar" v-bar-height="'--action-space'">
    <button type="button" class="btn btn--primary btn--block" @click="recomputeSheet.open()">Tổng hợp lại</button>
  </div>

  <BottomSheet ref="disputeSheet" title="Báo sai ngày công">
    <div class="field">
      <label class="field__label" for="wd-note">Chỗ chưa đúng <span class="field__req" aria-hidden="true">*</span></label>
      <textarea id="wd-note" v-model="note" class="textarea" rows="4" maxlength="1000" required :aria-invalid="!!noteError || undefined" aria-describedby="wd-note-hint wd-note-err" @input="noteError = ''" />
      <span id="wd-note-hint" class="field__hint">Ví dụ: ngày 05/11 có đi làm nhưng ghi nghỉ không phép.</span>
      <!-- Sai số suất ăn (16/12/2026): điền sẵn đầu câu để Kế toán biết sửa ở Cơm trưa. -->
      <button v-if="w?.lunchCount != null" type="button" class="btn btn--secondary btn--sm quick" @click="noteLunch">Sai số suất ăn</button>
      <span v-if="noteError" id="wd-note-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ noteError }}</span>
    </div>
    <template #footer>
      <button type="button" class="btn btn--primary btn--block" :disabled="busy" @click="sendDispute">
        <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" /> Gửi cho Kế toán
      </button>
    </template>
  </BottomSheet>

  <BottomSheet ref="recomputeSheet" title="Tổng hợp lại phiếu này?">
    <p class="lead">Số liệu tính lại từ bảng công hiện tại. Phiếu về Chờ xác nhận và {{ w?.employee.name }} nhận thông báo để xác nhận lại.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--secondary" autofocus @click="recomputeSheet.close()">Để sau</button>
        <button type="button" class="btn btn--primary" :disabled="busy" @click="recompute">
          <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" /> Tổng hợp lại
        </button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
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
