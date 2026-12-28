<script setup>
// Phòng Nhân sự duyệt đơn sửa giờ vào – ra. Sheet chỉ hiện thông tin: giờ và lý do do nhân viên điền trong đơn, Phòng Nhân
// sự chỉ duyệt hoặc từ chối (người dùng chốt 28/12/2026). Server tự lấy giờ từ đơn (api.correction_times), lưu một bản ghi
// điều chỉnh, log máy giữ nguyên, và báo cho người gửi đơn.
import { computed, ref } from 'vue'
import { CircleAlert, LoaderCircle, Info } from '@/lib/icons.js'
import BottomSheet from '@/components/BottomSheet.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { fmtDateLong, relativeTime } from '@/lib/dates.js'
import { initials } from '@/lib/format.js'

const emit = defineEmits(['approved'])
const sheet = ref(null)
const row = ref(null)
const req = ref(null) // đơn đang duyệt
const busy = ref(false)
const failure = ref('')

function openForRequest(r, x) {
  row.value = r
  req.value = x
  failure.value = ''
  sheet.value.open()
}
defineExpose({ openForRequest })

const asked = computed(() => `Giờ vào ${req.value.fields.timeIn || 'giữ nguyên'} · giờ ra ${req.value.fields.timeOut || 'giữ nguyên'}`)
// Giờ sẽ được ghi: giờ trong đơn, ô nhân viên để trống thì giữ giờ đang tính.
const final = computed(() => ({
  in: req.value.fields.timeIn || row.value.in || '',
  out: req.value.fields.timeOut || row.value.out || '',
}))
// Đơn cũ có thể thiếu giờ vào mà máy cũng không có: không duyệt được, phải để nhân viên gửi lại.
const incomplete = computed(() => !!row.value && !final.value.in)

async function save() {
  if (busy.value || incomplete.value) return
  failure.value = ''
  busy.value = true
  try {
    const done = await api.decideRequest(req.value.id, 'approved', '')
    sheet.value.close()
    toast(`Đã duyệt đơn và chốt giờ cho ${row.value.employee.name}`, 'success')
    emit('approved', done)
  } catch (e) {
    failure.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <BottomSheet ref="sheet" title="Duyệt đơn và chốt giờ">
    <div v-if="row && req" class="adj">
      <div class="who">
        <span class="avatar" aria-hidden="true">{{ initials(row.employee.name) }}</span>
        <span class="who__body">
          <span class="who__name">{{ row.employee.name }}</span>
          <span class="who__sub num">{{ fmtDateLong(row.date) }}</span>
        </span>
      </div>

      <div class="box">
        <p class="box__label">Nhân viên đề nghị · đơn {{ req.id }}</p>
        <p class="box__main num">{{ asked }}</p>
        <p class="box__text">{{ req.fields.reason }}</p>
      </div>
      <div class="box box--fill">
        <p class="box__label">Yêu cầu sửa</p>
        <p class="num">Vào {{ final.in || '—' }} · Ra {{ final.out || '—' }}</p>
      </div>
      <p v-if="row.adjusted" class="notice notice--info">
        <Info :size="18" aria-hidden="true" />
        <span>Đã sửa lần trước bởi {{ row.adjusted.by }}, {{ relativeTime(row.adjusted.at) }}. Lý do: {{ row.adjusted.reason }}</span>
      </p>

      <!-- Chỉ để xem nên là danh sách nhãn – giá trị, không phải ô nhập bị khóa: bàn phím không bật lên, trình đọc màn hình
           không đọc thành ô nhập. -->
      <dl class="locked">
        <div class="field"><dt class="field__label">Giờ vào</dt><dd class="lock num">{{ final.in || '—' }}</dd></div>
        <div class="field"><dt class="field__label">Giờ ra</dt><dd class="lock num">{{ final.out || '—' }}</dd></div>
        <div class="field locked__wide"><dt class="field__label">Lý do sửa</dt><dd class="lock lock--text">{{ req.fields.reason }}</dd></div>
      </dl>

      <p v-if="incomplete" id="adj-missing" class="notice notice--error">
        <CircleAlert :size="18" aria-hidden="true" />Đơn chưa có giờ vào và máy chấm công cũng không có. Từ chối để nhân viên gửi lại đơn có đủ giờ.
      </p>
      <p v-if="failure" class="notice notice--error" role="alert"><CircleAlert :size="18" aria-hidden="true" />{{ failure }}</p>
    </div>

    <template #footer>
      <button type="button" class="btn btn--primary btn--block" :disabled="busy || incomplete" :aria-describedby="incomplete ? 'adj-missing' : undefined" @click="save">
        <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
        {{ busy ? 'Đang lưu…' : 'Xác nhận' }}
      </button>
    </template>
  </BottomSheet>
</template>

<style scoped>
.adj { display: grid; gap: 14px; }
.who { display: flex; align-items: center; gap: 12px; }
.who__body { display: grid; min-inline-size: 0; }
.who__name { font-weight: 600; line-height: var(--lh-row); overflow-wrap: break-word; }
.who__sub { color: var(--text-2); font-size: var(--fs-row-sub); line-height: var(--lh-row-sub); }
.box { display: grid; gap: 2px; padding: 12px 14px; border-radius: var(--r-md); border: 1px solid var(--hairline-strong); }
.box--fill { background: var(--surface); border-color: transparent; }
.box__label { font-size: var(--fs-meta); line-height: var(--lh-meta); color: var(--text-3); font-weight: 500; }
.box__main { font-weight: 600; }
.box__text { overflow-wrap: anywhere; }
.locked { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 12px; margin: 0; }
.locked__wide { grid-column: 1 / -1; }
.locked .field__label { color: var(--text-2); }
/* Cùng khuôn với ô nhập, nền xám và chữ phụ để thấy ngay là không sửa được. */
.lock {
  margin: 0; min-block-size: 52px; padding: 13px 16px; border-radius: var(--r-md);
  background: var(--interactive-hover); color: var(--text-2);
}
.lock--text { min-block-size: 96px; white-space: pre-wrap; overflow-wrap: anywhere; }
@media (forced-colors: active) { .lock { border: 1px solid GrayText; } }
</style>
