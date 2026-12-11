<script setup>
// Trang đọc một tin tuyển dụng. Nhân viên chỉ xem; Phòng Nhân sự sửa hoặc gỡ tin bằng hai nút trên thanh tiêu đề.
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Pencil, Trash2, LoaderCircle, Building, MapPin, UsersThree, Hourglass } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import { api } from '@/api/index.js'
import { hasRole, toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDate, relativeTime } from '@/lib/dates.js'

const route = useRoute()
const router = useRouter()
const { data: job, error, loading, run } = useAsync(() => api.getJob(route.params.id))
const isHr = computed(() => hasRole('hr'))
const postedAt = computed(() => job.value && (job.value.postedAt ?? `${job.value.postedOn}T02:00:00Z`))
const facts = computed(() => {
  const j = job.value
  if (!j) return []
  return [
    j.department && { icon: Building, label: 'Bộ phận', text: j.department },
    j.location && { icon: MapPin, label: 'Địa điểm', text: j.location },
    j.positions && { icon: UsersThree, label: 'Cần tuyển', text: `${j.positions} người` },
    j.deadline && { icon: Hourglass, label: 'Hạn nộp hồ sơ', text: fmtDate(j.deadline) },
  ].filter(Boolean)
})

// Mục địa điểm và liên hệ gom vào một khối thông tin ở cuối tin. App nội bộ nên chỉ hiện dạng chữ,
// không có nút gọi hay link.
const INFO = ['địa điểm làm việc', 'cách ứng tuyển', 'liên hệ']
const isInfo = (s) => INFO.includes(s.heading.trim().toLowerCase())
const sections = computed(() => (job.value?.sections ?? []).filter((s) => !isInfo(s)))
const info = computed(() => (job.value?.sections ?? []).filter(isInfo))
// Kỹ năng, yêu cầu ngắn (một tên công nghệ, một kỹ năng) hiện thành thẻ để quét nhanh. Câu, hoặc mục gom nhiều thứ
// bằng dấu phẩy, giữ dạng gạch đầu dòng.
const asTags = (s) =>
  /kỹ năng|yêu cầu/i.test(s.heading) && s.items?.length > 1 && s.items.every((it) => it.length <= 40 && !/[,.;:]/.test(it))

const removeSheet = ref(null)
const removing = ref(false)
async function confirmRemove() {
  removing.value = true
  try {
    await api.unpublishJob(job.value.id)
    removeSheet.value.close()
    toast('Đã gỡ tin tuyển dụng', 'success')
    router.replace({ name: 'news', query: { tab: 'jobs' } })
  } catch (e) {
    removeSheet.value.close()
    toast(e.message, 'error')
  } finally {
    removing.value = false
  }
}
</script>

