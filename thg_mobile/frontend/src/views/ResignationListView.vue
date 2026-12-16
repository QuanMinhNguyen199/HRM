<script setup>
// Quản lý → Nghỉ việc. Thanh chọn kiểu ứng dụng (segmented control của iOS, segmented buttons của Material 3) ở đầu
// màn, một danh sách mỗi lúc. Ba phần (15/12/2026):
// - Việc của bạn: hai nhóm. "Chờ bạn duyệt" (quyết định). "Bàn giao và phỏng vấn": mỗi người nghỉ một dòng, dòng ghi
//   luôn các việc người xem phải làm (hẹn hoặc ghi kết quả phỏng vấn, kiểm bàn giao), ngày nghỉ gần nhất lên đầu, sắp tới
//   ngày nghỉ thì có chip hạn. (Bản đầu chia bốn nhóm theo việc, một người lặp ở nhiều nhóm và việc nằm ở tiêu đề nhóm
//   nên phải dò nhiều; người dùng góp ý 15/12/2026.)
// - Đang xử lý: chỉ còn đơn đang chờ người khác, mỗi dòng có chip nói đang ở đâu. Tự tải thêm khi cuộn tới cuối.
// - Đã kết thúc.
import { computed } from 'vue'
import { ChevronRight, DoorOpen } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import Segmented from '@/components/Segmented.vue'
import { useQueryState } from '@/composables/useQueryState.js'
import { useProgressiveList } from '@/composables/useProgressiveList.js'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDate, fmtPlainDateTime, pd, relativeTime, todayStr } from '@/lib/dates.js'
import { initials } from '@/lib/format.js'
import { RES_STATUS, noticeText } from '@/lib/resignation.js'

const { data, error, loading, run } = useAsync(() => api.listResignations())

const GROUPS = {
  todo: { label: 'Việc của bạn', empty: 'Không có việc cần làm' },
  active: { label: 'Đang xử lý', empty: 'Không có đơn nào đang chờ người khác' },
  done: { label: 'Đã kết thúc', empty: 'Chưa có đơn nào kết thúc' },
}
const keys = ['todo', 'active', 'done']
const rowsOf = (k) => {
  const d = data.value
  if (!d) return []
  if (k === 'active') return [...d.open, ...d.clearing]
  return d[k] ?? []
}
// Mặc định mở phần có việc của người này; không có thì Đang xử lý.
const view = useQueryState('nhom', keys, () => (data.value?.todo.length ? 'todo' : 'active'))
const options = computed(() => keys.map((k) => ({
  value: k, label: GROUPS[k].label,
  alert: k === 'todo' && data.value?.todo.length ? 'có việc cần bạn làm' : undefined,
})))

const rows = computed(() => rowsOf(view.value))
// Tải dần khi cuộn (useProgressiveList), về đợt đầu khi đổi phần. Việc của bạn thường ngắn nên hiện hết theo nhóm.
const { shown, more, sentinel, supported, loadMore } = useProgressiveList(rows, { resetOn: view })

