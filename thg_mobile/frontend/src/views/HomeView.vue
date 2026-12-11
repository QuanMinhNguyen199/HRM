<script setup>
import { computed } from 'vue'
import { Bell, CalendarClock, CalendarDate, ChevronRight, ClockIn, ClockOut, Inbox, MessageSquareQuote, Plus, UserPlus, Building } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { session, hasRole } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDateLong, todayStr, fmtRange, fmtDate } from '@/lib/dates.js'
import { fmtNumber } from '@/lib/format.js'
import { REQUEST_KINDS, requestSummary } from '@/lib/requests.js'

import logoUrl from '@/assets/thg-logo.png'

const { data, error, loading, run } = useAsync(() => api.getHome())

const tasks = computed(() => {
  const d = data.value
  if (!d) return []
  const list = []
  // Mỗi việc một dòng: icon cho biết loại việc, không cần dòng giải thích bên dưới.
  if (d.approvalsPending) list.push({ to: { name: 'manage' }, icon: Inbox, title: `${d.approvalsPending} đơn chờ bạn duyệt` })
  if (d.requisitionsPending) list.push({ to: { name: 'manage', query: { tab: 'hiring' } }, icon: UserPlus, title: `${d.requisitionsPending} đề nghị tuyển dụng chờ duyệt` })
  if (d.feedbackPending) list.push({ to: hasRole('manager') ? { name: 'manage', query: { tab: 'appraisal' } } : { name: 'appraisal' }, icon: MessageSquareQuote, title: `${d.feedbackPending} phiếu nhận xét cần gửi` })
  return list
})

const bar = computed(() => {
  const a = data.value?.annual
  if (!a?.allocated) return null
  const pct = (n) => `${Math.max(0, (n / a.allocated) * 100)}%`
  return { used: pct(a.used), pending: pct(a.pending), remaining: pct(a.remaining) }
})


</script>

