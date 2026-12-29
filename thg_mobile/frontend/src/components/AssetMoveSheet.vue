<script setup>
// Cấp hoặc thu hồi một tài sản, mở được từ danh sách và từ màn chi tiết. Tài sản đang có người giữ thì thu hồi, chưa thì cấp.
// Cấp đi hai bước: chọn người trong danh sách (chạm là chọn, gõ để lọc), rồi xem lại ngày, ghi chú và xác nhận.
import { computed, nextTick, reactive, ref } from 'vue'
import { CircleAlert, LoaderCircle } from '@/lib/icons.js'
import BottomSheet from '@/components/BottomSheet.vue'
import DateInput from '@/components/DateInput.vue'
import SearchInput from '@/components/SearchInput.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { assetIcon } from '@/lib/assets.js'
import { todayStr } from '@/lib/dates.js'
import { fold, initials } from '@/lib/format.js'

const emit = defineEmits(['done', 'close']) // done: tài sản sau khi cấp hoặc thu hồi

const sheet = ref(null)
const asset = ref(null)
const taking = ref(false)
const people = useAsync(() => api.listAssetPeople(), { immediate: false })
const person = ref(null)
const choosing = ref(false)
const q = ref('')
const form = reactive({ date: '', note: '' })
const dateError = ref('')
const sendError = ref('')
const busy = ref(false)

const found = computed(() => {
  const needle = fold(q.value.trim())
  return (people.data.value ?? []).filter((p) => !needle || fold(`${p.name} ${p.id} ${p.department}`).includes(needle))
})
const at = computed(() => person.value ?? { name: asset.value?.holder ?? '', sub: 'Đang giữ' })

function open(a) {
  asset.value = a
  taking.value = a.status === 'issued'
  person.value = null
  choosing.value = !taking.value
  q.value = ''
  Object.assign(form, { date: todayStr(), note: '' })
  dateError.value = ''
  sendError.value = ''
  if (!taking.value && !people.data.value) people.run()
  sheet.value.open()
}
defineExpose({ open })

const focus = (sel) => nextTick(() => document.querySelector(`dialog[open] ${sel}`)?.focus())
const toTop = () => nextTick(() => document.querySelector('dialog[open] .sheet__body')?.scrollTo(0, 0))
function pick(p) {
  person.value = { ...p, sub: subOf(p) }
  choosing.value = false
  sendError.value = ''
  toTop() // đang cuộn giữa danh sách thì bước xác nhận vẫn mở từ đầu
  focus('.who__change')
}
function change() {
  choosing.value = true
  focus('[aria-current="true"]')
}
const subOf = (p) => [p.id, p.department].filter(Boolean).join(' · ')

