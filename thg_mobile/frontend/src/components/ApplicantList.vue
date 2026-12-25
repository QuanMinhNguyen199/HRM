<script setup>
// Danh sách hồ sơ ứng tuyển (Job Applicant) trong tab Quản lý → Tuyển dụng → Hồ sơ ứng tuyển.
// Phòng Nhân sự và Ban Giám đốc thấy mọi hồ sơ; trưởng bộ phận chỉ thấy hồ sơ đã đạt vòng sàng lọc cho vị trí mình phụ trách.
// Ba vai trò cùng một cách chia nhóm, trùng tên với danh sách đề nghị tuyển dụng (25/12/2026): Việc của bạn, Đang xét duyệt,
// Lịch PV, và Đã loại mở bằng link.
import { computed } from 'vue'
import { ChevronRight, UserList } from '@/lib/icons.js'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import AlertText from '@/components/AlertText.vue'
import FilterChips from '@/components/FilterChips.vue'
import { useQueryState } from '@/composables/useQueryState.js'
import { can, session } from '@/stores/session.js'
import { fmtPlainDateTime, isFutureLocal, relativeTime } from '@/lib/dates.js'
import { initials } from '@/lib/format.js'
import { isSeen } from '@/lib/seen.js'
import { STAGE, OPINION, isMine, isTodo, stageWait } from '@/lib/applicants.js'

const props = defineProps({
  items: { type: Array, default: null }, // null khi chưa tải xong
  error: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  job: { type: String, default: '' }, // lọc theo một tin tuyển dụng (từ màn tin)
})
defineEmits(['retry'])
const isHr = can('applicants.manage') // Phòng Nhân sự, hoặc người được bật quyền sàng lọc hồ sơ

