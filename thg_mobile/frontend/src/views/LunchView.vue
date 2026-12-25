<script setup>
// Cơm trưa (15/12/2026): mặc định có ăn thứ Hai – thứ Sáu; chạm ngày để đổi, được tới giờ chốt cùng ngày.
// Thứ Bảy, Chủ nhật mặc định tắt, chạm để đăng ký khi có ngày làm bù (người dùng chốt 25/12/2026).
// Mỗi suất 50.000 đ, công ty hỗ trợ 35.000 đ, bạn trả 15.000 đ, trừ vào lương cuối kỳ.
// Xem theo kỳ lương (25 tháng trước – 24 tháng này, gọi theo tháng kết thúc) để số trên lịch khớp số tiền bị trừ
// (người dùng chốt 15/12/2026). Ngày lễ, nghỉ cả ngày, làm từ xa, công tác tự tính là không ăn.
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { useCutoffRefresh } from '@/composables/useCutoffRefresh.js'
import { fmtDateShort, fmtMonth, fmtRange, pd } from '@/lib/dates.js'
import { fmtMoney } from '@/lib/format.js'
import { shiftMonth } from '@/lib/workdays.js'
import { LUNCH_MARK, lunchMark, reasonLabel, saveLunchDays } from '@/lib/lunch.js'
import { ChevronLeft, ChevronRight, Clock } from '@/lib/icons.js'

const WEEK = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const HISTORY = 12 // số kỳ cũ xem lại được khi chưa có ngày bắt đầu áp dụng

// ?ky=YYYY-MM: mở đúng kỳ (từ phiếu ngày công "Xem từng ngày"); không có thì kỳ đang chạy.
const route = useRoute()
const month = ref(/^\d{4}-\d{2}$/.test(route.query.ky ?? '') ? route.query.ky : null)
const { data: l, error, loading, run } = useAsync(() => api.getLunch(month.value))
const busy = ref(new Set())
// Hôm nay còn mở: tới giờ chốt (kể cả khi app quay lại sau giờ chốt) thì tải lại để ô hôm nay khóa.
const { arm } = useCutoffRefresh(() => run())
watch(l, (x) => arm(x?.days.some((d) => d.date === x.today && !d.locked) ? x.cutoff : null))

const canPrev = computed(() => {
  const x = l.value
  if (!x) return false
  if (x.start) return x.from > x.start
  return x.month > shiftMonth(x.current, -HISTORY)
})
const canNext = computed(() => !!l.value && l.value.month < l.value.last)
function goMonth(n) {
  month.value = shiftMonth(l.value.month, n)
  run()
}

// Ô lịch: ngày đầu kỳ và ngày 1 ghi kèm tháng để biết lịch đã sang tháng mới.
const cells = computed(() => {
  const days = l.value?.days ?? []
  if (!days.length) return []
  const lead = pd(days[0].date).dayOfWeek - 1
  return [
    ...Array.from({ length: lead }, (_, k) => ({ key: `pad-${k}` })),
    ...days.map((d, i) => {
      const p = pd(d.date)
      return {
        ...d, key: d.date, open: !d.locked && !d.reason, mark: lunchMark(d), today: d.date === l.value.today,
        withMonth: i === 0 || p.day === 1, label: i === 0 || p.day === 1 ? `${p.day}/${p.month}` : String(p.day),
      }
    }),
  ]
})
// Chú giải chỉ gồm các dấu có trong kỳ đang xem. Cuối tuần đã qua mà không đăng ký thì ô chỉ có số ngày, không cần chú giải.
const legend = computed(() => {
  const seen = new Set(cells.value.filter((c) => c.date && (c.open || c.mark !== 'off')).map((c) => c.mark))
  return Object.entries(LUNCH_MARK).filter(([k]) => seen.has(k))
})
const hasAuto = computed(() => legend.value.some(([, m]) => m.auto))
const srText = (c) => {
  const when = `${fmtDateShort(c.date)}${c.today ? ', hôm nay' : ''}`
  if (c.open) return `${when}: ăn trưa`
  if (c.reason) return `${when}: ${reasonLabel(c.reason)}`
  return `${when}: ${c.eat ? 'có ăn' : c.mark === 'off' ? 'không đăng ký' : 'không ăn'}, đã chốt`
}
// Ô đã khóa: chạm vào thì nói vì sao không đổi được (ô là nút aria-disabled, nên trình đọc màn hình vẫn tới được).
function explain(c) {
  const m = LUNCH_MARK[c.reason]
  let msg = m?.explain
  if (msg && m.cancel && !c.locked) msg += ` Muốn ăn thì cần hủy đơn ${m.cancel} trước.`
  if (!msg) msg = c.today ? `Đã qua giờ chốt ${l.value.cutoff}, không đổi được` : 'Ngày đã qua, không đổi được'
  toast(msg, 'info', { key: 'lunch' })
}

