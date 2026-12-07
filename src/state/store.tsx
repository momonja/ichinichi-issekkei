import { createContext, useContext, useEffect, useReducer, type ReactNode } from 'react'
import { questionMap } from '../data/questions'
import { planItems } from '../data/plan'
import { isCorrect } from '../lib/scoring'
import { buildSrsQueue } from '../lib/queue'
import { applyRating, cardKey, questionKey, type Rating } from '../lib/srs'
import { assignmentsForPending, mergePending } from '../lib/schedule'
import { defaultState, loadState, rescheduleForExam, saveState, withSchedule } from '../lib/storage'
import { todayISO } from '../lib/dates'
import type { ActiveQuiz, AppState, Attempt, AttemptMode, SrsKind } from '../types'

type Action =
  | { type: 'ensureSchedule'; today: string }
  | { type: 'setExamDate'; examDate: string; today: string }
  | { type: 'setName'; name: string }
  | { type: 'toggleItem'; id: string; today: string; at: string }
  | { type: 'redistribute'; today: string }
  | { type: 'startQuiz'; questionIds: string[]; mode: 'quick' | 'review'; at: number }
  | { type: 'answerQuiz'; attemptId: string; questionId: string; selected: string[]; today: string; at: number }
  | { type: 'nextQuiz' }
  | { type: 'closeQuiz' }
  | { type: 'startMock'; id: string; questionIds: string[]; at: number }
  | { type: 'mockAnswer'; questionId: string; selected: string[] }
  | { type: 'mockFlag'; questionId: string }
  | { type: 'mockIndex'; index: number }
  | { type: 'submitMock'; today: string; at: number; timedOut: boolean }
  | { type: 'startSrs'; today: string; force?: boolean }
  | {
      type: 'rateSrs'
      kind: SrsKind
      id: string
      rating: Rating
      today: string
      at: number
      attemptId?: string
      selected?: string[]
      correct?: boolean
    }
  | { type: 'import'; state: AppState }
  | { type: 'reset'; today: string }

function withActivity(state: AppState, today: string): AppState {
  if (state.activityDates.includes(today)) return state
  return { ...state, activityDates: [...state.activityDates, today] }
}

