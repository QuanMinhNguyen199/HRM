<script setup>
import { Info } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtNumber } from '@/lib/format.js'

const { data, error, loading, run } = useAsync(() => api.getLeaveBalances())
</script>

<template>
  <AppBar title="Số dư phép" :back="{ name: 'requests' }" />
  <main id="main" class="page">
    <States v-if="loading && !data" kind="loading" :rows="4" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
    <template v-else-if="data">
      <ul class="balances">
        <li v-for="t in data" :key="t.name" class="bal">
          <div class="bal__head">
            <h2 class="bal__name">{{ t.name }}</h2>
            <p v-if="t.remaining != null" class="bal__remain num"><b>{{ fmtNumber(t.remaining) }}</b> ngày còn lại</p>
            <p v-else class="bal__remain">Không trừ quỹ phép</p>
          </div>
          <dl v-if="t.allocated != null" class="bal__grid num">
            <div><dt>{{ t.role === 'annual' ? 'Đã tích lũy' : 'Được cấp' }}</dt><dd>{{ fmtNumber(t.allocated) }}</dd></div>
            <div><dt>Đã nghỉ</dt><dd>{{ fmtNumber(t.used) }}</dd></div>
            <div><dt>Chờ duyệt</dt><dd>{{ fmtNumber(t.pending) }}</dd></div>
          </dl>
          <!-- Phép năm theo chính sách THG: tích lũy theo tháng làm việc chính thức, tối đa theo quỹ năm. -->
          <p v-if="t.role === 'annual'" class="meta">
            Cộng 1 ngày sau mỗi tháng làm việc chính thức, tối đa <span class="num">{{ t.quota }}</span> ngày/năm.
            <template v-if="t.debt > 0"> Đang tạm ứng <span class="num">{{ fmtNumber(t.debt) }}</span> ngày.</template>
          </p>
          <!-- "Không trừ quỹ phép" đã nói ở đầu thẻ, không lặp ghi chú cùng nghĩa ở dòng này. -->
          <p v-else class="meta">Đã nghỉ năm nay: <span class="num">{{ fmtNumber(t.used) }}</span> ngày</p>
        </li>
      </ul>
      <p class="notice notice--info hint">
        <Info :size="18" aria-hidden="true" />
        Số ngày lấy từ Frappe HR. Ngày đang chờ duyệt đã được tạm trừ khỏi số còn lại.
      </p>
    </template>
  </main>
</template>

<style scoped>
.balances { list-style: none; display: grid; gap: 12px; }
.bal { box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-lg); padding: 14px 16px; display: grid; gap: 10px; }
.bal__head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; }
.bal__name { font-size: var(--fs-row); font-weight: 600; line-height: var(--lh-row); }
.bal__remain { color: var(--text-2); font-size: var(--fs-secondary); line-height: var(--lh-secondary); }
.bal__remain b { color: var(--ink); font-size: var(--fs-stat); font-weight: 600; line-height: var(--lh-stat); }
.bal__grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 0; }
.bal__grid div { background: var(--surface-2); border-radius: 10px; padding: 8px 10px; }
.bal__grid dt { font-size: var(--fs-meta); color: var(--text-3); line-height: var(--lh-meta); }
.bal__grid dd { margin: 0; font-weight: 600; }
.hint { margin-block-start: 16px; }
</style>
