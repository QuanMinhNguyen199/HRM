<script setup>
import { FEATURES } from '@/lib/features.js'
// Quản lý → Nhân viên → một người (Ban Giám đốc, 14/12/2026): vai trò trên app, bộ phận, người quản lý trực tiếp
// và quyền theo tính năng. Quyền mặc định đi theo vai trò; bật hoặc tắt riêng thì lưu thành ngoại lệ của người đó.
// Đổi xong bấm Lưu, xem lại danh sách thay đổi rồi mới ghi, vì mỗi công tắc là một quyền thật trên Frappe HR.
import { computed, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { ChevronDown, CircleAlert, Info, LoaderCircle } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import { api } from '@/api/index.js'
import { session, toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { initials } from '@/lib/format.js'
import { APP_ROLES, PERMS, ROLE_LABEL } from '@/lib/permissions.js'

const route = useRoute()
const router = useRouter()
const { data: e, error, loading, run } = useAsync(() => api.getEmployeeAdmin(route.params.id))

const form = reactive({ roles: [], department: '', reportsTo: '', overrides: {} })
function reset(x = e.value) {
  if (!x) return
  form.roles = [...x.roles]
  form.department = x.department
  form.reportsTo = x.reportsTo
  form.overrides = Object.fromEntries(x.perms.filter((p) => p.override != null).map((p) => [p.key, p.override]))
}
watch(e, (x) => reset(x), { immediate: true })

// Vai trò đang có hiệu lực theo form: Nhân viên luôn có; Trưởng bộ phận tự có khi có người báo cáo trực tiếp.
const effRoles = computed(() => {
  const r = new Set(['employee', ...form.roles])
  if (e.value?.hasReports) r.add('manager')
  return r
})
const byRole = (key, roles = effRoles.value) => PERMS.find((p) => p.key === key).roles.some((r) => roles.has(r))
const effective = (key) => form.overrides[key] ?? byRole(key)
const hasRoleOn = (k) => effRoles.value.has(k)

function roleLock(k) {
  const x = e.value
  if (!x.hasUser) return 'Cần tài khoản đăng nhập trước'
  if (k === 'manager' && x.hasReports) return 'Tự có vì đang có người báo cáo trực tiếp'
  if (k === 'director' && x.self && x.roles.includes('director')) return 'Không tự gỡ vai trò của chính mình'
  return ''
}
function toggleRole(k, on) {
  form.roles = on ? [...new Set([...form.roles, k])] : form.roles.filter((r) => r !== k)
}
function permLock(key) {
  if (key === 'employees.manage' && e.value.self && effective(key)) return 'Không tự tắt quyền của chính mình'
  return ''
}
function togglePerm(key, on) {
  if (on === byRole(key)) delete form.overrides[key]
  else form.overrides[key] = on
}
function permSource(key) {
  const o = form.overrides[key]
  if (o === true) return 'Bật riêng cho người này'
  if (o === false) return 'Tắt riêng cho người này'
  const from = PERMS.find((p) => p.key === key).roles.filter((r) => effRoles.value.has(r)).map((r) => ROLE_LABEL[r])
  // Không có theo vai trò thì để trống: công tắc tắt đã nói đủ, không lặp một câu trên mọi dòng.
  return from.length ? `Có theo vai trò ${from.join(', ')}` : ''
}

// ----- Thay đổi so với bản đang lưu -----
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x))
const changes = computed(() => {
  const x = e.value
  if (!x) return {}
  const c = {}
  if (!sameSet(form.roles, x.roles)) c.roles = [...form.roles]
  if (form.department !== x.department) c.department = form.department
  if (form.reportsTo !== x.reportsTo) c.reportsTo = form.reportsTo
  const ov = {}
  for (const p of x.perms) {
    // Ngoại lệ trùng với mặc định của vai trò thì bỏ, để sau này đổi vai trò quyền vẫn đi theo vai trò.
    const want = form.overrides[p.key] ?? null
    const norm = want === null || want === byRole(p.key) ? null : want
    if (norm !== (p.override ?? null)) ov[p.key] = norm
  }
  if (Object.keys(ov).length) c.overrides = ov
  return c
})
const dirty = computed(() => Object.keys(changes.value).length > 0)