function rememberQuestion(state: AppState, questionId: string, correct: boolean, today: string): AppState {
  const question = questionMap.get(questionId)
  if (!question) return state
  const key = questionKey(question.id)
  if (!correct) {
    return { ...state, srs: { ...state.srs, [key]: applyRating(state.srs[key], key, 'question', 'again', today) } }
  }
  if (!state.srs[key]) return state
  return { ...state, srs: { ...state.srs, [key]: applyRating(state.srs[key], key, 'question', 'good', today) } }
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'ensureSchedule':
      return withSchedule(state, action.today)
    case 'setExamDate':
      if (!/^\d{4}-\d{2}-\d{2}$/.test(action.examDate)) return state
      return rescheduleForExam(state, action.examDate, action.today)
    case 'setName': {
      const name = action.name.trim().slice(0, 40)
      if (!name) return state
      return { ...state, displayName: name }
    }
    case 'toggleItem': {
      if (state.completed[action.id]) {
        const completed = { ...state.completed }
        delete completed[action.id]
        return { ...state, completed }
      }
      return withActivity(
        { ...state, completed: { ...state.completed, [action.id]: action.at } },
        action.today,
      )
    }
    case 'redistribute': {
      const merged = mergePending(planItems, state.completed, state.assignments, action.today, state.examDate)
      return {
        ...state,
        assignments: merged.assignments,
        lastShift: merged.moved > 0 ? { on: action.today, moved: merged.moved } : state.lastShift,
      }
    }
    case 'startQuiz':
      return {
        ...state,
        activeQuiz: {
          id: `quiz-${action.at}`,
          mode: action.mode,
          questionIds: action.questionIds,
          index: 0,
          answers: {},
          revealed: [],
          startedAt: action.at,
        },
      }
    case 'answerQuiz': {
      const quiz = state.activeQuiz
      const question = questionMap.get(action.questionId)
      if (!quiz || !question || quiz.revealed.includes(action.questionId)) return state
      const correct = isCorrect(question.choices, action.selected)
      const attempt = {
        id: action.attemptId,
        questionId: question.id,
        at: action.at,
        selected: action.selected,
        correct,
        mode: quiz.mode as AttemptMode,
        domain: question.domain,
        services: question.services,
      }
      const next: ActiveQuiz = {
        ...quiz,
        answers: { ...quiz.answers, [question.id]: action.selected },
        revealed: [...quiz.revealed, question.id],
      }
      return rememberQuestion(
        withActivity(
          { ...state, activeQuiz: next, attempts: [...state.attempts, attempt].slice(-4000) },
          action.today,
        ),
        question.id,
        correct,
        action.today,
      )
    }
    case 'nextQuiz': {
      if (!state.activeQuiz) return state
      return { ...state, activeQuiz: { ...state.activeQuiz, index: state.activeQuiz.index + 1 } }
    }
    case 'closeQuiz':
      return { ...state, activeQuiz: null }
    case 'startMock':
      return {
        ...state,
        activeMock: {
          id: action.id,
          startedAt: action.at,
          durationSec: 130 * 60,
          questionIds: action.questionIds,
          answers: {},
          flagged: [],
          index: 0,
        },
      }
    case 'mockAnswer': {
      if (!state.activeMock) return state
      return {
        ...state,
        activeMock: {
          ...state.activeMock,
          answers: { ...state.activeMock.answers, [action.questionId]: action.selected },
        },
      }
    }
    case 'mockFlag': {
      if (!state.activeMock) return state
      const has = state.activeMock.flagged.includes(action.questionId)
      return {
        ...state,
        activeMock: {
          ...state.activeMock,
          flagged: has
            ? state.activeMock.flagged.filter((id) => id !== action.questionId)
            : [...state.activeMock.flagged, action.questionId],
        },
      }
    }
    case 'mockIndex': {
      if (!state.activeMock) return state
      const index = Math.max(0, Math.min(state.activeMock.questionIds.length - 1, action.index))
      return { ...state, activeMock: { ...state.activeMock, index } }
    }
    case 'submitMock': {
      const mock = state.activeMock
      if (!mock) return state
      const asked = mock.questionIds.map((id) => questionMap.get(id)).filter((question) => question !== undefined)
      let correct = 0
      const byDomain = {
        secure: { correct: 0, total: 0 },
        resilient: { correct: 0, total: 0 },
        performance: { correct: 0, total: 0 },
        cost: { correct: 0, total: 0 },
      }
      const attempts: Attempt[] = [...state.attempts]
      let next = state
      asked.forEach((question, index) => {
        const selected = mock.answers[question.id] ?? []
        const ok = isCorrect(question.choices, selected)
        if (ok) correct += 1
        byDomain[question.domain].total += 1
        if (ok) byDomain[question.domain].correct += 1
        attempts.push({
          id: `${mock.id}-${index}`,
          questionId: question.id,
          at: action.at,
          selected,
          correct: ok,
          mode: 'mock' as const,
          domain: question.domain,
          services: question.services,
        })
        next = rememberQuestion(next, question.id, ok, action.today)
      })
      return withActivity(
        {
          ...next,
          attempts: attempts.slice(-4000),
          activeMock: null,
          mocks: [
            ...state.mocks,
            {
              id: mock.id,
              startedAt: mock.startedAt,
              finishedAt: action.at,
              questionIds: mock.questionIds,
              answers: mock.answers,
              correct,
              total: asked.length,
              timedOut: action.timedOut,
              byDomain,
            },
          ].slice(-30),
        },
        action.today,
      )
    }
    case 'startSrs': {
      if (!action.force && state.srsSession && state.srsSession.on === action.today) return state
      return { ...state, srsSession: { on: action.today, items: buildSrsQueue(state, action.today) } }
    }
    case 'rateSrs': {
      const session = state.srsSession
      if (!session || session.items.length === 0) return state
      const current = session.items[0]
      if (!current || current.kind !== action.kind || current.id !== action.id) return state
      const key = action.kind === 'question' ? questionKey(action.id) : cardKey(action.id)
      const record = applyRating(state.srs[key], key, action.kind, action.rating, action.today)
      const rest = session.items.slice(1)
      const items = action.rating === 'again' && current.again < 2 ? [...rest, { ...current, again: current.again + 1 }] : rest
      let next: AppState = {
        ...state,
        srs: { ...state.srs, [key]: record },
        cardIntroOn:
          action.kind === 'card' && !state.srs[key] ? { ...state.cardIntroOn, [action.id]: action.today } : state.cardIntroOn,
        srsSession: { on: session.on, items },
      }
      if (action.kind === 'question' && action.attemptId && action.selected && typeof action.correct === 'boolean') {
        const question = questionMap.get(action.id)
        if (question) {
          next = {
            ...next,
            attempts: [
              ...next.attempts,
              {
                id: action.attemptId,
                questionId: question.id,
                at: action.at,
                selected: action.selected,
                correct: action.correct,
                mode: 'srs' as const,
                domain: question.domain,
                services: question.services,
              },
            ].slice(-4000),
          }
        }
      }
      return withActivity(next, action.today)
    }
    case 'import':
      return action.state
    case 'reset': {
      const fresh = defaultState(action.today)
      return {
        ...fresh,
        displayName: state.displayName,
        examDate: state.examDate,
        assignments: assignmentsForPending(planItems, {}, action.today, state.examDate),
      }
    }
    default:
      return state
  }
}

