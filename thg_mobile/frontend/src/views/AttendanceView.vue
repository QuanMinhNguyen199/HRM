<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Clock, CircleAlert, ChevronLeft, ChevronRight, ClockIn, ClockOut, Info } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { calDay, fmtDateShort, fmtDateLong, todayStr, fmtMonth, fmtRange, addDays, pd, relativeTime } from '@/lib/dates.js'
import { fmtDuration, fmtNumber } from '@/lib/format.js'
import { isHalfStatus, halfOff, requiredOutLabel } from '@/lib/attendance.js'
import { currentPayMonth, payPeriod } from '@/lib/workdays.js'
import DayLeaveNote from '@/components/DayLeaveNote.vue'
import HolidayItem from '@/components/HolidayItem.vue'

const route = useRoute()
// Nghỉ lễ sắp tới (15/12/2026): hai kỳ gần nhất. Năm nay còn chưa đủ hai kỳ (cuối năm) thì lấy thêm năm sau.
const holidays = useAsync(async () => {
  const a = await api.getHolidays()
  let next = a.periods.filter((p) => p.to >= a.today)
  if (next.length < 2) next = next.concat((await api.getHolidays(a.year + 1)).periods)
  return { today: a.today, next: next.slice(0, 2) }
})
const { data, error, loading, run } = useAsync(() => api.getAttendance())
// Quỹ 2 giờ mỗi kỳ lương (25 tháng trước – 24 tháng này, đổi 22/12/2026) cho phần thiếu do vào sau 9:00 hoặc về trước khi đủ 8 tiếng (lib/attendance.js).
const late = useAsync(() => api.getLateAllowance())
const lateLeft = computed(() => {
  const l = late.data.value
  return l ? Math.max(0, l.allowance - l.total) : 0
})
const lateShare = computed(() => {
  const l = late.data.value
  return l ? Math.min(100, (l.used / l.allowance) * 100) : 0
})

