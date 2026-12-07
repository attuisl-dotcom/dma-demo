from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from . import calc
from .ratio_data import find_ratio
from .repo import get_case
from .demo_data import EVIDENCE_MAP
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

DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")
    @app.get("/{path:path}")
    def spa(path: str):
        return FileResponse(DIST / "index.html")
