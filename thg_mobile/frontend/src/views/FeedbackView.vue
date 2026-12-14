<script setup>
// Phiếu nhận xét (Employee Performance Feedback) cho một nhân viên.
import { computed, reactive, ref, nextTick, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { LoaderCircle, CircleAlert, RotateCcw } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StarRating from '@/components/StarRating.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import { api } from '@/api/index.js'
import { toast, session } from '@/stores/session.js'
import { useFormGuard } from '@/composables/useFormGuard.js'
import { useAsync } from '@/composables/useAsync.js'
import { weightedScore, sameWeight } from '@/data/appraisal.js'
import { fmtDate, relativeTime } from '@/lib/dates.js'
import { fmtScore, initials } from '@/lib/format.js'

const route = useRoute()
const router = useRouter()
const { data: t, error, loading, run } = useAsync(() => api.getFeedbackTask(route.params.id))
// Phần đang soạn giữ theo tài khoản và phiếu (useFormGuard, sessionStorage, xóa khi đăng xuất).
const form = reactive({ ratings: {}, comment: '' })
const submitted = ref(false)
const busy = ref(false)
const serverError = ref('')

const done = computed(() => t.value?.status === 'submitted')
const criteria = computed(() => t.value?.template.criteria ?? [])
const shown = computed(() => (done.value ? t.value.ratings : form.ratings))
const missing = computed(() => criteria.value.filter((c) => !form.ratings[c.title]))

const isDirty = () => !done.value && (Object.values(form.ratings).some(Boolean) || !!form.comment.trim())
const guard = useFormGuard(() => (t.value && session.me?.id ? `fb-${session.me.id}-${t.value.id}` : ''), form, { isDirty, manual: true })
watch(t, (v) => { if (v && v.status !== 'submitted') guard.restore() }, { immediate: true })
const evenWeight = computed(() => sameWeight(criteria.value))
const score = computed(() => weightedScore(criteria.value, shown.value))

async function submit() {
  submitted.value = true
  serverError.value = ''
  if (missing.value.length || !form.comment.trim()) {
    await nextTick()
    ;(document.querySelector('.rating[aria-invalid="true"] input') ?? document.getElementById('comment'))?.focus()
    return
  }
  busy.value = true
  try {
    await api.submitFeedback(t.value.id, { ...form.ratings }, form.comment.trim())
    guard.done()
    toast('Đã gửi nhận xét', 'success')
    // Quay lại đúng nơi đã mở phiếu (Đánh giá của mình, hay Quản lý → Đánh giá của nhóm).
    if (window.history.state?.back) router.back()
    else router.replace({ name: 'appraisal' })
  } catch (e) {
    serverError.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AppBar title="Phiếu nhận xét" :back="{ name: 'appraisal' }" />
  <main id="main" class="page" :class="{ 'page--with-action': t && !done }">
    <States v-if="loading && !t" kind="loading" :rows="3" />
    <States v-else-if="error && !t" kind="error" :error="error" @retry="run" />

    <form v-else-if="t" id="fb-form" novalidate class="stack" @submit.prevent="submit">
      <div class="group">
        <div class="row row--has-icon">
          <span class="avatar" aria-hidden="true">{{ initials(t.employee.name) }}</span>
          <span class="row__body">
            <span class="row__title">{{ t.employee.name }}</span>
            <span class="row__sub">{{ t.employee.designation }} · {{ t.employee.department }}</span>
          </span>
        </div>
      </div>
      <p class="meta intro">
        {{ t.cycle }} ·
        <span class="num nowrap">{{ done ? `Đã gửi ${relativeTime(t.submittedAt)}` : `Hạn ${fmtDate(t.dueDate)}` }}</span>
      </p>

      <p v-if="guard.restored.value && !done" class="notice notice--info">
        <RotateCcw :size="18" aria-hidden="true" /> Đã mở lại phần bạn soạn dở, chưa gửi.
      </p>

      <details v-if="t.template.kras?.length" class="group kras">
        <summary class="kras__sum">Mục tiêu (KRA) của kỳ <span class="meta num">{{ t.template.kras.length }} mục, xem trọng số</span></summary>
        <ol class="kras__list">
          <li v-for="k in t.template.kras" :key="k.title">
            <p class="kras__title">{{ k.title }} <span class="num meta">{{ k.weight }}%</span></p>
            <p v-if="k.description" class="meta">{{ k.description }}</p>
          </li>
        </ol>
      </details>

      <fieldset class="form-card" :disabled="done">
        <legend class="card-legend">Tiêu chí<span v-if="evenWeight != null" class="meta num legend-meta">Mỗi tiêu chí {{ evenWeight }}%</span></legend>
        <template v-if="done">
          <dl class="kv">
            <template v-for="c in criteria" :key="c.title">
              <dt>{{ c.title }}</dt>
              <dd class="num">{{ t.ratings[c.title] }}/5</dd>
            </template>
          </dl>
        </template>
        <template v-else>
          <StarRating
            v-for="c in criteria"
            :key="c.title"
            v-model="form.ratings[c.title]"
            :label="c.title"
            :weight="evenWeight == null ? c.weight : null"
            :invalid="submitted && !form.ratings[c.title]"
          />
        </template>
        <p class="meta num" aria-live="polite">
          Điểm trung bình có trọng số: <strong>{{ fmtScore(score) }}/5</strong>
          <template v-if="!done"> · đã chấm {{ criteria.length - missing.length }}/{{ criteria.length }}</template>
        </p>
      </fieldset>

      <div class="form-card">
        <div v-if="done" class="field">
          <span class="field__label">Nhận xét</span>
          <p class="pre">{{ t.comment }}</p>
        </div>
        <div v-else class="field">
          <label class="field__label" for="comment">Nhận xét <span class="field__req" aria-hidden="true">*</span></label>
          <textarea id="comment" v-model="form.comment" class="textarea" rows="5" maxlength="2000" required :aria-invalid="(submitted && !form.comment.trim()) || undefined" aria-describedby="comment-help comment-err" />
          <span id="comment-help" class="field__hint">Nêu ví dụ cụ thể. Người được nhận xét đọc được nội dung này nhưng không thấy tên bạn.</span>
          <span v-if="submitted && !form.comment.trim()" id="comment-err" class="field__error"><CircleAlert :size="16" aria-hidden="true" />Nhập nhận xét bằng chữ.</span>
        </div>
      </div>

      <p v-if="submitted && missing.length" class="notice notice--error" role="alert">
        <CircleAlert :size="18" aria-hidden="true" />Còn {{ missing.length }} tiêu chí chưa chấm.
      </p>
      <p v-if="serverError" class="notice notice--error" role="alert"><CircleAlert :size="18" aria-hidden="true" />{{ serverError }}</p>
    </form>
  </main>

  <div v-if="t && !done" class="action-bar" v-bar-height="'--action-space'">
    <button type="submit" form="fb-form" class="btn btn--primary btn--block" :disabled="busy">
      <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
      {{ busy ? 'Đang gửi…' : 'Gửi nhận xét' }}
    </button>
  </div>

  <BottomSheet :ref="(el) => (guard.confirmSheet.value = el)" title="Bỏ phần đang soạn?">
    <p class="lead">Bạn chưa gửi nhận xét. Rời màn bây giờ thì phần vừa chấm và viết sẽ mất.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--danger" @click="guard.discard">Bỏ phần đang soạn</button>
        <button type="button" class="btn btn--secondary" autofocus @click="guard.keepEditing">Soạn tiếp</button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.stack { display: grid; gap: 12px; }
.intro { padding-inline: 4px; }
.card-legend { font-weight: 600; padding: 0; margin-block-end: 4px; }
.legend-meta { display: block; font-weight: 400; }
fieldset.form-card { display: grid; gap: 14px; }
.kv { padding: 0; grid-template-columns: 1fr auto; } /* điểm ngắn (4/5): nhường chỗ cho tên tiêu chí dài */
.kv > dt:first-of-type, .kv > dd:first-of-type { padding-block-start: 0; } /* khoảng cách dưới tiêu đề "Tiêu chí" đã có gap của khung */
.kv dd { padding-inline-start: 16px; }
.pre { white-space: pre-wrap; line-height: var(--lh-body); }
.kras__sum { padding: 14px 16px; font-weight: 600; cursor: pointer; min-block-size: 48px; }
.kras__sum .meta { display: block; font-weight: 400; padding-inline-start: 1.1em; }
.kras__list { margin: 0; padding: 0 16px 14px 36px; display: grid; gap: 10px; }
.kras__title { font-weight: 500; }
</style>
