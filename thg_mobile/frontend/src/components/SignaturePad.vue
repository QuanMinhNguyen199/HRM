<script setup>
// Ô ký tên bằng ngón tay, bút hoặc chuột. Lưu nét theo toạ độ CSS để vẽ lại khi ô đổi kích thước
// (xoay máy, phóng chữ). Không dùng thư viện: Pointer Events + canvas đủ cho một chữ ký.
// Không ký được bằng bàn phím; form luôn có cách khác là tải ảnh đơn đã ký.
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({ label: { type: String, required: true }, invalid: { type: Boolean, default: false } })
const emit = defineEmits(['change'])

const box = ref(null)
const canvas = ref(null)
const strokes = [] // [[{x, y}], …]
const hasInk = ref(false)
let ctx = null
let current = null
let activeId = null // pointer đang ký; nét khác (ngón thứ hai) bị bỏ qua
let ro = null

function setup() {
  const c = canvas.value
  const r = c.getBoundingClientRect()
  const dpr = Math.min(window.devicePixelRatio || 1, 3)
  c.width = Math.round(r.width * dpr)
  c.height = Math.round(r.height * dpr)
  ctx = c.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 2.5
  ctx.strokeStyle = getComputedStyle(c).color
  redraw()
}
function drawStroke(pts) {
  if (!pts.length) return
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  if (pts.length === 1) ctx.lineTo(pts[0].x + 0.1, pts[0].y + 0.1)
  // Nối các điểm bằng đường cong qua trung điểm để nét mượt, không gãy khúc.
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2
    const my = (pts[i].y + pts[i + 1].y) / 2
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my)
  }
  if (pts.length > 1) ctx.lineTo(pts.at(-1).x, pts.at(-1).y)
  ctx.stroke()
}
function redraw() {
  const c = canvas.value
  // Xoá theo điểm ảnh thật của canvas, bỏ qua phép phóng theo devicePixelRatio.
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, c.width, c.height)
  ctx.restore()
  strokes.forEach(drawStroke)
}
const point = (e) => {
  const r = canvas.value.getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}

function onDown(e) {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  if (current) {
    // Ngón thứ hai khi đang ký thì bỏ qua. Nhưng một con trỏ chính mới nghĩa là nét trước đã kết thúc
    // mà trình duyệt không báo (kéo ra ngoài màn hình, cử chỉ hệ thống): đóng nét cũ để ô không bị kẹt.
    if (!e.isPrimary) return
    finish()
  }
  e.preventDefault()
  activeId = e.pointerId
  // Giữ nét khi ngón tay trượt ra ngoài ô. Không bắt được (trình duyệt cũ) thì vẫn ký được trong ô.
  try { canvas.value.setPointerCapture(e.pointerId) } catch {}
  current = [point(e)]
  strokes.push(current)
  drawStroke(current)
  // Lưới an toàn: nhả tay ở bất cứ đâu, chuyển app hay mất focus cửa sổ đều đóng nét.
  window.addEventListener('pointerup', onEnd, true)
  window.addEventListener('pointercancel', onEnd, true)
  window.addEventListener('blur', finish)
  document.addEventListener('visibilitychange', finish)
  // Có nét là đã ký: hiện nút Ký lại và ẩn chữ gợi ý ngay, không đợi nhả tay.
  hasInk.value = true
  emit('change', true) // mỗi nét một lần, để form biết chữ ký đã đổi
}
function onMove(e) {
  if (!current || e.pointerId !== activeId) return
  // Con trỏ di chuyển mà không còn nhấn (nhả chuột ngoài cửa sổ, giả lập cảm ứng mất touchend): đóng nét, không vẽ tiếp.
  if (e.buttons === 0) return finish()
  // Lấy cả các điểm trình duyệt gộp giữa hai khung hình để nét không gãy; danh sách rỗng thì dùng chính sự kiện.
  const coalesced = e.getCoalescedEvents?.()
  const events = coalesced?.length ? coalesced : [e]
  for (const ev of events) current.push(point(ev))
  redraw()
}
function onEnd(e) {
  if (!current || e.pointerId !== activeId) return
  finish()
}
function finish() {
  window.removeEventListener('pointerup', onEnd, true)
  window.removeEventListener('pointercancel', onEnd, true)
  window.removeEventListener('blur', finish)
  document.removeEventListener('visibilitychange', finish)
  if (activeId != null) {
    try { canvas.value?.releasePointerCapture(activeId) } catch {}
  }
  activeId = null
  current = null
}

