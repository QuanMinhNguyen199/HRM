<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronLeft, WifiOff } from '@/lib/icons.js'
import { session } from '@/stores/session.js'

const props = defineProps({
  title: { type: String, default: '' },
  back: { type: [Boolean, String, Object], default: false },
  large: { type: Boolean, default: false },
  // false khi nội dung màn đã có h1 riêng (tiêu đề đơn, tên bài…), để mỗi màn chỉ có một h1.
  heading: { type: Boolean, default: true },
})
const router = useRouter()

function goBack() {
  // Quay về màn trước nếu có lịch sử trong app; nếu mở thẳng từ link thì về màn cha.
  if (window.history.state?.back) router.back()
  else router.replace(typeof props.back === 'boolean' ? { name: 'home' } : props.back)
}

// Header đặc cùng màu nền; chỉ hiện đường kẻ khi nội dung đã cuộn xuống dưới nó.
const scrolled = ref(false)
const onScroll = () => { scrolled.value = window.scrollY > 4 }

// Header dùng position: fixed thay cho sticky. Với sticky, Chrome trên máy có tỉ lệ điểm ảnh lẻ
// (vd. Pixel 2,625) vẽ nội dung đang cuộn đè lên vài điểm ảnh trên cùng của header, thành khe hở.
// Khối giữ chỗ cao đúng bằng header (kể cả khi tiêu đề xuống dòng hoặc có thông báo mất mạng).
const el = ref(null)
const height = ref(0)
let ro
onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
  ro = new ResizeObserver(([entry]) => { height.value = entry.borderBoxSize?.[0]?.blockSize ?? el.value.offsetHeight })
  ro.observe(el.value)
})
onBeforeUnmount(() => { window.removeEventListener('scroll', onScroll); ro?.disconnect() })
</script>

<template>
  <div
    class="appbar-spacer"
    :class="{ 'appbar-spacer--large': large }"
    :style="height ? { blockSize: `${height}px` } : null"
    aria-hidden="true"
  />
  <header ref="el" class="appbar" :class="{ 'appbar--large': large, 'is-scrolled': scrolled }">
    <div v-if="!session.online" class="appbar__offline" role="status">
      <WifiOff :size="16" aria-hidden="true" />
      Mất kết nối mạng. Dữ liệu có thể chưa mới nhất.
    </div>
    <div class="appbar__inner">
      <button v-if="back" type="button" class="icon-btn icon-btn--plain appbar__back" aria-label="Quay lại" @click="goBack">
        <ChevronLeft :size="24" weight="regular" aria-hidden="true" />
      </button>
      <component :is="heading ? 'h1' : 'p'" class="appbar__title"><slot name="title">{{ title }}</slot></component>
      <div class="appbar__actions"><slot name="actions" /></div>
    </div>
  </header>
</template>

<style scoped>
.appbar-spacer { block-size: calc(var(--appbar-h) + var(--safe-top)); }
.appbar-spacer--large { block-size: calc(72px + var(--safe-top)); }
.appbar {
  position: fixed; inset-block-start: 0; inset-inline: 0; z-index: 30;
  background: var(--paper);
  padding-block-start: var(--safe-top);
  padding-inline: var(--safe-left) var(--safe-right);
  box-shadow: 0 1px 0 transparent;
  transition: box-shadow 150ms var(--ease-out);
}
.appbar.is-scrolled { box-shadow: 0 1px 0 var(--hairline); }
.appbar__offline {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 8px 16px;
  background: var(--warning-bg); color: var(--warning-text);
  font-size: var(--fs-label); font-weight: 500; line-height: var(--lh-label); text-align: center;
}
.appbar__offline svg { flex: none; }
.appbar__inner {
  max-inline-size: var(--content-max); margin-inline: auto;
  min-block-size: var(--appbar-h);
  display: flex; align-items: center; gap: 8px;
  padding-inline: 12px;
  padding-block: 6px;
}
.appbar__title {
  flex: 1; min-inline-size: 0;
  font-size: var(--fs-group); font-weight: 600; line-height: var(--lh-group);
  padding-inline: 8px; color: var(--ink); text-wrap: balance;
}
.appbar--large .appbar__inner { min-block-size: 72px; }
.appbar--large .appbar__title { font-size: var(--fs-page); font-weight: 600; line-height: var(--lh-page); letter-spacing: -0.01em; }
.appbar__back + .appbar__title { padding-inline-start: 4px; }
.appbar__actions { display: flex; align-items: center; gap: 8px; }
</style>
