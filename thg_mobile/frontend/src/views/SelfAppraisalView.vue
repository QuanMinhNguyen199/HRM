<script setup>
import { computed, reactive, ref, nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'
import { LoaderCircle, CircleAlert } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StarRating from '@/components/StarRating.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { weightedScore } from '@/data/appraisal.js'
import { fmtScore } from '@/lib/format.js'

const router = useRouter()
const { data, error, loading, run } = useAsync(() => api.getAppraisal())
const ratings = reactive({})
const reflection = ref('')
const submitted = ref(false)
const busy = ref(false)
const serverError = ref('')

watch(data, (d) => {
  if (!d) return
  Object.assign(ratings, d.mine.selfRatings ?? {})
  reflection.value = d.mine.selfReflection ?? ''
}, { immediate: true })

const criteria = computed(() => data.value?.mine.template.criteria ?? [])
const missing = computed(() => criteria.value.filter((c) => !ratings[c.title]))
const score = computed(() => weightedScore(criteria.value, ratings))
const locked = computed(() => data.value?.mine.status !== 'open')

async function save() {
  submitted.value = true
  serverError.value = ''
  if (missing.value.length) {
    await nextTick()
    document.querySelector('.rating[aria-invalid="true"] input')?.focus()
    return
  }
  busy.value = true
  try {
    await api.saveSelfAppraisal({ ...ratings }, reflection.value.trim())
    toast('Đã lưu tự đánh giá', 'success')
    router.replace({ name: 'appraisal' })
  } catch (e) {
    serverError.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AppBar :heading="false" title="Tự đánh giá" :back="{ name: 'appraisal' }" />
  <main id="main" class="page" :class="{ 'page--with-action': data && !locked }">
    <States v-if="loading && !data" kind="loading" :rows="3" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />

    <form v-else-if="data" id="self-form" novalidate class="stack" @submit.prevent="save">
      <header class="intro">
        <h1 class="intro__title">{{ data.mine.cycle }}</h1>
        <p class="lead">Chấm từng tiêu chí theo thang 1–5. Trọng số do kỳ đánh giá quy định.</p>
      </header>

      <p v-if="locked" class="notice notice--info">Kỳ đánh giá đã khóa, bạn chỉ xem được.</p>

      <fieldset class="form-card" :disabled="locked">
        <legend class="card-legend">Tiêu chí</legend>
        <StarRating
          v-for="c in criteria"
          :key="c.title"
          v-model="ratings[c.title]"
          :label="c.title"
          :weight="c.weight"
          :invalid="submitted && !ratings[c.title]"
        />
        <p class="meta num" aria-live="polite">Điểm tự đánh giá: <strong>{{ fmtScore(score) }}/5</strong></p>
      </fieldset>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="reflection">Tự nhận xét</label>
          <textarea id="reflection" v-model="reflection" class="textarea" rows="5" maxlength="2000" :disabled="locked" aria-describedby="reflection-help" />
          <span id="reflection-help" class="field__hint">Kết quả nổi bật, khó khăn và điều bạn muốn cải thiện trong kỳ tới.</span>
        </div>
      </div>

      <p v-if="submitted && missing.length" class="notice notice--error" role="alert">
        <CircleAlert :size="18" aria-hidden="true" />Còn {{ missing.length }} tiêu chí chưa chấm.
      </p>
      <p v-if="serverError" class="notice notice--error" role="alert"><CircleAlert :size="18" aria-hidden="true" />{{ serverError }}</p>
    </form>
  </main>

  <div v-if="data && !locked" class="action-bar" v-bar-height="'--action-space'">
    <button type="submit" form="self-form" class="btn btn--primary btn--block" :disabled="busy">
      <LoaderCircle v-if="busy" :size="18" class="spin" aria-hidden="true" />
      {{ busy ? 'Đang lưu…' : 'Lưu tự đánh giá' }}
    </button>
  </div>
</template>

<style scoped>
.stack { display: grid; gap: 12px; }
.intro { padding: 4px 4px 0; }
.intro__title { font-size: var(--fs-entity); font-weight: 600; text-wrap: balance; margin-block-end: 4px; line-height: var(--lh-entity); }
.card-legend { font-weight: 600; padding: 0; margin-block-end: 4px; }
fieldset.form-card { display: grid; gap: 14px; }
</style>
