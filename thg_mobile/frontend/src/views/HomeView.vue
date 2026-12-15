<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowUpRight, Bell, ChevronRight, ClockIn, DoorOpen, ClockOut, Inbox, MessageSquareQuote, Plus, UserPlus, UserList, ClipboardCheck, ForkKnife } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { session, hasRole, attendanceTracked, filesRequests } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { useCutoffRefresh } from '@/composables/useCutoffRefresh.js'
import { fmtDateLong, todayStr, fmtRange, fmtDate, greeting } from '@/lib/dates.js'
import { fmtNumber, fmtDuration, firstName } from '@/lib/format.js'
import { REQUEST_KINDS, STATUS, requestParts, upcomingLeaveParts } from '@/lib/requests.js'
import DayLeaveNote from '@/components/DayLeaveNote.vue'
import { reasonLabel, saveLunchDays } from '@/lib/lunch.js'
import { FEATURES } from '@/lib/features.js'
import OutingPanel from '@/components/OutingPanel.vue'
import { requiredOutLabel } from '@/lib/attendance.js'

import logoLight from '@/assets/thg-logo.png'
// Nền tối: chữ THE HE của logo đổi từ xanh than sang trắng ấm để đọc được, phần đỏ giữ nguyên.
import logoDark from '@/assets/thg-logo-on-dark.png'
import { resolvedScheme } from '@/lib/theme.js'

const { data, error, loading, run } = useAsync(() => api.getHome())
function updateAttendance(day) {
  if (!data.value?.today || data.value.today.date !== day.date) return
  const difference = day.shortMinutes - data.value.today.shortMinutes
  let late = data.value.late
  if (late && difference) {
    const total = Math.max(0, late.total + difference)
    late = { ...late, total, used: Math.min(total, late.allowance), over: Math.max(0, total - late.allowance) }
  }
  data.value = { ...data.value, today: day, late }
}

const tasks = computed(() => {
  const d = data.value
  if (!d) return []
  const list = []
  // Mỗi việc một dòng, số đứng đầu để quét nhanh; icon cho biết loại việc.
  if (d.approvalsPending) list.push({ to: { name: 'manage-approvals' }, icon: Inbox, count: d.approvalsPending, title: 'đơn chờ bạn duyệt' })
  // Mỗi dòng mở đúng nhóm "Việc của bạn" của danh sách, không mở trang chung.
  const hiringTodo = { name: 'manage-hiring', query: { nhom: 'mine' } }
  const resTodo = { name: 'manage-resignations', query: { nhom: 'todo' } }
  if (d.requisitionsPending) list.push({ to: hiringTodo, icon: UserPlus, count: d.requisitionsPending, title: 'đề nghị tuyển dụng chờ duyệt' })
  if (d.requisitionsUnposted) list.push({ to: hiringTodo, icon: UserPlus, count: d.requisitionsUnposted, title: 'đề nghị tuyển dụng đã duyệt, chờ đăng tin' })
  if (d.applicantsNew) list.push({ to: { name: 'applicants' }, icon: UserList, count: d.applicantsNew, title: 'hồ sơ ứng tuyển cần bạn xử lý' })
  if (d.applicantsToReview) list.push({ to: { name: 'applicants' }, icon: UserList, count: d.applicantsToReview, title: 'ứng viên chờ bạn cho ý kiến' })
  // Đơn xin nghỉ việc đang tạm ẩn (lib/features.js) thì không hiện các việc của nó.
  if (FEATURES.resignation && d.resignationsPending) list.push({ to: resTodo, icon: DoorOpen, count: d.resignationsPending, title: 'đơn nghỉ việc chờ duyệt' })
  if (FEATURES.resignation && d.exitToSchedule) list.push({ to: resTodo, icon: DoorOpen, count: d.exitToSchedule, title: 'người nghỉ việc chưa hẹn phỏng vấn' })
  if (FEATURES.resignation && d.clearanceMine) list.push({ to: resTodo, icon: DoorOpen, count: d.clearanceMine, title: 'mục bàn giao nghỉ việc chưa xong' })
  // Phiếu xác nhận ngày công: nhân viên chưa trả lời; người phát hành có phiếu bị báo sai.
  if (d.workdaysPending) list.push({ to: { name: 'pay' }, icon: ClipboardCheck, count: d.workdaysPending, title: 'phiếu ngày công chờ bạn xác nhận' })
  if (d.workdaysDisputed) list.push({ to: { name: 'manage-workdays' }, icon: ClipboardCheck, count: d.workdaysDisputed, title: 'phiếu ngày công bị báo sai' })
  if (d.feedbackPending) list.push({ to: hasRole('manager') ? { name: 'manage-appraisal' } : { name: 'appraisal' }, icon: MessageSquareQuote, count: d.feedbackPending, title: 'phiếu nhận xét cần gửi' })
  return list
})

