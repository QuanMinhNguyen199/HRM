<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, useId, watch } from 'vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { toast } from '@/stores/session.js'
import { fmtDate, fmtPlainDateTime, nowIso, todayStr } from '@/lib/dates.js'
import { OUTING_KINDS, OUTING_REVIEW, outingInstant, outingLocal, outingNow, outingSeconds, OUTING_LIMIT_SECONDS, personalOutingTime } from '@/lib/outings.js'
import { classifyDay } from '@/lib/attendance.js'
import OutingTimer from '@/components/OutingTimer.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import Segmented from '@/components/Segmented.vue'
import { ChevronRight } from '@/lib/icons.js'
import States from '@/components/States.vue'

const props = defineProps({ compact: Boolean, manage: Boolean, attendance: { type: Object, default: null } })
const emit = defineEmits(['attendance'])
const uid = useId()
const { data, error, loading, run } = useAsync(() => api.listOutings(props.manage))
watch(() => props.manage, () => { data.value = null; run() })
const tick = ref(nowIso())
const serverOffset = ref(0)
watch(data, (value) => {
  if (value?.now) serverOffset.value = outingInstant(value.now).epochMilliseconds - outingInstant(nowIso()).epochMilliseconds
})
let timer
function refresh() { tick.value = nowIso(); if (document.visibilityState === 'visible') run() }
onMounted(() => {
  timer = setInterval(() => { if (document.visibilityState === 'visible' && rows.value.some((r) => !r.end)) tick.value = nowIso() }, 1000)
  document.addEventListener('visibilitychange', refresh)
  window.addEventListener('online', refresh)
})
onUnmounted(() => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); window.removeEventListener('online', refresh) })
const rows = computed(() => data.value?.rows ?? [])
const active = computed(() => rows.value.find((r) => !r.end))
const filter = ref('pending')
// Lịch sử (16/12/2026): nhóm lưu trữ, mở bằng link "Lịch sử" cạnh tiêu đề nhóm thay vì mục thứ ba của thanh chọn.
const filters = [{ value: 'pending', label: 'Cần xem xét' }, { value: 'active', label: 'Đang ra ngoài' }]
const canReview = (r) => !!r.proposal || (!!r.end && ['pending', 'recorded'].includes(r.review))
const emptyManager = computed(() => ({
  pending: 'Không có lượt cần xem xét', active: 'Không có nhân viên đang ra ngoài', history: 'Chưa có lượt nào được duyệt',
}[filter.value]))
const visible = computed(() => {
  if (props.compact) return []
  if (!props.manage) return rows.value.filter((r) => r.end)
  return rows.value.filter((r) => {
    if (filter.value === 'active') return !r.end
    if (filter.value === 'pending') return r.proposal || (r.end && ['pending', 'recorded', 'rejected'].includes(r.review))
    return r.end && r.review === 'approved' && !r.proposal
  })
})
const groups = computed(() => {
  const map = new Map()
  for (const r of visible.value) {
    const day = outingLocal(r.start).slice(0, 10)
    if (!map.has(day)) map.set(day, [])
    map.get(day).push(r)
  }
  return [...map].map(([date, items]) => ({ date, items }))
})
const clockNow = computed(() => new Date(outingInstant(tick.value).epochMilliseconds + serverOffset.value).toISOString())
let lastAttendance = ''
watch([data, tick, () => props.attendance?.in, () => props.attendance?.out], () => {
  const day = props.attendance
  if (!props.compact || !data.value || !day?.requiredOut) return
  const makeup = personalOutingTime(day.date, day.in, day.out, rows.value, clockNow.value)
  const signature = `${day.date}/${day.in}/${day.out}/${makeup.minutes}`
  if (signature === lastAttendance) return
  lastAttendance = signature
  emit('attendance', classifyDay({ ...day, personalOutingMinutes: makeup.minutes, personalOutingSeconds: makeup.seconds }, {}, todayStr()))
}, { immediate: true })
const missing = (r) => !r.end && (outingLocal(r.start).slice(0, 10) < todayStr() || outingNow().slice(11, 16) >= '18:30')
const range = (r) => {
  const start = outingLocal(r.start), end = outingLocal(r.end)
  return `${start.slice(11, 16)}${end ? ` – ${start.slice(0, 10) === end.slice(0, 10) ? end.slice(11, 16) : `${end.slice(11, 16)}, ${fmtDate(end.slice(0, 10))}`}` : ' · chưa có giờ quay lại'}`
}
const label = (r) => r.proposal ? 'Đề nghị sửa · chờ xác nhận' : OUTING_REVIEW[r.review]
const sheet = ref(null)
const mode = ref('start'), target = ref(null), busy = ref(false), formError = ref('')
const returnError = ref('')
const form = reactive({ kind: 'personal', detail: '', start: '', end: '', reason: '', decision: 'approved', note: '' })
const titles = { start: 'Ra ngoài', manual: 'Bổ sung lượt ra ngoài', edit: 'Bổ sung hoặc sửa giờ', finish: 'Giải trình vượt thời gian', review: 'Xác nhận lượt ra ngoài' }
const isTimes = computed(() => mode.value === 'manual' || mode.value === 'edit')
const isReview = computed(() => mode.value === 'review')
function open(which, r = null) {
  target.value = r; mode.value = which; formError.value = ''
  const source = r?.proposal ?? r
  Object.assign(form, { kind: source?.kind ?? 'personal', detail: source?.detail ?? '',
    start: source ? outingLocal(source.start) : `${todayStr()}T08:00`, end: source?.end ? outingLocal(source.end) : outingNow(),
    reason: '', decision: 'approved', note: '' })
  sheet.value.open()
}
async function finishCurrent() {
  if (busy.value || !active.value) return
  busy.value = true; returnError.value = ''
  try {
    // Stop first: time spent typing an explanation must not extend the outing.
    const row = await api.finishOuting(active.value.id, '')
    await run()
    if (row.kind === 'personal' && outingSeconds(row, clockNow.value) > OUTING_LIMIT_SECONDS) open('finish', row)
    else toast('Đã ghi nhận giờ quay lại', 'success')
  } catch (e) { returnError.value = e.message }
  finally { busy.value = false }
}
const submitLabel = computed(() => busy.value ? 'Đang lưu…' : isReview.value ? (form.decision === 'approved' ? 'Xác nhận thông tin' : 'Gửi lý do chưa xác nhận') : isTimes.value ? 'Gửi quản lý xác nhận' : mode.value === 'finish' ? 'Gửi giải trình' : 'Bắt đầu ra ngoài')
async function submit() {
  if (busy.value) return
  busy.value = true; formError.value = ''
  try {
    if (isReview.value) await api.reviewOuting(target.value.id, form.decision, form.note, target.value.modified)
    else if (mode.value === 'start') await api.startOuting({ kind: form.kind, detail: form.detail })
    else if (mode.value === 'finish') await api.finishOuting(target.value.id, form.reason)
    else await api.proposeOuting({ kind: form.kind, detail: form.detail, start: form.start, end: form.end, reason: form.reason }, target.value?.id)
    sheet.value.close()
    toast(isReview.value ? 'Đã lưu kết quả xác nhận' : isTimes.value ? 'Đã gửi thông tin để quản lý xác nhận' : mode.value === 'start' ? 'Đã ghi nhận giờ ra ngoài' : 'Đã gửi giải trình', 'success')
    await run()
  } catch (e) { formError.value = e.message }
  finally { busy.value = false }
}
</script>

