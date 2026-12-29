<script setup>
// Quản lý → Tài sản (Phòng Nhân sự, 29/12/2026). Tìm theo mã là việc chính; tìm được cả theo tên tài sản và người giữ.
// Dữ liệu là THG Asset, dùng chung với màn Tài sản trong Frappe Desk.
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronRight, Devices, Plus } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import AssetMoveSheet from '@/components/AssetMoveSheet.vue'
import SearchInput from '@/components/SearchInput.vue'
import Segmented from '@/components/Segmented.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { assetIcon } from '@/lib/assets.js'
import { fmtDate } from '@/lib/dates.js'
import { fold } from '@/lib/format.js'

const route = useRoute()
const router = useRouter()
const { data, error, loading, run } = useAsync(() => api.listAssets())

// Từ khóa và nhóm nằm trong URL: mở một tài sản rồi quay lại vẫn giữ chỗ đang tìm.
const q = computed({
  get: () => String(route.query.q ?? ''),
  set: (v) => router.replace({ query: { ...route.query, q: v || undefined } }),
})
const OPTIONS = [{ value: 'all', label: 'Tất cả' }, { value: 'available', label: 'Chưa cấp' }, { value: 'issued', label: 'Đã cấp' }]
const group = computed({
  get: () => (OPTIONS.some((o) => o.value === route.query.nhom) ? route.query.nhom : 'all'),
  set: (v) => router.replace({ query: { ...route.query, nhom: v === 'all' ? undefined : v } }),
})

const needle = computed(() => fold(q.value.trim()))
// Trùng mã đứng đầu, rồi mã bắt đầu bằng từ khóa, rồi các dòng khớp chỗ khác. Bằng nhau thì theo thứ tự mã của server.
const rank = (a) => { const id = fold(a.id); return id === needle.value ? 0 : id.startsWith(needle.value) ? 1 : id.includes(needle.value) ? 2 : 3 }
const rows = computed(() => {
  const list = (data.value ?? []).filter((a) => (group.value === 'all' || a.status === group.value)
    && (!needle.value || fold(`${a.id} ${a.name} ${a.holder} ${a.holderId}`).includes(needle.value)))
  return needle.value ? list.sort((a, b) => rank(a) - rank(b)) : list
})
const PAGE = 50
const limit = ref(PAGE)
watch([q, group], () => { limit.value = PAGE })

// Mã chưa có trong danh sách: mở thẳng form thêm với mã vừa gõ. Đang lọc theo nhóm thì mã có thể nằm ở nhóm khác.
const codeTaken = computed(() => (data.value ?? []).some((a) => fold(a.id) === needle.value))
const clear = () => router.replace({ query: {} })

// Cấp ngay trên dòng. Xong thì sửa đúng dòng đó, giữ chỗ đang cuộn; nút Cấp vừa bấm không còn nên đưa focus về dòng
// (hoặc về bộ lọc, khi đang lọc Chưa cấp và dòng đã rời danh sách).
const move = ref(null)
async function moved(next) {
  data.value = data.value.map((a) => (a.id === next.id ? next : a))
  await nextTick()
  ;(document.getElementById(`a-${next.id}`) ?? document.querySelector('.switch input:checked'))?.focus({ preventScroll: true })
}
</script>

