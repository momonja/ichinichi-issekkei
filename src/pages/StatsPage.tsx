import { Link } from 'react-router-dom'
import { DOMAIN_LABEL, DOMAINS } from '../data/domains'
import { questions } from '../data/questions'
import { accuracyOf, domainBuckets, pct, recommendDomain, serviceBuckets } from '../lib/stats'
import { useApp } from '../state/store'
import { DomainPill } from '../components/ui'

export function StatsPage() {
  const { state } = useApp()
  const domains = domainBuckets(state.attempts, DOMAIN_LABEL)
  const services = serviceBuckets(state.attempts)
  const focus = recommendDomain(state.attempts)
  const correct = state.attempts.filter((attempt) => attempt.correct).length
  const ready = services.filter((row) => row.total >= 2)
  const thin = services.filter((row) => row.total < 2)

  return (
    <div className="page">
      <header className="page-head">
        <h1>分析</h1>
        <p className="lede">
          正答は {correct} / {state.attempts.length || 0}（{pct(accuracyOf(correct, state.attempts.length))}）。分野は試験の比重が重いものから見ます。
        </p>
      </header>
      {state.attempts.length === 0 ? (
        <p className="empty">
          まだ解答がありません。10 問解くと、分野ごとの傾向が出ます。<Link to="/quiz">問題へ</Link>
        </p>
      ) : (
        <>
          {focus && (
            <Link className="banner link-banner" to={`/quiz?domain=${focus.domain}&count=10`}>
              次は{DOMAIN_LABEL[focus.domain]}。{focus.reason}
            </Link>
          )}
          {!focus && <p className="banner">直近の分野は大きく崩れていません。模擬試験で総合を確認できます。</p>}
          <section className="block">
            <h2>分野</h2>
            <ul className="bars">
              {domains.map((row) => (
                <li key={row.key}>
                  <div className="bar-label">
                    <DomainPill id={row.key as 'secure'} label={row.label} />
                    <span>{row.total === 0 ? '未着手' : `${row.correct}/${row.total} · ${pct(row.accuracy)}`}</span>
                  </div>
                  <div className="bar" aria-hidden="true">
                    <div className={`bar-fill d-${row.key}`} style={{ width: `${(row.accuracy ?? 0) * 100}%` }} />
                  </div>
                  <p className="quiet">試験の約 {Math.round((DOMAINS.find((item) => item.id === row.key)?.weight ?? 0) * 100)}%</p>
                </li>
              ))}
            </ul>
          </section>
          <section className="block">
            <h2>サービス</h2>
            <p className="quiet">正答率が低い順です。2 問未満は参考にしません。</p>
            {ready.length === 0 ? (
              <p className="empty">同じサービスが 2 問たまるまで、もう少し解いてください。</p>
            ) : (
              <ul className="bars">
                {ready.map((row) => (
                  <li key={row.key}>
                    <div className="bar-label">
                      <span>{row.label}</span>
                      <span>
                        {row.correct}/{row.total} · {pct(row.accuracy)}
                        {(row.accuracy ?? 1) < 0.7 ? ' · 注力' : ''}
                      </span>
                    </div>
                    <div className="bar" aria-hidden="true">
                      <div className="bar-fill" style={{ width: `${(row.accuracy ?? 0) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {thin.length > 0 && <p className="quiet">データが少ないサービス: {thin.map((row) => row.label).join('、')}</p>}
          </section>
          <section className="block">
            <h2>模擬試験</h2>
            {state.mocks.length === 0 ? (
              <p className="empty">
                まだありません。<Link to="/mock">65 問を 130 分で</Link>
              </p>
            ) : (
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
            )}
          </section>
        </>
      )}
      <p className="quiet">問題バンクは {questions.length} 問。正答率はすべての解答を数えます。</p>
    </div>
  )
}
