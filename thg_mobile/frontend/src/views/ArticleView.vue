<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ExternalLink, ChevronLeft, ChevronRight } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDate } from '@/lib/dates.js'

const route = useRoute()
const { data: issue, error, loading, run } = useAsync(() => api.getIssue(route.params.id))

const flat = computed(() => issue.value?.sections.flatMap((s) => s.articles.map((a) => ({ ...a, section: s.title }))) ?? [])
const index = computed(() => flat.value.findIndex((a) => a.id === route.params.article))
const a = computed(() => flat.value[index.value])
const prev = computed(() => flat.value[index.value - 1])
const next = computed(() => flat.value[index.value + 1])
const barTitle = computed(() => (issue.value?.week ? `Bản tin tuần ${issue.value.week}` : 'Bản tin'))
const host = computed(() => {
  try { return new URL(a.value.url).hostname.replace(/^www\./, '') } catch { return '' }
})
</script>

<template>
  <AppBar :heading="false" :title="barTitle" :back="{ name: 'issue', params: { id: route.params.id } }" />
  <main id="main" class="page">
    <States v-if="loading && !issue" kind="loading" :rows="4" />
    <States v-else-if="error && !issue" kind="error" :error="error" @retry="run" />
    <States v-else-if="issue && !a" kind="error" title="Không tìm thấy bài này" text="Bài có thể đã bị gỡ khỏi bản tin." />

    <article v-else-if="a" class="art" :key="a.id">
      <p class="art__kicker">{{ a.section.split(' — ')[0] }}<template v-if="a.tag"> · <span class="art__tag">{{ a.tag }}</span></template></p>
      <h1 class="art__title">{{ a.title }}</h1>
      <p v-if="a.source || a.date" class="meta num">{{ [a.source, a.date && fmtDate(a.date), a.meta].filter(Boolean).join(' · ') }}</p>

      <div class="prose art__body">
        <p v-if="a.lede" class="art__lede">{{ a.lede }}</p>
        <ul v-if="a.points?.length">
          <li v-for="(p, i) in a.points" :key="i">{{ p }}</li>
        </ul>
      </div>

      <aside v-if="a.highlight" class="hl" aria-labelledby="hl-h">
        <h2 id="hl-h" class="hl__title">Điểm đáng chú ý</h2>
        <p>{{ a.highlight }}</p>
      </aside>

      <a v-if="a.url" :href="a.url" target="_blank" rel="noopener noreferrer" class="btn btn--secondary btn--block src">
        {{ a.linkLabel ?? 'Đọc bài gốc' }}<span v-if="host" class="src__host"> · {{ host }}</span>
        <ExternalLink :size="18" aria-hidden="true" />
        <span class="visually-hidden">(mở trang ngoài)</span>
      </a>

      <nav class="pager" aria-label="Bài khác trong bản tin">
        <RouterLink v-if="prev" :to="{ name: 'article', params: { id: issue.id, article: prev.id } }" class="pager__link" replace>
          <ChevronLeft :size="18" aria-hidden="true" />
          <span><span class="meta">Bài trước</span><span class="pager__t">{{ prev.title }}</span></span>
        </RouterLink>
        <span v-else />
        <RouterLink v-if="next" :to="{ name: 'article', params: { id: issue.id, article: next.id } }" class="pager__link pager__link--next" replace>
          <span><span class="meta">Bài sau</span><span class="pager__t">{{ next.title }}</span></span>
          <ChevronRight :size="18" aria-hidden="true" />
        </RouterLink>
      </nav>
      <p class="meta num pos">Bài {{ index + 1 }}/{{ flat.length }}</p>
    </article>
  </main>
</template>

<style scoped>
.art { padding: 4px 4px 0; display: grid; gap: 8px; }
.art__kicker { font-size: var(--fs-meta); font-weight: 600; color: var(--text-2); line-height: var(--lh-meta); }
.art__tag { color: var(--text-2); }
.art__title { font-size: var(--fs-read-title); font-weight: 600; line-height: var(--lh-read-title); text-wrap: balance; }
.art__body { margin-block-start: 8px; }
.art__lede { font-weight: 600; }
.hl {
  margin-block-start: 8px; padding: 14px 16px; border-radius: var(--r-lg);
  background: var(--brand-red-tint); color: var(--ink);
  font-size: var(--fs-body); line-height: var(--lh-body);
}
.hl__title { font-size: var(--fs-label); font-weight: 600; margin-block-end: 4px; color: var(--brand-red-dark); line-height: var(--lh-label); }
.src { margin-block-start: 12px; flex-wrap: wrap; }
.src__host { font-weight: 500; color: var(--text-2); }
.pager { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-block-start: 20px; }
/* Chữ to: hai nút chuyển bài xếp dọc thay vì ngắt tiêu đề giữa từ. */
@container page (inline-size < 15em) { .pager { grid-template-columns: 1fr; } .pager__link--next { justify-content: space-between; } }
.pager__link {
  display: flex; align-items: center; gap: 6px; padding: 12px; min-block-size: 64px;
  border-radius: var(--r-md); background: var(--surface); box-shadow: var(--shadow-card); color: var(--ink); text-decoration: none; min-inline-size: 0;
}
.pager__link > span { display: grid; min-inline-size: 0; }
.pager__link--next { text-align: end; justify-content: flex-end; }
.pager__t {
  font-weight: 500; font-size: var(--fs-label); line-height: var(--lh-label);
     
}
.pos { text-align: center; }
</style>
