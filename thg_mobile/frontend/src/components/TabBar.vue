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
  <nav v-bar-height="'--tabbar-space'" class="tabbar" aria-label="Điều hướng chính">
    <ul class="tabbar__list">
      <li v-for="t in tabs" :key="t.name">
        <RouterLink
          :to="{ name: t.name }"
          class="tabbar__link"
          :aria-current="activeTab === t.name ? 'page' : undefined"
        >
          <span class="tabbar__icon">
            <component :is="t.icon" :size="24" :weight="activeTab === t.name ? 'fill' : 'regular'" aria-hidden="true" />
            <span v-if="t.badge" class="tabbar__badge num" aria-hidden="true">{{ t.badge > 9 ? '9+' : t.badge }}</span>
          </span>
          <span class="tabbar__label">{{ t.label }}</span>
          <span v-if="t.badge" class="visually-hidden">, {{ t.badge }} đơn chờ duyệt</span>
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.tabbar {
  position: fixed; inset-inline: 0; inset-block-end: 0; z-index: 40;
  background: var(--surface);
  box-shadow: var(--shadow-bar);
  padding-block-end: var(--safe-bottom);
  padding-inline: var(--safe-left) var(--safe-right);
}
.tabbar__list {
  list-style: none;
  max-inline-size: var(--content-max); margin-inline: auto;
  display: grid; grid-auto-flow: column; grid-auto-columns: 1fr;
}
.tabbar__link {
  position: relative;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  min-block-size: var(--tabbar-h);
  padding: 8px 2px;
  color: var(--text-3); text-decoration: none;
  font-size: var(--fs-tab); font-weight: 500; line-height: var(--lh-tab); text-align: center;
  transition: color 150ms var(--ease-out);
  overflow-wrap: break-word;
  hyphens: manual;
}
.tabbar__link[aria-current='page'] { color: var(--brand-red); font-weight: 600; }
/* Tab chưa chọn: rê chuột đậm chữ, nhấn có nền. Tab đang chọn không đổi. */
@media (hover: hover) { .tabbar__link:not([aria-current='page']):hover { color: var(--ink); } }
.tabbar__link:not([aria-current='page']):active { background: var(--interactive-pressed); color: var(--ink); }
.tabbar__link:focus-visible { outline-offset: -4px; }
.tabbar__icon { position: relative; display: grid; place-items: center; }
.tabbar__badge {
  /* Neo mép trái của chấm vào gần mép phải icon: chấm to theo cỡ chữ nhưng chỉ chồng lên góc icon. */
  position: absolute; inset-block-start: -0.35em; inset-inline-start: calc(100% - 8px);
  min-inline-size: 1.5em;  padding: 0.1em 0.4em; border-radius: 999px;
  background: var(--brand-red); color: var(--on-brand); border: 2px solid var(--surface);
  font-size: var(--fs-tab); font-weight: 600; line-height: var(--lh-tab); text-align: center;
  display: inline-grid;
  place-items: center;
  white-space: nowrap;
}
</style>