<template>
  <AppBar title="Trang chủ" large>
    <!-- Chỉ Trang chủ dùng logo; các màn khác giữ tên màn để người dùng biết mình đang ở đâu. -->
    <template #title>
      <img :src="logoUrl" alt="THE HE GEO" class="brand-logo" width="117" height="30" />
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
    <p class="today meta">
      {{ fmtDateLong(todayStr()) }}<template v-if="api.isDemo"> · dữ liệu minh họa</template>
    </p>

    <States v-if="loading && !data" kind="loading" :rows="3" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />

    <template v-else-if="data">
      <!-- Phép năm: tác vụ chính của nhân viên -->
      <section v-if="data.annual" class="leave" aria-labelledby="leave-title">
        <div class="leave__head">
          <h2 id="leave-title" class="leave__label">{{ data.annual.name }} còn lại</h2>
          <RouterLink :to="{ name: 'balances' }" class="section__link">Chi tiết</RouterLink>
        </div>
        <p class="leave__value num">
          {{ fmtNumber(data.annual.remaining) }}<span class="leave__unit"> / {{ fmtNumber(data.annual.allocated) }} ngày đã tích lũy</span>
        </p>
        <div v-if="bar" class="leave__bar" aria-hidden="true">
          <span class="seg seg--used" :style="{ inlineSize: bar.used }" />
          <span class="seg seg--pending" :style="{ inlineSize: bar.pending }" />
        </div>
        <ul class="leave__legend">
          <li><span class="key key--used" aria-hidden="true" />Đã nghỉ <b class="num">{{ fmtNumber(data.annual.used) }}</b></li>
          <li><span class="key key--pending" aria-hidden="true" />Đang chờ duyệt <b class="num">{{ fmtNumber(data.annual.pending) }}</b></li>
          <li v-if="data.compOff?.remaining != null">{{ data.compOff.name }} còn <b class="num">{{ fmtNumber(data.compOff.remaining) }}</b></li>
        </ul>
        <RouterLink :to="{ name: 'leave-new' }" class="btn btn--primary btn--block">
          <Plus :size="20" aria-hidden="true" /> Tạo đơn nghỉ phép
        </RouterLink>
        <p v-if="data.upcomingLeave" class="leave__next meta">
          <!-- Lịch có dấu tích chỉ khi đơn đã duyệt; đơn còn chờ dùng lịch trơn. -->
          <component :is="data.upcomingLeave.status === 'open' ? CalendarDate : CalendarClock" :size="16" aria-hidden="true" />
          <span><span class="visually-hidden">Lịch nghỉ sắp tới: </span>{{ data.upcomingLeave.fields.mode === 'hours' ? `${fmtRange(data.upcomingLeave.fields.date)} · ${data.upcomingLeave.fields.fromTime}–${data.upcomingLeave.fields.toTime}` : fmtRange(data.upcomingLeave.fields.from, data.upcomingLeave.fields.to) }}
          · {{ data.upcomingLeave.status === 'open' ? 'chờ duyệt' : 'đã duyệt' }}</span>
        </p>
      </section>

      <section class="section" aria-labelledby="att-title">
        <h2 id="att-title" class="visually-hidden">Chấm công hôm nay</h2>
        <div class="group">
          <RouterLink :to="{ name: 'attendance' }" class="row">
            <span class="row__body">
              <span class="row__title">Chấm công hôm nay</span>
              <span v-if="!data.today" class="row__sub">Chưa có dữ liệu</span>
              <!-- Icon đi kèm chữ "Vào"/"Ra": mũi tên vào/ra cửa chưa đủ rõ nếu đứng một mình. -->
              <span v-else class="row__sub icon-facts num">
                <span><ClockIn :size="16" aria-hidden="true" />Vào {{ data.today.in }}</span>
                <span><ClockOut :size="16" aria-hidden="true" />{{ data.today.out ? `Ra ${data.today.out}` : 'Chưa ra' }}</span>
              </span>
            </span>
            <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
          </RouterLink>
        </div>
      </section>

      <section v-if="tasks.length" class="section" aria-labelledby="task-title">
        <div class="section__head"><h2 id="task-title" class="section__title">Việc cần làm</h2></div>
        <div class="group">
          <RouterLink v-for="t in tasks" :key="t.title" :to="t.to" class="row row--has-icon">
            <span class="row__icon" aria-hidden="true"><component :is="t.icon" :size="20" /></span>
            <span class="row__body"><span class="row__title">{{ t.title }}</span></span>
            <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
          </RouterLink>
        </div>
      </section>

      <section v-if="data.myOpen.length" class="section" aria-labelledby="mine-title">
        <div class="section__head">
          <h2 id="mine-title" class="section__title">Đơn của bạn đang chờ duyệt</h2>
          <RouterLink :to="{ name: 'requests' }" class="section__link">Tất cả</RouterLink>
        </div>
        <div class="group">
          <RouterLink v-for="r in data.myOpen" :key="r.id" :to="{ name: 'request', params: { id: r.id } }" class="row row--has-icon">
            <span class="row__icon" aria-hidden="true"><component :is="REQUEST_KINDS[r.kind].icon" :size="20" /></span>
            <span class="row__body">
              <span class="row__title">{{ REQUEST_KINDS[r.kind].label }}</span>
              <span class="row__sub num">{{ requestSummary(r) }}</span>
            </span>
            <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
          </RouterLink>
        </div>
      </section>

      <section v-if="data.latestIssue" class="section" aria-labelledby="news-title">
        <div class="section__head">
          <h2 id="news-title" class="section__title">Bản tin mới nhất</h2>
          <RouterLink :to="{ name: 'news' }" class="section__link">Tất cả</RouterLink>
        </div>
        <RouterLink :to="{ name: 'issue', params: { id: data.latestIssue.id } }" class="issue">
          <span class="issue__week num" aria-hidden="true">{{ data.latestIssue.week ? `W${data.latestIssue.week}` : fmtDate(data.latestIssue.publishedOn).slice(0, 5) }}</span>
          <span class="issue__body">
            <span class="issue__title">{{ data.latestIssue.title }}<template v-if="data.latestIssue.week"> · Tuần {{ data.latestIssue.week }}</template></span>
            <span class="row__sub num">{{ data.latestIssue.range ? fmtRange(data.latestIssue.range.from, data.latestIssue.range.to) : fmtDate(data.latestIssue.publishedOn) }}<template v-if="data.latestIssue.articleCount"> · {{ data.latestIssue.articleCount }} bài</template></span>
            <span v-if="data.latestIssue.lead" class="issue__lead">{{ data.latestIssue.lead }}</span>
          </span>
          <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
        </RouterLink>
      </section>

      <section v-if="data.latestJobs.length" class="section" aria-labelledby="jobs-title">
        <div class="section__head">
          <h2 id="jobs-title" class="section__title">Vị trí đang tuyển</h2>
          <RouterLink :to="{ name: 'news', query: { tab: 'jobs' } }" class="section__link">Tất cả</RouterLink>
        </div>
        <div class="group">
          <RouterLink v-for="j in data.latestJobs" :key="j.id" :to="{ name: 'job', params: { id: j.id } }" class="row">
            <span class="row__body">
              <span class="row__title">{{ j.title }}</span>
              <span class="row__sub icon-facts num">
                <span><Building :size="16" aria-hidden="true" /><span class="visually-hidden">Bộ phận</span> {{ j.department }}</span>
                <span><CalendarDate :size="16" aria-hidden="true" /><span class="visually-hidden">Ngày đăng</span> {{ fmtDate(j.postedOn) }}</span>
              </span>
            </span>
            <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
          </RouterLink>
        </div>
      </section>
    </template>
  </main>
