<script setup>
// Đơn xin nghỉ việc (THG Resignation Request), chốt với người dùng ngày 14/12/2026.
// Duyệt ba bước: trưởng bộ phận → Phòng Nhân sự → Ban Giám đốc. Báo trước thiếu so với loại hợp đồng
// vẫn gửi được; form nói rõ trước khi gửi và đơn mang cờ để người duyệt thấy. Không ký trên app (15/12/2026): đơn trên
// app mang tính thông báo, nhân viên vẫn phải ký đơn giấy và nộp cho Phòng Nhân sự.
import { computed, nextTick, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { CircleAlert, DoorOpen, Info, LoaderCircle, RotateCcw } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import DateInput from '@/components/DateInput.vue'
import States from '@/components/States.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { useFormGuard } from '@/composables/useFormGuard.js'
import { fmtDate } from '@/lib/dates.js'
import { noticeOf, earliestLastDay, unitText, contractText } from '@/lib/resignation.js'

const router = useRouter()
const { data: opts, error: optsError, run } = useAsync(() => api.getResignationOptions())

const form = reactive({ lastDay: '', reasonCategory: '', reasonNote: '', handoverTo: '', handoverNotes: '' })
const isDirty = () => !!(form.lastDay || form.reasonCategory || form.reasonNote || form.handoverTo || form.handoverNotes)
const guard = useFormGuard('draft-resignation', form, { isDirty })

const contract = computed(() => opts.value?.contract ?? { label: '', required: null, unit: 'days' })
const ruleText = computed(() => {
  const c = contract.value
  if (!c.label) return 'Hồ sơ chưa có loại hợp đồng'
  if (c.required === 0) return 'Không cần báo trước'
  return `${c.required} ${unitText(c.unit)}`
})
const notice = computed(() => (form.lastDay && opts.value ? noticeOf(contract.value.label, opts.value.today, form.lastDay) : null))
const earliest = computed(() => (opts.value ? earliestLastDay(contract.value.label, opts.value.today) : ''))

const errors = reactive({})
const err = (k) => errors[k]
const clearErr = (k) => delete errors[k]
function validate() {
  for (const k of Object.keys(errors)) delete errors[k]
  if (!form.lastDay) errors.lastDay = 'Chọn ngày làm việc cuối.'
  else if (form.lastDay < opts.value.today) errors.lastDay = 'Chọn từ hôm nay trở đi.'
  if (!form.reasonCategory) errors.reasonCategory = 'Chọn lý do nghỉ việc.'
  if (form.reasonCategory === 'Khác' && !form.reasonNote.trim()) errors.reasonNote = 'Ghi rõ lý do khi chọn Khác.'
  return Object.keys(errors).length === 0
}

// Gửi qua một bước xác nhận: đơn nghỉ việc nặng hơn đơn nghỉ phép, và báo trước thiếu cần được nói lại một lần.
const confirmSheet = ref(null)
async function review() {
  serverError.value = ''
  if (!validate()) {
    await nextTick()
    document.querySelector('[aria-invalid="true"]')?.focus()
    return
  }
  confirmSheet.value.open()
}

const busy = ref(false)
const serverError = ref('')
async function submit() {
  busy.value = true
  try {
    const r = await api.createResignation({ ...form })
    guard.done()
    confirmSheet.value.close()
    toast(`Đã gửi đơn cho ${opts.value.approvers[0]}`, 'success')
    router.replace({ name: 'resignation', params: { id: r.id } })
  } catch (e) {
    confirmSheet.value.close()
    serverError.value = e.message
    await nextTick()
    document.getElementById('server-error')?.focus()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AppBar title="Đơn xin nghỉ việc" :back="{ name: 'request-pick' }" />
  <main id="main" class="page" :class="{ 'page--with-action': opts && !opts.active }">
    <States v-if="!opts && !optsError" kind="loading" :rows="3" />
    <States v-else-if="optsError && !opts" kind="error" :error="optsError" @retry="run" />

    <template v-else-if="opts.active">
      <States :icon="DoorOpen" title="Bạn đã có một đơn xin nghỉ việc" text="Đơn đang được xử lý hoặc đã duyệt. Muốn đổi ngày nghỉ, rút đơn cũ khi chưa duyệt xong hoặc liên hệ Phòng Nhân sự." />
      <RouterLink :to="{ name: 'resignation', params: { id: opts.active } }" class="btn btn--primary btn--block">Xem đơn đã gửi</RouterLink>
    </template>

    <form v-else id="res-form" novalidate class="stack" @submit.prevent="review">
      <p v-if="guard.restored.value" class="notice notice--info">
        <RotateCcw :size="18" aria-hidden="true" /> Đã khôi phục đơn bạn đang soạn dở.
      </p>

      <div class="form-card">
        <dl class="kv">
          <dt>Loại hợp đồng</dt>
          <dd>{{ contractText(contract.label) || 'Chưa có trên hồ sơ' }}</dd>
          <dt>Báo trước</dt>
          <dd class="num">{{ ruleText }}</dd>
        </dl>
        <div class="field">
          <label class="field__label" for="lastDay">Ngày làm việc cuối <span class="field__req" aria-hidden="true">*</span></label>
          <DateInput id="lastDay" v-model="form.lastDay" type="date" :min="opts.today" required :aria-invalid="!!err('lastDay') || undefined" aria-describedby="lastDay-note lastDay-err" @change="clearErr('lastDay')" @input="clearErr('lastDay')" />
          <span v-if="err('lastDay')" id="lastDay-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('lastDay') }}</span>
          <template v-else-if="notice && notice.given != null">
            <p v-if="notice.short" id="lastDay-note" class="notice notice--warn" role="status">
              <CircleAlert :size="18" aria-hidden="true" />
              <span>Mới báo trước {{ notice.given }}/{{ notice.required }}&nbsp;{{ unitText(notice.unit) }}. Đơn vẫn gửi được, người duyệt sẽ thấy lưu ý này. Đủ báo trước nếu làm&nbsp;đến&nbsp;<span class="num">{{ fmtDate(earliest) }}</span>.</span>
            </p>
            <span v-else-if="notice.required == null" id="lastDay-note" class="field__hint">Phòng Nhân sự sẽ kiểm tra thời hạn báo trước.</span>
            <span v-else-if="notice.required > 0" id="lastDay-note" class="field__hint num">Đủ báo trước: {{ notice.given }}/{{ notice.required }}&nbsp;{{ unitText(notice.unit) }}.</span>
          </template>
        </div>
      </div>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="reasonCategory">Lý do nghỉ việc <span class="field__req" aria-hidden="true">*</span></label>
          <select id="reasonCategory" v-model="form.reasonCategory" class="select" required :aria-invalid="!!err('reasonCategory') || undefined" aria-describedby="reasonCategory-err" @change="clearErr('reasonCategory'); clearErr('reasonNote')">
            <option value="" disabled>Chọn lý do</option>
            <option v-for="x in opts.reasons" :key="x" :value="x">{{ x }}</option>
          </select>
          <span v-if="err('reasonCategory')" id="reasonCategory-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('reasonCategory') }}</span>
        </div>
        <div class="field">
          <label class="field__label" for="reasonNote">
            {{ form.reasonCategory === 'Khác' ? 'Ghi rõ lý do' : 'Ghi chú' }}
            <span v-if="form.reasonCategory === 'Khác'" class="field__req" aria-hidden="true">*</span>
          </label>
          <textarea id="reasonNote" v-model="form.reasonNote" class="textarea" rows="3" maxlength="1000" :required="form.reasonCategory === 'Khác'" :aria-invalid="!!err('reasonNote') || undefined" aria-describedby="reasonNote-hint reasonNote-err" @input="clearErr('reasonNote')" />
          <span id="reasonNote-hint" class="field__hint">Chỉ người duyệt và Phòng Nhân sự đọc được.</span>
          <span v-if="err('reasonNote')" id="reasonNote-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />{{ err('reasonNote') }}</span>
        </div>
      </div>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="handoverTo">Người nhận bàn giao</label>
          <input id="handoverTo" v-model="form.handoverTo" class="input" type="text" autocomplete="off" maxlength="140" />
        </div>
        <div class="field">
          <label class="field__label" for="handoverNotes">Việc cần bàn giao</label>
          <textarea id="handoverNotes" v-model="form.handoverNotes" class="textarea" rows="3" maxlength="2000" aria-describedby="handoverNotes-hint" />
          <span id="handoverNotes-hint" class="field__hint">Đầu việc, tài liệu, tài khoản đang giữ.</span>
        </div>
      </div>

      <p class="notice notice--info">
        <Info :size="18" aria-hidden="true" />
        <span>Đơn trên app để báo trước cho người duyệt. Bạn vẫn cần ký đơn giấy và nộp cho Phòng Nhân sự.</span>
      </p>

      <section class="section" aria-labelledby="flow-title">
        <h2 id="flow-title" class="section__title">Người duyệt</h2>
        <ol class="group flow">
          <li v-for="(a, i) in opts.approvers" :key="a" class="flow__step">
            <span class="flow__n num" aria-hidden="true">{{ i + 1 }}</span>
            <span>{{ a }}</span>
          </li>
        </ol>
      </section>

      <p v-if="serverError" id="server-error" class="notice notice--error" role="alert" tabindex="-1">
        <CircleAlert :size="18" aria-hidden="true" />{{ serverError }}
      </p>
    </form>
  </main>

  <div v-if="opts && !opts.active" class="action-bar" v-bar-height="'--action-space'">
    <button type="submit" form="res-form" class="btn btn--primary btn--block">Gửi đơn</button>
  </div>

  <BottomSheet ref="confirmSheet" title="Gửi đơn xin nghỉ việc?">
    <template v-if="opts && form.lastDay">
      <p class="lead">Làm đến <strong class="num">{{ fmtDate(form.lastDay) }}</strong>. Đơn tới {{ opts.approvers[0] }} trước. Bạn rút được đơn khi chưa duyệt xong. Nhớ ký đơn giấy và nộp cho Phòng Nhân sự.</p>
      <p v-if="notice?.short" class="notice notice--warn confirm-warn">
        <CircleAlert :size="18" aria-hidden="true" />
        <span>Báo trước {{ notice.given }}/{{ notice.required }}&nbsp;{{ unitText(notice.unit) }}, thiếu so với hợp đồng.</span>
      </p>
    </template>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--secondary" autofocus @click="confirmSheet.close()">Xem lại</button>
        <button type="button" class="btn btn--primary" :disabled="busy" @click="submit">
          <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
          {{ busy ? 'Đang gửi…' : 'Gửi đơn' }}
        </button>
      </div>
    </template>
  </BottomSheet>

  <BottomSheet :ref="(el) => (guard.confirmSheet.value = el)" title="Bỏ đơn đang soạn?">
    <p class="lead">Nội dung bạn đã nhập sẽ bị xóa.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--danger" @click="guard.discard">Bỏ đơn</button>
        <button type="button" class="btn btn--secondary" autofocus @click="guard.keepEditing">Soạn tiếp</button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.stack { display: grid; gap: 12px; }
.kv dd { text-align: start; }
.notice { margin-block-start: 8px; }
.confirm-warn { margin-block-start: 12px; }

.flow { list-style: none; margin: 0; padding: 4px 16px; }
.flow__step { display: flex; align-items: center; gap: 12px; min-block-size: 44px; }
.flow__step + .flow__step { border-block-start: 1px solid var(--hairline); }
.flow__n {
  flex: none; inline-size: 24px; block-size: 24px; border-radius: 50%;
  display: grid; place-items: center; font-size: var(--fs-meta); font-weight: 600;
  background: var(--surface-2); color: var(--text-2);
}

</style>
