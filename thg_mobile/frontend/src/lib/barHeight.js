// v-bar-height="'--tabbar-space'": đo chiều cao thật của thanh cố định ở đáy màn (thanh tab, thanh hành động),
// kể cả phần safe-area, rồi ghi vào biến CSS trên :root. Trang dùng biến này làm khoảng đệm cuối
// (.page--with-tabs, .page--with-action) và scroll-padding, nên khi người dùng phóng to chữ làm thanh
// cao lên, nội dung cuối trang vẫn cuộn tới được và ô đang focus không bị che.
const active = new Map() // tên biến -> các phần tử đang gắn (lúc chuyển màn có thể có hai thanh cùng lúc)

function apply(name) {
  const els = active.get(name)
  const root = document.documentElement
  if (!els?.size) return root.style.removeProperty(name)
  const h = Math.max(...[...els].map((el) => el._barH ?? el.offsetHeight))
  root.style.setProperty(name, `${Math.ceil(h)}px`)
}

export const vBarHeight = {
  mounted(el, { value }) {
    if (!active.has(value)) active.set(value, new Set())
    active.get(value).add(el)
    el._barRO = new ResizeObserver(([entry]) => {
      el._barH = entry.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight
      apply(value)
    })
    el._barRO.observe(el)
    apply(value)
  },
  unmounted(el, { value }) {
    el._barRO?.disconnect()
    active.get(value)?.delete(el)
    apply(value)
  },
}
