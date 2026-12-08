from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from . import calc
from .ratio_data import find_ratio, RATIO_TABLE, SOURCE_NAME
from . import llm
from .repo import get_case
from .demo_data import EVIDENCE_MAP, DOC_TEXTS
from .types_data import TYPES, EVIDENCE, FRAGILE, WHERE

app = FastAPI(title="DMA 대시보드 (가상-001 시연)")
NOTICE = "자료 정리·대조 도구입니다. 법률 자문이 아니며, 최종 판단은 변호사 또는 당사자가 합니다."

def _type(k):
    for t in TYPES:
        if t[0] == k:
            return t
    raise HTTPException(404, "없는 유형입니다")

def _check(type_id):
    code, name, focus, core = _type(type_id)
    rows = []
    for e in core:
        st, src = EVIDENCE_MAP.get(e, ("없음", ""))
        rows.append({"no": e, "name": EVIDENCE[e], "status": st, "source": src,
                     "fragile": e in FRAGILE, "where": WHERE.get(e, "")})
    have = sum(1 for r in rows if r["status"] == "있음")
    return {"type": {"id": code, "name": name, "focus": focus}, "rows": rows, "have": have, "total": len(rows)}

@app.get("/api/types")
def types():
    return [{"id": t[0], "name": t[1], "focus": t[2], "core": len(t[3])} for t in TYPES]

@app.get("/api/cases/{case_id}/dashboard")
def dashboard(case_id: str):
    c = get_case(case_id)
    if not c:
        raise HTTPException(404, "사건이 없습니다")
    est = c["estimate"]
    recount = calc.sum_amounts(est["items"])
    gap_min = calc.time_gap_minutes(c["times"]["statement"]["hhmmss"], c["times"]["video"]["hhmmss"])
    photo_days = calc.days_before(c["photo"]["date"], c["accident_date"])
    checks = [
        {"title": "사고 시각", "badge": "미확정", "headline": f"{gap_min}분 차이",
         "body": f"진술·접수는 {c['times']['statement']['text']}, 영상 시계는 {c['times']['video']['hhmmss']}",
         "source": c["times"]["statement"]["source"] + ", " + c["times"]["video"]["source"]},
        {"title": "견적서 합계", "badge": "불일치", "headline": f"{abs(est['doc_total']-recount):,}원 차이",
         "body": f"문서 합계란 {est['doc_total']:,}원, 항목 합계 {recount:,}원", "source": est["source"]},
        {"title": "사진 촬영일", "badge": "미확정", "headline": f"{photo_days}일 앞섬",
         "body": f"사진 {c['photo']['date']}, 사고일 {c['accident_date']}", "source": c["photo"]["source"]},
        {"title": "을 쪽 자료", "badge": "미제출", "headline": "미제출",
         "body": "을의 진술과 을 쪽 자료가 없음", "source": "올라온 자료 6개 안에 없음"},
    ]
    return {"notice": NOTICE, "case": {"id": c["id"], "title": c["title"], "accident_date": c["accident_date"],
            "documents": len(c["documents"])},
            "status": "미확인", "checks": checks,
            "calc": {"doc_total": est["doc_total"], "recount": recount, "diff": est["doc_total"]-recount,
                     "items": est["items"], "note": "계산은 프로그램(calc.py)이 했습니다."},
            "default_type": _check("교통-01")}

class TypePick(BaseModel):
    type_id: str

@app.post("/api/cases/{case_id}/type-check")
def type_check(case_id: str, body: TypePick):
    if not get_case(case_id):
        raise HTTPException(404, "사건이 없습니다")
    return _check(body.type_id)

@app.get("/api/cases/{case_id}/ratio")
def ratio(case_id: str):
    if not get_case(case_id):
        raise HTTPException(404, "사건이 없습니다")
    r = find_ratio(case_id)
    if not r:
        raise HTTPException(404, "이 사건의 추정 비율 유형이 아직 없습니다")
    return {**r, "label": "추정", "status": "미확정",
            "note": "기준표의 기본 비율입니다. 수정요소는 반영하지 않았습니다. 사건의 결과를 예측하지 않습니다. 최종 판단은 변호사 또는 당사자가 합니다."}

CM_BRANCHES = ["사고 전", "직접 행위", "충돌", "사고 후 손해"]
CM_CHAIN = ["N-01", "N-02", "N-03", "N-05", "N-06"]  # 앞뒤 검사를 하는 연결 순서

