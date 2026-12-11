<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Inbox, ChevronRight, Plus, UserPlus, UsersThree } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import Segmented from '@/components/Segmented.vue'
import AlertText from '@/components/AlertText.vue'
import { api } from '@/api/index.js'
import { hasRole } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { REQUEST_KINDS, requestSummary } from '@/lib/requests.js'
import { relativeTime, fmtDate } from '@/lib/dates.js'
import { fmtNumber, fmtScore, initials } from '@/lib/format.js'
import { isSeen } from '@/lib/seen.js'

const route = useRoute()
const router = useRouter()
// Trưởng bộ phận: duyệt đơn, xem bộ phận, đánh giá nhân viên trong nhóm, gửi đề nghị tuyển dụng.
// Phòng Nhân sự: duyệt đề nghị tuyển dụng (chỉ thấy mục Tuyển dụng nếu không quản lý nhóm nào).
const isManager = hasRole('manager')
const isHr = hasRole('hr')
const tabs = [
  ...(isManager ? [{ value: 'approvals', label: 'Duyệt đơn' }, { value: 'team', label: 'Bộ phận' }, { value: 'appraisal', label: 'Đánh giá' }] : []),
  { value: 'hiring', label: 'Tuyển dụng' },
]
const tab = computed({
  get: () => (tabs.some((t) => t.value === route.query.tab) ? route.query.tab : tabs[0].value),
  set: (v) => router.replace({ query: v === tabs[0].value ? {} : { tab: v } }),
})

const approvals = useAsync(() => (isManager ? api.listApprovals() : null))
const team = useAsync(() => (isManager ? api.getTeam() : null))
const teamAppraisal = useAsync(() => (isManager ? api.getTeamAppraisals() : null))
// Nhóm theo việc của người quản lý: cần nhận xét trước, rồi đã nhận xét, cuối cùng là người chưa vào kỳ.
const appraisalGroups = computed(() => {
  const m = teamAppraisal.data.value?.members ?? []
  return [
    { key: 'todo', title: 'Cần bạn nhận xét', rows: m.filter((x) => x.feedback?.status === 'pending') },
    { key: 'done', title: 'Đã nhận xét', rows: m.filter((x) => x.feedback?.status === 'submitted') },
    { key: 'none', title: 'Chưa có trong kỳ đánh giá', rows: m.filter((x) => !x.inCycle) },
  ].filter((g) => g.rows.length)
})
const appraisalSummary = computed(() => {
  const m = (teamAppraisal.data.value?.members ?? []).filter((x) => x.inCycle)
  if (!m.length) return ''
  const self = m.filter((x) => x.selfDone).length
  const fb = m.filter((x) => x.feedback?.status === 'submitted').length
  return `${self}/${m.length} người đã tự đánh giá · bạn đã nhận xét ${fb}/${m.length}`
})
const hiring = useAsync(() => api.listRequisitions())

const pendingCount = computed(() => approvals.data.value?.pending.length ?? 0)
// Đề nghị Phòng Nhân sự cần quyết định. Tạm hoãn đã được xử lý một lần nên không tính, giống số trên thanh tab.
const hiringTodo = computed(() => (isHr ? (hiring.data.value?.open ?? []).filter((r) => r.status === 'open').length : 0))
// Đề nghị chờ Phòng Nhân sự quyết định mà người này chưa mở.
const unseenReq = (r) => isHr && r.status === 'open' && !isSeen('requisition', r.id)
// Chấm đỏ trên mục con nào đang góp vào số trên tab Quản lý.
const tabOptions = computed(() =>
  tabs.map((t) => ({
    ...t,
    alert:
      (t.value === 'approvals' && pendingCount.value && 'có đơn chờ bạn duyệt') ||
      (t.value === 'hiring' && hiringTodo.value && 'có đề nghị chờ bạn duyệt') ||
      undefined,
  })),
)
const reqLine = (r) => `${r.department} · cần ${r.positions} người`
const reqChip = (r) => {
  if (r.status === 'approved') return r.jobId ? { tone: 'approved', label: 'Đã đăng tin' } : { tone: 'approved', label: 'Đã duyệt, chưa đăng tin' }
  return null
}

const TODAY = {
  present: { label: 'Có mặt', tone: 'approved' },
  wfh: { label: 'Làm từ xa', tone: 'info' },
  leave: { label: 'Nghỉ phép', tone: 'neutral' },
  absent: { label: 'Chưa chấm công', tone: 'pending' },
}
const todayCounts = computed(() => {
  const list = team.data.value?.today ?? []
  const c = { present: 0, wfh: 0, leave: 0, absent: 0 }
  list.forEach((m) => c[m.today.status]++)
  return c
})
</script>

