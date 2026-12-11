<script setup>
// Nhắc chấm công: 8:45 nếu chưa chấm vào, và khi đã đủ giờ làm mà mới chấm một lần (chưa chấm ra).
// Server bỏ qua ngày nghỉ lễ, ngày có đơn nghỉ phép, công tác hoặc làm từ xa đã duyệt.
// Nhắc luôn vào trung tâm thông báo của app; có thêm thông báo đẩy (rung theo cài đặt máy) khi máy cho phép.
// Chỉ xin quyền thông báo khi người dùng bật công tắc, không hỏi lúc mở app.
import { computed, ref } from 'vue'
import { BellRinging, Info, CircleAlert } from '@/lib/icons.js'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { pushSupport, permission, requestPermission, subscribe, unsubscribe, showLocal } from '@/lib/push.js'

defineProps({ standalone: { type: Boolean, default: false } })
const emit = defineEmits(['install'])

const settings = useAsync(() => api.getReminderSettings())
const busy = ref(false)
const perm = ref(permission())
const support = pushSupport()
const enabled = computed(() => !!settings.data.value?.enabled)

async function toggle(e) {
  const want = e.target.checked
  busy.value = true
  try {
    let subscription = null
    if (want) {
      perm.value = await requestPermission()
      if (perm.value === 'granted') subscription = await subscribe(settings.data.value?.vapidPublicKey).catch(() => null)
    } else {
      await unsubscribe().catch(() => {})
    }
    await api.setReminder({ enabled: want, subscription })
    settings.data.value = { ...settings.data.value, enabled: want }
    toast(want ? 'Đã bật nhắc chấm công' : 'Đã tắt nhắc chấm công', 'success')
  } catch (err) {
    e.target.checked = !want
    toast(err.message, 'error')
  } finally {
    busy.value = false
  }
}

// Bản minh họa: giả lập lần nhắc của server để xem thông báo và mẫu rung trên máy thật.
const trying = ref(false)
async function tryIt() {
  trying.value = true
  try {
    const r = await api.simulateReminder('in')
    const shown = await showLocal({ ...r, url: `${import.meta.env.BASE_URL}ca-nhan/cham-cong` })
    toast(shown ? 'Đã gửi nhắc thử. Xem thông báo trên máy.' : 'Đã thêm nhắc thử vào mục Thông báo.', 'success')
  } catch (err) {
    toast(err.message, 'error')
  } finally {
    trying.value = false
  }
}
</script>

<template>
  <div class="group">
    <div class="row row--has-icon remind">
      <span class="row__icon" aria-hidden="true"><BellRinging :size="20" /></span>
      <label class="row__body" for="remind-switch">
        <span class="row__title">Nhắc chấm công</span>
        <span class="row__sub">Lúc 8:45 nếu bạn chưa chấm vào, và khi đủ giờ làm mà chưa chấm ra</span>
      </label>
      <input
        id="remind-switch"
        type="checkbox"
        switch
        role="switch"
        class="switch"
        :checked="enabled"
        :disabled="busy || !settings.data.value"
        aria-describedby="remind-note"
        @change="toggle"
      />
    </div>

    <div id="remind-note" class="remind__note" aria-live="polite">
      <p v-if="settings.error.value" class="notice notice--error"><CircleAlert :size="18" aria-hidden="true" />Không tải được cài đặt nhắc. {{ settings.error.value.message }}</p>
      <template v-else-if="settings.data.value">
        <p v-if="!settings.data.value.companyEnabled" class="notice notice--info">
          <Info :size="18" aria-hidden="true" />
          <span>Phòng Nhân sự chưa bật nhắc chấm công cho công ty. Lựa chọn của bạn được giữ lại và có hiệu lực khi bật.</span>
        </p>
        <template v-if="enabled">
          <p v-if="perm === 'denied'" class="meta">Máy đang chặn thông báo của app, nên nhắc chỉ hiện trong mục Thông báo. Cho phép thông báo trong cài đặt trình duyệt để nhận nhắc trên màn hình khóa.</p>
          <p v-else-if="support === 'no-push' && !standalone" class="meta">
            Trên iPhone, nhắc chỉ hiện trên màn hình khóa khi app đã được cài vào màn hình chính. Hiện nhắc chỉ có trong mục Thông báo.
            <button type="button" class="link-btn" @click="emit('install')">Cách cài app</button>
          </p>
          <p v-else-if="support === 'none'" class="meta">Trình duyệt này không hỗ trợ thông báo, nên nhắc chỉ hiện trong mục Thông báo.</p>
          <p v-else class="meta">Nhắc hiện trên màn hình khóa, kêu hoặc rung theo cài đặt thông báo của máy.</p>
        </template>
        <button v-if="api.isDemo && enabled" type="button" class="btn btn--secondary btn--block try" :disabled="trying" @click="tryIt">Gửi thử một lần nhắc</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.remind { cursor: default; }
.remind .row__body { cursor: pointer; }
.remind__note { display: grid; gap: 8px; padding: 0 12px 12px 64px; }
.remind__note:empty { display: none; }
@container page (inline-size < 22em) { .remind__note { padding-inline-start: 12px; } }
.try { margin-block-start: 4px; }
.link-btn { display: inline; padding: 0; border: 0; background: none; font: inherit; color: var(--ink); font-weight: 600; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }

/* Công tắc: checkbox có thuộc tính switch (Safari vẽ sẵn) và role="switch" cho trình duyệt khác; vẽ chung một kiểu.
   Bật = màu đỏ thương hiệu (trạng thái đang chọn), núm sang phải. Bấm cả nhãn bên trái cũng bật/tắt, nên vùng chạm là cả dòng. */
.switch {
  appearance: none; flex: none; position: relative;
  inline-size: 52px; block-size: 32px; margin: 8px 0;
  border-radius: 999px; background: var(--interactive-pressed);
  cursor: pointer; transition: background-color var(--dur) var(--ease-out);
}
.switch::before {
  content: ''; position: absolute; inset-block-start: 3px; inset-inline-start: 3px;
  inline-size: 26px; block-size: 26px; border-radius: 50%; background: var(--paper);
  box-shadow: 0 1px 3px rgb(24 24 27 / 0.25);
  transition: translate var(--dur) var(--ease-out);
}
.switch:checked { background: var(--brand-red); }
.switch:checked::before { translate: 20px 0; }
.switch:focus-visible { outline: 3px solid var(--brand-red); outline-offset: 3px; }
.switch:disabled { opacity: 0.5; cursor: default; }
@media (forced-colors: active) { .switch { border: 1px solid CanvasText; } .switch::before { background: CanvasText; } }
</style>
