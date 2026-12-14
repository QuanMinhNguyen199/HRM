<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronRight, ImageOff } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import FilterChips from '@/components/FilterChips.vue'
import { useQueryState } from '@/composables/useQueryState.js'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtRange, fmtDate } from '@/lib/dates.js'
import { groupSections, excerpt, leadExcerpt } from '@/lib/newsletter.js'

const route = useRoute()
const { data: issue, error, loading, run } = useAsync(() => api.getIssue(route.params.id))
const count = computed(() => issue.value?.sections.reduce((n, s) => n + s.articles.length, 0) ?? 0)
// Chuyên mục gộp thành vài nhóm lớn, chọn bằng chip (?muc=): chọn một nhóm thì danh sách chỉ còn bài của nhóm đó,
// không phải cuộn tìm (người dùng 11/12/2026). "Tất cả" mở đầu bằng bài dẫn đầu, rồi mỗi nhóm vài bài kèm đoạn trích;
// nút "Xem cả n bài" chọn chip nhóm.
const groups = computed(() => groupSections(issue.value?.sections))
const FIRST = 3
const view = useQueryState('muc', () => ['all', ...groups.value.map((g) => g.id)], 'all')
const chipOptions = computed(() => [{ value: 'all', label: 'Tất cả' }, ...groups.value.map((g) => ({ value: g.id, label: g.title }))])
const visible = computed(() => (view.value === 'all' ? groups.value : groups.value.filter((g) => g.id === view.value)))
// Bài dẫn đầu: bài đầu tiên của số (nhóm đầu). Chỉ hiện ở "Tất cả"; khi đó nhóm đầu không lặp lại bài này.
const lead = computed(() => (view.value === 'all' && count.value > 1 ? groups.value[0]?.articles[0] : null))
const shownOf = (g) => {
  if (view.value !== 'all') return g.articles
  const rest = lead.value && g === groups.value[0] ? g.articles.slice(1) : g.articles
  return rest.slice(0, FIRST)
}
const hiddenIn = (g) => view.value === 'all' && g.articles.length > shownOf(g).length + (lead.value && g === groups.value[0] ? 1 : 0)
const chipsMeta = computed(() => {
  // Tổng số bài đã có ở đầu trang; ở "Tất cả" không nhắc lại.
  if (view.value === 'all') return ''
  return `${visible.value[0]?.articles.length ?? 0} bài`
})
function showGroup(g) {
  view.value = g.id
  document.getElementById('issue-chips')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
const byline = (a) => [a.source, a.date && fmtDate(a.date), a.meta].filter(Boolean).join(' · ')
const to = (a) => ({ name: 'article', params: { id: issue.value.id, article: a.id } })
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
        <h1 class="masthead__title">{{ issue.title }}</h1>
        <p v-if="issue.subtitle" class="masthead__sub">{{ issue.subtitle }}</p>
        <p class="masthead__meta num">
          <span class="nowrap">{{ when }}</span><template v-if="count"> · <span class="nowrap">{{ count }} bài</span></template>
          <template v-if="issue.publisher || issue.classification"><br />{{ [issue.publisher, issue.classification].filter(Boolean).join(' · ') }}</template>
        </p>
        <p v-if="issue.summary" class="masthead__sum">{{ issue.summary }}</p>
      </header>

      <!-- PDF dạng scan: đọc bằng ảnh trang ngay trong app -->
      <div v-if="issue.parse === 'pages'" class="pages">
        <template v-if="issue.pages?.length">
          <img v-for="(p, i) in issue.pages" :key="i" :src="p.src ?? p" :alt="`Trang ${i + 1}/${issue.pages.length}`" class="page-img" loading="lazy" decoding="async" />
        </template>
        <States v-else :icon="ImageOff" title="Ảnh trang chưa sẵn sàng" text="Bản minh họa chỉ giữ ảnh trang trong phiên đăng bản tin. Trên Frappe, server lưu ảnh cùng bản tin." />
      </div>

      <div v-if="groups.length > 1" id="issue-chips" class="chips-wrap">
        <FilterChips v-model="view" :options="chipOptions" legend="Chuyên mục" />
        <p v-if="chipsMeta" class="meta num chips-meta">{{ chipsMeta }}</p>
      </div>

      <!-- Bài dẫn đầu: khối mực duy nhất của màn. Tiêu đề là link, vùng bấm phủ cả khối (stretched link). -->
      <article v-if="lead" class="lead news-card" aria-labelledby="lead-h">
        <h2 id="lead-h" class="lead__title"><RouterLink :to="to(lead)" class="lead__link">{{ lead.title }}</RouterLink></h2>
        <p v-if="leadExcerpt(lead)" class="lead__ex">{{ leadExcerpt(lead) }}</p>
        <p v-if="byline(lead)" class="lead__by num">{{ byline(lead) }}</p>
      </article>

      <section v-for="g in visible" :id="g.id" :key="g.id" class="section sec" :class="{ 'sec--solo': view !== 'all' }" :aria-labelledby="`${g.id}-h`">
        <h2 :id="`${g.id}-h`" :class="view === 'all' ? 'section__title' : 'visually-hidden'">{{ g.title }}</h2>
        <div v-if="shownOf(g).length || hiddenIn(g)" class="stories">
          <article v-for="a in shownOf(g)" :key="a.id" class="story">
            <h3 class="story__title"><RouterLink :to="to(a)" class="story__link">{{ a.title }}</RouterLink></h3>
            <!-- Xem "Tất cả": chỉ tiêu đề và nguồn để lướt nhanh. Trong một chuyên mục mới hiện đoạn trích. -->
            <p v-if="view !== 'all' && excerpt(a)" class="story__ex">{{ excerpt(a) }}</p>
            <p v-if="byline(a)" class="story__by num">{{ byline(a) }}</p>
          </article>
          <button v-if="hiddenIn(g)" type="button" class="more" @click="showGroup(g)">
            <span>Xem cả {{ g.articles.length }} bài<span class="visually-hidden"> mục {{ g.title }}</span></span>
            <ChevronRight :size="20" class="more__chev" aria-hidden="true" />
          </button>
        </div>
      </section>

      <footer v-if="issue.sources?.length" class="sources">
        <h2 class="sources__title">Nguồn trong tuần</h2>
        <p class="meta">{{ issue.sources.join(' · ') }}</p>
      </footer>
    </template>
  </main>
</template>

<style scoped>
.pages { display: grid; gap: 8px; }
.page-img { inline-size: 100%; block-size: auto; border-radius: var(--r-md); background: var(--surface); border: 1px solid var(--hairline); }

/* Đầu số bản tin: tên số lớn như bìa, ngày và đơn vị phát hành gom vào một khối meta, rồi đoạn giới thiệu. */
.masthead { padding: 8px 4px 20px; display: grid; gap: 6px; }
.masthead__title { font-size: var(--fs-page); font-weight: 600; line-height: var(--lh-page); letter-spacing: -0.02em; text-wrap: balance; overflow-wrap: break-word; }
.masthead__sub { color: var(--text-2); font-size: var(--fs-secondary); line-height: var(--lh-secondary); }
.masthead__meta { color: var(--text-3); font-size: var(--fs-meta); line-height: var(--lh-meta); }
.masthead__sum { margin-block-start: 8px; font-size: var(--fs-body); line-height: var(--lh-body); text-wrap: pretty; max-inline-size: 65ch; }

/* Bài dẫn đầu */
.lead {
  position: relative; display: grid; gap: 10px;
  margin-block-start: 16px; padding: 26px 20px 20px; border-radius: var(--r-lg);
}
.lead__title { color: var(--ink); font-size: var(--fs-read-title); font-weight: 600; line-height: var(--lh-read-title); letter-spacing: -0.01em; text-wrap: balance; overflow-wrap: break-word; }
.lead__link { color: inherit; text-decoration: none; }
.lead__link::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
.lead__link:focus-visible { outline: none; }
.lead:has(.lead__link:focus-visible) { outline: 3px solid var(--brand-red); outline-offset: 2px; }
@media (hover: hover) { .lead:has(.lead__link:hover) { background: var(--news-paper-hover); } }
.lead:has(.lead__link:active) { background: var(--news-paper-pressed); }
.lead__ex {
  color: var(--text-2); font-size: var(--fs-secondary); line-height: var(--lh-secondary); text-wrap: pretty;
  display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
}
.lead__by { color: var(--text-3); font-size: var(--fs-meta); line-height: var(--lh-meta); }

/* Danh sách bài: tiêu đề, hai dòng trích, nguồn. Không mũi tên: cả dòng là một bài để đọc. */
.sec { scroll-margin-top: calc(var(--appbar-h) + var(--safe-top) + 12px); }
.sec--solo { margin-block-start: 16px; }
.stories { background: var(--surface); border-radius: var(--r-lg); padding: 4px; }
.story {
  position: relative; display: grid; gap: 4px;
  padding: 14px 12px; border-radius: calc(var(--r-lg) - 4px);
  transition: background-color var(--dur) var(--ease-out);
}
.story + .story::before {
  content: ''; position: absolute; inset-block-start: 0; inset-inline: 12px;
  border-block-start: 1px solid var(--hairline);
}
.story__title { font-size: var(--fs-body); font-weight: 600; line-height: 1.4; text-wrap: pretty; overflow-wrap: break-word; }
.story__link { color: var(--ink); text-decoration: none; }
.story__link::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
.story__link:focus-visible { outline: none; }
.story:has(.story__link:focus-visible) { outline: 3px solid var(--brand-red); outline-offset: -3px; }
@media (hover: hover) { .story:has(.story__link:hover) { background: var(--interactive-soft); } }
.story:has(.story__link:active) { background: var(--interactive-hover); }
/* Ô đang sáng không kẻ đường ngăn ở trên và ở dòng ngay dưới. */
.story:has(.story__link:is(:hover, :active, :focus-visible))::before,
.story:has(.story__link:is(:hover, :active, :focus-visible)) + .story::before { opacity: 0; }
.story__ex {
  color: var(--text-2); font-size: var(--fs-secondary); line-height: var(--lh-secondary); text-wrap: pretty; overflow-wrap: break-word;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.story__by { color: var(--text-3); font-size: var(--fs-meta); line-height: var(--lh-meta); margin-block-start: 2px; overflow-wrap: break-word; }

.more {
  display: flex; align-items: center; justify-content: center; gap: 6px; inline-size: 100%;
  min-block-size: var(--target-size); padding: 4px 12px; border: 0; border-radius: calc(var(--r-lg) - 4px);
  background: transparent; color: var(--ink); font: inherit; font-size: var(--fs-label); font-weight: 600; cursor: pointer;
  border-block-start: 1px solid var(--hairline); border-start-start-radius: 0; border-start-end-radius: 0;
}
@media (hover: hover) { .more:hover { background: var(--interactive-soft); } }
.more:active { background: var(--interactive-hover); }
.more__chev { color: var(--text-3); flex: none; }

.chips-wrap { scroll-margin-top: calc(var(--appbar-h) + var(--safe-top) + 12px); }
.sources { margin-block-start: 28px; padding: 0 4px; display: grid; gap: 6px; }
.sources__title { font-size: var(--fs-label); font-weight: 600; line-height: var(--lh-label); color: var(--text-2); }
</style>
