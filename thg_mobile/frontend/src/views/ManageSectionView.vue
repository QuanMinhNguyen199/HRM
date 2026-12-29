<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Inbox, ChevronRight, Plus, UserPlus, UsersThree, FileXls, LoaderCircle, CircleAlert, BriefcaseBusiness, Building, MapPin } from '@/lib/icons.js'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import StatusChip from '@/components/StatusChip.vue'
import Segmented from '@/components/Segmented.vue'
import FilterChips from '@/components/FilterChips.vue'
import { useQueryState } from '@/composables/useQueryState.js'
import { useProgressiveList } from '@/composables/useProgressiveList.js'
import AlertText from '@/components/AlertText.vue'
import ApplicantList from '@/components/ApplicantList.vue'
import AttendanceBoard from '@/components/AttendanceBoard.vue'
import BottomSheet from '@/components/BottomSheet.vue'
import { isTodo } from '@/lib/applicants.js'
import { api } from '@/api/index.js'
import { hasRole, can, canRequestHiring, decidesRequests, toast } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { REQUEST_KINDS, requestParts } from '@/lib/requests.js'
import { relativeTime, fmtDate } from '@/lib/dates.js'
import { fmtNumber, fmtScore, initials } from '@/lib/format.js'
import { isSeen } from '@/lib/seen.js'
import { reqCanDecide } from '@/lib/manageTodo.js'
import { reqChip, reqWait } from '@/lib/requisitions.js'

const route = useRoute()
const router = useRouter()
// Một mục của Quản lý trên một màn riêng (phương án C, 14/12/2026). Menu ở ManageView.vue; mục lấy từ route.meta.section,
// quyền xem mục do router kiểm tra (meta.role).
const isManager = hasRole('manager')
// Ai duyệt đề nghị tuyển dụng: người có quyền requisitions.decide (Ban Giám đốc, 24/12/2026).
const reqDecider = can('requisitions.decide')
const showApplicants = isManager || can('applicants.manage') || can('applicants.decide')
const SECTION_TITLES = { approvals: decidesRequests() ? 'Duyệt đơn' : 'Duyệt sửa giờ', team: 'Bộ phận', appraisal: 'Đánh giá', attendance: 'Chấm công công ty', hiring: 'Tuyển dụng' }
const tab = computed(() => route.meta.section)
// Chấm công toàn công ty: nút tải Excel nằm ở thanh trên, trạng thái lấy từ bảng chấm công (tháng, bộ phận đang lọc).
const board = ref(null)
const is = (s) => tab.value === s

// Chỉ tải dữ liệu của mục đang mở.
// Duyệt đơn: trưởng bộ phận duyệt đơn của nhóm, Ban Giám đốc duyệt đơn của trưởng bộ phận (28/12/2026); Phòng Nhân sự (quyền attendance.company) duyệt đơn sửa giờ vào – ra
// của toàn công ty (14/12/2026).
const hrApprover = can('attendance.company')
const approvals = useAsync(() => ((decidesRequests() || hrApprover) && is('approvals') ? api.listApprovals() : null))
const team = useAsync(() => (isManager && is('team') ? api.getTeam() : null))
const teamAppraisal = useAsync(() => (isManager && is('appraisal') ? api.getTeamAppraisals() : null))
// Nhóm theo việc của người quản lý: cần nhận xét trước, rồi đã nhận xét, cuối cùng là người chưa vào kỳ.
const appraisalGroups = computed(() => {
  const m = teamAppraisal.data.value?.members ?? []
  return [
    { key: 'todo', title: 'Cần bạn nhận xét', short: 'Cần nhận xét', rows: m.filter((x) => x.feedback?.status === 'pending') },
    { key: 'done', title: 'Đã nhận xét', short: 'Đã nhận xét', rows: m.filter((x) => x.feedback?.status === 'submitted') },
    { key: 'none', title: 'Chưa có trong kỳ đánh giá', short: 'Chưa vào kỳ', rows: m.filter((x) => !x.inCycle) },
  ].filter((g) => g.rows.length)
})
// Dòng phụ thứ nhất của một người trong kỳ: tự đánh giá và mục tiêu; người đã nghỉ việc chỉ ghi vậy.
const memberStatus = (m) => (m.left ? 'Đã nghỉ việc'
  : `${m.selfDone ? 'Đã tự đánh giá' : 'Chưa tự đánh giá'} · ${m.goalCount ? `${m.goalCount} mục tiêu` : 'chưa giao mục tiêu'}`)