// short: nhãn ngắn trong ô lịch, để trạng thái không chỉ dựa vào màu. attention: ngày cần người dùng để ý.
const STATUS = {
  present: { label: 'Đủ công', short: 'Đủ', tone: 'approved' },
  late: { label: 'Đi muộn', short: 'Muộn', tone: 'warning', attention: true }, // không dùng màu "chờ duyệt" cho một vi phạm giờ giấc
  early: { label: 'Về sớm', short: 'Sớm', tone: 'warning', attention: true },
  incomplete: { label: 'Thiếu giờ ra', short: 'Thiếu', tone: 'warning', attention: true },
  working: { label: 'Chưa chấm ra', short: 'Đang làm', tone: 'neutral' },
  wfh: { label: 'Làm từ xa', short: 'Từ xa', tone: 'info' },
  absent: { label: 'Vắng', short: 'Vắng', tone: 'rejected', attention: true },
  leave: { label: 'Nghỉ phép', short: 'Phép', tone: 'neutral' },
  // Nghỉ nửa ngày đã duyệt (quy định 11/12/2026). Đơn cũ chưa ghi buổi: "Nghỉ nửa ngày".
  half_am: { label: 'Nghỉ sáng', short: 'Nghỉ sáng', tone: 'neutral' },
  half_pm: { label: 'Nghỉ chiều', short: 'Nghỉ chiều', tone: 'neutral' },
  half: { label: 'Nghỉ nửa ngày', short: 'Nửa ngày', tone: 'neutral' },
  // Ngày lễ trong Holiday List (15/12/2026): không phải ngày công, không tính vào tổng hợp tháng.
  holiday: { label: 'Nghỉ lễ', short: 'Lễ', tone: 'neutral' },
  // Cuối tuần (25/12/2026): thứ Bảy tự ghi làm từ xa (dùng 'wfh'), Chủ nhật nghỉ; có giờ chấm công thì ghi đi làm.
  off: { label: 'Nghỉ cuối tuần', short: 'Nghỉ', tone: 'neutral' },
  weekend: { label: 'Đi làm cuối tuần', short: 'Đi làm', tone: 'approved' },
  // Ba trường hợp app tự tách từ trạng thái server (kindOf).
  waiting: { label: 'Chưa chấm vào', short: 'Chưa chấm', tone: 'neutral' },
  noin: { label: 'Thiếu giờ vào', short: 'Thiếu', tone: 'warning', attention: true },
  duty: { label: 'Công tác', short: 'Công tác', tone: 'info' },
}
// Server ghi "vắng" cho mọi ngày không có giờ vào, kể cả hôm nay lúc chưa tới giờ làm và ngày chỉ thiếu lần chấm vào;
// ngày công tác thì ghi "đủ công".
function kindOf(a) {
  if (a.status === 'absent') return a.out ? 'noin' : a.date === todayStr() ? 'waiting' : 'absent'
  if (a.status === 'present' && a.excused === 'duty') return 'duty'
  return a.status
}
const conf = (a) => STATUS[kindOf(a)]
// Ngày vừa vào muộn vừa ra sớm: trạng thái là 'late', nhãn ghi đủ cả hai (người dùng 29/12/2026).
const dayLabel = (a) => (a.lateMinutes && a.earlyMinutes ? 'Đi muộn, về sớm' : conf(a).label)
// Ô lịch cũng ghi đủ hai lỗi, xuống hai dòng; số phút ở chi tiết ngày (người dùng 31/12/2026).
const shortLabel = (a) => (a.lateMinutes && a.earlyMinutes ? 'Muộn, sớm' : conf(a).short)
// Chi tiết ngày: một câu dưới giờ vào – ra, cùng cách ghi với Trang chủ. Câu này thay nhãn trạng thái của ngày đó.
const offTimes = (a) => [{ label: 'đi muộn', minutes: a.lateMinutes }, { label: 'về sớm', minutes: a.earlyMinutes }].filter((o) => o.minutes)
const NO_TIMES = new Set(['wfh', 'leave', 'holiday', 'off'])
// Có khối giờ vào – ra khi ngày đó có giờ, hoặc còn phải chấm. Ngày vắng, công tác không có giờ thì không hiện hai dấu gạch.
const showTimes = (a) => !NO_TIMES.has(a.status) && !!(a.in || a.out || isHalfStatus(a.status) || kindOf(a) === 'waiting')
// Ô giờ còn trống: hôm nay thì chưa chấm; ngày đã qua mà có một đầu giờ thì thiếu đầu kia.
const noTime = (a) => (a.date === todayStr() ? 'Chưa chấm' : a.in || a.out ? 'Thiếu' : '—')
// Lý do sửa giờ: bỏ mã đơn server tự ghép ("Theo đơn X: …") và dấu chấm cuối.
const adjustReason = (a) => (a.adjusted.request ? a.adjusted.reason.replace(/^Theo đơn [^:]+:\s*/, '') : a.adjusted.reason).replace(/[.\s]+$/, '')
// Giờ của ngày nghỉ nửa ngày đã duyệt là giờ thực tế, không đánh giá đúng hay sai giờ nên không tô xanh/đỏ.
const timeClass = (a, minutes) => (isHalfStatus(a.status) || a.weekend ? 'time' : ['time', minutes ? 'time--off' : 'time--ok'])

