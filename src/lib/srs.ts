import { addDays } from './dates'
import type { SrsKind, SrsRecord } from '../types'

export type Rating = 'again' | 'hard' | 'good' | 'easy'

export function applyRating(
  prev: SrsRecord | undefined,
  key: string,
  kind: SrsKind,
  rating: Rating,
  today: string,
): SrsRecord {
  const ease0 = prev?.ease ?? 2.5
  const reps0 = prev?.repetitions ?? 0
  const interval0 = prev?.interval ?? 0
  const lapses0 = prev?.lapses ?? 0

  if (rating === 'again') {
    return {
      key,
      kind,
      ease: roundEase(Math.max(1.3, ease0 - 0.2)),
      interval: 1,
      repetitions: 0,
      due: addDays(today, 1),
      lapses: lapses0 + 1,
    }
  }

  let ease = ease0
  let interval = 1
  if (rating === 'hard') {
    ease = Math.max(1.3, ease0 - 0.15)
    interval = reps0 === 0 ? 1 : Math.max(1, Math.round((interval0 || 1) * 1.2))
  } else if (rating === 'good') {
    if (reps0 === 0) interval = 1
    else if (reps0 === 1) interval = 3
    else interval = Math.max(1, Math.round((interval0 || 1) * ease0))
  } else {
    ease = ease0 + 0.15
    interval = reps0 === 0 ? 3 : Math.max(1, Math.round((interval0 || 1) * ease0 * 1.3))
  }

  return {
    key,
    kind,
    ease: roundEase(ease),
    interval,
    repetitions: reps0 + 1,
    due: addDays(today, interval),
    lapses: lapses0,
  }
}

function roundEase(n: number): number {
  return Math.round(n * 100) / 100
}

export function questionKey(id: string): string {
  return `q:${id}`
}

export function cardKey(id: string): string {
  return `c:${id}`
}

export const NEW_CARDS_PER_DAY = 8