// Tổng cả kỳ: ngày đã chốt có ăn + ngày sắp tới đang để có ăn. Đây là số sẽ trừ lương ngày 25 nếu không đổi gì.
// Không ăn: ngày bỏ tích và ngày tự tính không ăn (lễ, nghỉ, từ xa, công tác); ngày trước khi áp dụng và
// cuối tuần không đăng ký thì không tính.
const total = computed(() => (l.value ? l.value.done + l.value.planned : 0))
const skipped = computed(() => (l.value?.days ?? []).filter((d) => !d.eat && !d.weekend && d.reason !== 'before').length)
const openDays = computed(() => cells.value.filter((c) => c.open))
// Nút hàng loạt nói về ngày thường: "Ăn tất cả" không bật cuối tuần, "Bỏ ăn" thì tắt luôn cuối tuần đã đăng ký.
const openWeekdays = computed(() => openDays.value.filter((c) => !c.weekend))
const allOn = computed(() => openWeekdays.value.length > 0 && openWeekdays.value.every((c) => c.eat))
const bulkBusy = ref(false)

// Lưu ngay khi chạm. Trả về các ngày đã đổi, hoặc null nếu không lưu được (lỗi đã báo bằng toast).
async function save(dates, eat) {
  const list = dates.filter((x) => !busy.value.has(x))
  if (!list.length) return null
  list.forEach((x) => busy.value.add(x))
  const res = await saveLunchDays(list, eat, l.value.month)
  list.forEach((x) => busy.value.delete(x))
  if (!res) return null
  const { changed, skipped: _, ...rest } = res
  l.value = rest
  return changed
}
// Ô là checkbox: lưu xong (hoặc lỗi) thì đặt lại theo dữ liệu, vì dữ liệu không đổi thì Vue không vẽ lại ô.
async function toggle(c, el) {
  await save([c.date], el.checked)
  el.checked = !!l.value?.days.find((d) => d.date === c.date)?.eat
}
// Đổi hàng loạt các ngày còn mở trong kỳ đang xem. Hoàn tác trả đúng các ngày vừa đổi về trạng thái cũ.
async function toggleAll() {
  bulkBusy.value = true
  const eat = !allOn.value
  const changed = await save((eat ? openWeekdays : openDays).value.filter((c) => c.eat !== eat).map((c) => c.date), eat)
  bulkBusy.value = false
  if (!changed?.length) return
  toast(eat ? `Đã đăng ký ăn ${changed.length} ngày` : `Đã bỏ ăn ${changed.length} ngày`, 'info',
    { key: 'lunch', action: { label: 'Hoàn tác', run: () => undo(changed, !eat) } })
}
async function undo(dates, eat) {
  const back = await save(dates, eat)
  if (!back) return
  toast(back.length === dates.length ? 'Đã hoàn tác' : `Đã hoàn tác ${back.length}/${dates.length} ngày, số còn lại đã qua giờ chốt`, 'info', { key: 'lunch' })
}
</script>

