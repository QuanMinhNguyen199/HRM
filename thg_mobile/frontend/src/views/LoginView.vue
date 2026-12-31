<script setup>
// Đăng nhập (16/12/2026, người dùng chốt phương án B): bản chạy thật đăng nhập bằng Keycloak qua trang đăng nhập của Frappe
// (trang ngoài, app không vẽ), nên màn chỉ có một nút. Phần đầu là khối mực như thẻ phép ở Trang chủ, đường mặt cắt địa tầng
// nét mảnh; nút đỏ nằm trên tấm trắng ở vùng ngón cái. Bản minh họa: nút đăng nhập bằng tài khoản thử đang chọn.
import { onMounted, onUnmounted, ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Info, LoaderCircle, CircleAlert, ChevronRight, SignIn } from '@/lib/icons.js'
import { api } from '@/api/index.js'
import { session } from '@/stores/session.js'
import { claimDrafts } from '@/composables/useFormGuard.js'
import { FEATURES } from '@/lib/features.js'
import { setStatusBar } from '@/lib/theme.js'
// Khối mực luôn tối ở cả hai giao diện: dùng bản logo cho nền tối (chữ THE HE trắng ấm, phần đỏ giữ nguyên).
import logoOnDark from '@/assets/thg-logo-on-dark.png'
import BottomSheet from '@/components/BottomSheet.vue'

const route = useRoute()
const router = useRouter()
const next = typeof route.query.next === 'string' && route.query.next.startsWith('/') && !route.query.next.startsWith('//') ? route.query.next : '/'

// Bản minh họa: chọn một tài khoản thử để xem phân quyền khác nhau. Nhóm theo cấp (người dùng 14/12/2026).
const ROLE_NOTE = {
  staff: { role: 'Nhân viên', does: 'Gửi đơn, xem bảng công và bản tin' },
  manager: { role: 'Trưởng bộ phận', does: 'Duyệt đơn của nhóm, đánh giá, gửi đề nghị tuyển dụng, cho ý kiến hồ sơ' },
  director: { role: 'Ban Giám đốc', does: FEATURES.resignation ? 'Duyệt đơn của trưởng bộ phận, đề nghị tuyển dụng, hồ sơ ứng tuyển và đơn nghỉ việc, quản lý nhân viên' : 'Duyệt đơn của trưởng bộ phận, đề nghị tuyển dụng và hồ sơ ứng tuyển, quản lý nhân viên' },
  hr: { role: 'Phòng Nhân sự', does: FEATURES.resignation ? 'Chấm công công ty, tuyển dụng, bản tin, bàn giao khi nghỉ việc' : 'Chấm công công ty, tuyển dụng, bản tin' },
}
const DEMO_GROUPS = [
  { key: 'staff', label: 'Cấp nhân viên', keys: ['staff'] },
  { key: 'lead', label: 'Cấp quản lý', keys: ['manager', 'director'] },
  { key: 'office', label: 'Phòng chức năng', keys: ['hr'] },
]
const accounts = api.isDemo && api.demoAccounts ? api.demoAccounts() : []
const demoGroups = DEMO_GROUPS.map((g) => ({ ...g, list: accounts.filter((a) => g.keys.includes(a.key)) })).filter((g) => g.list.length)
const demoEmail = ref(accounts.find((a) => a.key === 'manager')?.email ?? accounts[0]?.email ?? '')
const demoPick = computed(() => accounts.find((a) => a.email === demoEmail.value))
const pickSheet = ref(null)

const busy = ref(false)
const error = ref('')
async function signIn() {
  if (busy.value) return
  error.value = ''
  busy.value = true
  try {
    if (api.isDemo) {
      session.me = await api.login(demoEmail.value, 'demo')
      session.expired = false
      claimDrafts(session.me.id)
      router.replace(next)
    } else {
      api.ssoLogin(next) // rời app sang trang đăng nhập; nút giữ trạng thái "Đang mở…" tới khi trang đổi
      return
    }
  } catch (e) {
    error.value = e.message || 'Chưa đăng nhập được. Thử lại hoặc liên hệ Phòng Nhân sự.'
  }
  busy.value = false
}

// Thanh trạng thái cùng màu khối mực khi ở màn này.
// Quay lại bằng nút Back của trình duyệt sau khi đã sang trang đăng nhập: trang được khôi phục từ bộ nhớ đệm, bỏ trạng thái chờ.
const onPageShow = (e) => { if (e.persisted) busy.value = false }
onMounted(() => { setStatusBar('ink'); addEventListener('pageshow', onPageShow) })
onUnmounted(() => { setStatusBar(null); removeEventListener('pageshow', onPageShow) })
</script>

