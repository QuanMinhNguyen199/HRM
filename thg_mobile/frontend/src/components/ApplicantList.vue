<script setup>
// Danh sách hồ sơ ứng tuyển (Job Applicant) trong tab Quản lý → Tuyển dụng → Hồ sơ ứng tuyển.
// Phòng Nhân sự sàng lọc và quyết định mọi hồ sơ; trưởng bộ phận chỉ thấy hồ sơ đã đạt vòng hồ sơ cho vị trí mình
// đề nghị tuyển, và gửi ý kiến về Phòng Nhân sự.
import { computed } from 'vue'
import { ChevronRight, UserList } from '@/lib/icons.js'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import AlertText from '@/components/AlertText.vue'
import FilterChips from '@/components/FilterChips.vue'
import { useQueryState } from '@/composables/useQueryState.js'
import { can } from '@/stores/session.js'
import { fmtPlainDateTime, isFutureLocal, relativeTime } from '@/lib/dates.js'
import { initials } from '@/lib/format.js'
import { isSeen } from '@/lib/seen.js'
import { STAGE, SOURCE, OPINION, isTodo } from '@/lib/applicants.js'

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
const TODO_ORDER = { reviewed: 0, new: 1, hold: 2 }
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
  if (isHr) {
    return [
      // Ba nhóm, vừa một hàng ở 360px (14/12/2026: gộp "Sàng lọc" và "Có ý kiến" vì đều là việc của Phòng Nhân sự,
      // và "Có ý kiến" với "Chờ ý kiến" gần như trùng chữ). Chip trên từng dòng phân biệt Mới, Tạm giữ, ý kiến.
      // Hồ sơ đã có ý kiến (sẵn sàng quyết định) lên trước, rồi hồ sơ mới, rồi tạm giữ.
      { key: 'todo', title: 'Cần xử lý', rows: r.filter((a) => ['reviewed', 'new', 'hold'].includes(a.stage)).sort((a, b) => TODO_ORDER[a.stage] - TODO_ORDER[b.stage]),
        empty: 'Không có hồ sơ mới, tạm giữ hoặc đã có ý kiến trưởng bộ phận.' },
      { key: 'wait', title: 'Chờ ý kiến', rows: r.filter((a) => a.stage === 'shortlisted'),
        empty: 'Không có hồ sơ chờ trưởng bộ phận cho ý kiến.' },
      // 15/12/2026: "Đã xử lý" tách thành Lịch phỏng vấn (chỉ để xem thông tin lịch đã gửi) và Đã loại.
      { key: 'schedule', title: 'Lịch phỏng vấn', short: 'Lịch PV', rows: interviews.value, empty: 'Chưa mời ứng viên nào phỏng vấn.' },
      // 16/12/2026: Đã loại không nằm trong hàng chip (ít khi mở); mở bằng link "Đã loại" bên phải tiêu đề nhóm.
      { key: 'rejected', title: 'Đã loại', rows: r.filter((a) => a.stage === 'rejected'), archive: true },
    ]
  }
  return [
    // Nhãn chip ngắn (short) để ba chip vừa một hàng ở 375px; tiêu đề đầy đủ vẫn có cho trình đọc màn hình.
    { key: 'review', title: 'Cần bạn cho ý kiến', short: 'Cần ý kiến', rows: r.filter((a) => a.canReview), empty: 'Không có ứng viên nào chờ bạn.' },
    { key: 'sent', title: 'Đã gửi ý kiến', short: 'Đã gửi', rows: r.filter((a) => a.stage !== 'shortlisted') },
    // Trưởng bộ phận cũng xem được lịch phỏng vấn của ứng viên trong phạm vi mình.
    { key: 'schedule', title: 'Lịch phỏng vấn', short: 'Lịch PV', rows: interviews.value, empty: 'Chưa có ứng viên nào được mời phỏng vấn.' },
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
// Nhãn trên dòng: ở "Cần xử lý" nói hồ sơ đang ở đâu (Mới, Tạm giữ, hoặc ý kiến của trưởng bộ phận); ở nhóm khác chỉ
// gắn cho kết quả đã có.
const chipOf = (g, a) => {
  if (g.key === 'todo') return a.stage === 'reviewed' ? OPINION[a.opinion] : STAGE[a.stage]
  // Hồ sơ còn chờ Phòng Nhân sự thì ghi ở dòng meta; nhãn chỉ dành cho kết quả đã có.
  if (g.key === 'sent') return a.stage === 'reviewed' ? null : STAGE[a.stage]
  return a.stage === 'hold' ? STAGE[a.stage] : null
}
const metaOf = (g, a) => {
  if (g.key === 'wait') return `Chờ ${a.reviewer} cho ý kiến`
  if (g.key === 'todo' && a.stage === 'reviewed') return `Ý kiến của ${a.reviewer}`
  if (g.key === 'sent' && a.opinion) return `Bạn thấy ${OPINION[a.opinion].label.toLowerCase()}${a.stage === 'reviewed' ? ' · chờ Phòng Nhân sự' : ''}`
  return `${SOURCE[a.source] ?? SOURCE.other} · nộp ${relativeTime(a.appliedAt)}`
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
      :title="isHr ? (job ? 'Tin này chưa có hồ sơ nào' : 'Chưa có hồ sơ ứng tuyển nào') : 'Chưa có ứng viên nào cần bạn xem'"
      :text="isHr
        ? 'Hồ sơ nhận qua email hoặc người giới thiệu thì bấm + ở góc trên để thêm.'
        : 'Ứng viên đạt vòng hồ sơ cho vị trí bạn đề nghị tuyển sẽ hiện ở đây.'"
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
