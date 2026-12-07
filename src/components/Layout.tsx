import { useEffect, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { daysBetween } from '../lib/dates'
import { reviewLoad } from '../lib/queue'
import { wrongQuestionIds } from '../lib/stats'
import { questions } from '../data/questions'
import { useApp } from '../state/store'

const LINKS = [
  { to: '/', label: 'ホーム', mark: '日', end: true },
  { to: '/plan', label: '計画', mark: '暦', end: false },
  { to: '/quiz', label: '問題', mark: '問', end: false },
  { to: '/review', label: '復習', mark: '復', end: false },
  { to: '/stats', label: '分析', mark: '析', end: false },
]

export function Layout({ children }: { children: ReactNode }) {
  const { state, today } = useApp()
  const location = useLocation()
  const left = daysBetween(today, state.examDate)
  const due = reviewLoad(state, today)
  const wrongs = wrongQuestionIds(state.attempts, questions).length

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div className="shell">
      <a className="skip" href="#main">
        本文へ
      </a>
      <aside className="rail">
        <div className="brand">
          <p className="brand-kicker">SAA-C03</p>
          <p className="brand-name">一日一設計</p>
        </div>
        <nav className="rail-nav" aria-label="主要">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => (isActive ? 'is-active' : '')}>
              <span className="mark">{link.mark}</span>
              {link.label}
              {link.to === '/review' && due + wrongs > 0 && <em>{due + wrongs}</em>}
            </NavLink>
          ))}
        </nav>
        <div className="rail-foot">
          <p className="rail-days">{left >= 0 ? `残り ${left} 日` : '試験日を過ぎています'}</p>
          <NavLink to="/settings">設定とバックアップ</NavLink>
        </div>
      </aside>
      <div className="stage">
        <header className="topbar">
          <p className="top-title">一日一設計</p>
          <p className="top-meta">{left >= 0 ? `残り ${left} 日` : '日付を直す'}</p>
          <NavLink to="/settings" className="icon-btn" aria-label="設定">
            設定
          </NavLink>
        </header>
        <main id="main">{children}</main>
      </div>
      <nav className="tabs" aria-label="主要">
        {LINKS.map((link) => (
          <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => (isActive ? 'is-active' : '')}>
            <span>{link.mark}</span>
            {link.label}
            {link.to === '/review' && due > 0 && <i>{due}</i>}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
