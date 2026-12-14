<script setup>
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { WifiOff } from '@/lib/icons.js'
import TabBar from '@/components/TabBar.vue'
import ToastHost from '@/components/ToastHost.vue'
import { session, allowed } from '@/stores/session.js'
import { manageTodoTotal } from '@/lib/manageTodo.js'
import { MANAGE_ACCESS } from '@/lib/permissions.js'
import { api } from '@/api/index.js'

const route = useRoute()
const showTabs = computed(() => !!route.meta.tab && !!session.me)

// Cập nhật số thông báo chưa đọc và số đơn chờ duyệt mỗi khi đổi màn.
async function refreshCounts() {
  if (!session.me) return
  try {
    const n = await api.listNotifications()
    session.unread = n.filter((x) => !x.read).length
    // Số trên tab Quản lý: tổng việc đang chờ của các mục có chấm đỏ trong menu Quản lý (lib/manageTodo.js),
    // cùng nguồn get_home với menu nên không lệch nhau.
    const pending = allowed(MANAGE_ACCESS) ? manageTodoTotal(await api.getHome()) : 0
    session.approvalsPending = pending
  } catch {}
}
watch(() => route.name, refreshCounts, { immediate: true })
</script>

<template>
  <a class="skip-link" href="#main">Bỏ qua tới nội dung</a>
  <!-- Màn có AppBar tự hiện thông báo mất mạng trong header; ở đây chỉ còn cho màn đăng nhập. -->
  <div v-if="!session.online && route.meta.public" class="offline" role="status">
    <WifiOff :size="16" aria-hidden="true" />
    Mất kết nối mạng. Dữ liệu đang hiển thị có thể chưa mới nhất.
  </div>
  <RouterView v-slot="{ Component }">
    <component :is="Component" />
  </RouterView>
  <TabBar v-if="showTabs" />
  <ToastHost />
</template>

<style>
/* Ẩn bằng translate theo chiều cao của chính nó (không dùng số px), để chữ phóng to vẫn không lòi xuống mép màn. */
.skip-link {
  position: absolute; inset-inline-start: 8px; inset-block-start: 0; z-index: 100;
  transform: translateY(calc(-100% - 8px));
  padding: 10px 14px; border-radius: 8px; background: var(--ink-block); color: var(--on-ink); font-weight: 600;
}
.skip-link:focus { inset-block-start: calc(8px + var(--safe-top)); transform: none; }
.offline {
  position: sticky; inset-block-start: 0; z-index: 50;
  display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: calc(8px + var(--safe-top)) 16px 8px;
  background: var(--warning-bg); color: var(--warning-text);
  font-size: var(--fs-label); font-weight: 500; line-height: var(--lh-label);
}
</style>
