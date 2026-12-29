<script setup>
// Một tài sản: ai đang giữ, cấp hoặc thu hồi, và lịch sử cấp (Phòng Nhân sự, 29/12/2026).
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Pencil } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import AssetMoveSheet from '@/components/AssetMoveSheet.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { ASSET_STATUS, assetIcon } from '@/lib/assets.js'
import { fmtDate } from '@/lib/dates.js'
import { initials } from '@/lib/format.js'

const route = useRoute()
const { data: a, error, loading, run } = useAsync(() => api.getAsset(route.params.id))
const taking = computed(() => a.value?.status === 'issued')
const move = ref(null)

// Mỗi lượt giữ là một dòng, lượt mới nhất trước.
const turns = computed(() => [...(a.value?.history ?? [])].reverse())
const handled = (h) => {
  if (!h.returnedOn) return h.issuedBy && `${h.issuedBy} cấp`
  if (h.issuedBy === h.returnedBy) return h.issuedBy && `${h.issuedBy} cấp và nhận lại`
  return [h.issuedBy && `${h.issuedBy} cấp`, h.returnedBy && `${h.returnedBy} nhận lại`].filter(Boolean).join(', ')
}
</script>

<template>
  <AppBar :heading="false" title="Tài sản" :back="{ name: 'manage-assets' }">
    <template v-if="a" #actions>
      <RouterLink :to="{ name: 'asset-edit', params: { id: a.id } }" class="icon-btn" aria-label="Sửa tài sản" title="Sửa tài sản">
        <Pencil :size="20" aria-hidden="true" />
      </RouterLink>
    </template>
  </AppBar>
  <main id="main" class="page" :class="{ 'page--with-action': a && a.status !== 'retired' }">
    <States v-if="loading && !a" kind="loading" :rows="3" />
    <States v-else-if="error && !a" kind="error" :error="error" @retry="run" />
    <template v-else-if="a">
      <!-- Đầu màn: tài sản nào, trạng thái gì và ai đang giữ trong một khối. -->
      <section class="card head" aria-labelledby="asset-code">
        <div class="head__top">
          <span class="head__icon" aria-hidden="true"><component :is="assetIcon(a.name)" :size="22" /></span>
          <StatusChip :tone="ASSET_STATUS[a.status].tone" :label="ASSET_STATUS[a.status].label" />
        </div>
        <h1 id="asset-code" class="head__title num">{{ a.id }}</h1>
        <p class="head__sub">{{ a.name }}</p>
        <div v-if="taking" class="head__person">
          <span class="avatar" aria-hidden="true">{{ initials(a.holder) }}</span>
          <span class="row__body">
            <span class="row__title"><span class="visually-hidden">Người đang giữ: </span>{{ a.holder }}</span>
            <span class="row__sub num">Giữ từ {{ fmtDate(a.issuedOn) }}</span>
          </span>
        </div>
      </section>

      <section v-if="a.description" class="section" aria-labelledby="desc-h">
        <h2 id="desc-h" class="section__title">Mô tả</h2>
        <p class="card desc">{{ a.description }}</p>
      </section>

      <section v-if="turns.length" class="section" aria-labelledby="his-h">
        <h2 id="his-h" class="section__title">Lịch sử cấp</h2>
        <!-- role="list": Safari bỏ ngữ nghĩa danh sách khi list-style: none. -->
        <ol class="group turns" role="list">
          <li v-for="(h, i) in turns" :key="turns.length - i" class="item">
            <span class="avatar" aria-hidden="true">{{ initials(h.employee) }}</span>
            <span class="item__title">{{ h.employee }}</span>
            <span class="item__line num">{{ fmtDate(h.issuedOn) }} – {{ h.returnedOn ? fmtDate(h.returnedOn) : 'nay' }}</span>
            <span v-if="handled(h)" class="item__meta">{{ handled(h) }}</span>
            <span v-if="h.issueNote" class="item__line note">Khi cấp: {{ h.issueNote }}</span>
            <span v-if="h.returnNote" class="item__line note">Khi nhận lại: {{ h.returnNote }}</span>
          </li>
        </ol>
      </section>
    </template>
  </main>

  <div v-if="a && a.status !== 'retired'" class="action-bar" v-bar-height="'--action-space'">
    <button type="button" class="btn btn--block" :class="taking ? 'btn--secondary' : 'btn--primary'" @click="move.open(a)">{{ taking ? 'Thu hồi' : 'Cấp cho nhân viên' }}</button>
  </div>
  <AssetMoveSheet ref="move" @done="a = $event" />
</template>

<style scoped>
.card { background: var(--surface); border-radius: var(--r-lg); }
.head { padding: 16px; }
.head__top { display: flex; align-items: center; justify-content: space-between; margin-block-end: 10px; }
.head__icon { display: grid; place-items: center; inline-size: 44px; block-size: 44px; border-radius: 50%; background: var(--field); color: var(--ink); }
.head__title { font-size: var(--fs-entity); font-weight: 600; line-height: var(--lh-entity); overflow-wrap: anywhere; }
.head__sub { margin-block-start: 4px; color: var(--text-2); overflow-wrap: anywhere; }
.head__person { display: flex; align-items: center; gap: 12px; margin-block-start: 14px; padding-block-start: 14px; border-block-start: 1px solid var(--hairline); }
.desc { padding: 14px 16px; white-space: pre-line; overflow-wrap: anywhere; }
.turns { list-style: none; }
.note { color: var(--ink); overflow-wrap: anywhere; }
</style>
