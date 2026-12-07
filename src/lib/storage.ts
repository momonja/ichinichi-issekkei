import { planItems } from '../data/plan'
import { DEFAULT_EXAM_DATE, STORAGE_KEY } from '../data/domains'
import { assignmentsForPending, hasOverdue, mergePending } from './schedule'
import { todayISO } from './dates'
import type { AppState, Attempt, AttemptMode, DomainId, SrsKind, SrsRecord } from '../types'

const DOMAINS: DomainId[] = ['secure', 'resilient', 'performance', 'cost']
const MODES: AttemptMode[] = ['quick', 'mock', 'review', 'srs']

export function defaultState(today = todayISO()): AppState {
  return {
    version: 1,
    displayName: 'You',
    examDate: DEFAULT_EXAM_DATE,
    startedOn: today,
    assignments: assignmentsForPending(planItems, {}, today, DEFAULT_EXAM_DATE),
    completed: {},
    activityDates: [],
    attempts: [],
    srs: {},
    cardIntroOn: {},
    mocks: [],
    activeMock: null,
    activeQuiz: null,
    srsSession: null,
    lastShift: null,
  }
}

export function withSchedule(state: AppState, today: string): AppState {
  const filled = fillMissing(state, today)
  if (!hasOverdue(planItems, filled.completed, filled.assignments, today)) return filled
  const merged = mergePending(planItems, filled.completed, filled.assignments, today, filled.examDate)
  if (merged.moved === 0) return filled
  return {
    ...filled,
    assignments: merged.assignments,
    lastShift: { on: today, moved: merged.moved },
  }
}

function fillMissing(state: AppState, today: string): AppState {
  const missing = planItems.filter((item) => !state.completed[item.id] && !state.assignments[item.id])
  if (missing.length === 0) return state
  const extra = assignmentsForPending(missing, {}, today, state.examDate)
  return { ...state, assignments: { ...state.assignments, ...extra } }
}

export function rescheduleForExam(state: AppState, examDate: string, today: string): AppState {
  if (examDate === state.examDate) return state
  const merged = mergePending(planItems, state.completed, state.assignments, today, examDate)
  return {
    ...state,
    examDate,
    assignments: merged.assignments,
    lastShift: merged.moved > 0 ? { on: today, moved: merged.moved } : state.lastShift,
  }
}

export function loadState(): AppState {
  const today = todayISO()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return withSchedule(defaultState(today), today)
    const parsed = parseBackup(raw, today)
    if (!parsed.ok) return withSchedule(defaultState(today), today)
    return withSchedule(parsed.state, today)
  } catch {
    return withSchedule(defaultState(today), today)
  }
}

export function saveState(state: AppState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export function parseBackup(text: string, today = todayISO()): { ok: true; state: AppState } | { ok: false; error: string } {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return { ok: false, error: 'JSON として読めませんでした。' }
  }
  if (!isRecord(value) || value.version !== 1) {
    return { ok: false, error: 'このアプリのバックアップ（version 1）ではありません。' }
  }
  const base = defaultState(today)
  const examDate = typeof value.examDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.examDate) ? value.examDate : base.examDate
  const startedOn = typeof value.startedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.startedOn) ? value.startedOn : base.startedOn
  const displayName = cleanName(value.displayName) || base.displayName
  const state: AppState = {
    ...base,
    displayName,
    examDate,
    startedOn,
    assignments: cleanStringMap(value.assignments),
    completed: cleanStringMap(value.completed),
    activityDates: cleanDateList(value.activityDates),
    attempts: cleanAttempts(value.attempts),
    srs: cleanSrs(value.srs),
    cardIntroOn: cleanStringMap(value.cardIntroOn),
    mocks: [],
    activeMock: null,
    activeQuiz: null,
    srsSession: null,
    lastShift: null,
  }
  state.mocks = cleanMocks(value.mocks)
  return { ok: true, state: withSchedule(state, today) }
}

function cleanName(value: unknown): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim().slice(0, 40)
  return trimmed
}

