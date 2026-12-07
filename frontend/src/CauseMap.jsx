import { useEffect, useRef, useState } from 'react'

const W = 1000, H = 640, C = [500, 320], BW = 190, BH = 72
const spread = (n, k, gap) => (k - (n - 1) / 2) * gap

// 가지 위치: 사고 전(왼쪽) / 직접 행위(위) / 충돌(오른쪽) / 사고 후 손해(아래). 노드는 시간순으로 놓는다.
// 가지의 위치·크기는 중요도와 관계가 없다.
const layout = (branch, n) => {
  const ks = Array.from({ length: n }, (_, k) => k)
  if (branch === '사고 전') return { chip: [330, 320], pos: ks.map(k => [140, 320 + spread(n, k, 90)]) }
  if (branch === '직접 행위') return { chip: [500, 230], pos: ks.map(k => [500 + spread(n, k, 250), 110]) }
  if (branch === '충돌') return { chip: [670, 320], pos: ks.map(k => [860, 320 + spread(n, k, 90)]) }
  return { chip: [500, 410], pos: ks.map(k => [500 + spread(n, k, 250), 530]) }
}

const shownState = (n, ok) => (n.state === '후보' && ok[n.id] ? '확정' : n.state)
const stClass = s => ({ '확정': 'conf', '자료 없음': 'none', '확인 불가': 'none' }[s] || '')
const St = ({ t }) => <span className={'badge ' + stClass(t)}>{t}</span>

function NodeDetail({ n, ok, setOk, goTimeline }) {
  const s = shownState(n, ok)
  return (
    <div className="card" style={{ borderStyle: s === '확정' ? 'solid' : 'dashed' }}>
      <div className="row"><strong>{n.id} · {n.branch}</strong><St t={s} /></div>
      <p>{n.label}</p>
      <p className="sub">시각: {n.time} · 누가 말했나: {n.said_by}</p>
      {n.sources.length === 0
        ? <p className="sub">출처: {n.none_note}</p>
        : n.sources.map((x, i) => <p className="sub" key={i}>출처: {x.doc} · {x.ok ? <>원문 인용: “{x.quote}”</> : <span className="warn">원문 인용 확인 불가</span>}</p>)}
      {n.evidence.length > 0 && <table><thead><tr><th>증빙 번호</th><th>이름</th><th>상태</th></tr></thead><tbody>
        {n.evidence.map(e => <tr key={e.no}><td><strong>{e.no}</strong></td><td>{e.name}</td>
          <td><span className={'badge ' + ({ '있음': 'conf', '없음': 'none' }[e.status] || '')}>{e.status}</span></td></tr>)}</tbody></table>}
      <p className="sub">앞 노드와의 순서(프로그램 검사): {n.order}</p>
      {n.tl_no && <p><button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={() => goTimeline(n.tl_no)}>타임밴드 {n.tl_no}번 보기</button></p>}
      {n.state === '후보' && !ok[n.id] && <button className="pick" style={{ width: 'auto', textAlign: 'center' }} onClick={() => setOk({ ...ok, [n.id]: true })}>맞음</button>}
    </div>
  )
}

