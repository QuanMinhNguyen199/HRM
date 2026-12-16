<script setup>
// Ra ngoài của nhân viên, cho trưởng bộ phận và Ban Giám đốc (người dùng chốt 16/12/2026):
// - Chỉ xác nhận lượt nhân viên báo là việc công ty. Chọn nhiều hoặc chọn tất cả rồi xác nhận một lần, như Duyệt đơn.
//   Muốn trả lại một lượt thì mở lượt đó và ghi lý do.
// - Lượt việc riêng quá 20 phút chỉ hiện để nắm (kèm lý do), không cần bấm: giờ bù đã cộng vào mốc đủ công.
// - Lịch sử: lượt việc công ty đã xác nhận.
import { computed, ref, useId } from 'vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { toast } from '@/stores/session.js'
import { fmtDate, fmtDateShort, todayStr, pd } from '@/lib/dates.js'
import { OUTING_KINDS, outingLocal, outingNeedsReview } from '@/lib/outings.js'
import BottomSheet from '@/components/BottomSheet.vue'
import States from '@/components/States.vue'
import { ChevronRight, CircleCheck, LoaderCircle } from '@/lib/icons.js'

const uid = useId()
const { data, error, loading, run } = useAsync(() => api.listOutings(true))
const view = ref('pending')

const rows = computed(() => (data.value?.rows ?? []).filter((r) => r.end))
const toConfirm = computed(() => rows.value.filter(outingNeedsReview))
// Việc riêng quá 20 phút trong 7 ngày gần nhất: chỉ để nắm.
const weekAgo = computed(() => pd(todayStr()).subtract({ days: 7 }).toString())
const overList = computed(() => rows.value.filter((r) => r.kind === 'personal' && r.over > 0 && !r.proposal
  && outingLocal(r.start).slice(0, 10) >= weekAgo.value))
const history = computed(() => rows.value.filter((r) => r.kind === 'business' && r.review === 'approved' && !r.proposal))

const day = (r) => outingLocal(r.start).slice(0, 10)
const range = (r) => `${outingLocal(r.start).slice(11, 16)} – ${outingLocal(r.end).slice(11, 16)}`
const when = (r) => `${fmtDateShort(day(r))} · ${range(r)} · ${r.minutes} phút`
const detail = (r) => (r.proposal ?? r).detail

// Chọn nhiều. Danh sách tải lại thì bỏ chọn lượt không còn chờ.
const selected = ref([])
const selectedRows = computed(() => toConfirm.value.filter((r) => selected.value.includes(r.id)))
const allSelected = computed(() => toConfirm.value.length > 0 && selectedRows.value.length === toConfirm.value.length)
const someSelected = computed(() => selectedRows.value.length > 0 && !allSelected.value)
const toggleAll = () => { selected.value = allSelected.value ? [] : toConfirm.value.map((r) => r.id) }
const bulkBar = computed(() => view.value === 'pending' && selectedRows.value.length > 0)
const bulkBusy = ref(false)
async function confirmSelected() {
  if (bulkBusy.value) return
  bulkBusy.value = true
  try {
    const total = selectedRows.value.length
    const res = await api.reviewOutings(selectedRows.value.map((r) => ({ id: r.id, modified: r.modified })), 'approved')
    selected.value = res.failed.map((f) => f.id)
    if (res.failed.length) toast(`Đã xác nhận ${total - res.failed.length} lượt. ${res.failed.length} lượt chưa xử lý được: ${res.failed[0].error}`, 'error')
    else toast(`Đã xác nhận ${total} lượt`, 'success')
    await run()
    selected.value = selected.value.filter((id) => toConfirm.value.some((r) => r.id === id))
  } catch (e) { toast(e.message, 'error') }
  finally { bulkBusy.value = false }
}

// Xem một lượt: xác nhận hoặc trả lại kèm lý do.
const sheet = ref(null)
const target = ref(null), decision = ref('approved'), note = ref(''), busy = ref(false), formError = ref('')
function open(r) {
  target.value = r; decision.value = 'approved'; note.value = ''; formError.value = ''
  sheet.value.open()
}
async function submit() {
  if (busy.value) return
  busy.value = true; formError.value = ''
  try {
    await api.reviewOuting(target.value.id, decision.value, note.value, target.value.modified)
    sheet.value.close()
    selected.value = selected.value.filter((id) => id !== target.value.id)
    toast(decision.value === 'approved' ? 'Đã xác nhận' : 'Đã gửi lý do cho nhân viên', 'success')
    await run()
  } catch (e) { formError.value = e.message }
  finally { busy.value = false }
}
</script>

