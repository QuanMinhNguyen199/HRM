<script setup>
import { FEATURES } from '@/lib/features.js'
// Đăng nhập bằng email và mật khẩu Frappe HR. App nội bộ nên không có lựa chọn đăng nhập qua dịch vụ ngoài
// (người dùng chốt ngày 11/12/2026, bỏ Keycloak/SSO).
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Eye, EyeOff, LoaderCircle, CircleAlert, Info, X } from '@/lib/icons.js'
import { api } from '@/api/index.js'
import { session } from '@/stores/session.js'
import logoLight from '@/assets/thg-logo.png'
// Nền tối: chữ THE HE của logo đổi từ xanh than sang trắng ấm để đọc được, phần đỏ giữ nguyên.
import logoDark from '@/assets/thg-logo-on-dark.png'
import { resolvedScheme } from '@/lib/theme.js'
import { initials } from '@/lib/format.js'
import { getLastUser, setLastUser, clearLastUser } from '@/lib/lastUser.js'

const route = useRoute()
const router = useRouter()
// Bản minh họa: chọn nhanh một trong các tài khoản thử để xem phân quyền khác nhau.
// Nhóm theo cấp để dễ phân biệt (người dùng 14/12/2026): tên vai trò đứng đầu dòng, tên người ở dòng phụ.
// THG: Phòng Nhân sự làm luôn kế toán nên chỉ có một tài khoản HR Executive.
const ROLE_NOTE = {
  staff: { role: 'Nhân viên', does: 'Gửi đơn, xem bảng công và bản tin' },
  manager: { role: 'Trưởng bộ phận', does: 'Duyệt đơn của nhóm, đánh giá, gửi đề nghị tuyển dụng' },
  // Đơn xin nghỉ việc đang tạm ẩn (lib/features.js) thì không nhắc tới.
  director: { role: 'Ban Giám đốc', does: FEATURES.resignation ? 'Quản lý nhân viên và quyền, duyệt cuối nghỉ việc và tuyển dụng' : 'Quản lý nhân viên và quyền, duyệt cuối tuyển dụng' },
  hr: { role: 'Nhân sự – Kế toán', does: FEATURES.resignation ? 'Chấm công công ty, tuyển dụng, bản tin, bàn giao khi nghỉ việc' : 'Chấm công công ty, tuyển dụng, bản tin' },
}
const DEMO_GROUPS = [
  { key: 'staff', label: 'Cấp nhân viên', keys: ['staff'] },
  { key: 'lead', label: 'Cấp quản lý', keys: ['manager', 'director'] },
  { key: 'office', label: 'Phòng chức năng', keys: ['hr'] },
]
const accounts = api.isDemo && api.demoAccounts ? api.demoAccounts() : []
const demoGroups = DEMO_GROUPS.map((g) => ({ ...g, list: accounts.filter((a) => g.keys.includes(a.key)) })).filter((g) => g.list.length)
// Đã đăng nhập trên máy này: điền sẵn email, chỉ hỏi mật khẩu. Nút X để đổi sang tài khoản khác.
const last = ref(getLastUser())
// Bản minh họa: tài khoản thử đã bỏ (vd. Kế toán, 14/12/2026) thì quên luôn, không hiện thẻ của người không còn.
if (api.isDemo && last.value && !accounts.some((a) => a.email === last.value.email)) {
  clearLastUser()
  last.value = null
}
const usr = ref(last.value?.email ?? (api.isDemo ? accounts.find((a) => a.key === 'manager')?.email ?? '' : ''))
// Bản minh họa: chọn tài khoản thử khác thì thẻ tài khoản đổi theo.
const lastName = computed(() => accounts.find((a) => a.email === usr.value)?.name ?? last.value?.name ?? '')
const pwd = ref(api.isDemo ? 'demo' : '')
const show = ref(false)
const busy = ref(false)
const error = ref('')
const next = typeof route.query.next === 'string' && route.query.next.startsWith('/') && !route.query.next.startsWith('//') ? route.query.next : '/'

async function switchAccount() {
  clearLastUser()
  last.value = null
  if (!api.isDemo) usr.value = ''
  error.value = ''
  await nextTick()
  document.getElementById('usr')?.focus()
}
onMounted(() => {
  if (last.value) document.getElementById('pwd')?.focus()
})

