<script setup>
import { nextTick, ref, watch } from 'vue'
import { DoorOpen } from '@/lib/icons.js'
import { useRoute, useRouter } from 'vue-router'
import AppBar from '@/components/AppBar.vue'
import { KIND_LIST, REQUEST_KINDS } from '@/lib/requests.js'
import { attendanceTracked } from '@/stores/session.js'
import { FEATURES } from '@/lib/features.js'

const route = useRoute()
// Người không chấm công (Ban Giám đốc, 14/12/2026) chỉ còn đơn nghỉ phép; các đơn sửa công, OT, WFH
// đều ghi vào bảng công nên không áp dụng.
const ATTENDANCE_KINDS = ['wfh', 'checkin', 'ot']
const kinds = !attendanceTracked() ? KIND_LIST.filter((k) => !ATTENDANCE_KINDS.includes(k.key)) : KIND_LIST
const router = useRouter()

// Giữ lựa chọn khi tải lại bước chọn loại đơn. Mở form bằng replace để Back thoát luồng soạn.
const kind = ref(REQUEST_KINDS[route.query.loai] || (FEATURES.resignation && route.query.loai === 'resignation') ? route.query.loai : '')
const showError = ref(false)
watch(kind, (k) => {
  showError.value = false
  router.replace({ query: { ...route.query, loai: k } })
})

async function next() {
  if (!kind.value) {
    showError.value = true
    await nextTick()
    document.querySelector('.radio-dot')?.focus()
    return
  }
  if (kind.value === 'resignation') return router.replace({ name: 'resignation-new' })
  return router.replace(kind.value === 'leave' ? { name: 'leave-new' } : { name: 'request-new', params: { kind: kind.value } })
}
</script>

<template>
  <AppBar title="Tạo đơn mới" :back="{ name: 'requests' }" />
  <main id="main" class="page page--with-action">
    <form id="pick-form" novalidate @submit.prevent="next">
      <fieldset :aria-describedby="showError ? 'pick-error' : undefined">
        <legend class="section__title">Chọn loại đơn</legend>
        <div class="group">
          <label v-for="k in kinds" :key="k.key" class="row row--has-icon pick">
            <span class="row__icon" aria-hidden="true">
              <component :is="k.icon" :size="20" />
            </span>
            <span class="row__body">
              <span class="row__title">{{ k.label }}</span>
              <span v-if="k.desc" class="row__sub">{{ k.desc }}</span>
            </span>
            <input v-model="kind" type="radio" name="kind" :value="k.key" class="radio-dot" />
          </label>
        </div>
        <!-- Nghỉ việc tách nhóm riêng: luồng duyệt khác (ba bước, tới Ban Giám đốc) và không chọn nhầm cạnh Nghỉ phép.
             Đang tạm ẩn (lib/features.js). -->
        <div v-if="FEATURES.resignation" class="group pick-group">
          <label class="row row--has-icon pick">
            <span class="row__icon" aria-hidden="true"><DoorOpen :size="20" /></span>
            <span class="row__body">
              <span class="row__title">Đơn xin nghỉ việc</span>
              <span class="row__sub">Trưởng bộ phận, Phòng Nhân sự, Ban Giám đốc duyệt</span>
            </span>
            <input v-model="kind" type="radio" name="kind" value="resignation" class="radio-dot" />
          </label>
        </div>
      </fieldset>
      <p v-if="showError" id="pick-error" class="field__error pick__error" role="alert">Chọn một loại đơn</p>
    </form>
  </main>

  <div class="action-bar" v-bar-height="'--action-space'">
    <button type="submit" form="pick-form" class="btn btn--primary btn--block">Tiếp tục</button>
  </div>
</template>

<style scoped>
legend.section__title { margin-block: 8px 8px; }
.pick { cursor: pointer; }
.pick-group { margin-block-start: 16px; }
@media (hover: hover) { .pick:hover { background: var(--interactive-soft); } }
.pick:active { background: var(--interactive-hover); }
.pick:has(:checked) .row__title { font-weight: 600; }

.pick__error { margin-block-start: 12px; padding-inline: 4px; }
</style>