const upcoming = computed(() => (data.value?.upcomingLeave ? upcomingLeaveParts(data.value.upcomingLeave.fields) : null))
const bar = computed(() => {
  const a = data.value?.annual
  if (!a?.allocated) return null
  const pct = (n) => `${Math.max(0, (n / a.allocated) * 100)}%`
  return { used: pct(a.used), pending: pct(a.pending), remaining: pct(a.remaining) }
})


// Cơm trưa hôm nay (15/12/2026): chỉ hôm nay, không hiện ngày mai (người dùng chốt). Trước giờ chốt bật/tắt được;
// qua giờ chốt hiện "Đã chốt lúc …", công tắc khóa. Ngày nghỉ, làm từ xa, công tác, lễ: ghi lý do, không có công tắc.
// Cuối tuần không có khối này. Cả kỳ ở màn Cơm trưa. Giờ chốt lấy từ server (lunchToday.cutoff).
const lunch = computed(() => data.value?.lunchToday ?? null)
const setLunch = (patch) => { data.value = { ...data.value, lunchToday: { ...lunch.value, ...patch } } }
const lunchBusy = ref(false)
// Tới giờ chốt (kể cả khi mở lại app sau giờ chốt): khóa công tắc tại chỗ, không cần tải lại cả Trang chủ.
const { arm } = useCutoffRefresh(() => setLunch({ locked: true }))
watch(lunch, (l) => arm(l && !l.locked && !l.reason ? l.cutoff : null), { immediate: true })
const lunchTitle = computed(() => {
  const l = lunch.value
  if (!l) return ''
  return l.reason ? `Hôm nay: ${reasonLabel(l.reason)}` : `Hôm nay ${l.eat ? 'có ăn' : 'không ăn'}`
})
const lunchHint = computed(() => {
  const l = lunch.value
  if (!l) return ''
  if (l.reason) return 'Không tính suất ăn'
  return l.locked ? `Đã chốt lúc ${l.cutoff}` : `Đổi trước ${l.cutoff} hôm nay`
})
async function toggleLunch(e) {
  const el = e.target
  lunchBusy.value = true
  const res = await saveLunchDays([lunch.value.date], el.checked)
  const today = res?.days.find((d) => d.date === lunch.value.date)
  if (today) setLunch(today)
  lunchBusy.value = false
  el.checked = !!lunch.value?.eat // dữ liệu không đổi (lỗi, đã chốt) thì Vue không vẽ lại công tắc
}
</script>

