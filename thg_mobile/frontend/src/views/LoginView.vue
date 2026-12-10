<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Eye, EyeOff, LoaderCircle, CircleAlert, Info } from '@/lib/icons.js'
import { api } from '@/api/index.js'
import { session } from '@/stores/session.js'
import logoUrl from '@/assets/thg-logo.png'

const route = useRoute()
const router = useRouter()
// Bản minh họa: chọn nhanh một trong ba tài khoản thử để xem phân quyền khác nhau.
const ROLE_NOTE = {
  staff: 'Nhân viên: gửi đơn, xem tin tức và tuyển dụng',
  manager: 'Trưởng bộ phận: duyệt đơn, gửi đề nghị tuyển dụng',
  hr: 'Phòng Nhân sự: duyệt đề nghị, đăng tin và bản tin',
}
const accounts = api.isDemo && api.demoAccounts ? api.demoAccounts() : []
const usr = ref(api.isDemo ? accounts.find((a) => a.key === 'manager')?.email ?? '' : '')
const pwd = ref(api.isDemo ? 'demo' : '')
const show = ref(false)
const busy = ref(false)
const error = ref('')

async function submit() {
  error.value = ''
  busy.value = true
  try {
    session.me = await api.login(usr.value.trim(), pwd.value)
    const next = typeof route.query.next === 'string' && route.query.next.startsWith('/') ? route.query.next : '/'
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
    <img :src="logoUrl" alt="THE HE GEO" class="login__logo" width="140" height="36" />
    <h1 class="login__title">Đăng nhập app nội bộ</h1>
    <p class="login__lead">Dùng tài khoản Frappe HR của bạn.</p>

    <form class="login__form" novalidate @submit.prevent="submit">
      <div class="field">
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

      <button type="submit" class="btn btn--primary btn--block" :disabled="busy">
        <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
        {{ busy ? 'Đang đăng nhập…' : 'Đăng nhập' }}
      </button>
    </form>

    <fieldset v-if="accounts.length" class="demo">
      <legend class="demo__legend">Tài khoản thử</legend>
      <div class="group">
        <label v-for="a in accounts" :key="a.key" class="row demo__opt">
          <span class="row__body">
            <span class="row__title">{{ a.name }}</span>
            <span class="row__sub">{{ ROLE_NOTE[a.key] }}</span>
          </span>
          <input v-model="usr" type="radio" name="demo-account" :value="a.email" class="radio-dot" />
        </label>
      </div>
      <p class="meta demo__note"><Info :size="14" aria-hidden="true" /> Dữ liệu giả lập. Mật khẩu nào cũng vào được.</p>
    </fieldset>
    <p v-else class="meta login__help">Quên mật khẩu? Liên hệ Phòng Nhân sự để được cấp lại.</p>
  </main>
</template>

<style scoped>
.login {
  min-block-size: 100dvh;
  max-inline-size: 420px; margin-inline: auto;
  padding: calc(48px + var(--safe-top)) 24px calc(24px + var(--safe-bottom));
  display: flex; flex-direction: column;
}
.login__logo { display: block; block-size: 36px; inline-size: auto; margin-block-end: 40px; }
.login__title { font-size: var(--fs-page); font-weight: 600; letter-spacing: -0.02em; line-height: var(--lh-page); }
.login__lead { color: var(--text-2); margin-block: 6px 28px; }
.login__form { display: grid; gap: 18px; }
.pwd { position: relative; }
.pwd .input { padding-inline-end: 52px; }
.pwd__toggle { position: absolute; inset-block-start: 2px; inset-inline-end: 2px; }
.login__help { margin-block-start: auto; padding-block-start: 12px; }
.demo { margin-block-start: 32px; }
.demo__legend { font-weight: 600; margin-block-end: 8px; padding-inline: 4px; }
.demo__opt { cursor: pointer; }
.demo__opt:has(:checked) .row__title { font-weight: 600; }
.demo__note { display: flex; align-items: center; gap: 6px; padding: 8px 4px 0; }
</style>
