<script setup>
// Quản lý → Nghỉ việc. Thanh chọn kiểu ứng dụng (segmented control của iOS, segmented buttons của Material 3) ở đầu
// màn, một danh sách mỗi lúc, tự tải thêm khi cuộn tới cuối. Ba phần: Cần duyệt (đơn chờ người này), Đang xử lý (chờ
// người khác duyệt hoặc đã duyệt còn bàn giao, mỗi dòng có chip nói đang ở đâu), Đã kết thúc. Kế toán chỉ thấy đơn đã
// duyệt nên chỉ có hai phần.
import { computed } from 'vue'
import { ChevronRight, DoorOpen } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import Segmented from '@/components/Segmented.vue'
import { useQueryState } from '@/composables/useQueryState.js'
import { useProgressiveList } from '@/composables/useProgressiveList.js'
import { api } from '@/api/index.js'
import { hasAnyRole } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDate, relativeTime } from '@/lib/dates.js'
import { initials } from '@/lib/format.js'
import { RES_STATUS, noticeText } from '@/lib/resignation.js'

const { data, error, loading, run } = useAsync(() => api.listResignations())
const approves = hasAnyRole(['manager', 'hr', 'director'])

const GROUPS = {
  todo: { label: 'Cần duyệt', empty: 'Không còn đơn nào chờ bạn duyệt', meta: (n) => `${n} đơn chờ bạn duyệt` },
  active: { label: approves ? 'Đang xử lý' : 'Đang bàn giao', empty: approves ? 'Không có đơn nào đang xử lý' : 'Không có đơn nào đang bàn giao', meta: (n) => (approves ? `${n} đơn chờ người khác duyệt hoặc đang bàn giao` : `${n} đơn đã duyệt, còn mục bàn giao chưa xong`) },
  done: { label: 'Đã kết thúc', empty: 'Chưa có đơn nào kết thúc', meta: (n) => `${n} đơn: bàn giao xong, bị từ chối hoặc đã rút` },
}
const keys = approves ? ['todo', 'active', 'done'] : ['active', 'done']
const rowsOf = (k) => {
  const d = data.value
  if (!d) return []
  // Đang xử lý: chờ người khác duyệt trước, rồi đơn đã duyệt còn bàn giao.
  if (k === 'active') return approves ? [...d.open, ...d.clearing] : d.clearing
  return d[k] ?? []
}
// Mặc định mở phần có việc của người này; không có thì Đang xử lý.
const view = useQueryState('nhom', keys, () => (approves && data.value?.todo.length ? 'todo' : 'active'))
const options = computed(() => keys.map((k) => ({
  value: k, label: GROUPS[k].label,
  alert: k === 'todo' && data.value?.todo.length ? 'có đơn chờ bạn duyệt' : undefined,
})))

const rows = computed(() => rowsOf(view.value))
// Tải dần khi cuộn (useProgressiveList), về đợt đầu khi đổi phần.
const { shown, more, sentinel, supported, loadMore } = useProgressiveList(rows, { resetOn: view })

// Chip mỗi dòng: chỉ ở phần trộn nhiều trạng thái. Cần duyệt cùng một trạng thái, đã nói ở thanh chọn.
const chipOf = (r) => {
  if (view.value === 'todo') return null
  if (r.status === 'approved' && r.clearanceLeft) return { tone: 'approved', label: 'Đang bàn giao' }
  return RES_STATUS[r.status]
}
// Dòng meta: phần cần chú ý (còn bàn giao, báo trước thiếu) in đậm; không chỉ dựa vào màu.
const meta = (r) => [
  r.status === 'approved' && r.clearanceLeft > 0 && { key: true, text: `Còn ${r.clearanceLeft} mục bàn giao` },
  r.notice.short ? { key: true, text: `Báo trước thiếu ${r.notice.given}/${r.notice.required}` } : noticeText(r.notice) && { text: noticeText(r.notice) },
  { text: `Gửi ${relativeTime(r.createdAt)}` },
].filter(Boolean)
const line = (r) => [`Làm đến ${fmtDate(r.lastDay)}`, r.employee.department].filter(Boolean).join(' · ')
</script>

<template>
  <AppBar title="Nghỉ việc" :back="{ name: 'manage' }" />
  <main id="main" class="page">
    <States v-if="loading && !data" kind="loading" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
    <template v-else-if="data">
      <Segmented v-model="view" :options="options" legend="Nhóm đơn nghỉ việc" class="switch" />
      <section aria-labelledby="g-title">
        <h2 id="g-title" class="visually-hidden">{{ GROUPS[view].label }}</h2>
        <p v-if="rows.length" class="meta num chips-meta">
          <strong v-if="view === 'todo'">{{ GROUPS[view].meta(rows.length) }}</strong><template v-else>{{ GROUPS[view].meta(rows.length) }}</template>
        </p>
        <States v-if="!rows.length" :icon="DoorOpen" :title="GROUPS[view].empty" />
        <div v-else class="group">
          <RouterLink v-for="r in shown" :key="r.id" :to="{ name: 'resignation', params: { id: r.id } }" class="item">
            <span class="avatar" aria-hidden="true">{{ initials(r.employee.name) }}</span>
            <span class="item__title">{{ r.employee.name }}</span>
            <StatusChip v-if="chipOf(r)" :tone="chipOf(r).tone" :label="chipOf(r).label" />
            <ChevronRight v-else :size="20" class="row__chev item__end" aria-hidden="true" />
            <span class="item__line num">{{ line(r) }}</span>
            <span class="item__meta num"><template v-for="(m, i) in meta(r)" :key="i"><template v-if="i"> · </template><strong v-if="m.key">{{ m.text }}</strong><template v-else>{{ m.text }}</template></template></span>
          </RouterLink>
        </div>
        <!-- Mốc tải thêm: lọt vào gần khung nhìn thì vẽ thêm một đợt. Nút chỉ để dùng khi không có IntersectionObserver. -->
        <div v-if="more" ref="sentinel" class="sentinel">
          <button v-if="!supported" type="button" class="btn btn--secondary btn--block" @click="loadMore">Xem thêm</button>
        </div>
      </section>
    </template>
  </main>
</template>

<style scoped>
.switch { margin-block-end: 12px; }
.sentinel { min-block-size: 1px; margin-block-start: 12px; }
</style>
