import { useEffect, useState } from 'react'

const api = (path, opt) => fetch(path, opt).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.detail || '실패'); return j })

export default function Bang() {
  const [meta, setMeta] = useState(null)
  const [sec, setSec] = useState('')
  const [posts, setPosts] = useState([])
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api('/api/bang').then(m => { setMeta(m); setSec(m.sections[0]) }).catch(e => setErr(e.message))
  }, [])
  useEffect(() => {
    if (!sec) return
    setErr(''); setPosts([])
    api('/api/bang/' + encodeURIComponent(sec)).then(r => setPosts(r.posts)).catch(e => setErr(e.message))
  }, [sec])

  const send = () => {
    setBusy(true); setErr('')
    api('/api/bang/' + encodeURIComponent(sec), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
      .then(r => { setPosts(r.posts); setText('') }).catch(e => setErr(e.message)).finally(() => setBusy(false))
  }

  if (!meta) return <section className="card"><h2>마방</h2>{err ? <p className="warn">{err}</p> : <p>불러오는 중…</p>}</section>
  return (
    <section className="card">
      <h2>마방</h2>
      <p className="sub">마방은 옛 역마차가 쉬고 먹고 자던 곳이라는 뜻의 이름입니다. 자유 토론, 자료 공유, 질문과 답을 칸별로 모아 둡니다.</p>
      <p className="warn">{meta.notice}</p>
      <div className="bangtabs" role="tablist" aria-label="마방 칸">{meta.sections.map(s =>
        <button key={s} role="tab" aria-selected={sec === s} className="pick cmbtn" onClick={() => setSec(s)}>{s}</button>)}</div>

      <div style={{ marginTop: 10 }}>
        <textarea className="bangbox" rows={3} maxLength={meta.max_text} value={text} onChange={e => setText(e.target.value)}
          placeholder={`${sec}에 올릴 글 (${meta.max_text}자까지)`} aria-label={`${sec}에 올릴 글`} />
        <div className="row"><span className="sub">{text.length} / {meta.max_text}자</span>
          <button className="pick cmbtn" onClick={send} disabled={busy || !text.trim()}>{busy ? '올리는 중…' : '글 올리기'}</button></div>
      </div>
      {err && <p className="warn">{err}</p>}

      <h2 style={{ marginTop: 14 }}>{sec} 글 {posts.length}개</h2>
      {posts.map((p, i) => <div className="card" key={i} style={{ marginBottom: 8, borderStyle: p.label === '예시 글' ? 'dashed' : 'solid' }}>
        <div className="row"><span className={'badge ' + (p.label === '예시 글' ? 'none' : 'conf')}>{p.label}</span><span className="sub">{p.at}</span></div>
        <p style={{ whiteSpace: 'pre-wrap', margin: '6px 0 0' }}>{p.text}</p></div>)}
    </section>
  )
}
