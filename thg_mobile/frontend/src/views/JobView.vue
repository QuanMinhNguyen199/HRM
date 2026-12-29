<script setup>
// Trang đọc một tin tuyển dụng. Nhân viên chỉ xem; Phòng Nhân sự sửa hoặc gỡ tin bằng hai nút trên thanh tiêu đề.
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Pencil, Trash2, LoaderCircle, UserList, ChevronRight, UserPlus } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import { api } from '@/api/index.js'
import { can, session, toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDate, relativeTime } from '@/lib/dates.js'
import { JOB_FIELDS, jobFieldOf, isLocationSection } from '@/lib/jobSections.js'

const route = useRoute()
const router = useRouter()
const { data: job, error, loading, run } = useAsync(() => api.getJob(route.params.id))
const isHr = computed(() => can('jobs.manage')) // sửa, gỡ tin
// Lối tắt tới hồ sơ ứng tuyển của tin này: Phòng Nhân sự, Ban Giám đốc, và trưởng bộ phận được nhờ cho ý kiến.
// Đề nghị → tin → hồ sơ nối với nhau hai chiều (25/12/2026): tin có link về đề nghị tuyển dụng đã duyệt.
const isReviewer = computed(() => !!job.value?.reviewer && job.value.reviewer === session.me?.name)
const showApplicants = computed(() => can('applicants.manage') || can('applicants.decide') || isReviewer.value)
const showRequisition = computed(() => !!job.value?.requisitionId && !!job.value.canOpenRequisition)
const postedAt = computed(() => job.value && (job.value.postedAt ?? `${job.value.postedOn}T02:00:00Z`))
// Màn tin khớp từng ô của form đăng tin (người dùng chốt 23/12/2026): cùng tên, cùng thứ tự, không thêm chữ tự đặt.
// Thông tin: Bộ phận, Địa điểm, Số lượng, Hạn nhận hồ sơ, và (Phòng Nhân sự) Trưởng bộ phận cho ý kiến hồ sơ.
const details = computed(() => {
  const j = job.value
  if (!j) return []
  return [
    ['Bộ phận', j.department],
    ['Địa điểm', j.location],
    j.positions && ['Số lượng', `${j.positions} người`],
    j.deadline && ['Hạn nhận hồ sơ', fmtDate(j.deadline)],
    isHr.value && ['Trưởng bộ phận cho ý kiến hồ sơ', j.reviewer || 'Chưa chọn'],
  ].filter((x) => x && x[1])
})
// Nội dung theo thứ tự các ô của form; tên mục cũ (Trọng tâm công việc, Kỹ năng chính) hiện theo tên ô tương ứng.
// Địa điểm làm việc đã có ở Thông tin nên không lặp lại. Mục lạ của tin cũ hiện sau cùng, giữ tên gốc.
const sections = computed(() => {
  const list = (job.value?.sections ?? []).filter((s) => !isLocationSection(s))
  const known = JOB_FIELDS.map((f) => {
    const s = list.find((x) => jobFieldOf(x.heading) === f)
    return s && { ...s, heading: f.heading, key: f.key }
  }).filter(Boolean)
  return [...known, ...list.filter((x) => !jobFieldOf(x.heading)).map((x) => ({ ...x, key: x.heading }))]
})
// Yêu cầu ngắn (một tên công nghệ, một kỹ năng) hiện thành thẻ để quét nhanh; câu dài giữ dạng gạch đầu dòng.
// Dấu phẩy và dấu chấm trong tên ("SQL, Python", "Node.js") vẫn là thẻ, để mục Yêu cầu của các tin trông như nhau (29/12/2026).
const asTags = (s) => s.key === 'reqs' && s.items?.length > 1 && s.items.every((it) => it.length <= 40 && !/[;:]|\.$/.test(it))

const removeSheet = ref(null)
const removing = ref(false)
async function confirmRemove() {
  removing.value = true
  try {
    await api.unpublishJob(job.value.id)
    removeSheet.value.close()
    toast('Đã gỡ tin tuyển dụng', 'success')
    router.replace({ name: 'manage-hiring', query: { xem: 'tin-dang' } })
  } catch (e) {
    removeSheet.value.close()
    toast(e.message, 'error')
  } finally {
    removing.value = false
  }
}
</script>

