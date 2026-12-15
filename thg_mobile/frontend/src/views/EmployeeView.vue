<script setup>
import { Mail, Phone } from '@/lib/icons.js'
import { computed } from 'vue'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { fmtDate, today, pd } from '@/lib/dates.js'
import { initials } from '@/lib/format.js'

const { data: e, error, loading, run } = useAsync(() => api.getEmployee())

const tenure = computed(() => {
  if (!e.value?.dateOfJoining) return ''
  const d = pd(e.value.dateOfJoining).until(today(), { largestUnit: 'year' })
  const parts = []
  if (d.years) parts.push(`${d.years} năm`)
  if (d.months) parts.push(`${d.months} tháng`)
  return parts.join(' ') || 'Dưới 1 tháng'
})
const GENDER = { Male: 'Nam', Female: 'Nữ', Other: 'Khác' }
const groups = computed(() => {
  const x = e.value
  if (!x) return []
  return [
    // Giới tính: trường chuẩn Employee.gender của Frappe (Male/Female hoặc tên THG tự đặt).
    { title: 'Cá nhân', rows: [['Giới tính', GENDER[x.gender] ?? x.gender ?? '']] },
    { title: 'Công việc', rows: [['Mã nhân viên', x.id], ['Công ty', x.company], ['Nơi làm việc', x.branch], ['Quản lý trực tiếp', x.reportsTo], ['Ca làm việc', x.shift]] },
    { title: 'Hợp đồng', rows: [['Loại', x.employmentType], ['Ngày vào làm', fmtDate(x.dateOfJoining)], ['Thâm niên', tenure.value]] },
  ]
})
</script>

<template>
  <AppBar :heading="false" title="Hồ sơ nhân viên" :back="{ name: 'profile' }" />
  <main id="main" class="page">
    <States v-if="loading && !e" kind="loading" :rows="4" />
    <States v-else-if="error && !e" kind="error" :error="error" @retry="run" />
    <template v-else-if="e">
      <header class="head">
        <span class="avatar avatar--xl" aria-hidden="true">{{ initials(e.name) }}</span>
        <div class="head__body">
          <h1 class="head__name">{{ e.name }}</h1>
          <p class="head__job">{{ e.designation }}</p>
          <p class="lead">{{ e.department }}</p>
        </div>
      </header>
      <section v-for="g in groups" :key="g.title" class="section" :aria-labelledby="`g-${g.title}`">
        <h2 :id="`g-${g.title}`" class="section__title">{{ g.title }}</h2>
        <div class="group">
          <dl class="kv">
            <template v-for="[k, v] in g.rows" :key="k">
              <dt>{{ k }}</dt>
              <dd class="num">{{ v || '—' }}</dd>
            </template>
          </dl>
        </div>
      </section>
      <!-- Liên hệ: icon thay nhãn "Email công ty", "Điện thoại"; giá trị dài có cả dòng, không bị bẻ giữa chừng. -->
      <section class="section" aria-labelledby="g-contact">
        <h2 id="g-contact" class="section__title">Liên hệ</h2>
        <div class="group">
          <div class="row row--has-icon">
            <span class="row__icon"><Mail :size="20" aria-hidden="true" /></span>
            <span class="row__body"><span class="visually-hidden">Email công ty: </span><span class="contact">{{ e.email || '—' }}</span></span>
          </div>
          <div class="row row--has-icon">
            <span class="row__icon"><Phone :size="20" aria-hidden="true" /></span>
            <span class="row__body"><span class="visually-hidden">Điện thoại: </span><span class="contact num">{{ e.phone || '—' }}</span></span>
          </div>
        </div>
      </section>
      <p class="meta note">Thông tin lấy từ hồ sơ trên Frappe HR. Cần sửa, bạn liên hệ Phòng Nhân sự.</p>
    </template>
  </main>
</template>

<style scoped>
.head { display: flex; gap: 16px; align-items: center; padding: 20px; background: var(--surface); border-radius: var(--r-lg); }
.head__body { min-inline-size: 0; display: grid; gap: 2px; }
.head__job { font-weight: 500; }
@container page (inline-size < 15em) { .head { flex-direction: column; align-items: start; } }
.head__name { font-size: var(--fs-entity); font-weight: 600; line-height: var(--lh-entity); }
.kv dd { overflow-wrap: break-word; }
.contact { font-weight: 500; overflow-wrap: anywhere; }
.note { padding: 4px; }
</style>
