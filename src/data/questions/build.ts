import type { DomainId, Question } from '../../types'

type ChoiceIn = [key: string, text: string, correct: boolean, why: string]
type Row = [id: string, services: string[], type: 'single' | 'multiple', stem: string, choices: ChoiceIn[], takeaway: string]

export function qs(domain: DomainId, rows: Row[]): Question[] {
  return rows.map(([id, services, type, stem, choices, takeaway]) => ({
    id,
    domain,
    services,
    type,
    stem,
    takeaway,
    choices: choices.map(([key, text, correct, why]) => ({ key, text, correct, why })),
  }))
}
