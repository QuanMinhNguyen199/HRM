<script setup>
import { computed } from 'vue'
import { ChevronRight, ClipboardCheck, MessageSquareQuote, Target } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import Segmented from '@/components/Segmented.vue'
import { useQueryState } from '@/composables/useQueryState.js'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDate, fmtRange, relativeTime } from '@/lib/dates.js'
import { fmtScore, fmtNumber, initials } from '@/lib/format.js'

const { data, error, loading, run } = useAsync(() => api.getAppraisal())
const mine = computed(() => data.value?.mine)

// Ba điểm thành phần. Điểm tổng chỉ lấy từ Frappe HR (final_score theo công thức của kỳ), app không tự cộng trung bình.
const scores = computed(() => {
  const m = mine.value
  if (!m) return []
  return [
    { key: 'goal', label: 'Mục tiêu', value: m.goalScore, hint: 'Theo tiến độ' },
    { key: 'self', label: 'Tự đánh giá', value: m.selfScore, hint: m.selfScore == null ? 'Chưa làm' : 'Bạn tự chấm' },
    { key: 'fb', label: 'Nhận xét', value: m.feedbackAvg, hint: `${m.feedbackReceived.length} phiếu` },
  ]
})
const selfTodo = computed(() => mine.value?.status === 'open' && mine.value.selfScore == null)
const hasTodo = computed(() => selfTodo.value || !!data.value?.tasks.length)

// Phần tham khảo bên dưới: một danh sách một lúc, chọn bằng chip (?nhom=). Phiếu cần làm đã nằm trên cùng.
const views = computed(() => {
  const d = data.value
  if (!d) return []
  return [
    { value: 'goals', label: 'Mục tiêu' },
    { value: 'received', label: 'Nhận xét' },
    ...(d.done.length ? [{ value: 'done', label: 'Phiếu đã gửi' }] : []),
  ]
})
const view = useQueryState('nhom', () => views.value.map((v) => v.value), () => 'goals')
const criteriaTitles = computed(() => mine.value?.template.criteria.map((c) => c.title) ?? [])
</script>