// Tên người giữ trên một dòng (khoảng trắng không ngắt), để mũi tên "cũ → mới" không cắt đôi tên.
const keep = (t) => t.replace(/ /g, '\u00A0')
const nameOf = (id) => keep(id ? e.value.options.managers.find((m) => m.id === id)?.name ?? id : 'Không có')
const deptOf = (v) => e.value.options.departments.find((d) => d.value === v)?.label ?? v
// Tóm tắt cho bước xác nhận: nói bằng kết quả (thêm vai trò, bật quyền), không bằng cách lưu.
const summary = computed(() => {
  const x = e.value
  if (!x || !dirty.value) return []
  const out = []
  for (const r of APP_ROLES) {
    const was = x.roles.includes(r.key)
    const now = form.roles.includes(r.key)
    if (was !== now) out.push(`${now ? 'Thêm' : 'Bỏ'} vai trò ${r.label}`)
  }
  if ('department' in changes.value) out.push(`Bộ phận: ${deptOf(x.department) || 'chưa có'} → ${deptOf(form.department)}`)
  if ('reportsTo' in changes.value) out.push(`Trưởng bộ phận: ${nameOf(x.reportsTo)} → ${nameOf(form.reportsTo)}`)
  for (const p of x.perms) {
    const now = effective(p.key)
    const label = `${p.label.charAt(0).toLowerCase()}${p.label.slice(1)}`
    if (now !== p.effective) out.push(`${now ? 'Bật' : 'Tắt'} quyền ${label}`)
    // Quyền vẫn như cũ nhưng thành ngoại lệ (ví dụ thêm vai trò Phòng Nhân sự mà tắt riêng quyền đăng bản tin).
    else if (changes.value.overrides?.[p.key] != null) out.push(`${now ? 'Bật' : 'Tắt'} riêng quyền ${label}`)
  }
  return out
})
const directorOn = computed(() => form.roles.includes('director'))
// Quyền riêng (16/12/2026): luôn thu gọn khi mở màn, vì quyền đã đi theo vai trò; dòng phụ nói có ngoại lệ hay không.
const hasOverrides = computed(() => Object.keys(form.overrides).length > 0)

// ----- Lưu -----
const confirmSheet = ref(null)
const saving = ref(false)
const saveError = ref('')
function openConfirm() {
  saveError.value = ''
  confirmSheet.value.open()
}
async function save() {
  saving.value = true
  saveError.value = ''
  try {
    const res = await api.updateEmployeeAdmin(e.value.id, changes.value)
    e.value = res
    confirmSheet.value.close()
    if (res.self) session.me = (await api.getSession()) ?? session.me
    toast(res.self ? 'Đã lưu thay đổi' : 'Đã lưu. Người này thấy thay đổi khi mở lại app.', 'success')
  } catch (err) {
    saveError.value = err.message
  } finally {
    saving.value = false
  }
}

// ----- Rời màn khi còn thay đổi chưa lưu -----
const leaveSheet = ref(null)
let pending = null
let allowLeave = false
function askBeforeLeave(to) {
  if (allowLeave || !dirty.value) return true
  pending = to
  leaveSheet.value?.open()
  return false
}
onBeforeRouteLeave(askBeforeLeave)
onBeforeRouteUpdate((to, from) => to.params.id === from.params.id || askBeforeLeave(to)) // sang nhân viên khác
function discard() {
  allowLeave = true
  leaveSheet.value?.close()
  if (pending) router.push(pending)
}
</script>

