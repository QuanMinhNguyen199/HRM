<script setup>
// Cài đặt nhắc ở Cá nhân → Thông báo. Mỗi loại một công tắc:
// - Nhắc chấm công: 8:45 nếu chưa chấm vào, và khi đã đủ giờ làm mà mới chấm một lần (chưa chấm ra). Server bỏ qua
//   ngày nghỉ lễ, ngày có đơn nghỉ phép, công tác hoặc làm từ xa đã duyệt. Không có với người không chấm công.
// - Nhắc cơm trưa (16/12/2026): trước giờ chốt 20 phút các ngày làm việc còn đổi được (thg_mobile.lunch_reminders),
//   mặc định bật. Ai cũng có, kể cả Ban Giám đốc.
// Nhắc luôn vào trung tâm thông báo của app; có thêm thông báo đẩy (rung theo cài đặt máy) khi máy cho phép.
// Chỉ xin quyền thông báo khi người dùng bật công tắc, không hỏi lúc mở app. Một thiết bị đăng ký dùng chung cho
// mọi loại nhắc; tắt hết các loại thì mới bỏ đăng ký.
import { computed, ref } from 'vue'
import { BellRinging, ForkKnife, Info, CircleAlert } from '@/lib/icons.js'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { pushSupport, permission, requestPermission, subscribe, unsubscribe, showLocal } from '@/lib/push.js'

const props = defineProps({
  standalone: { type: Boolean, default: false },
  attendance: { type: Boolean, default: true }, // có hiện nhắc chấm công không (Ban Giám đốc không chấm công)
})
const emit = defineEmits(['install'])

const settings = useAsync(() => api.getReminderSettings())
const busy = ref('')
const perm = ref(permission())
const support = pushSupport()

// Mỗi loại nhắc: đọc / ghi trạng thái trong settings, hàm lưu, nội dung, và lần nhắc thử của bản minh họa.
const KINDS = {
  attendance: {
    icon: BellRinging, title: 'Nhắc chấm công',
    sub: () => 'Lúc 8:45 nếu bạn chưa chấm vào, và khi đủ giờ làm mà chưa chấm ra',
    get: (s) => ({ enabled: !!s.enabled, company: s.companyEnabled }),
    patch: (s, enabled) => ({ ...s, enabled }),
    save: (body) => api.setReminder(body),
    companyOff: 'Phòng Nhân sự chưa bật nhắc chấm công cho công ty. Lựa chọn của bạn được giữ lại và có hiệu lực khi bật.',
    tryKind: 'in', url: 'ca-nhan/cham-cong',
  },
  lunch: {
    icon: ForkKnife, title: 'Nhắc cơm trưa',
    sub: (s) => `Lúc ${s.lunch.time} các ngày làm việc, trước giờ chốt ${s.lunch.cutoff}, để kịp đổi nếu không ăn`,
    get: (s) => ({ enabled: !!s.lunch?.enabled, company: s.lunch?.companyEnabled }),
    patch: (s, enabled) => ({ ...s, lunch: { ...s.lunch, enabled } }),
    save: (body) => api.setLunchReminder(body),
    companyOff: 'Phòng Nhân sự đang tắt nhắc cơm trưa cho công ty. Lựa chọn của bạn được giữ lại và có hiệu lực khi bật.',
    tryKind: 'lunch', url: 'com-trua',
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
const anyEnabled = computed(() => rows.value.some((r) => r.enabled))

async function toggle(row, e) {
  const want = e.target.checked
  busy.value = row.key
  try {
    let subscription = null
    if (want) {
      perm.value = await requestPermission()
      if (perm.value === 'granted') subscription = await subscribe(settings.data.value?.vapidPublicKey).catch(() => null)
    } else if (!rows.value.some((r) => r.key !== row.key && r.enabled)) {
      // Tắt loại nhắc cuối cùng thì bỏ đăng ký thông báo đẩy trên máy này.
      await unsubscribe().catch(() => {})
    }
    await row.save({ enabled: want, subscription })
    settings.data.value = row.patch(settings.data.value, want)
    toast(`Đã ${want ? 'bật' : 'tắt'} ${row.title.toLowerCase()}`, 'success')
  } catch (err) {
    e.target.checked = !want
    toast(err.message, 'error')
  } finally {
    busy.value = ''
  }
}

// Bản minh họa: giả lập lần nhắc của server để xem thông báo và mẫu rung trên máy thật.
const trying = ref(false)
async function tryIt() {
  trying.value = true
  try {
    let shown = false
    for (const r of rows.value.filter((x) => x.enabled)) {
      const msg = await api.simulateReminder(r.tryKind)
      shown = (await showLocal({ ...msg, url: `${import.meta.env.BASE_URL}${r.url}` })) || shown
    }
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
    <div v-if="anyEnabled" class="remind__note" aria-live="polite">
      <p v-if="perm === 'denied'" class="meta">Máy đang chặn thông báo của app, nên nhắc chỉ hiện trong mục Thông báo. Cho phép thông báo trong cài đặt trình duyệt để nhận nhắc trên màn hình khóa.</p>
      <p v-else-if="support === 'no-push' && !standalone" class="meta">
        Trên iPhone, nhắc chỉ hiện trên màn hình khóa khi app đã được cài vào màn hình chính. Hiện nhắc chỉ có trong mục Thông báo.
        <button type="button" class="link-btn" @click="emit('install')">Cách cài app</button>
      </p>
      <p v-else-if="support === 'none'" class="meta">Trình duyệt này không hỗ trợ thông báo, nên nhắc chỉ hiện trong mục Thông báo.</p>
      <p v-else class="meta">Nhắc hiện trên màn hình khóa, kêu hoặc rung theo cài đặt thông báo của máy.</p>
      <button v-if="api.isDemo" type="button" class="btn btn--secondary btn--block try" :disabled="trying" @click="tryIt">Gửi thử một lần nhắc</button>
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
.try { margin-block-start: 4px; }
.link-btn { display: inline; padding: 0; border: 0; background: none; font: inherit; color: var(--ink); font-weight: 600; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
</style>