export default function CauseMap({ cm, sel, setSel, ok, setOk, goTimeline }) {
  const [view, setView] = useState('map')
  const [fold, setFold] = useState({})
  const [z, setZ] = useState(1)
  const [z0, setZ0] = useState(1)
  const wrap = useRef(null)
  useEffect(() => {
    const w = wrap.current ? wrap.current.clientWidth : W
    const v = Math.min(1, w / W)
    setZ0(v); setZ(v)
  }, [view])

  const byBranch = cm.branches.map(b => ({ b, nodes: cm.nodes.filter(n => n.branch === b) }))
  const selNode = cm.nodes.find(n => n.id === sel)
  const lineCls = n => (shownState(n, ok) === '확정' ? '' : ' dash')

  return (
    <section className="card">
      <div className="row"><h2>근인맵</h2><span><St t="후보" /></span></div>
      <p className="fixed" role="note">{cm.notice}</p>
      <p className="sub">{cm.note} 가지의 위치·크기·색은 중요도나 비중을 뜻하지 않습니다.</p>
      <p>
        <button className="pick cmbtn" aria-pressed={view === 'map'} onClick={() => setView('map')}>그림으로 보기</button>{' '}
        <button className="pick cmbtn" aria-pressed={view === 'list'} onClick={() => setView('list')}>목록으로 보기</button>
        {view === 'map' && <>{' '}<button className="pick cmbtn" onClick={() => setZ(Math.min(2, +(z + 0.2).toFixed(2)))}>확대 +</button>{' '}
          <button className="pick cmbtn" onClick={() => setZ(Math.max(0.3, +(z - 0.2).toFixed(2)))}>축소 −</button>{' '}
          <button className="pick cmbtn" onClick={() => setZ(z0)}>처음</button></>}
      </p>

      {view === 'map' && <>
        <div className="cmwrap" ref={wrap}>
          <div style={{ width: W * z, height: H * z }}>
            <div className="cmmap" style={{ width: W, height: H, transform: `scale(${z})` }}>
              <svg width={W} height={H} className="cmsvg" aria-hidden="true">
                {byBranch.map(({ b, nodes }) => { const L = layout(b, nodes.length); return <g key={b}>
                  <line x1={C[0]} y1={C[1]} x2={L.chip[0]} y2={L.chip[1]} className="cmline" />
                  {!fold[b] && nodes.map((n, k) => <line key={n.id} x1={L.chip[0]} y1={L.chip[1]} x2={L.pos[k][0]} y2={L.pos[k][1]}
                    className={'cmline' + lineCls(n) + (n.state === '자료 없음' ? ' faint' : '')} />)}</g> })}
              </svg>
              <div className="cmcenter" style={{ left: C[0] - 70, top: C[1] - 28 }}>사고(충돌)</div>
              {byBranch.map(({ b, nodes }) => { const L = layout(b, nodes.length); return <div key={b}>
                <button className="cmchip" style={{ left: L.chip[0] - 60, top: L.chip[1] - 16 }} aria-expanded={!fold[b]}
                  onClick={() => setFold({ ...fold, [b]: !fold[b] })}>{b} {fold[b] ? '▸' : '▾'} {nodes.length}</button>
                {!fold[b] && nodes.map((n, k) => { const s = shownState(n, ok); return (
                  <button key={n.id} className={'cmnode ' + stClass(s) + (sel === n.id ? ' sel' : '')} aria-pressed={sel === n.id}
                    style={{ left: L.pos[k][0] - BW / 2, top: L.pos[k][1] - BH / 2, width: BW, height: BH }} onClick={() => setSel(n.id)}>
                    <span className="cmid">{n.id} <St t={s} /></span><span className="cmlabel">{n.label}</span></button>) })}</div> })}
            </div>
          </div>
        </div>
        <p className="sub">노드를 누르면 아래에 출처 원문과 증빙이 열립니다. 실선은 확정, 점선은 후보, 회색 빈 칸은 자료 없음입니다.</p>
        {selNode ? <NodeDetail n={selNode} ok={ok} setOk={setOk} goTimeline={goTimeline} /> : <p className="sub">노드를 눌러 보십시오.</p>}
      </>}

      {view === 'list' && <>
        <p className="sub">위에서 아래 순서는 가지별 시간 순서이며 원인을 뜻하지 않습니다.</p>
        {byBranch.map(({ b, nodes }) => <div key={b}><h2>{b}</h2>
          {nodes.map(n => <div key={n.id} style={{ marginBottom: 10 }}><NodeDetail n={n} ok={ok} setOk={setOk} goTimeline={goTimeline} /></div>)}</div>)}
      </>}
    </section>
  )
}
