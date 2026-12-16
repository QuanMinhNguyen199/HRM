<script setup>
// Ra ngoài của nhân viên (16/12/2026): lượt lấy từ máy quét mặt (quét khi ra và khi quay lại giữa giờ), không tự bấm.
// Giờ theo máy, không sửa trong app. Mỗi lượt có tối đa một nút, chỉ trong ngày ra ngoài:
// - Việc công ty: ghi họp gì, ở đâu; trưởng bộ phận xác nhận xong thì lượt không bị cộng giờ bù.
// - Ghi lý do: lượt việc riêng quá 20 phút; trưởng bộ phận chỉ xem để nắm. Trong sheet vẫn chuyển sang Việc công ty được.
// Qua ngày thì chỉ xem (người dùng chốt 16/12/2026). Trưởng bộ phận xác nhận ở OutingReview.vue.
import { computed, onMounted, onUnmounted, ref, useId } from 'vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { toast } from '@/stores/session.js'
import { fmtDate, todayStr } from '@/lib/dates.js'
import { outingLocal, outingNeedsReason, outingCanReport, outingIsToday } from '@/lib/outings.js'
import BottomSheet from '@/components/BottomSheet.vue'
import States from '@/components/States.vue'

const props = defineProps({ compact: Boolean })
const uid = useId()
const { data, error, loading, run } = useAsync(() => api.listOutings(false))
// Lượt mới xuất hiện khi máy đẩy log về: tải lại khi quay lại app hoặc có mạng lại.
function refresh() { if (document.visibilityState === 'visible') run() }
onMounted(() => { document.addEventListener('visibilitychange', refresh); window.addEventListener('online', refresh) })
onUnmounted(() => { document.removeEventListener('visibilitychange', refresh); window.removeEventListener('online', refresh) })

const today = todayStr()
const rows = computed(() => (data.value?.rows ?? []).filter((r) => r.end))
// Trang chủ: chỉ hôm nay, không tiêu đề ngày. Lịch sử: nhóm theo ngày.
const groups = computed(() => {
  const map = new Map()
  for (const r of rows.value) {
    const day = outingLocal(r.start).slice(0, 10)
    if (props.compact && day !== today) continue
    if (!map.has(day)) map.set(day, [])
    map.get(day).push(r)
  }
  return [...map].map(([date, items]) => ({ date, items }))
})
const range = (r) => `${outingLocal(r.start).slice(11, 16)} – ${outingLocal(r.end).slice(11, 16)}`
// Dòng phụ: loại, số phút, rồi điều khác biệt của lượt.
function sub(r) {
  if (r.proposal) return `Việc công ty · ${r.minutes} phút · chờ xác nhận`
  if (r.kind === 'business') return `Việc công ty · ${r.minutes} phút${r.review === 'approved' ? ' · đã xác nhận' : ''}`
  return `Việc riêng · ${r.minutes} phút`
}
// Một nút mỗi lượt, chỉ trong ngày: lượt quá 20 phút chưa có lý do thì ghi lý do, còn lại báo việc công ty.
const action = (r) => !outingIsToday(r, today) ? null : outingNeedsReason(r) ? 'reason' : outingCanReport(r) ? 'business' : null
const hasAction = computed(() => groups.value.some((g) => g.items.some(action)))

const sheet = ref(null)
const mode = ref('business'), target = ref(null), text = ref(''), busy = ref(false), formError = ref('')
function open(which, r) {
  target.value = r; formError.value = ''
  setMode(which)
  sheet.value.open()
}
function setMode(which) {
  mode.value = which
  text.value = which === 'business' ? (target.value.proposal?.detail ?? '') : (target.value.reason ?? '')
}
const isBusiness = computed(() => mode.value === 'business')
async function submit() {
  if (busy.value) return
  busy.value = true; formError.value = ''
  try {
    const r = target.value
    await api.updateOuting(r.id, isBusiness.value
      ? { kind: 'business', detail: text.value, reason: '' }
      : { kind: 'personal', detail: r.detail ?? '', reason: text.value })
    sheet.value.close()
    toast(isBusiness.value ? 'Đã gửi trưởng bộ phận' : 'Đã lưu lý do', 'success')
    await run()
  } catch (e) { formError.value = e.message }
  finally { busy.value = false }
}
</script>