<template>
  <AppBar :heading="false" title="Tin tuyển dụng" :back="{ name: 'news', query: { tab: 'jobs' } }">
    <template v-if="isHr && job" #actions>
      <RouterLink :to="{ name: 'job-edit', params: { id: job.id } }" class="icon-btn" aria-label="Sửa tin" title="Sửa tin">
        <Pencil :size="20" aria-hidden="true" />
      </RouterLink>
      <button type="button" class="icon-btn" aria-label="Gỡ tin" title="Gỡ tin" @click="removeSheet.open()">
        <Trash2 :size="20" aria-hidden="true" />
      </button>
    </template>
  </AppBar>
  <main id="main" class="page">
    <States v-if="loading && !job" kind="loading" :rows="5" />
    <States v-else-if="error && !job" kind="error" :error="error" @retry="run" />

    <article v-else-if="job" class="job">
      <header class="card job__head">
        <p class="meta num">Đăng {{ relativeTime(postedAt) }}<template v-if="job.updatedAt"> · sửa {{ relativeTime(job.updatedAt) }}</template></p>
        <h1 class="job__title">{{ job.title }}</h1>
        <p v-if="job.summary" class="job__sum">{{ job.summary }}</p>
        <dl v-if="facts.length" class="facts">
          <div v-for="f in facts" :key="f.label" class="fact">
            <span class="fact__icon" aria-hidden="true"><component :is="f.icon" :size="20" /></span>
            <dt class="fact__label">{{ f.label }}</dt>
            <dd class="fact__value num">{{ f.text }}</dd>
          </div>
        </dl>
      </header>

      <div v-if="sections.length" class="card job__body">
        <section v-for="(s, si) in sections" :key="s.heading" class="block" :aria-labelledby="`b-${si}`">
          <h2 :id="`b-${si}`" class="block__h">{{ s.heading }}</h2>
          <ul v-if="s.items?.length && asTags(s)" class="tags">
            <li v-for="(it, i) in s.items" :key="i" class="tag">{{ it }}</li>
          </ul>
          <ul v-else-if="s.items?.length" class="prose list">
            <li v-for="(it, i) in s.items" :key="i">{{ it }}</li>
          </ul>
          <p v-if="s.text" class="prose">{{ s.text }}</p>
        </section>
      </div>

      <section v-if="info.length" class="card job__info" aria-label="Địa điểm và liên hệ">
        <dl>
          <div v-for="s in info" :key="s.heading" class="info">
            <dt class="info__label">{{ s.heading }}</dt>
            <dd class="info__value">
              <template v-if="s.items?.length">
                <span v-for="(it, i) in s.items" :key="i" class="info__line">{{ it }}</span>
              </template>
              <template v-else>{{ s.text }}</template>
            </dd>
          </div>
        </dl>
      </section>
    </article>
  </main>

  <BottomSheet ref="removeSheet" title="Gỡ tin này?">
    <p class="lead">Nhân viên sẽ không còn thấy tin này trong app. Muốn tuyển lại thì đăng một tin mới.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--secondary" autofocus @click="removeSheet.close()">Giữ tin</button>
        <button type="button" class="btn btn--danger" :disabled="removing" @click="confirmRemove">
          <LoaderCircle v-if="removing" :size="18" class="spin" aria-hidden="true" /> Gỡ tin
        </button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.job { display: grid; gap: 12px; }
.card { box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-lg); }

/* Đầu tin: một khối trắng gom ngày đăng, tên vị trí, tóm tắt và các thông tin chính, để mắt có chỗ bám. */
.job__head { padding: 16px 16px 4px; display: grid; gap: 6px; }
.job__title { font-size: var(--fs-read-title); font-weight: 600; line-height: var(--lh-read-title); text-wrap: balance; }
.job__sum { color: var(--ink); font-size: var(--fs-reading); line-height: var(--lh-reading); }

/* Thông tin chính có nhãn hiện rõ (trước đây chỉ có icon), hai cột khi đủ chỗ. */
.facts {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 9.5rem), 1fr));
  gap: 0 12px; margin: 10px 0 0; padding-block-start: 4px; border-block-start: 1px solid var(--hairline);
}
.fact {
  display: grid; grid-template-columns: auto 1fr; grid-template-rows: auto auto; column-gap: 10px; align-items: center;
  padding-block: 10px; min-inline-size: 0;
}
.fact__icon {
  grid-row: span 2; display: grid; place-items: center;
  inline-size: 36px; block-size: 36px; border-radius: var(--r-md);
  background: var(--neutral-bg); color: var(--text-2);
}
.fact__label { color: var(--text-3); font-size: var(--fs-meta); line-height: var(--lh-meta); }
.fact__value { margin: 0; font-weight: 500; line-height: var(--lh-row); overflow-wrap: break-word; min-inline-size: 0; }

/* Nội dung: mỗi khối cách nhau bằng đường kẻ mảnh để các khối không dính vào nhau. */
.job__body { padding: 0 16px; }
.block { padding-block: 16px 20px; }
.block + .block { border-block-start: 1px solid var(--hairline); }
.block__h { font-size: var(--fs-group); font-weight: 600; line-height: var(--lh-group); margin-block-end: 10px; }
.prose { max-inline-size: none; }
.list { margin: 0; padding-inline-start: 1.2em; display: grid; gap: 8px; }

.tags { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.tag {
  padding: 6px 12px; border-radius: var(--r-sm);
  background: var(--neutral-bg); color: var(--ink);
  font-size: var(--fs-secondary); font-weight: 500; line-height: var(--lh-label);
}

.job__info { padding: 0 16px; }
.job__info dl { margin: 0; }
.info { padding-block: 14px; }
.info + .info { border-block-start: 1px solid var(--hairline); }
.info__label { color: var(--text-3); font-size: var(--fs-label); line-height: var(--lh-label); margin-block-end: 2px; }
.info__value { margin: 0; line-height: var(--lh-body); overflow-wrap: break-word; }
.info__line { display: block; }
</style>
