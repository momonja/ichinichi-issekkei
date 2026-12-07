import { addDays } from './dates'
import type { Attempt, DomainId, Question } from '../types'

export type Bucket = {
  key: string
  label: string
  correct: number
  total: number
  accuracy: number | null
}

export function accuracyOf(correct: number, total: number): number | null {
  if (total <= 0) return null
  return correct / total
}

export function lastAttempts(attempts: Attempt[]): Map<string, Attempt> {
  const map = new Map<string, Attempt>()
  for (const attempt of attempts) {
    const prev = map.get(attempt.questionId)
    if (!prev || attempt.at >= prev.at) map.set(attempt.questionId, attempt)
  }
  return map
}

export function domainBuckets(attempts: Attempt[], labels: Record<DomainId, string>): Bucket[] {
  const domains: DomainId[] = ['secure', 'resilient', 'performance', 'cost']
  return domains.map((domain) => {
    const rows = attempts.filter((attempt) => attempt.domain === domain)
    const correct = rows.filter((attempt) => attempt.correct).length
    return {
      key: domain,
      label: labels[domain],
      correct,
      total: rows.length,
      accuracy: accuracyOf(correct, rows.length),
    }
  })
}

export function serviceBuckets(attempts: Attempt[]): Bucket[] {
  const map = new Map<string, { correct: number; total: number }>()
  for (const attempt of attempts) {
    for (const service of attempt.services) {
      const row = map.get(service) ?? { correct: 0, total: 0 }
      row.total += 1
      if (attempt.correct) row.correct += 1
      map.set(service, row)
    }
  }
  return [...map.entries()]
    .map(([key, row]) => ({
      key,
      label: key,
      correct: row.correct,
      total: row.total,
      accuracy: accuracyOf(row.correct, row.total),
    }))
    .sort((a, b) => {
      const aa = a.accuracy ?? 1
      const bb = b.accuracy ?? 1
      if (aa !== bb) return aa - bb
      return b.total - a.total
    })
}

export function currentStreak(dates: string[], today: string): { current: number; longest: number } {
  const set = new Set(dates)
  const sorted = [...set].sort()
  let longest = 0
  let run = 0
  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && addDays(sorted[i - 1] ?? '', 1) === sorted[i]) run += 1
    else run = 1
    longest = Math.max(longest, run)
  }
  const anchor = set.has(today) ? today : addDays(today, -1)
  if (!set.has(anchor)) return { current: 0, longest }
  let current = 0
  let cursor = anchor
  while (set.has(cursor)) {
    current += 1
    cursor = addDays(cursor, -1)
  }
  return { current, longest: Math.max(longest, current) }
}

export function recommendDomain(
  attempts: Attempt[],
): { domain: DomainId; reason: string } | null {
  const domains: DomainId[] = ['secure', 'resilient', 'performance', 'cost']
  const latest = lastAttempts(attempts)
  const byDomain = new Map<DomainId, { correct: number; total: number }>()
  for (const domain of domains) byDomain.set(domain, { correct: 0, total: 0 })
  for (const attempt of latest.values()) {
    const row = byDomain.get(attempt.domain)
    if (!row) continue
    row.total += 1
    if (attempt.correct) row.correct += 1
  }
  let weakest: { domain: DomainId; accuracy: number; total: number } | null = null
  for (const domain of domains) {
    const row = byDomain.get(domain)!
    if (row.total < 4) continue
    const accuracy = row.correct / row.total
    if (accuracy < 0.75 && (!weakest || accuracy < weakest.accuracy)) {
      weakest = { domain, accuracy, total: row.total }
    }
  }
  if (weakest) {
    const pct = Math.round(weakest.accuracy * 100)
    return {
      domain: weakest.domain,
      reason: `直近の正答率は ${pct}%（${weakest.total} 問）。次はここに時間を使うと点になりやすい。`,
    }
  }
  let least: { domain: DomainId; total: number } | null = null
  for (const domain of domains) {
    const total = attempts.filter((attempt) => attempt.domain === domain).length
    if (!least || total < least.total) least = { domain, total }
  }
  if (!least || attempts.length === 0) return null
  if (least.total === 0) {
    return { domain: least.domain, reason: 'まだ手を付けていない分野です。短くても 10 問やると傾向が見えます。' }
  }
  return null
}

export function wrongQuestionIds(attempts: Attempt[], questions: Question[]): string[] {
  const known = new Set(questions.map((question) => question.id))
  const latest = lastAttempts(attempts)
  const ids: string[] = []
  for (const [id, attempt] of latest) {
    if (!attempt.correct && known.has(id)) ids.push(id)
  }
  ids.sort((a, b) => (latest.get(b)?.at ?? 0) - (latest.get(a)?.at ?? 0))
  return ids
}

export function pct(value: number | null): string {
  if (value === null) return '—'
  return `${Math.round(value * 100)}%`
}
