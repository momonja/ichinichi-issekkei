import type { Question } from '../../types'
import { costQuestions } from './cost'
import { performanceQuestions } from './performance'
import { resilientQuestions } from './resilient'
import { secureQuestions } from './secure'

export const questions: Question[] = [
  ...secureQuestions,
  ...resilientQuestions,
  ...performanceQuestions,
  ...costQuestions,
]

export const questionMap = new Map(questions.map((question) => [question.id, question]))

export function servicesInBank(): string[] {
  return [...new Set(questions.flatMap((question) => question.services))].sort((a, b) => a.localeCompare(b, 'en'))
}