const rows = computed(() => (props.items ?? []).filter((a) => !props.job || a.jobId === props.job))
// Dòng người xem cần xử lý mà chưa mở thì có chấm "chưa xem".
const todo = isTodo
// Phòng Nhân sự: hồ sơ Ban Giám đốc đã quyết định (mời phỏng vấn, gửi thư từ chối) trước, rồi hồ sơ mới, tạm giữ sau cùng.
const MINE_ORDER = { reviewed: 0, approved: 0, declined: 0, shortlisted: 1, new: 2, hold: 3 }
const unseen = (a) => todo(a) && !isSeen('applicant', a.id)
// Lịch phỏng vấn ứng viên: sắp tới (gần nhất trước) rồi đã qua (mới nhất trước). Chỉ để xem, không có thao tác.
const interviews = computed(() => rows.value.filter((a) => a.stage === 'interview'))
const isUpcoming = (a) => !!a.interviewAt && isFutureLocal(a.interviewAt)
const schedule = computed(() => {
  const list = interviews.value
  return [
    { key: 'next', title: 'Sắp tới', rows: list.filter(isUpcoming).sort((a, b) => a.interviewAt.localeCompare(b.interviewAt)) },
    { key: 'past', title: 'Đã qua', rows: list.filter((a) => !isUpcoming(a)).sort((a, b) => (b.interviewAt ?? '').localeCompare(a.interviewAt ?? '')) },
  ].filter((g) => g.rows.length)
})
const placeOf = (a) => [!props.job && a.jobTitle, a.interviewPlace].filter(Boolean).join(' · ')
const groups = computed(() => {
  const r = rows.value
  return [
    { key: 'mine', title: 'Việc của bạn', rows: r.filter(isMine).sort((a, b) => MINE_ORDER[a.stage] - MINE_ORDER[b.stage]), empty: 'Không có việc cần làm.' },
    { key: 'open', title: 'Đang xét duyệt', short: 'Đang xét', rows: r.filter((a) => !isMine(a) && stageWait(a.stage)) },
    // 15/12/2026: chỉ để xem thông tin lịch đã gửi.
    { key: 'schedule', title: 'Lịch phỏng vấn', short: 'Lịch PV', rows: interviews.value },
    // 16/12/2026: Đã loại không nằm trong hàng chip (ít khi mở); mở bằng link "Đã loại" bên phải tiêu đề nhóm.
    { key: 'rejected', title: 'Đã loại', rows: r.filter((a) => a.stage === 'rejected'), archive: true },
  ]
})
const visibleGroups = computed(() => groups.value.filter((g, i) => g.rows.length || (i === 0 && rows.value.length)))
// Một nhóm một lúc, chọn bằng chip (?nhom=). Mặc định là nhóm đầu tiên có việc cần xử lý. Chip đang chọn không có chấm
// (FilterChips ẩn chấm của mục đang chọn), nên chỉ còn chấm ở nhóm khác có việc.
const view = useQueryState('nhom', () => visibleGroups.value.map((g) => g.key), () => (visibleGroups.value.find((g) => g.rows.some(todo)) ?? visibleGroups.value[0])?.key ?? '')
const current = computed(() => visibleGroups.value.find((g) => g.key === view.value))
const chipOptions = computed(() => visibleGroups.value.filter((g) => !g.archive).map((g) => ({ value: g.key, label: g.short ?? g.title, alert: g.rows.some(todo) ? 'có hồ sơ cần xử lý' : undefined })))
const archive = computed(() => visibleGroups.value.find((g) => g.archive && g.rows.length))
// Nhóm đang mở đã có chip được chọn ở trên thì tiêu đề nhóm chỉ còn cho trình đọc màn hình (không lặp chữ).
const scheduleHead = computed(() => current.value?.key === 'schedule' && schedule.value.length > 0)
const titleIsChip = computed(() => chipOptions.value.length > 1 && chipOptions.value.some((o) => o.value === view.value))
// Nhãn trên dòng chỉ có ở "Việc của bạn": Ban Giám đốc thấy ý kiến của trưởng bộ phận, Phòng Nhân sự thấy việc phải làm (sàng
// lọc, mời phỏng vấn, gửi thư từ chối, tạm giữ). Trưởng bộ phận chỉ có một loại việc nên không cần nhãn.
const chipOf = (g, a) => {
  if (g.key !== 'mine' || a.canReview) return null
  if (a.canApprove) return OPINION[a.opinion] ?? null
  return { tone: STAGE[a.stage].shortTone ?? STAGE[a.stage].tone, label: STAGE[a.stage].short }
}
const lower = (t) => t.replace(/^./, (c) => c.toLowerCase())
const metaOf = (g, a) => {
  // Bước đang chờ cùng chữ với chip và Quá trình xử lý ở màn chi tiết.
  const wait = g.key === 'open' ? stageWait(a.stage) : ''
  if (a.opinion && a.reviewer === session.me?.name) return [`Bạn thấy ${lower(OPINION[a.opinion].label)}`, wait && lower(wait)].filter(Boolean).join(' · ')
  if (wait) return a.stage === 'shortlisted' && a.reviewer ? `${wait} · ${a.reviewer.replaceAll(' ', '\u00A0')}` : wait
  if (a.canApprove && a.opinion) return `Ý kiến của ${a.reviewer}`
  // Ban Giám đốc đã quyết định: nhãn ghi kết quả, dòng này ghi việc Phòng Nhân sự phải làm.
  if (g.key === 'mine' && STAGE[a.stage].todo) return STAGE[a.stage].todo
  // Chỉ ghi thời gian nộp (người dùng 22/12/2026): ứng viên tự nộp qua website, nguồn gần như luôn giống nhau.
  return `Nộp ${relativeTime(a.appliedAt)}`
}
const jobTitle = computed(() => rows.value[0]?.jobTitle)
</script>

