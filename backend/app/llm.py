"""외부 LLM(OpenAI) 호출 자리.
AI는 정리·초안만 하고, 날짜와 금액 계산은 calc.py가 한다.
키는 환경변수 LLM_API_KEY로만 읽고 코드·문서·화면·로그에 쓰지 않는다.
지금 단계: 키가 통하는지만 확인한다(check_key). 사건 자료는 보내지 않는다."""
import os, json, re
import httpx

OPENAI_BASE = "https://api.openai.com/v1"

MODEL = os.getenv("LLM_MODEL", "gpt-4.1-mini")
KINDS = ["날짜", "시각", "금액", "장소", "말한 사람"]

class LlmNotConfigured(Exception):
    pass

class LlmError(Exception):
    pass

def check_key() -> dict:
    """키 시험. 모델 목록 요청 1번(사건 자료 없음). 키 값은 돌려주지 않는다."""
    key = os.getenv("LLM_API_KEY")
    if not key:
        raise LlmNotConfigured("LLM_API_KEY가 없습니다.")
    try:
        r = httpx.get(f"{OPENAI_BASE}/models", headers={"Authorization": f"Bearer {key}"}, timeout=15)
    except httpx.HTTPError as e:
        return {"ok": False, "status": None, "message": f"OpenAI에 연결하지 못했습니다: {type(e).__name__}"}
    if r.status_code != 200:
        return {"ok": False, "status": r.status_code, "message": "OpenAI가 키를 받아들이지 않았습니다(상태 코드만 표시)."}
    ids = sorted(m.get("id", "") for m in r.json().get("data", []))
    return {"ok": True, "status": 200, "model_count": len(ids), "sample": ids[:15]}

def draft_summary(confirmed_table: dict) -> str:
    if not os.getenv("LLM_API_KEY"):
        raise LlmNotConfigured("LLM_API_KEY가 없습니다. 서술 초안은 아직 만들지 않습니다.")
    raise NotImplementedError("서술 초안 호출은 다음 단계에서 연결합니다.")


def _norm(t: str) -> str:
    return re.sub(r"\s+", "", t)

def read_document(text: str) -> dict:
    """A1 자료 읽기. 글 자료에서 날짜·시각·금액·장소·말한 사람을 뽑는다.
    원문 인용이 없거나 원문에 없는 항목은 서버가 버린다. 계산·판단은 시키지 않는다."""
    key = os.getenv("LLM_API_KEY")
    if not key:
        raise LlmNotConfigured("LLM_API_KEY가 없습니다.")
    system = (
        "너는 분쟁 자료를 정리하는 도우미다. 주어진 글에 적힌 것만 뽑는다. 글에 없는 내용은 쓰지 않는다. "
        "계산하지 않는다. 누구의 잘못인지, 이길지 질지 판단하지 않는다. "
        "항목 종류는 날짜, 시각, 금액, 장소, 말한 사람 다섯 가지뿐이다. "
        '반드시 JSON 한 개로만 답한다: {"items":[{"kind":"날짜|시각|금액|장소|말한 사람","value":"뽑은 값","quote":"글에서 그대로 복사한 원문"}]}. '
        "quote는 글에 있는 문장 조각을 한 글자도 바꾸지 말고 그대로 복사한다."
    )
    try:
        r = httpx.post(f"{OPENAI_BASE}/chat/completions",
                       headers={"Authorization": f"Bearer {key}"},
                       json={"model": MODEL, "response_format": {"type": "json_object"},
                             "messages": [{"role": "system", "content": system},
                                          {"role": "user", "content": text}]},
                       timeout=60)
    except httpx.HTTPError as e:
        raise LlmError(f"OpenAI에 연결하지 못했습니다: {type(e).__name__}")
    if r.status_code != 200:
        raise LlmError(f"OpenAI 호출 실패(상태 코드 {r.status_code})")
    try:
        raw = json.loads(r.json()["choices"][0]["message"]["content"]).get("items", [])
    except (KeyError, ValueError, TypeError):
        raise LlmError("AI 답을 읽지 못했습니다.")
    src = _norm(text)
    ok, rejected = [], 0
    for it in raw:
        kind, value, quote = (it.get("kind") or ""), (it.get("value") or ""), (it.get("quote") or "")
        if kind in KINDS and value and quote and _norm(quote) in src:
            ok.append({"kind": kind, "value": value, "quote": quote})
        else:
            rejected += 1
    return {"items": ok, "rejected": rejected, "model": MODEL}
