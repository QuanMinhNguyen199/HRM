<script setup>
import { computed } from 'vue'
import { ChevronRight, ClipboardCheck, MessageSquareQuote, Target } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDate, fmtRange, relativeTime } from '@/lib/dates.js'
import { fmtScore, fmtNumber, initials } from '@/lib/format.js'

const { data, error, loading, run } = useAsync(() => api.getAppraisal())
const mine = computed(() => data.value?.mine)

// Frappe HR mặc định lấy trung bình ba điểm; kỳ đánh giá có thể cấu hình công thức khác.
const scores = computed(() => {
  const m = mine.value
  if (!m) return []
  return [
    { key: 'goal', label: 'Mục tiêu', value: m.goalScore, hint: 'Theo tiến độ mục tiêu' },
    { key: 'self', label: 'Tự đánh giá', value: m.selfScore, hint: m.selfScore == null ? 'Chưa làm' : 'Bạn tự chấm' },
    { key: 'fb', label: 'Nhận xét', value: m.feedbackAvg, hint: `${m.feedbackReceived.length} phiếu` },
  ]
})
const finalScore = computed(() => {
  const vals = scores.value.map((s) => s.value).filter((v) => v != null)
  return vals.length === 3 ? vals.reduce((a, b) => a + b, 0) / 3 : null
})
</script>

<template>
  <AppBar :heading="false" title="Đánh giá" :back="{ name: 'profile' }" />
  <main id="main" class="page">
    <States v-if="loading && !data" kind="loading" :rows="3" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />

    <template v-else-if="data">
      <section class="section" aria-labelledby="cycle-title">
        <div class="cycle">
          <div class="cycle__top">
            <p class="meta">{{ mine.template.title }}</p>
            <StatusChip :tone="mine.status === 'open' ? 'info' : 'neutral'" :label="mine.status === 'open' ? 'Đang mở' : 'Đã khóa'" />
          </div>
          <h1 id="cycle-title" class="cycle__title">{{ mine.cycle }}</h1>
          <p class="meta num">{{ fmtRange(mine.period.from, mine.period.to) }}</p>

          <dl class="scores">
            <div v-for="s in scores" :key="s.key" class="score">
              <dt>{{ s.label }}</dt>
              <dd>
                <span class="score__v num">{{ fmtScore(s.value) }}</span><span class="score__max">/5</span>
                <span class="score__hint">{{ s.hint }}</span>
              </dd>
            </div>
          </dl>
          <p class="meta">
            <template v-if="finalScore != null">Điểm tổng tạm tính: <strong class="num">{{ fmtScore(finalScore) }}/5</strong>. </template>
            Điểm tổng chính thức do Frappe HR tính theo công thức của kỳ đánh giá.
          </p>

          <RouterLink :to="{ name: 'self-appraisal' }" class="btn btn--block" :class="mine.selfScore == null ? 'btn--primary' : 'btn--secondary'">
            {{ mine.selfScore == null ? 'Tự đánh giá' : 'Xem / sửa tự đánh giá' }}
          </RouterLink>
        </div>
      </section>

      <section class="section" aria-labelledby="g-title">
        <h2 id="g-title" class="section__title">Mục tiêu</h2>
        <States v-if="!mine.goals.length" :icon="Target" title="Chưa có mục tiêu" text="Quản lý của bạn sẽ giao mục tiêu cho kỳ đánh giá này." />
        <div v-else class="group">
          <div v-for="g in mine.goals" :key="g.title" class="goal">
            <p class="meta">{{ g.kra }}</p>
            <p class="goal__title">{{ g.title }}</p>
            <div class="goal__row">
              <progress :value="g.progress" max="100" class="goal__bar" :aria-label="`Tiến độ: ${g.title}`" />
              <span class="num goal__pct">{{ fmtNumber(g.progress) }}%</span>
            </div>
          </div>
        </div>
      </section>

      <section class="section" aria-labelledby="fb-title">
        <h2 id="fb-title" class="section__title">Nhận xét bạn nhận được</h2>
        <States v-if="!mine.feedbackReceived.length" :icon="MessageSquareQuote" title="Chưa có nhận xét" text="Nhận xét từ quản lý và đồng nghiệp sẽ hiện ở đây khi được gửi." />
        <div v-else class="group">
          <figure v-for="(f, i) in mine.feedbackReceived" :key="i" class="fb">
            <blockquote class="fb__text">{{ f.comment }}</blockquote>
            <figcaption class="meta">
              Nhận xét {{ i + 1 }} · {{ relativeTime(f.at) }} ·
              <span class="num">{{ Object.entries(f.ratings).map(([k, v]) => `${k} ${v}/5`).join(' · ') }}</span>
            </figcaption>
          </figure>
        </div>
        <p class="meta note">Tên người nhận xét được ẩn theo quy định đánh giá.</p>
      </section>

      <section class="section" aria-labelledby="t-title">
        <h2 id="t-title" class="section__title">Phiếu bạn cần nhận xét</h2>
        <States v-if="!data.tasks.length && !data.done.length" :icon="ClipboardCheck" title="Không có phiếu nào" text="Khi được giao nhận xét một đồng nghiệp, phiếu sẽ hiện ở đây." />
        <div v-else class="group">
          <RouterLink v-for="t in [...data.tasks, ...data.done]" :key="t.id" :to="{ name: 'feedback', params: { id: t.id } }" class="row row--has-icon">
            <span class="avatar" aria-hidden="true">{{ initials(t.employee.name) }}</span>
            <span class="row__body">
              <span class="row__title">{{ t.employee.name }}</span>
              <span class="row__sub">{{ t.cycle }}</span>
              <span class="meta num">{{ t.status === 'pending' ? `Hạn ${fmtDate(t.dueDate)}` : `Đã gửi ${relativeTime(t.submittedAt)}` }}</span>
            </span>
            <StatusChip v-if="t.status !== 'pending'" tone="approved" label="Đã gửi" />
            <ChevronRight v-else :size="20" class="row__chev" aria-hidden="true" />
          </RouterLink>
        </div>
      </section>
    </template>
  </main>
