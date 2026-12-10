<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Check, CircleAlert, Info, X } from '@/lib/icons.js'
import { toasts, dismissToast } from '@/stores/session.js'

const route = useRoute()
const withTabs = computed(() => !!route.meta.tab)
const ICON = { success: Check, error: CircleAlert, info: Info }
</script>

<template>
  <div class="toasts" :class="{ 'toasts--tabs': withTabs }" role="status" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="t in toasts" :key="t.id" class="toast" :class="`toast--${t.tone}`">
        <component :is="ICON[t.tone] ?? Info" :size="18" aria-hidden="true" />
        <span class="toast__msg">{{ t.message }}</span>
        <button type="button" class="toast__x" aria-label="Ẩn thông báo" @click="dismissToast(t.id)">
          <X :size="16" aria-hidden="true" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toasts {
  position: fixed; inset-inline: 0; z-index: 60; pointer-events: none;
  inset-block-end: calc(16px + var(--safe-bottom));
  display: grid; justify-items: center; gap: 8px; padding-inline: 16px;
}
.toasts--tabs { inset-block-end: calc(var(--tabbar-h) + var(--safe-bottom) + 12px); }
.toast {
  pointer-events: auto;
  inline-size: min(100%, 520px);
  display: flex; align-items: center; gap: 10px;
  padding: 10px 6px 10px 14px; border-radius: 12px;
  background: var(--ink); color: var(--on-ink);
  box-shadow: var(--shadow-toast);
  font-size: var(--fs-secondary); font-weight: 500; line-height: var(--lh-secondary);
}
.toast--success svg:first-child { color: var(--on-ink-success); }
.toast--error svg:first-child { color: var(--on-ink-error); }
.toast__msg { flex: 1; }
.toast__x {
  display: grid; place-items: center; inline-size: 36px; block-size: 36px; border-radius: 8px;
  border: 0; background: transparent; color: var(--on-ink); cursor: pointer;
}
@media (hover: hover) { .toast__x:hover { background: var(--on-ink-hover); } }
.toast__x:active { background: var(--on-ink-pressed); }
.toast-enter-active, .toast-leave-active { transition: opacity 200ms var(--ease-out), transform 200ms var(--ease-out); }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>
