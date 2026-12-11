<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Info } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtMonth, fmtRange, fmtDate, instantToDate } from '@/lib/dates.js'
import { fmtMoney, fmtNumber } from '@/lib/format.js'

const route = useRoute()
const { data: p, error, loading, run } = useAsync(() => api.getPayslip(route.params.id))
const money = (n) => fmtMoney(n, p.value?.currency)
const groups = computed(() => {
  const x = p.value
  if (!x) return []
  return [
    { key: 'earn', title: 'Thu nhập', rows: x.earnings, total: ['Tổng thu nhập', x.gross] },
    { key: 'deduct', title: 'Khấu trừ', rows: x.deductions, total: ['Tổng khấu trừ', x.deduction] },
  ]
})
</script>

<template>
  <AppBar :heading="false" title="Phiếu lương" :back="{ name: 'pay' }" />
  <main id="main" class="page">
    <States v-if="loading && !p" kind="loading" :rows="4" />
    <States v-else-if="error && !p" kind="error" :error="error" @retry="run" />
    <template v-else-if="p">
      <section class="group head" aria-labelledby="slip-h">
        <h1 id="slip-h" class="head__title">Phiếu lương {{ fmtMonth(p.to).toLowerCase() }}</h1>
        <p class="meta num">{{ fmtRange(p.from, p.to) }} · gửi email {{ fmtDate(instantToDate(p.emailedAt)) }}</p>
        <div class="net">
          <span class="net__label">Thực nhận</span>
          <span class="net__value num">{{ money(p.net) }}</span>
        </div>
        <p class="days num">Ngày công {{ fmtNumber(p.paymentDays) }}/{{ fmtNumber(p.workingDays) }} ngày</p>
      </section>

      <section v-for="g in groups" :key="g.key" class="section" :aria-labelledby="`${g.key}-h`">
        <h2 :id="`${g.key}-h`" class="section__title">{{ g.title }}</h2>
        <div class="group">
          <dl class="kv">
            <template v-for="r in g.rows" :key="r.label">
              <dt>{{ r.label }}</dt>
              <dd class="num">{{ money(r.amount) }}</dd>
            </template>
            <dt class="total">{{ g.total[0] }}</dt>
            <dd class="total num">{{ money(g.total[1]) }}</dd>
          </dl>
        </div>
      </section>

      <p class="meta foot">
        <Info :size="14" aria-hidden="true" class="foot__icon" />
        <span>Phiếu chi tiết gốc nằm trong email Phòng Nhân sự gửi bạn.<template v-if="api.isDemo"> Số tiền ở bản demo là số minh họa.</template></span>
      </p>
    </template>
  </main>
</template>

<style scoped>
.head { padding: 16px; margin-block-end: 8px; display: grid; gap: 4px; }
.head__title { font-size: var(--fs-entity); font-weight: 600; line-height: var(--lh-entity); text-wrap: balance; }
.net { display: grid; gap: 2px; margin-block-start: 12px; padding-block-start: 12px; border-block-start: 1px solid var(--hairline); }
.net__label { color: var(--text-2); font-size: var(--fs-label); font-weight: 500; }
.net__value { font-size: var(--fs-stat); line-height: var(--lh-stat); font-weight: 600; color: var(--ink); overflow-wrap: anywhere; }
.days { color: var(--text-2); font-size: var(--fs-secondary); }
.kv dt.total, .kv dd.total { color: var(--ink); font-weight: 600; }
.foot { display: flex; gap: 6px; align-items: flex-start; padding: 4px; }
.foot__icon { flex: none; margin-block-start: 3px; }
</style>
