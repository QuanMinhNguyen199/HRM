// Điều hướng sau khi gửi đơn.
// Nếu form được mở từ màn "Tạo đơn mới", lùi qua màn đó trước rồi mới thay bằng màn đích,
// để nút Back (và cử chỉ Back của Android, vuốt cạnh iOS) không đưa người dùng quay lại bước chọn loại đơn.
export const PICKER_PATH = '/don-tu/tao-moi'

function goBackOnce(router) {
  const arrived = new Promise((resolve) => {
    const off = router.afterEach(() => { off(); resolve() })
  })
  router.back()
  return arrived
}

export async function finishTo(router, target) {
  const back = window.history.state?.back
  if (typeof back === 'string' && back.startsWith(PICKER_PATH)) {
    await goBackOnce(router)
    // Màn đích chính là màn trước bước chọn (vd. danh sách Đơn từ): lùi thêm một bước, không tạo mục trùng.
    if (window.history.state?.back === router.resolve(target).fullPath) return goBackOnce(router)
  }
  return router.replace(target)
}
