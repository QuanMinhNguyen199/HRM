<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Bell, CheckCheck, Inbox, Newspaper, ClipboardCheck, CircleCheck, CircleX, BriefcaseBusiness, UserList, BellRinging, Clock, DoorOpen, ForkKnife } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { session } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { relativeTime } from '@/lib/dates.js'

const router = useRouter()
const { data, error, loading, run } = useAsync(() => api.listNotifications())
const ICON = { approval: Inbox, newsletter: Newspaper, appraisal: ClipboardCheck, result: CircleCheck, job: BriefcaseBusiness, applicant: UserList, reminder: BellRinging, attendance: Clock, resignation: DoorOpen, workday: ClipboardCheck, lunch: ForkKnife }
// Kết quả đơn không có trường trạng thái riêng: server (notify.py) và bản minh họa ghi "bị từ chối" trong tiêu đề.
const isRejected = (n) => n.kind === 'result' && (n.rejected ?? /từ chối/i.test(n.title ?? ''))
const iconOf = (n) => (isRejected(n) ? CircleX : ICON[n.kind] ?? Bell)
const unread = computed(() => (data.value ?? []).filter((n) => !n.read).length)
const marking = ref(false)

async function open(n) {
  if (!n.read) {
    api.markNotificationRead(n.id)
    session.unread = Math.max(0, session.unread - 1)
  }
  router.push(n.to)
}
async function markAll() {
  marking.value = true
  try {
    await api.markAllRead()
    data.value = data.value.map((n) => ({ ...n, read: true }))
    session.unread = 0
  } finally {
    marking.value = false
  }
}
</script>

<template>
  <AppBar title="Thông báo" :back="{ name: 'home' }">
    <template #actions>
      <!-- Icon hai dấu tích là quy ước quen thuộc cho "đọc hết"; tên đầy đủ có trong aria-label và title. -->
      <button v-if="unread" type="button" class="icon-btn" :disabled="marking" aria-label="Đánh dấu tất cả đã đọc" title="Đánh dấu tất cả đã đọc" @click="markAll">
        <CheckCheck :size="24" aria-hidden="true" />
      </button>
    </template>
  </AppBar>
  <main id="main" class="page">
    <States v-if="loading && !data" kind="loading" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
    <States v-else-if="!data?.length" :icon="Bell" title="Chưa có thông báo" text="Kết quả duyệt đơn, bản tin mới và việc cần làm sẽ hiện ở đây." />
    <template v-else>
      <ul class="group list" role="list">
        <li v-for="n in data" :key="n.id">
          <button type="button" class="row row--has-icon n" :class="{ 'n--unread': !n.read }" @click="open(n)">
            <span class="row__icon" :class="{ 'row__icon--brand': !n.read }" aria-hidden="true"><component :is="iconOf(n)" :size="20" /></span>
            <span class="row__body">
              <span class="row__title">{{ n.title }}</span>
              <span v-if="n.body" class="row__sub">{{ n.body }}</span>
              <span class="meta when">{{ relativeTime(n.at) }}</span>
            </span>
            <span v-if="!n.read" class="dot"><span class="visually-hidden">Chưa đọc</span></span>
          </button>
        </li>
      </ul>
    </template>
  </main>
</template>

<style scoped>
.count { padding: 0 4px 10px; }
.list { list-style: none; padding: 0; margin: 0; }
.n { inline-size: 100%; border: 0; background: none; font: inherit; color: inherit; text-align: start; cursor: pointer; }
.n--unread .row__title { font-weight: 600; }
.dot { flex: none; inline-size: 10px; block-size: 10px; border-radius: 50%; background: var(--brand-red-ui); }
.when::first-letter { text-transform: uppercase; }
</style>
