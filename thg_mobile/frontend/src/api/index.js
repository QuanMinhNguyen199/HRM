// Adapter được chọn lúc build qua alias `@api-impl` trong vite.config.js:
// `npm run dev` / `npm run build` → mock.js (dữ liệu minh họa); `npm run build:frappe` → frappe.js.
// Bản build Frappe không chứa dữ liệu minh họa.
import * as impl from '@api-impl'

export const api = impl
