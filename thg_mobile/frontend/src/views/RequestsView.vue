<script setup>
import { computed, ref } from 'vue'
import { FileText, Plus } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import Segmented from '@/components/Segmented.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { REQUEST_KINDS, requestSummary } from '@/lib/requests.js'
import { relativeTime, instantToDate } from '@/lib/dates.js'

const { data, error, loading, run } = useAsync(() => api.listMyRequests())
const filter = ref('all')
const groups = computed(() => {
  const list = (data.value ?? []).filter((r) => filter.value === 'all' || (filter.value === 'open' ? r.status === 'open' : r.status !== 'open'))
  const map = new Map()
  for (const r of list) {
    const [y, m] = instantToDate(r.createdAt).split('-')
    const key = `Tháng ${Number(m)}/${y}`
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(r)
  }
  return [...map.entries()]
})
const options = computed(() => [
  { value: 'all', label: 'Tất cả' },
  { value: 'open', label: 'Chờ duyệt' },
  { value: 'done', label: 'Đã xử lý' },
])
</script>

<template>
  <AppBar title="Đơn từ" large />
  <main id="main" class="page page--with-tabs">
    <!-- Một nút tạo đơn; chọn loại đơn ở màn riêng để danh sách đơn của tôi lên đầu. -->
    <div class="btn-row create">
      <RouterLink :to="{ name: 'request-pick' }" class="btn btn--primary">
        <Plus :size="20" aria-hidden="true" /> Tạo đơn mới
      </RouterLink>
      <RouterLink :to="{ name: 'balances' }" class="btn btn--secondary">Số dư phép</RouterLink>
    </div>

    <section class="section" aria-labelledby="mine-title">
      <div class="section__head"><h2 id="mine-title" class="section__title">Đơn của tôi</h2></div>
      <States v-if="loading && !data" kind="loading" />
      <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
      <template v-else-if="data">
        <Segmented v-model="filter" :options="options" legend="Lọc đơn theo trạng thái" class="filter" />
        <States
          v-if="!groups.length"
          :icon="FileText"
          :title="filter === 'open' ? 'Không có đơn nào đang chờ duyệt' : 'Chưa có đơn nào'"
          text="Đơn bạn gửi sẽ hiện ở đây kèm trạng thái duyệt."
        />
        <div v-for="[month, items] in groups" :key="month" class="month">
          <h3 class="month__title">{{ month }}</h3>
          <div class="group">
            <RouterLink v-for="r in items" :key="r.id" :to="{ name: 'request', params: { id: r.id } }" class="row row--has-icon">
              <span class="row__icon" aria-hidden="true"><component :is="REQUEST_KINDS[r.kind].icon" :size="20" /></span>
              <span class="row__body">
                <span class="row__title">{{ REQUEST_KINDS[r.kind].label }}</span>
                <span class="row__sub num">{{ requestSummary(r) }}</span>
                <span class="meta">Gửi {{ relativeTime(r.createdAt) }}</span>
              </span>
              <StatusChip :status="r.status" />
            </RouterLink>
          </div>
        </div>
      </template>
    </section>
  </main>
</template>

<style scoped>
.create { margin-block: 8px 8px; }
.create > .btn--primary { flex: 3; }
.create > .btn--secondary { flex: 2; }
.filter { margin-block-end: 14px; }
.month + .month { margin-block-start: 18px; }
.month__title { font-size: var(--fs-meta); font-weight: 600; color: var(--text-3); padding: 0 4px 8px; line-height: var(--lh-meta); }
</style>
