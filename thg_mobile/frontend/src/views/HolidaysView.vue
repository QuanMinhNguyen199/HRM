<script setup>
// Lịch nghỉ lễ (15/12/2026): ngày lễ trong năm theo Holiday List Phòng Nhân sự nhập trên Frappe HR (app chỉ đọc).
// Ai cũng xem được, kể cả người không chấm công. Kỳ sắp tới lên trước, kỳ đã qua ở dưới, chữ nhạt.
import { computed, ref, watch } from 'vue'
import AppBar from '@/components/AppBar.vue'
import States from '@/components/States.vue'
import HolidayItem from '@/components/HolidayItem.vue'
import { api } from '@/api/index.js'
import { useAsync } from '@/composables/useAsync.js'
import { todayStr } from '@/lib/dates.js'
import { ChevronLeft, ChevronRight, Flag } from '@/lib/icons.js'

const thisYear = Number(todayStr().slice(0, 4))
const year = ref(thisYear)
const { data, error, loading, run } = useAsync(() => api.getHolidays(year.value))
function go(n) { year.value += n; run() }
// Cuối năm, năm nay không còn ngày lễ nào: tự mở năm sau một lần để thấy ngay kỳ sắp tới (vẫn lùi lại được).
let jumped = false
watch(data, (d) => {
  if (jumped || !d || d.year !== thisYear) return
  jumped = true
  if (!d.periods.some((p) => p.to >= d.today)) go(1)
})
const upcoming = computed(() => (data.value?.periods ?? []).filter((p) => p.to >= data.value.today))
const past = computed(() => (data.value?.periods ?? []).filter((p) => p.to < data.value.today).reverse())
</script>

<template>
  <AppBar title="Lịch nghỉ lễ" :back="{ name: 'profile' }" />
  <main id="main" class="page">
    <div class="year">
      <button type="button" class="icon-btn icon-btn--plain" :disabled="year <= thisYear - 1 || loading" aria-label="Năm trước" @click="go(-1)">
        <ChevronLeft :size="20" aria-hidden="true" />
      </button>
      <h2 class="year__title num" aria-live="polite">Năm {{ year }}</h2>
      <button type="button" class="icon-btn icon-btn--plain" :disabled="year >= thisYear + 1 || loading" aria-label="Năm sau" @click="go(1)">
        <ChevronRight :size="20" aria-hidden="true" />
      </button>
    </div>

    <States v-if="loading && !data" kind="loading" :rows="3" />
    <States v-else-if="error && !data" kind="error" :error="error" @retry="run" />
    <States v-else-if="data && !data.periods.length" :icon="Flag" :title="`Chưa có ngày lễ năm ${year}`"
            text="Phòng Nhân sự chưa nhập lịch nghỉ lễ năm này trên Frappe HR." />
    <template v-else-if="data">
      <section v-if="upcoming.length" class="section" aria-labelledby="up-title">
        <div class="section__head"><h2 id="up-title" class="section__title">Sắp tới</h2></div>
        <div class="group">
          <HolidayItem v-for="p in upcoming" :key="p.from" :period="p" :today="data.today" />
        </div>
      </section>
      <section v-if="past.length" class="section" aria-labelledby="past-title">
        <div class="section__head"><h2 id="past-title" class="section__title">Đã qua</h2></div>
        <div class="group">
          <HolidayItem v-for="p in past" :key="p.from" :period="p" :today="data.today" />
        </div>
      </section>
      <p class="meta note">Theo lịch nghỉ lễ Phòng Nhân sự nhập trên Frappe HR, không gồm ngày nghỉ hằng tuần.</p>
    </template>
  </main>
</template>

<style scoped>
/* Thanh chọn năm: cách khối bên dưới 16px (trạng thái rỗng, đang tải, lỗi không có lề trên như .section). */
.year { display: flex; align-items: center; justify-content: space-between; gap: 8px; background: var(--surface); border-radius: var(--r-lg); padding: 4px; margin-block-end: 16px; }
.year + .section { margin-block-start: 12px; }
.year__title { font-size: var(--fs-group); font-weight: 600; line-height: var(--lh-group); }
.note { margin-block-start: 16px; padding-inline: 4px; }
</style>
