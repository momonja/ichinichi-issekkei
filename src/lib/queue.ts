import { flashcards } from '../data/flashcards'
import { cardKey, NEW_CARDS_PER_DAY } from './srs'
import type { AppState, SrsSessionItem } from '../types'

export function buildSrsQueue(state: AppState, today: string): SrsSessionItem[] {
  const due = Object.values(state.srs)
    .filter((record) => record.due <= today)
    .sort((a, b) => a.due.localeCompare(b.due) || a.key.localeCompare(b.key))
  const introToday = Object.values(state.cardIntroOn).filter((date) => date === today).length
  const quota = Math.max(0, NEW_CARDS_PER_DAY - introToday)
  const fresh = flashcards.filter((card) => !state.srs[cardKey(card.id)]).slice(0, quota)
  const idOf = (key: string) => key.slice(key.indexOf(':') + 1)
  return [
    ...due
      .filter((record) => record.kind === 'question')
      .map((record) => ({ kind: 'question' as const, id: idOf(record.key), again: 0 })),
    ...due
      .filter((record) => record.kind === 'card')
      .map((record) => ({ kind: 'card' as const, id: idOf(record.key), again: 0 })),
    ...fresh.map((card) => ({ kind: 'card' as const, id: card.id, again: 0 })),
  ]
}

export function reviewLoad(state: AppState, today: string): number {
  if (state.srsSession && state.srsSession.on === today) return state.srsSession.items.length
  return buildSrsQueue(state, today).length
}
