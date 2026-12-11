<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { House, FileText, UsersThree, Newspaper, CircleUser } from '@/lib/icons.js'
import { session, hasAnyRole } from '@/stores/session.js'

const route = useRoute()
const tabs = computed(() => [
  { name: 'home', label: 'Trang chủ', icon: House },
  { name: 'requests', label: 'Đơn từ', icon: FileText }, // tài liệu: đại diện mọi loại đơn, không trùng icon lịch của Nghỉ phép
  // Quản lý: nhóm người (việc của trưởng bộ phận và Phòng Nhân sự). Không dùng bìa kẹp hồ sơ: dễ lẫn với Đơn từ và trùng icon phiếu đánh giá.
  ...(hasAnyRole(['manager', 'hr']) ? [{ name: 'manage', label: 'Quản lý', icon: UsersThree, badge: session.approvalsPending }] : []),
  { name: 'news', label: 'Tin tức', icon: Newspaper },
  { name: 'profile', label: 'Cá nhân', icon: CircleUser },
])
const activeTab = computed(() => route.meta.tab)
</script>

<template>
  <!-- Thanh tab nổi màu than (theo Inspire), luôn có icon và chữ. Lớp bọc đo cả khoảng hở dưới thanh để
       trang chừa đủ chỗ (--tabbar-space); lớp bọc không nhận chạm nên nội dung lộ ở hai bên vẫn bấm được. -->
  <div v-bar-height="'--tabbar-space'" class="tabbar-wrap">
    <nav class="tabbar" aria-label="Điều hướng chính">
      <ul class="tabbar__list">
        <li v-for="t in tabs" :key="t.name">
          <RouterLink
            :to="{ name: t.name }"
            class="tabbar__link"
            :aria-current="activeTab === t.name ? 'page' : undefined"
          >
            <span class="tabbar__icon">
              <component :is="t.icon" :size="22" :weight="activeTab === t.name ? 'fill' : 'regular'" aria-hidden="true" />
              <span v-if="t.badge" class="tabbar__badge num" aria-hidden="true">{{ t.badge > 9 ? '9+' : t.badge }}</span>
            </span>
            <span class="tabbar__label">{{ t.label }}</span>
            <span v-if="t.badge" class="visually-hidden">, {{ t.badge }} việc chờ xử lý</span>
          </RouterLink>
        </li>
      </ul>
    </nav>
  </div>
</template>

<style scoped>
.tabbar-wrap {
  position: fixed; inset-inline: 0; inset-block-end: 0; z-index: 40;
  padding: 0 max(10px, var(--safe-right)) calc(max(10px, var(--safe-bottom))) max(10px, var(--safe-left));
  pointer-events: none;
}
.tabbar {
  pointer-events: auto;
  max-inline-size: calc(var(--content-max) - 16px); margin-inline: auto;
  background: var(--ink-block); color: var(--on-ink-2);
  border-radius: 30px;
  padding: 6px;
  box-shadow: var(--shadow-float);
}
.tabbar__list {
  container: tabbar / inline-size;
  list-style: none;
  display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 2px;
}
.tabbar__link {
  position: relative;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  min-block-size: 56px;
  padding: 6px 2px;
  border-radius: 24px;
  color: var(--on-ink-2); text-decoration: none;
  font-size: var(--fs-tab); font-weight: 500; line-height: var(--lh-tab); text-align: center;
  transition: background-color var(--dur) var(--ease-out), color var(--dur) var(--ease-out);
}
.tabbar__label { white-space: nowrap; }
/* Chữ hệ thống to tới mức nhãn dài nhất ("Trang chủ") không còn vừa một dòng trong 1/5 thanh:
   chỉ hiện icon, phóng icon theo cỡ chữ. Nhãn vẫn là tên truy cập của link (ẩn thị giác, không bị xoá).
   Ngưỡng 20rem đo ngày 11/12/2026: ở 360px nhãn bắt đầu xuống dòng từ 112.5%, ở 412px từ 125%. */
@container tabbar (inline-size < 20rem) {
  .tabbar__label {
    position: absolute; inline-size: 1px; block-size: 1px; margin: -1px;
    overflow: hidden; clip-path: inset(50%);
  }
  .tabbar__icon :deep(svg) { inline-size: 1.5rem; block-size: 1.5rem; }
}
/* Tab đang chọn: viên đỏ nhạt (khác hẳn nền than: không chỉ dựa vào màu), icon đặc, chữ đậm đỏ sẫm 7.26:1. */
.tabbar__link[aria-current='page'] { background: var(--brand-red-tint); color: var(--brand-red-dark); font-weight: 600; }
@media (hover: hover) { .tabbar__link:not([aria-current='page']):hover { color: var(--on-ink); background: var(--on-ink-hover); } }
.tabbar__link:not([aria-current='page']):active { background: var(--on-ink-pressed); color: var(--on-ink); }
.tabbar__link:focus-visible { outline: 3px solid var(--on-ink); outline-offset: -3px; }
.tabbar__icon { position: relative; display: grid; place-items: center; }
.tabbar__badge {
  /* Neo mép trái của chấm vào gần mép phải icon: chấm to theo cỡ chữ nhưng chỉ chồng lên góc icon. */
  position: absolute; inset-block-start: -0.4em; inset-inline-start: calc(100% - 8px);
  min-inline-size: 1.5em;  padding: 0.1em 0.4em; border-radius: 999px;
  background: var(--brand-red); color: var(--on-brand); border: 2px solid var(--ink-block);
  font-size: var(--fs-tab); font-weight: 600; line-height: var(--lh-tab); text-align: center;
  display: inline-grid;
  place-items: center;
  white-space: nowrap;
}
.tabbar__link[aria-current='page'] .tabbar__badge { border-color: var(--brand-red-tint); }
@media (forced-colors: active) { .tabbar__link[aria-current='page'] { outline: 2px solid CanvasText; } }
</style>
