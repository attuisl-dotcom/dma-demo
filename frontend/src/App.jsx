import { Fragment, useEffect, useState } from 'react'
import CauseMap from './CauseMap.jsx'
import Bang from './Bang.jsx'
import Share from './Share.jsx'
const won = n => n.toLocaleString('ko-KR') + '원'
const TABS = ['대시보드', '자료', '사고 유형 확인', '타임밴드', '계산표·추정 손해액', '근인맵', '사건 공유', '마방']
const NOT_BUILT = []
const Badge = ({ t }) => <span className={'badge ' + ({ '불일치': 'diff', '미제출': 'none', '있음': 'conf', '확정': 'conf', '없음': 'none' }[t] || '')}>{t}</span>

export default function App() {
  const [list, setList] = useState(null)
  const [caseId, setCaseId] = useState('가상-001')
  const [err, setErr] = useState('')
  useEffect(() => {
    fetch('/api/cases').then(r => r.json()).then(j => setList(j.cases))
      .catch(() => setErr('서버(FastAPI)에 연결하지 못했습니다. 백엔드를 먼저 켜 주십시오.'))
  }, [])
  if (err) return <main><p className="warn">{err}</p></main>
  if (!list) return <main><p>불러오는 중…</p></main>
  return <CaseView key={caseId} CASE={caseId} list={list} onPickCase={setCaseId} />
}

