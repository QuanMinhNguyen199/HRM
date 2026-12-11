<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronRight, ImageOff } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtRange, fmtDate } from '@/lib/dates.js'

const route = useRoute()
const { data: issue, error, loading, run } = useAsync(() => api.getIssue(route.params.id))
const count = computed(() => issue.value?.sections.reduce((n, s) => n + s.articles.length, 0) ?? 0)
// Bản tin tuần có số tuần; bản tin ngày (đăng từ PDF) chỉ có ngày phát hành.
const barTitle = computed(() => (issue.value?.week ? `Bản tin tuần ${issue.value.week}` : 'Bản tin'))
const when = computed(() => {
  const i = issue.value
  if (!i) return ''
  return i.week ? `Tuần ${i.week}/${i.year} · ${fmtRange(i.range.from, i.range.to)}` : `Ngày ${fmtDate(i.publishedOn)}`
})
</script>

<template>
  <AppBar :heading="false" :title="barTitle" :back="{ name: 'news' }" />
  <main id="main" class="page">
    <States v-if="loading && !issue" kind="loading" :rows="5" />
    <States v-else-if="error && !issue" kind="error" :error="error" @retry="run" />

    <template v-else-if="issue">
      <header class="masthead">
        <p class="meta">{{ [issue.publisher, issue.classification].filter(Boolean).join(' · ') }}</p>
        <h1 class="masthead__title">{{ issue.title }}</h1>
        <p v-if="issue.subtitle" class="masthead__sub">{{ issue.subtitle }}</p>
        <p class="meta num">{{ when }}<template v-if="count"> · {{ count }} bài</template></p>
        <p v-if="issue.summary" class="masthead__sum">{{ issue.summary }}</p>
      </header>

      <!-- PDF dạng scan: đọc bằng ảnh trang ngay trong app -->
      <div v-if="issue.parse === 'pages'" class="pages">
        <template v-if="issue.pages?.length">
          <img v-for="(p, i) in issue.pages" :key="i" :src="p.src ?? p" :alt="`Trang ${i + 1}/${issue.pages.length}`" class="page-img" loading="lazy" decoding="async" />
        </template>
        <States v-else :icon="ImageOff" title="Ảnh trang chưa sẵn sàng" text="Bản minh họa chỉ giữ ảnh trang trong phiên đăng bản tin. Trên Frappe, server lưu ảnh cùng bản tin." />
      </div>

      <nav v-if="issue.sections.length > 1" class="toc" aria-label="Chuyên mục">
        <a v-for="s in issue.sections" :key="s.id" :href="`#${s.id}`" class="toc__chip">
          {{ s.title.split(' — ')[0] }}
        </a>
      </nav>

      <section v-for="s in issue.sections" :id="s.id" :key="s.id" class="section sec" :aria-labelledby="`${s.id}-h`">
        <h2 :id="`${s.id}-h`" class="section__title">{{ s.title }}</h2>
        <div class="group">
          <RouterLink v-for="a in s.articles" :key="a.id" :to="{ name: 'article', params: { id: issue.id, article: a.id } }" class="row">
            <span class="row__body">
              <span v-if="a.tag" class="tag">{{ a.tag }}</span>
              <span class="row__title art-title">{{ a.title }}</span>
              <span v-if="a.source || a.date" class="meta num">{{ [a.source, a.date && fmtDate(a.date), a.meta].filter(Boolean).join(' · ') }}</span>
            </span>
            <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
          </RouterLink>
        </div>
      </section>

      <footer v-if="issue.sources?.length" class="sources">
        <h2 class="section__title">Nguồn theo dõi trong tuần</h2>
        <p class="meta">{{ issue.sources.join(' · ') }}</p>
      </footer>
    </template>
  </main>
</template>

<style scoped>
.pages { display: grid; gap: 8px; }
.page-img { inline-size: 100%; block-size: auto; border-radius: var(--r-md); background: var(--surface); border: 1px solid var(--hairline); }
.masthead { padding: 4px 4px 16px; display: grid; gap: 4px; }
.masthead__title { font-size: var(--fs-read-title); font-weight: 600; line-height: var(--lh-read-title); text-wrap: balance; }
.masthead__sub { color: var(--text-2); }
.masthead__sum { margin-block-start: 6px; font-size: var(--fs-body); line-height: var(--lh-body); text-wrap: pretty; }

.toc {
  display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none;
  margin-inline: calc(-1 * var(--gutter)); padding: 0 var(--gutter) 4px;
  scroll-padding-inline: var(--gutter);
}
.toc::-webkit-scrollbar { display: none; }
.toc__chip {
  flex: none; display: inline-flex; align-items: center; gap: 6px;
  min-block-size: max(40px, var(--target-size)); padding: 0 12px; border-radius: 8px;
  background: var(--surface); box-shadow: var(--shadow-control); border: 1px solid var(--hairline);
  color: var(--ink); font-weight: 500; font-size: var(--fs-label); text-decoration: none; white-space: nowrap;
  line-height: var(--lh-label);
}
.toc__chip .num { color: var(--text-3); }
.sec { scroll-margin-top: calc(var(--appbar-h) + var(--safe-top) + 12px); }
.tag { font-size: var(--fs-meta); font-weight: 400; color: var(--text-3); line-height: var(--lh-meta); }
.art-title { line-height: var(--lh-row); }
.sources { padding: 8px 4px 0; display: grid; gap: 6px; }
</style>