<template>
  <AppBar title="Cơm trưa" :back="{ name: 'profile' }" />
  <main id="main" class="page">
    <States v-if="loading && !l" kind="loading" :rows="4" />
    <States v-else-if="error && !l" kind="error" :error="error" @retry="run" />
    <template v-else-if="l">
      <!-- Kỳ lương đang xem: chuyển kỳ, tiền trừ lương cả kỳ và số ngày. -->
      <section class="sum" aria-labelledby="sum-title" :aria-busy="loading">
        <div class="sum__head stepper">
          <button type="button" class="icon-btn icon-btn--plain" :disabled="!canPrev || loading" aria-label="Kỳ trước" @click="goMonth(-1)">
            <ChevronLeft :size="20" aria-hidden="true" />
          </button>
          <div class="sum__title">
            <h2 id="sum-title" class="stepper__title num" aria-live="polite">{{ fmtMonth(`${l.month}-01`) }}</h2>
            <p class="meta num">{{ fmtRange(l.from, l.to) }}</p>
          </div>
          <button type="button" class="icon-btn icon-btn--plain" :disabled="!canNext || loading" aria-label="Kỳ sau" @click="goMonth(1)">
            <ChevronRight :size="20" aria-hidden="true" />
          </button>
        </div>

        <div class="hero">
          <p class="hero__label">Trừ lương cả kỳ</p>
          <p class="hero__value num">{{ fmtMoney(total * l.price.employee) }}</p>
          <p class="hero__calc num">{{ total }} suất × {{ fmtMoney(l.price.employee) }}</p>
          <p class="meta num">Công ty hỗ trợ {{ fmtMoney(l.price.company) }}/suất</p>
        </div>

        <dl class="stats tally">
          <div><dt>Đã ăn</dt><dd>{{ l.done }}</dd></div>
          <div><dt>Sắp tới</dt><dd>{{ l.planned }}</dd></div>
          <div><dt>Không ăn</dt><dd>{{ skipped }}</dd></div>
        </dl>
        <p v-if="!l.billing" class="notice notice--info">Chưa áp dụng trừ lương</p>
      </section>

      <section class="section cal" aria-labelledby="cal-title">
        <div class="cal__card" :class="{ 'is-loading': loading }">
          <div class="cal__head">
            <h2 id="cal-title" class="cal__title">Lịch ăn</h2>
            <p class="meta cal__hint num"><Clock :size="14" aria-hidden="true" />Chốt {{ l.cutoff }}</p>
            <button v-if="openWeekdays.length" type="button" class="btn btn--secondary btn--sm cal__bulk" :disabled="bulkBusy" @click="toggleAll">
              {{ allOn ? 'Bỏ ăn các ngày tới' : 'Ăn tất cả ngày tới' }}
            </button>
          </div>

          <div class="cal__grid" role="group" aria-labelledby="cal-title">
            <span v-for="w in WEEK" :key="w" class="cal__dow" aria-hidden="true">{{ w }}</span>
            <template v-for="c in cells" :key="c.key">
              <span v-if="!c.date" aria-hidden="true" />
              <label v-else-if="c.open" class="cal__day is-open" :class="[`is-${c.mark}`, { 'is-today': c.today, 'is-busy': busy.has(c.date) }]">
                <input type="checkbox" class="visually-hidden" :checked="c.eat" :disabled="busy.has(c.date)" @change="toggle(c, $event.target)" />
                <span class="cal__num num" :class="{ 'cal__num--month': c.withMonth }" aria-hidden="true">{{ c.label }}</span>
                <component :is="LUNCH_MARK[c.mark].icon" :size="20" :weight="c.eat ? 'fill' : 'regular'" class="cal__icon" aria-hidden="true" />
                <span class="visually-hidden">{{ srText(c) }}</span>
              </label>
              <button v-else type="button" class="cal__day is-closed" :class="[`is-${c.mark}`, { 'is-today': c.today }]" aria-disabled="true" @click="explain(c)">
                <span class="cal__num num" :class="{ 'cal__num--month': c.withMonth }" aria-hidden="true">{{ c.label }}</span>
                <component v-if="c.mark !== 'off'" :is="LUNCH_MARK[c.mark].icon" :size="20" class="cal__icon" aria-hidden="true" />
                <span v-else class="cal__blank" aria-hidden="true" />
                <span class="visually-hidden">{{ srText(c) }}</span>
              </button>
            </template>
          </div>

          <div v-if="legend.length" class="legend">
            <ul class="legend__list" aria-label="Chú giải">
              <li v-for="[k, m] in legend" :key="k" :class="`is-${k}`"><component :is="m.icon" :size="16" aria-hidden="true" />{{ m.short }}</li>
            </ul>

          </div>
        </div>
      </section>
    </template>
  </main>
</template>

