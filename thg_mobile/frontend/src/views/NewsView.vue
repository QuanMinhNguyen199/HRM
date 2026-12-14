<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronRight, Newspaper, BriefcaseBusiness, FileUp, Plus, Building, MapPin } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import Segmented from '@/components/Segmented.vue'
import { api } from '@/api/index.js'
import { hasRole, can } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtRange, fmtDate, relativeTime } from '@/lib/dates.js'

const route = useRoute()
const router = useRouter()
// Tin tuyển dụng chỉ dành cho Phòng Nhân sự và trưởng bộ phận; nhân viên chỉ thấy bản tin.
const canSeeJobs = hasRole('hr') || hasRole('manager') || hasRole('director') || can('jobs.manage')
const tab = computed({
  get: () => (canSeeJobs && route.query.tab === 'jobs' ? 'jobs' : 'issues'),
  set: (v) => router.replace({ query: v === 'jobs' ? { tab: 'jobs' } : {} }),
})
const issues = useAsync(() => api.listIssues())
const jobs = useAsync(() => (canSeeJobs ? api.listJobs() : []))
// Chỉ Phòng Nhân sự đăng bản tin và tin tuyển dụng; nhân viên khác chỉ xem.
const isHr = computed(() => can('news.publish')) // nút đăng bản tin
const canPostJobs = computed(() => can('jobs.manage'))
const barAction = computed(() => {
  if (tab.value === 'issues') return isHr.value ? { to: { name: 'issue-upload' }, icon: FileUp, aria: 'Đăng bản tin từ PDF' } : null
  return canPostJobs.value ? { to: { name: 'job-new' }, icon: Plus, aria: 'Tạo tin tuyển dụng' } : null
})
// Một dòng meta: tuần (hoặc ngày phát hành), khoảng ngày và số bài.
const issueMeta = (i) => {
  const head = i.week ? `Tuần ${i.week}/${i.year} · ${i.range ? fmtRange(i.range.from, i.range.to) : ''}` : `Ngày ${fmtDate(i.publishedOn)}`
  return i.parse === 'pages' ? `${head} · dạng ảnh trang` : `${head} · ${i.articleCount} bài`
}
const tabs = computed(() => [
  { value: 'issues', label: 'Bản tin' },
  ...(canSeeJobs ? [{ value: 'jobs', label: 'Tuyển dụng' }] : []),
])
</script>

<template>
  <AppBar title="Tin tức" large>
    <!-- Thao tác đăng của Phòng Nhân sự ở thanh trên, đổi theo phần đang xem; người đọc không thấy nút này. -->
    <template v-if="barAction" #actions>
      <RouterLink :to="barAction.to" class="bar-action" :aria-label="barAction.aria" :title="barAction.aria">
        <component :is="barAction.icon" :size="24" aria-hidden="true" />
      </RouterLink>
    </template>
  </AppBar>
  <main id="main" class="page page--with-tabs">
    <Segmented v-if="tabs.length > 1" v-model="tab" :options="tabs" legend="Loại tin" class="switch" />

    <template v-if="tab === 'issues'">
      <States v-if="issues.loading.value && !issues.data.value" kind="loading" :rows="2" />
      <States v-else-if="issues.error.value && !issues.data.value" kind="error" :error="issues.error.value" @retry="issues.run" />
      <States v-if="!issues.loading.value && !issues.error.value && !issues.data.value?.length" :icon="Newspaper" title="Chưa có bản tin nào" :text="isHr ? 'Bấm nút tải lên ở góc trên để đăng bản tin đầu tiên từ file PDF.' : 'Bản tin sẽ hiện ở đây khi Phòng Nhân sự đăng.'" />
      <ul v-else-if="issues.data.value?.length" class="issues" role="list">
        <!-- Số mới nhất là khối mực nổi bật kèm "Trong số này"; các số cũ là thẻ xám. Không ảnh minh họa.
             Tên số là link, vùng bấm phủ cả thẻ (stretched link); từng bài trong "Trong số này" là link riêng nằm trên. -->
        <li v-for="(i, k) in issues.data.value" :key="i.id">
          <article class="issue" :class="{ 'issue--latest news-card': k === 0 }" :aria-labelledby="`iss-${i.id}`">
            <h2 :id="`iss-${i.id}`" class="issue__title"><RouterLink :to="{ name: 'issue', params: { id: i.id } }" class="issue__link">{{ i.title }}</RouterLink></h2>
            <p class="issue__meta num">{{ issueMeta(i) }}</p>
            <p v-if="i.summary" class="issue__sum">{{ i.summary }}</p>
            <div v-if="k === 0 && i.headlines?.length" class="inside">
              <h3 :id="`in-${i.id}`" class="inside__h">Trong số này</h3>
              <ul class="inside__list" role="list" :aria-labelledby="`in-${i.id}`">
                <li v-for="h in i.headlines" :key="h.id">
                  <RouterLink :to="{ name: 'article', params: { id: i.id, article: h.id } }" class="inside__link">
                    <span class="inside__t">{{ h.title }}</span>
                    <span v-if="h.source" class="inside__by">{{ h.source }}</span>
                  </RouterLink>
                </li>
              </ul>
            </div>
          </article>
        </li>
      </ul>
    </template>

    <template v-else>
      <States v-if="jobs.loading.value && !jobs.data.value" kind="loading" />
      <States v-else-if="jobs.error.value && !jobs.data.value" kind="error" :error="jobs.error.value" @retry="jobs.run" />
      <States
        v-else-if="!jobs.data.value?.length"
        :icon="BriefcaseBusiness"
        title="Hiện chưa có vị trí nào đang tuyển"
        :text="canPostJobs ? 'Bấm nút + ở góc trên, hoặc mở một đề nghị tuyển dụng đã duyệt trong tab Quản lý.' : 'Tin tuyển dụng nội bộ sẽ hiện ở đây khi Phòng Nhân sự đăng.'"
      />
      <div v-else class="group">
        <RouterLink v-for="j in jobs.data.value" :key="j.id" :to="{ name: 'job', params: { id: j.id } }" class="item">
          <span class="item__title">{{ j.title }}</span>
          <ChevronRight :size="20" class="row__chev item__end" aria-hidden="true" />
          <span class="item__line icon-facts">
            <span v-if="j.department"><Building :size="16" aria-hidden="true" /><span class="visually-hidden">Bộ phận</span> {{ j.department }}</span>
            <span v-if="j.location"><MapPin :size="16" aria-hidden="true" /><span class="visually-hidden">Địa điểm</span> {{ j.location }}</span>
          </span>
          <span class="item__meta">Đăng {{ relativeTime(j.postedAt ?? `${j.postedOn}T02:00:00Z`) }}</span>
        </RouterLink>
      </div>
    </template>
  </main>