function cleanStringMap(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {}
  const out: Record<string, string> = {}
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'string' && key.length < 80) out[key] = item.slice(0, 40)
  }
  return out
}

function cleanDateList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((item): item is string => typeof item === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item)))]
}

function cleanAttempts(value: unknown): Attempt[] {
  if (!Array.isArray(value)) return []
  const out: Attempt[] = []
  for (const item of value) {
    if (!isRecord(item)) continue
    if (typeof item.id !== 'string' || typeof item.questionId !== 'string') continue
    if (typeof item.at !== 'number' || typeof item.correct !== 'boolean') continue
    if (!DOMAINS.includes(item.domain as DomainId)) continue
    if (!MODES.includes(item.mode as AttemptMode)) continue
    const selected = Array.isArray(item.selected) ? item.selected.filter((key): key is string => typeof key === 'string').slice(0, 8) : []
    const services = Array.isArray(item.services) ? item.services.filter((service): service is string => typeof service === 'string').slice(0, 12) : []
    out.push({
      id: item.id.slice(0, 80),
      questionId: item.questionId.slice(0, 40),
      at: item.at,
      selected,
      correct: item.correct,
      mode: item.mode as AttemptMode,
      domain: item.domain as DomainId,
      services,
    })
  }
  return out.slice(-4000)
}

function cleanSrs(value: unknown): Record<string, SrsRecord> {
  if (!isRecord(value)) return {}
  const out: Record<string, SrsRecord> = {}
  for (const [key, item] of Object.entries(value)) {
    if (!isRecord(item)) continue
    if (item.kind !== 'question' && item.kind !== 'card') continue
    if (typeof item.due !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(item.due)) continue
    const kind = item.kind as SrsKind
    out[key] = {
      key,
      kind,
      ease: clampNum(item.ease, 1.3, 3.5, 2.5),
      interval: clampNum(item.interval, 0, 3650, 0),
      repetitions: clampNum(item.repetitions, 0, 10000, 0),
      due: item.due,
      lapses: clampNum(item.lapses, 0, 10000, 0),
    }
  }
  return out
}

function cleanMocks(value: unknown): AppState['mocks'] {
  if (!Array.isArray(value)) return []
  const out: AppState['mocks'] = []
  for (const item of value) {
    if (!isRecord(item)) continue
    if (typeof item.id !== 'string') continue
    if (!Array.isArray(item.questionIds) || typeof item.correct !== 'number' || typeof item.total !== 'number') continue
    const byDomain = emptyByDomain()
    if (isRecord(item.byDomain)) {
      for (const domain of DOMAINS) {
        const row = item.byDomain[domain]
        if (!isRecord(row)) continue
        byDomain[domain] = {
          correct: clampNum(row.correct, 0, 65, 0),
          total: clampNum(row.total, 0, 65, 0),
        }
      }
    }
    const answers: Record<string, string[]> = {}
    if (isRecord(item.answers)) {
      for (const [qid, selected] of Object.entries(item.answers)) {
        if (Array.isArray(selected)) answers[qid] = selected.filter((key): key is string => typeof key === 'string').slice(0, 8)
      }
    }
    out.push({
      id: item.id.slice(0, 80),
      startedAt: typeof item.startedAt === 'number' ? item.startedAt : 0,
      finishedAt: typeof item.finishedAt === 'number' ? item.finishedAt : 0,
      questionIds: item.questionIds.filter((id): id is string => typeof id === 'string').slice(0, 65),
      answers,
      correct: clampNum(item.correct, 0, 65, 0),
      total: clampNum(item.total, 0, 65, 0),
      timedOut: item.timedOut === true,
      byDomain,
    })
  }
  return out.slice(-30)
}

function emptyByDomain(): AppState['mocks'][number]['byDomain'] {
  return {
    secure: { correct: 0, total: 0 },
    resilient: { correct: 0, total: 0 },
    performance: { correct: 0, total: 0 },
    cost: { correct: 0, total: 0 },
  }
}

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback
  return Math.min(max, Math.max(min, Math.round(value * 100) / 100))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
