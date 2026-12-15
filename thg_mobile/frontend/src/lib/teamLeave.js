import { addDays, isWeekend, todayStr } from '@/lib/dates.js'

export function nextThreeWeekdays(from = todayStr()) {
  const days = []
  let date = from
  while (days.length < 3) {
    if (!isWeekend(date)) days.push(date)
    date = addDays(date, 1)
  }
  return days
}

// Reuse actual approved requests; pending/rejected/cancelled requests never imply absence.
export function teamLeaveDays(dates, employees, requests) {
  const team = new Map(employees.map((e) => [e.id, e]))
  return dates.map((date) => {
    const people = new Map()
    for (const r of requests) {
      if (r.kind !== 'leave' || r.status !== 'approved' || !team.has(r.employeeId)) continue
      const f = r.fields, from = f.from ?? f.date, to = f.to ?? from
      if (!from || date < from || date > to) continue
      const half = !!f.halfDay && date === (f.halfDayDate ?? from)
      const emp = team.get(r.employeeId)
      const leave = { leaveType: f.leaveType, half, session: half ? f.halfDaySession ?? null : null }
      if (!people.has(emp.id)) people.set(emp.id, { id: emp.id, name: emp.name, department: emp.department, leaves: [] })
      people.get(emp.id).leaves.push(leave)
    }
    return { date, people: [...people.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi')) }
  })
}
