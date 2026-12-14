<script setup>
// Trưởng bộ phận gửi đề nghị tuyển dụng (Job Requisition trong Frappe HR) cho Phòng Nhân sự duyệt.
import { computed, nextTick, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { CircleAlert, LoaderCircle, RotateCcw } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import DateInput from '@/components/DateInput.vue'
import States from '@/components/States.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import { api } from '@/api/index.js'
import { session, toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { useFormGuard } from '@/composables/useFormGuard.js'

const router = useRouter()
const { data: opts, error: optsError, run } = useAsync(() => api.getJobFormOptions())

const form = reactive({ designation: '', positions: 1, expectedBy: '', reason: '', description: '', compensation: '' })
const isDirty = () => !!(form.designation || form.reason || form.description || form.compensation || form.expectedBy)
const guard = useFormGuard('draft-requisition', form, { isDirty })

// Lương nhập bằng bàn phím số, hiện dấu chấm phân cách hàng nghìn; lưu chữ số thuần để gửi lên
// trường expected_compensation (kiểu số) của Job Requisition.
const salaryText = computed({
  get: () => (form.compensation ? Number(form.compensation).toLocaleString('vi-VN') : ''),
  set: (v) => { form.compensation = v.replace(/\D/g, '').replace(/^0+/, '').slice(0, 12) },
})

const errors = reactive({})
const err = (k) => errors[k]
const clearErr = (k) => delete errors[k]
function validate() {
  for (const k of Object.keys(errors)) delete errors[k]
  if (!form.designation) errors.designation = 'Chọn vị trí cần tuyển.'
  if (!(Number(form.positions) >= 1)) errors.positions = 'Số lượng phải từ 1 trở lên.'
  if (!form.reason.trim()) errors.reason = 'Viết ngắn gọn vì sao cần thêm người.'
  return Object.keys(errors).length === 0
}

const busy = ref(false)
const serverError = ref('')
async function submit() {
  serverError.value = ''
  if (!validate()) {
    await nextTick()
    document.querySelector('[aria-invalid="true"]')?.focus()
    return
  }
  busy.value = true
  try {
    const r = await api.createRequisition({ ...form })
    guard.done()
    toast('Đã gửi đề nghị cho Phòng Nhân sự', 'success')
    router.replace({ name: 'requisition', params: { id: r.id } })
  } catch (e) {
    serverError.value = e.message
    await nextTick()
    document.getElementById('server-error')?.focus()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AppBar title="Đề nghị tuyển dụng" :back="{ name: 'manage-hiring' }" />
  <main id="main" class="page page--with-action">
    <States v-if="!opts && !optsError" kind="loading" :rows="3" />
    <States v-else-if="optsError && !opts" kind="error" :error="optsError" @retry="run" />

    <form v-else id="req-form" novalidate class="stack" @submit.prevent="submit">
      <p v-if="guard.restored.value" class="notice notice--info">
        <RotateCcw :size="18" aria-hidden="true" /> Đã khôi phục đề nghị bạn đang soạn dở.
      </p>

      <div class="form-card">
        <dl class="kv">
          <dt>Bộ phận</dt>
          <dd>{{ session.me?.department }}</dd>
        </dl>
        <div class="field">
          <label class="field__label" for="designation">Vị trí cần tuyển <span class="field__req" aria-hidden="true">*</span></label>
          <select id="designation" v-model="form.designation" class="select" required :aria-invalid="!!err('designation') || undefined" aria-describedby="designation-hint designation-err" @change="clearErr('designation')">
            <option value="" disabled>Chọn vị trí</option>
            <option v-for="d in opts.designations" :key="d" :value="d">{{ d }}</option>
          </select>
          <span id="designation-hint" class="field__hint">Không thấy vị trí cần tuyển? Liên hệ Phòng Nhân sự để thêm chức danh.</span>
          <span v-if="err('designation')" id="designation-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('designation') }}</span>
        </div>
        <div class="field-row">
          <div class="field">
            <label class="field__label" for="positions">Số lượng <span class="field__req" aria-hidden="true">*</span></label>
            <input id="positions" v-model="form.positions" class="input num" type="number" inputmode="numeric" min="1" required :aria-invalid="!!err('positions') || undefined" aria-describedby="positions-err" @input="clearErr('positions')" />
          </div>
          <div class="field">
            <label class="field__label" for="expectedBy">Cần người trước</label>
            <DateInput id="expectedBy" v-model="form.expectedBy" type="date" />
          </div>
        </div>
        <span v-if="err('positions')" id="positions-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('positions') }}</span>
      </div>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="reason">Lý do cần tuyển <span class="field__req" aria-hidden="true">*</span></label>
          <textarea id="reason" v-model="form.reason" class="textarea" rows="3" required :aria-invalid="!!err('reason') || undefined" aria-describedby="reason-hint reason-err" @input="clearErr('reason')" />
          <span id="reason-hint" class="field__hint">Ví dụ: thay người nghỉ việc, dự án mới, khối lượng việc tăng.</span>
          <span v-if="err('reason')" id="reason-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('reason') }}</span>
        </div>
        <div class="field">
          <label class="field__label" for="description">Yêu cầu chính</label>
          <textarea id="description" v-model="form.description" class="textarea" rows="3" aria-describedby="description-hint" />
          <span id="description-hint" class="field__hint">Kỹ năng và kinh nghiệm cần có. Phòng Nhân sự dùng phần này để viết tin tuyển dụng.</span>
        </div>
        <div class="field">
          <label class="field__label" for="compensation">Mức lương dự kiến</label>
          <div class="affix">
            <input id="compensation" v-model="salaryText" class="input num affix__input" type="text" inputmode="numeric" autocomplete="off" enterkeyhint="done" aria-describedby="compensation-hint" />
            <span class="affix__unit" aria-hidden="true">đ/tháng</span>
          </div>
          <!-- Đơn vị "đ/tháng" hiện cạnh ô nhưng ẩn với trình đọc màn hình, nên câu mô tả vẫn đọc đủ đơn vị. -->
          <span id="compensation-hint" class="field__hint">Có thể để trống.<span class="visually-hidden"> Đơn vị: đồng mỗi tháng.</span></span>
        </div>
      </div>

      <p v-if="serverError" id="server-error" class="notice notice--error" role="alert" tabindex="-1">
        <CircleAlert :size="18" aria-hidden="true" />{{ serverError }}
      </p>
    </form>
  </main>

  <div v-if="opts" class="action-bar" v-bar-height="'--action-space'">
    <button type="submit" form="req-form" class="btn btn--primary btn--block" :disabled="busy">
      <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
      {{ busy ? 'Đang gửi…' : 'Gửi đề nghị' }}
    </button>
  </div>

  <BottomSheet :ref="(el) => (guard.confirmSheet.value = el)" title="Bỏ đề nghị đang soạn?">
    <p class="lead">Nội dung bạn đã nhập sẽ bị xóa.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--danger" @click="guard.discard">Bỏ đề nghị</button>
        <button type="button" class="btn btn--secondary" autofocus @click="guard.keepEditing">Soạn tiếp</button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.stack { display: grid; gap: 12px; }
.kv dd { text-align: start; }
.affix { position: relative; }
.affix__input { padding-inline-end: 84px; }
.affix__unit { position: absolute; inset-inline-end: 14px; inset-block-start: 50%; translate: 0 -50%; color: var(--text-3); pointer-events: none; }
</style>
