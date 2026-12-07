import { addDays, listDates } from './dates'

export type SlotItem = { id: string; slot: number }

/** Map each slot onto the inclusive window, packing from the front when there is room. */
export function assignSlots(slots: number[], from: string, to: string): Record<number, string> {
  const end = to < from ? from : to
  const days = listDates(from, end)
  const map: Record<number, string> = {}
  if (days.length === 0 || slots.length === 0) return map
  const safeDays = days.length > 0 ? days : [from]
  if (safeDays.length >= slots.length) {
    slots.forEach((slot, i) => {
      map[slot] = safeDays[i]
    })
  } else {
    slots.forEach((slot, i) => {
      const index = Math.min(safeDays.length - 1, Math.floor((i * safeDays.length) / slots.length))
      map[slot] = safeDays[index]
    })
  }
  return map
}

export function studyWindowEnd(examDate: string, from: string): string {
  const eve = addDays(examDate, -1)
  return eve < from ? from : eve
}

/** Assign every incomplete item. Same slot stays on the same day. */
export function assignmentsForPending(
  items: SlotItem[],
  completed: Record<string, string>,
  from: string,
  examDate: string,
): Record<string, string> {
  const pending = items.filter((item) => !completed[item.id])
  const slots = [...new Set(pending.map((item) => item.slot))].sort((a, b) => a - b)
  const slotDate = assignSlots(slots, from, studyWindowEnd(examDate, from))
  const out: Record<string, string> = {}
  for (const item of pending) {
    const date = slotDate[item.slot]
    if (date) out[item.id] = date
  }
  return out
}

export function hasOverdue(
  items: SlotItem[],
  completed: Record<string, string>,
  assignments: Record<string, string>,
  today: string,
): boolean {
  return items.some((item) => !completed[item.id] && assignments[item.id] !== undefined && assignments[item.id] < today)
}

export function mergePending(
  items: SlotItem[],
  completed: Record<string, string>,
  assignments: Record<string, string>,
  from: string,
  examDate: string,
): { assignments: Record<string, string>; moved: number } {
  const nextPending = assignmentsForPending(items, completed, from, examDate)
  const merged = { ...assignments }
  let moved = 0
  for (const [id, date] of Object.entries(nextPending)) {
    if (merged[id] !== date) moved += 1
    merged[id] = date
  }
  return { assignments: merged, moved }
}
