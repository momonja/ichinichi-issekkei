import { useState } from 'react'
import { STORAGE_KEY } from '../data/domains'
import { formatJP } from '../lib/dates'
import { parseBackup } from '../lib/storage'
import { useApp } from '../state/store'

export function SettingsPage() {
  const { state, today, setName, setExamDate, importState, reset } = useApp()
  const [name, setLocalName] = useState(state.displayName)
  const [phrase, setPhrase] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `saa-nichiji-${today}.json`
    link.click()
    URL.revokeObjectURL(url)
    setMessage('書き出しました。ファイルは端末のダウンロードにあります。')
    setError('')
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    const text = await file.text()
    const parsed = parseBackup(text, today)
    if (!parsed.ok) {
      setError(parsed.error)
      setMessage('')
      return
    }
    importState(parsed.state)
    setLocalName(parsed.state.displayName)
    setMessage('バックアップを読み込み、このブラウザの進捗を置き換えました。')
    setError('')
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1>設定</h1>
        <p className="lede">ログインはありません。進捗はこのブラウザの localStorage（{STORAGE_KEY}）だけに残ります。</p>
      </header>
      <section className="block">
        <h2>学習者</h2>
        <label className="field">
          表示名
          <input
            value={name}
            maxLength={40}
            onChange={(event) => setLocalName(event.target.value)}
            onBlur={() => setName(name)}
          />
        </label>
        <label className="field">
          試験日
          <input type="date" value={state.examDate} onChange={(event) => setExamDate(event.target.value)} />
        </label>
        <p className="quiet">
          {formatJP(state.examDate)}。開始日は {formatJP(state.startedOn)}。日付を早めると、入りきらない項目は残りの日に詰められます。
        </p>
      </section>
      <section className="block">
        <h2>バックアップ</h2>
        <p>機種変更やブラウザの掃除の前に、JSON を書き出してください。読み込むと、今の進捗は置き換わります。</p>
        <div className="row-actions">
          <button type="button" className="btn btn-primary" onClick={exportBackup}>
            JSON を書き出す
          </button>
          <label className="btn">
            JSON を読み込む
            <input
              className="file"
              type="file"
              accept="application/json,.json"
              onChange={(event) => {
                const file = event.target.files?.[0]
                void onFile(file)
                event.target.value = ''
              }}
            />
          </label>
        </div>
        {message && <p className="banner">{message}</p>}
        {error && <p className="banner warn">{error}</p>}
      </section>
      <section className="block">
        <h2>進捗を消す</h2>
        <p>計画のチェック、解答、カード、模擬の結果を消します。表示名と試験日は残します。</p>
        <label className="field">
          確認のため「リセット」と入力
          <input value={phrase} onChange={(event) => setPhrase(event.target.value)} autoComplete="off" />
        </label>
        <button
          type="button"
          className="btn btn-clay"
          disabled={phrase !== 'リセット'}
          onClick={() => {
            reset()
            setPhrase('')
            setMessage('進捗を消しました。')
          }}
        >
          進捗を消す
        </button>
      </section>
    </div>
  )
}