<template>
  <section class="section outing" :aria-label="compact ? undefined : manage ? 'Lượt ra ngoài của nhân viên' : 'Lịch sử ra ngoài'" :aria-labelledby="compact ? `${uid}-title` : undefined">
    <div v-if="compact" class="section__head">
      <h2 :id="`${uid}-title`" class="section__title">{{ manage ? 'Theo dõi ra ngoài' : 'Ra ngoài' }}</h2>
      <RouterLink v-if="compact" :to="{ name: 'outings' }" class="section__link">Lịch sử</RouterLink>
    </div>
    <States v-if="loading && !data" kind="loading" :rows="1" />
    <div v-else-if="error" class="notice notice--warn" role="alert">
      <p>{{ error.message }}</p><button type="button" class="btn btn--ghost" :disabled="loading" @click="run">Thử lại</button>
    </div>
    <template v-if="data">
      <template v-if="manage">
        <Segmented v-model="filter" :options="filters" legend="Nhóm lượt ra ngoài" class="outing__filters" />
        <div class="section__head">
          <h2 class="section__title">{{ filter === 'history' ? 'Lịch sử' : filter === 'active' ? 'Đang ra ngoài' : 'Cần xem xét' }}</h2>
          <button v-if="filter !== 'history'" type="button" class="section__link" @click="filter = 'history'">
            Lịch sử<ChevronRight :size="16" aria-hidden="true" />
          </button>
        </div>
      </template>

      <p v-if="!compact && !active && !manage" class="meta outing__limit">Việc riêng · Tối đa 20 phút mỗi lượt</p>
      <div v-if="!manage && (compact || active)" class="group outing__current">
        <template v-if="active">
          <p class="outing__eyeline">{{ missing(active) ? 'Chưa ghi nhận giờ quay lại' : 'Đang ra ngoài' }} · {{ OUTING_KINDS[active.kind] }}</p>
          <p class="outing__detail">{{ active.detail }}</p>
          <OutingTimer :row="active" :now="clockNow" />
          <p class="meta num">Từ {{ fmtPlainDateTime(outingLocal(active.start)) }}</p>
          <p v-if="missing(active)" class="notice notice--warn">Nếu bạn đã về trước đó, hãy bổ sung giờ thực tế để quản lý xác nhận.</p>
          <p v-if="active.proposal" class="notice notice--info">Giờ bạn bổ sung đang chờ xác nhận. Bản ghi gốc được giữ lại.</p>
          <div v-else class="outing__actions">
            <button type="button" class="btn btn--secondary" :disabled="busy" @click="finishCurrent">{{ busy ? 'Đang lưu…' : 'Đã quay lại' }}</button>
            <button type="button" class="btn btn--ghost" :disabled="busy" @click="open('edit', active)">{{ compact ? 'Bổ sung giờ' : 'Đề nghị sửa' }}</button>
          </div>
        </template>
        <template v-else>
          <div class="outing__idle">
            <div><p class="outing__detail">Việc riêng</p><p class="meta">Tối đa 20 phút</p></div>
            <button type="button" class="btn btn--secondary" :disabled="busy" @click="open('start')">Ra ngoài</button>
          </div>
          <button type="button" class="btn btn--ghost outing__supplement" :disabled="busy" @click="open('manual')">Bổ sung giờ</button>
        </template>
        <p v-if="returnError" class="field__error" role="alert">{{ returnError }}</p>
      </div>

      <template v-if="!compact">
        <p v-if="manage && !visible.length" class="outing__empty meta" role="status">{{ emptyManager }}</p>
        <States v-else-if="!visible.length" kind="empty" title="Chưa có lượt ra ngoài đã hoàn tất" text="Các lượt đã ghi nhận giờ quay lại sẽ hiện ở đây." />
        <section v-for="g in groups" :key="g.date" class="outing__day" :aria-label="fmtDate(g.date)">
          <h2 class="outing__date num">{{ fmtDate(g.date) }}</h2>
          <div class="group">
            <article v-for="r in g.items" :key="r.id" class="outing__row" :class="{ 'outing__row--manage': manage }">
              <template v-if="manage">
                <p class="outing__person">{{ r.employee.name }}</p>
                <p class="meta">{{ [r.employee.department, OUTING_KINDS[r.kind]].filter(Boolean).join(' · ') }}</p>
                <p v-if="r.proposal || r.review === 'rejected'" class="meta">{{ label(r) }}</p>
              </template>
              <div v-else class="outing__row-head"><p class="outing__detail">{{ OUTING_KINDS[r.kind] }}</p><span class="meta">{{ !r.end ? 'Đang ra ngoài' : label(r) }}</span></div>
              <p>{{ r.detail }}</p>
              <p class="meta num">{{ range(r) }}</p>
              <OutingTimer :row="r" :now="clockNow" :dense="manage" />
              <p v-if="r.reason" class="meta outing__text">Giải trình: {{ r.reason }}</p>
              <p v-if="r.reviewNote" class="meta outing__text">Phản hồi: {{ r.reviewNote }}</p>
              <p v-if="r.reviewedBy" class="meta">Người xác nhận: {{ r.reviewedBy }}</p>
              <p v-if="r.proposal" class="notice notice--info">{{ label(r) }}<br />Giờ đề nghị: {{ fmtPlainDateTime(outingLocal(r.proposal.start)) }} → {{ fmtPlainDateTime(outingLocal(r.proposal.end)) }}<br />{{ r.proposal.reason }}</p>
              <button v-if="!manage && !r.proposal" type="button" class="btn btn--ghost" @click="open('edit', r)">Đề nghị sửa</button>
              <button v-if="manage && canReview(r)" type="button" class="btn btn--secondary outing__review" :aria-label="`Xem và duyệt lượt ra ngoài của ${r.employee.name}`" @click="open('review', r)">Xem và duyệt</button>
            </article>
          </div>
        </section>
      </template>
    </template>

    <BottomSheet ref="sheet" :title="titles[mode]" :dismissible="!busy">
      <form :id="`${uid}-form`" class="outing__form" @submit.prevent="submit">
        <template v-if="isReview">
          <p class="lead">{{ target.employee.name }}</p>
          <p v-if="target.proposal" class="notice notice--info">Thông tin gốc: {{ OUTING_KINDS[target.kind] }} · {{ target.detail }}<br />{{ range(target) }}. Thông tin bên dưới là đề nghị sửa.</p>
          <p>{{ OUTING_KINDS[(target.proposal ?? target).kind] }} · {{ (target.proposal ?? target).detail }}</p>
          <p class="meta num">{{ target.proposal ? `${fmtPlainDateTime(outingLocal(target.proposal.start))} → ${fmtPlainDateTime(outingLocal(target.proposal.end))}` : range(target) }}</p>
          <p v-if="target.proposal || target.reason" class="outing__text">Lý do: {{ target.proposal?.reason ?? target.reason }}</p>
          <div class="field"><label class="field__label" :for="`${uid}-decision`">Kết quả</label><select :id="`${uid}-decision`" v-model="form.decision" class="select" autofocus><option value="approved">Xác nhận thông tin</option><option value="rejected">Chưa xác nhận, cần kiểm tra lại</option></select></div>
          <div class="field"><label class="field__label" :for="`${uid}-note`">{{ form.decision === 'rejected' ? 'Lý do chưa xác nhận' : 'Ghi chú (không bắt buộc)' }}</label><textarea :id="`${uid}-note`" v-model="form.note" class="textarea" rows="3" maxlength="500" :required="form.decision === 'rejected'" /></div>
        </template>
        <template v-else-if="mode === 'finish'">
          <p class="meta">Đã chốt giờ quay lại. Vui lòng bổ sung lý do vượt 20 phút.</p>
          <OutingTimer :row="target" :now="clockNow" />
          <p>{{ target.detail }}</p>
          <div class="field"><label class="field__label" :for="`${uid}-reason`">Lý do vượt thời gian</label><textarea :id="`${uid}-reason`" v-model="form.reason" class="textarea" rows="3" maxlength="500" required /></div>
        </template>
        <template v-else>
          <fieldset class="outing__purpose"><legend class="field__label">Mục đích</legend>
            <label v-for="(text, kind) in OUTING_KINDS" :key="kind" class="outing__choice"><input v-model="form.kind" type="radio" :name="`${uid}-kind`" :value="kind" class="radio-dot" />{{ text }}</label>
          </fieldset>
          <p class="field__hint">{{ form.kind === 'personal' ? 'Mốc tham khảo 20 phút mỗi lượt; vượt mốc sẽ chuyển quản lý xem xét.' : 'Lượt đi việc công ty sẽ được quản lý xác nhận sau khi quay lại.' }}</p>
          <div class="field"><label class="field__label" :for="`${uid}-detail`">{{ form.kind === 'personal' ? 'Nội dung ngắn' : 'Nội dung hoặc địa điểm làm việc' }}</label><textarea :id="`${uid}-detail`" v-model="form.detail" class="textarea" rows="2" required maxlength="500" :aria-describedby="`${uid}-detail-hint`" /><span :id="`${uid}-detail-hint`" class="field__hint">{{ form.kind === 'personal' ? 'Không cần ghi thông tin cá nhân nhạy cảm.' : 'Nếu đã đăng ký công tác, ghi thông tin để quản lý đối chiếu.' }}</span></div>
          <template v-if="isTimes">
            <div class="field"><label class="field__label" :for="`${uid}-start`">Giờ ra thực tế (giờ Việt Nam)</label><input :id="`${uid}-start`" v-model="form.start" class="input" type="datetime-local" :max="outingNow()" required /></div>
            <div class="field"><label class="field__label" :for="`${uid}-end`">Giờ quay lại thực tế (giờ Việt Nam)</label><input :id="`${uid}-end`" v-model="form.end" class="input" type="datetime-local" :min="form.start" :max="outingNow()" required /></div>
            <div class="field"><label class="field__label" :for="`${uid}-reason`">Lý do bổ sung hoặc sửa</label><textarea :id="`${uid}-reason`" v-model="form.reason" class="textarea" rows="3" required maxlength="500" /></div>
            <p class="field__hint">Chỉ bổ sung hoặc sửa trong 31 ngày gần nhất. Thông tin cần quản lý xác nhận.</p>
          </template>
        </template>
        <p v-if="formError" class="field__error" role="alert">{{ formError }}</p>
      </form>
      <template #footer><button type="submit" :form="`${uid}-form`" class="btn btn--primary btn--block" :disabled="busy">{{ submitLabel }}</button></template>
    </BottomSheet>
  </section>