async function confirm() {
  sendError.value = ''
  dateError.value = form.date ? '' : 'Chọn ngày.'
  if (dateError.value) return focus('[aria-invalid="true"]')
  busy.value = true
  const { id, holder } = asset.value
  try {
    const next = taking.value
      ? await api.returnAsset(id, { returnedOn: form.date, note: form.note })
      : await api.issueAsset(id, { employee: person.value.id, issuedOn: form.date, note: form.note })
    toast(taking.value ? `Đã thu hồi ${id} từ ${holder}` : `Đã cấp ${id} cho ${next.holder}`, 'success')
    sheet.value.close()
    emit('done', next)
  } catch (e) {
    sendError.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <BottomSheet ref="sheet" :title="taking ? 'Thu hồi tài sản' : choosing ? 'Cấp cho ai?' : 'Cấp tài sản'" @close="emit('close')">
    <template v-if="asset">
      <div class="what">
        <span class="row__icon" aria-hidden="true"><component :is="assetIcon(asset.name)" :size="20" /></span>
        <span class="row__body">
          <span class="row__title num">{{ asset.id }}</span>
          <span class="row__sub">{{ asset.name }}</span>
        </span>
      </div>

      <div v-if="choosing" class="choose">
        <States v-if="people.loading.value && !people.data.value" kind="loading" :rows="4" />
        <States v-else-if="people.error.value && !people.data.value" kind="error" :error="people.error.value" @retry="people.run" />
        <template v-else>
          <div class="choose__q field" role="search">
            <label class="field__label" for="as-person">Tìm nhân viên</label>
            <SearchInput id="as-person" v-model="q" placeholder="Tên, mã hoặc bộ phận" autocorrect="off" spellcheck="false" />
          </div>
          <p class="visually-hidden" role="status">{{ q.trim() ? `${found.length} nhân viên khớp` : '' }}</p>
          <p v-if="!found.length" class="lead none">{{ q.trim() ? `Không có nhân viên nào khớp “${q.trim()}”.` : 'Chưa có nhân viên nào đang làm việc.' }}</p>
          <div v-else class="group">
            <button v-for="p in found" :key="p.id" type="button" class="row row--has-icon" :aria-current="p.id === person?.id || undefined" @click="pick(p)">
              <span class="avatar" aria-hidden="true">{{ initials(p.name) }}</span>
              <span class="row__body">
                <span class="row__title">{{ p.name }}</span>
                <span class="row__sub num">{{ subOf(p) }}</span>
              </span>
            </button>
          </div>
        </template>
      </div>

      <template v-else>
        <div class="group who">
          <div class="row">
            <span class="avatar" aria-hidden="true">{{ initials(at.name) }}</span>
            <span class="row__body">
              <span class="row__title">{{ at.name }}</span>
              <span class="row__sub num">{{ at.sub }}</span>
            </span>
            <button v-if="!taking" type="button" class="btn btn--secondary btn--sm who__change" :aria-label="`Đổi người nhận, đang chọn ${at.name}`" @click="change">Đổi</button>
          </div>
        </div>
        <div class="field">
          <label class="field__label" for="as-date">{{ taking ? 'Ngày thu hồi' : 'Ngày cấp' }} <span class="field__req" aria-hidden="true">*</span></label>
          <DateInput id="as-date" v-model="form.date" type="date" required :min="taking ? asset.issuedOn : undefined" :max="todayStr()"
                     :aria-invalid="!!dateError || undefined" aria-describedby="as-date-err" @input="dateError = ''" />
          <span v-if="dateError" id="as-date-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ dateError }}</span>
        </div>
        <div class="field">
          <label class="field__label" for="as-note">{{ taking ? 'Tình trạng khi nhận lại' : 'Ghi chú' }}</label>
          <textarea id="as-note" v-model="form.note" class="textarea" rows="2" maxlength="500" />
        </div>
        <p v-if="sendError" class="notice notice--error send-error" role="alert"><CircleAlert :size="18" aria-hidden="true" />{{ sendError }}</p>
      </template>
    </template>
    <template v-if="!choosing" #footer>
      <button type="button" class="btn btn--primary btn--block" :disabled="busy" @click="confirm">
        <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />{{ taking ? 'Xác nhận thu hồi' : 'Xác nhận cấp' }}
      </button>
    </template>
  </BottomSheet>
</template>

<style scoped>
.what { display: flex; align-items: center; gap: 12px; margin-block-end: 16px; overflow-wrap: anywhere; }
.what .row__icon { background: var(--surface); }
.who { margin-block-end: 16px; }
/* Chữ hệ thống phóng to: nút Đổi xuống hàng riêng thay vì đè lên bộ phận. */
.who .row { flex-wrap: wrap; }
.who .row__body { flex-basis: 8em; overflow-wrap: anywhere; }
.who__change { margin-inline-start: auto; }
/* Luôn cao hết sheet (trừ tiêu đề và tài sản, 150px), để ô tìm không nhảy xuống dưới bàn phím khi lọc còn ít người. */
.choose { min-block-size: calc(min(88dvh, 720px) - 150px); }
/* Ô tìm dính ở đầu sheet khi cuộn danh sách nhân viên. */
.choose__q { position: sticky; inset-block-start: -8px; z-index: 1; padding-block: 8px 12px; margin-block-start: -8px; background: var(--paper); }
.none { padding-block: 12px; overflow-wrap: anywhere; }
.send-error { margin-block-start: 16px; }
</style>
