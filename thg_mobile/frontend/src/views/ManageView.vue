<script setup>
// Quản lý dạng menu (phương án C, người dùng chọn 14/12/2026): mỗi mục mở một màn riêng (ManageSectionView.vue).
// Thứ tự mục cố định để quen tay. Việc đang chờ chỉ hiện bằng chấm đỏ cạnh tên mục, không ghi số
// (người dùng chọn 14/12/2026); số việc xem khi mở mục. Dòng phụ chỉ có khi nói thêm điều tên mục chưa nói
// (DESIGN.md, Bớt dòng phụ; 16/12/2026).
import { computed } from 'vue'
import { ChevronRight, Inbox, UsersThree, Award, Clock, UserPlus, DoorOpen, Walk, UserList, ClipboardCheck, ForkKnife } from '@/lib/icons.js'
import { FEATURES } from '@/lib/features.js'
import AppBar from '@/components/AppBar.vue'
import AlertText from '@/components/AlertText.vue'
import TeamLeaveOutlook from '@/components/TeamLeaveOutlook.vue'
import { api } from '@/api/index.js'
import { hasRole, hasAnyRole, can, allowed } from '@/stores/session.js'
import { useAsync } from '@/composables/useAsync.js'
import { manageTodo, HIRING_ACCESS } from '@/lib/manageTodo.js'

const isManager = hasRole('manager')
// Việc đang chờ lấy từ get_home, cùng nguồn với số trên tab. Lỗi hoặc đang tải: menu vẫn dùng được, chỉ thiếu chấm.
const { data } = useAsync(() => api.getHome())

const items = computed(() => {
  const t = manageTodo(data.value ?? {})
  const list = []
  // Phòng Nhân sự duyệt đơn sửa giờ vào – ra của toàn công ty (14/12/2026), trưởng bộ phận duyệt các đơn khác của nhóm.
  const hrApprover = can('attendance.company')
  if (isManager || hrApprover) {
    // Trưởng bộ phận chỉ duyệt đơn của nhóm: tên mục đã đủ. Phòng Nhân sự chỉ duyệt đơn sửa giờ vào – ra: ghi rõ.
    const sub = isManager && hrApprover ? 'Đơn của nhóm, đơn sửa giờ vào – ra' : isManager ? '' : 'Đơn sửa giờ vào – ra'
    list.push({ to: 'manage-approvals', icon: Inbox, title: 'Duyệt đơn', todo: t.approvals, sub })
  }
  if (isManager) {
    list.push({ to: 'manage-team', icon: UsersThree, title: 'Bộ phận', sub: 'Chấm công, phép năm' })
    list.push({ to: 'manage-appraisal', icon: Award, title: 'Đánh giá', todo: t.appraisal })
  }
  if (can('attendance.company')) list.push({ to: 'manage-attendance', icon: Clock, title: 'Chấm công công ty', sub: 'Đi muộn, thiếu giờ, sửa giờ chấm công' })
  if (allowed(['manager', 'director'])) list.push({ to: 'manage-outings', icon: Walk, title: 'Ra ngoài' })
  if (allowed(HIRING_ACCESS)) list.push({ to: 'manage-hiring', icon: UserPlus, title: 'Tuyển dụng', todo: t.hiring, sub: 'Đề nghị, hồ sơ ứng tuyển, tin đăng' })
  // Cơm trưa: số suất theo ngày để đặt cơm, tổng theo kỳ lương (Phòng Nhân sự, Kế toán).
  if (allowed(['hr', 'accounts'])) list.push({ to: 'manage-lunch', icon: ForkKnife, title: 'Cơm trưa', sub: 'Số suất theo ngày, trừ lương theo kỳ' })
  // Phiếu xác nhận ngày công: Kế toán hoặc người có quyền chấm công toàn công ty phát hành và theo dõi.
  if (allowed(['attendance.company', 'accounts'])) list.push({ to: 'manage-workdays', icon: ClipboardCheck, title: 'Ngày công', todo: t.workdays })
  // Đơn xin nghỉ việc: người duyệt ba bước, và Kế toán theo dõi phần bàn giao tài chính.
  if (FEATURES.resignation && hasAnyRole(['manager', 'hr', 'director', 'accounts'])) {
    list.push({
      to: 'manage-resignations', icon: DoorOpen, title: 'Nghỉ việc', todo: t.resignations,
      sub: hasAnyRole(['manager', 'hr', 'director']) ? '' : 'Bàn giao tài chính khi nghỉ việc',
    })
  }
  // Ban Giám đốc (quyền employees.manage): danh sách nhân viên, vai trò và quyền.
  if (can('employees.manage')) list.push({ to: 'manage-employees', icon: UserList, title: 'Nhân viên', sub: 'Vai trò, trưởng bộ phận, quyền trên app' })
  return list
})
</script>

<template>
  <AppBar title="Quản lý" large />
  <main id="main" class="page page--with-tabs">
    <TeamLeaveOutlook v-if="isManager" />
    <nav aria-label="Mục quản lý">
      <div class="group">
        <RouterLink v-for="it in items" :key="it.to" :to="{ name: it.to }" class="row row--has-icon">
          <span class="row__icon" aria-hidden="true"><component :is="it.icon" :size="20" /></span>
          <span class="row__body">
            <span class="row__title"><AlertText :text="it.title" :alert="it.todo ? 'có việc chờ bạn' : ''" /></span>
            <span v-if="it.sub" class="row__sub">{{ it.sub }}</span>
          </span>
          <ChevronRight :size="20" class="row__chev" aria-hidden="true" />
        </RouterLink>
      </div>
    </nav>
  </main>
</template>