</template>

<style scoped>
.outing { min-inline-size: 0; }
.outing__current, .outing__row { padding: 16px; }
.outing__current { display: grid; gap: 10px; }
.outing__eyeline, .outing__detail, .outing__person { font-weight: 600; }
.outing__actions { display: flex; flex-wrap: wrap; gap: 4px 8px; }
.outing__idle { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
.outing__supplement { justify-self: start; margin-inline-start: -12px; }
.outing__limit { margin-block-end: 16px; }
.outing__filters { margin-block-end: 8px; }
.outing__empty { padding: 28px 12px; text-align: center; }
.outing__row--manage { gap: 6px; }
.outing__review { justify-self: end; margin-block-start: 4px; }
.outing__day { margin-block-start: 20px; }
.outing__date { font-size: var(--fs-group); margin-block-end: 8px; padding-inline: 4px; }
.outing__row { display: grid; gap: 8px; overflow-wrap: anywhere; }
.outing__row + .outing__row { border-block-start: 1px solid var(--hairline); }
.outing__row-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; }
.outing__text { white-space: pre-wrap; overflow-wrap: anywhere; }
.outing__form { display: grid; gap: 18px; }
.outing__purpose { border: 0; padding: 0; margin: 0; min-inline-size: 0; }
.outing__choice { display: flex; align-items: center; gap: 10px; min-block-size: var(--target-size); cursor: pointer; }
.outing__form input { min-inline-size: 0; max-inline-size: 100%; }
</style>
