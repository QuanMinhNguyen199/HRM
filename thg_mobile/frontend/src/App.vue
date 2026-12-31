<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { WifiOff } from '@/lib/icons.js'
import TabBar from '@/components/TabBar.vue'
import ToastHost from '@/components/ToastHost.vue'
import States from '@/components/States.vue'
import { loadSession, openedPath } from '@/lib/boot.js'
import { session, allowed } from '@/stores/session.js'
import { manageTodoTotal } from '@/lib/manageTodo.js'
import { MANAGE_ACCESS } from '@/lib/permissions.js'
import { api } from '@/api/index.js'

const route = useRoute()
// Đi thẳng từ mục này sang mục khác của cùng một màn (hồ sơ A → hồ sơ B, đơn OT → đơn làm từ xa) thì dựng lại màn. Không có
// key, Vue giữ màn cũ nên tiêu đề, nội dung và nút vẫn là của mục trước. Không tính query (chip lọc) và bài trong bản tin.
const viewKey = (r) => [r.name, r.params.id, r.params.kind].filter(Boolean).join(':')
// Mở app mà chưa hỏi được phiên: màn lỗi có Thử lại, tự thử khi có mạng lại.
const router = useRouter()
const retrying = ref(false)
async function retryBoot() {
  if (retrying.value || !session.bootError) return
  retrying.value = true
  await loadSession()
  // force: cùng đường dẫn vẫn chạy lại quy tắc đăng nhập và phân quyền.
  const { path, query } = router.resolve(openedPath())
  if (!session.bootError) await router.replace({ path, query, force: true }).catch(() => {})
  retrying.value = false
}
const showTabs = computed(() => !session.bootError && !!route.meta.tab && !!session.me)

// Cập nhật số thông báo chưa đọc và số đơn chờ duyệt mỗi khi đổi màn.
async function refreshCounts() {
  if (!session.me) return
  try {
    if (typeof route.query.thong_bao === 'string') {
      await api.markNotificationRead(route.query.thong_bao)
    }
    const n = await api.getNotificationCount()
    session.unread = n.unread
    // Số trên tab Quản lý: tổng việc đang chờ của các mục có chấm đỏ trong menu Quản lý (lib/manageTodo.js),
    // cùng nguồn get_home với menu nên không lệch nhau.
    const pending = allowed(MANAGE_ACCESS) ? manageTodoTotal(await api.getHome()) : 0
    session.approvalsPending = pending
  } catch {}
}
watch(() => [route.fullPath, session.me?.id], refreshCounts, { immediate: true })
const refreshVisible = () => { if (document.visibilityState === 'visible') refreshCounts() }
let countTimer
onMounted(() => {
  countTimer = setInterval(refreshVisible, 60000)
  document.addEventListener('visibilitychange', refreshVisible)
  window.addEventListener('online', retryBoot)
  navigator.serviceWorker?.addEventListener('message', refreshVisible)
})
onUnmounted(() => {
  clearInterval(countTimer)
  document.removeEventListener('visibilitychange', refreshVisible)
  window.removeEventListener('online', retryBoot)
  navigator.serviceWorker?.removeEventListener('message', refreshVisible)
})
</script>

<template>
  <a class="skip-link" href="#main">Bỏ qua tới nội dung</a>
  <!-- Màn có AppBar tự hiện thông báo mất mạng trong header; ở đây chỉ còn cho màn đăng nhập. -->
  <div v-if="!session.online && route.meta.public && !session.bootError" class="offline" role="status">
    <WifiOff :size="16" aria-hidden="true" />
    Mất kết nối mạng. Kết nối lại để đăng nhập.
  </div>
  <main v-if="session.bootError" id="main" class="page boot">
    <h1 class="visually-hidden">THG Nội bộ</h1>
    <States v-if="retrying" kind="loading" :rows="3" />
    <States v-else kind="error" :error="session.bootError" @retry="retryBoot" />
  </main>
  <RouterView v-else v-slot="{ Component, route: shown }">
    <component :is="Component" :key="viewKey(shown)" />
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
.boot { min-block-size: 100dvh; align-content: center; padding-block: calc(24px + var(--safe-top)) calc(24px + var(--safe-bottom)); }
.offline {
  position: sticky; inset-block-start: 0; z-index: 50;
  display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: calc(8px + var(--safe-top)) 16px 8px;
  background: var(--warning-bg); color: var(--warning-text);
  font-size: var(--fs-label); font-weight: 500; line-height: var(--lh-label);
}
</style>
