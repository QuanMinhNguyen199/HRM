<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronRight, Newspaper, BriefcaseBusiness, FileUp, Plus, Building, MapPin } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import Segmented from '@/components/Segmented.vue'
import { api } from '@/api/index.js'
import { hasRole } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtRange, fmtDate, relativeTime } from '@/lib/dates.js'

const route = useRoute()
const router = useRouter()
const tab = computed({
  get: () => (route.query.tab === 'jobs' ? 'jobs' : 'issues'),
  set: (v) => router.replace({ query: v === 'jobs' ? { tab: 'jobs' } : {} }),
})
const issues = useAsync(() => api.listIssues())
const jobs = useAsync(() => api.listJobs())
// Chỉ Phòng Nhân sự đăng bản tin và tin tuyển dụng; nhân viên khác chỉ xem.
const isHr = computed(() => hasRole('hr'))
const issueBadge = (i) => (i.week ? `W${i.week}` : fmtDate(i.publishedOn).slice(0, 5))
const issueTitle = (i) => (i.week ? `${i.title} · Tuần ${i.week}/${i.year}` : i.title)
const issueMeta = (i) => {
  const when = i.range ? fmtRange(i.range.from, i.range.to) : fmtDate(i.publishedOn)
  return i.parse === 'pages' ? `${when} · dạng ảnh trang` : `${when} · ${i.articleCount} bài`
}
const tabs = computed(() => [
  { value: 'issues', label: 'Bản tin' },
  { value: 'jobs', label: 'Tuyển dụng' },
])
</script>

<template>
  <AppBar title="Tin tức" large />
  <main id="main" class="page page--with-tabs">
    <Segmented v-model="tab" :options="tabs" legend="Loại tin" class="switch" />

    <template v-if="tab === 'issues'">
      <RouterLink v-if="isHr" :to="{ name: 'issue-upload' }" class="btn btn--primary btn--block cta">
        <FileUp :size="20" aria-hidden="true" /> Đăng bản tin từ PDF
      </RouterLink>
      <States v-if="issues.loading.value && !issues.data.value" kind="loading" :rows="2" />
      <States v-else-if="issues.error.value && !issues.data.value" kind="error" :error="issues.error.value" @retry="issues.run" />
      <States v-if="!issues.loading.value && !issues.error.value && !issues.data.value?.length" :icon="Newspaper" title="Chưa có bản tin nào" :text="isHr ? 'Tải file PDF lên để đăng bản tin đầu tiên.' : 'Bản tin sẽ hiện ở đây khi Phòng Nhân sự đăng.'" />
      <ul v-else-if="issues.data.value?.length" class="issues" role="list">
        <li v-for="i in issues.data.value" :key="i.id">
          <RouterLink :to="{ name: 'issue', params: { id: i.id } }" class="issue">
            <span class="issue__badge num" aria-hidden="true">{{ issueBadge(i) }}</span>
            <span class="issue__body">
              <span class="issue__title">{{ issueTitle(i) }}</span>
              <span class="meta num">{{ issueMeta(i) }}</span>
              <span v-if="i.summary" class="issue__sum">{{ i.summary }}</span>
            </span>
            <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
          </RouterLink>
        </li>
      </ul>
    </template>

    <template v-else>
      <RouterLink v-if="isHr" :to="{ name: 'job-new' }" class="btn btn--primary btn--block cta">
        <Plus :size="20" aria-hidden="true" /> Tạo tin tuyển dụng
      </RouterLink>
      <States v-if="jobs.loading.value && !jobs.data.value" kind="loading" />
      <States v-else-if="jobs.error.value && !jobs.data.value" kind="error" :error="jobs.error.value" @retry="jobs.run" />
      <States
        v-else-if="!jobs.data.value?.length"
        :icon="BriefcaseBusiness"
        title="Hiện chưa có vị trí nào đang tuyển"
        :text="isHr ? 'Tạo tin mới, hoặc mở một đề nghị tuyển dụng đã duyệt trong tab Quản lý.' : 'Tin tuyển dụng nội bộ sẽ hiện ở đây khi Phòng Nhân sự đăng.'"
      />
      <div v-else class="group">
        <RouterLink v-for="j in jobs.data.value" :key="j.id" :to="{ name: 'job', params: { id: j.id } }" class="row">
          <span class="row__body">
            <span class="row__title">{{ j.title }}</span>
            <span class="row__sub icon-facts">
              <span v-if="j.department"><Building :size="16" aria-hidden="true" /><span class="visually-hidden">Bộ phận</span> {{ j.department }}</span>
              <span v-if="j.location"><MapPin :size="16" aria-hidden="true" /><span class="visually-hidden">Địa điểm</span> {{ j.location }}</span>
            </span>
            <span class="meta">Đăng {{ relativeTime(j.postedAt ?? `${j.postedOn}T02:00:00Z`) }}</span>
          </span>
          <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
        </RouterLink>
      </div>
    </template>
  </main>
</template>

<style scoped>
.switch { margin-block-end: 16px; }
.cta { margin-block-end: 16px; }
.issues { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
.issue {
  display: flex; gap: 14px; align-items: flex-start;
  padding: 16px; border-radius: var(--r-lg); background: var(--surface); box-shadow: var(--shadow-card);
  color: inherit; text-decoration: none;
}
@media (hover: hover) { .issue:hover { background: var(--interactive-hover); } }
.issue:active { background: var(--interactive-pressed); }
.issue__badge {
  flex: none; display: grid; place-items: center;  
  border-radius: 8px; background: var(--ink); color: var(--on-ink); font-weight: 600; font-size: var(--fs-secondary);
  min-inline-size: 3.2em;
  min-block-size: 3.2em;
  padding: 0 0.3em;
  line-height: var(--lh-meta);
}
.issue__body { flex: 1; min-inline-size: 0; display: grid; gap: 4px; }
.issue__title { font-weight: 600; font-size: var(--fs-group); line-height: var(--lh-group); }
.issue__sum { color: var(--text-2); font-size: var(--fs-secondary); line-height: var(--lh-secondary); }
.issue .row__chev { margin-block-start: 16px; }
</style>
