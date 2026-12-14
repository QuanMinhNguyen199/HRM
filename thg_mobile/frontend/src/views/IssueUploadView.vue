<script setup>
// Phòng Nhân sự tải PDF bản tin lên. App tách thành từng bài rồi cho xem trước: sửa tên, bỏ mục không phải bài,
// đọc thử từng bài, sau đó mới xác nhận đăng. PDF chỉ dùng cho bản tin; tin tuyển dụng nhập bằng form (JobEditView).
import { computed, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { FileUp, Check, LoaderCircle, CircleAlert, Circle, ImageOff } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import { api } from '@/api/index.js'
import { toast } from '@/stores/session.js'
import { fmtDate, todayStr } from '@/lib/dates.js'

const file = ref(null)
const title = ref('')
const phase = ref('idle') // idle | working | preview | published | error
const stage = ref('')
const seen = ref([])
const err = ref('')
const draft = ref(null)
const result = ref(null)
const dragging = ref(false)
const excluded = ref(new Set())

const STAGES = [
  { key: 'uploading', label: 'Tải file lên' },
  { key: 'reading', label: 'Đọc chữ trong PDF' },
  { key: 'rendering', label: 'Bản scan: chuyển từng trang thành ảnh', optional: true },
  { key: 'structuring', label: 'Tách thành từng bài' },
]
const visibleStages = computed(() => STAGES.filter((s) => !s.optional || seen.value.includes(s.key)))
function stageState(key) {
  const order = visibleStages.value.map((s) => s.key)
  const cur = order.indexOf(stage.value)
  const i = order.indexOf(key)
  if (i < cur) return 'done'
  if (i === cur) return phase.value === 'error' ? 'error' : 'active'
  return 'todo'
}

function pick(f) {
  if (!f) return
  file.value = f
  start()
}
function onChange(e) { pick(e.target.files?.[0]); e.target.value = '' }
function onDrop(e) { dragging.value = false; pick(e.dataTransfer?.files?.[0]) }

async function start() {
  phase.value = 'working'
  err.value = ''
  seen.value = []
  stage.value = 'uploading'
  try {
    draft.value = await api.uploadIssuePdf(file.value, {
      title: title.value,
      onStage: (s) => { stage.value = s; seen.value = [...seen.value, s] },
    })
    title.value = draft.value.title
    excluded.value = new Set()
    phase.value = 'preview'
  } catch (e) {
    err.value = e.message
    phase.value = 'error'
  }
}

// ----- Xem trước -----
const chosen = computed(() => draft.value?.articles.filter((a) => !excluded.value.has(a.id)) ?? [])
function toggle(id, on) {
  const next = new Set(excluded.value)
  on ? next.delete(id) : next.add(id)
  excluded.value = next
}
const previewError = ref('')
const confirmSheet = ref(null)
function askPublish() {
  previewError.value = ''
  if (!title.value.trim()) {
    previewError.value = 'Đặt tên cho bản tin.'
    document.getElementById('preview-title')?.focus()
    return
  }
  if (draft.value.parse === 'text' && !chosen.value.length) {
    previewError.value = 'Chọn ít nhất một bài để đăng.'
    return
  }
  confirmSheet.value.open()
}
const publishing = ref(false)
async function publish() {
  publishing.value = true
  try {
    result.value = await api.publishIssue(draft.value.id, { title: title.value, exclude: [...excluded.value] })
    confirmSheet.value.close()
    draft.value = null
    phase.value = 'published'
    toast('Đã đăng bản tin', 'success')
  } catch (e) {
    confirmSheet.value.close()
    previewError.value = e.message
  } finally {
    publishing.value = false
  }
}

async function reset() {
  if (draft.value) await api.discardIssue(draft.value.id).catch(() => {})
  phase.value = 'idle'
  file.value = null
  draft.value = null
  result.value = null
  title.value = ''
  err.value = ''
  previewError.value = ''
}
// Rời màn khi đang xem trước: bản nháp chưa đăng nên xóa luôn, không để lại rác trên server.
onBeforeRouteLeave(() => {
  if (draft.value) api.discardIssue(draft.value.id).catch(() => {})
})

const sizeLabel = computed(() => (file.value ? `${(file.value.size / 1024 / 1024).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB` : ''))
const pagesShown = computed(() => (draft.value?.pages ?? []).slice(0, 3))
</script>

<template>
  <AppBar :title="phase === 'preview' ? 'Xem trước bản tin' : 'Đăng bản tin'" :back="{ name: 'news' }" />
  <main id="main" class="page" :class="{ 'page--with-action': phase === 'preview' }">
    <template v-if="phase === 'idle'">
      <p class="lead intro">App đọc file PDF và tách từng mục thành một bài. Bạn xem trước, chọn bài rồi mới đăng. Nhân viên đọc trong app, không phải tải file.</p>
      <div class="form-card">
        <div class="field">
          <label class="field__label" for="issue-title">Tên bản tin</label>
          <input id="issue-title" v-model="title" class="input" :placeholder="`Bản tin ngày ${fmtDate(todayStr())}`" aria-describedby="issue-title-hint" />
          <span id="issue-title-hint" class="field__hint">Để trống thì app lấy tiêu đề lớn nhất trong PDF. Sửa được ở bước xem trước.</span>
        </div>
        <label
          class="drop"
          :class="{ 'is-drag': dragging }"
          @dragover.prevent="dragging = true"
          @dragleave="dragging = false"
          @drop.prevent="onDrop"
        >
          <FileUp :size="28" aria-hidden="true" />
          <span class="drop__title">Chọn file PDF</span>
          <span class="meta">Tối đa 20 MB. Bản scan vẫn đăng được nhưng hiện dạng ảnh trang.</span>
          <input type="file" accept="application/pdf,.pdf" class="visually-hidden" @change="onChange" />
        </label>
      </div>
    </template>

    <section v-else-if="phase === 'working' || phase === 'error'" class="progress" aria-live="polite" aria-labelledby="prog-h">
      <p class="file"><span class="file__name">{{ file?.name }}</span> <span class="meta num">{{ sizeLabel }}</span></p>
      <h2 id="prog-h" class="visually-hidden">Tiến trình xử lý</h2>
      <ol class="steps">
        <li v-for="s in visibleStages" :key="s.key" class="step" :class="`step--${stageState(s.key)}`">
          <span class="step__icon" aria-hidden="true">
            <Check v-if="stageState(s.key) === 'done'" :size="14" weight="bold" />
            <LoaderCircle v-else-if="stageState(s.key) === 'active'" :size="14" weight="bold" class="spin" />
            <CircleAlert v-else-if="stageState(s.key) === 'error'" :size="14" weight="bold" />
            <Circle v-else :size="8" weight="fill" />
          </span>
          <span>{{ s.label }}<span class="visually-hidden"> – {{ { done: 'xong', active: 'đang chạy', error: 'lỗi', todo: 'chưa chạy' }[stageState(s.key)] }}</span></span>
        </li>
      </ol>
      <template v-if="phase === 'error'">
        <p class="notice notice--error" role="alert"><CircleAlert :size="18" aria-hidden="true" />{{ err }}</p>
        <div class="btn-row">
          <button type="button" class="btn btn--secondary" @click="reset">Chọn file khác</button>
          <button type="button" class="btn btn--primary" @click="start">Thử lại</button>
        </div>
      </template>
    </section>

    <template v-else-if="phase === 'preview' && draft">
      <p class="notice notice--info preview-note" role="status">
        Bản tin chưa đăng. Kiểm tra tên và các bài bên dưới, rồi bấm Đăng bản tin.
      </p>

      <div class="form-card">
        <div class="field">
          <label class="field__label" for="preview-title">Tên bản tin <span class="field__req" aria-hidden="true">*</span></label>
          <input id="preview-title" v-model="title" class="input" required @input="previewError = ''" />
        </div>
        <p class="meta num">{{ file?.name }} · {{ draft.numPages }} trang</p>
      </div>

      <section v-if="draft.parse === 'text'" class="section" aria-labelledby="arts-h">
        <div class="section__head">
          <h2 id="arts-h" class="section__title">Các bài sẽ đăng</h2>
          <span class="meta num">{{ chosen.length }}/{{ draft.articles.length }} bài</span>
        </div>
        <p class="field__hint arts-hint">Bỏ chọn những mục không phải bài, ví dụ lời mở đầu hay mục lục. Chạm vào tên bài để đọc thử.</p>
        <ul class="group arts">
          <li v-for="a in draft.articles" :key="a.id" class="art" :class="{ 'is-off': excluded.has(a.id) }">
            <input
              :id="`pick-${a.id}`"
              type="checkbox"
              class="art__check"
              :checked="!excluded.has(a.id)"
              :aria-label="`Đăng bài ${a.title}`"
              @change="toggle(a.id, $event.target.checked)"
            />
            <details class="art__body">
              <summary class="art__title">{{ a.title }}</summary>
              <p v-if="a.lede" class="art__lede">{{ a.lede }}</p>
              <ul v-if="a.points.length" class="art__points">
                <li v-for="(p, i) in a.points" :key="i">{{ p }}</li>
              </ul>
              <p v-if="!a.lede && !a.points.length" class="meta">Mục này không có nội dung.</p>
            </details>
          </li>
        </ul>
      </section>

      <section v-else class="section" aria-labelledby="pages-h">
        <h2 id="pages-h" class="section__title">Bản tin hiện dạng ảnh trang</h2>
        <p class="notice notice--warn">
          <CircleAlert :size="18" aria-hidden="true" />PDF không có lớp chữ nên app không tách được bài. Nhân viên sẽ xem từng trang dạng ảnh. Nếu được, hãy xuất PDF trực tiếp từ Word, PowerPoint hoặc Google Docs rồi tải lại.
        </p>
        <div v-if="pagesShown.length" class="pages">
          <img v-for="(p, i) in pagesShown" :key="i" :src="p.src ?? p" :alt="`Trang ${i + 1}`" class="page-img" loading="lazy" />
          <p v-if="draft.numPages > pagesShown.length" class="meta num">và {{ draft.numPages - pagesShown.length }} trang nữa</p>
        </div>
        <p v-else class="meta"><ImageOff :size="16" aria-hidden="true" /> Chưa xem được ảnh trang.</p>
      </section>

      <p v-if="previewError" class="notice notice--error" role="alert"><CircleAlert :size="18" aria-hidden="true" />{{ previewError }}</p>
    </template>

    <section v-else-if="phase === 'published' && result" class="progress" aria-live="polite">
      <p>Đã đăng <strong>{{ result.title }}</strong></p>
      <p class="meta num">{{ result.parse === 'text' ? `${result.articleCount} bài` : 'Dạng ảnh trang' }} · nhân viên đã xem được trong mục Tin tức</p>
      <div class="btn-row">
        <button type="button" class="btn btn--secondary" @click="reset">Đăng thêm</button>
        <RouterLink :to="{ name: 'issue', params: { id: result.id } }" class="btn btn--primary">Xem bản tin</RouterLink>
      </div>
    </section>
  </main>

  <div v-if="phase === 'preview'" class="action-bar" v-bar-height="'--action-space'">
    <div class="btn-row">
      <button type="button" class="btn btn--secondary" @click="reset">Hủy</button>
      <button type="button" class="btn btn--primary" @click="askPublish">Đăng bản tin</button>
    </div>
  </div>

  <BottomSheet ref="confirmSheet" title="Đăng bản tin này?">
    <p class="lead">
      <strong>{{ title }}</strong>
      <template v-if="draft?.parse === 'text'"> gồm {{ chosen.length }} bài</template>
      sẽ hiện ngay trong mục Tin tức của mọi nhân viên, kèm thông báo.
    </p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--secondary" autofocus @click="confirmSheet.close()">Xem lại</button>
        <button type="button" class="btn btn--primary" :disabled="publishing" @click="publish">
          <LoaderCircle v-if="publishing" :size="18" class="spin" aria-hidden="true" /> Đăng
        </button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.intro { padding: 4px 4px 16px; }
.drop {
  display: grid; justify-items: center; gap: 6px; text-align: center;
  padding: 28px 16px; border-radius: var(--r-md);
  border: 1.5px dashed var(--control-border); background: var(--surface-2);
  color: var(--text-2); cursor: pointer;
}
.drop.is-drag { border-color: var(--brand-red-ui); background: var(--brand-red-tint); }
.drop:has(input:focus-visible) { outline: 3px solid var(--brand-red-ui); outline-offset: 2px; }
.drop__title { font-weight: 600; color: var(--ink); }

.progress { box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-lg); padding: 16px; display: grid; gap: 16px; }
.file { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.file__name { font-weight: 600; overflow-wrap: anywhere; }
.steps { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; }
.step { display: flex; align-items: center; gap: 12px; color: var(--text-3); }
.step__icon { flex: none; display: grid; place-items: center; inline-size: 24px; block-size: 24px; border-radius: 50%; background: var(--surface-2); }
.step--active { color: var(--ink); font-weight: 500; }
.step--done { color: var(--text-2); }
.step--done .step__icon { background: var(--approved-bg); color: var(--approved-text); }
.step--error { color: var(--rejected-text); font-weight: 500; }
.step--error .step__icon { background: var(--rejected-bg); }

.preview-note { margin-block-end: 12px; }
.form-card .meta { margin-block-start: 8px; }
.arts-hint { padding-inline: 4px; margin-block: -4px 8px; }
.arts { list-style: none; padding: 0; }
.art { display: grid; grid-template-columns: 48px 1fr; align-items: start; border-block-end: 1px solid var(--hairline); }
.art:last-child { border-block-end: 0; }
.art__check { justify-self: center; margin: 15px 0 0; inline-size: 22px; block-size: 22px; }
.art__body { padding: 12px 16px 12px 0; min-inline-size: 0; }
.art__title { cursor: pointer; font-weight: 500; min-block-size: 24px; list-style: none; }
.art__title::-webkit-details-marker { display: none; }
.art__title::after { content: ' · đọc thử'; color: var(--text-3); font-weight: 400; font-size: var(--fs-label); line-height: var(--lh-label); }
details[open] > .art__title::after { content: ' · thu gọn'; }
.art.is-off .art__title { color: var(--text-3); }
.art__lede { margin-block-start: 8px; color: var(--text-2); }
.art__points { margin: 8px 0 0; padding-inline-start: 20px; color: var(--text-2); display: grid; gap: 4px; }

.pages { display: grid; gap: 12px; margin-block-start: 12px; }
.page-img { inline-size: 100%; border-radius: var(--r-md); background: var(--surface); border: 1px solid var(--hairline); }
</style>
