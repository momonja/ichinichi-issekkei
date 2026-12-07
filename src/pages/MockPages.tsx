import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { DOMAIN_LABEL } from '../data/domains'
import { questionMap, questions } from '../data/questions'
import { isCorrect, pickMockQuestions } from '../lib/scoring'
import { pct, accuracyOf } from '../lib/stats'
import { useApp } from '../state/store'
import { ChoiceList, DomainPill, Modal, toggleKey } from '../components/ui'

const submittedMocks = new Set<string>()

export function MockHome() {
  const { state, startMock } = useApp()
  const navigate = useNavigate()
  const [ask, setAsk] = useState(false)

  function begin() {
    const picked = pickMockQuestions(questions, Date.now() % 2147483647)
    startMock(picked.map((question) => question.id))
    navigate('/mock/run')
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1>模擬試験</h1>
        <p className="lede">65 問、130 分。セキュア 20、弾力性 17、パフォーマンス 16、コスト 12。未解答は不正解です。時計は画面を離れても進みます。</p>
      </header>
      {state.activeMock ? (
        <button type="button" className="btn btn-primary" onClick={() => navigate('/mock/run')}>
          進行中の試験に戻る
        </button>
      ) : (
        <button type="button" className="btn btn-primary" onClick={() => setAsk(true)}>
          130 分の試験を始める
        </button>
      )}
      {state.mocks.length > 0 && (
        <section className="block">
          <h2>これまでの結果</h2>
          <ul className="result-list">
            {state.mocks
              .slice()
              .reverse()
              .map((mock) => (
                <li key={mock.id}>
                  <Link to={`/mock/result/${mock.id}`}>
                    {mock.correct}/{mock.total}（{pct(accuracyOf(mock.correct, mock.total))}）
                    {mock.timedOut ? ' · 時間切れ' : ''}
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      )}
      {ask && (
        <Modal title="始めますか" onClose={() => setAsk(false)}>
          <p>130 分は止まりません。解説は提出後です。途中の解答はこのブラウザに残ります。</p>
          <div className="row-actions">
            <button type="button" className="btn" onClick={() => setAsk(false)}>
              まだ
            </button>
            <button type="button" className="btn btn-primary" onClick={begin}>
              始める
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

export function MockRun() {
  const { state, mockAnswer, mockFlag, mockIndex, submitMock } = useApp()
  const navigate = useNavigate()
  const mock = state.activeMock
  const [now, setNow] = useState(() => Date.now())
  const [ask, setAsk] = useState(false)

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [])

  const remain = mock ? Math.max(0, mock.durationSec - Math.floor((now - mock.startedAt) / 1000)) : 0

  function finish(timedOut: boolean) {
    if (!mock || submittedMocks.has(mock.id)) return
    submittedMocks.add(mock.id)
    const id = mock.id
    submitMock(timedOut)
    navigate(`/mock/result/${id}`)
  }

  useEffect(() => {
    if (mock && remain === 0) finish(true)
    // finish is stable enough for the zero-crossing; the set guards a second submit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remain, mock?.id])

  if (!mock) return <Navigate to="/mock" replace />
  const question = questionMap.get(mock.questionIds[mock.index] ?? '')
  if (!question) return <Navigate to="/mock" replace />
  const selected = mock.answers[question.id] ?? []
  const low = remain < 600

  return (
    <div className="page">
      <div className={`timer-bar${low ? ' is-low' : ''}`}>
        <p className="timer" role="timer" aria-label="残り時間">
          {formatClock(remain)}
        </p>
        <p className="quiet">
          {mock.index + 1} / {mock.questionIds.length}
          {low ? ' · 残り 10 分を切りました' : ''}
        </p>
      </div>
      <p className="progress-line">
        <DomainPill id={question.domain} label={DOMAIN_LABEL[question.domain]} />
        <span className="quiet">{question.id}</span>
        <button type="button" className={`btn tiny${mock.flagged.includes(question.id) ? ' is-on' : ''}`} onClick={() => mockFlag(question.id)}>
          {mock.flagged.includes(question.id) ? 'フラグを外す' : 'あとで見る'}
        </button>
      </p>
      <h1 className="stem">{question.stem}</h1>
      <ChoiceList
        question={question}
        selected={selected}
        revealed={false}
        onToggle={(key) => mockAnswer(question.id, toggleKey(question.type, selected, key))}
      />
      <div className="row-actions">
        <button type="button" className="btn" disabled={mock.index === 0} onClick={() => mockIndex(mock.index - 1)}>
          前へ
        </button>
        <button
          type="button"
          className="btn"
          disabled={mock.index === mock.questionIds.length - 1}
          onClick={() => mockIndex(mock.index + 1)}
        >
          次へ
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setAsk(true)}>
          提出する
        </button>
      </div>
      <div className="q-grid" aria-label="問題番号">
        {mock.questionIds.map((id, index) => {
          const answered = (mock.answers[id] ?? []).length > 0
          const flagged = mock.flagged.includes(id)
          return (
            <button
              key={id}
              type="button"
              className={`q-dot${index === mock.index ? ' is-on' : ''}${answered ? ' is-done' : ''}${flagged ? ' is-flag' : ''}`}
              onClick={() => mockIndex(index)}
            >
              {index + 1}
            </button>
          )
        })}
      </div>
      {ask && (
        <Modal title="提出しますか" onClose={() => setAsk(false)}>
          <p>
            解答済み {(mock.questionIds.filter((id) => (mock.answers[id] ?? []).length > 0)).length} / {mock.questionIds.length}
            。未解答は不正解になります。
          </p>
          <div className="row-actions">
            <button type="button" className="btn" onClick={() => setAsk(false)}>
              戻る
            </button>
            <button type="button" className="btn btn-primary" onClick={() => finish(false)}>
              提出する
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

export function MockResult() {
  const { id } = useParams()
  const { state } = useApp()
  const mock = state.mocks.find((item) => item.id === id)
  const [onlyWrong, setOnlyWrong] = useState(true)
  if (!mock) {
    return (
      <div className="page">
        <h1>結果が見つかりません</h1>
        <Link to="/mock">模擬試験へ</Link>
      </div>
    )
  }
  const rows = mock.questionIds.map((qid) => questionMap.get(qid)).filter((question) => question !== undefined)
  const visible = rows.filter((question) => {
    if (!onlyWrong) return true
    return !isCorrect(question.choices, mock.answers[question.id] ?? [])
  })
  return (
    <div className="page">
      <header className="page-head">
        <h1>模擬試験の結果</h1>
        <p className="days-num small-num">
          {mock.correct}
          <span>/{mock.total}</span>
        </p>
        <p className="lede">
          {pct(accuracyOf(mock.correct, mock.total))}
          {mock.timedOut ? '。時間切れで提出しました。' : '。'}
          練習の目標は 72%（47/65）以上です。本番は正答がスケールされ、問題ごとの配点は公開されていません。
        </p>
      </header>
      <ul className="domain-score">
        {(Object.keys(mock.byDomain) as (keyof typeof mock.byDomain)[]).map((domain) => (
          <li key={domain}>
            <DomainPill id={domain} label={DOMAIN_LABEL[domain]} />
            <span>
              {mock.byDomain[domain].correct}/{mock.byDomain[domain].total}
            </span>
          </li>
        ))}
      </ul>
      <div className="row-actions">
        <button type="button" className={`btn${onlyWrong ? ' is-on' : ''}`} onClick={() => setOnlyWrong(true)}>
          誤りだけ
        </button>
        <button type="button" className={`btn${!onlyWrong ? ' is-on' : ''}`} onClick={() => setOnlyWrong(false)}>
          すべて
        </button>
      </div>
      {visible.length === 0 ? (
        <p className="empty">誤答はありません。</p>
      ) : (
        visible.map((question) => {
          const selected = mock.answers[question.id] ?? []
          const ok = isCorrect(question.choices, selected)
          return (
            <article key={question.id} className="review-q">
              <p className="progress-line">
                <DomainPill id={question.domain} label={DOMAIN_LABEL[question.domain]} />
                <span>{ok ? '正解' : '不正解'}</span>
              </p>
              <h2 className="stem">{question.stem}</h2>
              <ChoiceList question={question} selected={selected} revealed onToggle={() => undefined} />
              <p className="takeaway">{question.takeaway}</p>
            </article>
          )
        })
      )}
      <Link className="btn" to="/stats">
        分析を見る
      </Link>
    </div>
  )
}

function formatClock(total: number): string {
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}