<template>
  <main id="main" class="login">
    <section class="login__hero" aria-labelledby="login-title">
      <img :src="logoOnDark" alt="THE HE GEO" class="login__logo" width="117" height="30" />
      <!-- Mặt cắt địa tầng với một lỗ khoan khảo sát: hình của "GEO" (địa kỹ thuật) trong tên công ty. Chỉ để trang trí. -->
      <div class="login__art" aria-hidden="true">
        <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice">
          <path v-for="(d, i) in EDGES" :key="i" :d="d" class="edge" :class="{ 'edge--ground': i === 0 }" />
          <g class="bore">
            <line :x1="BORE_X" :y1="BORE_TOP" :x2="BORE_X" y2="200" />
            <circle v-for="(y, i) in BORE_TICKS" :key="i" :cx="BORE_X" :cy="y" r="2" />
            <circle :cx="BORE_X" :cy="BORE_TOP" r="4" />
          </g>
        </svg>
      </div>
      <h1 id="login-title" class="login__title">Việc nhân sự hằng ngày, ngay trên điện thoại</h1>
      <p class="login__lead">Đơn từ, chấm công, cơm trưa và bản tin của THG.</p>
    </section>

    <section class="login__sheet" aria-label="Đăng nhập">
      <p v-if="error" class="notice notice--error" role="alert"><CircleAlert :size="18" aria-hidden="true" />{{ error }}</p>
      <p v-else-if="session.expired" class="notice notice--info" role="status"><Info :size="18" aria-hidden="true" />Phiên đăng nhập đã hết. Đăng nhập lại để tiếp tục.</p>
      <button type="button" class="btn btn--primary btn--block login__btn" :disabled="busy" @click="signIn">
        <LoaderCircle v-if="busy" :size="20" class="spin" aria-hidden="true" />
        <SignIn v-else :size="20" aria-hidden="true" />
        {{ busy ? (api.isDemo ? 'Đang đăng nhập…' : 'Đang mở trang đăng nhập…') : 'Đăng nhập' }}
      </button>
      <!-- Bản minh họa: tài khoản thử mở trong bottom sheet, để màn giữ một nút như bản thật. -->
      <button v-if="demoPick" type="button" class="row login__demo" aria-haspopup="dialog" @click="pickSheet.open()">
        <span class="row__body">
          <span class="row__sub">Tài khoản thử</span>
          <span class="row__title">{{ ROLE_NOTE[demoPick.key]?.role }} · {{ demoPick.name }}</span>
        </span>
        <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
      </button>
      <p class="login__help">Cần hỗ trợ? Liên hệ <strong>Phòng Nhân sự</strong></p>
    </section>

    <BottomSheet v-if="demoPick" ref="pickSheet" title="Tài khoản thử">
      <fieldset class="demo">
        <legend class="visually-hidden">Chọn tài khoản thử</legend>
        <div v-for="g in demoGroups" :key="g.key" class="demo__group" role="group" :aria-labelledby="`demo-${g.key}`">
          <p :id="`demo-${g.key}`" class="demo__group-h">{{ g.label }}</p>
          <div class="group">
            <label v-for="a in g.list" :key="a.key" class="row demo__opt">
              <span class="row__body">
                <span class="row__title">{{ ROLE_NOTE[a.key]?.role }}</span>
                <span class="row__sub"><span class="demo__who">{{ a.name }}</span> · {{ ROLE_NOTE[a.key]?.does }}</span>
              </span>
              <input v-model="demoEmail" type="radio" name="demo-account" :value="a.email" class="radio-dot" @change="pickSheet.close()" />
            </label>
          </div>
        </div>
        <p class="meta demo__note">Dữ liệu giả lập, không cần mật khẩu.</p>
      </fieldset>
    </BottomSheet>
  </main>
</template>

