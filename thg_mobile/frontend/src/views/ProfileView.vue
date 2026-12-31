<script setup>
import { clearDrafts } from '@/composables/useFormGuard.js'
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronRight, Award, Wallet, Smartphone, RotateCcw, LogOut, LoaderCircle, ForkKnife, Flag, Devices } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import ReminderSetting from '@/components/ReminderSetting.vue'
import Segmented from '@/components/Segmented.vue'
import { colorScheme, setColorScheme } from '@/lib/theme.js'
import { api } from '@/api/index.js'
import { session, toast, attendanceTracked } from '@/stores/session.js'
import { initials } from '@/lib/format.js'
import { ROLE_LABEL } from '@/lib/permissions.js'

const router = useRouter()
const appVersion = __APP_VERSION__ // vite.config.js
const me = computed(() => session.me)
const installSheet = ref(null)
const loggingOut = ref(false)

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
const isIOS = /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
const standalone = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true)

// Giao diện sáng/tối: Theo máy (mặc định), Sáng, Tối. Lưu trên máy này, không đồng bộ theo tài khoản.
const SCHEME_OPTIONS = [{ value: 'system', label: 'Theo máy' }, { value: 'light', label: 'Sáng' }, { value: 'dark', label: 'Tối' }]
const scheme = computed({ get: () => colorScheme.value, set: setColorScheme })

// Chức vụ là cấp bậc, không phải chức danh công việc (người dùng chốt 29/12/2026). Phòng Nhân sự và Kế toán là phòng,
// không phải cấp, nên ai không thuộc Ban Giám đốc hay trưởng bộ phận đều ghi "Nhân viên". Trùng tên team thì không lặp lại.
const level = computed(() => {
  const roles = me.value?.roles ?? []
  const label = ROLE_LABEL[['director', 'manager'].find((r) => roles.includes(r))] ?? 'Nhân viên'
  return label === me.value?.department ? '' : label
})

async function logout() {
  loggingOut.value = true
  try {
    await api.logout()
    clearDrafts()
    session.me = null
    router.replace({ name: 'login' })
  } catch (e) {
    toast(e.message, 'error')
  } finally {
    loggingOut.value = false
  }
}
async function resetDemo() {
  api.resetDemo()
  session.me = await api.getSession()
  toast('Đã đặt lại dữ liệu minh họa', 'success')
  // Đặt lại cũng xóa phiên minh họa: quay về màn đăng nhập để chọn tài khoản.
  router.replace({ name: session.me ? 'home' : 'login' })
}
</script>