<template>
  <AppBar :heading="false" title="Nhân viên" :back="{ name: 'manage-employees' }" />
  <main id="main" class="page" :class="{ 'page--with-action': dirty }">
    <States v-if="loading && !e" kind="loading" :rows="4" />
    <States v-else-if="error && !e" kind="error" :error="error" @retry="run" />

    <template v-else-if="e">
      <header class="head">
        <span class="avatar avatar--lg" aria-hidden="true">{{ initials(e.name) }}</span>
        <div class="head__body">
          <h1 class="head__name">{{ e.name }}</h1>
          <p class="head__job">{{ e.designation || 'Chưa có chức danh' }}</p>
          <p class="meta num">{{ [e.departmentLabel, e.id].filter(Boolean).join(' · ') }}<template v-if="e.self"> · tài khoản của bạn</template></p>
        </div>
      </header>

      <p v-if="!e.hasUser" class="notice notice--warn">
        <CircleAlert :size="18" aria-hidden="true" />
        <span>Chưa có tài khoản đăng nhập nên chưa gắn được vai trò và quyền. Nhờ quản trị Frappe tạo User trước; bộ phận và trưởng bộ phận vẫn đổi được.</span>
      </p>

      <section class="section" aria-labelledby="r-title">
        <h2 id="r-title" class="section__title">Vai trò trên app</h2>

        <div class="group">
          <div v-for="r in APP_ROLES" :key="r.key" class="row toggle">
            <label class="row__body" :for="`role-${r.key}`">
              <span class="row__title">{{ r.label }}</span>
              <span class="row__sub">{{ roleLock(r.key) || r.desc }}</span>
            </label>
            <input
              :id="`role-${r.key}`"
              type="checkbox"
              switch
              role="switch"
              class="toggle-switch"
              :checked="hasRoleOn(r.key)"
              :disabled="!!roleLock(r.key)"
              @change="toggleRole(r.key, $event.target.checked)"
            />
          </div>
        </div>
        <p v-if="directorOn" class="notice notice--info">
          <Info :size="18" aria-hidden="true" />
          <span>Ban Giám đốc không bị chấm công: không có bảng công, không nhắc chấm công, không tính đi muộn.</span>
        </p>
      </section>

      <section class="section" aria-labelledby="o-title">
        <h2 id="o-title" class="section__title">Bộ phận và trưởng bộ phận</h2>
        <div class="form-card">
          <div class="field">
            <label class="field__label" for="adm-dept">Bộ phận</label>
            <select id="adm-dept" v-model="form.department" class="select">
              <option v-if="!form.department" value="" disabled>Chọn bộ phận</option>
              <option v-for="d in e.options.departments" :key="d.value" :value="d.value">{{ d.label }}</option>
            </select>
          </div>
          <div class="field">
            <label class="field__label" for="adm-mgr">Trưởng bộ phận</label>
            <select id="adm-mgr" v-model="form.reportsTo" class="select">
              <option value="">Không có</option>
              <option v-for="m in e.options.managers" :key="m.id" :value="m.id">{{ m.name }}</option>
            </select>
          </div>
        </div>
      </section>

      <details class="section perms">
        <summary class="perms__sum">
          <span class="perms__text">
            <span class="perms__title">Quyền riêng cho người này</span>
            <span class="perms__meta">{{ hasOverrides ? `Đang bật hoặc tắt riêng ${Object.keys(form.overrides).length} quyền` : 'Đang theo vai trò' }}</span>
          </span>
          <ChevronDown :size="20" class="perms__chev" aria-hidden="true" />
        </summary>
        <div class="group">
          <div v-for="p in PERMS" :key="p.key" class="row toggle">
            <label class="row__body" :for="`perm-${p.key}`">
              <span class="row__title">{{ p.label }}</span>
              <span v-if="permLock(p.key) || permSource(p.key)" class="row__sub">{{ permLock(p.key) || permSource(p.key) }}</span>
            </label>
            <input
              :id="`perm-${p.key}`"
              type="checkbox"
              switch
              role="switch"
              class="toggle-switch"
              :checked="effective(p.key)"
              :disabled="!e.hasUser || !!permLock(p.key)"
              @change="togglePerm(p.key, $event.target.checked)"
            />
          </div>
        </div>
      </details>
    </template>
  </main>

  <div v-if="dirty" class="action-bar" v-bar-height="'--action-space'">
    <div class="btn-row">
      <button type="button" class="btn btn--secondary" @click="reset()">Hoàn tác</button>
      <button type="button" class="btn btn--primary" @click="openConfirm">Lưu thay đổi</button>
    </div>
  </div>

  <BottomSheet ref="confirmSheet" :title="`Lưu thay đổi cho ${e?.name ?? ''}?`">
    <ul class="changes">
      <li v-for="(s, i) in summary" :key="i">{{ s }}</li>
    </ul>
    <p v-if="saveError" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ saveError }}</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--secondary" :disabled="saving" @click="confirmSheet.close()">Xem lại</button>
        <button type="button" class="btn btn--primary" :disabled="saving" @click="save">
          <LoaderCircle v-if="saving" :size="18" class="spin" aria-hidden="true" />Xác nhận
        </button>
      </div>
    </template>
  </BottomSheet>

  <BottomSheet ref="leaveSheet" title="Bỏ thay đổi chưa lưu?">
    <p class="lead">Vai trò, quyền, bộ phận và trưởng bộ phận giữ như cũ.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--danger" @click="discard">Xác nhận</button>
        <button type="button" class="btn btn--secondary" autofocus @click="leaveSheet.close()">Ở lại</button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.head { display: flex; gap: 16px; align-items: center; padding: 20px; background: var(--surface); border-radius: var(--r-lg); }
.head__body { min-inline-size: 0; display: grid; gap: 2px; }
.head__name { font-size: var(--fs-entity); font-weight: 600; line-height: var(--lh-entity); }
.head__job { font-weight: 500; }
@container page (inline-size < 15em) { .head { flex-direction: column; align-items: start; } }
.notice, .after { margin-block-start: 12px; }
.hint { padding: 0 4px 10px; }
.after { padding-inline: 4px; }
.toggle { cursor: default; }
.toggle .row__body { cursor: pointer; }
.toggle:has(.toggle-switch:disabled) .row__body { cursor: default; }
.perms__sum {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  min-block-size: var(--target-size); padding: 8px 4px; margin-block-end: 8px; cursor: pointer; list-style: none;
  border-radius: var(--r-inner);
}
.perms__sum::-webkit-details-marker { display: none; }
.perms__sum:focus-visible { outline: 3px solid var(--brand-red-ui); outline-offset: 2px; }
.perms__text { display: grid; gap: 2px; min-inline-size: 0; }
.perms__title { font-size: var(--fs-section); font-weight: 600; line-height: var(--lh-section); letter-spacing: -0.01em; }
.perms__meta { font-size: var(--fs-meta); line-height: var(--lh-meta); color: var(--text-3); }
.perms__chev { flex: none; color: var(--text-2); transition: transform var(--dur) var(--ease-out); }
.perms[open] .perms__chev { transform: rotate(180deg); }
@media (prefers-reduced-motion: reduce) { .perms__chev { transition: none; } }
.changes { display: grid; gap: 8px; margin: 0; padding-inline-start: 1.25em; }
.changes li { line-height: var(--lh-secondary); }
</style>