<script>
// Mặt cắt địa tầng: các lớp đất lượn nhẹ, sinh một lần từ công thức cố định (không ngẫu nhiên) để hình giống nhau mọi lần mở.
// Trên khối mực chỉ vẽ nét mép lớp và lỗ khoan, không tô nền lớp.
const W = 400
const LAYERS = [
  { base: 92, amp: [7, 4], phase: 0.2 },
  { base: 118, amp: [6, 5], phase: 1.4 },
  { base: 142, amp: [8, 3], phase: 2.3 },
  { base: 166, amp: [5, 4], phase: 3.1 },
]
const edgeY = (l, x) => l.base + l.amp[0] * Math.sin((x / W) * Math.PI * 2 * 0.9 + l.phase) + l.amp[1] * Math.sin((x / W) * Math.PI * 2 * 2.1 - l.phase * 1.7)
function edge(l) {
  const n = 24
  const pts = Array.from({ length: n + 1 }, (_, j) => [(j / n) * W, edgeY(l, (j / n) * W)])
  // Đường cong Catmull-Rom qua các điểm mép trên, đổi sang Bézier bậc ba.
  let d = `M${pts[0][0]} ${pts[0][1].toFixed(1)}`
  for (let j = 0; j < n; j++) {
    const p0 = pts[Math.max(j - 1, 0)], p1 = pts[j], p2 = pts[j + 1], p3 = pts[Math.min(j + 2, n)]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
  }
  return d
}
const EDGES = LAYERS.map(edge)
const BORE_X = 292
const BORE_TICKS = LAYERS.slice(1).map((l) => +edgeY(l, BORE_X).toFixed(1))
const BORE_TOP = +edgeY(LAYERS[0], BORE_X).toFixed(1)
</script>

<style scoped>
/* Cả màn nền khối mực; tấm trắng chứa nút nằm dưới, bo hai góc trên như bottom sheet. */
.login {
  min-block-size: 100dvh;
  display: flex; flex-direction: column;
  background: var(--ink-block);
}
/* Khối mực luôn tối ở cả hai giao diện: đặt color-scheme riêng và khai báo lại màu chữ (modern-web-guidance,
   component-specific-light-dark-theme). */
.login__hero {
  color-scheme: only dark;
  color: var(--on-ink);
  flex: 1 1 auto;
  display: flex; flex-direction: column;
  padding: calc(20px + var(--safe-top)) max(24px, var(--safe-right)) 28px max(24px, var(--safe-left));
}
.login__logo { display: block; align-self: flex-start; block-size: 30px; inline-size: auto; }
/* Hình chiếm phần trống giữa logo và tiêu đề, tràn hai mép; co lại khi màn thấp (chữ to, iPhone SE). */
.login__art {
  flex: 1 1 160px; min-block-size: 72px; max-block-size: 300px;
  margin: 16px calc(-1 * max(24px, var(--safe-left))) 20px;
  position: relative;
}
.login__art svg { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
.edge { fill: none; stroke: var(--on-ink-2); stroke-opacity: 0.35; stroke-width: 1; vector-effect: non-scaling-stroke; }
.edge--ground { stroke-opacity: 0.7; }
.bore line { stroke: var(--on-ink); stroke-width: 1.5; stroke-dasharray: 4 4; vector-effect: non-scaling-stroke; }
.bore circle { fill: var(--on-ink); }
.login__title { font-size: var(--fs-page); font-weight: 600; letter-spacing: -0.02em; line-height: var(--lh-page); text-wrap: balance; }
.login__lead { color: var(--on-ink-2); margin-block-start: 8px; text-wrap: pretty; }

.login__sheet {
  background: var(--paper); color: var(--ink);
  border-start-start-radius: var(--r-sheet); border-start-end-radius: var(--r-sheet);
  padding: 28px max(24px, var(--safe-right)) calc(20px + var(--safe-bottom)) max(24px, var(--safe-left));
  display: grid; gap: 16px;
}
.login__btn { min-block-size: 56px; border-radius: var(--r-pill); font-size: var(--fs-row); }
.login__help { text-align: center; text-wrap: balance; color: var(--text-2); font-size: var(--fs-secondary); line-height: var(--lh-secondary); }
.login__help strong { color: var(--ink); font-weight: 600; }
.login__demo { inline-size: 100%; text-align: start; background: var(--surface); border: 0; border-radius: var(--r-lg); font: inherit; color: inherit; cursor: pointer; }

.demo { border: 0; padding: 0; margin: 0; min-inline-size: 0; }
.demo__group + .demo__group { margin-block-start: 16px; }
.demo__group-h { font-size: var(--fs-meta); line-height: var(--lh-meta); color: var(--text-2); padding: 0 4px 6px; }
.demo__who { color: var(--ink); font-weight: 500; white-space: nowrap; }
.demo__opt { cursor: pointer; }
.demo__opt:has(:checked) .row__title { font-weight: 600; }
.demo__note { padding: 12px 4px 0; }
</style>