<template>
  <AppBar title="Cá nhân" large />
  <main id="main" class="page page--with-tabs">
    <!-- Thẻ của bạn là lối vào Hồ sơ nhân viên (16/12/2026): thay cho dòng "Hồ sơ nhân viên" lặp lại tên, chức danh.
         Ba dòng theo cách gọi của THG: tên, team, mã nhân sự · chức vụ (người dùng chốt 29/12/2026). -->
    <RouterLink v-if="me" :to="{ name: 'employee' }" class="me">
      <span class="avatar avatar--xl" aria-hidden="true">{{ initials(me.name) }}</span>
      <span class="me__body">
        <span class="me__name">{{ me.name }}</span>
        <span v-if="me.department" class="me__sub">{{ me.department }}</span>
        <span class="meta num">{{ [me.id, level].filter(Boolean).join(' · ') }}</span>
        <span class="visually-hidden">. Xem hồ sơ nhân viên</span>
      </span>
      <ChevronRight :size="20" class="row__chev me__chev" aria-hidden="true" />
    </RouterLink>

    <section class="section" aria-label="Thông tin">
      <div class="group">
        <!-- Chấm công và Số dư phép đã có ở Trang chủ và tab Đơn từ nên không lặp lại ở đây. -->
        <RouterLink :to="{ name: 'appraisal' }" class="row row--has-icon">
          <span class="row__icon" aria-hidden="true"><Award :size="20" /></span>
          <span class="row__body"><span class="row__title">Đánh giá của tôi</span></span>
          <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
        </RouterLink>
        <RouterLink :to="{ name: 'pay' }" class="row row--has-icon">
          <span class="row__icon" aria-hidden="true"><Wallet :size="20" /></span>
          <span class="row__body"><span class="row__title">Lương và ngày công</span></span>
          <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
        </RouterLink>
        <RouterLink :to="{ name: 'assets' }" class="row row--has-icon">
          <span class="row__icon" aria-hidden="true"><Devices :size="20" /></span>
          <span class="row__body"><span class="row__title">Tài sản được cấp</span></span>
          <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
        </RouterLink>
        <RouterLink :to="{ name: 'lunch' }" class="row row--has-icon">
          <span class="row__icon" aria-hidden="true"><ForkKnife :size="20" /></span>
          <span class="row__body"><span class="row__title">Cơm trưa</span></span>
          <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
        </RouterLink>
        <RouterLink :to="{ name: 'holidays' }" class="row row--has-icon">
          <span class="row__icon" aria-hidden="true"><Flag :size="20" /></span>
          <span class="row__body"><span class="row__title">Lịch nghỉ lễ</span></span>
          <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
        </RouterLink>
      </div>
    </section>

    <!-- Nhắc cơm trưa cho mọi người; nhắc chấm công không có với người không chấm công (Ban Giám đốc). -->
    <section class="section" aria-labelledby="noti-h">
      <h2 id="noti-h" class="section__title">Thông báo</h2>
      <ReminderSetting :standalone="standalone" :attendance="attendanceTracked()" @install="installSheet.open()" />
    </section>

    <section class="section" aria-labelledby="theme-h">
      <h2 id="theme-h" class="section__title">Giao diện</h2>
      <Segmented v-model="scheme" legend="Giao diện" :options="SCHEME_OPTIONS" />
    </section>

    <section class="section" aria-label="Ứng dụng">
      <div class="group">
        <button v-if="!standalone" type="button" class="row row--has-icon row--btn" @click="installSheet.open()">
          <span class="row__icon" aria-hidden="true"><Smartphone :size="20" /></span>
          <span class="row__body"><span class="row__title">Cài app vào màn hình chính</span></span>
          <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
        </button>
        <button v-if="api.isDemo" type="button" class="row row--has-icon row--btn" @click="resetDemo">
          <span class="row__icon" aria-hidden="true"><RotateCcw :size="20" /></span>
          <span class="row__body"><span class="row__title">Đặt lại dữ liệu minh họa</span><span class="row__sub">Xóa đơn, nhận xét và tin bạn đã tạo</span></span>
        </button>
        <button type="button" class="row row--has-icon row--btn" :disabled="loggingOut" @click="logout">
          <span class="row__icon" aria-hidden="true"><LoaderCircle v-if="loggingOut" :size="20" class="spin" /><LogOut v-else :size="20" /></span>
          <span class="row__body"><span class="row__title">Đăng xuất</span></span>
        </button>
      </div>
    </section>

    <p class="meta num foot">Phiên bản {{ appVersion }}</p>
  </main>

  <BottomSheet ref="installSheet" title="Cài app vào màn hình chính">
    <ol v-if="isIOS" class="how">
      <li>Mở trang này bằng <strong>Safari</strong>.</li>
      <li>Chạm nút <strong>Chia sẻ</strong> (hình vuông có mũi tên lên) ở thanh dưới.</li>
      <li>Chọn <strong>Thêm vào MH chính</strong>, rồi chạm <strong>Thêm</strong>.</li>
    </ol>
    <ol v-else class="how">
      <li>Mở trang này bằng <strong>Chrome</strong>.</li>
      <li>Chạm nút <strong>⋮</strong> ở góc trên bên phải.</li>
      <li>Chọn <strong>Thêm vào màn hình chính</strong> hoặc <strong>Cài đặt ứng dụng</strong>.</li>
    </ol>
  </BottomSheet>
</template>

<style scoped>
/* Khối thông tin: avatar chữ cái cỡ vừa, tên và công việc đọc ngay; không dùng ảnh chân dung lớn. */
.me {
  display: flex; gap: 16px; align-items: center; padding: 20px 16px 20px 20px;
  background: var(--surface); border-radius: var(--r-lg); color: inherit; text-decoration: none;
  transition: background-color var(--dur) var(--ease-out);
}
@media (hover: hover) { .me:hover { background: var(--interactive-hover); } }
.me:active { background: var(--interactive-pressed); }
.me__body { min-inline-size: 0; display: grid; gap: 2px; flex: 1; }
.me__chev { flex: none; }
.me__name { font-size: var(--fs-entity); font-weight: 600; line-height: var(--lh-entity); }
.me__sub { font-weight: 500; }
@container page (inline-size < 15em) { .me { flex-direction: column; align-items: start; } }
.row--btn { inline-size: 100%; border: 0; background: none; font: inherit; color: inherit; text-align: start; cursor: pointer; }
.foot { text-align: center; padding-block: 8px; }
.how { padding-inline-start: 1.3em; display: grid; gap: 10px; font-size: var(--fs-body); line-height: var(--lh-body); margin-block-end: 12px; }
</style>
