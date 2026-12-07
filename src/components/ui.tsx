import type { ReactNode } from 'react'
import { requiredCount } from '../lib/scoring'
import type { DomainId, Question } from '../types'

export function Modal({
  title,
  children,
  onClose,
}: {
  title: string
  children: ReactNode
  onClose: () => void
}) {
  return (
    <div className="modal-back" role="presentation" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="modal-title">{title}</h2>
        {children}
      </div>
    </div>
  )
}

export function DomainPill({ id, label }: { id: DomainId | 'foundation'; label: string }) {
  return <span className={`pill d-${id}`}>{label}</span>
}

export function ChoiceList({
  question,
  selected,
  revealed,
  onToggle,
}: {
  question: Question
  selected: string[]
  revealed: boolean
  onToggle: (key: string) => void
}) {
  const need = requiredCount(question.choices)
  return (
    <div>
      <p className="hint">{need === 1 ? '1 つ選びます' : `${need} つ選びます。過不足なく一致したときだけ正解です。`}</p>
      <div className="choices" role="group" aria-label="選択肢">
        {question.choices.map((choice) => {
          const on = selected.includes(choice.key)
          const className = [
            'choice',
            on ? 'is-on' : '',
            revealed && choice.correct ? 'is-right' : '',
            revealed && on && !choice.correct ? 'is-wrong' : '',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <button
              key={choice.key}
              type="button"
              className={className}
              aria-pressed={on}
              disabled={revealed}
              onClick={() => onToggle(choice.key)}
            >
              <span className="choice-key">{choice.key}</span>
              <span className="choice-body">
                <span className="choice-text">{choice.text}</span>
                {revealed && <span className="why">{choice.why}</span>}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function toggleKey(type: Question['type'], selected: string[], key: string): string[] {
  if (type === 'single') return [key]
  return selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key]
}