<template>
  <div class="review" :class="{ 'review--with-action': bulkBar }">
    <States v-if="loading && !data" kind="loading" :rows="3" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
    <template v-else-if="data">
      <template v-if="view === 'pending'">
        <section class="section" :aria-labelledby="`${uid}-confirm`">
          <div class="section__head">
            <h2 :id="`${uid}-confirm`" class="section__title">Cần xác nhận</h2>
            <button type="button" class="section__link" @click="view = 'history'">Lịch sử<ChevronRight :size="16" aria-hidden="true" /></button>
          </div>
          <div v-if="!toConfirm.length" class="group review__empty">
            <p class="review__calm"><CircleCheck :size="20" aria-hidden="true" />Không có lượt nào cần xác nhận</p>
          </div>
          <template v-else>
            <div class="sel-head">
              <span v-if="selectedRows.length" class="meta num sel-count">Đã chọn {{ selectedRows.length }} lượt</span>
              <label class="sel-check">
                <input type="checkbox" :checked="allSelected" :indeterminate.prop="someSelected" @change="toggleAll" />
                <span>Chọn tất cả</span>
              </label>
            </div>
            <div class="group">
              <div v-for="r in toConfirm" :key="r.id" class="sel-row">
                <label class="sel-row__check">
                  <input v-model="selected" type="checkbox" :value="r.id" :aria-label="`Chọn lượt ${range(r)} ngày ${fmtDate(day(r))} của ${r.employee.name}`" />
                </label>
                <button type="button" class="item sel-row__item review__item" @click="open(r)">
                  <span class="item__title">{{ r.employee.name }}</span>
                  <ChevronRight :size="20" class="row__chev item__end" aria-hidden="true" />
                  <span class="item__line num">{{ when(r) }}</span>
                  <span v-if="detail(r)" class="item__line review__text">{{ detail(r) }}</span>
                </button>
              </div>
            </div>
          </template>
        </section>

        <section v-if="overList.length" class="section" :aria-labelledby="`${uid}-over`">
          <div class="section__head"><h2 :id="`${uid}-over`" class="section__title">Việc riêng quá 20 phút</h2></div>

          <div class="group review__list">
            <article v-for="r in overList" :key="r.id" class="review__info">
              <p class="review__name">{{ r.employee.name }}</p>
              <p class="meta num">{{ when(r) }} · <span class="review__over">quá {{ r.over }} phút</span></p>
              <p class="meta review__text">{{ r.reason ? `Lý do: ${r.reason}` : 'Chưa ghi lý do' }}</p>
            </article>
          </div>
        </section>
      </template>

      <section v-else class="section" :aria-labelledby="`${uid}-history`">
        <div class="section__head">
          <h2 :id="`${uid}-history`" class="section__title">Lịch sử</h2>
          <button type="button" class="section__link" @click="view = 'pending'">Cần xác nhận<ChevronRight :size="16" aria-hidden="true" /></button>
        </div>
        <div v-if="!history.length" class="group review__empty"><p class="meta">Chưa có lượt nào được xác nhận</p></div>
        <div v-else class="group review__list">
          <article v-for="r in history" :key="r.id" class="review__info">
            <p class="review__name">{{ r.employee.name }}</p>
            <p class="meta num">{{ when(r) }}</p>
            <p v-if="r.detail" class="review__text">{{ r.detail }}</p>
            <p v-if="r.reviewedBy" class="meta">Xác nhận bởi {{ r.reviewedBy }}</p>
          </article>
        </div>
      </section>
    </template>

    <!-- Xác nhận nhiều lượt: chỉ hiện khi đã chọn ít nhất một lượt. -->
    <div v-if="bulkBar" class="action-bar" v-bar-height="'--action-space'">
      <button type="button" class="btn btn--primary btn--block" :disabled="bulkBusy" @click="confirmSelected">
        <LoaderCircle v-if="bulkBusy" :size="18" class="spin" aria-hidden="true" />Xác nhận {{ selectedRows.length }} lượt
      </button>
    </div>

    <BottomSheet ref="sheet" title="Lượt báo việc công ty" :dismissible="!busy">
      <form v-if="target" :id="`${uid}-form`" class="review__form" @submit.prevent="submit">
        <div class="review__facts">
          <p class="lead">{{ target.employee.name }}</p>
          <p class="num">{{ fmtDate(day(target)) }} · {{ range(target) }} · {{ target.minutes }} phút</p>
        </div>
        <p>{{ OUTING_KINDS.business }}<template v-if="detail(target)"> · {{ detail(target) }}</template></p>
        <p v-if="(target.proposal ?? target).reason" class="review__text">Lý do: {{ (target.proposal ?? target).reason }}</p>
        <div class="field"><label class="field__label" :for="`${uid}-decision`">Kết quả</label>
          <select :id="`${uid}-decision`" v-model="decision" class="select"><option value="approved">Xác nhận</option><option value="rejected">Chưa xác nhận</option></select>
        </div>
        <div v-if="decision === 'rejected'" class="field"><label class="field__label" :for="`${uid}-note`">Lý do</label>
          <textarea :id="`${uid}-note`" v-model="note" class="textarea" rows="3" maxlength="500" required />

        </div>
        <p v-if="formError" class="field__error" role="alert">{{ formError }}</p>
      </form>
      <template #footer><button type="submit" :form="`${uid}-form`" class="btn btn--primary btn--block" :disabled="busy">{{ busy ? 'Đang lưu…' : decision === 'approved' ? 'Xác nhận' : 'Gửi lý do' }}</button></template>
    </BottomSheet>
  </div>
</template>

<style scoped>
.review--with-action { padding-block-end: calc(var(--action-space, calc(72px + var(--safe-bottom))) + 8px); }
.review__item { inline-size: 100%; text-align: start; background: none; border: 0; font: inherit; color: inherit; cursor: pointer; }
.review__text { white-space: pre-wrap; overflow-wrap: anywhere; }
.review__empty, .review__list { padding: 16px; }
.review__list { display: grid; gap: 12px; }
.review__info { display: grid; gap: 4px; }
.review__info + .review__info { border-block-start: 1px solid var(--hairline); padding-block-start: 12px; }
.review__name { font-weight: 600; }
.review__calm { display: flex; align-items: center; gap: 8px; color: var(--text-2); }
.review__calm svg { flex: none; color: var(--approved-text, var(--text-2)); }
.review__over { color: var(--warning-text); font-weight: 600; }
.review__note { margin-block-end: 8px; padding-inline: 4px; }
.review__form { display: grid; gap: 18px; }
.review__facts { display: grid; gap: 6px; }
</style>
