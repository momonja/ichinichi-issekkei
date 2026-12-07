import { describe, expect, it } from 'vitest'
import { flashcards } from '../data/flashcards'
import { planItems } from '../data/plan'
import { questions } from '../data/questions'
import { assignSlots, mergePending } from './schedule'
import { pickMockQuestions, isCorrect } from './scoring'
import { applyRating } from './srs'
import { currentStreak } from './stats'
import { defaultState, parseBackup, rescheduleForExam } from './storage'

describe('schedule', () => {
  it('packs slots from the front when the window is longer than the plan', () => {
    const map = assignSlots([0, 1, 2], '2026-12-07', '2027-01-06')
    expect(map[0]).toBe('2026-12-07')
    expect(map[1]).toBe('2026-12-08')
    expect(map[2]).toBe('2026-12-09')
  })

  it('stacks slots when the exam is close', () => {
    expect(assignSlots([0, 1, 2, 3], '2026-12-10', '2026-12-11')).toEqual({
      0: '2026-12-10',
      1: '2026-12-10',
      2: '2026-12-11',
      3: '2026-12-11',
    })
  })

  it('gives the days back when the exam date moves later', () => {
    let state = defaultState('2026-12-07')
    state = rescheduleForExam(state, '2026-12-10', '2026-12-07')
    expect(state.assignments.s00a).toBe('2026-12-07')
    expect(state.assignments.s01a).toBe('2026-12-07')
    state = rescheduleForExam(state, '2027-01-07', '2026-12-07')
    expect(state.assignments.s00a).toBe('2026-12-07')
    expect(state.assignments.s01a).toBe('2026-12-08')
  })

  it('moves only incomplete items forward', () => {
    const items = [
      { id: 'a', slot: 0 },
      { id: 'b', slot: 1 },
      { id: 'c', slot: 2 },
    ]
    const { assignments } = mergePending(
      items,
      { a: 'done' },
      { a: '2026-12-01', b: '2026-12-02', c: '2026-12-03' },
      '2026-12-10',
      '2026-12-20',
    )
    expect(assignments.a).toBe('2026-12-01')
    expect(assignments.b).toBe('2026-12-10')
    expect(assignments.c).toBe('2026-12-11')
  })
})

describe('srs', () => {
  it('schedules again for tomorrow and good for a longer gap', () => {
    const again = applyRating(undefined, 'c:1', 'card', 'again', '2026-12-07')
    expect(again.due).toBe('2026-12-08')
    expect(again.repetitions).toBe(0)
    expect(again.lapses).toBe(1)
    const good = applyRating(undefined, 'c:1', 'card', 'good', '2026-12-07')
    expect(good.due).toBe('2026-12-08')
    const second = applyRating(good, 'c:1', 'card', 'good', '2026-12-08')
    expect(second.due).toBe('2026-12-11')
    const easy = applyRating(undefined, 'c:1', 'card', 'easy', '2026-12-07')
    expect(easy.due).toBe('2026-12-10')
  })
})

describe('scoring and streak', () => {
  it('scores multiple answers only when the set matches', () => {
    const choices = [
      { key: 'A', text: '', correct: true, why: '' },
      { key: 'B', text: '', correct: true, why: '' },
      { key: 'C', text: '', correct: false, why: '' },
    ]
    expect(isCorrect(choices, ['B', 'A'])).toBe(true)
    expect(isCorrect(choices, ['A'])).toBe(false)
    expect(isCorrect(choices, ['A', 'B', 'C'])).toBe(false)
  })

  it('keeps a streak through yesterday', () => {
    expect(currentStreak(['2026-12-05', '2026-12-06', '2026-12-07'], '2026-12-07').current).toBe(3)
    expect(currentStreak(['2026-12-05', '2026-12-06'], '2026-12-07').current).toBe(2)
    expect(currentStreak(['2026-12-04'], '2026-12-07').current).toBe(0)
  })
})