<style scoped>
.sum { background: var(--surface); border-radius: var(--r-lg); padding: 8px 20px 20px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
.sum__head { margin-inline: -12px; }
.sum__title { text-align: center; min-inline-size: 0; }
.sum .notice { margin: 0; }

/* Số chính của màn: tiền trừ lương cả kỳ, kèm phép tính để người đọc tự đối chiếu số suất. */
/* Nằm thẳng trong khối tổng hợp, không thêm nền: không lồng thẻ trong thẻ. Lề 4px như hàng số liệu bên dưới. */
.hero { display: grid; gap: 2px; padding-inline: 4px; }
.hero__label { font-size: var(--fs-meta); font-weight: 500; line-height: var(--lh-meta); color: var(--text-2); }
.hero__value { font-size: min(2rem, 13vw); font-weight: 600; line-height: 1.2; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
.hero__calc { font-size: var(--fs-label); font-weight: 600; line-height: var(--lh-label); color: var(--text-2); margin-block-start: 2px; }
.tally { padding-inline: 4px; }

.cal__card {
  background: var(--surface); border-radius: var(--r-lg); padding: 16px 8px 12px;
  transition: opacity 150ms ease;
}
.cal__card.is-loading { opacity: 0.6; }
/* Tiêu đề và dòng giờ chốt bên trái, nút chọn tất cả bên phải, căn giữa theo cả hai dòng. */
.cal__head {
  display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'title bulk' 'hint bulk';
  align-items: center; column-gap: 12px; padding-inline: 8px; margin-block-end: 12px;
}
.cal__title { grid-area: title; font-size: var(--fs-group); font-weight: 600; line-height: var(--lh-group); }
.cal__hint { grid-area: hint; display: flex; align-items: center; gap: 4px; margin: 2px 0 0; white-space: nowrap; }
.cal__bulk { grid-area: bulk; }
/* Chữ hệ thống phóng to: nút xuống dòng riêng, không ép tiêu đề. */
@container cal (inline-size < 15rem) {
  .cal__head { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'title' 'hint' 'bulk'; row-gap: 8px; }
}

.cal { container: cal / inline-size; }
.cal__grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
.cal__dow { text-align: center; font-size: var(--fs-meta); font-weight: 600; color: var(--text-3); line-height: var(--lh-meta); padding-block-end: 2px; }

/* Ô còn đổi được: ô trắng (có ăn: icon đỏ đặc) hoặc viền nét đứt (không ăn), chạm để đổi.
   Ô đã chốt hoặc tự tính không ăn: nền nhạt hơn, chữ và icon xám. Có ăn / không ăn phân biệt bằng icon, không chỉ bằng màu. */
.cal__day {
  position: relative; display: grid; justify-items: center; align-content: center; gap: 4px;
  min-block-size: 60px; padding: 6px 1px; border: 1.5px solid transparent; border-radius: 12px;
  color: var(--ink); background: color-mix(in srgb, var(--surface-2) 45%, transparent);
  transition: background-color 150ms ease, opacity 150ms ease, border-color 150ms ease;
}
.cal__num { font-size: var(--fs-label); font-weight: 600; line-height: 1.2; white-space: nowrap; }
/* Bảy cột: nhãn kèm tháng ("25/11") không được rộng hơn ô khi phóng to chữ; số ngày thường vẫn phóng to theo máy. */
.cal__num--month { font-size: min(var(--fs-label), 3.6cqi); }
.cal__icon { flex: none; }
.cal__blank { block-size: 20px; }
/* Vùng chạm phủ cả khe giữa hai ô, vì ở máy 360px ô chỉ rộng khoảng 41px. */
.cal__day::after { content: ''; position: absolute; inset: -3.5px; }
.cal__day.is-open { cursor: pointer; background: var(--surface-2); box-shadow: 0 1px 2px rgb(0 0 0 / 0.06); }
.cal__day.is-open.is-eat .cal__icon { color: var(--brand-red-ui); }
.cal__day.is-open.is-skip { border: 1.5px dashed var(--text-3); background: transparent; box-shadow: none; }
.cal__day.is-open.is-skip .cal__icon { color: var(--text-2); }
/* Cuối tuần chưa đăng ký: nhẹ hơn ô "Không ăn", dấu cộng cho biết chạm để đăng ký. */
.cal__day.is-open.is-off { border: 1.5px dashed color-mix(in srgb, var(--text-3) 50%, transparent); background: transparent; box-shadow: none; }
.cal__day.is-open.is-off .cal__num { color: var(--text-2); font-weight: 500; }
.cal__day.is-open.is-off .cal__icon { color: var(--text-2); }
@media (hover: hover) { .cal__day.is-open:hover { background: var(--interactive-hover); } }
.cal__day.is-open:active { background: var(--interactive-pressed); }
.cal__day.is-busy { opacity: 0.55; cursor: progress; }
.cal__day.is-closed { color: var(--text-2); font: inherit; inline-size: 100%; cursor: default; }
.cal__day.is-closed:focus-visible { outline: 3px solid var(--brand-red-ui); outline-offset: 2px; }
.cal__day.is-closed .cal__num { font-weight: 500; }
.cal__day.is-closed:not(.is-eat) .cal__icon, .cal__day.is-before { color: var(--text-3); }
.cal__day.is-today { border-color: var(--ink); border-style: solid; border-width: 2px; }
.cal__day:has(input:focus-visible) { outline: 3px solid var(--brand-red-ui); outline-offset: 2px; }
@media (forced-colors: active) {
  .cal__day.is-open { border: 1px solid ButtonText; }
}
@media (prefers-reduced-motion: reduce) { .cal__day, .cal__card { transition: none; } }

.legend { margin-block-start: 12px; margin-inline: 8px; padding: 12px 0 0; border-block-start: 1px solid var(--hairline); display: grid; gap: 8px; }
.legend__list { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px 16px; }
.legend__note { margin: 0; }
.legend li { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-meta); line-height: var(--lh-meta); color: var(--text-2); }
.legend .is-eat svg { color: var(--brand-red-ui); }
</style>