async function submit() {
  error.value = ''
  if (!usr.value.trim() || !pwd.value) {
    error.value = 'Nhập email công ty và mật khẩu.'
    document.getElementById(usr.value.trim() ? 'pwd' : 'usr')?.focus()
    return
  }
  busy.value = true
  try {
    session.me = await api.login(usr.value.trim(), pwd.value)
    setLastUser(usr.value.trim(), session.me?.name ?? '')
    router.replace(next)
  } catch (e) {
    error.value = e.status === 401 ? 'Email hoặc mật khẩu không đúng.' : e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main id="main" class="login">
    <img :src="resolvedScheme === 'dark' ? logoDark : logoLight" alt="THE HE GEO" class="login__logo" width="117" height="30" />

    <!-- Mặt cắt địa tầng với một lỗ khoan khảo sát: hình của "GEO" (địa kỹ thuật) trong tên công ty. Chỉ để trang trí. -->
    <div class="login__art" aria-hidden="true">
      <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice">
        <path v-for="(d, i) in STRATA" :key="i" :d="d" class="stratum" :style="{ '--i': i }" />
        <path v-for="(d, i) in EDGES" :key="`e${i}`" :d="d" class="edge" :class="{ 'edge--ground': i === 0 }" />
        <!-- Lỗ khoan: chấm trên mặt đất, nét đứt cắm xuống, chấm nhỏ ở chỗ chuyển lớp. -->
        <g class="bore">
          <line :x1="BORE_X" :y1="BORE_TOP" :x2="BORE_X" y2="200" />
          <circle v-for="(y, i) in BORE_TICKS" :key="i" :cx="BORE_X" :cy="y" r="2" class="bore__tick" />
          <circle :cx="BORE_X" :cy="BORE_TOP" r="4" />
        </g>
      </svg>
    </div>

    <div class="login__copy">
      <h1 class="login__title">Việc nhân sự hằng ngày, ngay trên điện thoại</h1>
      <p class="login__lead">{{ last ? 'Nhập mật khẩu để tiếp tục.' : 'Đăng nhập bằng email công ty và mật khẩu Frappe HR.' }}</p>
    </div>

    <form class="login__form" novalidate @submit.prevent="submit">
      <!-- Tài khoản đã nhớ: hiện tên và email, ô email vẫn nằm trong form (ẩn) để trình quản lý mật khẩu điền đúng. -->
      <div v-if="last" class="acct">
        <span class="avatar" aria-hidden="true">{{ initials(lastName || usr) }}</span>
        <span class="acct__body">
          <span v-if="lastName" class="acct__name">{{ lastName }}</span>
          <span class="acct__email">{{ usr }}</span>
        </span>
        <button type="button" class="icon-btn acct__switch" aria-label="Đổi tài khoản" @click="switchAccount">
          <X :size="20" aria-hidden="true" />
        </button>
        <input id="usr" :value="usr" class="visually-hidden" type="email" name="usr" autocomplete="username" readonly tabindex="-1" aria-hidden="true" />
      </div>
      <div v-else class="field">
        <label class="field__label" for="usr">Email công ty</label>
        <input id="usr" v-model="usr" class="input" type="email" name="usr" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" inputmode="email" enterkeyhint="next" required />
      </div>
      <div class="field">
        <label class="field__label" for="pwd">Mật khẩu</label>
        <div class="pwd">
          <input id="pwd" v-model="pwd" class="input" :type="show ? 'text' : 'password'" name="pwd" autocomplete="current-password" enterkeyhint="go" required />
          <button type="button" class="icon-btn pwd__toggle" :aria-pressed="show" :aria-label="show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'" @click="show = !show">
            <component :is="show ? EyeOff : Eye" :size="20" aria-hidden="true" />
          </button>
        </div>
      </div>

      <p v-if="error" class="notice notice--error" role="alert">
        <CircleAlert :size="18" aria-hidden="true" />{{ error }}
      </p>

      <button type="submit" class="btn btn--primary btn--block login__pill" :disabled="busy">
        <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
        {{ busy ? 'Đang đăng nhập…' : 'Đăng nhập' }}
      </button>
      <p v-if="!accounts.length" class="meta login__help">Quên mật khẩu? Liên hệ Phòng Nhân sự để được cấp lại.</p>
    </form>

    <fieldset v-if="accounts.length" class="demo">
      <legend class="demo__legend">Tài khoản thử</legend>
      <div v-for="g in demoGroups" :key="g.key" class="demo__group" role="group" :aria-labelledby="`demo-${g.key}`">
        <p :id="`demo-${g.key}`" class="demo__group-h">{{ g.label }}</p>
        <div class="group">
          <label v-for="a in g.list" :key="a.key" class="row demo__opt">
            <span class="row__body">
              <span class="row__title">{{ ROLE_NOTE[a.key]?.role }}</span>
              <span class="row__sub"><span class="demo__who">{{ a.name }}</span> · {{ ROLE_NOTE[a.key]?.does }}</span>
            </span>
            <input v-model="usr" type="radio" name="demo-account" :value="a.email" class="radio-dot" />
          </label>
        </div>
      </div>
      <p class="meta demo__note"><Info :size="14" aria-hidden="true" /> Dữ liệu giả lập. Mật khẩu nào cũng vào được.</p>
    </fieldset>
  </main>
</template>

<script>
// Mặt cắt địa tầng: các lớp đất lượn nhẹ, sinh một lần từ công thức cố định (không ngẫu nhiên) để hình giống nhau mọi lần mở.
// Lớp càng sâu càng đậm. Lỗ khoan cắm từ mặt đất xuống, vạch ngang đánh dấu chỗ chuyển lớp.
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
  // Đường cong Catmull-Rom qua các điểm mép trên, đổi sang Bézier bậc ba, rồi khép xuống đáy khung.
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
const STRATA = EDGES.map((d) => `${d}L${W} 200L0 200Z`)
const BORE_X = 292
const BORE_TICKS = LAYERS.slice(1).map((l) => +edgeY(l, BORE_X).toFixed(1))
const BORE_TOP = +edgeY(LAYERS[0], BORE_X).toFixed(1)
</script>

<style scoped>
.login {
  min-block-size: 100dvh;
  max-inline-size: 440px; margin-inline: auto;
  padding: calc(24px + var(--safe-top)) 24px calc(24px + var(--safe-bottom));
  display: flex; flex-direction: column;
  overflow-x: clip;
}
.login__logo { display: block; align-self: flex-start; block-size: 30px; inline-size: auto; position: relative; z-index: 1; }

/* Hình chiếm phần trống phía trên, tràn hai mép màn; co lại khi màn thấp hoặc khi mở form. */
.login__art {
  flex: 1 1 150px; min-block-size: 96px; max-block-size: 240px;
  margin-block: 0 12px; margin-inline: -24px;
  position: relative;
  /* Lớp sâu nhất tan dần vào nền trang ở mép dưới, để tiêu đề không bị một mảng xám chặn ngang. */
  mask-image: linear-gradient(to bottom, #000 62%, transparent);
}
.login__art svg { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
/* Bốn bậc xám trung tính, lớp sâu đậm hơn; ranh giới lớp là nét mực mảnh như bản vẽ mặt cắt.
   Không dùng đỏ thương hiệu (chỉ cho nút chính). */
.stratum:nth-child(1) { fill: var(--stratum-1); }
.stratum:nth-child(2) { fill: var(--stratum-2); }
.stratum:nth-child(3) { fill: var(--stratum-3); }
.stratum:nth-child(4) { fill: var(--stratum-4); }
.edge { fill: none; stroke: var(--stratum-edge); stroke-opacity: 0.28; stroke-width: 1; vector-effect: non-scaling-stroke; }
.edge--ground { stroke-opacity: 0.6; }
.bore line { stroke: var(--ink-block); stroke-width: 1.5; stroke-dasharray: 4 4; vector-effect: non-scaling-stroke; }
.bore circle { fill: var(--ink-block); }

.login__copy { margin-block-end: 24px; }
.login__title { font-size: var(--fs-page); font-weight: 600; letter-spacing: -0.02em; line-height: var(--lh-page); text-wrap: balance; }
.login__lead { color: var(--text-2); margin-block-start: 8px; text-wrap: pretty; }

.login__form { display: grid; gap: 16px; }
.acct {
  display: flex; align-items: center; gap: 12px;
  padding: 8px 4px 8px 12px; border-radius: var(--r-lg); background: var(--surface);
}
.acct__body { flex: 1 1 auto; min-inline-size: 0; display: grid; }
.acct__name { font-weight: 600; line-height: var(--lh-row); }
.acct__email { color: var(--text-2); font-size: var(--fs-row-sub); line-height: var(--lh-row-sub); overflow-wrap: anywhere; }
.acct__switch { flex: none; }
.login__pill { border-radius: var(--r-pill); margin-block-start: 4px; }
.login__help { padding-inline: 4px; }
.pwd { position: relative; }
.pwd .input { padding-inline-end: 52px; }
.pwd__toggle { position: absolute; inset-block-start: 2px; inset-inline-end: 2px; }

.demo { margin-block-start: 28px; }
.demo__legend { font-weight: 600; margin-block-end: 8px; padding-inline: 4px; }
.demo__group + .demo__group { margin-block-start: 16px; }
.demo__group-h { font-size: var(--fs-meta); line-height: var(--lh-meta); color: var(--text-2); padding: 0 4px 6px; }
.demo__who { color: var(--ink); font-weight: 500; white-space: nowrap; }
.demo__opt { cursor: pointer; }
.demo__opt:has(:checked) .row__title { font-weight: 600; }
.demo__note { display: flex; align-items: flex-start; gap: 6px; padding: 8px 4px 0; }
.demo__note svg { flex: none; margin-block-start: 0.2em; }
</style>
