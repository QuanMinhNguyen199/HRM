<script setup>
// Quản lý → Nghỉ việc. Một danh sách theo nhóm việc: đơn chờ người này duyệt, đơn đang ở bước khác,
// đơn đã duyệt còn bàn giao, đơn đã xong. Kế toán chỉ thấy đơn đã duyệt nên chỉ có hai nhóm sau.
import { computed } from 'vue'
import { ChevronRight, DoorOpen } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import FilterChips from '@/components/FilterChips.vue'
import { useQueryState } from '@/composables/useQueryState.js'
import { api } from '@/api/index.js'
import { hasAnyRole } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDate, relativeTime } from '@/lib/dates.js'
import { initials } from '@/lib/format.js'
import { RES_STATUS, noticeText } from '@/lib/resignation.js'

const { data, error, loading, run } = useAsync(() => api.listResignations())
const approves = hasAnyRole(['manager', 'hr', 'director'])

const GROUPS = {
  todo: { label: 'Chờ bạn duyệt', empty: 'Không còn đơn nào chờ bạn duyệt', meta: (n) => `${n} đơn chờ bạn duyệt` },
  open: { label: 'Đang duyệt', empty: 'Không có đơn nào ở bước khác', meta: (n) => `${n} đơn đang chờ người khác duyệt` },
  clearing: { label: 'Đang bàn giao', empty: 'Không có đơn nào đang bàn giao', meta: (n) => `${n} đơn đã duyệt, còn mục bàn giao chưa xong` },
  done: { label: 'Đã xong', empty: 'Chưa có đơn nào đã xong', meta: (n) => `${n} đơn đã bàn giao xong, bị từ chối hoặc đã rút` },
}
const keys = approves ? ['todo', 'open', 'clearing', 'done'] : ['clearing', 'done']
const view = useQueryState('nhom', keys, keys[0])
const rows = computed(() => data.value?.[view.value] ?? [])
const options = computed(() => keys.map((k) => ({
  value: k, label: GROUPS[k].label,
  alert: k === 'todo' && data.value?.todo.length ? 'có đơn chờ bạn duyệt' : undefined,
})))
// Dòng meta: phần cần chú ý (còn bàn giao, báo trước thiếu) in đậm; không chỉ dựa vào màu.
const meta = (r) => [
  view.value === 'clearing' && { key: true, text: `Còn ${r.clearanceLeft} mục bàn giao` },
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
      <FilterChips v-model="view" :options="options" legend="Nhóm đơn" />
      <section aria-labelledby="g-title">
        <h2 id="g-title" class="visually-hidden">{{ GROUPS[view].label }}</h2>
        <p v-if="rows.length" class="meta num chips-meta">
          <strong v-if="view === 'todo'">{{ GROUPS[view].meta(rows.length) }}</strong><template v-else>{{ GROUPS[view].meta(rows.length) }}</template>
        </p>
        <States v-if="!rows.length" :icon="DoorOpen" :title="GROUPS[view].empty" />
        <div v-else class="group">
          <RouterLink v-for="r in rows" :key="r.id" :to="{ name: 'resignation', params: { id: r.id } }" class="item">
            <span class="avatar" aria-hidden="true">{{ initials(r.employee.name) }}</span>
            <span class="item__title">{{ r.employee.name }}</span>
            <!-- Nhóm Chờ bạn duyệt: mọi dòng cùng trạng thái, đã nói ở dòng meta. -->
            <StatusChip v-if="view !== 'todo'" :tone="RES_STATUS[r.status].tone" :label="RES_STATUS[r.status].label" />
            <ChevronRight v-else :size="20" class="row__chev item__end" aria-hidden="true" />
            <span class="item__line num">{{ line(r) }}</span>
            <span class="item__meta num"><template v-for="(m, i) in meta(r)" :key="i"><template v-if="i"> · </template><strong v-if="m.key">{{ m.text }}</strong><template v-else>{{ m.text }}</template></template></span>
          </RouterLink>
        </div>
      </section>
    </template>
  </main>
</template>