// Việc của bạn: mỗi nhóm một việc. meta là dòng phụ riêng của việc đó.
const line = (r) => [`Làm đến ${fmtDate(r.lastDay)}`, r.employee.department].filter(Boolean).join(' · ')
// Chờ bạn duyệt: dòng meta là báo trước và lúc gửi.
const decideMeta = (r) => [
  r.notice.short ? { key: true, text: `Báo trước thiếu ${r.notice.given}/${r.notice.required}` } : noticeText(r.notice) && { text: noticeText(r.notice) },
  { text: `Gửi ${relativeTime(r.createdAt)}` },
].filter(Boolean)
// Bàn giao và phỏng vấn: việc người xem phải làm với người nghỉ này, viết ngắn bằng động từ.
const shortAt = (at) => `${at.slice(11, 16)}, ${fmtDate(at.slice(0, 10)).slice(0, 5)}`
function offboardTasks(r) {
  const t = []
  const e = r.exit
  if (e?.canSchedule && e.status === 'todo') t.push('Hẹn phỏng vấn')
  if (e?.canSchedule && e.status === 'scheduled') t.push(`Phỏng vấn ${shortAt(e.at)}`)
  if (r.myClearanceLeft) t.push(`Kiểm ${r.myClearanceLeft} mục bàn giao`)
  return t
}
// Dòng của nhóm Bàn giao và phỏng vấn có cấu trúc cố định để các dòng cao đều nhau (góp ý 15/12/2026): một dòng
// "Phỏng vấn: …", một dòng "Bàn giao: …", phần chưa làm in đậm. Người không thấy phỏng vấn nghỉ việc (Kế toán) chỉ có
// dòng Bàn giao.
function interviewText(r) {
  const e = r.exit
  if (!e) return null
  if (e.status === 'todo') return { key: true, text: 'Phỏng vấn: chưa hẹn' }
  if (e.status === 'scheduled') return { text: `Phỏng vấn: ${shortAt(e.at)}` }
  return { text: 'Phỏng vấn: đã xong' }
}
const clearText = (r) => (r.myClearanceLeft ? { key: true, text: `Bàn giao: còn ${r.myClearanceLeft} mục cần kiểm` } : { text: 'Bàn giao: bạn đã kiểm xong' })
const shortDate = (d) => fmtDate(d).slice(0, 5)
// Chip hạn khi còn 3 ngày trở xuống tới ngày làm việc cuối (hoặc đã qua). Chữ nói rõ, không chỉ dựa vào màu.
function dueChip(r) {
  const n = pd(todayStr()).until(pd(r.lastDay), { largestUnit: 'days' }).days
  if (n > 3) return null
  return { tone: 'warning', label: n < 0 ? 'Đã nghỉ' : n === 0 ? 'Làm đến hôm nay' : `Còn ${n} ngày` }
}
const decideRows = computed(() => (data.value?.todo ?? []).filter((r) => r.canDecide))
const offboardRows = computed(() => (data.value?.todo ?? [])
  .filter((r) => offboardTasks(r).length)
  .sort((a, b) => a.lastDay.localeCompare(b.lastDay)))
const hasTasks = computed(() => decideRows.value.length || offboardRows.value.length)

// Đang xử lý, Đã kết thúc: chip nói đơn đang ở đâu.
const chipOf = (r) => {
  if (r.status === 'approved' && r.clearanceLeft) return { tone: 'approved', label: 'Đang bàn giao' }
  if (r.status === 'approved' && r.exitOpen) return { tone: 'approved', label: 'Chờ phỏng vấn' }
  return RES_STATUS[r.status]
}
// Dòng meta: phần cần chú ý (còn bàn giao, báo trước thiếu) in đậm; không chỉ dựa vào màu.
const meta = (r) => [
  r.status === 'approved' && r.clearanceLeft > 0 && { key: true, text: `Còn ${r.clearanceLeft} mục bàn giao` },
  // Phỏng vấn nghỉ việc (chỉ Phòng Nhân sự, Ban Giám đốc nhận exitOpen): chưa hẹn thì in đậm.
  r.exitOpen && (r.exit.status === 'todo' ? { key: true, text: 'Chưa hẹn phỏng vấn' } : { text: `Phỏng vấn ${fmtPlainDateTime(r.exit.at)}` }),
  r.notice.short ? { key: true, text: `Báo trước thiếu ${r.notice.given}/${r.notice.required}` } : noticeText(r.notice) && { text: noticeText(r.notice) },
  { text: `Gửi ${relativeTime(r.createdAt)}` },
].filter(Boolean)
</script>