</template>

<style scoped>
.cycle { box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-lg); padding: 16px; display: grid; gap: 6px; }
.cycle__top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.cycle__title { font-size: var(--fs-entity); font-weight: 600; text-wrap: balance; line-height: var(--lh-entity); }
.scores { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 10px 0 4px; }
.score { background: var(--surface-2); border-radius: var(--r-md); padding: 10px; min-inline-size: 0; }
.score dt { font-size: var(--fs-meta); color: var(--text-2); font-weight: 600; line-height: var(--lh-meta); }
.score dd { margin: 0; }
.score__v { font-size: var(--fs-stat); font-weight: 600; line-height: var(--lh-stat); }
.score__max { color: var(--text-3); font-weight: 600; margin-inline-start: 1px; }
.score__hint { display: block; font-size: var(--fs-meta); color: var(--text-3); line-height: var(--lh-meta); }
.cycle .btn { margin-block-start: 10px; }

.goal { padding: 12px 16px; }
.goal + .goal { border-block-start: 1px solid var(--hairline); }
.goal__title { font-weight: 500; margin-block: 2px 8px; }
.goal__row { display: flex; align-items: center; gap: 10px; }
.goal__bar { flex: 1; block-size: 8px; appearance: none; border: 0; border-radius: 4px; overflow: hidden; background: var(--hairline); }
.goal__bar::-webkit-progress-bar { background: var(--hairline); }
.goal__bar::-webkit-progress-value { background: var(--neutral-text); border-radius: 4px; }
.goal__bar::-moz-progress-bar { background: var(--neutral-text); }
.goal__pct { font-weight: 600; min-inline-size: 3ch; text-align: end; }

.fb { margin: 0; padding: 14px 16px; }
.fb + .fb { border-block-start: 1px solid var(--hairline); }
.fb__text { margin: 0 0 6px; font-size: var(--fs-body); line-height: var(--lh-body); }
.note { padding: 8px 4px 0; }
</style>
