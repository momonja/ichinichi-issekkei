import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { DOMAIN_LABEL } from '../data/domains'
import { questionMap } from '../data/questions'
import { isCorrect, requiredCount } from '../lib/scoring'
import { accuracyOf, pct } from '../lib/stats'
import { useApp } from '../state/store'
import { ChoiceList, DomainPill, toggleKey } from '../components/ui'

export function QuizRun() {
  const { state, answerQuiz, nextQuiz, closeQuiz } = useApp()
  const quiz = state.activeQuiz
  const [picked, setPicked] = useState<string[]>([])

  useEffect(() => {
    setPicked([])
  }, [quiz?.index, quiz?.id])

  if (!quiz) return <Navigate to="/quiz" replace />

  if (quiz.index >= quiz.questionIds.length) {
    const rows = quiz.questionIds.map((id) => questionMap.get(id)).filter((question) => question !== undefined)
    const correct = rows.filter((question) => isCorrect(question.choices, quiz.answers[question.id] ?? [])).length
    return (
      <div className="page">
        <header className="page-head">
          <h1>クイズの結果</h1>
          <p className="days-num small-num">
            {correct}
            <span>/{rows.length}</span>
          </p>
          <p className="lede">正答率 {pct(accuracyOf(correct, rows.length))}。誤った問題は、明日以降の間隔反復に入ります。</p>
        </header>
        <ul className="result-list">
          {rows.map((question) => {
            const ok = isCorrect(question.choices, quiz.answers[question.id] ?? [])
            return (
              <li key={question.id} className={ok ? 'is-right' : 'is-wrong'}>
                <p>
                  {ok ? '正解' : '不正解'} · {question.id}
                </p>
                <p>{question.stem}</p>
              </li>
            )
          })}
        </ul>
        <button type="button" className="btn btn-primary" onClick={closeQuiz}>
          問題の一覧へ
        </button>
      </div>
    )
  }

  const question = questionMap.get(quiz.questionIds[quiz.index] ?? '')
  if (!question) {
    return (
      <div className="page">
        <p>問題を読み込めませんでした。</p>
        <button type="button" className="btn" onClick={nextQuiz}>
          次へ
        </button>
      </div>
    )
  }

  const revealed = quiz.revealed.includes(question.id)
  const need = requiredCount(question.choices)
  const ok = revealed && isCorrect(question.choices, quiz.answers[question.id] ?? picked)

  function grade() {
    if (picked.length !== need) return
    answerQuiz(question!.id, picked)
  }

  return (
    <div className="page">
      <p className="progress-line">
        {quiz.index + 1} / {quiz.questionIds.length}
        <DomainPill id={question.domain} label={DOMAIN_LABEL[question.domain]} />
        <span className="quiet">{question.services.join(' · ')}</span>
      </p>
      <h1 className="stem">{question.stem}</h1>
      <ChoiceList
        question={question}
        selected={revealed ? (quiz.answers[question.id] ?? []) : picked}
        revealed={revealed}
        onToggle={(key) => setPicked((current) => toggleKey(question.type, current, key))}
      />
      {revealed && (
        <div className={`takeaway ${ok ? 'is-right' : 'is-wrong'}`} role="status">
          <p>{ok ? '一致しました。' : '一致しません。この問題は明日の復習に入ります。'}</p>
          <p>{question.takeaway}</p>
        </div>
      )}
      <div className="row-actions">
        {!revealed ? (
          <button type="button" className="btn btn-primary" disabled={picked.length !== need} onClick={grade}>
            解答を見る
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={nextQuiz}>
            {quiz.index + 1 === quiz.questionIds.length ? '結果を見る' : '次の問題'}
          </button>
        )}
        <Link to="/quiz" className="btn" onClick={closeQuiz}>
          やめる
        </Link>
      </div>
    </div>
  )
}