<template>
  <AppBar title="Tài sản" :back="{ name: 'manage' }">
    <template #actions>
      <RouterLink :to="{ name: 'asset-new' }" class="bar-action" aria-label="Thêm tài sản" title="Thêm tài sản">
        <Plus :size="24" aria-hidden="true" />
      </RouterLink>
    </template>
  </AppBar>
  <main id="main" class="page">
    <States v-if="loading && !data" kind="loading" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
    <States v-else-if="data && !data.length" :icon="Devices" title="Chưa có tài sản nào" text="Thêm tài sản đầu tiên theo mã dán trên máy.">
      <RouterLink :to="{ name: 'asset-new' }" class="btn btn--primary">Thêm tài sản</RouterLink>
    </States>
    <template v-else-if="data">
      <div class="field" role="search">
        <label class="field__label" for="asset-q">Tìm tài sản</label>
        <SearchInput id="asset-q" v-model="q" placeholder="Mã, tên hoặc người giữ" autocapitalize="characters" autocorrect="off" spellcheck="false" />
      </div>
      <Segmented v-model="group" :options="OPTIONS" legend="Nhóm tài sản" class="switch" />

      <p class="visually-hidden" role="status">{{ needle ? `${rows.length} tài sản khớp` : '' }}</p>
      <States v-if="!rows.length" :icon="Devices" title="Không tìm thấy tài sản"
              :text="codeTaken ? 'Mã này đang ở nhóm khác.' : needle ? `Không có tài sản nào khớp “${q.trim()}”${group === 'all' ? '' : ' trong nhóm này'}.` : 'Nhóm này đang trống.'">
        <button v-if="group !== 'all' || !needle" type="button" class="btn btn--secondary" @click="group = 'all'">Tìm trong tất cả</button>
        <template v-else>
          <RouterLink :to="{ name: 'asset-new', query: { ma: q.trim() } }" class="btn btn--primary">Thêm mã này</RouterLink>
          <button type="button" class="btn btn--secondary" @click="clear">Xóa từ khóa</button>
        </template>
      </States>

      <div v-else class="group">
        <!-- Link của mã phủ cả dòng bằng ::after; nút Cấp nằm trên lớp phủ nên bấm riêng được. -->
        <div v-for="a in rows.slice(0, limit)" :key="a.id" class="item asset" :class="`asset--${a.status}`">
          <span class="row__icon" aria-hidden="true"><component :is="assetIcon(a.name)" :size="20" /></span>
          <RouterLink :id="`a-${a.id}`" :to="{ name: 'asset', params: { id: a.id } }" class="item__title num asset__link">{{ a.id }}</RouterLink>
          <button v-if="a.status === 'available'" type="button" class="btn btn--secondary btn--sm asset__end" :aria-label="`Cấp ${a.id}`" @click="move.open(a)">Cấp</button>
          <ChevronRight v-else :size="20" class="row__chev asset__end" aria-hidden="true" />
          <span class="item__line">{{ a.name }}</span>
          <span v-if="a.status === 'issued'" class="item__line num"><strong>{{ a.holder }}</strong> từ {{ fmtDate(a.issuedOn) }}</span>
          <span v-else-if="group === 'all'" class="item__line">{{ a.status === 'retired' ? 'Ngừng dùng' : 'Chưa cấp' }}</span>
        </div>
      </div>
      <button v-if="rows.length > limit" type="button" class="btn btn--secondary btn--block more" @click="limit += PAGE">Xem thêm</button>
    </template>
  </main>
  <AssetMoveSheet ref="move" @done="moved" />
</template>

<style scoped>
.switch { margin-block: 12px 16px; }
/* Cột cuối (nút Cấp hoặc mũi tên) đứng giữa dòng và có bề ngang riêng, chữ không chạy xuống dưới nút. */
.asset > .item__line { grid-column: 2; overflow-wrap: anywhere; }
.asset__end { grid-column: 3; grid-row: 1 / span 3; align-self: center; justify-self: end; }
.asset__link { color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.asset__link::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
.asset > .btn { z-index: 1; }
.asset--retired > :is(.row__icon, .item__title) { color: var(--text-3); }
/* Nhấn, rê và focus vẽ trên cả dòng, như a.item. */
@media (hover: hover) { .asset:has(.asset__link:hover) { background: var(--interactive-soft); } }
.asset:has(.asset__link:active) { background: var(--interactive-hover); }
.asset:has(.asset__link:focus-visible) { outline: 3px solid var(--brand-red-ui); outline-offset: -3px; }
.asset__link:focus-visible { outline: none; }
.more { margin-block-start: 16px; }
</style>