</template>

<style scoped>
.switch { margin-block-end: 16px; }
.issues { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; }
.issue {
  position: relative;
  display: grid; gap: 6px; padding: 18px 20px; border-radius: var(--r-lg);
  background: var(--surface); color: var(--ink); min-inline-size: 0;
  transition: background-color var(--dur) var(--ease-out);
}
.issue__title { font-weight: 600; font-size: var(--fs-group); line-height: var(--lh-group); overflow-wrap: break-word; text-wrap: pretty; }
.issue__link { color: inherit; text-decoration: none; }
.issue__link::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
.issue__link:focus-visible { outline: none; }
.issue:has(.issue__link:focus-visible) { outline: 3px solid var(--brand-red-ui); outline-offset: 2px; }
@media (hover: hover) { .issue:has(.issue__link:hover) { background: var(--interactive-soft); } }
.issue:has(.issue__link:active) { background: var(--interactive-hover); }
.issue__meta { font-size: var(--fs-meta); line-height: var(--lh-meta); color: var(--text-3); }
.issue__sum { color: var(--text-2); font-size: var(--fs-secondary); line-height: var(--lh-secondary); overflow-wrap: break-word; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }

/* Số mới nhất: khối giấy có dải đỏ (.news-card, base.css), tên số lớn hơn. Khác hẳn thanh tab xanh than. */
.issue--latest { background: var(--news-paper); padding: 26px 20px 12px; gap: 8px; }
@media (hover: hover) { .issue--latest:has(.issue__link:hover) { background: var(--news-paper-hover); } }
.issue--latest:has(.issue__link:active) { background: var(--news-paper-pressed); }
.issue--latest .issue__title { font-size: var(--fs-read-title); line-height: var(--lh-read-title); letter-spacing: -0.01em; text-wrap: balance; }

/* Trong số này: ba bài đầu, mỗi bài mở thẳng bài đọc. Nằm trên vùng bấm của thẻ. */
.inside { position: relative; z-index: 1; margin-block-start: 10px; border-block-start: 1px solid var(--hairline); padding-block-start: 14px; }
.inside__h { font-size: var(--fs-meta); font-weight: 600; line-height: var(--lh-meta); color: var(--text-3); margin-block-end: 2px; }
.inside__list { list-style: none; margin: 0 -10px; padding: 0; }
.inside__list li { position: relative; }
.inside__list li + li::before { content: ''; position: absolute; inset-block-start: 0; inset-inline: 10px; border-block-start: 1px solid var(--hairline); }
.inside__link {
  display: grid; gap: 2px; min-block-size: var(--target-size); padding: 12px 10px; border-radius: var(--r-inner);
  color: var(--ink); text-decoration: none;
}
.inside__link:focus-visible { outline: 3px solid var(--brand-red-ui); outline-offset: -3px; }
@media (hover: hover) { .inside__link:hover { background: var(--news-paper-pressed); } }
.inside__link:active { background: var(--news-paper-pressed); }
.inside__t { font-weight: 500; line-height: var(--lh-label); text-wrap: pretty; overflow-wrap: break-word; }
.inside__by { font-size: var(--fs-meta); line-height: var(--lh-meta); color: var(--text-3); }
</style>