const appraisalSummary = computed(() => {
  const m = (teamAppraisal.data.value?.members ?? []).filter((x) => x.inCycle && !x.left)
  if (!m.length) return ''
  const self = m.filter((x) => x.selfDone).length
  const fb = m.filter((x) => x.feedback?.status === 'submitted').length
  return `${self}/${m.length} người đã tự đánh giá · bạn đã nhận xét ${fb}/${m.length}`
})
const hiring = useAsync(() => (is('hiring') ? api.listRequisitions() : null))
// Hồ sơ ứng tuyển: Phòng Nhân sự sàng lọc và mời phỏng vấn, trưởng bộ phận cho ý kiến, Ban Giám đốc duyệt.
const applicants = useAsync(() => (is('hiring') && showApplicants ? api.listApplicants() : null))
const applicantTodo = computed(() => (applicants.data.value ?? []).filter(isTodo).length)
// Tin tuyển dụng đang đăng (16/12/2026, chuyển từ Tin tức sang đây): Phòng Nhân sự, trưởng bộ phận, Ban Giám đốc xem;
// người có quyền jobs.manage tạo tin bằng nút + ở thanh trên.
const canSeeJobs = hasRole('hr') || isManager || hasRole('director') || can('jobs.manage')
const canPostJobs = can('jobs.manage')
const jobs = useAsync(() => (is('hiring') && canSeeJobs ? api.listJobs() : null))

// Mục Tuyển dụng có ba phần: đề nghị tuyển dụng của trưởng bộ phận, hồ sơ ứng tuyển của người ngoài, tin đang đăng.
const HIRING_QUERY = { applicants: 'ho-so', jobs: 'tin-dang' }
const hiringView = computed({
  get: () => (route.query.xem === 'ho-so' && showApplicants ? 'applicants' : route.query.xem === 'tin-dang' && canSeeJobs ? 'jobs' : 'requisitions'),
  set: (v) => {
    const { xem, tin, nhom, ...rest } = route.query
    router.replace({ query: { ...rest, ...(HIRING_QUERY[v] ? { xem: HIRING_QUERY[v] } : {}) } })
  },
})
const barAction = computed(() => {
  if (tab.value !== 'hiring') return null
  if (hiringView.value === 'applicants') {
    return can('applicants.manage') ? { to: { name: 'applicant-new', query: jobFilter.value ? { tin: jobFilter.value } : {} }, aria: 'Thêm hồ sơ ứng tuyển' } : null
  }
  if (hiringView.value === 'jobs') return canPostJobs ? { to: { name: 'job-new' }, aria: 'Tạo tin tuyển dụng' } : null
  return canRequestHiring() ? { to: { name: 'requisition-new' }, aria: 'Đề nghị tuyển dụng mới' } : null
})
const jobFilter = computed(() => (typeof route.query.tin === 'string' ? route.query.tin : ''))

const pendingCount = computed(() => approvals.data.value?.pending.length ?? 0)