def _causemap(c):
    """근인맵 노드. 원문 인용은 자료 본문(DOC_TEXTS)에 실제로 있는지 문자열로 확인하고, 없으면 '확인 불가'로 둔다."""
    st, est, acc = c["times"]["statement"], c["estimate"], c["accident_date"]
    t_acc = f"{acc}T{st['hhmmss'][:5]}"
    shown = f"{acc} {st['hhmmss'][:5]}경"
    recount = calc.sum_amounts(est["items"])
    diff = est["doc_total"] - recount
    names = {d["no"]: f"{d['no']} {d['name']}" for d in c["documents"]}
    defs = [
        dict(id="N-01", branch="사고 전", label="갑이 직진 신호(녹색)를 보고 직진 중이었다고 진술", time=t_acc, shown=shown, tl_no=2,
             said_by="갑 진술", ev=["E24"], src=[("01", "직진 신호(녹색)를 보고 직진하던 중")]),
        dict(id="N-02", branch="직접 행위", label="측면 도로에서 좌회전하던 을의 SUV와 부딪혔다고 진술", time=t_acc, shown=shown, tl_no=2,
             said_by="갑 진술", ev=["E24", "E01"], src=[("01", "측면 도로에서 좌회전하던 을의 SUV와 부딪혔습니다")]),
        dict(id="N-03", branch="직접 행위", label="을의 차가 좌회전 신호가 아닌 상태로 진입했다고 갑이 진술", time=t_acc, shown=shown, tl_no=2,
             said_by="갑 진술", ev=["E24", "E22", "E06"], src=[("01", "을의 차는 좌회전 신호가 아닌 상태로 진입했습니다")]),
        dict(id="N-04", branch="직접 행위", label="을의 진술과 을 쪽 자료", time=None, shown="시각 미상", tl_no=None,
             said_by="을 진술 자료 없음", ev=[], src=[]),
        dict(id="N-05", branch="충돌", label="갑 차량 앞 범퍼가 파손되었다고 진술하고, 견적서에 범퍼 교체 항목이 있음", time=t_acc, shown=shown, tl_no=2,
             said_by="갑 진술, 서류", ev=["E24", "E16", "E05"], src=[("01", "차량 앞 범퍼가 파손되었습니다"), ("03", "범퍼 교체 320,000원")]),
        dict(id="N-06", branch="사고 후 손해",
             label=f"갑 차량 수리 견적: 문서 합계란 {est['doc_total']:,}원, 항목 합계 {recount:,}원, 차이 {diff:,}원(프로그램 계산)",
             time=est.get("date"), shown=est.get("date") or "시각 미상", tl_no=4 if est.get("date") else None,
             said_by="서류", ev=["E16"], src=[("03", f"합계 {est['doc_total']:,}원")]),
        dict(id="N-07", branch="사고 후 손해", label="을 차량 수리비, 갑 치료비, 휴차료·대차료", time=None, shown="시각 미상", tl_no=None,
             said_by="자료 없음", ev=[], src=[]),
    ]
    nodes, prev = [], None
    for d in defs:
        srcs = [{"doc": names.get(no, no), "quote": q, "ok": q in DOC_TEXTS.get(no, "")} for no, q in d["src"]]
        state = "미제출" if not srcs else ("미확정" if all(s["ok"] for s in srcs) else "확인 불가")
        order = "해당 없음"
        if d["id"] in CM_CHAIN:
            order = "첫 노드" if prev is None else calc.link_order(prev["time"], d["time"])
            prev = d
        nodes.append({"id": d["id"], "branch": d["branch"], "label": d["label"], "time": d["shown"], "said_by": d["said_by"],
                      "evidence": [{"no": e, "name": EVIDENCE[e], "status": EVIDENCE_MAP.get(e, ("없음", ""))[0]} for e in d["ev"]],
                      "sources": srcs, "state": state, "tl_no": d["tl_no"], "order": order,
                      "none_note": "올라온 자료 6개 안에 없음" if not srcs else ""})
    return {"branches": CM_BRANCHES, "nodes": nodes,
            "notice": "자료로 정리한 연결이며 책임 판단이 아닙니다.",
            "note": "노드 상태: 미확정은 사람이 확인하기 전, 미제출은 뒷받침 자료가 올라오지 않은 상태(0이 아님). 순서 검사는 프로그램이 했습니다."}

@app.get("/api/cases/{case_id}/causemap")
def causemap(case_id: str):
    c = get_case(case_id)
    if not c:
        raise HTTPException(404, "사건이 없습니다")
    return _causemap(c)