<template>
  <AppBar title="Quản lý" large />
  <main id="main" class="page page--with-tabs">
    <Segmented v-if="tabs.length > 1" v-model="tab" :options="tabOptions" legend="Mục quản lý" class="switch" />

    <!-- Duyệt đơn -->
    <template v-if="tab === 'approvals'">
      <States v-if="approvals.loading.value && !approvals.data.value" kind="loading" />
      <States v-else-if="approvals.error.value && !approvals.data.value" kind="error" :error="approvals.error.value" @retry="approvals.run" />
      <template v-else-if="approvals.data.value">
        <section class="section" aria-labelledby="p-title">
          <div class="section__head">
            <h2 id="p-title" class="section__title">Chờ bạn duyệt</h2>
            <span v-if="pendingCount" class="meta num">{{ pendingCount }} đơn</span>
          </div>
          <States v-if="!pendingCount" :icon="Inbox" title="Không còn đơn nào chờ duyệt" text="Đơn mới của nhóm sẽ hiện ở đây." />
          <div v-else class="group">
            <RouterLink
              v-for="r in approvals.data.value.pending"
              :key="r.id"
              :to="{ name: 'approval-detail', params: { id: r.id } }"
              class="row row--has-icon"
              :class="{ 'row--unseen': !isSeen('approval', r.id) }"
            >
              <span class="avatar" aria-hidden="true">{{ initials(r.employeeName) }}</span>
              <span class="row__body">
                <span class="row__title"><AlertText :text="r.employeeName" :alert="isSeen('approval', r.id) ? '' : 'chưa xem'" /></span>
                <span class="row__sub"><strong>{{ REQUEST_KINDS[r.kind].label }}</strong> · <span class="num">{{ requestSummary(r) }}</span></span>
                <span class="meta">Gửi {{ relativeTime(r.createdAt) }}</span>
              </span>
              <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
            </RouterLink>
          </div>
        </section>

        <section v-if="approvals.data.value.processed.length" class="section" aria-labelledby="d-title">
          <h2 id="d-title" class="section__title">Đã xử lý gần đây</h2>
          <div class="group">
            <RouterLink v-for="r in approvals.data.value.processed" :key="r.id" :to="{ name: 'approval-detail', params: { id: r.id } }" class="row row--has-icon">
              <span class="avatar" aria-hidden="true">{{ initials(r.employeeName) }}</span>
              <span class="row__body">
                <span class="row__title">{{ r.employeeName }}</span>
                <span class="row__sub">{{ REQUEST_KINDS[r.kind].label }} · <span class="num">{{ requestSummary(r) }}</span></span>
              </span>
              <StatusChip :status="r.status" />
            </RouterLink>
          </div>
        </section>
      </template>

    </template>

    <!-- Đánh giá nhân viên: mỗi người một mẫu theo cấp bậc (Appraisal Template) -->
    <template v-else-if="tab === 'appraisal'">
      <States v-if="teamAppraisal.loading.value && !teamAppraisal.data.value" kind="loading" />
      <States v-else-if="teamAppraisal.error.value && !teamAppraisal.data.value" kind="error" :error="teamAppraisal.error.value" @retry="teamAppraisal.run" />
      <template v-else-if="teamAppraisal.data.value">
        <States
          v-if="!appraisalSummary"
          :icon="UsersThree"
          title="Nhóm chưa có kỳ đánh giá nào đang mở"
          text="Phòng Nhân sự mở kỳ đánh giá và gán mẫu theo cấp bậc. Khi đó cả nhóm sẽ hiện ở đây."
        />
        <p v-else class="meta num appraisal-summary">{{ appraisalSummary }}</p>
        <section v-for="g in appraisalGroups" :key="g.key" class="section" :aria-labelledby="`ap-${g.key}`">
          <div class="section__head">
            <h2 :id="`ap-${g.key}`" class="section__title">{{ g.title }}</h2>
            <span class="meta num">{{ g.rows.length }} người</span>
          </div>
          <div class="group">
            <component
              :is="m.feedback ? 'RouterLink' : 'div'"
              v-for="m in g.rows"
              :key="m.employee.id"
              :to="m.feedback ? { name: 'feedback', params: { id: m.feedback.taskId } } : undefined"
              class="row row--has-icon"
            >
              <span class="avatar" aria-hidden="true">{{ initials(m.employee.name) }}</span>
              <span class="row__body">
                <span class="row__title">{{ m.employee.name }}</span>
                <span class="row__sub">{{ m.employee.designation }}<template v-if="m.template"> · cấp {{ m.template.level || m.template.title }}</template></span>
                <span v-if="m.inCycle" class="meta num">
                  {{ m.selfDone ? 'Đã tự đánh giá' : 'Chưa tự đánh giá' }}
                  · <template v-if="m.feedback.status === 'submitted'">điểm bạn chấm {{ fmtScore(m.feedback.score) }}/5</template>
                  <template v-else>hạn {{ fmtDate(m.dueDate) }}</template>
                </span>
                <span v-else class="meta">Phòng Nhân sự chưa gán mẫu đánh giá</span>
              </span>
              <!-- Trạng thái đã nói ở tiêu đề nhóm nên dòng không gắn nhãn lặp lại. -->
              <ChevronRight v-if="m.feedback" :size="20" class="row__chev" aria-hidden="true" />
            </component>
          </div>
        </section>
      </template>
    </template>

    <!-- Tuyển dụng: đề nghị tuyển dụng (Job Requisition) -->
    <template v-else-if="tab === 'hiring'">
      <RouterLink v-if="isManager" :to="{ name: 'requisition-new' }" class="btn btn--primary btn--block cta">
        <Plus :size="20" aria-hidden="true" /> Gửi đề nghị tuyển dụng
      </RouterLink>
      <States v-if="hiring.loading.value && !hiring.data.value" kind="loading" />
      <States v-else-if="hiring.error.value && !hiring.data.value" kind="error" :error="hiring.error.value" @retry="hiring.run" />
      <template v-else-if="hiring.data.value">
        <section class="section" aria-labelledby="h-open">
          <div class="section__head">
            <h2 id="h-open" class="section__title">{{ isHr ? 'Chờ bạn duyệt' : 'Đang chờ Phòng Nhân sự' }}</h2>
            <span v-if="hiring.data.value.open.length" class="meta num">{{ hiring.data.value.open.length }} đề nghị</span>
          </div>
          <States
            v-if="!hiring.data.value.open.length"
            :icon="UserPlus"
            :title="isHr ? 'Không có đề nghị nào chờ duyệt' : 'Chưa có đề nghị nào đang chờ'"
            :text="isHr ? 'Đề nghị tuyển dụng của các bộ phận sẽ hiện ở đây.' : 'Cần thêm người cho nhóm? Gửi đề nghị để Phòng Nhân sự xem xét.'"
          />
          <div v-else class="group">
            <RouterLink
              v-for="r in hiring.data.value.open"
              :key="r.id"
              :to="{ name: 'requisition', params: { id: r.id } }"
              class="row"
              :class="{ 'row--unseen': unseenReq(r) }"
            >
              <span class="row__body">
                <span class="row__title"><AlertText :text="r.designation" :alert="unseenReq(r) ? 'chưa xem' : ''" /></span>
                <span class="row__sub num">{{ reqLine(r) }}</span>
                <span class="meta">{{ r.requestedBy }} · gửi {{ relativeTime(r.createdAt) }}</span>
              </span>
              <StatusChip v-if="r.status === 'on_hold'" status="on_hold" />
              <ChevronRight v-else :size="20" class="row__chev" aria-hidden="true" />
            </RouterLink>
          </div>
        </section>

        <section v-if="hiring.data.value.processed.length" class="section" aria-labelledby="h-done">
          <h2 id="h-done" class="section__title">Đã xử lý</h2>
          <div class="group">
            <RouterLink v-for="r in hiring.data.value.processed" :key="r.id" :to="{ name: 'requisition', params: { id: r.id } }" class="row">
              <span class="row__body">
                <span class="row__title">{{ r.designation }}</span>
                <span class="row__sub num">{{ reqLine(r) }}</span>
              </span>
              <StatusChip v-if="reqChip(r)" :tone="reqChip(r).tone" :label="reqChip(r).label" />
              <StatusChip v-else :status="r.status" />
            </RouterLink>
          </div>
        </section>
      </template>
    </template>

    <!-- Bộ phận -->
    <template v-else>
      <States v-if="team.loading.value && !team.data.value" kind="loading" />
      <States v-else-if="team.error.value && !team.data.value" kind="error" :error="team.error.value" @retry="team.run" />
      <template v-else-if="team.data.value">
        <section class="section" aria-labelledby="t-title">
          <h2 id="t-title" class="section__title">Hôm nay</h2>
          <dl class="tiles">
            <div v-for="(conf, key) in TODAY" :key="key" class="tile">
              <dt>{{ conf.label }}</dt>
              <dd class="num">{{ todayCounts[key] }}</dd>
            </div>
          </dl>
          <div class="group">
            <div v-for="m in team.data.value.today" :key="m.id" class="row row--has-icon">
              <span class="avatar" aria-hidden="true">{{ initials(m.name) }}</span>
              <span class="row__body">
                <span class="row__title">{{ m.name }}</span>
                <span class="row__sub">
                  {{ m.designation }}<template v-if="m.today.in"> · vào <span class="num">{{ m.today.in }}</span></template><template v-if="m.today.note"> · {{ m.today.note }}</template>
                </span>
              </span>
              <StatusChip :tone="TODAY[m.today.status].tone" :label="TODAY[m.today.status].label" />
            </div>
          </div>
        </section>

        <section class="section" aria-labelledby="l-title">
          <h2 id="l-title" class="section__title">Quỹ phép năm của nhóm</h2>
          <p class="meta legend">
            <span class="key key--used" aria-hidden="true"></span> Đã dùng
            <span class="key key--pending" aria-hidden="true"></span> Chờ duyệt
            <span class="key key--left" aria-hidden="true"></span> Còn lại
          </p>
          <p class="meta legend-note">Số ngày đã tích lũy tới nay: mỗi tháng làm việc chính thức cộng 1 ngày, tối đa 12 ngày/năm.</p>
          <div class="group">
            <div v-for="m in team.data.value.leave" :key="m.id" class="bal">
              <div class="bal__head">
                <span class="bal__name">{{ m.name }}</span>
                <span v-if="m.remaining == null" class="bal__left">Chưa có phép năm</span>
                <span v-else class="num bal__left"><strong>{{ fmtNumber(Math.max(0, m.remaining)) }}</strong> / {{ fmtNumber(m.allocated) }} ngày còn lại</span>
              </div>
              <div
                v-if="m.remaining != null"
                class="bar"
                role="img"
                :aria-label="`Đã dùng ${fmtNumber(m.used)}, chờ duyệt ${fmtNumber(m.pending)}, còn lại ${fmtNumber(m.remaining)} trên ${fmtNumber(m.allocated)} ngày`"
              >
                <span class="bar__used" :style="{ inlineSize: `${(m.used / m.allocated) * 100}%` }" />
                <span class="bar__pending" :style="{ inlineSize: `${(m.pending / m.allocated) * 100}%` }" />
              </div>
              <p v-if="m.probation" class="meta">Đang thử việc. Phép năm áp dụng từ khi ký hợp đồng chính thức.</p>
            </div>
          </div>
        </section>
      </template>
    </template>
  </main>