<template>
  <AppBar :heading="false" title="Tin tuyển dụng" :back="{ name: 'manage-hiring', query: { xem: 'tin-dang' } }">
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
        <p class="meta num">Đăng {{ relativeTime(postedAt) }}</p>
        <h1 class="job__title">{{ job.title }}</h1>
        <p v-if="job.summary" class="job__sum">{{ job.summary }}</p>
      </header>

      <div v-if="showApplicants || showRequisition" class="group job__applicants">
        <RouterLink v-if="showRequisition" :to="{ name: 'requisition', params: { id: job.requisitionId } }" class="row row--has-icon">
          <span class="row__icon" aria-hidden="true"><UserPlus :size="22" /></span>
          <span class="row__body">
            <span class="row__title">Đề nghị tuyển dụng</span>
          </span>
          <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
        </RouterLink>
        <RouterLink v-if="showApplicants" :to="{ name: 'applicants', query: { tin: job.id } }" class="row row--has-icon">
          <span class="row__icon" aria-hidden="true"><UserList :size="22" /></span>
          <span class="row__body">
            <span class="row__title">Hồ sơ ứng tuyển</span>
          </span>
          <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
        </RouterLink>
      </div>

      <section class="job__sec" aria-labelledby="facts-title">
        <h2 id="facts-title" class="section__title">Thông tin</h2>
        <div class="group">
          <dl class="kv">
            <div v-for="[k, v] in details" :key="k" class="kv__row">
              <dt>{{ k }}</dt>
              <dd class="num">{{ v }}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section v-if="sections.length" class="job__sec" aria-labelledby="body-title">
        <h2 id="body-title" class="section__title">Nội dung tin</h2>
        <div class="card job__body">
        <section v-for="(s, si) in sections" :key="s.key" class="block" :aria-labelledby="`b-${si}`">
          <h3 :id="`b-${si}`" class="block__h">{{ s.heading }}</h3>
          <ul v-if="s.items?.length && asTags(s)" class="tags">
            <li v-for="(it, i) in s.items" :key="i" class="tag">{{ it }}</li>
          </ul>
          <ul v-else-if="s.items?.length" class="prose list">
            <li v-for="(it, i) in s.items" :key="i">{{ it }}</li>
          </ul>
          <p v-if="s.text" class="prose">{{ s.text }}</p>
        </section>
        </div>
      </section>

    </article>
  </main>

  <BottomSheet ref="removeSheet" title="Gỡ tin này?">
    <p class="lead">Tin sẽ không còn hiện trong app. Muốn tuyển lại thì đăng tin mới.</p>
    <template #footer>
      <div class="btn-row">
        <button type="button" class="btn btn--secondary" autofocus @click="removeSheet.close()">Giữ tin</button>
        <button type="button" class="btn btn--danger" :disabled="removing" @click="confirmRemove">
          <LoaderCircle v-if="removing" :size="18" class="spin" aria-hidden="true" /> Xác nhận
        </button>
      </div>
    </template>
  </BottomSheet>
</template>

<style scoped>
.job { display: grid; gap: 12px; }
.card { box-shadow: var(--shadow-card); background: var(--surface); border-radius: var(--r-lg); }

/* Đầu tin: ngày đăng, tên vị trí, tóm tắt. */
.job__head { padding: 16px 16px 18px; display: grid; gap: 6px; }
.job__title { font-size: var(--fs-read-title); font-weight: 600; line-height: var(--lh-read-title); text-wrap: balance; }
.job__sum { color: var(--ink); font-size: var(--fs-reading); line-height: var(--lh-reading); }

/* Thông tin và Nội dung tin: tiêu đề mục như form đăng tin và màn chi tiết đề nghị; Thông tin là dòng nhãn – giá trị. */
.job__sec { margin-block-start: 16px; }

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

</style>