<template>
  <!-- Nút Thêm hồ sơ nằm ở thanh trên cùng (ManageSectionView), như nút thêm của ứng dụng iOS/Android. -->
  <p v-if="job" class="notice notice--info filter">
    <span>Đang xem hồ sơ của <strong>{{ jobTitle || 'một tin tuyển dụng' }}</strong>.</span>
    <RouterLink :to="{ name: 'manage-hiring', query: { xem: 'ho-so' } }" class="filter__clear">Xem tất cả</RouterLink>
  </p>

  <States v-if="loading && !items" kind="loading" />
  <States v-else-if="error && !items" kind="error" :error="error" @retry="$emit('retry')" />
  <template v-else-if="items">
    <States
      v-if="!rows.length"
      :icon="UserList"
      :title="job ? 'Tin này chưa có hồ sơ nào' : 'Chưa có hồ sơ ứng tuyển nào'"
      :text="isHr ? 'Bấm + để thêm hồ sơ từ email hoặc người giới thiệu.' : ''"
    />
    <template v-else>
      <FilterChips v-if="chipOptions.length > 1" v-model="view" :options="chipOptions" legend="Nhóm hồ sơ" />
      <!-- Lịch PV có tiêu đề nhóm riêng (Sắp tới…): link lưu trữ nằm ở hàng tiêu đề nhóm đầu tiên, không thêm một tiêu đề nữa. -->
      <div v-if="current && !scheduleHead" class="section__head">
        <!-- Có hàng chip: tên nhóm cỡ tiêu đề nhóm (như "Sắp tới" ở Lịch PV), link lưu trữ bên phải (16/12/2026). -->
        <h2 :id="`ap-${current.key}`" :class="titleIsChip ? 'grp__title' : 'section__title'">{{ current.archive ? 'Ứng viên đã loại' : 'Ứng viên' }}</h2>
        <RouterLink v-if="archive && view !== archive.key" :to="{ query: { ...$route.query, nhom: archive.key } }" class="section__link">
          {{ archive.title }}<ChevronRight :size="16" aria-hidden="true" />
        </RouterLink>
      </div>
      <section v-if="current" :key="current.key" :aria-labelledby="scheduleHead ? undefined : `ap-${current.key}`" :aria-label="scheduleHead ? current.title : undefined">
        <p v-if="!current.rows.length" class="meta empty-line">{{ current.empty }}</p>
        <!-- Lịch phỏng vấn: giờ hẹn là dòng chính, vị trí và địa điểm ở dòng phụ. -->
        <template v-else-if="current.key === 'schedule'">
          <section v-for="(g, i) in schedule" :key="g.key" class="sched" :aria-labelledby="`sc-${g.key}`">
            <div v-if="i === 0 && archive" class="section__head">
              <h3 :id="`sc-${g.key}`" class="grp__title">{{ g.title }}</h3>
              <RouterLink :to="{ query: { ...$route.query, nhom: archive.key } }" class="section__link">
                {{ archive.title }}<ChevronRight :size="16" aria-hidden="true" />
              </RouterLink>
            </div>
            <h3 v-else :id="`sc-${g.key}`" class="grp__title">{{ g.title }}</h3>
            <div class="group">
              <RouterLink v-for="a in g.rows" :key="a.id" :to="{ name: 'applicant', params: { id: a.id } }" class="item">
                <span class="avatar" aria-hidden="true">{{ initials(a.name) }}</span>
                <span class="item__title">{{ a.name }}</span>
                <ChevronRight :size="20" class="row__chev item__end" aria-hidden="true" />
                <span class="item__line num"><strong>{{ a.interviewAt ? fmtPlainDateTime(a.interviewAt) : 'Chưa ghi giờ' }}</strong></span>
                <span v-if="placeOf(a)" class="item__meta place">{{ placeOf(a) }}</span>
              </RouterLink>
            </div>
          </section>
        </template>
        <div v-else class="group">
          <RouterLink
            v-for="a in current.rows"
            :key="a.id"
            :to="{ name: 'applicant', params: { id: a.id } }"
            class="item"
            :class="{ 'item--unseen': unseen(a) }"
          >
            <span class="avatar" aria-hidden="true">{{ initials(a.name) }}</span>
            <span class="item__title"><AlertText :text="a.name" :alert="unseen(a) ? 'chưa xem' : ''" /></span>
            <StatusChip v-if="chipOf(current, a)" :tone="chipOf(current, a).tone" :label="chipOf(current, a).label" />
            <ChevronRight v-else :size="20" class="row__chev item__end" aria-hidden="true" />
            <span v-if="!job" class="item__line">{{ a.jobTitle }}</span>
            <span class="item__meta">{{ metaOf(current, a) }}</span>
          </RouterLink>
        </div>
      </section>
    </template>
  </template>
</template>

<style scoped>
.filter { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin-block-end: 12px; }
.filter span { flex: 1 1 12rem; }
.filter__clear { display: inline-flex; align-items: center; min-block-size: var(--target-size); font-weight: 600; color: var(--ink); text-decoration: underline; text-underline-offset: 3px; }
.sched + .sched { margin-block-start: 20px; }
/* Tên nhóm bên trái, link "Đã loại" bên phải. */
.section__head .section__link { margin-inline-start: auto; }
.place { overflow-wrap: anywhere; }
.empty-line { padding: 16px 20px; border-radius: var(--r-lg); background: var(--surface); }
</style>