const byDate = computed(() => new Map((data.value ?? []).map((a) => [a.date, a])))
// Lịch và tổng hợp cùng một kỳ lương (người dùng 30/12/2026): ngày 25 tháng trước tới ngày 24 tháng này, gọi theo
// tháng kết thúc kỳ, như phiếu ngày công và cơm trưa (lib/workdays.js). Đổi kỳ trên lịch thì tổng hợp đổi theo.
const month = ref(currentPayMonth())
const period = computed(() => payPeriod(month.value))
const inPeriod = (date) => date >= period.value[0] && date <= period.value[1]
// Thứ Bảy tính nửa công, Chủ nhật và ngày lễ không tính, như công chuẩn trên phiếu ngày công (_wd_summaries).
// Ngày nghỉ và ngày vắng không phải ngày công, nghỉ nửa ngày tính nửa công, cũng như phiếu (31/12/2026).
function dayWeight(a) {
  if (a.status === 'leave' || a.status === 'absent') return 0
  if (a.weekend) return pd(a.date).dayOfWeek === 6 && !a.holiday ? 0.5 : 0
  return isHalfStatus(a.status) ? 0.5 : 1
}
const summary = computed(() => {
  const list = (data.value ?? []).filter((a) => a.status !== 'holiday' && a.status !== 'off' && inPeriod(a.date))
  return {
    days: list.reduce((n, a) => n + dayWeight(a), 0),
    short: list.filter((a) => a.shortMinutes > 0).length,
    wfh: list.filter((a) => a.status === 'wfh').length,
  }
})
// Ngày cần để ý: đi muộn, về sớm, thiếu giờ ra, vắng; ngày có đơn nghỉ đang chờ, bảng công ghi nửa ngày mà không có
// đơn, và ngày nghỉ nửa ngày đã qua mà thiếu log của buổi phải làm. Theo kỳ đang xem, như lịch và tổng hợp.
const attention = computed(() => (data.value ?? []).filter((a) => inPeriod(a.date)).filter((a) => conf(a).attention || a.pendingLeave || a.halfMark || a.halfGap))
function attentionNote(a) {
  if (a.halfGap === 'none') return 'Không có giờ vào – ra'
  if (a.halfGap === 'out') return 'Thiếu giờ ra'
  if (a.pendingLeave) return a.pendingLeave.kind === 'full' ? 'Đơn nghỉ chờ duyệt' : `Đơn ${halfOff(a.pendingLeave.session).toLowerCase()} chờ duyệt`
  if (a.halfMark) return 'Bảng công ghi nửa ngày, chưa có đơn'
  if (a.lateMinutes && !a.out && a.date !== todayStr()) return 'Thiếu giờ ra'
  return ''
}
// Một dòng nói đúng vấn đề của ngày, chỉ kèm giờ liên quan; giờ vào – ra đầy đủ đã có ở chi tiết ngày trên lịch.
function attentionLine(a) {
  const parts = []
  if (a.lateMinutes) parts.push(`Vào ${a.in}, muộn ${fmtDuration(a.lateMinutes)}`)
  if (a.earlyMinutes) parts.push(`Ra ${a.out}, sớm ${fmtDuration(a.earlyMinutes)}`)
  if (kindOf(a) === 'noin') parts.push(`Ra ${a.out}, chưa có giờ vào`)
  if (!parts.length && a.in && !a.out && attentionNote(a) !== 'Thiếu giờ ra') parts.push(`Vào ${a.in}, chưa có giờ ra`)
  return parts.join(' · ')
}

// Các kỳ lương có dữ liệu, mới nhất trước.
const months = computed(() => [...new Set((data.value ?? []).map((a) => currentPayMonth(a.date)))].sort().reverse())
const selected = ref('')
watch(data, (list) => {
  if (!list?.length) return
  // Mở từ thông báo "Phòng Nhân sự đã sửa giờ" (?ngay=): chọn sẵn ngày đó.
  const asked = typeof route.query.ngay === 'string' && byDate.value.has(route.query.ngay) ? route.query.ngay : ''
  if (selected.value) return
  selected.value = asked || (byDate.value.has(todayStr()) ? todayStr() : list.map((a) => a.date).sort().at(-1))
  month.value = currentPayMonth(selected.value)
}, { immediate: true })
const monthIdx = computed(() => months.value.indexOf(month.value))
// step -1: kỳ trước, +1: kỳ sau.
function goMonth(step) {
  const m = months.value[monthIdx.value - step]
  if (!m) return
  month.value = m
  const days = (data.value ?? []).map((a) => a.date).filter(inPeriod).sort()
  if (!inPeriod(selected.value)) selected.value = step > 0 ? days[0] : days.at(-1)
}

const WEEK = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const cells = computed(() => {
  const [from, to] = period.value
  const out = []
  for (let k = 0; k < pd(from).dayOfWeek - 1; k++) out.push({ key: `pad-${k}` })
  for (let date = from; date <= to; date = addDays(date, 1)) {
    out.push({ key: date, date, day: calDay(date), rec: byDate.value.get(date) })
  }
  return out
})
const sel = computed(() => byDate.value.get(selected.value))