@app.get("/api/cases/{case_id}/timeline")
def timeline(case_id: str):
    """타임밴드 항목과 간격. 간격(분·일)은 calc.py가 계산한다. 항목은 모두 사람 확인 전(미확정)."""
    c = get_case(case_id)
    if not c:
        raise HTTPException(404, "사건이 없습니다")
    st, vd, ph, est, acc = c["times"]["statement"], c["times"]["video"], c["photo"], c["estimate"], c["accident_date"]
    NOQ = "시연 자료에 본문이 없어 원문 인용 확인 불가"
    items = [
        {"no": 1, "when": ph["date"], "clock": "", "title": "현장 사진 촬영일", "source": ph["source"], "quote": NOQ, "quote_ok": False},
        {"no": 2, "when": acc, "clock": st["hhmmss"][:5] + "경", "title": "사고 시각(진술·접수)", "source": st["source"],
         "quote": st.get("quote", NOQ), "quote_ok": "quote" in st},
        {"no": 3, "when": "날짜 미기재", "clock": vd["hhmmss"] + " (영상 시계)", "title": "영상 시계 시각", "source": vd["source"], "quote": NOQ, "quote_ok": False},
    ]
    if est.get("date"):
        items.append({"no": 4, "when": est["date"], "clock": "", "title": "수리 견적일", "source": est["source"],
                      "quote": est.get("date_quote", NOQ), "quote_ok": "date_quote" in est})
    gaps = [
        {"after": 1, "text": f"{calc.days_before(ph['date'], acc)}일", "basis": "사진 촬영일과 사고일"},
        {"after": 2, "text": f"{calc.time_gap_minutes(st['hhmmss'], vd['hhmmss'])}분", "basis": "진술·접수 시각과 영상 시계"},
    ]
    if est.get("date"):
        gaps.append({"after": 3, "text": f"{calc.days_between(acc, est['date'])}일", "basis": "사고일과 견적일"})
    nodes = _causemap(c)["nodes"]
    for i in items:
        i["node_ids"] = [n["id"] for n in nodes if n["tl_no"] == i["no"]]
    return {"items": items, "gaps": gaps, "status": "미확정",
            "note": "자료로 정리한 시간 순서이며 책임 판단이 아닙니다. 순서는 원인을 뜻하지 않습니다. 간격은 프로그램(calc.py)이 계산했습니다."}

# 마방: 글 목록은 서버 메모리에만 둔다(서버를 끄면 사라진다). 글쓴이는 저장하지 않는다(익명).
BANG_SECTIONS = ["와글와글", "자료공유", "Q&A", "기타"]
BANG_MAX_TEXT, BANG_MAX_POSTS = 500, 200
_BANG = {
    "와글와글": ["자유롭게 이야기하는 칸입니다. 글쓴이는 표시하지 않습니다."],
    "자료공유": ["도움이 되는 자료의 이름과 얻는 곳을 적는 칸입니다."],
    "Q&A": ["묻고 답하는 칸입니다. 법률 자문이 아니며, 판단은 변호사와 당사자가 합니다."],
    "기타": ["위 세 칸에 맞지 않는 글을 쓰는 칸입니다."],
}
_BANG_POSTS = {s: [{"text": t, "label": "예시 글", "at": ""} for t in ts] for s, ts in _BANG.items()}

def _bang(section):
    if section not in BANG_SECTIONS:
        raise HTTPException(404, "없는 칸입니다")
    return _BANG_POSTS[section]

class BangPost(BaseModel):
    text: str

@app.get("/api/bang")
def bang_sections():
    return {"sections": BANG_SECTIONS, "max_text": BANG_MAX_TEXT,
            "notice": "시연판입니다. 실제 사건 자료와 개인정보는 쓰지 마십시오. 글쓴이는 표시하지 않으며, 서버를 끄면 글이 사라집니다."}

@app.get("/api/bang/{section}")
def bang_list(section: str):
    return {"section": section, "posts": list(reversed(_bang(section)))}

@app.post("/api/bang/{section}")
def bang_post(section: str, body: BangPost):
    posts = _bang(section)
    text = body.text.strip()
    if not text:
        raise HTTPException(400, "글이 비어 있습니다")
    if len(text) > BANG_MAX_TEXT:
        raise HTTPException(400, f"글은 {BANG_MAX_TEXT}자까지 쓸 수 있습니다")
    if len(posts) >= BANG_MAX_POSTS:
        raise HTTPException(400, "이 칸이 가득 찼습니다")
    from datetime import datetime
    posts.append({"text": text, "label": "새 글", "at": datetime.now().strftime("%Y-%m-%d %H:%M")})
    return {"section": section, "posts": list(reversed(posts))}