// Mỗi mục con chỉ hiện một danh sách; chip ở đầu chọn nhóm (?nhom=), thay cho nhiều nhóm xếp chồng phải cuộn dài.
const apView = useQueryState('nhom', ['pending', 'processed'], 'pending')
const apOptions = computed(() => [
  { value: 'pending', label: 'Chờ bạn duyệt', alert: pendingCount.value ? 'có đơn chờ bạn duyệt' : undefined },
  { value: 'processed', label: 'Đã xử lý' },
])
// Bộ phận: hai phần. "Hôm nay" trước đây trùng với Chấm công (Chấm công mở sẵn ngày hôm nay, có đủ người đi muộn,
// chưa chấm công, làm từ xa, nghỉ phép), nên bỏ (14/12/2026).
// Danh sách đơn của phần đang chọn, vẽ dần khi cuộn.
const apRows = computed(() => approvals.data.value?.[apView.value] ?? [])
const { shown: apShown, more: apMore, sentinel: apSentinel, supported: ioOk, loadMore: apLoadMore } = useProgressiveList(apRows, { resetOn: apView })
const teamView = useQueryState('nhom', ['attendance', 'leave'], 'attendance')
const teamOptions = [{ value: 'attendance', label: 'Chấm công' }, { value: 'leave', label: 'Phép năm' }]
const appraisalView = useQueryState('nhom', () => appraisalGroups.value.map((g) => g.key), () => appraisalGroups.value[0]?.key ?? 'todo')
const appraisalOptions = computed(() => appraisalGroups.value.map((g) => ({ value: g.key, label: g.short, alert: g.key === 'todo' ? 'có phiếu cần bạn nhận xét' : undefined })))
const appraisalGroup = computed(() => appraisalGroups.value.find((g) => g.key === appraisalView.value))
// Việc của bạn (15/12/2026): đề nghị chờ người này duyệt, và đề nghị đã duyệt mà người này phải đăng tin.
// Người chỉ gửi đề nghị (trưởng bộ phận) không có phần này. Đề nghị cũ đang tạm hoãn cũng chờ Ban Giám đốc quyết định
// (không còn tạm hoãn từ 24/12/2026), nên nằm trong Chờ bạn duyệt.
const reqHasTasks = reqDecider || can('jobs.manage')
const myDecide = (r) => reqCanDecide(r)
const myPost = (r) => can('jobs.manage') && r.status === 'approved' && !r.jobId
const reqTasks = computed(() => {
  const d = hiring.data.value
  if (!d) return []
  return [
    { key: 'decide', title: 'Chờ bạn duyệt', items: d.open.filter(myDecide) },
    { key: 'post', title: 'Chờ bạn đăng tin', items: d.processed.filter(myPost) },
  ].filter((g) => g.items.length)
})
const reqTodoCount = computed(() => reqTasks.value.reduce((n, g) => n + g.items.length, 0))
const reqView = useQueryState('nhom', reqHasTasks ? ['mine', 'open', 'processed'] : ['open', 'processed'], () => (reqHasTasks && reqTodoCount.value ? 'mine' : 'open'))
// Số việc của người này ở phần Đề nghị tuyển dụng (chấm đỏ ở thanh chọn).
const hiringTodo = reqTodoCount
// Đề nghị chờ người này quyết định mà người này chưa mở.
const unseenReq = (r) => myDecide(r) && !isSeen('requisition', r.id)
const reqOptions = computed(() => [
  ...(reqHasTasks ? [{ value: 'mine', label: 'Việc của bạn', alert: reqTodoCount.value ? 'có việc cần bạn làm' : undefined }] : []),
  // Đề nghị ở bước của người khác hoặc tạm hoãn.
  { value: 'open', label: 'Đang xét' },
  // Đã xử lý (16/12/2026): nhóm lưu trữ, mở bằng link "Đã xử lý" ở dòng đếm thay vì một chip.
])
// Đang xét duyệt và Đã xử lý không lặp lại đề nghị đã nằm trong Việc của bạn.
// Đề nghị đã duyệt mà chưa đăng tin vẫn còn người phải làm nên nằm ở Đang xét, như hồ sơ đã duyệt chờ mời phỏng vấn (25/12/2026).
const openOthers = computed(() => [...(hiring.data.value?.open ?? []), ...(hiring.data.value?.processed ?? [])]
  .filter((r) => reqWait(r) && !myDecide(r) && !myPost(r)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
const processedOthers = computed(() => (hiring.data.value?.processed ?? []).filter((r) => !reqWait(r)))
// Nhãn ngắn để ba phần vừa một hàng ở 360px; tên mục "Tuyển dụng" ở thanh trên đã nói đủ ngữ cảnh.
const hiringOptions = computed(() => [
  { value: 'requisitions', label: 'Đề nghị', alert: hiringTodo.value ? 'có việc cần bạn làm' : undefined },
  ...(showApplicants ? [{ value: 'applicants', label: 'Hồ sơ', alert: applicantTodo.value ? 'có hồ sơ cần xử lý' : undefined }] : []),
  ...(canSeeJobs ? [{ value: 'jobs', label: 'Tin đăng' }] : []),
])
// Giữ cấp chữ tiêu đề nhóm khi có hàng chip; tiêu đề mô tả nội dung, chip mô tả trạng thái.
const reqTitleIsChip = computed(() => reqOptions.value.length > 1 && reqOptions.value.some((o) => o.value === reqView.value))
// ----- Duyệt nhiều đơn (15/12/2026): chọn từng đơn hoặc chọn tất cả, duyệt hoặc từ chối một lần -----
// Đơn sửa giờ vào – ra không chọn được: mở từng đơn để xem giờ rồi duyệt.
const canBulk = (r) => r.kind !== 'checkin'
const selectable = computed(() => (approvals.data.value?.pending ?? []).filter(canBulk))
// Nói một lần ở đầu danh sách, chỉ khi danh sách lẫn cả đơn chọn được và đơn phải mở ra mới duyệt được. Danh sách
// toàn đơn sửa giờ (Phòng Nhân sự) không có ô chọn nào nên câu này thừa (người dùng chốt 23/12/2026).
const someNotBulk = computed(() => selectable.value.length > 0 && (approvals.data.value?.pending ?? []).some((r) => !canBulk(r)))
const selected = ref([])
const selectedRows = computed(() => selectable.value.filter((r) => selected.value.includes(r.id)))
const allSelected = computed(() => selectable.value.length > 0 && selectedRows.value.length === selectable.value.length)
const someSelected = computed(() => selectedRows.value.length > 0 && !allSelected.value)
const toggleAll = () => { selected.value = allSelected.value ? [] : selectable.value.map((r) => r.id) }
const bulkBar = computed(() => tab.value === 'approvals' && apView.value === 'pending' && selectedRows.value.length > 0)
const bulkSheet = ref(null)
const bulkDecision = ref('approved')
const bulkNote = ref('')
const bulkError = ref('')
const bulkBusy = ref(false)
function openBulk(d) {
  bulkDecision.value = d
  bulkError.value = ''
  bulkSheet.value.open()
}
const bulkNames = computed(() => {
  const names = [...new Set(selectedRows.value.map((r) => r.employeeName))]
  return names.length > 3 ? `${names.slice(0, 3).join(', ')} và ${names.length - 3} người khác` : names.join(', ')
})
async function confirmBulk() {
  if (bulkDecision.value === 'rejected' && !bulkNote.value.trim()) {
    bulkError.value = 'Nhập lý do từ chối để người gửi biết cần sửa gì.'
    document.getElementById('bulk-note')?.focus()
    return
  }
  bulkBusy.value = true
  try {
    // Kỳ nghỉ tách hai đơn: xử lý một đơn là đơn kia đi theo, nên chỉ gửi một đơn của mỗi cặp.
    const ids = []
    const covered = new Set()
    for (const r of selectedRows.value) {
      if (covered.has(r.id)) continue
      ids.push(r.id)
      if (r.fields.pairId) covered.add(r.fields.pairId)
    }
    const res = await api.decideRequests(ids, bulkDecision.value, bulkDecision.value === 'rejected' ? bulkNote.value : '')
    const total = selectedRows.value.length
    bulkSheet.value.close()
    bulkNote.value = ''
    selected.value = res.failed.map((f) => f.id)
    const verb = bulkDecision.value === 'approved' ? 'duyệt' : 'từ chối'
    if (res.failed.length) toast(`Đã ${verb} ${total - res.failed.length} đơn. ${res.failed.length} đơn chưa xử lý được: ${res.failed[0].error}`, 'error')
    else toast(`Đã ${verb} ${total} đơn`, 'success')
    await approvals.run()
  } catch (e) {
    bulkError.value = e.message
  } finally {
    bulkBusy.value = false
  }
}
const reqLine = (r) => `${r.department} · cần ${r.positions} người`

</script>

<template>
  <AppBar :title="SECTION_TITLES[tab]" :back="{ name: 'manage' }">
    <!-- Thao tác tạo của Tuyển dụng nằm ở thanh trên (như nút thêm của ứng dụng iOS/Android), không chen giữa thanh chọn
         và danh sách. Đổi theo phần đang xem. -->
    <template v-if="barAction" #actions>
      <RouterLink :to="barAction.to" class="bar-action" :aria-label="barAction.aria" :title="barAction.aria">
        <Plus :size="24" aria-hidden="true" />
      </RouterLink>
    </template>
    <template v-else-if="tab === 'attendance' && board?.canExport" #actions>
      <button type="button" class="bar-action bar-action--excel" :disabled="board.exporting" :aria-busy="board.exporting"
        :aria-label="board.exportLabel" :title="board.exportLabel" @click="board.exportMonth()">
        <LoaderCircle v-if="board.exporting" :size="24" class="spin" aria-hidden="true" />
        <FileXls v-else :size="24" aria-hidden="true" />
      </button>
    </template>
  </AppBar>
  <main id="main" class="page" :class="{ 'page--with-action': bulkBar }">

    <!-- Duyệt đơn -->
    <template v-if="tab === 'approvals'">
      <States v-if="approvals.loading.value && !approvals.data.value" kind="loading" />
      <States v-else-if="approvals.error.value && !approvals.data.value" kind="error" :error="approvals.error.value" @retry="approvals.run" />
      <template v-else-if="approvals.data.value">
        <Segmented v-model="apView" :options="apOptions" legend="Nhóm đơn" class="switch" />
        <section v-if="apView === 'pending'" aria-labelledby="p-title">
          <h2 id="p-title" class="visually-hidden">Chờ bạn duyệt</h2>
          <States v-if="!pendingCount" :icon="Inbox" title="Không có đơn chờ duyệt" />
          <template v-else>
            <!-- Chọn tất cả + số đơn. Ô chọn tất cả ở trạng thái lửng khi mới chọn một phần. -->
            <div v-if="selectable.length || someNotBulk" class="sel-head">
              <span v-if="selectedRows.length" class="meta num sel-count">Đã chọn {{ selectedRows.length }} đơn</span>
              <label v-if="selectable.length" class="sel-check">
                <input type="checkbox" :checked="allSelected" :indeterminate.prop="someSelected" @change="toggleAll" />
                <span>Chọn tất cả</span>
              </label>
              <span v-if="!selectedRows.length && someNotBulk" class="meta sel-note">Đơn sửa giờ vào – ra: mở đơn để duyệt</span>
            </div>
            <div class="group">
              <div v-for="r in apShown" :key="r.id" class="sel-row">
                <label v-if="canBulk(r)" class="sel-row__check">
                  <input v-model="selected" type="checkbox" :value="r.id" :aria-label="`Chọn đơn ${REQUEST_KINDS[r.kind].label.toLowerCase()} của ${r.employeeName}`" />
                </label>
                <RouterLink
                  :to="{ name: 'approval-detail', params: { id: r.id } }"
                  class="item sel-row__item"
                  :class="{ 'item--unseen': !isSeen('approval', r.id) }"
                >
                  <!-- Đơn không chọn được (sửa giờ) có ảnh đại diện ở chỗ ô chọn, như tab Đã xử lý (23/12/2026). -->
                  <span v-if="!canBulk(r)" class="avatar" aria-hidden="true">{{ initials(r.employeeName) }}</span>
                  <span class="item__title"><AlertText :text="r.employeeName" :alert="isSeen('approval', r.id) ? '' : 'chưa xem'" /></span>
                  <ChevronRight :size="20" class="row__chev item__end" aria-hidden="true" />
                  <span class="item__line"><strong>{{ REQUEST_KINDS[r.kind].label }}</strong> · <span class="num">{{ requestParts(r).when }}</span></span>
                  <!-- Lý do đưa ra ngoài thẻ (15/12/2026) để duyệt nhanh không cần mở từng đơn. -->
                  <span v-if="r.fields.reason" class="item__line reason">Lý do: {{ r.fields.reason }}</span>
                  <span class="item__meta">{{ [requestParts(r).detail, `Gửi ${relativeTime(r.createdAt)}`].filter(Boolean).join(' · ') }}</span>
                </RouterLink>
              </div>
            </div>
          </template>
        </section>

        <section v-else aria-labelledby="d-title">
          <h2 id="d-title" class="visually-hidden">Đã xử lý gần đây</h2>
          <States v-if="!approvals.data.value.processed.length" :icon="Inbox" title="Chưa có đơn đã xử lý" />
          <div v-else class="group">
            <RouterLink v-for="r in apShown" :key="r.id" :to="{ name: 'approval-detail', params: { id: r.id } }" class="item">
              <span class="avatar" aria-hidden="true">{{ initials(r.employeeName) }}</span>
              <span class="item__title">{{ r.employeeName }}</span>
              <StatusChip :status="r.status" />
              <span class="item__line"><strong>{{ REQUEST_KINDS[r.kind].label }}</strong> · <span class="num">{{ requestParts(r).when }}</span></span>
              <span v-if="r.fields.reason" class="item__line reason">Lý do: {{ r.fields.reason }}</span>
              <span v-if="requestParts(r).detail" class="item__meta">{{ requestParts(r).detail }}</span>
            </RouterLink>
          </div>
        </section>
        <div v-if="apMore" ref="apSentinel" class="sentinel">
          <button v-if="!ioOk" type="button" class="btn btn--secondary btn--block" @click="apLoadMore">Xem thêm</button>
        </div>
      </template>

    </template>

    <!-- Đánh giá nhân viên: mỗi người một mẫu theo cấp bậc (Appraisal Template) -->
    <template v-else-if="tab === 'appraisal'">
      <States v-if="teamAppraisal.loading.value && !teamAppraisal.data.value" kind="loading" />
      <States v-else-if="teamAppraisal.error.value && !teamAppraisal.data.value" kind="error" :error="teamAppraisal.error.value" @retry="teamAppraisal.run" />
      <template v-else-if="teamAppraisal.data.value">
        <States
          v-if="!appraisalSummary"
          :icon="UsersThree"
          title="Chưa có kỳ đánh giá đang mở"
          text="Khi Phòng Nhân sự mở kỳ và gán mẫu theo cấp bậc, cả nhóm sẽ hiện ở đây."
        />
        <template v-else>
        <Segmented v-if="appraisalOptions.length > 1" v-model="appraisalView" :options="appraisalOptions" legend="Nhóm nhân viên" class="switch" />
        <section v-if="appraisalGroup" :key="appraisalGroup.key" :aria-labelledby="`ap-${appraisalGroup.key}`">
          <h2 :id="`ap-${appraisalGroup.key}`" class="visually-hidden">{{ appraisalGroup.title }}</h2>
          <div class="group">
            <!-- Mở một người: mục tiêu (giao, cập nhật tiến độ) và phiếu nhận xét (15/12/2026). -->
            <component
              :is="m.inCycle ? 'RouterLink' : 'div'"
              v-for="m in appraisalGroup.rows"
              :key="m.employee.id"
              :to="m.left ? { name: 'feedback', params: { id: m.feedback.taskId } } : m.inCycle ? { name: 'member-appraisal', params: { id: m.employee.id } } : undefined"
              class="item"
            >
              <span class="avatar" aria-hidden="true">{{ initials(m.employee.name) }}</span>
              <span class="item__title">{{ m.employee.name }}</span>
              <!-- Trạng thái đã nói ở tiêu đề nhóm nên dòng không gắn nhãn lặp lại. -->
              <ChevronRight v-if="m.inCycle" :size="20" class="row__chev item__end" aria-hidden="true" />
              <span class="item__line">{{ m.employee.designation }}<template v-if="m.template"> · cấp {{ m.template.level || m.template.title }}</template></span>
              <!-- Hai dòng phụ (người dùng chốt 22/12/2026): tình trạng của người đó, rồi việc của bạn (hạn hoặc điểm đã chấm).
                   Người đã nghỉ việc chỉ còn phiếu đã gửi để tra lại, mở thẳng phiếu. -->
              <template v-if="m.inCycle">
                <span class="item__meta">{{ memberStatus(m) }}</span>
                <span class="item__meta num">
                  <template v-if="m.feedback.status === 'submitted'">Điểm bạn chấm {{ fmtScore(m.feedback.score) }}/5</template>
                  <template v-else>Hạn {{ fmtDate(m.dueDate) }}</template>
                </span>
              </template>
              <span v-else class="item__meta">Phòng Nhân sự chưa gán mẫu đánh giá</span>
            </component>
          </div>
        </section>
        </template>
      </template>
    </template>

    <!-- Chấm công toàn công ty (Phòng Nhân sự) -->
    <template v-else-if="tab === 'attendance'">
      <AttendanceBoard ref="board" scope="company" />
    </template>

    <!-- Tuyển dụng: đề nghị tuyển dụng (Job Requisition) và hồ sơ ứng tuyển -->
    <template v-else-if="tab === 'hiring'">
      <Segmented v-if="hiringOptions.length > 1" v-model="hiringView" :options="hiringOptions" legend="Phần tuyển dụng" class="switch" />

      <ApplicantList
        v-if="hiringView === 'applicants'"
        :items="applicants.data.value"
        :error="applicants.error.value"
        :loading="applicants.loading.value"
        :job="jobFilter"
        @retry="applicants.run"
      />

      <!-- Tin đăng: tin tuyển dụng đang đăng, mở tin để xem, sửa hoặc gỡ. -->
      <section v-else-if="hiringView === 'jobs'" aria-labelledby="h-jobs">
        <h2 id="h-jobs" class="visually-hidden">Tin đăng</h2>
        <States v-if="jobs.loading.value && !jobs.data.value" kind="loading" />
        <States v-else-if="jobs.error.value && !jobs.data.value" kind="error" :error="jobs.error.value" @retry="jobs.run" />
        <States
          v-else-if="!jobs.data.value?.length"
          :icon="BriefcaseBusiness"
          title="Chưa có vị trí đang tuyển"
          :text="canPostJobs ? 'Có thể đăng tin từ đề nghị đã duyệt.' : ''"
        />
        <div v-else class="group">
          <RouterLink v-for="j in jobs.data.value" :key="j.id" :to="{ name: 'job', params: { id: j.id } }" class="item">
            <span class="item__title">{{ j.title }}</span>
            <ChevronRight :size="20" class="row__chev item__end" aria-hidden="true" />
            <span class="item__line icon-facts">
              <span v-if="j.department"><Building :size="16" aria-hidden="true" /><span class="visually-hidden">Bộ phận</span> {{ j.department }}</span>
              <span v-if="j.location"><MapPin :size="16" aria-hidden="true" /><span class="visually-hidden">Địa điểm</span> {{ j.location }}</span>
            </span>
            <span class="item__meta">Đăng {{ relativeTime(j.postedAt ?? `${j.postedOn}T02:00:00Z`) }}</span>
          </RouterLink>
        </div>
      </section>

      <template v-else>
      <States v-if="hiring.loading.value && !hiring.data.value" kind="loading" />
      <States v-else-if="hiring.error.value && !hiring.data.value" kind="error" :error="hiring.error.value" @retry="hiring.run" />
      <template v-else-if="hiring.data.value">
        <FilterChips v-if="reqOptions.length > 1" v-model="reqView" :options="reqOptions" legend="Nhóm đề nghị tuyển dụng" />
        <div v-if="reqView !== 'mine' || !reqTasks.length" class="section__head">
          <h2 :class="reqTitleIsChip ? 'grp__title' : 'section__title'">{{ reqView === 'processed' ? 'Đề nghị đã xử lý' : 'Nhu cầu tuyển dụng' }}</h2>
          <RouterLink v-if="reqView !== 'processed' && processedOthers.length" :to="{ query: { ...$route.query, nhom: 'processed' } }" class="section__link">Đã xử lý<ChevronRight :size="16" aria-hidden="true" /></RouterLink>
          <RouterLink v-else-if="reqView === 'processed' && reqOptions.length < 2" :to="{ query: { ...$route.query, nhom: 'open' } }" class="section__link">Đang xét<ChevronRight :size="16" aria-hidden="true" /></RouterLink>
        </div>
        <!-- Việc của bạn: một nhóm cho mỗi việc, tiêu đề nhóm đã nói việc gì nên dòng không cần chip. -->
        <section v-if="reqView === 'mine'" aria-labelledby="h-mine">
          <h2 id="h-mine" class="visually-hidden">Việc của bạn</h2>
          <States v-if="!reqTasks.length" :icon="UserPlus" title="Không có việc cần làm" />
          <section v-for="(g, index) in reqTasks" :key="g.key" class="task" :aria-labelledby="`rt-${g.key}`">
            <div class="section__head">
              <h3 :id="`rt-${g.key}`" class="grp__title">{{ g.title }}</h3>
              <RouterLink v-if="index === 0 && processedOthers.length" :to="{ query: { ...$route.query, nhom: 'processed' } }" class="section__link">Đã xử lý<ChevronRight :size="16" aria-hidden="true" /></RouterLink>
            </div>
            <div class="group">
              <RouterLink
                v-for="r in g.items"
                :key="r.id"
                :to="{ name: 'requisition', params: { id: r.id } }"
                class="item"
                :class="{ 'item--unseen': unseenReq(r) }"
              >
                <span class="item__title"><AlertText :text="r.designation" :alert="unseenReq(r) ? 'chưa xem' : ''" /></span>
                <ChevronRight :size="20" class="row__chev item__end" aria-hidden="true" />
                <span class="item__line num">{{ reqLine(r) }}</span>
                <span v-if="r.reason" class="item__line reason">Lý do: {{ r.reason }}</span>
                <span class="item__meta">{{ r.requestedBy }} · gửi {{ relativeTime(r.createdAt) }}</span>
              </RouterLink>
            </div>
          </section>
        </section>

        <section v-else-if="reqView === 'open'" aria-labelledby="h-open">
          <h2 id="h-open" class="visually-hidden">Đang xét duyệt</h2>
          <States
            v-if="!openOthers.length"
            :icon="UserPlus"
            :title="reqDecider ? 'Không có đề nghị nào ở bước khác' : 'Chưa có đề nghị nào đang chờ'"
            :text="reqDecider ? '' : 'Bấm + để gửi đề nghị cho Ban Giám đốc.'"
          />
          <div v-else class="group">
            <RouterLink v-for="r in openOthers" :key="r.id" :to="{ name: 'requisition', params: { id: r.id } }" class="item">
              <span class="item__title">{{ r.designation }}</span>
              <ChevronRight :size="20" class="row__chev item__end" aria-hidden="true" />
              <span class="item__line num">{{ reqLine(r) }}</span>
                <span v-if="r.reason" class="item__line reason">Lý do: {{ r.reason }}</span>
              <!-- Bước đang chờ, cùng chữ với màn chi tiết; cách ghi giống danh sách hồ sơ ứng tuyển. -->
              <span class="item__meta">{{ reqChip(r).label }} · gửi {{ relativeTime(r.createdAt) }}</span>
            </RouterLink>
          </div>
        </section>

        <section v-else aria-labelledby="h-done">
          <h2 id="h-done" class="visually-hidden">Đã xử lý</h2>
          <States v-if="!processedOthers.length" :icon="UserPlus" title="Chưa có đề nghị đã xử lý" />
          <div v-else class="group">
            <RouterLink v-for="r in processedOthers" :key="r.id" :to="{ name: 'requisition', params: { id: r.id } }" class="item">
              <span class="item__title">{{ r.designation }}</span>
              <StatusChip v-if="reqChip(r)" :tone="reqChip(r).tone" :label="reqChip(r).label" />
              <StatusChip v-else :status="r.status" />
              <span class="item__line num">{{ reqLine(r) }}</span>
                <span v-if="r.reason" class="item__line reason">Lý do: {{ r.reason }}</span>
            </RouterLink>
          </div>
        </section>
      </template>
      </template>
    </template>

    <!-- Bộ phận -->
    <template v-else-if="tab === 'team'">
      <States v-if="team.loading.value && !team.data.value" kind="loading" />
      <States v-else-if="team.error.value && !team.data.value" kind="error" :error="team.error.value" @retry="team.run" />
      <template v-else-if="team.data.value">
        <Segmented v-model="teamView" :options="teamOptions" legend="Thông tin bộ phận" class="switch" />
        <section v-if="teamView === 'attendance'" aria-label="Chấm công của bộ phận">
          <AttendanceBoard scope="team" />
        </section>

        <section v-else aria-labelledby="l-title">
          <h2 id="l-title" class="visually-hidden">Quỹ phép năm của nhóm</h2>
          <p class="meta legend">
            <span class="key key--used" aria-hidden="true"></span> Đã dùng
            <span class="key key--pending" aria-hidden="true"></span> Chờ duyệt
            <span class="key key--left" aria-hidden="true"></span> Còn lại
          </p>

          <div class="group">
            <div v-for="m in team.data.value.leave" :key="m.id" class="bal">
              <div class="bal__head">
                <span class="bal__name">{{ m.name }}</span>
                <span v-if="m.remaining == null" class="bal__left">Chưa có phép năm</span>
                <span v-else class="num bal__left"><strong>{{ fmtNumber(Math.max(0, m.remaining)) }}</strong> / {{ fmtNumber(m.allocated) }} ngày còn lại</span>
              </div>
              <div
                v-if="m.remaining != null"
                class="bar"
                role="img"
                :aria-label="`Đã dùng ${fmtNumber(m.used)}, chờ duyệt ${fmtNumber(m.pending)}, còn lại ${fmtNumber(m.remaining)} trên ${fmtNumber(m.allocated)} ngày`"
              >
                <span class="bar__used" :style="{ inlineSize: `${(m.used / m.allocated) * 100}%` }" />
                <span class="bar__pending" :style="{ inlineSize: `${(m.pending / m.allocated) * 100}%` }" />
              </div>
            </div>
          </div>
        </section>
      </template>
    </template>
  </main>

  <!-- Duyệt nhiều đơn: chỉ hiện khi đã chọn ít nhất một đơn. -->
  <div v-if="bulkBar" class="action-bar" v-bar-height="'--action-space'">
    <div class="btn-row">
      <button type="button" class="btn btn--secondary" @click="openBulk('rejected')">Từ chối</button>
      <button type="button" class="btn btn--primary" @click="openBulk('approved')">Duyệt {{ selectedRows.length }} đơn</button>
    </div>
  </div>

  <!-- Tiêu đề nói thao tác và số đơn, nút chỉ ghi Xác nhận (24/12/2026). -->
  <BottomSheet ref="bulkSheet" :title="`${bulkDecision === 'rejected' ? 'Từ chối' : 'Duyệt'} ${selectedRows.length} đơn`">
    <p class="lead bulk-lead">{{ selectedRows.length }} đơn của {{ bulkNames }}.</p>
    <!-- Duyệt thì chỉ xác nhận, không ghi chú; chỉ từ chối mới có ô lý do (người dùng chốt 29/12/2026). -->
    <div v-if="bulkDecision === 'rejected'" class="field">
      <label class="field__label" for="bulk-note">Lý do từ chối <span class="field__req" aria-hidden="true">*</span></label>
      <textarea id="bulk-note" v-model="bulkNote" class="textarea" rows="3" maxlength="500" required :aria-invalid="!!bulkError || undefined" aria-describedby="bulk-err" @input="bulkError = ''" />
      <span v-if="bulkError" id="bulk-err" class="field__error" role="alert"><CircleAlert :size="16" aria-hidden="true" />{{ bulkError }}</span>
    </div>
    <p v-else-if="bulkError" class="notice notice--error" role="alert"><CircleAlert :size="18" aria-hidden="true" />{{ bulkError }}</p>
    <template #footer>
      <button type="button" class="btn btn--block" :class="bulkDecision === 'rejected' ? 'btn--danger' : 'btn--primary'" :disabled="bulkBusy" @click="confirmBulk">
        <LoaderCircle v-if="bulkBusy" :size="18" class="spin" aria-hidden="true" />
        Xác nhận
      </button>
    </template>
  </BottomSheet>
</template>

<style scoped>
.switch { margin-block-end: 16px; }
.bulk-lead { margin-block-end: 16px; }
.task + .task { margin-block-start: 20px; }
.section__head .section__link { margin-inline-start: auto; }
.section__head:has(> .visually-hidden:only-child) { margin-block-end: 0; }
.section__head .grp__title { margin: 0; padding: 0; min-inline-size: 0; }
.sentinel { min-block-size: 1px; margin-block-start: 12px; }

.legend { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; margin-block-end: 8px; padding-inline: 4px; }
.key { inline-size: 10px; block-size: 10px; border-radius: 2px; margin-inline-start: 8px; }
.key:first-child { margin-inline-start: 0; }
.key--used { background: var(--data-used); }
.key--pending { background: var(--data-pending); }
.key--left { background: var(--skeleton); }

.bal { padding: 12px 16px; }
.bal + .bal { border-block-start: 1px solid var(--hairline); }
.bal__head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px; margin-block-end: 8px; }
.bal__name { font-weight: 600; }
.bal__left { color: var(--text-2); font-size: var(--fs-label); line-height: var(--lh-label); }
.bal__left strong { color: var(--ink); }
.bar { display: flex; block-size: 8px; border-radius: 4px; background: var(--skeleton); overflow: hidden; }
.bar__used { background: var(--data-used); }
.bar__pending { background: var(--data-pending); }
</style>