</template>

<style scoped>
.dot {
  position: absolute; inset-block-start: 10px; inset-inline-end: 10px;
  inline-size: 9px; block-size: 9px; border-radius: 50%;
  background: var(--brand-red); border: 2px solid var(--paper);
}
.today { padding-inline: 4px; margin-block: -4px 16px; }
/* Logo cao 30px trong thanh 64px; bỏ khoảng trống dòng của h1 để logo căn giữa theo chiều dọc. */
.brand-logo { display: block; block-size: 30px; inline-size: auto; }

/* Thẻ phép năm là điểm nhấn duy nhất của Trang chủ: nền mực, số trắng, nút đỏ (giống ngôn ngữ của thehegeo.com).
   Màu trên nền mực lấy từ nhóm token --on-ink-* (tương phản ghi ở base.css). */
.leave {
  background: var(--ink); color: var(--on-ink); box-shadow: var(--shadow-raised);
  border-radius: var(--r-lg); padding: 20px 16px 16px; display: grid; gap: 12px;
}
.leave__head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.leave__label { font-size: var(--fs-secondary); font-weight: 500; color: var(--on-ink-2); line-height: var(--lh-secondary); }
.leave__head .section__link { margin-inline-end: -4px; color: var(--on-ink); }
.leave__value { font-size: var(--fs-display); font-weight: 600; letter-spacing: -0.02em; line-height: var(--lh-display); color: var(--on-ink); }
.leave__unit { font-size: var(--fs-body); font-weight: 400; color: var(--on-ink-2); letter-spacing: 0; line-height: var(--lh-body); }
.leave__bar {
  display: flex; block-size: 8px; border-radius: 4px; overflow: hidden;
  background: var(--on-ink-track);
}
.seg--used { background: var(--on-ink-data-used); }
.seg--pending { background: var(--on-ink-data-pending); }
.leave__legend { list-style: none; display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: var(--fs-label); color: var(--on-ink-2); line-height: var(--lh-label); }
.leave__legend li { display: inline-flex; align-items: center; gap: 6px; }
.leave__legend b { color: var(--on-ink); font-weight: 500; }
.key { inline-size: 8px; block-size: 8px; border-radius: 2px; }
.key--used { background: var(--on-ink-data-used); }
.key--pending { background: var(--on-ink-data-pending); }
.leave .btn { margin-block-start: 8px; }
.leave__next { display: flex; justify-content: center; align-items: center; gap: 6px; color: var(--on-ink-2); }
.leave__next svg { flex: none; }

.issue {
  display: flex; align-items: center; gap: 16px;
  padding: 16px; border-radius: var(--r-lg);
  background: var(--surface); box-shadow: var(--shadow-card); color: inherit; text-decoration: none;
}
@media (hover: hover) { .issue:hover { background: var(--interactive-hover); } }
.issue:active { background: var(--interactive-pressed); }
.issue__week {
  flex: none; display: grid; place-items: center;
    border-radius: 8px;
  background: var(--ink); color: var(--on-ink); font-weight: 600; font-size: var(--fs-body);
  min-inline-size: 3em;
  min-block-size: 3em;
  padding: 0 0.3em;
  line-height: var(--lh-meta);
}
.issue__body { flex: 1; min-inline-size: 0; display: grid; gap: 2px; }
.issue__title { font-weight: 500; font-size: var(--fs-row); line-height: var(--lh-row); }
.issue__lead { font-size: var(--fs-secondary); color: var(--ink); margin-block-start: 4px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: var(--lh-secondary); }
</style>
