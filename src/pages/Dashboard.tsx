import { Link } from 'react-router-dom'
import { DOMAIN_LABEL, DOMAINS } from '../data/domains'
import { planItems } from '../data/plan'
import { daysBetween, formatJP, greeting } from '../lib/dates'
import { reviewLoad } from '../lib/queue'
import { accuracyOf, currentStreak, pct, recommendDomain } from '../lib/stats'
import { useApp } from '../state/store'
import { DomainPill } from '../components/ui'

export function Dashboard() {
  const { state, today, setExamDate, toggleItem } = useApp()
  const left = daysBetween(today, state.examDate)
  const todays = planItems.filter((item) => state.assignments[item.id] === today)
  const doneToday = todays.filter((item) => state.completed[item.id]).length
  const minutes = todays.reduce((sum, item) => sum + (state.completed[item.id] ? 0 : item.minutes), 0)
  const done = planItems.filter((item) => state.completed[item.id]).length
  const correct = state.attempts.filter((attempt) => attempt.correct).length
  const accuracy = accuracyOf(correct, state.attempts.length)
  const streak = currentStreak(state.activityDates, today)
  const due = reviewLoad(state, today)
  const focus = recommendDomain(state.attempts)
  const end = Object.values(state.assignments).sort().at(-1)

  return (
    <div className="page">
      <section className="hero">
        <p className="greeting">
          {greeting()}、{state.displayName}
        </p>
        <h1>一日一設計</h1>
        <p className="lede">SAA-C03 を、試験の比重のまま一日ずつ。</p>
        <div className="days-block">
          <p className="days-num">{Math.abs(left)}</p>
          <p className="days-caption">{left > 0 ? '日後が試験' : left === 0 ? '今日が試験日' : '日、試験日を過ぎています'}</p>
        </div>
        <label className="date-line">
          試験日
          <input type="date" value={state.examDate} onChange={(event) => setExamDate(event.target.value)} />
          <span>{formatJP(state.examDate)}</span>
        </label>
      </section>

      <section className="meters" aria-label="進み具合">
        <article className="meter">
          <p>計画</p>
          <strong>
            {done}
            <span>/{planItems.length}</span>
          </strong>
          <div className="bar">
            <div className="bar-fill" style={{ width: `${(done / planItems.length) * 100}%` }} />
          </div>
        </article>
        <article className="meter">
          <p>正答</p>
          <strong>{pct(accuracy)}</strong>
          <div className="bar">
            <div className="bar-fill d-performance" style={{ width: `${(accuracy ?? 0) * 100}%` }} />
          </div>
        </article>
        <article className="meter">
          <p>連続</p>
          <strong>
            {streak.current}
            <span>日</span>
          </strong>
          <p className="quiet">最長 {streak.longest} 日</p>
        </article>
      </section>

      {state.lastShift?.on === today && (
        <p className="banner">未完了 {state.lastShift.moved} 項目の日付を、残りの日に組み直しました。</p>
      )}
      {state.activeMock && (
        <p className="banner warn">
          模擬試験の時計は進んでいます。<Link to="/mock/run">試験に戻る</Link>
        </p>
      )}
      {left > 0 && left <= 3 && <p className="banner">試験が近いです。新しい範囲より、間違えた問題とカードを優先してください。</p>}

      <section className="block">
        <div className="block-head">
          <h2>今日</h2>
          <p className="quiet">
            {todays.length === 0 ? '新しい項目はありません' : `残り約 ${minutes} 分 · ${doneToday}/${todays.length}`}
          </p>
        </div>
        {todays.length === 0 ? (
          <p className="empty">
            この日は計画の空きです。{end ? `カリキュラムの最終日は ${formatJP(end)}。` : ''}
            復習か、弱点の問題に使えます。
          </p>
        ) : (
          <ul className="tasks">
            {todays.map((item) => {
              const checked = Boolean(state.completed[item.id])
              return (
                <li key={item.id} className={checked ? 'is-done' : ''}>
                  <label>
                    <input type="checkbox" checked={checked} onChange={() => toggleItem(item.id)} />
                    <span>
                      <span className="task-title">{item.title}</span>
                      <span className="task-meta">
                        {item.domain === 'foundation' ? (
                          <DomainPill id="foundation" label="土台" />
                        ) : (
                          <DomainPill id={item.domain} label={DOMAIN_LABEL[item.domain]} />
                        )}
                        <span>{item.minutes} 分</span>
                      </span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="jump">
        <Link to="/review/srs" className="jump-card">
          <span>間隔反復</span>
          <strong>{due}</strong>
          <em>今日戻す枚数</em>
        </Link>
        <Link to={focus ? `/quiz?domain=${focus.domain}&count=10` : '/quiz'} className="jump-card">
          <span>次に解く</span>
          <strong>{focus ? DOMAIN_LABEL[focus.domain] : '10 問'}</strong>
          <em>{focus ? focus.reason : 'まだ解答がありません。短く始めてください。'}</em>
        </Link>
      </section>

      <section className="block quiet-block">
        <h2>試験の比重</h2>
        <ul className="weights">
          {DOMAINS.map((domain) => (
            <li key={domain.id}>
              <DomainPill id={domain.id} label={domain.short} />
              <span>{Math.round(domain.weight * 100)}%</span>
              <span className="quiet">{domain.blurb}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
