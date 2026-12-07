/** Local calendar date as YYYY-MM-DD. */
export function todayISO(now = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseISO(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1)
}

export function formatISO(utc: number): string {
  const dt = new Date(utc)
  const y = dt.getUTCFullYear()
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0')
  const d = String(dt.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(iso: string, n: number): string {
  return formatISO(parseISO(iso) + n * 86400000)
}

export function daysBetween(from: string, to: string): number {
  return Math.round((parseISO(to) - parseISO(from)) / 86400000)
}

export function listDates(from: string, to: string): string[] {
  if (to < from) return []
  const out: string[] = []
  let cursor = from
  while (cursor <= to) {
    out.push(cursor)
    cursor = addDays(cursor, 1)
    if (out.length > 4000) break
  }
  return out
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土']

export function formatJP(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${y}年${Number(m)}月${Number(d)}日`
}

export function formatShort(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const wd = WEEKDAYS[new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1)).getUTCDay()]
  return `${m}/${d}（${wd}）`
}

export function weekday(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return WEEKDAYS[new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1)).getUTCDay()] ?? ''
}

export function greeting(now = new Date()): string {
  const h = now.getHours()
  if (h < 5) return '夜遅くまで'
  if (h < 11) return 'おはよう'
  if (h < 17) return 'こんにちは'
  return 'こんばんは'
}
