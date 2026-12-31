// Quay lại màn trước: danh sách phải tải lại, lúc đó trang còn ngắn nên cuộn ngay sẽ rơi về đầu trang. Chờ trang đủ dài
// rồi mới cuộn tới chỗ cũ (31/12/2026). Dừng chờ khi:
// - người dùng đã tự chạm, cuộn hay bấm phím: không giật trang khỏi tay họ;
// - tải xong mà trang vẫn ngắn hơn trước (vd. đơn vừa duyệt đã rời danh sách): cuộn tới cuối phần còn lại;
// - quá MAX_MS, hoặc đã sang màn khác.
const MAX_MS = 10000
const SETTLE_MS = 300 // tải xong và chiều cao không đổi trong khoảng này thì coi là đã đủ nội dung
const TOUCHED = ['touchstart', 'pointerdown', 'wheel', 'keydown']
let cancel = null

export function cancelRestore() { cancel?.() }

// Trả { left, top } để router cuộn, hoặc false để đứng yên.
export function whenScrollable(saved) {
  cancelRestore()
  const root = document.documentElement
  const tallEnough = () => root.scrollHeight - innerHeight >= saved.top
  if (tallEnough()) return saved
  return new Promise((resolve) => {
    let settle
    const finish = (result) => {
      observer.disconnect()
      clearTimeout(settle)
      clearTimeout(limit)
      TOUCHED.forEach((t) => removeEventListener(t, onTouch, true))
      cancel = null
      resolve(result)
    }
    const onTouch = () => finish(false)
    const check = () => {
      if (tallEnough()) return finish(saved)
      clearTimeout(settle)
      settle = setTimeout(() => (document.querySelector('main [aria-busy="true"]') ? check() : finish(saved)), SETTLE_MS)
    }
    const observer = new ResizeObserver(check)
    const limit = setTimeout(() => finish(false), MAX_MS)
    cancel = () => finish(false)
    TOUCHED.forEach((t) => addEventListener(t, onTouch, { capture: true, passive: true }))
    observer.observe(document.body)
  })
}