@app.get("/api/ai/ping")
def ai_ping():
    """OpenAI 키 시험. 사건 자료를 보내지 않고, 키 값도 돌려주지 않는다."""
    try:
        return llm.check_key()
    except llm.LlmNotConfigured as e:
        raise HTTPException(503, str(e))

class ReadReq(BaseModel):
    doc_no: str

@app.post("/api/cases/{case_id}/ai/read")
def ai_read(case_id: str, body: ReadReq):
    c = get_case(case_id)
    if not c:
        raise HTTPException(404, "사건이 없습니다")
    doc = next((d for d in c["documents"] if d["no"] == body.doc_no), None)
    text = DOC_TEXTS.get(body.doc_no) if case_id == "가상-001" else None
    if not doc or not text:
        raise HTTPException(404, "이 자료는 아직 글로 읽을 수 없습니다(시험은 01, 03번만)")
    try:
        res = llm.read_document(text)
    except llm.LlmNotConfigured as e:
        raise HTTPException(503, str(e))
    except llm.LlmError as e:
        raise HTTPException(502, str(e))
    source = f"{doc['no']} {doc['name']}"
    return {"doc": source, "model": res["model"], "status": "미확정",
            "items": [{**i, "source": source} for i in res["items"]], "rejected": res["rejected"],
            "note": "AI가 읽은 초안입니다. 원문 인용이 없는 항목은 서버가 버렸습니다. 사람이 [맞음]을 눌러야 확정됩니다. 날짜·금액 계산은 프로그램이 합니다."}

class TypeReq(BaseModel):
    doc_no: str = "01"

@app.post("/api/cases/{case_id}/ai/type")
def ai_type(case_id: str, body: TypeReq):
    c = get_case(case_id)
    if not c:
        raise HTTPException(404, "사건이 없습니다")
    doc = next((d for d in c["documents"] if d["no"] == body.doc_no), None)
    text = DOC_TEXTS.get(body.doc_no) if case_id == "가상-001" else None
    if not doc or not text:
        raise HTTPException(404, "이 자료는 아직 글로 읽을 수 없습니다(시험은 01, 03번만)")
    try:
        res = llm.propose_types(text, TYPES)
    except llm.LlmNotConfigured as e:
        raise HTTPException(503, str(e))
    except llm.LlmError as e:
        raise HTTPException(502, str(e))
    source = f"{doc['no']} {doc['name']}"
    return {"doc": source, "model": res["model"], "status": "미확정",
            "candidates": [{**i, "source": source} for i in res["candidates"]], "rejected": res["rejected"], "rejected_items": res.get("rejected_items", []),
            "note": "AI가 제안한 후보입니다. 순서는 점수나 확률이 아닙니다. 원문 인용이 없거나 목록에 없는 유형은 서버가 버렸습니다. 유형은 사람이 [이 유형으로 확인]을 눌러야 확정됩니다."}

@app.post("/api/cases/{case_id}/ai/ratio")
def ai_ratio(case_id: str, body: TypeReq):
    """A7: AI가 비율 숫자를 제시한다(대표님 결정 2026-12-07). 사람이 [맞음]을 눌러야 확정된다."""
    c = get_case(case_id)
    if not c:
        raise HTTPException(404, "사건이 없습니다")
    doc = next((d for d in c["documents"] if d["no"] == body.doc_no), None)
    text = DOC_TEXTS.get(body.doc_no) if case_id == "가상-001" else None
    if not doc or not text:
        raise HTTPException(404, "이 자료는 아직 글로 읽을 수 없습니다(시험은 01, 03번만)")
    try:
        res = llm.propose_ratio(text, RATIO_TABLE)
    except llm.LlmNotConfigured as e:
        raise HTTPException(503, str(e))
    except llm.LlmError as e:
        raise HTTPException(502, str(e))
    ref = find_ratio(case_id)
    cand = res["candidate"]
    if cand:
        cand["same_as_lookup"] = bool(ref and cand["gap"] == ref["gap"] and cand["eul"] == ref["eul"])
    return {"doc": f"{doc['no']} {doc['name']}", "model": res["model"], "status": "미확정", "label": "추정",
            "candidate": cand, "why": res["why"], "source": SOURCE_NAME,
            "note": "AI가 제시한 추정 비율입니다. 기준표의 기본 비율이며 수정요소는 반영하지 않았습니다. 사건의 결과를 예측하지 않습니다. 사람이 [맞음]을 눌러야 확정되고, 최종 판단은 변호사 또는 당사자가 합니다."}

DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")
    @app.get("/{path:path}")
    def spa(path: str):
        return FileResponse(DIST / "index.html")