function CaseView({ CASE, list, onPickCase }) {
  const [d, setD] = useState(null)
  const [types, setTypes] = useState([])
  const [pick, setPick] = useState('')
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
  const [tab, setTab] = useState('대시보드')
  const [tl, setTl] = useState(null)
  const [tlOk, setTlOk] = useState({})
  const [tlSel, setTlSel] = useState(null)
  const [cm, setCm] = useState(null)
  const [cmSel, setCmSel] = useState(null)
  const [cmOk, setCmOk] = useState({})
  const goTimeline = no => { setTlSel(no); setTab('타임밴드') }
  const goNode = id => { setCmSel(id); setTab('근인맵') }
  const [seal, setSeal] = useState(null)
  useEffect(() => { fetch(`/api/cases/${CASE}/seal`).then(r => r.json()).then(setSeal).catch(() => setSeal({ rows: [], note: '해시를 불러오지 못했습니다.' })) }, [CASE])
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
      fetch(`/api/cases/${CASE}/timeline`).then(r => r.ok ? r.json() : null),
      fetch(`/api/cases/${CASE}/causemap`).then(r => r.ok ? r.json() : null),
    ]).then(([dash, ty, rt, tline, cmap]) => { setD(dash); setTypes(ty); setChk(dash.default_type); setPick(dash.default_type.type.id); setRatio(rt); setTl(tline); setCm(cmap) })
      .catch(() => setErr('서버(FastAPI)에 연결하지 못했습니다. 백엔드를 먼저 켜 주십시오.'))
  }, [CASE])

  const choose = id => {
    setPick(id)
    fetch(`/api/cases/${CASE}/type-check`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type_id: id }) })
      .then(r => r.json()).then(setChk)
  }

  if (err) return <main><p className="warn">{err}</p></main>
  if (!d) return <main><p>불러오는 중…</p></main>
  const shown = confirmed ? chk : null
  const miss = chk ? chk.rows.filter(r => r.status === '없음').length : 0
  const need = chk ? chk.rows.filter(r => r.status === '확인 필요').length : 0
  return (<>
    <div className="notice">{d.notice}</div>
    <header><h1>DMA 대시보드 · 사건 {d.case.id} {d.case.title}</h1><span><span className="demo">가상사건 시연</span> <Badge t="미확정" /> {d.status}</span></header>
    <nav className="tabs" role="tablist" aria-label="화면 탭">{TABS.map(t =>
      <button key={t} role="tab" aria-selected={tab === t} className="tab" onClick={() => setTab(t)}>{t}</button>)}</nav>
    <main>
      {tab === '대시보드' && <>
      <section className="card" style={{ marginBottom: 12 }}><h2>사건 목록 (가상 사건 {list.length}건)</h2>
        <p className="sub">사건을 누르면 모든 탭이 그 사건으로 바뀝니다. 사건 번호와 사고 유형 번호(교통-02 등)는 같은 번호 체계입니다. 실제 사건 자료가 아닙니다.</p>
        <div role="radiogroup" aria-label="사건 목록">{list.map(c =>
          <button key={c.id} role="radio" aria-checked={c.id === CASE} className="pick" onClick={() => c.id !== CASE && onPickCase(c.id)}>
            <strong>사건 {c.id}</strong> {c.title} <span className="sub">· 사고일 {c.accident_date}</span></button>)}</div></section>
      <div className="card row"><div><div className="sub">사건</div><strong>{d.case.id} {d.case.title}</strong><div>사고일 <strong>{d.case.accident_date}</strong></div></div>
        <div style={{ textAlign: 'right' }}>사건 1건의 자료 <strong>{d.case.documents}개</strong> · 원본 봉인(자료 탭에서 해시 보기)</div></div>

      <section><h2>확인할 곳 {d.checks.length}개</h2>
        <div className="grid">{d.checks.map(c => <div className="card" key={c.title}>
          <div className="row"><strong>{c.title}</strong><Badge t={c.badge} /></div>
          <div className="big">{c.headline}</div><div>{c.body}</div><div className="sub">출처: {c.source}</div></div>)}</div></section>
      </>}

      {tab === '사고 유형 확인' && <>
      <section className="grid grid2">
        <div className="card"><h2>사고 유형 고르기</h2><p className="sub">그 사건의 분류 정하기</p><p className="sub">AI는 사고 유형만 제안하고 확정하지 않습니다. 사람이 고릅니다.</p>
          <p><button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={aiType} disabled={typeBusy}>{typeBusy ? '제안 받는 중…' : 'AI 제안 받기'}</button></p>
          {typeErr && <p className="warn">{typeErr}</p>}
          {typeRes && <div className="card" style={{ borderStyle: 'dashed', marginBottom: 10 }}>
            {typeRes.saved && <p className="warn">저장된 결과입니다. AI가 방금 한 것이 아니라 미리 만들어 둔 시연용 결과입니다.</p>}
            <p className="sub">AI 제안 (미확정) · 자료: {typeRes.doc} · 모델: {typeRes.model} · 버린 항목 {typeRes.rejected}개</p>
            {typeRes.candidates.length === 0 && <p>맞는 후보를 찾지 못했습니다.</p>}
            {(typeRes.rejected_items || []).map((r, n) => <p key={n} className="sub">버린 항목 {n + 1}: {r.type_id || '(없음)'} · 이유: {r.why} · AI가 쓴 인용: "{r.quote}"</p>)}
            {typeRes.candidates.map((c, n) => <div key={c.type_id} style={{ marginBottom: 8 }}>
              <strong>{n + 1}. {c.type_id} {c.type_name}</strong> <Badge t="미확정" />
              <div>{c.reason}</div><div className="sub">“{c.quote}” · 출처: {c.source}</div>
              <button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={() => choose(c.type_id)}>이 사고 유형 보기</button></div>)}
            <p className="sub">{typeRes.note}</p></div>}
          <div role="radiogroup" aria-label="사고 유형">{types.map(t =>
            <button key={t.id} role="radio" aria-checked={pick === t.id} className="pick" onClick={() => choose(t.id)}>
              {t.id} {t.name} {t.id === d.default_type.type.id && <Badge t="미확정" />}<div className="sub">다툼의 중심: {t.focus}</div></button>)}</div></div>
        <div className="card">{chk && <>
          <h2>{chk.type.id} {chk.type.name} · 핵심 증빙</h2>
          <p className="fixed">핵심 증빙 {chk.total}개 중 {chk.have}개 있음</p>
          <table><thead><tr><th>핵심 증빙</th><th>상태</th><th>받는 곳</th></tr></thead><tbody>
            {chk.rows.map(r => <tr key={r.no}><td><strong>{r.no}</strong> {r.name}{r.fragile && <span className="warn"> ⚠ 사라질 위험</span>}{r.source && <div className="sub">{r.source}</div>}</td>
              <td><Badge t={r.status} /></td><td className="sub">{r.where}</td></tr>)}</tbody></table>
          <p className="sub">핵심 표시는 기획서의 판단이며 기관이 요구한 목록이 아닙니다. 자료 충족도는 올린 자료의 정도일 뿐 사건의 결과와 관계가 없습니다.</p>
          <button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={() => setConfirmed(chk.type.id)}>이 사고 유형으로 확인</button>
          {shown && <p className="fixed" role="status">{shown.type.id} {shown.type.name}(으)로 확인했습니다. 자료 충족도: 핵심 증빙 {shown.total}개 중 {shown.have}개</p>}
        </>}</div>
      </section>
      </>}

      {tab === '계산표·추정 손해액' && <section className="card"><h2>계산표 · 추정 손해액</h2>
        <table><tbody>{d.calc.items.map(i => <tr key={i.name}><td>{i.name}</td><td className="n">{won(i.amount)}</td></tr>)}
          <tr><td>문서 합계란</td><td className="n">{won(d.calc.doc_total)}</td></tr>
          <tr><td className="fixed">프로그램 재계산</td><td className="n fixed">{won(d.calc.recount)}</td></tr>
          <tr><td className="warn">차이</td><td className="n warn">{won(Math.abs(d.calc.diff))} ({d.calc.diff_text})</td></tr></tbody></table>
        <p className="sub">{d.calc.note} 제출된 서류로 뒷받침되는 금액의 합이며 인정액이 아닙니다.</p></section>}

      {tab === '자료' && <section className="card"><h2>원본 봉인 (해시)</h2>
        <p className="sub">{seal ? seal.note : '불러오는 중…'}</p>
        {seal && <table><thead><tr><th>자료</th><th>해시(SHA-256)</th></tr></thead><tbody>{seal.rows.map(r => <tr key={r.no}><td>{r.no} {r.name}</td><td className="sub" style={{ wordBreak: 'break-all' }}>{r.hash ? r.hash : r.note}</td></tr>)}</tbody></table>}
      </section>}

      {tab === '자료' && <section className="card"><div className="row"><h2>AI로 읽기 (시험)</h2><Badge t="미확정" /></div>
        <p className="sub">가상 자료만 읽습니다. AI는 글에 적힌 것만 뽑고, 원문 인용이 없는 항목은 서버가 버립니다. 사람이 [맞음]을 눌러야 확정됩니다.</p>
        <p><select value={readDoc} onChange={e => setReadDoc(e.target.value)}><option value="01">01 갑 사고경위 진술서</option><option value="03">03 정비업소 수리 견적서</option></select>{' '}
          <button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={aiRead} disabled={readBusy}>{readBusy ? '읽는 중…' : 'AI로 읽기'}</button></p>
        {readErr && <p className="warn">{readErr}</p>}
        {readRes && <>
          {readRes.saved && <p className="warn">저장된 결과입니다. AI가 방금 한 것이 아니라 미리 만들어 둔 시연용 결과입니다.</p>}
          <p className="sub">자료: {readRes.doc} · 모델: {readRes.model} · 버린 항목 {readRes.rejected}개</p>
          <table><thead><tr><th>종류</th><th>뽑은 값</th><th>원문 인용</th><th>상태</th></tr></thead><tbody>
            {readRes.items.map((i, n) => <tr key={n}><td>{i.kind}</td><td><strong>{i.value}</strong></td><td className="sub">“{i.quote}”<div>출처: {i.source}</div></td>
              <td>{okItems[n] ? <Badge t="있음" /> : <><Badge t="미확정" /> <button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={() => setOkItems({ ...okItems, [n]: true })}>맞음</button></>}</td></tr>)}</tbody></table>
          <p className="sub">{readRes.note}</p></>}
      </section>}

      {tab === '사고 유형 확인' && <section className="card"><div className="row"><h2>추정 비율</h2><span>{aiRatioOk ? <Badge t="있음" /> : <Badge t="미확정" />} {aiRatioOk ? '확정(사람 확인)' : '추정 · 미확정'}</span></div>
        <p className="sub">AI가 자료(01 진술서)와 기준표를 보고 비율 숫자를 제시합니다. 사람이 [맞음]을 눌러야 확정되고, 최종 판단은 변호사 또는 당사자가 합니다.</p>
        <p><button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={askRatio} disabled={aiRatioBusy}>{aiRatioBusy ? '제시 받는 중…' : 'AI로 비율 제시'}</button></p>
        {aiRatioErr && <p className="warn">{aiRatioErr}</p>}
        {aiRatio && <div className="card" style={{ borderStyle: aiRatioOk ? 'solid' : 'dashed' }}>
          {aiRatio.saved && <p className="warn">저장된 결과입니다. AI가 방금 한 것이 아니라 미리 만들어 둔 시연용 결과입니다.</p>}
          <p className="sub">AI 제시 (미확정) · 자료: {aiRatio.doc} · 모델: {aiRatio.model}</p>
          {!aiRatio.candidate && <p>비율을 제시하지 않았습니다. 이유: {aiRatio.why}</p>}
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
        {ratio ? <p className="sub">기준표 대조값(프로그램이 기준표에서 찾은 값): 갑 {ratio.gap} : 을 {ratio.eul} · {ratio.type_no} · {ratio.source} 쪽 {ratio.page}</p>
          : <p className="sub">기준표 대조값: 이 사건의 기준표 유형은 아직 확인하지 못했습니다(미확인).</p>}
      </section>}

      {tab === '타임밴드' && <section className="card"><div className="row"><h2>타임밴드 (연표 상세)</h2><Badge t="미확정" /></div>
        {!tl && <p className="warn">타임밴드를 불러오지 못했습니다.</p>}
        {tl && <>
          <p className="sub">{tl.note}</p>
          <table><thead><tr><th>번호</th><th>일시</th><th>내용</th><th>출처 · 원문 인용</th><th>근인맵 노드</th><th>상태</th></tr></thead><tbody>
            {tl.items.map(i => { const g = tl.gaps.find(x => x.after === i.no); return <Fragment key={i.no}>
              <tr className={tlSel === i.no ? 'sel' : ''}><td><strong>{i.no}</strong></td><td>{i.when}<div className="sub">{i.clock}</div></td><td>{i.title}</td>
                <td className="sub">출처: {i.source}<div>{i.quote_ok ? <>원문 인용: “{i.quote}”</> : <span className="warn">{i.quote}</span>}</div></td>
                <td>{(i.node_ids || []).length ? i.node_ids.map(id => <button key={id} className="pick cmbtn" onClick={() => goNode(id)}>{id}</button>) : <span className="sub">없음</span>}</td>
                <td>{tlOk[i.no] ? <Badge t="확정" /> : <><Badge t="미확정" /> <button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={() => setTlOk({ ...tlOk, [i.no]: true })}>맞음</button></>}</td></tr>
              {g && <tr><td colSpan={6} className="sub">↓ {g.text} ({g.basis}, 프로그램 계산)</td></tr>}</Fragment> })}</tbody></table></>}
      </section>}

      {tab === '근인맵' && (cm ? <CauseMap cm={cm} sel={cmSel} setSel={setCmSel} ok={cmOk} setOk={setCmOk} goTimeline={goTimeline} />
        : <section className="card"><h2>근인맵</h2><p className="warn">근인맵을 불러오지 못했습니다.</p></section>)}

      {tab === '사건 공유' && <Share d={d} tl={tl} cm={cm} tlOk={tlOk} cmOk={cmOk} aiRatio={aiRatio} aiRatioOk={aiRatioOk} chk={chk} />}

      {tab === '마방' && <Bang />}

      {NOT_BUILT.includes(tab) && <section className="card"><h2>{tab}</h2><p>이 화면은 아직 만들지 않았습니다.</p></section>}
    </main>
    <footer className="band">
      <div className="tb" role="group" aria-label="타임밴드">{!tl ? <span className="sub">타임밴드를 불러오지 못했습니다</span> : tl.items.map(i => { const g = tl.gaps.find(x => x.after === i.no); return <Fragment key={i.no}>
        <button className="dot" onClick={() => { setTlSel(i.no); (i.node_ids || []).length ? goNode(i.node_ids[0]) : setTab('타임밴드') }} aria-label={`${i.no}. ${i.title} ${i.when}`}>
          <span className={'pt' + (tlOk[i.no] ? ' ok' : '')} /><span className="lb">{i.title}</span><span className="sub">{i.when} {i.clock}</span></button>
        {g && <span className="gap" title={g.basis}>{g.text}</span>}</Fragment> })}</div>
      <span className="fixed">{chk ? `필수 항목 누락 ${miss}개 · 확인 필요 ${need}개 (${chk.type.id})` : '필수 항목 누락: 유형을 불러오는 중'}</span>
    </footer></>)
}