<template>
  <AppBar title="Nghỉ việc" :back="{ name: 'manage' }" />
  <main id="main" class="page">
    <States v-if="loading && !data" kind="loading" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
    <template v-else-if="data">
      <Segmented v-model="view" :options="options" legend="Nhóm đơn nghỉ việc" class="switch" />

      <!-- Việc của bạn: một nhóm cho mỗi việc, tiêu đề nhóm đã nói việc gì nên dòng không cần chip. -->
      <section v-if="view === 'todo'" aria-labelledby="g-title">
        <h2 id="g-title" class="visually-hidden">{{ GROUPS.todo.label }}</h2>
        <States v-if="!hasTasks" :icon="DoorOpen" :title="GROUPS.todo.empty" text="Đơn cần bạn duyệt, hẹn phỏng vấn hoặc kiểm bàn giao sẽ hiện ở đây." />

        <section v-if="decideRows.length" class="task" aria-labelledby="t-decide">
          <h3 id="t-decide" class="task__title">Chờ bạn duyệt</h3>
          <div class="group">
            <RouterLink v-for="r in decideRows" :key="r.id" :to="{ name: 'resignation', params: { id: r.id } }" class="item">
              <span class="avatar" aria-hidden="true">{{ initials(r.employee.name) }}</span>
              <span class="item__title">{{ r.employee.name }}</span>
              <ChevronRight :size="20" class="row__chev item__end" aria-hidden="true" />
              <span class="item__line num">{{ line(r) }}</span>
              <span v-if="r.reasonCategory" class="item__line reason">Lý do: {{ r.reasonCategory }}<template v-if="r.reasonNote"> · {{ r.reasonNote }}</template></span>
              <span class="item__meta num"><template v-for="(m, i) in decideMeta(r)" :key="i"><template v-if="i"> · </template><strong v-if="m.key">{{ m.text }}</strong><template v-else>{{ m.text }}</template></template></span>
            </RouterLink>
          </div>
        </section>

        <!-- Mỗi người nghỉ một dòng: việc cần làm ở dòng thứ hai (chữ đậm), ngày nghỉ gần nhất lên đầu. -->
        <section v-if="offboardRows.length" class="task" aria-labelledby="t-offboard">
          <h3 id="t-offboard" class="task__title">Phỏng vấn và bàn giao</h3>
          <div class="group">
            <RouterLink v-for="r in offboardRows" :key="r.id" :to="{ name: 'resignation', params: { id: r.id } }" class="item">
              <span class="avatar" aria-hidden="true">{{ initials(r.employee.name) }}</span>
              <span class="item__title">{{ r.employee.name }}</span>
              <!-- Ngày làm việc cuối luôn ở góc phải; sắp tới (từ 3 ngày trở xuống) thì thành chip hạn. -->
              <StatusChip v-if="dueChip(r)" :tone="dueChip(r).tone" :label="dueChip(r).label" />
              <span v-else class="item__end due num">Làm đến {{ shortDate(r.lastDay) }}</span>
              <span v-if="interviewText(r)" class="item__line num"><strong v-if="interviewText(r).key">{{ interviewText(r).text }}</strong><template v-else>{{ interviewText(r).text }}</template></span>
              <span class="item__line num"><strong v-if="clearText(r).key">{{ clearText(r).text }}</strong><template v-else>{{ clearText(r).text }}</template></span>
              <span v-if="r.reasonCategory" class="item__line reason">Lý do: {{ r.reasonCategory }}<template v-if="r.reasonNote"> · {{ r.reasonNote }}</template></span>
            </RouterLink>
          </div>
        </section>
      </section>

      <section v-else aria-labelledby="g-title">
        <h2 id="g-title" class="visually-hidden">{{ GROUPS[view].label }}</h2>
        <States v-if="!rows.length" :icon="DoorOpen" :title="GROUPS[view].empty" />
        <div v-else class="group">
          <RouterLink v-for="r in shown" :key="r.id" :to="{ name: 'resignation', params: { id: r.id } }" class="item">
            <span class="avatar" aria-hidden="true">{{ initials(r.employee.name) }}</span>
            <span class="item__title">{{ r.employee.name }}</span>
            <StatusChip :tone="chipOf(r).tone" :label="chipOf(r).label" />
            <span class="item__line num">{{ line(r) }}</span>
              <span v-if="r.reasonCategory" class="item__line reason">Lý do: {{ r.reasonCategory }}<template v-if="r.reasonNote"> · {{ r.reasonNote }}</template></span>
            <span class="item__meta num"><template v-for="(m, i) in meta(r)" :key="i"><template v-if="i"> · </template><strong v-if="m.key">{{ m.text }}</strong><template v-else>{{ m.text }}</template></template></span>
          </RouterLink>
        </div>
        <!-- Mốc tải thêm: lọt vào gần khung nhìn thì vẽ thêm một đợt. Nút chỉ để dùng khi không có IntersectionObserver. -->
        <div v-if="more" ref="sentinel" class="sentinel">
          <button v-if="!supported" type="button" class="btn btn--secondary btn--block" @click="loadMore">Xem thêm</button>
        </div>
      </section>
    </template>
  </main>
</template>

<style scoped>
.switch { margin-block-end: 12px; }
.sentinel { min-block-size: 1px; margin-block-start: 12px; }
.task + .task { margin-block-start: 20px; }
.due { font-size: var(--fs-meta); line-height: var(--lh-meta); color: var(--text-2); white-space: nowrap; }
.task__title { font-size: var(--fs-group); line-height: var(--lh-group); font-weight: 600; padding-inline: 4px; margin-block-end: 8px; }
</style>
