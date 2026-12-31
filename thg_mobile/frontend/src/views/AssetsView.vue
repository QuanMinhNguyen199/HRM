<script setup>
// Tài sản người đang đăng nhập được cấp (29/12/2026). Chỉ xem: Phòng Nhân sự cấp và thu hồi theo mã trong Frappe Desk
// (THG Asset). Tài sản đã thu hồi (có `returnedOn`) nằm sau các tài sản đang giữ,
// kèm nhãn "Đã thu hồi" (người dùng 31/12/2026).
import { Devices } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { assetIcon } from '@/lib/assets.js'
import { fmtDate } from '@/lib/dates.js'

const { data, error, loading, run } = useAsync(() => api.listMyAssets())
</script>

<template>
  <AppBar title="Tài sản được cấp" :back="{ name: 'profile' }" />
  <main id="main" class="page">
    <States v-if="loading && !data" kind="loading" :rows="2" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
    <States
      v-else-if="data && !data.length"
      :icon="Devices"
      title="Bạn chưa được cấp tài sản nào"
      text="Nếu bạn đang giữ tài sản của công ty, báo Phòng Nhân sự để cập nhật."
    />
    <ul v-else-if="data" class="group list" aria-label="Tài sản được cấp">
      <li v-for="a in data" :key="a.id" class="item">
        <span class="row__icon" aria-hidden="true"><component :is="assetIcon(a.name)" :size="20" /></span>
        <span class="item__title">{{ a.name }}</span>
        <StatusChip v-if="a.returnedOn" tone="neutral" label="Đã thu hồi" />
        <span class="item__line num code">Mã {{ a.id }}</span>
        <span v-if="a.description" class="item__line desc">{{ a.description }}</span>
        <span v-if="a.issuedOn" class="item__meta num">Từ {{ fmtDate(a.issuedOn) }}<template v-if="a.returnedOn"> đến {{ fmtDate(a.returnedOn) }}</template></span>
      </li>
    </ul>
  </main>
</template>

<style scoped>
.list { list-style: none; }
/* Mã để đối chiếu với tem dán trên máy: cho phép chọn và sao chép, mã dài thì xuống dòng. */
.code { color: var(--ink); user-select: text; overflow-wrap: anywhere; }
.desc { white-space: pre-line; overflow-wrap: anywhere; }
</style>
