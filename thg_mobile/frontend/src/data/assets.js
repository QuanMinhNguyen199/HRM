// Tài sản minh họa. Mã, tên và ngày đều là giả lập; mã thật do Phòng Nhân sự đặt.
// Tài khoản Ban Giám đốc cố ý không có tài sản để xem được trạng thái trống ở Cá nhân → Tài sản được cấp.
import { todayStr, addDays } from '@/lib/dates.js'

const HR = 'Trần Thu Trang' // người cấp minh họa
export function buildAssets(directory = []) {
  const ago = (days) => addDays(todayStr(), -days)
  // turns: [mã nhân viên, cấp cách đây mấy ngày, thu hồi cách đây mấy ngày, ghi chú khi thu hồi]
  const make = (id, name, description, turns = [], retired = false) => {
    const history = turns.map(([who, from, to, returnNote = '']) => ({
      employeeId: who, employee: directory.find((e) => e.id === who)?.name ?? who, issuedOn: ago(from), issuedBy: HR, issueNote: '',
      returnedOn: to ? ago(to) : null, returnedBy: to ? HR : '', returnNote,
    }))
    const now = turns.at(-1)
    const held = now && !now[2]
    return {
      id, name, description, history, status: retired ? 'retired' : held ? 'issued' : 'available',
      holder: held ? history.at(-1).employee : '', holderId: held ? now[0] : '', issuedOn: held ? ago(now[1]) : null,
    }
  }
  return [
    make('DEMO-DT-002', 'Điện thoại tuyển dụng', 'Kèm SIM công ty', [['GEO-DEMO-31', 200]]),
    make('DEMO-LT-003', 'Laptop', 'RAM 32 GB, kèm sạc', [['GEO-DEMO-01', 410]]),
    make('DEMO-LT-012', 'Laptop', 'RAM 32 GB, kèm sạc và túi chống sốc', [['GEO-DEMO-12', 478]]),
    make('DEMO-LT-013', 'Laptop', 'RAM 16 GB, kèm sạc', [['GEO-DEMO-12', 700, 480, 'Đổi sang máy RAM 32 GB'], ['GEO-DEMO-11', 60]]),
    make('DEMO-LT-021', 'Laptop', 'RAM 16 GB, kèm sạc', [['GEO-DEMO-31', 890]]),
    make('DEMO-LT-022', 'Laptop', 'RAM 16 GB, kèm sạc', [['GEO-DEMO-01', 1100, 410, 'Đổi sang máy RAM 32 GB']]),
    make('DEMO-LT-030', 'Laptop', 'Hỏng màn hình', [['GEO-DEMO-13', 900, 310, 'Vỡ màn hình']], true),
    make('DEMO-MH-007', 'Màn hình 27 inch', '', [['GEO-DEMO-12', 95]]),
    make('DEMO-MH-008', 'Màn hình 27 inch', ''),
  ]
}
