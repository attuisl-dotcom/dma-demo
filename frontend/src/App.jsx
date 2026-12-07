import { useEffect, useState } from 'react'
const CASE = '가상-001'
const won = n => n.toLocaleString('ko-KR') + '원'
const Badge = ({ t }) => <span className={'badge ' + ({ '불일치': 'diff', '미제출': 'none', '있음': 'conf', '없음': 'none' }[t] || '')}>{t}</span>

export default function App() {
  const [d, setD] = useState(null)
  const [types, setTypes] = useState([])
  const [pick, setPick] = useState('교통-01')
  const [chk, setChk] = useState(null)
  const [confirmed, setConfirmed] = useState('')
  const [err, setErr] = useState('')
  const [ratio, setRatio] = useState(null)
  const [ratioOk, setRatioOk] = useState(false)
  const [readDoc, setReadDoc] = useState('01')
  const [readRes, setReadRes] = useState(null)
  const [readBusy, setReadBusy] = useState(false)
  const [readErr, setReadErr] = useState('')
  const [okItems, setOkItems] = useState({})
  const [typeRes, setTypeRes] = useState(null)
  const [typeBusy, setTypeBusy] = useState(false)
  const [typeErr, setTypeErr] = useState('')
  const aiType = () => {
    setTypeBusy(true); setTypeErr(''); setTypeRes(null)
    fetch(`/api/cases/${CASE}/ai/type`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ doc_no: '01' }) })
      .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.detail || '실패'); return j })
      .then(setTypeRes).catch(e => setTypeErr(e.message)).finally(() => setTypeBusy(false))
  }
  const [aiRatio, setAiRatio] = useState(null)
  const [aiRatioBusy, setAiRatioBusy] = useState(false)
  const [aiRatioErr, setAiRatioErr] = useState('')
  const [aiRatioOk, setAiRatioOk] = useState(false)
  const askRatio = () => {
    setAiRatioBusy(true); setAiRatioErr(''); setAiRatio(null); setAiRatioOk(false)
    fetch(`/api/cases/${CASE}/ai/ratio`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ doc_no: '01' }) })
      .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.detail || '실패'); return j })
      .then(setAiRatio).catch(e => setAiRatioErr(e.message)).finally(() => setAiRatioBusy(false))
  }
  const aiRead = () => {
    setReadBusy(true); setReadErr(''); setReadRes(null); setOkItems({})
    fetch(`/api/cases/${CASE}/ai/read`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ doc_no: readDoc }) })
      .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.detail || '실패'); return j })
      .then(setReadRes).catch(e => setReadErr(e.message)).finally(() => setReadBusy(false))
  }

  useEffect(() => {
    Promise.all([
      fetch(`/api/cases/${CASE}/dashboard`).then(r => r.json()),
      fetch('/api/types').then(r => r.json()),
      fetch(`/api/cases/${CASE}/ratio`).then(r => r.ok ? r.json() : null),
    ]).then(([dash, ty, rt]) => { setD(dash); setTypes(ty); setChk(dash.default_type); setRatio(rt) })
      .catch(() => setErr('서버(FastAPI)에 연결하지 못했습니다. 백엔드를 먼저 켜 주십시오.'))
  }, [])

  const choose = id => {
    setPick(id)
    fetch(`/api/cases/${CASE}/type-check`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type_id: id }) })
      .then(r => r.json()).then(setChk)
  }

  if (err) return <main><p className="warn">{err}</p></main>
  if (!d) return <main><p>불러오는 중…</p></main>
  const shown = confirmed ? chk : null
  return (<>
    <div className="notice">{d.notice}</div>
    <header><h1>DMA 대시보드 · {d.case.id} {d.case.title}</h1><span><span className="demo">가상사건 시연</span> <Badge t="미확정" /> {d.status}</span></header>
    <main>
      <div className="card row"><div><div className="sub">사건</div><strong>{d.case.id} {d.case.title}</strong><div>사고일 <strong>{d.case.accident_date}</strong></div></div>
        <div style={{ textAlign: 'right' }}>올린 자료 <strong>{d.case.documents}개</strong> · 원본 봉인</div></div>

      <section><h2>확인할 곳 {d.checks.length}개</h2>
        <div className="grid">{d.checks.map(c => <div className="card" key={c.title}>
          <div className="row"><strong>{c.title}</strong><Badge t={c.badge} /></div>
          <div className="big">{c.headline}</div><div>{c.body}</div><div className="sub">출처: {c.source}</div></div>)}</div></section>

      <section className="grid grid2">
        <div className="card"><h2>사고 유형 고르기</h2><p className="sub">AI는 후보만 제안하고 확정하지 않습니다. 사람이 고릅니다.</p>
          <p><button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={aiType} disabled={typeBusy}>{typeBusy ? '제안 받는 중…' : 'AI 제안 받기'}</button></p>
          {typeErr && <p className="warn">{typeErr}</p>}
          {typeRes && <div className="card" style={{ borderStyle: 'dashed', marginBottom: 10 }}>
            <p className="sub">AI 제안 (미확정) · 자료: {typeRes.doc} · 모델: {typeRes.model} · 버린 항목 {typeRes.rejected}개</p>
            {typeRes.candidates.length === 0 && <p>맞는 후보를 찾지 못했습니다.</p>}
            {(typeRes.rejected_items || []).map((r, n) => <p key={n} className="sub">버린 항목 {n + 1}: 유형 {r.type_id || '(없음)'} · 이유: {r.why} · AI가 쓴 인용: "{r.quote}"</p>)}
            {typeRes.candidates.map((c, n) => <div key={c.type_id} style={{ marginBottom: 8 }}>
              <strong>{n + 1}. {c.type_id} {c.type_name}</strong> <Badge t="미확정" />
              <div>{c.reason}</div><div className="sub">“{c.quote}” · 출처: {c.source}</div>
              <button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={() => choose(c.type_id)}>이 후보 보기</button></div>)}
            <p className="sub">{typeRes.note}</p></div>}
          <div role="radiogroup" aria-label="사고 유형">{types.map(t =>
            <button key={t.id} role="radio" aria-checked={pick === t.id} className="pick" onClick={() => choose(t.id)}>
              {t.id} {t.name} {t.id === '교통-01' && <Badge t="미확정" />}<div className="sub">다툼의 중심: {t.focus}</div></button>)}</div></div>
        <div className="card">{chk && <>
          <h2>{chk.type.id} {chk.type.name} · 핵심 증빙</h2>
          <p className="fixed">핵심 증빙 {chk.total}개 중 {chk.have}개 있음</p>
          <table><thead><tr><th>핵심 증빙</th><th>상태</th><th>받는 곳</th></tr></thead><tbody>
            {chk.rows.map(r => <tr key={r.no}><td><strong>{r.no}</strong> {r.name}{r.fragile && <span className="warn"> ⚠ 사라질 위험</span>}{r.source && <div className="sub">{r.source}</div>}</td>
              <td><Badge t={r.status} /></td><td className="sub">{r.where}</td></tr>)}</tbody></table>
          <p className="sub">핵심 표시는 기획서의 판단이며 기관이 요구한 목록이 아닙니다. 자료 충족도는 올린 자료의 정도일 뿐 사건의 결과와 관계가 없습니다.</p>
          <button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={() => setConfirmed(chk.type.id)}>이 유형으로 확인</button>
          {shown && <p className="fixed" role="status">{shown.type.id} {shown.type.name}(으)로 확인했습니다. 자료 충족도: 핵심 증빙 {shown.total}개 중 {shown.have}개</p>}
        </>}</div>
      </section>

      <section className="card"><h2>계산표 · 추정 손해액</h2>
        <table><tbody>{d.calc.items.map(i => <tr key={i.name}><td>{i.name}</td><td className="n">{won(i.amount)}</td></tr>)}
          <tr><td>문서 합계란</td><td className="n">{won(d.calc.doc_total)}</td></tr>
          <tr><td className="fixed">프로그램 재계산</td><td className="n fixed">{won(d.calc.recount)}</td></tr>
          <tr><td className="warn">차이</td><td className="n warn">{won(d.calc.diff)} (문서가 많음)</td></tr></tbody></table>
        <p className="sub">{d.calc.note} 제출된 서류로 뒷받침되는 금액의 합이며 인정액이 아닙니다.</p></section>

      <section className="card"><div className="row"><h2>AI로 읽기 (시험)</h2><Badge t="미확정" /></div>
        <p className="sub">가상 자료만 읽습니다. AI는 글에 적힌 것만 뽑고, 원문 인용이 없는 항목은 서버가 버립니다. 사람이 [맞음]을 눌러야 확정됩니다.</p>
        <p><select value={readDoc} onChange={e => setReadDoc(e.target.value)}><option value="01">01 갑 사고경위 진술서</option><option value="03">03 정비업소 수리 견적서</option></select>{' '}
          <button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={aiRead} disabled={readBusy}>{readBusy ? '읽는 중…' : 'AI로 읽기'}</button></p>
        {readErr && <p className="warn">{readErr}</p>}
        {readRes && <>
          <p className="sub">자료: {readRes.doc} · 모델: {readRes.model} · 버린 항목 {readRes.rejected}개</p>
          <table><thead><tr><th>종류</th><th>뽑은 값</th><th>원문 인용</th><th>상태</th></tr></thead><tbody>
            {readRes.items.map((i, n) => <tr key={n}><td>{i.kind}</td><td><strong>{i.value}</strong></td><td className="sub">“{i.quote}”<div>출처: {i.source}</div></td>
              <td>{okItems[n] ? <Badge t="있음" /> : <><Badge t="미확정" /> <button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={() => setOkItems({ ...okItems, [n]: true })}>맞음</button></>}</td></tr>)}</tbody></table>
          <p className="sub">{readRes.note}</p></>}
      </section>

      {ratio && <section className="card"><div className="row"><h2>추정 비율</h2><span>{aiRatioOk ? <Badge t="있음" /> : <Badge t="미확정" />} {aiRatioOk ? '확정(사람 확인)' : '추정 · 미확정'}</span></div>
        <p className="sub">AI가 자료(01 진술서)와 기준표를 보고 비율 숫자를 제시합니다. 사람이 [맞음]을 눌러야 확정되고, 최종 판단은 변호사 또는 당사자가 합니다.</p>
        <p><button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={askRatio} disabled={aiRatioBusy}>{aiRatioBusy ? '제시 받는 중…' : 'AI로 비율 제시'}</button></p>
        {aiRatioErr && <p className="warn">{aiRatioErr}</p>}
        {aiRatio && <div className="card" style={{ borderStyle: aiRatioOk ? 'solid' : 'dashed' }}>
          <p className="sub">AI 제시 (미확정) · 자료: {aiRatio.doc} · 모델: {aiRatio.model}</p>
          {!aiRatio.candidate && <p>서버가 이 제시를 버렸습니다. 이유: {aiRatio.why}</p>}
          {aiRatio.candidate && <>
            <p className="big">갑 {aiRatio.candidate.gap} : 을 {aiRatio.candidate.eul}</p>
            <p>{aiRatio.candidate.type_no} · {aiRatio.candidate.situation}</p>
            <p>{aiRatio.candidate.reason}</p>
            <p className="sub">자료 인용: “{aiRatio.candidate.quote}” · 출처: {aiRatio.doc}</p>
            <p className="sub">기준표 출처: {aiRatio.source} 쪽 {aiRatio.candidate.page} (기본 비율)</p>
            {aiRatio.candidate.matches_table && aiRatio.candidate.same_as_lookup
              ? <p className="sub">기준표 대조: 기준표 값과 같습니다.</p>
              : <p className="warn">기준표 대조: 기준표 값과 다릅니다. 확인이 필요합니다.</p>}
            {!aiRatioOk && <button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={() => setAiRatioOk(true)}>맞음</button>}
          </>}
          <p className="sub">{aiRatio.note}</p></div>}
        <p className="sub">기준표 대조값(프로그램이 기준표에서 찾은 값): 갑 {ratio.gap} : 을 {ratio.eul} · {ratio.type_no} · {ratio.source} 쪽 {ratio.page}</p>
      </section>}
    </main></>)
}
