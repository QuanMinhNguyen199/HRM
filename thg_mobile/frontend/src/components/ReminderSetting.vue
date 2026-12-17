<script setup>
// Cài đặt nhắc ở Cá nhân → Thông báo. Mỗi loại một công tắc:
// - Nhắc chấm công: chỉ nhắc chấm vào, lúc 8:45 nếu chưa chấm (không nhắc chấm ra, 16/12/2026). Server bỏ qua
//   ngày nghỉ lễ, ngày có đơn nghỉ phép, công tác hoặc làm từ xa đã duyệt. Không có với người không chấm công.
// - Nhắc cơm trưa (16/12/2026): trước giờ chốt 20 phút các ngày làm việc còn đổi được (thg_mobile.lunch_reminders),
//   mặc định bật. Ai cũng có, kể cả Ban Giám đốc.
// Nhắc luôn vào trung tâm thông báo của app; có thêm thông báo đẩy (rung theo cài đặt máy) khi máy cho phép.
// Chỉ xin quyền thông báo khi người dùng bật công tắc, không hỏi lúc mở app. Một thiết bị đăng ký dùng chung cho
// mọi sự kiện; tắt nhắc giờ vẫn giữ thông báo nghiệp vụ.
import { computed, onMounted, ref } from 'vue'
import { BellRinging, ForkKnife, Info, CircleAlert } from '@/lib/icons.js'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { pushSupport, permission, requestPermission, subscribe, unsubscribe, currentSubscription } from '@/lib/push.js'

const props = defineProps({
  standalone: { type: Boolean, default: false },
  attendance: { type: Boolean, default: true }, // có hiện nhắc chấm công không (Ban Giám đốc không chấm công)
})
const emit = defineEmits(['install'])

const settings = useAsync(() => api.getReminderSettings())
const busy = ref('')
const perm = ref(permission())
const support = pushSupport()
const pushOn = ref(false)
const pushError = ref('')
onMounted(async () => { pushOn.value = !!(await currentSubscription().catch(() => null)) })

async function togglePush(e) {
  const want = e.target.checked
  busy.value = 'device'
  pushError.value = ''
  try {
    if (!want) {
      const sub = await currentSubscription()
      if (sub) await api.unregisterPush(sub.endpoint)
      await unsubscribe()
      pushOn.value = false
    } else {
      perm.value = await requestPermission()
      if (perm.value !== 'granted') return
      const sub = await subscribe(settings.data.value?.vapidPublicKey)
      if (!sub) throw new Error(api.isDemo ? 'Bản minh họa chưa kết nối máy chủ gửi push.' : 'Chưa đăng ký được thông báo. Thử mở lại app hoặc liên hệ IT.')
      await api.registerPush(sub)
      pushOn.value = true
    }
  } catch (err) { pushError.value = err.message }
  finally {
    e.target.checked = pushOn.value
    busy.value = ''
  }
}

// Mỗi loại nhắc: đọc / ghi trạng thái trong settings, hàm lưu và nội dung.
const KINDS = {
  attendance: {
    icon: BellRinging, title: 'Nhắc chấm công',
    sub: () => 'Lúc 8:45 nếu chưa chấm công vào',
    get: (s) => ({ enabled: !!s.enabled, company: s.companyEnabled }),
    patch: (s, enabled) => ({ ...s, enabled }),
    save: (body) => api.setReminder(body),
    companyOff: 'Phòng Nhân sự chưa bật nhắc này. Lựa chọn của bạn có hiệu lực khi được bật.',
  },
  lunch: {
    icon: ForkKnife, title: 'Nhắc cơm trưa',
    sub: (s) => `Lúc ${s.lunch.time} nếu đang có ăn, chốt lúc ${s.lunch.cutoff}`,
    get: (s) => ({ enabled: !!s.lunch?.enabled, company: s.lunch?.companyEnabled }),
    patch: (s, enabled) => ({ ...s, lunch: { ...s.lunch, enabled } }),
    save: (body) => api.setLunchReminder(body),
    companyOff: 'Phòng Nhân sự đang tắt nhắc này. Lựa chọn của bạn có hiệu lực khi được bật.',
  },
}
const rows = computed(() => {
  const s = settings.data.value
  if (!s) return []
  return Object.entries(KINDS)
    .filter(([key]) => key !== 'attendance' || props.attendance)
    .filter(([key]) => key !== 'lunch' || s.lunch)
    .map(([key, k]) => ({ key, ...k, ...k.get(s), sub: k.sub(s) }))
})

