<script setup>
// Thêm hoặc sửa một tài sản (Phòng Nhân sự, 29/12/2026). Mã không đổi được sau khi thêm vì đã dán trên máy và nằm trong lịch sử.
import { computed, nextTick, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CircleAlert, LoaderCircle } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import States from '@/components/States.vue'
import SuggestInput from '@/components/SuggestInput.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useFormGuard } from '@/composables/useFormGuard.js'

const route = useRoute()
const router = useRouter()
const editId = route.params.id ?? null
const asset = ref(null)
const loadError = ref(null)
const form = reactive({ code: '', name: '', description: '', disabled: false })
let initial = JSON.stringify(form)
const guard = useFormGuard(`draft-asset-${editId ?? 'new'}`, form, {
  isDirty: () => JSON.stringify(form) !== initial, manual: true, restoredMessage: 'Đã khôi phục nội dung bạn đang nhập dở.',
})
async function load() {
  loadError.value = null
  try {
    if (editId) {
      asset.value = await api.getAsset(editId)
      Object.assign(form, { code: asset.value.id, name: asset.value.name, description: asset.value.description, disabled: asset.value.status === 'retired' })
    }
    initial = JSON.stringify(form)
    guard.restore()
    // Mở từ ô tìm với mã chưa có: điền sẵn mã đó, thay mã của bản nháp cũ nếu có.
    if (!editId && typeof route.query.ma === 'string') form.code = route.query.ma
  } catch (e) {
    loadError.value = e
  }
}
load()

// Gợi ý tên đã dùng để cùng một loại không bị ghi nhiều cách. Không tải được thì vẫn gõ tay như thường.
const names = ref([])
if (!editId) api.listAssets().then((l) => { names.value = l.map((x) => x.name) }, () => {})

const errors = reactive({})
const busy = ref(false)
const serverError = ref('')
async function submit() {
  serverError.value = ''
  errors.code = !editId && !form.code.trim() ? 'Nhập mã tài sản.' : ''
  errors.name = form.name.trim() ? '' : 'Nhập tên tài sản.'
  if (errors.code || errors.name) {
    await nextTick()
    document.querySelector('[aria-invalid="true"]')?.focus()
    return
  }
  busy.value = true
  try {
    const a = editId ? await api.updateAsset(editId, form) : await api.createAsset(form)
    guard.done()
    toast(editId ? 'Đã lưu thay đổi' : `Đã thêm ${a.id}`, 'success')
    router.replace({ name: 'asset', params: { id: a.id } })
  } catch (e) {
    serverError.value = e.message
    await nextTick()
    document.getElementById('server-error')?.focus()
  } finally {
    busy.value = false
  }
}
const back = computed(() => (editId ? { name: 'asset', params: { id: editId } } : { name: 'manage-assets' }))
</script>

<template>
  <AppBar :title="editId ? 'Sửa tài sản' : 'Thêm tài sản'" :back="back" />
  <main id="main" class="page page--with-action">
    <States v-if="editId && !asset && !loadError" kind="loading" :rows="3" />
    <States v-else-if="loadError" kind="error" :error="loadError" @retry="load" />
    <form v-else id="asset-form" novalidate class="stack" @submit.prevent="submit">
      <div class="form-card">
        <div v-if="!editId" class="field">
          <label class="field__label" for="code">Mã tài sản <span class="field__req" aria-hidden="true">*</span></label>
          <input id="code" v-model="form.code" class="input num" maxlength="140" required autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false"
                 enterkeyhint="next" :aria-invalid="!!errors.code || undefined" :aria-describedby="errors.code ? 'code-err' : undefined" @input="errors.code = ''" />
          <span v-if="errors.code" id="code-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ errors.code }}</span>
        </div>
        <dl v-else class="kv">
          <div class="kv__row"><dt>Mã tài sản</dt><dd class="num code">{{ form.code }}</dd></div>
        </dl>
        <div class="field">
          <label class="field__label" for="name">Tên tài sản <span class="field__req" aria-hidden="true">*</span></label>
          <SuggestInput id="name" v-model="form.name" :options="names" group-label="Tên đã dùng" :max="4" :invalid="!!errors.name" :describedby="errors.name ? 'name-err' : undefined" @input="errors.name = ''" @pick="errors.name = ''" />
          <span v-if="errors.name" id="name-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ errors.name }}</span>
        </div>
        <div class="field">
          <label class="field__label" for="description">Mô tả</label>
          <textarea id="description" v-model="form.description" class="textarea" rows="3" />
        </div>
      </div>

      <div v-if="editId" class="group">
        <div class="row">
          <label class="row__body" for="retired">
            <span class="row__title">Ngừng dùng</span>
            <span v-if="asset.holder" id="retired-sub" class="row__sub">{{ asset.holder }} đang giữ. Thu hồi trước khi ngừng dùng.</span>
          </label>
          <input id="retired" v-model="form.disabled" type="checkbox" switch role="switch" class="toggle-switch" :disabled="!!asset.holder" :aria-describedby="asset.holder ? 'retired-sub' : undefined" />
        </div>
      </div>

      <p v-if="serverError" id="server-error" class="notice notice--error" role="alert" tabindex="-1">
        <CircleAlert :size="18" aria-hidden="true" />{{ serverError }}
      </p>
    </form>
  </main>

  <div v-if="!editId || asset" class="action-bar" v-bar-height="'--action-space'">
    <button type="submit" form="asset-form" class="btn btn--primary btn--block" :disabled="busy">
      <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />{{ busy ? 'Đang lưu…' : editId ? 'Lưu thay đổi' : 'Thêm tài sản' }}
    </button>
  </div>

  <BottomSheet :ref="(el) => (guard.confirmSheet.value = el)" title="Bỏ nội dung đang nhập?" @close="guard.keepEditing">
    <p class="lead">Nội dung vừa nhập sẽ không được lưu.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--danger" @click="guard.discard">Xác nhận</button>
        <button type="button" class="btn btn--secondary" autofocus @click="guard.keepEditing">Nhập tiếp</button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.stack { display: grid; gap: 12px; }
.code { overflow-wrap: anywhere; }
</style>
