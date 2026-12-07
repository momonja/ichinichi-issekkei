import type { Choice, DomainId, Question } from '../types'

export function correctKeys(choices: Choice[]): string[] {
  return choices.filter((choice) => choice.correct).map((choice) => choice.key).sort()
}

export function isCorrect(choices: Choice[], selected: string[]): boolean {
  const right = correctKeys(choices)
  const got = [...selected].sort()
  if (right.length !== got.length) return false
  return right.every((key, index) => key === got[index])
}

export function requiredCount(choices: Choice[]): number {
  return choices.filter((choice) => choice.correct).length
}

export type DomainScore = Record<DomainId, { correct: number; total: number }>

export function emptyDomainScore(): DomainScore {
  return {
    secure: { correct: 0, total: 0 },
    resilient: { correct: 0, total: 0 },
    performance: { correct: 0, total: 0 },
    cost: { correct: 0, total: 0 },
  }
}

export function scoreSet(
  questions: Question[],
  answers: Record<string, string[]>,
): { correct: number; total: number; byDomain: DomainScore } {
  const byDomain = emptyDomainScore()
  let correct = 0
  for (const question of questions) {
    const ok = isCorrect(question.choices, answers[question.id] ?? [])
    if (ok) correct += 1
    byDomain[question.domain].total += 1
    if (ok) byDomain[question.domain].correct += 1
  }
  return { correct, total: questions.length, byDomain }
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(list: T[], rnd: () => number): T[] {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1))
    const tmp = copy[i]
    copy[i] = copy[j] as T
    copy[j] = tmp as T
  }
  return copy
}

const MOCK_TARGET: Record<DomainId, number> = {
  secure: 20,
  resilient: 17,
  performance: 16,
  cost: 12,
}

export function pickQuizIds(
  questions: Question[],
  domain: string,
  service: string,
  count: number,
  seed: number,
): string[] {
  let pool = questions
  if (domain !== 'all') pool = pool.filter((question) => question.domain === domain)
  if (service !== 'all') pool = pool.filter((question) => question.services.includes(service))
  return shuffle(pool, mulberry32(seed))
    .slice(0, count)
    .map((question) => question.id)
}

export function pickMockQuestions(questions: Question[], seed: number): Question[] {
  const rnd = mulberry32(seed)
  const picked: Question[] = []
  const used = new Set<string>()
  const domains: DomainId[] = ['secure', 'resilient', 'performance', 'cost']
  for (const domain of domains) {
    const pool = shuffle(
      questions.filter((question) => question.domain === domain),
      rnd,
    )
    const take = pool.slice(0, MOCK_TARGET[domain])
    for (const question of take) {
      picked.push(question)
      used.add(question.id)
    }
  }
  if (picked.length < 65) {
    const rest = shuffle(
      questions.filter((question) => !used.has(question.id)),
      rnd,
    )
    for (const question of rest) {
      if (picked.length >= 65) break
      picked.push(question)
    }
  }
  return shuffle(picked, rnd).slice(0, 65)
}