</template>

<style scoped>
.switch { margin-block-end: 16px; }
.cta { margin-block-end: 8px; }
.tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 0 0 12px; }
.tile { box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-md); padding: 10px 10px 8px; min-inline-size: 0; }
.tile dt { font-size: var(--fs-meta); color: var(--text-2); line-height: var(--lh-meta); }
.tile dd { font-size: var(--fs-stat); font-weight: 600; margin: 2px 0 0; line-height: var(--lh-stat); }
/* Ngưỡng theo em để chữ phóng to thì ô thống kê cũng chuyển sang 2 cột sớm hơn. */
@media (max-width: 30em) {
  .tiles { grid-template-columns: repeat(2, 1fr); }
  .tile { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
  .tile dd { margin: 0;  }
}

.legend-note { padding-inline: 4px; margin-block: -4px 8px; }
.legend { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; margin-block-end: 8px; padding-inline: 4px; }
.key { inline-size: 10px; block-size: 10px; border-radius: 2px; margin-inline-start: 8px; }
.key:first-child { margin-inline-start: 0; }
.key--used { background: var(--data-used); }
.key--pending { background: var(--data-pending); }
.key--left { background: var(--hairline); }

.bal { padding: 12px 16px; }
.bal + .bal { border-block-start: 1px solid var(--hairline); }
.bal__head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px; margin-block-end: 8px; }
.bal__name { font-weight: 600; }
.bal__left { color: var(--text-2); font-size: var(--fs-label); line-height: var(--lh-label); }
.bal__left strong { color: var(--ink); }
.bar { display: flex; block-size: 8px; border-radius: 4px; background: var(--hairline); overflow: hidden; }
.bar__used { background: var(--data-used); }
.bar__pending { background: var(--data-pending); }
.appraisal-summary { padding: 0 4px; margin-block-end: -8px; }
</style>