<template>
  <AppBar title="Trang chủ" large>
    <!-- Chỉ Trang chủ dùng logo; các màn khác giữ tên màn để người dùng biết mình đang ở đâu. -->
    <template #title>
      <img :src="resolvedScheme === 'dark' ? logoDark : logoLight" alt="THE HE GEO" class="brand-logo" width="117" height="30" />
      <span class="visually-hidden"> · Trang chủ</span>
    </template>
    <template #actions>
      <RouterLink :to="{ name: 'notifications' }" class="icon-btn" :aria-label="session.unread ? `Thông báo, ${session.unread} chưa đọc` : 'Thông báo'">
        <Bell :size="24" aria-hidden="true" />
        <span v-if="session.unread" class="dot" aria-hidden="true" />
      </RouterLink>
    </template>
  </AppBar>

  <main id="main" class="page page--with-tabs">
    <div class="hello">
      <p class="meta">{{ fmtDateLong(todayStr()) }}</p>
      <p class="hello__name">{{ greeting() }}<template v-if="session.me?.name">, {{ firstName(session.me.name) }}</template></p>
    </div>

    <States v-if="loading && !data" kind="loading" :rows="3" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />

    <template v-else-if="data">
      <!-- Phép năm: điểm nhấn duy nhất của Trang chủ (PRODUCT.md: số dư phép là việc nhân viên xem nhiều nhất, giả định chưa đo). -->
      <!-- Ban Giám đốc tạm thời không gửi đơn (14/12/2026): không có thẻ phép và danh sách đơn của mình. -->
      <!-- Bấm vào bất kỳ đâu trên thẻ để mở Số dư phép: link mũi tên phủ cả thẻ bằng ::after; nút Tạo đơn nằm trên lớp phủ nên vẫn bấm riêng. -->
      <section v-if="data.annual && filesRequests()" class="leave" aria-labelledby="leave-title">
        <div class="leave__head">
          <h2 id="leave-title" class="leave__label">{{ data.annual.name }} còn lại</h2>
          <RouterLink :to="{ name: 'balances' }" class="leave__link" aria-label="Xem số dư các loại nghỉ" title="Số dư phép"><ArrowUpRight :size="20" aria-hidden="true" /></RouterLink>
        </div>
        <p class="leave__value num">
          {{ fmtNumber(data.annual.remaining) }}<span class="leave__unit"> ngày</span>
        </p>
        <p class="leave__calc num">Đã tích lũy {{ fmtNumber(data.annual.allocated) }} ngày</p>
        <div v-if="bar" class="leave__bar" aria-hidden="true">
          <span class="seg seg--used" :style="{ inlineSize: bar.used }" />
          <span class="seg seg--pending" :style="{ inlineSize: bar.pending }" />
        </div>
        <dl class="leave__stats">
          <div><dt><span class="key key--used" aria-hidden="true" />Đã nghỉ</dt><dd class="num">{{ fmtNumber(data.annual.used) }}</dd></div>
          <div><dt><span class="key key--pending" aria-hidden="true" />Đang chờ duyệt</dt><dd class="num">{{ fmtNumber(data.annual.pending) }}</dd></div>
          <div v-if="data.compOff?.remaining != null"><dt>{{ data.compOff.name }} còn</dt><dd class="num">{{ fmtNumber(data.compOff.remaining) }}</dd></div>
        </dl>
        <RouterLink :to="{ name: 'leave-new' }" class="btn btn--primary btn--block">
          <Plus :size="20" aria-hidden="true" /> Tạo đơn nghỉ phép
        </RouterLink>
        <!-- Sắp nghỉ: hai dòng chữ, không icon. Dòng 1 ngày/buổi và trạng thái, dòng 2 giờ và số ngày. Cho xuống dòng khi chữ to;
             chỉ khung giờ giữ liền; dấu · dính vào cụm trước để không đứng đầu dòng. -->
        <p v-if="upcoming" class="leave__next">
          <span class="leave__next-line">Sắp nghỉ: <span class="num">{{ upcoming.when }}</span>&nbsp;· {{ STATUS[data.upcomingLeave.status]?.label ?? data.upcomingLeave.status }}</span>
          <span class="leave__next-line num"><template v-if="upcoming.time"><span class="nowrap">{{ upcoming.time }}</span>&nbsp;· </template>{{ upcoming.days }}<template v-if="upcoming.half">&nbsp;· {{ upcoming.half }}</template></span>
        </p>
      </section>

      <!-- Việc cần làm đứng trước Cơm trưa (người dùng 15/12/2026). -->
      <section v-if="tasks.length" class="section" aria-labelledby="task-title">
        <div class="section__head"><h2 id="task-title" class="section__title">Việc cần làm</h2></div>
        <div class="group">
          <RouterLink v-for="t in tasks" :key="t.title" :to="t.to" class="row row--has-icon row--task">
            <span class="row__icon" aria-hidden="true"><component :is="t.icon" :size="20" /></span>
            <span class="row__body"><span class="row__title"><b class="num">{{ t.count }}</b> {{ t.title }}</span></span>
            <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
          </RouterLink>
        </div>
      </section>

      <!-- Cơm trưa hôm nay: mặc định có ăn, tắt trước 10:20 nếu không ăn. -->
      <section v-if="lunch" class="section" aria-labelledby="lunch-title">
        <div class="section__head">
          <h2 id="lunch-title" class="section__title">Cơm trưa</h2>
          <RouterLink :to="{ name: 'lunch' }" class="section__link">Cả tháng</RouterLink>
        </div>
        <div class="group">
          <div class="row row--has-icon">
            <span class="row__icon" aria-hidden="true"><ForkKnife :size="20" /></span>
            <label class="row__body" for="lunch-today">
              <span class="row__title num">{{ lunchTitle }}</span>
              <span class="row__sub num">{{ lunchHint }}</span>
            </label>
            <input v-if="!lunch.reason" id="lunch-today" type="checkbox" switch role="switch" class="toggle-switch" :checked="lunch.eat"
                   :disabled="lunch.locked || lunchBusy" @change="toggleLunch" />
          </div>
        </div>
      </section>

      <!-- Ban Giám đốc không chấm công (14/12/2026): server trả attendanceTracked = false thì bỏ cả khối. -->
      <section v-if="(data.attendanceTracked ?? attendanceTracked()) !== false" class="section" aria-labelledby="att-title">
        <div class="section__head">
          <h2 id="att-title" class="section__title">Chấm công</h2>
          <RouterLink :to="{ name: 'attendance' }" class="section__link">Bảng công</RouterLink>
        </div>
        <div v-if="!data.today" class="att att--empty">
          <p class="lead">Chưa có giờ vào hôm nay.</p>
        </div>
        <div v-else class="att num">
          <dl class="att__cells">
          <div class="att__cell">
            <dt><ClockIn :size="16" aria-hidden="true" />Vào</dt>
            <dd v-if="data.today.in" class="time" :class="data.today.lateMinutes ? 'time--off' : 'time--ok'">{{ data.today.in }}</dd>
            <dd v-else class="att__none">Chưa chấm</dd>
          </div>
          <div class="att__cell">
            <template v-if="data.today.out">
              <dt><ClockOut :size="16" aria-hidden="true" />Ra</dt>
              <dd class="time" :class="data.today.earlyMinutes ? 'time--off' : 'time--ok'">{{ data.today.out }}</dd>
            </template>
            <template v-else-if="data.today.requiredOut">
              <dt><ClockOut :size="16" aria-hidden="true" />Dự kiến đủ công</dt>
              <dd class="time--forecast">{{ requiredOutLabel(data.today) }}</dd>
            </template>
            <template v-else>
              <dt><ClockOut :size="16" aria-hidden="true" />Ra</dt>
              <dd class="att__none">Chưa chấm</dd>
            </template>
          </div>
          </dl>
          <DayLeaveNote :day="data.today" today />
          <p v-if="data.today.personalOutingMinutes && data.today.requiredOut" class="att__note meta">Việc riêng hôm nay {{ fmtDuration(data.today.personalOutingMinutes) }} · Đã cộng giờ bù</p>
          <p v-if="data.late" class="att__note meta">
            <template v-if="data.late.over">Vượt quỹ đi muộn <strong class="att__over">{{ fmtDuration(data.late.over) }}</strong></template>
            <template v-else>Quỹ đi muộn còn <strong>{{ fmtDuration(data.late.allowance - data.late.total) }}</strong></template>
          </p>
        </div>
      </section>

      <OutingPanel v-if="(data.attendanceTracked ?? attendanceTracked()) !== false" compact :attendance="data.today" @attendance="updateAttendance" />

      <section v-if="data.myOpen.length && filesRequests()" class="section" aria-labelledby="mine-title">
        <div class="section__head">
          <h2 id="mine-title" class="section__title">Đơn chờ duyệt</h2>
          <RouterLink :to="{ name: 'requests' }" class="section__go" aria-label="Xem tất cả đơn của bạn" title="Tất cả đơn"><ArrowUpRight :size="20" aria-hidden="true" /></RouterLink>
        </div>
        <div class="group">
          <RouterLink v-for="r in data.myOpen" :key="r.id" :to="{ name: 'request', params: { id: r.id } }" class="item">
            <span class="row__icon" aria-hidden="true"><component :is="REQUEST_KINDS[r.kind].icon" :size="20" /></span>
            <span class="item__title">{{ REQUEST_KINDS[r.kind].label }}</span>
            <span class="item__line num">{{ requestParts(r).when }}</span>
            <span v-if="requestParts(r).detail" class="item__meta">{{ requestParts(r).detail }}</span>
          </RouterLink>
        </div>
      </section>

      <section v-if="data.latestIssue" class="section" aria-labelledby="news-title">
        <div class="section__head">
          <h2 id="news-title" class="section__title">Bản tin mới nhất</h2>
          <RouterLink :to="{ name: 'news' }" class="section__go" aria-label="Xem tất cả bản tin" title="Tất cả bản tin"><ArrowUpRight :size="20" aria-hidden="true" /></RouterLink>
        </div>
        <RouterLink :to="{ name: 'issue', params: { id: data.latestIssue.id } }" class="issue news-card">
          <span class="issue__meta meta num">
            <template v-if="data.latestIssue.week">Tuần {{ data.latestIssue.week }} · </template>{{ data.latestIssue.range ? fmtRange(data.latestIssue.range.from, data.latestIssue.range.to) : fmtDate(data.latestIssue.publishedOn) }}<template v-if="data.latestIssue.articleCount"> · {{ data.latestIssue.articleCount }} bài</template>
          </span>
          <span class="issue__title">{{ data.latestIssue.title }}</span>
          <span v-if="data.latestIssue.lead" class="issue__lead">{{ data.latestIssue.lead }}</span>
        </RouterLink>
      </section>

      <section v-if="data.latestJobs.length" class="section" aria-labelledby="jobs-title">
        <div class="section__head">
          <h2 id="jobs-title" class="section__title">Vị trí đang tuyển</h2>
          <RouterLink :to="{ name: 'news', query: { tab: 'jobs' } }" class="section__go" aria-label="Xem tất cả tin tuyển dụng" title="Tất cả tin tuyển dụng"><ArrowUpRight :size="20" aria-hidden="true" /></RouterLink>
        </div>
        <div class="group">
          <RouterLink v-for="j in data.latestJobs" :key="j.id" :to="{ name: 'job', params: { id: j.id } }" class="item">
            <span class="item__title">{{ j.title }}</span>
            <span class="item__line">{{ j.department }}</span>
            <span class="item__meta num">Đăng ngày {{ fmtDate(j.postedOn) }}</span>
          </RouterLink>
        </div>
      </section>
    </template>
  </main>
