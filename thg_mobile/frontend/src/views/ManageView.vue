<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Inbox, ChevronRight, Plus, UserPlus, UsersThree } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import Segmented from '@/components/Segmented.vue'
import FilterChips from '@/components/FilterChips.vue'
import { useQueryState } from '@/composables/useQueryState.js'
import AlertText from '@/components/AlertText.vue'
import ApplicantList from '@/components/ApplicantList.vue'
import AttendanceBoard from '@/components/AttendanceBoard.vue'
import { isTodo } from '@/lib/applicants.js'
import { api } from '@/api/index.js'
import { hasRole } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { REQUEST_KINDS, requestParts } from '@/lib/requests.js'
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
  // Phòng Nhân sự: chấm công toàn công ty, sửa giờ của bất kỳ ai (giữ log máy, bắt buộc lý do).
  ...(isHr ? [{ value: 'attendance', label: 'Chấm công' }] : []),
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
// Hồ sơ ứng tuyển: Phòng Nhân sự sàng lọc hồ sơ mới, trưởng bộ phận cho ý kiến hồ sơ đã đạt.
const applicants = useAsync(() => api.listApplicants())
const applicantTodo = computed(() => (applicants.data.value ?? []).filter(isTodo).length)

// Tab Tuyển dụng có hai phần: đề nghị tuyển dụng của trưởng bộ phận, và hồ sơ ứng tuyển của người ngoài.
const hiringView = computed({
  get: () => (route.query.xem === 'ho-so' ? 'applicants' : 'requisitions'),
  set: (v) => {
    const { xem, tin, nhom, ...rest } = route.query
    router.replace({ query: { ...rest, ...(v === 'applicants' ? { xem: 'ho-so' } : {}) } })
  },
})
const jobFilter = computed(() => (typeof route.query.tin === 'string' ? route.query.tin : ''))

const pendingCount = computed(() => approvals.data.value?.pending.length ?? 0)

