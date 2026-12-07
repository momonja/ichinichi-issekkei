import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { DOMAINS } from '../data/domains'
import { questions, servicesInBank } from '../data/questions'
import { pickQuizIds } from '../lib/scoring'
import { useApp } from '../state/store'

const COUNTS = [5, 10, 15, 20]

export function QuizHome() {
  const { state, startQuiz } = useApp()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const services = servicesInBank()
  const [domain, setDomain] = useState(params.get('domain') ?? 'all')
  const [service, setService] = useState(params.get('service') ?? 'all')
  const initialCount = Number(params.get('count'))
  const [count, setCount] = useState(COUNTS.includes(initialCount) ? initialCount : 10)
  const [note, setNote] = useState('')

  function start() {
    const ids = pickQuizIds(questions, domain, service, count, Date.now() % 2147483647)
    if (ids.length === 0) {
      setNote('その条件の問題はまだありません。分野かサービスを広げてください。')
      return
    }
    startQuiz(ids, 'quick')
    navigate('/quiz/run')
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1>問題</h1>
        <p className="lede">
          シナリオはすべてこのアプリのオリジナルです。学習クイズは解答の直後に、各選択肢の理由を出します。模擬試験は 65 問・130 分で、解説は提出のあとです。
        </p>
      </header>
      {state.activeQuiz && (
        <p className="banner">
          途中のクイズがあります。<Link to="/quiz/run">続ける</Link>
        </p>
      )}
      {state.activeMock && (
        <p className="banner warn">
          模擬試験の時計は進んでいます。<Link to="/mock/run">試験に戻る</Link>
        </p>
      )}
      <section className="block">
        <h2>短いクイズ</h2>
        <label className="field">
          分野
          <select value={domain} onChange={(event) => setDomain(event.target.value)}>
            <option value="all">すべての分野</option>
            {DOMAINS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          サービス
          <select value={service} onChange={(event) => setService(event.target.value)}>
            <option value="all">指定しない</option>
            {services.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="counts">
          <legend>問数</legend>
          {COUNTS.map((value) => (
            <label key={value} className={count === value ? 'is-on' : ''}>
              <input type="radio" name="count" checked={count === value} onChange={() => setCount(value)} />
              {value}
            </label>
          ))}
        </fieldset>
        {note && <p className="banner warn">{note}</p>}
        <button type="button" className="btn btn-primary" onClick={start}>
          この条件で始める
        </button>
      </section>
      <section className="jump">
        <Link to="/mock" className="jump-card">
          <span>模擬試験</span>
          <strong>65 問</strong>
          <em>130 分。分野の比重は本番に合わせます。</em>
        </Link>
        <Link to="/review/wrongs" className="jump-card">
          <span>間違い直し</span>
          <strong>復習</strong>
          <em>直近の解答が誤りの問題だけを集めます。</em>
        </Link>
      </section>
    </div>
  )
}