type Store = {
  state: AppState
  today: string
  setExamDate: (examDate: string) => void
  setName: (name: string) => void
  toggleItem: (id: string) => void
  redistribute: () => void
  startQuiz: (questionIds: string[], mode: 'quick' | 'review') => void
  answerQuiz: (questionId: string, selected: string[]) => void
  nextQuiz: () => void
  closeQuiz: () => void
  startMock: (questionIds: string[]) => string
  mockAnswer: (questionId: string, selected: string[]) => void
  mockFlag: (questionId: string) => void
  mockIndex: (index: number) => void
  submitMock: (timedOut: boolean) => void
  startSrs: (force?: boolean) => void
  rateSrs: (input: {
    kind: SrsKind
    id: string
    rating: Rating
    selected?: string[]
    correct?: boolean
  }) => void
  importState: (state: AppState) => void
  reset: () => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState)
  const today = useTodayClock()

  useEffect(() => {
    saveState(state)
  }, [state])

  useEffect(() => {
    dispatch({ type: 'ensureSchedule', today })
    dispatch({ type: 'startSrs', today })
  }, [today])

  const api: Store = {
    state,
    today,
    setExamDate: (examDate) => dispatch({ type: 'setExamDate', examDate, today: todayISO() }),
    setName: (name) => dispatch({ type: 'setName', name }),
    toggleItem: (id) => dispatch({ type: 'toggleItem', id, today: todayISO(), at: new Date().toISOString() }),
    redistribute: () => dispatch({ type: 'redistribute', today: todayISO() }),
    startQuiz: (questionIds, mode) => dispatch({ type: 'startQuiz', questionIds, mode, at: Date.now() }),
    answerQuiz: (questionId, selected) =>
      dispatch({
        type: 'answerQuiz',
        attemptId: `a-${Date.now()}-${questionId}`,
        questionId,
        selected,
        today: todayISO(),
        at: Date.now(),
      }),
    nextQuiz: () => dispatch({ type: 'nextQuiz' }),
    closeQuiz: () => dispatch({ type: 'closeQuiz' }),
    startMock: (questionIds) => {
      const id = `mock-${Date.now()}`
      dispatch({ type: 'startMock', id, questionIds, at: Date.now() })
      return id
    },
    mockAnswer: (questionId, selected) => dispatch({ type: 'mockAnswer', questionId, selected }),
    mockFlag: (questionId) => dispatch({ type: 'mockFlag', questionId }),
    mockIndex: (index) => dispatch({ type: 'mockIndex', index }),
    submitMock: (timedOut) => dispatch({ type: 'submitMock', today: todayISO(), at: Date.now(), timedOut }),
    startSrs: (force) => dispatch({ type: 'startSrs', today: todayISO(), force }),
    rateSrs: (input) =>
      dispatch({
        type: 'rateSrs',
        ...input,
        today: todayISO(),
        at: Date.now(),
        attemptId: input.kind === 'question' ? `s-${Date.now()}-${input.id}` : undefined,
      }),
    importState: (next) => dispatch({ type: 'import', state: next }),
    reset: () => dispatch({ type: 'reset', today: todayISO() }),
  }

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

function useTodayClock(): string {
  const [today, setToday] = useReducer((_: string, value: string) => value, todayISO())
  useEffect(() => {
    const id = window.setInterval(() => setToday(todayISO()), 30000)
    return () => window.clearInterval(id)
  }, [])
  return today
}

export function useApp(): Store {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('StoreProvider の外で useApp が呼ばれました')
  return ctx
}
