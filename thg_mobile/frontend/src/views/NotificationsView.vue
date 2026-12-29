<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Bell, CheckCheck, Inbox, Newspaper, ClipboardCheck, CircleCheck, CircleX, BriefcaseBusiness, UserList, BellRinging, Clock, DoorOpen, ForkKnife } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { session, toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { relativeTime } from '@/lib/dates.js'

const router = useRouter()
const hasMore = ref(false)
const { data, error, loading, run } = useAsync(async () => {
  const rows = await api.listNotifications()
  hasMore.value = rows.length === 50
  return rows
})
const ICON = { approval: Inbox, newsletter: Newspaper, appraisal: ClipboardCheck, result: CircleCheck, job: BriefcaseBusiness, applicant: UserList, reminder: BellRinging, attendance: Clock, resignation: DoorOpen, workday: ClipboardCheck, lunch: ForkKnife }
// Kết quả đơn không có trường trạng thái riêng: server (notify.py) và bản minh họa ghi "bị từ chối" trong tiêu đề.
const isRejected = (n) => n.kind === 'result' && (n.rejected ?? /từ chối/i.test(n.title ?? ''))
const iconOf = (n) => (isRejected(n) ? CircleX : ICON[n.kind] ?? Bell)
const unread = computed(() => session.unread)
const marking = ref(false)
const moreBusy = ref(false)
const opening = ref(false)
const refreshVisible = () => { if (document.visibilityState === 'visible') run() }
onMounted(() => {
  document.addEventListener('visibilitychange', refreshVisible)
  navigator.serviceWorker?.addEventListener('message', refreshVisible)
})
onUnmounted(() => {
  document.removeEventListener('visibilitychange', refreshVisible)
  navigator.serviceWorker?.removeEventListener('message', refreshVisible)
})

async function loadMore() {
  moreBusy.value = true
  try {
    const more = await api.listNotifications(data.value.length)
    const seen = new Set(data.value.map((n) => n.id))
    data.value = [...data.value, ...more.filter((n) => !seen.has(n.id))]
    hasMore.value = more.length === 50
  } catch (err) { toast(err.message, 'error') }
  finally { moreBusy.value = false }
}

async function open(n) {
  if (opening.value || marking.value) return
  opening.value = true
  try {
    if (!n.read) {
      await api.markNotificationRead(n.id)
      data.value = data.value.map((x) => x.id === n.id ? { ...x, read: true } : x)
      session.unread = Math.max(0, session.unread - 1)
    }
    router.push(n.to)
  } catch (err) {
    toast(err.message, 'error')
  } finally { opening.value = false }
}
async function markAll() {
  marking.value = true
  try {
    await api.markAllRead()
    data.value = data.value.map((n) => ({ ...n, read: true }))
    session.unread = (await api.getNotificationCount()).unread
  } catch (err) {
    toast(err.message, 'error')
  } finally {
    marking.value = false
  }
}
</script>

<template>
  <AppBar title="Thông báo" :back="{ name: 'home' }">
    <template #actions>
      <!-- Icon hai dấu tích là quy ước quen thuộc cho "đọc hết"; tên đầy đủ có trong aria-label và title. -->
      <button v-if="unread" type="button" class="icon-btn icon-btn--plain" :disabled="marking" aria-label="Đánh dấu tất cả đã đọc" title="Đánh dấu tất cả đã đọc" @click="markAll">
        <CheckCheck :size="24" weight="regular" aria-hidden="true" />
      </button>
    </template>
  </AppBar>
  <main id="main" class="page">
    <States v-if="loading && !data" kind="loading" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
    <States v-else-if="!data?.length" :icon="Bell" title="Chưa có thông báo" />
    <template v-else>
      <p :class="unread ? 'meta num unread-note' : 'visually-hidden'" role="status">{{ unread ? `${unread} thông báo chưa đọc` : 'Đã đọc hết thông báo' }}</p>
      <ul class="group list" role="list">
        <li v-for="n in data" :key="n.id">
          <button type="button" class="row row--has-icon n" :class="{ 'n--unread': !n.read }" @click="open(n)">
            <span class="row__icon" :class="{ 'row__icon--brand': !n.read }" aria-hidden="true"><component :is="iconOf(n)" :size="20" /></span>
            <span class="row__body">
              <span class="n__text">
                <span class="row__title">{{ n.title }}</span>
                <span v-if="n.body" class="row__sub">{{ n.body }}</span>
              </span>
              <span class="meta when">{{ relativeTime(n.at) }}</span>
            </span>
            <span v-if="!n.read" class="dot"><span class="visually-hidden">Chưa đọc</span></span>
          </button>
        </li>
      </ul>
      <button v-if="hasMore" type="button" class="btn btn--secondary btn--block" :disabled="moreBusy" @click="loadMore">{{ moreBusy ? 'Đang tải…' : 'Xem thông báo cũ hơn' }}</button>
    </template>
  </main>
</template>

<style scoped>
.unread-note { margin-block-end: 12px; }
.list { list-style: none; padding: 0; margin: 0; }
.n { inline-size: 100%; border: 0; background: none; font: inherit; color: inherit; text-align: start; cursor: pointer; }
.n--unread .row__title { font-weight: 600; }
/* Mọi dòng cao bằng nhau (người dùng 29/12/2026). Phần chữ cao đúng hai dòng: tiêu đề một dòng thì có thêm dòng nội dung;
   tiêu đề dài thì chiếm cả hai dòng, dòng nội dung bị cắt khỏi khung (trình đọc màn hình vẫn đọc). Không có nội dung thì
   tiêu đề và thời gian nằm giữa dòng. */
.n { --n-text: calc(var(--fs-row) * var(--lh-row) * 2); min-block-size: calc(var(--n-text) + var(--fs-meta) * var(--lh-meta) + 26px); }
.n__text { display: block; min-inline-size: 0; max-block-size: var(--n-text); overflow: clip; }
.n__text .row__title { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
.n__text .row__sub { display: block; margin-block-start: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.n .row__body { grid-template-columns: minmax(0, 1fr); } /* nội dung dài không nới cột đè lên chấm đỏ */
/* Chữ hệ thống rất to: thôi giới hạn, hiện đủ chữ. */
@container page (inline-size < 15em) {
  .n__text { max-block-size: none; }
  .n__text .row__title { display: block; }
  .n__text .row__sub { white-space: normal; }
}
.dot { flex: none; inline-size: 10px; block-size: 10px; border-radius: 50%; background: var(--brand-red-ui); }
.when::first-letter { text-transform: uppercase; }
</style>