describe('question bank and plan balance', () => {
  it('has an original bank covering every domain', () => {
    expect(questions.length).toBeGreaterThanOrEqual(100)
    const ids = new Set(questions.map((question) => question.id))
    expect(ids.size).toBe(questions.length)
    for (const domain of ['secure', 'resilient', 'performance', 'cost'] as const) {
      expect(questions.filter((question) => question.domain === domain).length).toBeGreaterThanOrEqual(20)
    }
    const short: string[] = []
    for (const question of questions) {
      expect(question.stem.length).toBeGreaterThan(20)
      expect(question.services.length).toBeGreaterThan(0)
      expect(question.choices.length).toBeGreaterThanOrEqual(4)
      const correct = question.choices.filter((choice) => choice.correct)
      expect(question.type === 'single' ? correct.length : correct.length).toBeGreaterThan(0)
      if (question.type === 'single') expect(correct).toHaveLength(1)
      if (question.type === 'multiple') expect(correct.length).toBeGreaterThanOrEqual(2)
      for (const choice of question.choices) {
        if (choice.why.length <= 12) short.push(`${question.id} ${choice.key} why(${choice.why.length}): ${choice.why}`)
        if (choice.text.length <= 4) short.push(`${question.id} ${choice.key} text: ${choice.text}`)
      }
      expect(question.takeaway.length).toBeGreaterThan(8)
    }
    expect(short).toEqual([])
    const services = new Set(questions.flatMap((question) => question.services))
    for (const name of ['IAM', 'VPC', 'EC2', 'S3', 'RDS', 'Aurora', 'DynamoDB', 'Lambda', 'SQS', 'KMS', 'Organizations']) {
      expect(services.has(name)).toBe(true)
    }
  })

  it('builds a 65-question mock in the exam mix', () => {
    const picked = pickMockQuestions(questions, 7)
    expect(picked).toHaveLength(65)
    expect(new Set(picked.map((question) => question.id)).size).toBe(65)
    const count = (domain: string) => picked.filter((question) => question.domain === domain).length
    expect(count('secure')).toBe(20)
    expect(count('resilient')).toBe(17)
    expect(count('performance')).toBe(16)
    expect(count('cost')).toBe(12)
  })

  it('weights study minutes to the SAA-C03 domain mix', () => {
    const totals = { secure: 0, resilient: 0, performance: 0, cost: 0 }
    for (const item of planItems) {
      if (item.domain === 'foundation') continue
      totals[item.domain] += item.minutes
    }
    const sum = totals.secure + totals.resilient + totals.performance + totals.cost
    expect(totals.secure / sum).toBeCloseTo(0.3, 2)
    expect(totals.resilient / sum).toBeCloseTo(0.26, 2)
    expect(totals.performance / sum).toBeCloseTo(0.24, 2)
    expect(totals.cost / sum).toBeCloseTo(0.2, 2)
    expect(planItems.length).toBeGreaterThanOrEqual(28)
    expect(new Set(planItems.map((item) => item.slot)).size).toBe(28)
  })

  it('has comparison cards for the main decision points', () => {
    expect(flashcards.length).toBeGreaterThanOrEqual(30)
    expect(new Set(flashcards.map((card) => card.id)).size).toBe(flashcards.length)
  })
})

describe('backup', () => {
  it('rejects a file that is not this app', () => {
    expect(parseBackup('{"version":2}').ok).toBe(false)
    expect(parseBackup('not json').ok).toBe(false)
  })

  it('keeps exam date and completed items from a valid backup', () => {
    const raw = JSON.stringify({
      version: 1,
      displayName: 'You',
      examDate: '2027-01-07',
      startedOn: '2026-12-07',
      assignments: { s00a: '2026-12-07' },
      completed: { s00a: '2026-12-07T00:00:00.000Z' },
      activityDates: ['2026-12-07'],
      attempts: [],
      srs: {},
      cardIntroOn: {},
      mocks: [],
    })
    const parsed = parseBackup(raw, '2026-12-07')
    expect(parsed.ok).toBe(true)
    if (parsed.ok) {
      expect(parsed.state.completed.s00a).toBeTruthy()
      expect(parsed.state.examDate).toBe('2027-01-07')
      expect(parsed.state.assignments.s00b).toBeTruthy()
    }
  })
})