function clear() {
  finish()
  strokes.length = 0
  // Khởi tạo lại cả vùng vẽ (đặt lại width/height xoá mọi điểm ảnh, kể cả phần nét kéo sát mép),
  // không dựa vào kích thước đo lúc trước.
  if (canvas.value) setup()
  hasInk.value = false
  emit('change', false)
}
// Ảnh PNG nền trong, cắt sát nét ký (chừa 12px) để hiện gọn ở màn chi tiết.
function toFile(name = 'chu-ky.png') {
  if (!hasInk.value) return Promise.resolve(null)
  // Nét kéo ra ngoài ô chỉ tính phần trong ô, để ảnh không có khoảng trống thừa.
  const { width: cw, height: ch } = canvas.value.getBoundingClientRect()
  const clamp = (v, max) => Math.min(Math.max(v, 0), max)
  const xs = strokes.flat().map((p) => clamp(p.x, cw))
  const ys = strokes.flat().map((p) => clamp(p.y, ch))
  const pad = 12
  const x0 = Math.max(0, Math.min(...xs) - pad)
  const y0 = Math.max(0, Math.min(...ys) - pad)
  const w = Math.max(1, Math.min(cw, Math.max(...xs) + pad) - x0)
  const h = Math.max(1, Math.min(ch, Math.max(...ys) + pad) - y0)
  const scale = 2
  const out = document.createElement('canvas')
  out.width = Math.ceil(w * scale)
  out.height = Math.ceil(h * scale)
  const o = out.getContext('2d')
  o.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale)
  Object.assign(o, { lineCap: 'round', lineJoin: 'round', lineWidth: 2.5, strokeStyle: '#121212' })
  const keep = ctx
  ctx = o
  strokes.forEach(drawStroke)
  ctx = keep
  return new Promise((res) => out.toBlob((b) => res(b ? new File([b], name, { type: 'image/png' }) : null), 'image/png'))
}
defineExpose({ clear, toFile, hasInk })

onMounted(() => {
  setup()
  ro = new ResizeObserver(() => setup())
  ro.observe(box.value)
})
onBeforeUnmount(() => { ro?.disconnect(); finish() })
</script>

<template>
  <div ref="box" class="sig" :class="{ 'is-invalid': props.invalid, 'has-ink': hasInk }">
    <canvas
      ref="canvas"
      class="sig__canvas"
      role="img"
      :aria-label="props.label"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onEnd"
      @pointercancel="onEnd"
      @lostpointercapture="onEnd"
    />
    <span class="sig__hint" aria-hidden="true">Ký tên vào đây</span>
    <span class="sig__line" aria-hidden="true" />
  </div>
</template>

<style scoped>
.sig {
  position: relative; block-size: 168px; border-radius: var(--r-md);
  border: 1.5px dashed var(--control-border); background: var(--surface);
}
.sig.is-invalid { border-color: var(--rejected-text); }
.sig.has-ink { border-style: solid; border-color: var(--hairline-strong); }
.sig__canvas {
  position: absolute; inset: 0; inline-size: 100%; block-size: 100%;
  color: var(--ink); cursor: crosshair;
  touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none;
}
.sig__hint {
  position: absolute; inset-inline: 0; inset-block-start: 40%; text-align: center;
  color: var(--text-3); pointer-events: none;
}
.has-ink .sig__hint { display: none; }
.sig__line {
  position: absolute; inset-inline: 24px; inset-block-end: 40px;
  border-block-end: 1px solid var(--hairline-strong); pointer-events: none;
}
</style>