<template>
  <AppBar :heading="false" title="Đánh giá" :back="{ name: 'profile' }" />
  <main id="main" class="page">
    <States v-if="loading && !data" kind="loading" :rows="3" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />

    <template v-else-if="data">
      <!-- Tên kỳ đứng đầu; trạng thái kỳ nói bằng chữ trong dòng thời gian, không thêm chip màu (màu dành cho trạng thái đơn). -->
      <header class="cycle-head">
        <h1 id="cycle-title" class="cycle-head__title">{{ mine.cycle }}</h1>
        <p class="cycle-head__when num">
          <strong :class="{ 'is-open': mine.status === 'open' }">{{ mine.status === 'open' ? 'Đang mở' : 'Đã khóa' }}</strong>
          · {{ fmtRange(mine.period.from, mine.period.to) }}
        </p>
        <p class="meta">{{ mine.template.title }}</p>
      </header>

      <!-- Việc cần làm trong kỳ đứng trước điểm số: tự đánh giá (nếu chưa làm) và phiếu nhận xét được giao. -->
      <section v-if="hasTodo" class="section" aria-labelledby="todo-title">
        <h2 id="todo-title" class="section__title">Cần bạn làm</h2>
        <p v-if="data.tasks.length" class="meta num chips-meta">{{ data.tasks.length }} phiếu nhận xét chưa gửi, hạn gần nhất ở trên</p>
        <div class="group">
          <RouterLink v-if="selfTodo" :to="{ name: 'self-appraisal' }" class="item">
            <!-- Cùng khung avatar với các dòng nhận xét bên dưới để tên thẳng cột. -->
            <span class="avatar" aria-hidden="true"><ClipboardCheck :size="20" /></span>
            <span class="item__title">Tự đánh giá</span>
            <ChevronRight :size="20" class="row__chev item__end" aria-hidden="true" />
            <span class="item__line">Chấm {{ mine.template.criteria.length }} tiêu chí của bạn</span>
            <span class="item__meta num">Hạn {{ fmtDate(mine.period.to) }}</span>
          </RouterLink>
          <RouterLink v-for="t in data.tasks" :key="t.id" :to="{ name: 'feedback', params: { id: t.id } }" class="item">
            <span class="avatar" aria-hidden="true">{{ initials(t.employee.name) }}</span>
            <span class="item__title">Nhận xét {{ t.employee.name }}</span>
            <ChevronRight :size="20" class="row__chev item__end" aria-hidden="true" />
            <span class="item__line">{{ t.cycle }}</span>
            <span class="item__meta num">Hạn {{ fmtDate(t.dueDate) }}</span>
          </RouterLink>
        </div>
      </section>

      <section class="section" aria-labelledby="score-title">
        <h2 id="score-title" class="section__title">Điểm của bạn</h2>
        <div class="cycle">
          <dl class="scores">
            <div v-for="s in scores" :key="s.key" class="score">
              <dt>{{ s.label }}</dt>
              <dd>
                <span class="score__v num">{{ fmtScore(s.value) }}</span><span v-if="s.value != null" class="score__max">/5</span>
                <span class="score__hint">{{ s.hint }}</span>
              </dd>
            </div>
          </dl>
          <p class="meta">
            <template v-if="mine.finalScore != null">Điểm tổng: <strong class="num">{{ fmtScore(mine.finalScore) }}/5</strong>, do Frappe HR tính theo công thức của kỳ.</template>
            <template v-else>Điểm tổng có khi kỳ đánh giá khóa, do Frappe HR tính theo công thức của kỳ.</template>
          </p>
          <RouterLink v-if="!selfTodo" :to="{ name: 'self-appraisal' }" class="btn btn--secondary btn--block">
            {{ mine.status === 'open' ? 'Xem / sửa tự đánh giá' : 'Xem tự đánh giá' }}
          </RouterLink>
        </div>
      </section>

      <div class="section">
        <Segmented v-model="view" :options="views" legend="Thông tin của kỳ đánh giá" class="switch" />
      </div>

      <section v-if="view === 'goals'" aria-labelledby="g-title">
        <h2 id="g-title" class="visually-hidden">Mục tiêu</h2>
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

      <section v-else-if="view === 'received'" aria-labelledby="fb-title">
        <h2 id="fb-title" class="visually-hidden">Nhận xét bạn đã nhận</h2>
        <States v-if="!mine.feedbackReceived.length" :icon="MessageSquareQuote" title="Chưa có nhận xét" text="Nhận xét từ quản lý và đồng nghiệp sẽ hiện ở đây khi được gửi." />
        <template v-else>
          <p class="meta chips-meta">Tên người nhận xét được ẩn theo quy định đánh giá.</p>
          <div class="group">
            <figure v-for="(f, i) in mine.feedbackReceived" :key="i" class="fb">
              <figcaption class="meta">Nhận xét {{ i + 1 }} · {{ relativeTime(f.at) }}</figcaption>
              <blockquote class="fb__text">{{ f.comment }}</blockquote>
              <details class="fb__detail">
                <summary class="fb__sum">Điểm từng tiêu chí</summary>
                <table class="fb__table">
                  <caption class="visually-hidden">Điểm từng tiêu chí của nhận xét {{ i + 1 }}</caption>
                  <tbody>
                    <tr v-for="title in criteriaTitles.filter((c) => f.ratings[c] != null)" :key="title">
                      <th scope="row">{{ title }}</th>
                      <td class="num">{{ f.ratings[title] }}/5</td>
                    </tr>
                  </tbody>
                </table>
              </details>
            </figure>
          </div>
        </template>
      </section>

      <section v-else-if="view === 'done'" aria-labelledby="d-title">
        <h2 id="d-title" class="visually-hidden">Phiếu đã gửi</h2>
        <div class="group">
          <RouterLink v-for="t in data.done" :key="t.id" :to="{ name: 'feedback', params: { id: t.id } }" class="item">
            <span class="avatar" aria-hidden="true">{{ initials(t.employee.name) }}</span>
            <span class="item__title">{{ t.employee.name }}</span>
            <ChevronRight :size="20" class="row__chev item__end" aria-hidden="true" />
            <span class="item__line">{{ t.cycle }}</span>
            <span class="item__meta num">Đã gửi {{ relativeTime(t.submittedAt) }}</span>
          </RouterLink>
        </div>
      </section>
    </template>
  </main>
