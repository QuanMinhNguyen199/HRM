<script setup>
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { WifiOff } from '@/lib/icons.js'
import TabBar from '@/components/TabBar.vue'
import ToastHost from '@/components/ToastHost.vue'
import { session, hasRole } from '@/stores/session.js'
import { api } from '@/api/index.js'
import { isTodo } from '@/lib/applicants.js'

const route = useRoute()
const showTabs = computed(() => !!route.meta.tab && !!session.me)

// Cập nhật số thông báo chưa đọc và số đơn chờ duyệt mỗi khi đổi màn.
async function refreshCounts() {
  if (!session.me) return
  try {
    const n = await api.listNotifications()
    session.unread = n.filter((x) => !x.read).length
    // Số trên tab Quản lý: đơn chờ duyệt (trưởng bộ phận), đề nghị tuyển dụng chờ duyệt (Phòng Nhân sự), hồ sơ ứng tuyển cần xử lý.
    // Mục con góp vào số này có chấm đỏ trong màn Quản lý (ManageView).
    let pending = 0
    if (hasRole('manager')) pending += (await api.listApprovals()).pending.length
    // Tạm hoãn không tính (Phòng Nhân sự đã xử lý một lần), giống Trang chủ.
    if (hasRole('hr')) pending += (await api.listRequisitions()).open.filter((r) => r.status === 'open').length
    // Hồ sơ ứng tuyển: mới nhận (Phòng Nhân sự) hoặc chờ trưởng bộ phận cho ý kiến.
    if (hasRole('hr') || hasRole('manager')) pending += (await api.listApplicants()).filter(isTodo).length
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