<template>
  <section class="section outing" :aria-labelledby="compact ? `${uid}-title` : undefined" :aria-label="compact ? undefined : 'Lịch sử ra ngoài'">
    <div v-if="compact" class="section__head">
      <h2 :id="`${uid}-title`" class="section__title">Ra ngoài</h2>
      <RouterLink :to="{ name: 'outings' }" class="section__link">Lịch sử</RouterLink>
    </div>

    <States v-if="loading && !data" kind="loading" :rows="1" />
    <div v-else-if="error" class="notice notice--warn" role="alert">
      <p>{{ error.message }}</p><button type="button" class="btn btn--ghost" :disabled="loading" @click="run">Thử lại</button>
    </div>
    <template v-else-if="data">
      <p v-if="compact && !groups.length" class="group outing__empty meta">Hôm nay chưa có lượt ra ngoài</p>
      <States v-else-if="!groups.length" kind="empty" title="Chưa có lượt ra ngoài" text="Lượt sẽ hiện ở đây sau khi bạn quét mặt lúc ra và lúc quay lại." />
      <section v-for="g in groups" :key="g.date" :class="{ outing__day: !compact }" :aria-label="compact ? undefined : fmtDate(g.date)">
        <h2 v-if="!compact" class="outing__date num">{{ fmtDate(g.date) }}</h2>
        <div class="group">
          <article v-for="r in g.items" :key="r.id" class="outing__row">
            <div class="outing__main">
              <p class="outing__time num">{{ range(r) }}</p>
              <p class="meta num">{{ sub(r) }}<span v-if="r.over && !r.proposal" class="outing__over">, quá {{ r.over }} phút</span></p>
              <p v-if="!compact && (r.proposal ?? r).detail" class="meta reason">{{ (r.proposal ?? r).detail }}</p>
              <p v-if="r.reason && !r.proposal && r.kind === 'personal'" class="meta reason">Lý do: {{ r.reason }}</p>
              <p v-if="!compact && r.reviewNote && !r.proposal && r.review !== 'approved'" class="meta outing__text">Chưa xác nhận: {{ r.reviewNote }}</p>
            </div>
            <button v-if="action(r)" type="button" class="btn btn--secondary btn--sm outing__btn"
                    :aria-label="`${action(r) === 'reason' ? 'Ghi lý do' : 'Báo việc công ty'}, lượt ${range(r)}`" @click="open(action(r), r)">
              {{ action(r) === 'reason' ? 'Ghi lý do' : 'Việc công ty' }}
            </button>
          </article>
        </div>
      </section>
    </template>

    <BottomSheet ref="sheet" :title="isBusiness ? 'Báo việc công ty' : 'Lý do quá 20 phút'" :dismissible="!busy">
      <form v-if="target" :id="`${uid}-form`" class="outing__form" @submit.prevent="submit">
        <p class="num">{{ range(target) }} · {{ target.minutes }} phút</p>
        <div class="field">
          <label class="field__label" :for="`${uid}-text`">{{ isBusiness ? 'Họp gì, ở đâu' : 'Lý do' }}</label>
          <textarea :id="`${uid}-text`" v-model="text" class="textarea" rows="3" maxlength="500" required />

        </div>
        <button v-if="!isBusiness && outingCanReport(target)" type="button" class="btn btn--ghost outing__switch" @click="setMode('business')">Đây là việc công ty</button>
        <p v-if="formError" class="field__error" role="alert">{{ formError }}</p>
      </form>
      <template #footer><button type="submit" :form="`${uid}-form`" class="btn btn--primary btn--block" :disabled="busy">{{ busy ? 'Đang lưu…' : isBusiness ? 'Gửi xác nhận' : 'Lưu' }}</button></template>
    </BottomSheet>
  </section>
</template>

<style scoped>
.outing { min-inline-size: 0; }
.outing__intro { margin-block-end: 4px; padding-inline: 4px; }
.outing__empty { padding: 16px; }
.outing__day { margin-block-start: 16px; }
.outing__date { font-size: var(--fs-group); margin-block-end: 8px; padding-inline: 4px; }
/* Một lượt: giờ và dòng phụ bên trái, một nút bên phải; chữ to thì nút xuống dòng. */
.outing__row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 12px 16px; min-block-size: 64px; }
.outing__row + .outing__row { border-block-start: 1px solid var(--hairline); }
.outing__main { flex: 1 1 120px; display: grid; gap: 2px; min-inline-size: 0; overflow-wrap: anywhere; }
.outing__time { font-weight: 500; }
.outing__over { color: var(--warning-text); font-weight: 600; }
.outing__btn { flex: none; }
.outing__text { white-space: pre-wrap; }
.outing__hint { margin-block-start: 8px; padding-inline: 4px; }
.outing__form { display: grid; gap: 16px; }
.outing__switch { justify-self: start; margin-inline-start: -12px; }
</style>