// Đổi ngày (31/12/2026): chi tiết trượt vào theo hướng thời gian để người dùng thấy phần dưới lịch vừa cập nhật.
// Lần hiện đầu tiên thì không chạy hiệu ứng.
const slide = ref('')
watch(selected, (d, prev) => { slide.value = !prev ? '' : d > prev ? 'next' : 'prev' })
const detailEl = ref(null)
// Chạm một ngày mà chi tiết còn khuất dưới màn hình hoặc thanh tab: cuộn vừa đủ để thấy, không đẩy ô vừa chạm khuất
// dưới thanh trên. Đổi kỳ thì không cuộn, để hai nút mũi tên đứng yên dưới ngón tay.
async function revealDetail(e) {
  const cell = e.target.closest('.cal__day')
  await nextTick()
  if (!detailEl.value || !cell) return
  const pad = getComputedStyle(document.documentElement)
  const hidden = detailEl.value.getBoundingClientRect().bottom - (innerHeight - (parseFloat(pad.scrollPaddingBottom) || 0))
  const room = cell.getBoundingClientRect().top - (parseFloat(pad.scrollPaddingTop) || 0)
  const top = Math.min(hidden, room)
  if (top > 0) scrollBy({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
</script>

<template>
  <AppBar title="Chấm công" :back="{ name: 'profile' }" />
  <main id="main" class="page">
    <States v-if="loading && !data" kind="loading" :rows="6" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
    <States v-else-if="!data?.length" :icon="Clock" title="Chưa có dữ liệu chấm công" />
    <template v-else>

      <!-- Quỹ đi muộn: con số cần nhìn nhất của màn này. -->
      <section v-if="late.data.value" class="late" aria-labelledby="late-title">
        <h2 id="late-title" class="late__title">Quỹ đi muộn {{ fmtMonth(`${late.data.value.month}-01`).toLowerCase() }}</h2>
        <p class="late__value num">
          <template v-if="late.data.value.over">Đã hết</template>
          <template v-else>Còn {{ fmtDuration(lateLeft) }}</template>
        </p>
        <div class="bar" role="img" :aria-label="`Đã dùng ${fmtDuration(late.data.value.used)} trên ${fmtDuration(late.data.value.allowance)}`">
          <span class="bar__used" :style="{ inlineSize: `${lateShare}%` }" />
        </div>
        <p class="meta num">Đã dùng {{ fmtDuration(late.data.value.used) }} / {{ fmtDuration(late.data.value.allowance) }}</p>
        <p v-if="late.data.value.over" class="notice notice--warn">
          <CircleAlert :size="18" aria-hidden="true" />
          <span class="num">Vượt quỹ {{ fmtDuration(late.data.value.over) }}, phần vượt bị phạt theo quy định công ty.</span>
        </p>
      </section>

      <section class="sum" aria-labelledby="sum-title">
        <h2 id="sum-title" class="late__title num">Thông tin {{ fmtMonth(`${month}-01`).toLowerCase() }}</h2>
        <dl class="stats">
          <div><dt>Ngày công</dt><dd>{{ fmtNumber(summary.days) }}</dd></div>
          <div><dt>Thiếu giờ</dt><dd>{{ summary.short }}</dd></div>
          <div><dt>Làm từ xa</dt><dd>{{ summary.wfh }}</dd></div>
        </dl>
      </section>

      <section class="section cal" aria-labelledby="cal-title">
        <div class="cal__head">
          <button type="button" class="icon-btn" :disabled="monthIdx >= months.length - 1" aria-label="Kỳ trước" @click="goMonth(-1)">
            <ChevronLeft :size="20" aria-hidden="true" />
          </button>
          <div class="cal__name">
            <h2 id="cal-title" class="cal__title num" aria-live="polite">{{ fmtMonth(`${month}-01`) }}</h2>
            <p class="meta num">{{ fmtRange(period[0], period[1]) }}</p>
          </div>
          <button type="button" class="icon-btn" :disabled="monthIdx <= 0" aria-label="Kỳ sau" @click="goMonth(1)">
            <ChevronRight :size="20" aria-hidden="true" />
          </button>
        </div>

        <!-- Nhóm radio: một điểm Tab, phím mũi tên đổi ngày. Ngày không có dữ liệu không chọn được. -->
        <fieldset class="cal__grid">
          <legend class="visually-hidden">Chọn ngày để xem giờ vào – ra</legend>
          <span v-for="w in WEEK" :key="w" class="cal__dow" aria-hidden="true">{{ w }}</span>
          <template v-for="c in cells" :key="c.key">
            <span v-if="!c.date" class="cal__pad" aria-hidden="true" />
            <label
              v-else-if="c.rec"
              class="cal__day"
              :class="[`cal__day--${c.rec.status === 'off' ? 'off' : conf(c.rec).tone}`, { 'is-today': c.date === todayStr() }]"
            >
              <input v-model="selected" type="radio" name="day" :value="c.date" class="visually-hidden" @change="revealDetail" />
              <span class="cal__num num" :class="{ 'cal__num--month': c.day.includes('/') }" aria-hidden="true">{{ c.day }}</span>
              <span class="cal__short" aria-hidden="true">{{ shortLabel(c.rec) }}</span>
              <span class="visually-hidden">{{ fmtDateShort(c.date) }}<template v-if="c.date === todayStr()">, hôm nay</template>: {{ dayLabel(c.rec) }}</span>
            </label>
            <span v-else class="cal__day cal__day--none" :class="{ 'is-today': c.date === todayStr() }">
              <span class="cal__num num" :class="{ 'cal__num--month': c.day.includes('/') }" aria-hidden="true">{{ c.day }}</span>
              <span class="visually-hidden">{{ fmtDateShort(c.date) }}: không có dữ liệu</span>
            </span>
          </template>
        </fieldset>

        <!-- Chi tiết ngày đang chọn, nói bằng chữ. -->
        <div v-if="sel" ref="detailEl" class="detail" aria-live="polite">
          <div :key="sel.date" class="detail__body" :class="slide && `detail__body--${slide}`">
            <div class="detail__head">
              <p class="detail__date num">{{ fmtDateLong(sel.date) }}<template v-if="sel.date === todayStr()"> · Hôm nay</template></p>
              <StatusChip v-if="sel.status !== 'working' && !offTimes(sel).length" :tone="conf(sel).tone" :label="dayLabel(sel)" />
            </div>
            <p v-if="sel.holiday" class="detail__holiday">{{ sel.holiday }}</p>
            <dl v-if="showTimes(sel)" class="detail__times num">
              <div><dt><ClockIn :size="16" aria-hidden="true" />Vào</dt><dd :class="sel.in ? timeClass(sel, sel.lateMinutes) : 'none'">{{ sel.in ?? noTime(sel) }}</dd></div>
              <div>
                <template v-if="sel.out"><dt><ClockOut :size="16" aria-hidden="true" />Ra</dt><dd :class="timeClass(sel, sel.earlyMinutes)">{{ sel.out }}</dd></template>
                <template v-else-if="sel.date === todayStr() && sel.in && sel.requiredOut"><dt><ClockOut :size="16" aria-hidden="true" />Giờ ra dự kiến</dt><dd class="time--forecast">{{ requiredOutLabel(sel) }}</dd></template>
                <template v-else><dt><ClockOut :size="16" aria-hidden="true" />Ra</dt><dd class="none">{{ noTime(sel) }}</dd></template>
              </div>
            </dl>
            <p v-if="offTimes(sel).length" class="detail__off meta num">
              <template v-if="sel.date === todayStr()">Hôm nay </template><template v-for="(o, i) in offTimes(sel)" :key="o.label"><template v-if="i">, </template>{{ i || sel.date === todayStr() ? o.label : o.label[0].toUpperCase() + o.label.slice(1) }} <strong class="nowrap">{{ fmtDuration(o.minutes) }}</strong></template>
            </p>
            <DayLeaveNote :day="sel" />
            <!-- Giờ đã sửa: chỉ ghi khi ngày đó có hiện giờ (ngày nghỉ phép thì giờ không còn ý nghĩa). -->
            <p v-if="sel.adjusted && showTimes(sel)" class="notice notice--info detail__adj">
              <Info :size="18" aria-hidden="true" />
              <span class="num">{{ sel.adjusted.request ? 'Đã sửa giờ theo đơn của bạn' : `${sel.adjusted.by} (Phòng Nhân sự) đã sửa giờ` }} ({{ relativeTime(sel.adjusted.at) }}). Lý do: {{ adjustReason(sel) }}.
                Máy chấm công ghi: {{ sel.machine?.in ? `vào ${sel.machine.in}` : 'không có giờ vào' }}, {{ sel.machine?.out ? `ra ${sel.machine.out}` : 'không có giờ ra' }}.</span>
            </p>
          </div>
        </div>
      </section>

      <section v-if="holidays.data.value?.next.length" class="section" aria-labelledby="hol-title">
        <div class="section__head">
          <h2 id="hol-title" class="section__title">Nghỉ lễ sắp tới</h2>
          <RouterLink :to="{ name: 'holidays' }" class="section__link">Cả năm</RouterLink>
        </div>
        <div class="group">
          <HolidayItem v-for="p in holidays.data.value.next" :key="p.from" :period="p" :today="holidays.data.value.today" />
        </div>
      </section>

      <section v-if="attention.length" class="section" aria-labelledby="attn-title">
        <div class="section__head"><h2 id="attn-title" class="section__title">Ngày cần để ý</h2></div>
        <div class="group">
          <div v-for="a in attention" :key="a.date" class="item">
            <span class="item__title num">{{ fmtDateShort(a.date) }}</span>
            <StatusChip v-if="a.status !== 'working'" :tone="conf(a).tone" :label="dayLabel(a)" />
            <span v-if="attentionLine(a)" class="item__line num">{{ attentionLine(a) }}</span>
            <span v-if="attentionNote(a)" class="item__meta">{{ attentionNote(a) }}</span>
          </div>
        </div>
      </section>

      <RouterLink :to="{ name: 'request-new', params: { kind: 'checkin' } }" class="btn btn--secondary btn--block fix">Gửi đơn sửa giờ</RouterLink>
    </template>
  </main>
</template>

<style scoped>
.sum { margin-block-start: 12px; background: var(--surface); border-radius: var(--r-lg); padding: 18px 20px; display: grid; gap: 10px; }

.late { background: var(--surface); border-radius: var(--r-lg); padding: 18px 20px; display: grid; gap: 8px; }
.late__title { font-size: var(--fs-label); line-height: var(--lh-label); font-weight: 600; color: var(--text-2); }
.late__value { font-size: var(--fs-page); font-weight: 600; line-height: 1.2; letter-spacing: -0.01em; }
.bar { display: flex; block-size: 8px; border-radius: 4px; background: var(--skeleton); overflow: hidden; margin-block: 4px; }
.bar__used { background: var(--data-used); }

.cal__head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-block-end: 8px; }
.cal__name { text-align: center; }
.cal__title { font-size: var(--fs-group); font-weight: 600; line-height: var(--lh-group); text-align: center; }
/* Chữ hệ thống rất to: "Tháng 12/2026" không vừa giữa hai nút (đo: tràn từ khoảng 170% ở 360px).
   Tên tháng lên hàng riêng, hai nút xuống hàng dưới, thay vì tách "Tháng" và số ra hai dòng. */
.cal { container: cal / inline-size; }
@container cal (inline-size < 12rem) {
  .cal__head { display: grid; grid-template-columns: auto auto; justify-content: space-between; row-gap: 4px; }
  .cal__name { grid-column: 1 / -1; grid-row: 1; }
}
.cal__grid {
  display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px;
  background: var(--surface); border-radius: var(--r-lg); padding: 8px;
}
.cal__dow { text-align: center; font-size: var(--fs-meta); font-weight: 600; color: var(--text-3); line-height: var(--lh-meta); padding-block-end: 4px; }
.cal__day {
  position: relative; display: grid; justify-items: center; align-content: start;
  min-block-size: 60px; padding: 8px 1px; border-radius: 12px;
  background: var(--field); color: var(--ink); cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease;
}
.cal__num { font-size: var(--fs-body); font-weight: 600; line-height: 1.3; white-space: nowrap; }
/* "1/12" ở mùng 1: phóng to chữ thì dừng ở cỡ vừa ô; chiều cao dòng giữ như các ô khác. */
.cal__num--month { font-size: min(var(--fs-body), 5cqi); line-height: calc(1.3 * var(--fs-body)); }
/* Bảy cột ở 360px: ô rộng khoảng 41px, nhãn hai chữ ("Nghỉ chiều", "Đang làm") xuống hai dòng thay vì thu nhỏ chữ. */
.cal__short { font-size: 0.6875rem; font-weight: 600; line-height: 1.2; text-align: center; }
/* Vùng chạm phủ cả khe giữa hai ô. */
label.cal__day::before { content: ''; position: absolute; inset: -2px; }
/* Chủ nhật nghỉ: nhẹ hơn ngày nghỉ phép. */
.cal__day--off { background: transparent; color: var(--text-2); box-shadow: inset 0 0 0 1px var(--hairline); }
.cal__day--off .cal__num { font-weight: 500; }
.cal__day--off .cal__short { color: var(--text-3); font-weight: 500; }
.cal__day--approved { background: var(--approved-bg); }
.cal__day--approved .cal__short { color: var(--approved-text); }
.cal__day--warning { background: var(--warning-bg); }
.cal__day--warning .cal__short { color: var(--warning-text); }
.cal__day--info { background: var(--info-bg); }
.cal__day--info .cal__short { color: var(--info-text); }
.cal__day--rejected { background: var(--rejected-bg); }
.cal__day--rejected .cal__short { color: var(--rejected-text); }
.cal__day--neutral { background: var(--neutral-bg); }
.cal__day--neutral .cal__short { color: var(--neutral-text); }
.cal__day--none { background: transparent; color: var(--text-3); cursor: default; box-shadow: inset 0 0 0 1px var(--hairline-strong); }
.cal__day--none .cal__num { font-weight: 400; }
/* Ngày đang chọn: viền mực 2px bên trong ô, giữ màu trạng thái để vẫn đọc được Đủ / Muộn… (người dùng 15/12/2026:
   chọn ngày khác phải thấy rõ ô đang chọn; nền khối mực cũ gần trùng nền thẻ ở giao diện tối).
   Hôm nay: chấm mực nhỏ ở góc trên phải; trình đọc màn hình đọc "hôm nay" trong nhãn ẩn. */
.cal__day.is-today::after {
  content: ''; position: absolute; inset-block-start: 5px; inset-inline-end: 5px;
  inline-size: 6px; block-size: 6px; border-radius: 50%; background: var(--ink);
}
.cal__day:has(input:checked) { box-shadow: inset 0 0 0 2px var(--ink); }
.cal__day:has(input:focus-visible) { outline: 3px solid var(--brand-red-ui); outline-offset: 2px; }
@media (forced-colors: active) {
  .cal__day:has(input:checked) { outline: 3px solid Highlight; }
  .cal__day.is-today::after { background: CanvasText; }
}
@media (prefers-reduced-motion: reduce) { .cal__day { transition: none; } }
/* Chữ phóng to: bỏ nhãn ngắn trong ô; trạng thái vẫn đọc được ở chú giải, phần chi tiết và nhãn cho trình đọc màn hình. */
@container page (inline-size < 20em) {
  .cal__short { display: none; }
}

.detail__holiday { font-size: var(--fs-body); line-height: var(--lh-body); font-weight: 500; }
.detail { margin-block-start: 16px; background: var(--surface); border-radius: var(--r-lg); padding: 16px 20px; }
.detail__body { display: grid; gap: 12px; }
@media (prefers-reduced-motion: no-preference) {
  .detail__body--next { animation: day-in 240ms ease-out; --from: 24px; }
  .detail__body--prev { animation: day-in 240ms ease-out; --from: -24px; }
}
@keyframes day-in { from { opacity: 0; translate: var(--from) 0; } }
.detail__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; }
.detail__date { font-weight: 600; font-size: var(--fs-row); line-height: var(--lh-row); }
.detail__times { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
.detail__times dt { display: inline-flex; align-items: center; gap: 6px; color: var(--text-2); font-size: var(--fs-label); line-height: var(--lh-label); }
.detail__times dd { font-size: var(--fs-stat); font-weight: 600; line-height: var(--lh-stat); }
.detail__times dd.time--forecast { font-weight: 500; }
.detail__times dd.none { color: var(--text-3); font-weight: 500; font-size: var(--fs-body); padding-block: 2px; }
.detail__off { color: var(--text-2); }
.detail__off strong { color: var(--warning-text); }
.item__line b:not(.time) { font-weight: 400; }
@container page (inline-size < 15em) { .detail__times { grid-template-columns: 1fr; } }

.fix { margin-block-start: 16px; text-wrap: balance; text-align: center; }
</style>