async function toggle(row, e) {
  const want = e.target.checked
  busy.value = row.key
  try {
    let subscription = null
    if (want) {
      perm.value = await requestPermission()
      if (perm.value === 'granted') subscription = await subscribe(settings.data.value?.vapidPublicKey).catch(() => null)
    }
    await row.save({ enabled: want, subscription })
    if (subscription) pushOn.value = true
    settings.data.value = row.patch(settings.data.value, want)
    toast(`Đã ${want ? 'bật' : 'tắt'} ${row.title.toLowerCase()}`, 'success')
  } catch (err) {
    e.target.checked = !want
    toast(err.message, 'error')
  } finally {
    busy.value = ''
  }
}

</script>

<template>
  <div class="group">
    <div class="row row--has-icon remind">
      <span class="row__icon" aria-hidden="true"><BellRinging :size="20" /></span>
      <label class="row__body" for="remind-device">
        <span class="row__title">Thông báo chung</span>
        <span class="row__sub">Nhận thông báo về đơn từ, ngày công và tin mới</span>
      </label>
      <input
        id="remind-device"
        type="checkbox"
        switch
        role="switch"
        class="toggle-switch"
        :checked="pushOn"
        :disabled="!!busy || !settings.data.value || support !== 'push'"
        @change="togglePush"
      />
    </div>
    <p v-if="pushError" class="notice notice--error remind__error" role="alert">{{ pushError }}</p>
    <p v-if="settings.error.value" class="notice notice--error remind__error"><CircleAlert :size="18" aria-hidden="true" />Không tải được cài đặt nhắc. {{ settings.error.value.message }}</p>
    <template v-for="r in rows" :key="r.key">
      <div class="row row--has-icon remind">
        <span class="row__icon" aria-hidden="true"><component :is="r.icon" :size="20" /></span>
        <label class="row__body" :for="`remind-${r.key}`">
          <span class="row__title">{{ r.title }}</span>
          <span class="row__sub num">{{ r.sub }}</span>
        </label>
        <input
          :id="`remind-${r.key}`"
          type="checkbox"
          switch
          role="switch"
          class="toggle-switch"
          :checked="r.enabled"
          :disabled="!!busy"
          :aria-describedby="!r.company ? `remind-${r.key}-off` : undefined"
          @change="toggle(r, $event)"
        />
      </div>
      <p v-if="!r.company" :id="`remind-${r.key}-off`" class="notice notice--info remind__off">
        <Info :size="18" aria-hidden="true" /><span>{{ r.companyOff }}</span>
      </p>
    </template>

    <!-- Cách nhắc hiện trên máy: nói một lần cho mọi loại nhắc đang bật. -->
    <div v-if="perm === 'denied' || support === 'none' || support === 'no-push'" class="remind__note" aria-live="polite">
      <p v-if="perm === 'denied'" class="meta">Máy đang chặn thông báo, nên nhắc chỉ hiện trong mục Thông báo. Bật thông báo trong cài đặt trình duyệt để nhận nhắc trên màn hình khóa.</p>
      <p v-else-if="support === 'no-push' && !standalone" class="meta">
        Trên iPhone, nhắc chỉ hiện trên màn hình khóa khi đã cài app vào màn hình chính. Lúc này nhắc chỉ có trong mục Thông báo.
        <button type="button" class="link-btn" @click="emit('install')">Cách cài app</button>
      </p>
      <p v-else-if="support === 'none' || support === 'no-push'" class="meta">Trình duyệt này không hỗ trợ thông báo đẩy, nên thông báo chỉ hiện trong app.</p>
    </div>
  </div>
</template>

<style scoped>
.remind { cursor: default; }
.remind .row__body { cursor: pointer; }
.remind__off + .remind::before { /* thông báo nằm giữa hai dòng: vẫn kẻ đường chia như .row + .row */
  content: ''; position: absolute; inset-block-start: 0; inset-inline: 64px 12px; border-block-start: 1px solid var(--hairline);
}
.remind__off { margin: 0 12px 12px 64px; }
.remind__error { margin: 12px; }
.remind__note { display: grid; gap: 8px; padding: 0 12px 12px 64px; }
@container page (inline-size < 22em) { .remind__off { margin-inline-start: 12px; } .remind__note { padding-inline-start: 12px; } }
.link-btn { display: inline; padding: 0; border: 0; background: none; font: inherit; color: var(--ink); font-weight: 600; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
.link-btn { min-block-size: 48px; }
</style>
