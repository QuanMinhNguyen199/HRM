import test from 'node:test'
import assert from 'node:assert/strict'
import 'temporal-polyfill/global'

const { attendanceSheets, exportFileName } = await import('../src/lib/attendanceExport.js')
const { STYLE } = await import('../src/lib/xlsx.js')

const day = (date, tin, out, more = {}) => ({ date, in: tin, out, status: 'present', lateMinutes: 0, earlyMinutes: 0, missingOut: false, ...more })
const person = (id, days, more = {}) => ({ employee: { id, name: `Demo ${id}`, department: 'X' }, total: 0, left: 120, over: 0, lateDays: 0, earlyDays: 0, incompleteDays: 0, days, ...more })
// 25/11/2026 là thứ Tư; 28, 29/11 là cuối tuần.
const data = {
  month: '2026-12', from: '2026-11-25', until: '2026-11-30', department: '', allowance: 120,
  people: [
    person('B', [day('2026-11-25', '08:10', '17:50'), day('2026-11-26', '08:15', null, { status: 'incomplete', missingOut: true })], { incompleteDays: 1 }),
    person('A', [
      day('2026-11-25', '10:30', '18:30', { status: 'late', lateMinutes: 90 }),
      day('2026-11-26', '09:00', '17:30', { status: 'early', earlyMinutes: 60 }),
      day('2026-11-27', null, null, { status: 'leave' }),
    ], { total: 150, left: 0, over: 30, lateDays: 1, earlyDays: 1 }),
  ],
}
const [grid, detail] = attendanceSheets(data)
const [a, b] = grid.rows.slice(5)

test('mỗi ngày của kỳ một cột, mọi nhân viên một dòng', () => {
  assert.equal(grid.rows[4].length, 4 + 6 + 6)
  assert.deepEqual([a[1].v, b[1].v], ['A', 'B'])
  assert.equal(b[4].v, '08:10\n17:50')
  assert.equal(b[5].v, '08:15\nthiếu ra')
  assert.equal(a[6].v, 'Nghỉ phép')
})
test('đi muộn, về sớm tô đỏ nhạt; vượt quỹ tô vàng; ngày thường không tô', () => {
  assert.deepEqual([a[4].s, a[5].s], [STYLE.dayLate, STYLE.dayLate])
  assert.deepEqual([b[4].s, b[5].s, a[6].s], [STYLE.day, STYLE.day, STYLE.day])
  assert.equal(a[7].s, STYLE.dayOff)
  assert.deepEqual([a[2].s, a.at(-1).s, b[2].s], [STYLE.cellOver, STYLE.cellDurOver, STYLE.cell])
})
test('sheet Chi tiết có đủ mọi ngày, tô đúng ô giờ', () => {
  const rows = detail.rows.slice(5)
  assert.equal(rows.length, 5)
  assert.deepEqual([rows[0][5].s, rows[0][6].s, rows[0][7].v], [STYLE.markTime, STYLE.time, 'Đi muộn'])
  assert.deepEqual([rows[1][5].s, rows[1][6].s, rows[1][7].v], [STYLE.time, STYLE.markTime, 'Về sớm'])
  assert.equal(exportFileName(data), 'cham-cong-ky-2026-12.xlsx')
})
test('thứ Bảy tự ghi làm từ xa, Chủ nhật nghỉ, có dữ liệu thật thì theo dữ liệu', async () => {
  const { weekendDay } = await import('../src/lib/attendance.js')
  const w = (date, more = {}, leave, holiday) => weekendDay({ date, in: null, out: null, ...more }, leave, holiday)
  const sat = w('2026-11-28'), sun = w('2026-11-29')
  assert.deepEqual([sat.status, sun.status], ['wfh', 'off'])
  assert.equal(w('2026-11-28', {}, { approved: { kind: 'full' } }).status, 'leave')
  assert.equal(w('2026-11-28', {}, {}, 'Ngày lễ').status, 'holiday')
  const worked = w('2026-11-29', { in: '10:30', out: '12:00' })
  assert.deepEqual([worked.status, worked.shortMinutes], ['weekend', 0])
  const [sheet, det] = attendanceSheets({ ...data, people: [person('C', [sat, sun])] })
  assert.deepEqual(sheet.rows[5].slice(7, 9).map((c) => [c.v, c.s]), [['Làm từ xa', STYLE.dayOff], ['Nghỉ', STYLE.dayOff]])
  assert.deepEqual(det.rows.slice(5).map((r) => r[7].v), ['Làm từ xa', 'Nghỉ'])
})
