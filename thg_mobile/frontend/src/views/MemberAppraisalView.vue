<script setup>
// Quản lý → Đánh giá → một người (15/12/2026): trưởng bộ phận xem đúng những gì nhân viên thấy trong kỳ đang mở và
// làm phần việc của mình: giao, sửa mục tiêu theo KRA (Goal), cập nhật tiến độ, viết nhận xét theo tiêu chí. Nhân viên
// thấy cùng các mục tiêu và điểm mục tiêu ở Cá nhân → Đánh giá.
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronRight, MessageSquareQuote } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import GoalBoard from '@/components/GoalBoard.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtRange } from '@/lib/dates.js'
import { fmtScore } from '@/lib/format.js'

const route = useRoute()
const { data: m, error, loading, run } = useAsync(() => api.getMemberAppraisal(route.params.id))
const back = { name: 'manage-appraisal' }
const fbLine = computed(() => (m.value?.feedback?.status === 'submitted' ? 'Đã gửi' : 'Chưa gửi'))
</script>

<template>
  <AppBar :heading="false" title="Đánh giá nhân viên" :back="back" />
  <main id="main" class="page">
    <States v-if="loading && !m" kind="loading" :rows="3" />
    <States v-else-if="error && !m" kind="error" :error="error" @retry="run" />
    <template v-else-if="m">
      <header class="head">
        <h1 class="head__title">{{ m.employee.name }}</h1>
        <p class="meta">{{ [m.employee.designation, m.employee.department].filter(Boolean).join(' · ') }}</p>
        <p v-if="m.inCycle" class="meta num">{{ m.cycle }} · {{ fmtRange(m.period.from, m.period.to) }} · {{ m.template.title }}</p>
      </header>

      <States v-if="!m.inCycle" title="Chưa có kỳ đánh giá đang mở" text="Cần Phòng Nhân sự mở kỳ và gán mẫu cho người này trên Frappe HR." />
      <template v-else>
        <section class="section" aria-labelledby="st-title">
          <h2 id="st-title" class="section__title">Tình hình</h2>
          <div class="group">
            <dl class="kv">
              <div class="kv__row">
                <dt>Điểm mục tiêu</dt>
                <dd class="num">{{ m.goalScore != null ? `${fmtScore(m.goalScore)}/5` : 'Chưa có' }}</dd>
              </div>
              <div class="kv__row">
                <dt>Tự đánh giá</dt>
                <dd>{{ m.selfDone ? 'Đã làm' : 'Chưa làm' }}</dd>
              </div>
            </dl>
          </div>
        </section>

        <section class="section" aria-labelledby="g-title">
          <h2 id="g-title" class="section__title">Mục tiêu</h2>
          <GoalBoard :goals="m.goals" :kras="m.template.kras" :employee-id="m.employee.id" :period="m.period" can-manage can-progress @changed="run" />
        </section>

        <section v-if="m.feedback" class="section" aria-labelledby="fb-title">
          <h2 id="fb-title" class="section__title">Nhận xét của bạn</h2>
          <div class="group">
            <RouterLink :to="{ name: 'feedback', params: { id: m.feedback.taskId } }" class="row row--has-icon">
              <span class="row__icon" aria-hidden="true"><MessageSquareQuote :size="20" /></span>
              <span class="row__body"><span class="row__title">Phiếu nhận xét theo tiêu chí</span><span class="row__sub">{{ fbLine }}</span></span>
              <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
            </RouterLink>
          </div>
        </section>
      </template>
    </template>
  </main>
</template>

<style scoped>
.head { display: grid; gap: 2px; padding-inline: 4px; margin-block: 4px 8px; }
.head__title { font-size: var(--fs-entity); font-weight: 600; line-height: var(--lh-entity); margin-block-end: 4px; }
</style>