// Mỗi mục con chỉ hiện một danh sách; chip ở đầu chọn nhóm (?nhom=), thay cho nhiều nhóm xếp chồng phải cuộn dài.
const apView = useQueryState('nhom', ['pending', 'processed'], 'pending')
const apOptions = computed(() => [
  { value: 'pending', label: 'Chờ bạn duyệt', alert: pendingCount.value ? 'có đơn chờ bạn duyệt' : undefined },
  { value: 'processed', label: 'Đã xử lý gần đây' },
])
const teamView = useQueryState('nhom', ['today', 'attendance', 'leave'], 'today')
const teamOptions = [{ value: 'today', label: 'Hôm nay' }, { value: 'attendance', label: 'Chấm công' }, { value: 'leave', label: 'Quỹ phép năm' }]
const appraisalView = useQueryState('nhom', () => appraisalGroups.value.map((g) => g.key), () => appraisalGroups.value[0]?.key ?? 'todo')
const appraisalOptions = computed(() => appraisalGroups.value.map((g) => ({ value: g.key, label: g.title, alert: g.key === 'todo' ? 'có phiếu cần bạn nhận xét' : undefined })))
const appraisalGroup = computed(() => appraisalGroups.value.find((g) => g.key === appraisalView.value))
const reqView = useQueryState('nhom', ['open', 'processed'], 'open')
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
      (t.value === 'hiring' && applicantTodo.value && 'có hồ sơ ứng tuyển cần xử lý') ||
      undefined,
  })),
)
const reqOptions = computed(() => [
  { value: 'open', label: isHr ? 'Chờ bạn duyệt' : 'Đang chờ Phòng Nhân sự', alert: hiringTodo.value ? 'có đề nghị chờ bạn duyệt' : undefined },
  { value: 'processed', label: 'Đã xử lý' },
])
const hiringOptions = computed(() => [
  { value: 'requisitions', label: 'Đề nghị tuyển dụng', alert: hiringTodo.value ? 'có đề nghị chờ bạn duyệt' : undefined },
  { value: 'applicants', label: 'Hồ sơ ứng tuyển', alert: applicantTodo.value ? 'có hồ sơ cần xử lý' : undefined },
])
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
        <FilterChips v-model="apView" :options="apOptions" legend="Nhóm đơn" />
        <section v-if="apView === 'pending'" aria-labelledby="p-title">
          <h2 id="p-title" class="visually-hidden">Chờ bạn duyệt</h2>
          <p v-if="pendingCount" class="meta num chips-meta"><strong>{{ pendingCount }} đơn chờ bạn duyệt</strong>, mới nhất ở trên</p>
          <States v-if="!pendingCount" :icon="Inbox" title="Không còn đơn nào chờ duyệt" text="Đơn mới của nhóm sẽ hiện ở đây." />
          <div v-else class="group">
            <RouterLink
              v-for="r in approvals.data.value.pending"
              :key="r.id"
              :to="{ name: 'approval-detail', params: { id: r.id } }"
              class="item"
              :class="{ 'item--unseen': !isSeen('approval', r.id) }"
            >
              <span class="avatar" aria-hidden="true">{{ initials(r.employeeName) }}</span>
              <span class="item__title"><AlertText :text="r.employeeName" :alert="isSeen('approval', r.id) ? '' : 'chưa xem'" /></span>
              <ChevronRight :size="20" class="row__chev item__end" aria-hidden="true" />
              <span class="item__line"><strong>{{ REQUEST_KINDS[r.kind].label }}</strong> · <span class="num">{{ requestParts(r).when }}</span></span>
              <span class="item__meta">{{ [requestParts(r).detail, `Gửi ${relativeTime(r.createdAt)}`].filter(Boolean).join(' · ') }}</span>
            </RouterLink>
          </div>
        </section>

        <section v-else aria-labelledby="d-title">
          <h2 id="d-title" class="visually-hidden">Đã xử lý gần đây</h2>
          <p v-if="approvals.data.value.processed.length" class="meta num chips-meta">{{ approvals.data.value.processed.length }} đơn bạn đã duyệt hoặc từ chối gần đây</p>
          <States v-if="!approvals.data.value.processed.length" :icon="Inbox" title="Chưa có đơn nào được xử lý" text="Đơn bạn duyệt hoặc từ chối sẽ hiện ở đây." />
          <div v-else class="group">
            <RouterLink v-for="r in approvals.data.value.processed" :key="r.id" :to="{ name: 'approval-detail', params: { id: r.id } }" class="item">
              <span class="avatar" aria-hidden="true">{{ initials(r.employeeName) }}</span>
              <span class="item__title">{{ r.employeeName }}</span>
              <StatusChip :status="r.status" />
              <span class="item__line"><strong>{{ REQUEST_KINDS[r.kind].label }}</strong> · <span class="num">{{ requestParts(r).when }}</span></span>
              <span v-if="requestParts(r).detail" class="item__meta">{{ requestParts(r).detail }}</span>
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
        <template v-else>
        <FilterChips v-if="appraisalOptions.length > 1" v-model="appraisalView" :options="appraisalOptions" legend="Nhóm nhân viên" />
        <p class="meta num chips-meta">{{ appraisalSummary }}</p>
        <section v-if="appraisalGroup" :key="appraisalGroup.key" :aria-labelledby="`ap-${appraisalGroup.key}`">
          <h2 :id="`ap-${appraisalGroup.key}`" class="visually-hidden">{{ appraisalGroup.title }}, {{ appraisalGroup.rows.length }} người</h2>
          <div class="group">
            <component
              :is="m.feedback ? 'RouterLink' : 'div'"
              v-for="m in appraisalGroup.rows"
              :key="m.employee.id"
              :to="m.feedback ? { name: 'feedback', params: { id: m.feedback.taskId } } : undefined"
              class="item"
            >
              <span class="avatar" aria-hidden="true">{{ initials(m.employee.name) }}</span>
              <span class="item__title">{{ m.employee.name }}</span>
              <!-- Trạng thái đã nói ở tiêu đề nhóm nên dòng không gắn nhãn lặp lại. -->
              <ChevronRight v-if="m.feedback" :size="20" class="row__chev item__end" aria-hidden="true" />
              <span class="item__line">{{ m.employee.designation }}<template v-if="m.template"> · cấp {{ m.template.level || m.template.title }}</template></span>
              <span v-if="m.inCycle" class="item__meta num">
                {{ m.selfDone ? 'Đã tự đánh giá' : 'Chưa tự đánh giá' }}
                · <template v-if="m.feedback.status === 'submitted'">điểm bạn chấm {{ fmtScore(m.feedback.score) }}/5</template>
                <span v-else class="nowrap">hạn {{ fmtDate(m.dueDate) }}</span>
              </span>
              <span v-else class="item__meta">Phòng Nhân sự chưa gán mẫu đánh giá</span>
            </component>
          </div>
        </section>
        </template>
      </template>
    </template>

    <!-- Tuyển dụng: đề nghị tuyển dụng (Job Requisition) -->
    <!-- Chấm công toàn công ty (Phòng Nhân sự) -->
    <template v-else-if="tab === 'attendance'">
      <AttendanceBoard scope="company" can-edit />
    </template>

    <template v-else-if="tab === 'hiring'">
      <Segmented v-model="hiringView" :options="hiringOptions" legend="Phần tuyển dụng" class="switch" />

      <ApplicantList
        v-if="hiringView === 'applicants'"
        :items="applicants.data.value"
        :error="applicants.error.value"
        :loading="applicants.loading.value"
        :job="jobFilter"
        @retry="applicants.run"
      />

      <template v-else>
      <RouterLink v-if="isManager" :to="{ name: 'requisition-new' }" class="btn btn--primary btn--block cta">
        <Plus :size="20" aria-hidden="true" /> Gửi đề nghị tuyển dụng
      </RouterLink>
      <States v-if="hiring.loading.value && !hiring.data.value" kind="loading" />
      <States v-else-if="hiring.error.value && !hiring.data.value" kind="error" :error="hiring.error.value" @retry="hiring.run" />
      <template v-else-if="hiring.data.value">
        <FilterChips v-model="reqView" :options="reqOptions" legend="Nhóm đề nghị tuyển dụng" />
        <section v-if="reqView === 'open'" aria-labelledby="h-open">
          <h2 id="h-open" class="visually-hidden">{{ isHr ? 'Chờ bạn duyệt' : 'Đang chờ Phòng Nhân sự' }}</h2>
          <p v-if="hiring.data.value.open.length" class="meta num chips-meta"><template v-if="isHr"><strong>{{ hiring.data.value.open.length }} đề nghị</strong> chờ bạn duyệt hoặc đang tạm hoãn</template><template v-else>{{ hiring.data.value.open.length }} đề nghị đang chờ Phòng Nhân sự</template></p>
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
              class="item"
              :class="{ 'item--unseen': unseenReq(r) }"
            >
              <span class="item__title"><AlertText :text="r.designation" :alert="unseenReq(r) ? 'chưa xem' : ''" /></span>
              <StatusChip v-if="r.status === 'on_hold'" status="on_hold" />
              <ChevronRight v-else :size="20" class="row__chev item__end" aria-hidden="true" />
              <span class="item__line num">{{ reqLine(r) }}</span>
              <span class="item__meta">{{ r.requestedBy }} · gửi {{ relativeTime(r.createdAt) }}</span>
            </RouterLink>
          </div>
        </section>

        <section v-else aria-labelledby="h-done">
          <h2 id="h-done" class="visually-hidden">Đã xử lý</h2>
          <p v-if="hiring.data.value.processed.length" class="meta num chips-meta">{{ hiring.data.value.processed.length }} đề nghị đã duyệt, từ chối hoặc đã tuyển đủ</p>
          <States v-if="!hiring.data.value.processed.length" :icon="UserPlus" title="Chưa có đề nghị nào được xử lý" text="Đề nghị đã duyệt hoặc từ chối sẽ hiện ở đây." />
          <div v-else class="group">
            <RouterLink v-for="r in hiring.data.value.processed" :key="r.id" :to="{ name: 'requisition', params: { id: r.id } }" class="item">
              <span class="item__title">{{ r.designation }}</span>
              <StatusChip v-if="reqChip(r)" :tone="reqChip(r).tone" :label="reqChip(r).label" />
              <StatusChip v-else :status="r.status" />
              <span class="item__line num">{{ reqLine(r) }}</span>
            </RouterLink>
          </div>
        </section>
      </template>
      </template>
    </template>

    <!-- Bộ phận -->
    <template v-else>
      <States v-if="team.loading.value && !team.data.value" kind="loading" />
      <States v-else-if="team.error.value && !team.data.value" kind="error" :error="team.error.value" @retry="team.run" />
      <template v-else-if="team.data.value">
        <FilterChips v-model="teamView" :options="teamOptions" legend="Thông tin bộ phận" />
        <section v-if="teamView === 'today'" aria-labelledby="t-title">
          <h2 id="t-title" class="visually-hidden">Hôm nay</h2>
          <div class="today-card">
            <dl class="stats">
              <div v-for="(conf, key) in TODAY" :key="key">
                <dt>{{ conf.label }}</dt>
                <dd class="num">{{ todayCounts[key] }}</dd>
              </div>
            </dl>
          </div>
          <div class="group">
            <div v-for="m in team.data.value.today" :key="m.id" class="item">
              <span class="avatar" aria-hidden="true">{{ initials(m.name) }}</span>
              <span class="item__title">{{ m.name }}</span>
              <StatusChip :tone="TODAY[m.today.status].tone" :label="TODAY[m.today.status].label" />
              <span class="item__line">{{ m.designation }}</span>
              <span v-if="m.today.in || m.today.note" class="item__meta"><template v-if="m.today.in">Vào <span class="num">{{ m.today.in }}</span></template><template v-if="m.today.in && m.today.note"> · </template>{{ m.today.note }}</span>
            </div>
          </div>
        </section>

        <section v-else-if="teamView === 'attendance'" aria-label="Chấm công của bộ phận">
          <AttendanceBoard scope="team" />
        </section>

        <section v-else aria-labelledby="l-title">
          <h2 id="l-title" class="visually-hidden">Quỹ phép năm của nhóm</h2>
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
/* Bốn số của hôm nay trong một khối (.stats chung): đủ chỗ thì một hàng, thiếu thì 2×2, nhãn không xuống dòng. */
.today-card { margin: 0 0 12px; padding: 16px 20px; background: var(--surface); border-radius: var(--r-lg); }

.legend-note { padding-inline: 4px; margin-block: -4px 8px; }
.legend { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; margin-block-end: 8px; padding-inline: 4px; }
.key { inline-size: 10px; block-size: 10px; border-radius: 2px; margin-inline-start: 8px; }
.key:first-child { margin-inline-start: 0; }
.key--used { background: var(--data-used); }
.key--pending { background: var(--data-pending); }
.key--left { background: var(--skeleton); }

.bal { padding: 12px 16px; }
.bal + .bal { border-block-start: 1px solid var(--hairline); }
.bal__head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px; margin-block-end: 8px; }
.bal__name { font-weight: 600; }
.bal__left { color: var(--text-2); font-size: var(--fs-label); line-height: var(--lh-label); }
.bal__left strong { color: var(--ink); }
.bar { display: flex; block-size: 8px; border-radius: 4px; background: var(--skeleton); overflow: hidden; }
.bar__used { background: var(--data-used); }
.bar__pending { background: var(--data-pending); }
</style>