</template>

<style scoped>
.dot {
  position: absolute; inset-block-start: 10px; inset-inline-end: 10px;
  inline-size: 10px; block-size: 10px; border-radius: 50%;
  background: var(--brand-red-ui); border: 2px solid var(--surface);
}
.brand-logo { display: block; block-size: 30px; inline-size: auto; }

.hello { padding-inline: 4px; margin-block: -8px 20px; display: grid; gap: 2px; }
.hello__name { font-size: var(--fs-entity); font-weight: 600; line-height: var(--lh-entity); letter-spacing: -0.01em; }

/* Khối phép năm: một khối mực duy nhất trên nền sáng. Màu chữ trên nền mực lấy từ nhóm --on-ink-* (tương phản ghi ở base.css). */
.leave {
  position: relative;
  background: var(--ink-block); color: var(--on-ink);
  border-radius: var(--r-lg); padding: 20px 20px 16px; display: grid; gap: 4px;
  transition: background-color var(--dur) var(--ease-out);
}
/* Cả thẻ là vùng bấm của link Số dư phép. Hover, nhấn và focus vẽ trên thẻ, không trên lớp phủ. */
.leave__link::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
.leave__link:focus-visible { outline: none; }
.leave:has(.leave__link:focus-visible) { outline: 3px solid var(--brand-red-ui); outline-offset: 3px; }
@media (hover: hover) { .leave:has(.leave__link:hover) { background: var(--ink-block-hover); } }
.leave:has(.leave__link:active) { background: var(--ink-block-pressed); }
.leave > .btn { position: relative; z-index: 1; }
.leave__head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.leave__label { font-size: var(--fs-secondary); font-weight: 500; color: var(--on-ink-2); line-height: var(--lh-secondary); }
.leave__link {
  flex: none; display: grid; place-items: center;
  inline-size: var(--target-size); block-size: var(--target-size); margin-inline-end: -6px;
  border-radius: 50%; color: var(--on-ink); text-decoration: none; background: var(--on-ink-hover);
}
@media (hover: hover) { .leave__link:hover { background: var(--on-ink-pressed); } }
.leave__link:active { background: rgb(255 255 255 / 0.28); }
.leave__value { font-size: 3.5rem; font-weight: 600; letter-spacing: -0.03em; line-height: 1; color: var(--on-ink); margin-block-start: 4px; }
.leave__unit { font-size: var(--fs-group); font-weight: 500; color: var(--on-ink-2); letter-spacing: 0; }
.leave__calc { font-size: var(--fs-label); line-height: var(--lh-label); color: var(--on-ink-2); }
.leave__bar {
  display: flex; block-size: 8px; border-radius: 4px; overflow: hidden; margin-block: 14px 12px;
  background: var(--on-ink-track);
}
.seg--used { background: var(--on-ink-data-used); }
.seg--pending { background: var(--on-ink-data-pending); }
.leave__stats { display: flex; flex-wrap: wrap; gap: 8px 24px; }
.leave__stats > div { display: grid; gap: 2px; }
.leave__stats dt { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-meta); line-height: var(--lh-meta); color: var(--on-ink-2); }
.leave__stats dd { font-size: var(--fs-group); font-weight: 600; line-height: var(--lh-group); color: var(--on-ink); }
.key { inline-size: 8px; block-size: 8px; border-radius: 2px; flex: none; }
.key--used { background: var(--on-ink-data-used); }
.key--pending { background: var(--on-ink-data-pending); }
.leave > .btn { margin-block-start: 16px; }
.leave__next { display: grid; justify-items: center; color: var(--on-ink-2); font-size: var(--fs-meta); line-height: var(--lh-meta); margin-block-start: 8px; text-align: center; text-wrap: balance; }
.leave__next-line { display: block; max-inline-size: 100%; }

