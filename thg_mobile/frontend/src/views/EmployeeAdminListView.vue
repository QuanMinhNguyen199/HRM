<script setup>
// Quản lý → Nhân viên (Ban Giám đốc, 14/12/2026). Tìm theo tên, chức danh hoặc mã, lọc theo bộ phận,
// mở một người để gắn vai trò, đổi người quản lý, bộ phận và quyền. Danh sách nhóm theo bộ phận.
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronRight, MagnifyingGlass, UserList } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { initials } from '@/lib/format.js'
import { ROLE_LABEL } from '@/lib/permissions.js'

const route = useRoute()
const router = useRouter()
const { data, error, loading, run } = useAsync(() => api.listEmployees())

// Từ khóa và bộ phận nằm trong URL: mở một người rồi quay lại vẫn giữ bộ lọc.
const q = computed({
  get: () => String(route.query.q ?? ''),
  set: (v) => router.replace({ query: { ...route.query, q: v || undefined } }),
})
const dept = computed({
  get: () => String(route.query.bp ?? ''),
  set: (v) => router.replace({ query: { ...route.query, bp: v || undefined } }),
})

const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
const departments = computed(() => [...new Set((data.value ?? []).map((e) => e.department).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')))
const rows = computed(() => {
  const needle = fold(q.value.trim())
  return (data.value ?? []).filter((e) => (!dept.value || e.department === dept.value)
    && (!needle || fold(`${e.name} ${e.designation} ${e.id}`).includes(needle)))
})
const groups = computed(() => {
  const by = new Map()
  for (const e of rows.value) {
    const k = e.department || 'Chưa có bộ phận'
    if (!by.has(k)) by.set(k, [])
    by.get(k).push(e)
  }
  return [...by].sort(([a], [b]) => a.localeCompare(b, 'vi'))
})
const filtered = computed(() => !!(q.value.trim() || dept.value))

// Vai trò trên app của một người. Trưởng bộ phận tự có khi đang có người báo cáo trực tiếp.
// Ai cũng là Nhân viên nên dòng chỉ có vai trò đó thì không ghi gì, để người có vai trò khác nổi lên.
function roleLine(e) {
  if (!e.hasUser) return 'Chưa có tài khoản đăng nhập'
  const roles = new Set(e.roles)
  if (e.hasReports) roles.add('manager')
  const labels = Object.keys(ROLE_LABEL).filter((k) => roles.has(k)).map((k) => ROLE_LABEL[k])
  return labels.join(' · ')
}
const clear = () => router.replace({ query: {} })
</script>

<template>
  <AppBar title="Nhân viên" :back="{ name: 'manage' }" />
  <main id="main" class="page">
    <States v-if="loading && !data" kind="loading" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
    <template v-else-if="data">
      <div class="filters" role="search">
        <div class="field">
          <label class="field__label" for="emp-q">Tìm nhân viên</label>
          <div class="search">
            <MagnifyingGlass :size="20" class="search__icon" aria-hidden="true" />
            <input id="emp-q" v-model="q" type="search" class="input search__input" placeholder="Tên, chức danh hoặc mã" autocomplete="off" enterkeyhint="search" />
          </div>
        </div>
        <div class="field">
          <label class="field__label" for="emp-dept">Bộ phận</label>
          <select id="emp-dept" v-model="dept" class="select">
            <option value="">Tất cả bộ phận</option>
            <option v-for="d in departments" :key="d" :value="d">{{ d }}</option>
          </select>
        </div>
      </div>

      <p class="meta num chips-meta" aria-live="polite">
        <template v-if="filtered">{{ rows.length }} trên {{ data.length }} nhân viên khớp bộ lọc</template>
        <template v-else>{{ data.length }} nhân viên đang làm việc</template>
      </p>

      <States v-if="!rows.length" :icon="UserList" title="Không có nhân viên nào khớp" text="Thử tên khác, hoặc chọn Tất cả bộ phận." />
      <button v-if="!rows.length && filtered" type="button" class="btn btn--secondary btn--block" @click="clear">Xóa bộ lọc</button>

      <section v-for="[name, list] in groups" :key="name" class="section" :aria-label="name">
        <h2 class="section__title">{{ name }}</h2>
        <div class="group">
          <RouterLink v-for="e in list" :key="e.id" :to="{ name: 'employee-admin', params: { id: e.id } }" class="item">
            <span class="avatar" aria-hidden="true">{{ initials(e.name) }}</span>
            <span class="item__title">{{ e.name }}</span>
            <ChevronRight :size="20" class="row__chev item__end" aria-hidden="true" />
            <span class="item__line">{{ e.designation || 'Chưa có chức danh' }}</span>
            <span v-if="roleLine(e)" class="item__meta">{{ roleLine(e) }}</span>
          </RouterLink>
        </div>
      </section>
    </template>
  </main>
</template>

<style scoped>
.filters { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 12px; }
@container page (inline-size < 26em) { .filters { grid-template-columns: minmax(0, 1fr); } }
.search { position: relative; }
.search__icon { position: absolute; inset-inline-start: 14px; inset-block-start: 50%; translate: 0 -50%; color: var(--text-3); pointer-events: none; }
.search__input { padding-inline-start: 44px; }
.chips-meta { margin-block-start: 12px; }
</style>
