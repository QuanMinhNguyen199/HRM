<script setup>
import { nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppBar from '@/components/AppBar.vue'
import { KIND_LIST, REQUEST_KINDS } from '@/lib/requests.js'

const route = useRoute()
const router = useRouter()

// Giữ lựa chọn trong URL: quay lại từ form thì loại đơn vừa chọn vẫn được tích.
const kind = ref(REQUEST_KINDS[route.query.loai] ? route.query.loai : '')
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
  router.push(kind.value === 'leave' ? { name: 'leave-new' } : { name: 'request-new', params: { kind: kind.value } })
}
</script>

<template>
  <AppBar title="Tạo đơn mới" :back="{ name: 'requests' }" />
  <main id="main" class="page page--with-action">
    <form id="pick-form" novalidate @submit.prevent="next">
      <fieldset :aria-describedby="showError ? 'pick-error' : undefined">
        <legend class="section__title">Chọn loại đơn</legend>
        <div class="group">
          <label v-for="k in KIND_LIST" :key="k.key" class="row row--has-icon pick">
            <span class="row__icon" aria-hidden="true">
              <component :is="k.icon" :size="20" />
            </span>
            <span class="row__body">
              <span class="row__title">{{ k.label }}</span>
              <span class="row__sub">{{ k.desc }}</span>
            </span>
            <input v-model="kind" type="radio" name="kind" :value="k.key" class="radio-dot" />
          </label>
        </div>
      </fieldset>
      <p v-if="showError" id="pick-error" class="field__error pick__error" role="alert">Chọn một loại đơn để tiếp tục</p>
    </form>
  </main>

  <div class="action-bar" v-bar-height="'--action-space'">
    <button type="submit" form="pick-form" class="btn btn--primary btn--block">Tiếp tục</button>
  </div>
</template>

<style scoped>
legend.section__title { margin-block: 8px 8px; }
.pick { cursor: pointer; }
@media (hover: hover) { .pick:hover { background: var(--interactive-hover); } }
.pick:active { background: var(--interactive-pressed); }
.pick:has(:checked) .row__title { font-weight: 600; }

.pick__error { margin-block-start: 12px; padding-inline: 4px; }
</style>