.row--task .row__title b { font-weight: 700; margin-inline-end: 2px; }

/* Chấm công hôm nay: hai giờ lớn cạnh nhau, ghi chú quỹ đi muộn ở dưới. */
.att {
  display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px;
  background: var(--surface); border-radius: var(--r-lg); padding: 16px 20px;
}
.att--empty { display: block; }
.att__cells { display: contents; }
.att__cell { display: grid; gap: 2px; }
.att__cell dt { display: inline-flex; align-items: center; gap: 6px; color: var(--text-2); font-size: var(--fs-label); line-height: var(--lh-label); }
.att__cell dd { font-size: var(--fs-stat); font-weight: 600; line-height: var(--lh-stat); }
.att__cell dd.time--forecast { font-weight: 500; }
.att__cell dd.att__none { font-size: var(--fs-body); font-weight: 500; color: var(--text-2); line-height: var(--lh-stat); padding-block: 2px; }
.att__note { grid-column: 1 / -1; color: var(--text-2); }
.att :deep(.dln) { grid-column: 1 / -1; }
@container page (inline-size < 15em) { .att { grid-template-columns: 1fr; } }

/* Bản tin: thẻ đọc trên nền giấy có dải đỏ (.news-card), tiêu đề và tóm tắt lên trước. */
.issue {
  position: relative;
  display: grid; gap: 6px; padding: 22px 20px 18px; border-radius: var(--r-lg);
  text-decoration: none;
}
@media (hover: hover) { .issue:hover { background: var(--news-paper-hover); } }
.issue:active { background: var(--news-paper-pressed); }
.issue__title { font-weight: 600; font-size: var(--fs-group); line-height: var(--lh-group); }
.issue__lead { font-size: var(--fs-secondary); color: var(--text-2); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; line-height: var(--lh-secondary); }
.meta strong.att__over { color: var(--rejected-text); }
</style>
