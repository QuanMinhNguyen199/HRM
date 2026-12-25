// File "Quỹ cơm": cuối tuần đã đăng ký ăn (ngày làm bù) ghi 1 và cộng vào tổng; không đăng ký thì để trống.
import 'temporal-polyfill/global'
import { registerHooks } from 'node:module'
import test from 'node:test'
import assert from 'node:assert/strict'

// Bí danh '@/' của Vite.
registerHooks({ resolve: (s, c, next) => next(s.startsWith('@/') ? new URL('../src/' + s.slice(2), import.meta.url).href : s, c) })

const { lunchSheets } = await import('../src/lib/lunchExport.js')
const { STYLE } = await import('../src/lib/xlsx.js')

test('cuối tuần đã đăng ký được ghi và cộng trong file Quỹ cơm', () => {
  const [sheet] = lunchSheets({
    month: '2026-12', from: '2026-12-18', to: '2026-12-20', holidays: [], total: 3, price: { employee: 15000 },
    rows: [
      { id: 'E1', name: 'Demo 1', count: 2, amount: 30000, marks: { '2026-12-18': 1, '2026-12-19': 1, '2026-12-20': '' } },
      { id: 'E2', name: 'Demo 2', count: 1, amount: 15000, marks: { '2026-12-18': 1, '2026-12-19': '', '2026-12-20': '' } },
    ],
  })
  const [, , , perDay, first, second] = sheet.rows
  assert.deepEqual(perDay.slice(3, 6).map((c) => c.v), [2, 1, 0])
  assert.deepEqual(first.slice(3, 6).map((c) => c.v), [1, 1, ''])
  assert.deepEqual(second.slice(3, 6).map((c) => c.v), [1, '', ''])
  assert.equal(first[4].s, STYLE.boxOff)
})
