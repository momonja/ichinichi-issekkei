export type DomainId = 'secure' | 'resilient' | 'performance' | 'cost'

export type Choice = {
  key: string
  text: string
  correct: boolean
  why: string
}

export type Question = {
  id: string
  domain: DomainId
  services: string[]
  type: 'single' | 'multiple'
  stem: string
  choices: Choice[]
  takeaway: string
}

export type Flashcard = {
  id: string
  domain: DomainId | 'foundation'
  services: string[]
  front: string
  back: string
}

export type PlanKind = 'learn' | 'compare' | 'practice' | 'review' | 'mock'

export type PlanItem = {
  id: string
  slot: number
  title: string
  detail: string
  domain: DomainId | 'foundation'
  services: string[]
  minutes: number
  kind: PlanKind
  quizDomain?: DomainId
  quizCount?: number
}

export type AttemptMode = 'quick' | 'mock' | 'review' | 'srs'

export type Attempt = {
  id: string
  questionId: string
  at: number
  selected: string[]
  correct: boolean
  mode: AttemptMode
  domain: DomainId
  services: string[]
}

export type SrsKind = 'question' | 'card'

export type SrsRecord = {
  key: string
  kind: SrsKind
  ease: number
  interval: number
  repetitions: number
  due: string
  lapses: number
}

export type MockRecord = {
  id: string
  startedAt: number
  finishedAt: number
  questionIds: string[]
  answers: Record<string, string[]>
  correct: number
  total: number
  timedOut: boolean
  byDomain: Record<DomainId, { correct: number; total: number }>
}

export type ActiveMock = {
  id: string
  startedAt: number
  durationSec: number
  questionIds: string[]
  answers: Record<string, string[]>
  flagged: string[]
  index: number
}

export type ActiveQuiz = {
  id: string
  mode: 'quick' | 'review'
  questionIds: string[]
  index: number
  answers: Record<string, string[]>
  revealed: string[]
  startedAt: number
}

export type SrsSessionItem = {
  kind: SrsKind
  id: string
  again: number
}

export type SrsSession = {
  on: string
  items: SrsSessionItem[]
}

export type ShiftNote = {
  on: string
  moved: number
}

export type AppState = {
  version: 1
  displayName: string
  examDate: string
  startedOn: string
  assignments: Record<string, string>
  completed: Record<string, string>
  activityDates: string[]
  attempts: Attempt[]
  srs: Record<string, SrsRecord>
  cardIntroOn: Record<string, string>
  mocks: MockRecord[]
  activeMock: ActiveMock | null
  activeQuiz: ActiveQuiz | null
  srsSession: SrsSession | null
  lastShift: ShiftNote | null
}
