<script setup>
// Lương và chi phí: phiếu lương đã gửi email, và các mục chưa làm trên app (người dùng chốt ngày 11/12/2026).
import { ChevronRight, FileText, HandCoins, Receipt, Coins } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtMonth, fmtDate, instantToDate } from '@/lib/dates.js'

const { data: slips, error, loading, run } = useAsync(() => api.listPayslips())
const LATER = [
  { label: 'Tạm ứng', icon: HandCoins },
  { label: 'Chi phí', icon: Receipt },
  { label: 'Tiền lương', icon: Coins },
]
</script>

<template>
  <AppBar title="Lương và chi phí" :back="{ name: 'profile' }" />
  <main id="main" class="page">
    <section class="section" aria-labelledby="slips-h">
      <h2 id="slips-h" class="section__title">Phiếu lương</h2>
      <States v-if="loading && !slips" kind="loading" :rows="3" />
      <States v-else-if="error && !slips" kind="error" :error="error" @retry="run" />
      <States
        v-else-if="slips && !slips.length"
        :icon="FileText"
        title="Chưa có phiếu lương"
        text="Phiếu lương hiện ở đây sau khi Phòng Nhân sự gửi email phiếu lương cho bạn."
      />
      <template v-else-if="slips">
        <!-- Mỗi phiếu đã ghi ngày gửi email, nên không cần câu giới thiệu ở đầu danh sách. -->
        <div class="group">
          <RouterLink v-for="s in slips" :key="s.id" :to="{ name: 'payslip', params: { id: s.id } }" class="row row--has-icon">
            <span class="row__icon" aria-hidden="true"><FileText :size="20" /></span>
            <span class="row__body">
              <span class="row__title">{{ fmtMonth(s.to) }}</span>
              <span class="row__sub num">Gửi email {{ fmtDate(instantToDate(s.emailedAt)) }}</span>
            </span>
            <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
          </RouterLink>
        </div>
      </template>
    </section>

    <section class="section" aria-labelledby="later-h">
      <h2 id="later-h" class="section__title">Chưa có trên app</h2>
      <ul class="group later" role="list">
        <li v-for="x in LATER" :key="x.label" class="row row--has-icon">
          <span class="row__icon" aria-hidden="true"><component :is="x.icon" :size="20" /></span>
          <span class="row__body"><span class="row__title">{{ x.label }}</span></span>
        </li>
      </ul>
    </section>
  </main>
</template>

<style scoped>
.hint { padding-inline: 4px; margin-block-end: 8px; }
.later { list-style: none; padding: 0; margin: 0; }
.later .row__title, .later .row__icon { color: var(--text-2); }
</style>
