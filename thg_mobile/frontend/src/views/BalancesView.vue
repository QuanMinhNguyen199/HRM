<script setup>
import { computed } from 'vue'
import { Info } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtNumber } from '@/lib/format.js'
import { fmtDate } from '@/lib/dates.js'

const { data, error, loading, run } = useAsync(() => api.getLeaveBalances())
const counted = computed(() => (data.value ?? []).filter((t) => t.remaining != null))
const free = computed(() => (data.value ?? []).filter((t) => t.remaining == null))
</script>

<template>
  <AppBar title="Số dư phép" :back="{ name: 'requests' }" />
  <main id="main" class="page">
    <States v-if="loading && !data" kind="loading" :rows="4" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
    <template v-else-if="data">
      <ul class="balances">
        <li v-for="t in counted" :key="t.name" class="bal">
          <h2 class="bal__name">{{ t.name }}</h2>
          <p class="bal__remain num"><b>{{ fmtNumber(t.remaining) }}</b> ngày còn lại</p>
          <dl v-if="t.allocated != null" class="stats bal__stats">
            <div><dt>{{ t.role === 'annual' ? 'Đã tích lũy' : 'Được cấp' }}</dt><dd>{{ fmtNumber(t.allocated) }}</dd></div>
            <div><dt>Đã nghỉ</dt><dd>{{ fmtNumber(t.used) }}</dd></div>
            <div><dt>Chờ duyệt</dt><dd>{{ fmtNumber(t.pending) }}</dd></div>
          </dl>
          <!-- Phép năm (15/12/2026): quỹ năm = 12 ngày cơ bản + 1 ngày mỗi 5 năm thâm niên, tích lũy theo tháng.
               Server cũ chưa trả seniority thì chỉ ghi quỹ năm và cách tích lũy. -->
          <div v-if="t.role === 'annual'" class="bal__notes">
            <p class="meta">
              Quỹ phép năm nay: <strong class="num">{{ fmtNumber(t.quota) }}</strong> ngày<template v-if="t.seniority?.days"> (<span class="num">{{ fmtNumber(t.baseQuota) }}</span> ngày cơ bản +&nbsp;<span class="num">{{ t.seniority.days }}</span>&nbsp;ngày thâm niên <span class="num">{{ t.seniority.days * 5 }}</span> năm)</template>.
            </p>
            <p class="meta">
              Tích lũy 1 ngày/tháng làm việc<template v-if="t.seniority?.next">; mốc +1&nbsp;ngày tiếp theo từ <span class="num">{{ fmtDate(t.seniority.next) }}</span></template>.
            </p>
            <p v-if="t.debt > 0" class="meta">Đang tạm ứng <span class="num">{{ fmtNumber(t.debt) }}</span> ngày.</p>
          </div>
        </li>
      </ul>

      <!-- Loại nghỉ không trừ quỹ: nói "không trừ quỹ" một lần ở tiêu đề mục, mỗi dòng chỉ còn số ngày đã nghỉ. -->
      <section v-if="free.length" class="section" aria-labelledby="free-title">
        <h2 id="free-title" class="section__title">Không trừ quỹ phép</h2>
        <ul class="group">
          <li v-for="t in free" :key="t.name" class="row">
            <span class="row__body">
              <span class="row__title">{{ t.name }}</span>
              <span class="row__sub num">Đã nghỉ năm nay: {{ fmtNumber(t.used) }} ngày</span>
            </span>
          </li>
        </ul>
      </section>
      <p class="notice notice--info hint">
        <Info :size="18" aria-hidden="true" />
        Số ngày lấy từ Frappe HR. Ngày đang chờ duyệt đã được tạm trừ khỏi số còn lại.
      </p>
    </template>
  </main>
</template>

<style scoped>
.balances { list-style: none; display: grid; gap: 12px; }
.bal { background: var(--surface); border-radius: var(--r-lg); padding: 18px 20px; display: grid; gap: 4px; }
.bal__notes { display: grid; gap: 4px; }
.bal__name { font-size: var(--fs-label); font-weight: 600; line-height: var(--lh-label); color: var(--text-2); }
.bal__remain { color: var(--text-2); font-size: var(--fs-secondary); line-height: var(--lh-secondary); }
.bal__remain b { color: var(--ink); font-size: 1.75rem; font-weight: 600; line-height: 1.2; letter-spacing: -0.01em; margin-inline-end: 2px; }
.bal__stats { margin-block: 12px 4px; padding-block-start: 12px; border-block-start: 1px solid var(--hairline); }
.hint { margin-block-start: 16px; }
</style>
