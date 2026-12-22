import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { flashcards } from '../data/flashcards'
import { DOMAIN_LABEL } from '../data/domains'
import { questionMap, questions } from '../data/questions'
import { isCorrect, requiredCount } from '../lib/scoring'
import { reviewLoad } from '../lib/queue'
import { wrongQuestionIds } from '../lib/stats'
import { useApp } from '../state/store'
import { ChoiceList, DomainPill, toggleKey } from '../components/ui'
import type { Rating } from '../lib/srs'

export function ReviewHome() {
  const { state, today } = useApp()
  const due = reviewLoad(state, today)
  const wrongs = wrongQuestionIds(state.attempts, questions)
  return (
    <div className="page">
      <header className="page-head">
        <h1>復習</h1>
        <p className="lede">間違えた問題と、サービスの比較カードが、間隔を空けて戻ってきます。通勤中は、カードだけでも復習できます。</p>
      </header>
      <section className="jump">
        <Link to="/review/srs" className="jump-card">
          <span>今日の間隔反復</span>
          <strong>{due}</strong>
          <em>期限が来た問題と、新しいカードです（1 日 8 枚まで）。</em>
        </Link>
        <Link to="/review/wrongs" className="jump-card">
          <span>間違い直し</span>
          <strong>{wrongs.length}</strong>
          <em>直近の解答が不正解だった問題です。</em>
        </Link>
      </section>
    </div>
  )
}

export function WrongsPage() {
  const { state, startQuiz } = useApp()
  const navigate = useNavigate()
  const ids = wrongQuestionIds(state.attempts, questions)

  function start(list: string[]) {
    if (list.length === 0) return
    startQuiz(list, 'review')
    navigate('/quiz/run')
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1>間違い直し</h1>
        <p className="lede">直近で間違えた問題です。解き直して正解すると、次に出るまでの間隔が広がります。また間違えると、明日また出題されます。</p>
      </header>
      {ids.length === 0 ? (
        <p className="empty">いま解き直す問題はありません。</p>
      ) : (
        <>
          <button type="button" className="btn btn-primary" onClick={() => start(ids.slice(0, 20))}>
            {Math.min(20, ids.length)} 問を解く
          </button>
          <ul className="result-list">
            {ids.map((id) => {
              const question = questionMap.get(id)
              if (!question) return null
              return (
                <li key={id}>
                  <button type="button" className="linkish" onClick={() => start([id])}>
                    <DomainPill id={question.domain} label={DOMAIN_LABEL[question.domain]} />
                    <span>{question.stem}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}

const RATINGS: { id: Rating; label: string }[] = [
  { id: 'again', label: 'もう一度' },
  { id: 'hard', label: '難しい' },
  { id: 'good', label: 'できた' },
  { id: 'easy', label: 'やさしい' },
]

export function SrsPage() {
  const { state, today, startSrs, rateSrs } = useApp()
  const [picked, setPicked] = useState<string[]>([])
  const [flipped, setFlipped] = useState(false)
  const [graded, setGraded] = useState(false)

  useEffect(() => {
    startSrs(false)
  }, [startSrs])

  const current = state.srsSession?.items[0]
  useEffect(() => {
    setPicked([])
    setFlipped(false)
    setGraded(false)
  }, [current?.kind, current?.id, current?.again])

  if (!state.srsSession || state.srsSession.on !== today) {
    return (
      <div className="page">
        <p>復習を準備しています。</p>
      </div>
    )
  }
  if (!current) {
    return (
      <div className="page">
        <header className="page-head">
          <h1>今日の分はここまで</h1>
          <p className="lede">期限が来ていた問題と、今日の新しいカードはここまでです。明日また続きから復習できます。</p>
        </header>
        <Link className="btn" to="/review">
          復習に戻る
        </Link>
      </div>
    )
  }

  const left = state.srsSession.items.length

  if (current.kind === 'card') {
    const card = flashcards.find((item) => item.id === current.id)
    if (!card) {
      return (
        <div className="page">
          <p>カードが見つかりません。</p>
          <button
            type="button"
            className="btn"
            onClick={() => rateSrs({ kind: 'card', id: current.id, rating: 'easy' })}
          >
            飛ばす
          </button>
        </div>
      )
    }
    return (
      <div className="page">
        <p className="progress-line">
          カード · 残り {left} 枚
          {card.domain === 'foundation' ? <DomainPill id="foundation" label="判断" /> : <DomainPill id={card.domain} label={DOMAIN_LABEL[card.domain]} />}
        </p>
        <button type="button" className="flash" onClick={() => setFlipped(true)}>
          <span className="quiet">{flipped ? '裏面' : '表面 · タップして答えを見る'}</span>
          <strong>{flipped ? card.back : card.front}</strong>
        </button>
        {flipped && (
          <div className="rate-row">
            {RATINGS.map((rating) => (
              <button key={rating.id} type="button" className="btn" onClick={() => rateSrs({ kind: 'card', id: card.id, rating: rating.id })}>
                {rating.label}
              </button>
            ))}
          </div>
        )}
      </div>
    )
  }

  const question = questionMap.get(current.id)
  if (!question) {
    return (
      <div className="page">
        <button type="button" className="btn" onClick={() => rateSrs({ kind: 'question', id: current.id, rating: 'easy' })}>
          不明な問題を飛ばす
        </button>
      </div>
    )
  }
  const need = requiredCount(question.choices)
  const correct = graded && isCorrect(question.choices, picked)

  function grade() {
    if (picked.length !== need) return
    setGraded(true)
  }

  return (
    <div className="page">
      <p className="progress-line">
        間違えた問題 · 残り {left} 問
        <DomainPill id={question.domain} label={DOMAIN_LABEL[question.domain]} />
      </p>
      <h1 className="stem">{question.stem}</h1>
      <ChoiceList question={question} selected={picked} revealed={graded} onToggle={(key) => !graded && setPicked((curr) => toggleKey(question.type, curr, key))} />
      {graded && <p className="takeaway">{question.takeaway}</p>}
      {!graded ? (
        <button type="button" className="btn btn-primary" disabled={picked.length !== need} onClick={grade}>
          解答を見る
        </button>
      ) : (
        <div className="rate-row">
          {RATINGS.map((rating) => (
            <button
              key={rating.id}
              type="button"
              className={`btn${(correct && rating.id === 'good') || (!correct && rating.id === 'again') ? ' btn-primary' : ''}`}
              onClick={() =>
                rateSrs({
                  kind: 'question',
                  id: question.id,
                  rating: rating.id,
                  selected: picked,
                  correct,
                })
              }
            >
              {rating.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
