<script setup>
import { computed } from 'vue'
import { DoorOpen, FileText, Plus } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import Segmented from '@/components/Segmented.vue'
import { useQueryState } from '@/composables/useQueryState.js'
import { useProgressiveList } from '@/composables/useProgressiveList.js'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { REQUEST_KINDS, requestParts } from '@/lib/requests.js'
import { relativeTime, instantToDate, fmtDate } from '@/lib/dates.js'
import { RES_STATUS } from '@/lib/resignation.js'
import { FEATURES } from '@/lib/features.js'

const { data, error, loading, run } = useAsync(() => api.listMyRequests())
// Đơn xin nghỉ việc của chính mình: khối riêng trên đầu, chỉ hiện khi có. Lỗi tải thì bỏ qua, danh sách đơn vẫn dùng được.
// Đang tạm ẩn (lib/features.js) thì không tải.
const resign = useAsync(() => api.listResignations().catch(() => null), { immediate: FEATURES.resignation })
const myResign = computed(() => resign.data.value?.mine ?? [])
// Nhóm đang chọn lưu ở ?nhom= để mở một đơn rồi quay lại vẫn đúng nhóm.
const filter = useQueryState('nhom', ['all', 'open', 'done'], 'all')
const openCount = computed(() => (data.value ?? []).filter((r) => r.status === 'open').length)
const filtered = computed(() => (data.value ?? []).filter((r) => filter.value === 'all' || (filter.value === 'open' ? r.status === 'open' : r.status !== 'open')))
const shown = computed(() => filtered.value.length)
// Vẽ dần khi cuộn (useProgressiveList), rồi mới chia theo tháng.
const { shown: visible, more, sentinel, supported, loadMore } = useProgressiveList(filtered, { resetOn: filter })
const groups = computed(() => {
  const map = new Map()
  for (const r of visible.value) {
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
// Dòng meta: phần cần chú ý (đơn đang chờ duyệt) in đậm màu mực, phần còn lại xám.
const metaLine = computed(() => {
  if (!shown.value) return null
  if (filter.value === 'open') return { key: `${shown.value} đơn đang chờ duyệt`, rest: ', mới nhất ở trên' }
  if (filter.value === 'done') return { lead: `${shown.value} đơn đã duyệt, từ chối hoặc đã hủy` }
  return { lead: `${shown.value} đơn, mới nhất ở trên`, key: openCount.value ? `${openCount.value} đơn đang chờ duyệt` : '', sep: true }
})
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

    <section v-if="myResign.length" class="section" aria-labelledby="res-title">
      <div class="section__head"><h2 id="res-title" class="section__title">Đơn xin nghỉ việc</h2></div>
      <div class="group">
        <RouterLink v-for="r in myResign" :key="r.id" :to="{ name: 'resignation', params: { id: r.id } }" class="item">
          <span class="row__icon" aria-hidden="true"><DoorOpen :size="20" /></span>
          <span class="item__title">Nghỉ việc</span>
          <StatusChip :tone="RES_STATUS[r.status].tone" :label="RES_STATUS[r.status].label" />
          <span class="item__line num">Làm đến {{ fmtDate(r.lastDay) }}</span>
          <span class="item__meta">Gửi {{ relativeTime(r.createdAt) }}</span>
        </RouterLink>
      </div>
    </section>

    <section class="section" aria-labelledby="mine-title">
      <div class="section__head"><h2 id="mine-title" class="section__title">Đơn của tôi</h2></div>
      <States v-if="loading && !data" kind="loading" />
      <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
      <template v-else-if="data">
        <Segmented v-model="filter" :options="options" legend="Lọc đơn theo trạng thái" class="switch" />
        <p v-if="metaLine" class="meta num chips-meta">{{ metaLine.lead }}<template v-if="metaLine.key"><template v-if="metaLine.sep"> · </template><strong>{{ metaLine.key }}</strong></template>{{ metaLine.rest }}</p>
        <States
          v-if="!groups.length"
          :icon="FileText"
          :title="filter === 'open' ? 'Không có đơn nào đang chờ duyệt' : filter === 'done' ? 'Chưa có đơn nào đã xử lý' : 'Chưa có đơn nào'"
          text="Đơn bạn gửi sẽ hiện ở đây kèm trạng thái duyệt."
        />
        <div v-for="[month, items] in groups" :key="month" class="month">
          <h3 class="month__title">{{ month }}</h3>
          <div class="group">
            <RouterLink v-for="r in items" :key="r.id" :to="{ name: 'request', params: { id: r.id } }" class="item">
              <span class="row__icon" aria-hidden="true"><component :is="REQUEST_KINDS[r.kind].icon" :size="20" /></span>
              <span class="item__title">{{ REQUEST_KINDS[r.kind].label }}</span>
              <!-- Đang lọc "Chờ duyệt" thì trạng thái giống nhau ở mọi dòng, đã nói ở dòng meta: không gắn chip. -->
              <StatusChip v-if="filter !== 'open'" :status="r.status" />
              <span class="item__line num">{{ requestParts(r).when }}</span>
              <span class="item__meta">{{ [requestParts(r).detail, `Gửi ${relativeTime(r.createdAt)}`].filter(Boolean).join(' · ') }}</span>
            </RouterLink>
          </div>
        </div>
        <div v-if="more" ref="sentinel" class="sentinel">
          <button v-if="!supported" type="button" class="btn btn--secondary btn--block" @click="loadMore">Xem thêm</button>
        </div>
      </template>
    </section>
  </main>
</template>

<style scoped>
.create { margin-block: 8px 8px; }
.create > .btn--primary { flex: 3; }
.create > .btn--secondary { flex: 2; }
.month + .month { margin-block-start: 18px; }
.switch { margin-block-end: 12px; }
.sentinel { min-block-size: 1px; margin-block-start: 12px; }
.month__title { font-size: var(--fs-meta); font-weight: 600; color: var(--text-3); padding: 0 4px 8px; line-height: var(--lh-meta); }
</style>
