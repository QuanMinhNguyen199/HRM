<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ExternalLink, ChevronLeft, ChevronRight } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDate } from '@/lib/dates.js'
import { groupSections } from '@/lib/newsletter.js'

const route = useRoute()
const { data: issue, error, loading, run } = useAsync(() => api.getIssue(route.params.id))

// Cùng thứ tự nhóm như màn số bản tin, để Bài trước / Đọc tiếp đi đúng như danh sách.
const flat = computed(() => groupSections(issue.value?.sections).flatMap((g) => g.articles.map((a) => ({ ...a, group: g.title }))))
const index = computed(() => flat.value.findIndex((a) => a.id === route.params.article))
const a = computed(() => flat.value[index.value])
const prev = computed(() => flat.value[index.value - 1])
const next = computed(() => flat.value[index.value + 1])
const barTitle = computed(() => (issue.value?.week ? `Bản tin tuần ${issue.value.week}` : 'Bản tin'))
const byline = (x) => [x.source, x.date && fmtDate(x.date), x.meta].filter(Boolean).join(' · ')
const host = computed(() => {
  try { return new URL(a.value.url).hostname.replace(/^www\./, '') } catch { return '' }
})
const to = (x) => ({ name: 'article', params: { id: issue.value.id, article: x.id } })
</script>

<template>
  <AppBar :heading="false" :title="barTitle" :back="{ name: 'issue', params: { id: route.params.id } }" />
  <main id="main" class="page">
    <States v-if="loading && !issue" kind="loading" :rows="4" />
    <States v-else-if="error && !issue" kind="error" :error="error" @retry="run" />
    <States v-else-if="issue && !a" kind="error" title="Không tìm thấy bài này" text="Bài có thể đã bị gỡ khỏi bản tin." />

    <article v-else-if="a" :key="a.id" class="art">
      <header class="art__head">
        <h1 class="art__title">{{ a.title }}</h1>
        <p v-if="byline(a)" class="art__by num">{{ byline(a) }}</p>
      </header>

      <!-- "Điểm đáng chú ý" đặt ngay dưới tiêu đề: người đọc biết vì sao bài đáng đọc trước khi vào chi tiết. -->
      <aside v-if="a.highlight" class="take" aria-labelledby="take-h">
        <h2 id="take-h" class="take__h">Điểm đáng chú ý</h2>
        <p class="take__p">{{ a.highlight }}</p>
      </aside>

      <div v-if="a.lede || a.points?.length" class="prose art__body">
        <p v-if="a.lede">{{ a.lede }}</p>
        <ul v-if="a.points?.length">
          <li v-for="(p, i) in a.points" :key="i">{{ p }}</li>
        </ul>
      </div>

      <a v-if="a.url" :href="a.url" target="_blank" rel="noopener noreferrer" class="btn btn--secondary btn--block src">
        {{ a.linkLabel ?? 'Đọc bài gốc' }}<span v-if="host" class="src__host"> · {{ host }}</span>
        <ExternalLink :size="18" aria-hidden="true" />
        <span class="visually-hidden">(mở trang ngoài)</span>
      </a>

      <p class="art__topic meta">
        Mục {{ a.group }}<template v-if="a.tag"> · {{ a.tag }}</template>
        <br /><span class="num">Bài {{ index + 1 }}/{{ flat.length }} của số này</span>
      </p>

      <nav class="more-nav" aria-label="Bài khác trong bản tin">
        <!-- Đọc tiếp: khối mực duy nhất của màn, mời đọc bài kế trong số mà không phải quay lại danh sách. -->
        <RouterLink v-if="next" :to="to(next)" class="next" replace>
          <span class="next__label">Đọc tiếp</span>
          <span class="next__title">{{ next.title }}</span>
          <span v-if="next.source" class="next__by">{{ next.source }}</span>
          <ChevronRight :size="22" class="next__chev" aria-hidden="true" />
        </RouterLink>
        <div v-else class="end">
          <p>Đây là bài cuối của số này.</p>
          <RouterLink :to="{ name: 'issue', params: { id: issue.id } }" class="end__link">Về danh sách bài</RouterLink>
        </div>
        <RouterLink v-if="prev" :to="to(prev)" class="prev" replace>
          <ChevronLeft :size="18" aria-hidden="true" />
          <span><span class="prev__label">Bài trước</span> {{ prev.title }}</span>
        </RouterLink>
      </nav>
    </article>
  </main>
</template>

<style scoped>
.art { padding: 4px 4px 0; display: grid; gap: 20px; }
.art__head { display: grid; gap: 8px; }
.art__title { font-size: var(--fs-read-title); font-weight: 600; line-height: var(--lh-read-title); letter-spacing: -0.01em; text-wrap: balance; overflow-wrap: break-word; }
.art__by { color: var(--text-3); font-size: var(--fs-meta); line-height: var(--lh-meta); }

/* Ý chính của bài: khối xám, chữ cỡ đọc. Không vạch màu bên trái. */
.take {
  display: grid; gap: 6px; padding: 16px 18px; border-radius: var(--r-lg);
  background: var(--surface);
}
.take__h { font-size: var(--fs-label); font-weight: 600; line-height: var(--lh-label); color: var(--text-2); }
.take__p { font-size: var(--fs-reading); line-height: var(--lh-reading); color: var(--ink); text-wrap: pretty; }

.art__body ul { gap: 14px; }
.art__body li { padding-inline-start: 2px; text-wrap: pretty; }

.src { flex-wrap: wrap; }
.src__host { font-weight: 500; color: var(--text-2); }
.art__topic { color: var(--text-3); }

.more-nav { display: grid; gap: 8px; margin-block-start: 4px; }
.next {
  position: relative; display: grid; gap: 4px;
  padding: 18px 56px 18px 20px; border-radius: var(--r-lg);
  background: var(--ink-block); color: var(--on-ink); text-decoration: none;
  transition: background-color var(--dur) var(--ease-out);
}
@media (hover: hover) { .next:hover { background: var(--ink-block-hover); } }
.next:active { background: var(--ink-block-pressed); }
.next__label { font-size: var(--fs-meta); font-weight: 600; line-height: var(--lh-meta); color: var(--on-ink-2); }
.next__title { font-size: var(--fs-group); font-weight: 600; line-height: var(--lh-group); text-wrap: pretty; overflow-wrap: break-word; }
.next__by { font-size: var(--fs-meta); line-height: var(--lh-meta); color: var(--on-ink-2); }
.next__chev { position: absolute; inset-inline-end: 18px; inset-block-start: 50%; translate: 0 -50%; color: var(--on-ink-2); }

.end { padding: 16px 20px; border-radius: var(--r-lg); background: var(--surface); display: grid; gap: 4px; justify-items: start; }
.end__link { display: inline-flex; align-items: center; min-block-size: var(--target-size); font-weight: 600; color: var(--ink); }

.prev {
  display: flex; align-items: flex-start; gap: 8px; min-block-size: var(--target-size);
  padding: 12px 12px; border-radius: var(--r-inner);
  color: var(--text-2); text-decoration: none; font-size: var(--fs-label); line-height: var(--lh-label);
}
.prev svg { flex: none; margin-block-start: 0.1em; color: var(--text-3); }
.prev__label { font-weight: 600; color: var(--ink); }
@media (hover: hover) { .prev:hover { background: var(--interactive-soft); } }
.prev:active { background: var(--interactive-hover); }
</style>