</template>

<style scoped>
.cycle-head { display: grid; gap: 2px; padding-inline: 4px; margin-block: 4px 4px; }
.cycle-head__title { font-size: var(--fs-entity); font-weight: 600; text-wrap: pretty; line-height: var(--lh-entity); margin-block-end: 4px; }
.cycle-head__when { font-size: var(--fs-secondary); line-height: var(--lh-secondary); color: var(--text-2); }
.cycle-head__when strong { font-weight: 600; color: var(--text-2); }
.cycle-head__when strong.is-open { color: var(--ink); }
.cycle { background: var(--surface); border-radius: var(--r-lg); padding: 16px 20px; display: grid; gap: 12px; }
.switch { margin-block-end: 12px; }
/* Ba điểm đặt cạnh nhau, ngăn bằng đường mảnh, không lồng thẻ trong thẻ. */
.scores { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; padding-block-end: 12px; border-block-end: 1px solid var(--hairline); }
.score { min-inline-size: 0; padding-inline: 12px; }
.score:first-child { padding-inline-start: 0; }
.score + .score { border-inline-start: 1px solid var(--hairline); }
@container page (inline-size < 18em) {
  .scores { grid-template-columns: 1fr; gap: 10px; }
  .score { padding-inline: 0; }
  .score + .score { border-inline-start: 0; }
}
.score dt { font-size: var(--fs-meta); color: var(--text-2); font-weight: 600; line-height: var(--lh-meta); margin-block-end: 2px; }
.score dd { margin: 0; }
.score__v { font-size: var(--fs-stat); font-weight: 600; line-height: var(--lh-stat); }
.score__max { color: var(--text-3); font-weight: 600; margin-inline-start: 1px; }
.score__hint { display: block; font-size: var(--fs-meta); color: var(--text-3); line-height: var(--lh-meta); }
.cycle .btn { margin-block-start: 4px; }

.goal { padding: 14px 16px; }
.goal + .goal { border-block-start: 1px solid var(--hairline); }
.goal__title { font-weight: 500; margin-block: 2px 8px; }
.goal__row { display: flex; align-items: center; gap: 10px; }
.goal__bar { flex: 1; block-size: 8px; appearance: none; border: 0; border-radius: 4px; overflow: hidden; background: var(--skeleton); }
.goal__bar::-webkit-progress-bar { background: var(--skeleton); }
.goal__bar::-webkit-progress-value { background: var(--neutral-text); border-radius: 4px; }
.goal__bar::-moz-progress-bar { background: var(--neutral-text); }
.goal__pct { font-weight: 600; min-inline-size: 3ch; text-align: end; }

.fb { margin: 0; padding: 14px 16px; }
.fb + .fb { border-block-start: 1px solid var(--hairline); }
.fb__text { margin: 4px 0 0; font-size: var(--fs-body); line-height: var(--lh-body); }
.fb__detail { margin-block-start: 4px; }
.fb__sum { display: list-item; padding-block: 13px; min-block-size: 48px; font-size: var(--fs-label); font-weight: 600; color: var(--text-2); cursor: pointer; }
.fb__table { inline-size: 100%; border-collapse: collapse; }
.fb__table th { text-align: start; font-weight: 400; padding: 8px 12px 8px 0; line-height: var(--lh-row); }
.fb__table td { text-align: end; font-weight: 600; padding-block: 8px; white-space: nowrap; vertical-align: top; }
.fb__table tr + tr > * { border-block-start: 1px solid var(--hairline); }
</style>
