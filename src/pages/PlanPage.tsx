import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { DOMAIN_LABEL } from '../data/domains'
import { planItems } from '../data/plan'
import { formatShort, listDates } from '../lib/dates'
import { useApp } from '../state/store'
import { DomainPill, Modal } from '../components/ui'

export function PlanPage() {
  const { state, today, toggleItem, redistribute } = useApp()
  const [selected, setSelected] = useState(today)
  const [ask, setAsk] = useState(false)
  const dates = useMemo(() => {
    const assigned = Object.values(state.assignments)
    const first = assigned.reduce((min, date) => (date < min ? date : min), today)
    const last = assigned.reduce((max, date) => (date > max ? date : max), today)
    return listDates(first, last)
  }, [state.assignments, today])
  const items = planItems.filter((item) => state.assignments[item.id] === selected)
  const done = planItems.filter((item) => state.completed[item.id]).length
  const pending = planItems.length - done

  return (
    <div className="page">
      <header className="page-head">
        <h1>4 週間の計画</h1>
        <p className="lede">
          終わった項目は {done} / {planItems.length}。遅れると、未完了分が今日から試験前日まで前詰めで割り直されます。試験日が後ろにずれても、終わっていない分の日付は急ぎません。
        </p>
      </header>
      <div className="row-actions">
        <button type="button" className="btn" onClick={() => setSelected(today)}>
          今日へ
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setAsk(true)}>
          残り {pending} 項目を再配分
        </button>
      </div>
      <div className="dayrail" role="tablist" aria-label="日付">
        {dates.map((date) => {
          const dayItems = planItems.filter((item) => state.assignments[item.id] === date)
          const allDone = dayItems.length > 0 && dayItems.every((item) => state.completed[item.id])
          return (
            <button
              key={date}
              type="button"
              role="tab"
              aria-selected={date === selected}
              className={`daychip${date === selected ? ' is-on' : ''}${date === today ? ' is-today' : ''}${allDone ? ' is-done' : ''}`}
              onClick={() => setSelected(date)}
            >
              <span>{formatShort(date)}</span>
              <small>{dayItems.length === 0 ? '余白' : `${dayItems.filter((item) => state.completed[item.id]).length}/${dayItems.length}`}</small>
            </button>
          )
        })}
      </div>
      <section className="block">
        <h2>{formatShort(selected)}</h2>
        {items.length === 0 ? (
          <p className="empty">この日に新しい項目はありません。カードを返すか、分析で弱い分野を解く日にできます。</p>
        ) : (
          <ul className="lessons">
            {items.map((item) => {
              const checked = Boolean(state.completed[item.id])
              return (
                <li key={item.id} className={checked ? 'is-done' : ''}>
                  <label className="lesson-check">
                    <input type="checkbox" checked={checked} onChange={() => toggleItem(item.id)} />
                    <span>{checked ? '読んだ' : 'まだ'}</span>
                  </label>
                  <div>
                    <h3>{item.title}</h3>
                    <p className="task-meta">
                      {item.domain === 'foundation' ? (
                        <DomainPill id="foundation" label="土台" />
                      ) : (
                        <DomainPill id={item.domain} label={DOMAIN_LABEL[item.domain]} />
                      )}
                      <span>{item.minutes} 分</span>
                      {item.services.map((service) => (
                        <span key={service} className="service">
                          {service}
                        </span>
                      ))}
                    </p>
                    <p className="lesson-body">{item.detail}</p>
                    {item.kind === 'practice' && (
                      <Link className="text-link" to={`/quiz?domain=${item.quizDomain ?? 'all'}&count=${item.quizCount ?? 10}`}>
                        この分野の問題へ
                      </Link>
                    )}
                    {item.kind === 'mock' && (
                      <Link className="text-link" to="/mock">
                        模擬試験へ
                      </Link>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      {ask && (
        <Modal title="残りを割り直す" onClose={() => setAsk(false)}>
          <p>
            未完了 {pending} 項目を、今日から試験前日までに前詰めで置きます。同じ日の項目はまとまったままです。終わった項目の日付は変わりません。
          </p>
          <div className="row-actions">
            <button type="button" className="btn" onClick={() => setAsk(false)}>
              やめる
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                redistribute()
                setAsk(false)
                setSelected(today)
              }}
            >
              割り直す
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
