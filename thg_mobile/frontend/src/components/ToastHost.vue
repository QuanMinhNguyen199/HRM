<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Check, CircleAlert, Info, X } from '@/lib/icons.js'
import { toasts, dismissToast, pauseToast, resumeToast } from '@/stores/session.js'

const route = useRoute()
const withTabs = computed(() => !!route.meta.tab)
const ICON = { success: Check, error: CircleAlert, info: Info }

// Không tự ẩn khi người dùng đang chạm, rê chuột hoặc giữ focus trong thông báo. Đóng thông báo đang giữ focus thì
// trả focus về chỗ trước đó (nút vừa bấm trên màn), để người dùng bàn phím và trình đọc màn hình không bị lạc.
let returnTo = null
function onFocusIn(t, e) {
  pauseToast(t.id)
  if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) returnTo = e.relatedTarget
}
function onFocusOut(t, e) {
  if (!e.currentTarget.contains(e.relatedTarget)) resumeToast(t.id)
}
function close(t, e) {
  const hadFocus = e?.currentTarget?.closest('.toast')?.contains(document.activeElement)
  dismissToast(t.id)
  if (hadFocus && returnTo?.isConnected) returnTo.focus()
}
function act(t, e) {
  close(t, e)
  t.action.run()
}
</script>

<template>
  <div class="toasts" :class="{ 'toasts--tabs': withTabs }" role="status" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="t in toasts" :key="t.id" class="toast" :class="`toast--${t.tone}`"
           @pointerenter="pauseToast(t.id)" @pointerleave="resumeToast(t.id)" @focusin="onFocusIn(t, $event)" @focusout="onFocusOut(t, $event)">
        <component :is="ICON[t.tone] ?? Info" :size="18" aria-hidden="true" />
        <span class="toast__msg">{{ t.message }}</span>
        <button v-if="t.action" type="button" class="toast__action" @click="act(t, $event)">{{ t.action.label }}</button>
        <button type="button" class="toast__x" aria-label="Ẩn thông báo" @click="close(t, $event)">
          <X :size="16" aria-hidden="true" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toasts {
  position: fixed; inset-inline: 0; z-index: 60; pointer-events: none;
  /* Đứng trên thanh hành động ghim đáy màn (--action-space do v-bar-height đo, gồm safe-area), không che nút chính
     (23/12/2026). Màn không có thanh này thì biến không có, về lề 16px trên vùng an toàn. */
  inset-block-end: max(calc(16px + var(--safe-bottom)), calc(var(--action-space, 0px) + 8px));
  display: grid; justify-items: center; gap: 8px; padding-inline: 16px;
}
.toasts--tabs { inset-block-end: calc(max(var(--tabbar-space, calc(var(--tabbar-h) + var(--safe-bottom))), var(--action-space, 0px)) + 8px); }
.toast {
  pointer-events: auto;
  inline-size: min(100%, 520px);
  display: flex; align-items: center; gap: 10px;
  padding: 4px 4px 4px 16px; border-radius: 20px;
  background: var(--ink-block); color: var(--on-ink);
  box-shadow: var(--shadow-toast);
  font-size: var(--fs-secondary); font-weight: 500; line-height: var(--lh-secondary);
}
.toast--success svg:first-child { color: var(--on-ink-success); }
.toast--error svg:first-child { color: var(--on-ink-error); }
.toast__msg { flex: 1; min-inline-size: 0; }
/* Nút lối tắt (Hoàn tác): chữ đậm màu sáng trên khối mực, vùng chạm 48px. */
.toast__action {
  flex: none; min-block-size: 48px; padding-inline: 12px; border: 0; border-radius: 16px;
  background: transparent; color: var(--on-ink); font: inherit; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; cursor: pointer;
}
@media (hover: hover) { .toast__action:hover { background: var(--on-ink-hover); } }
.toast__action:active { background: var(--on-ink-pressed); }
.toast__action:focus-visible, .toast__x:focus-visible { outline: 3px solid var(--on-ink); outline-offset: -3px; }
.toast__x {
  flex: none; display: grid; place-items: center; inline-size: 48px; block-size: 48px; border-radius: 16px;
  border: 0; background: transparent; color: var(--on-ink); cursor: pointer;
}
@media (hover: hover) { .toast__x:hover { background: var(--on-ink-hover); } }
.toast__x:active { background: var(--on-ink-pressed); }
.toast-enter-active, .toast-leave-active { transition: opacity 200ms var(--ease-out), transform 200ms var(--ease-out); }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>
