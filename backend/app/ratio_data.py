"""추정 비율 기준표 (기본 비율만, 수정요소는 아직 반영하지 않는다).
출처: 손해보험협회 「자동차사고 과실비율 인정기준」(과실비율정보포털 accident.knia.or.kr 공개 자료).
AI가 비율 숫자를 제시하고(2026-12-07 대표님 결정), 이 표는 AI 숫자와 맞춰 보는 기준(대조값)이다.
쪽은 책에 인쇄된 쪽 번호이다(PDF 쪽 = 인쇄 쪽 + 1).
5일 안에는 가상-001 유형 하나만 넣는다. 나머지 유형은 개발 필요."""

SOURCE_NAME = "손해보험협회 「자동차사고 과실비율 인정기준」"

# 포털 유형 번호 -> 기준표 내용
RATIO_TABLE = {
    "차3-6": {
        "situation": "직진 대 좌회전 사고(상대차량이 측면 방향에서 진입): A 녹색 직진 / B 적색 신호위반 좌회전",
        "a": "직진", "b": "좌회전", "ratio_a": 0, "ratio_b": 100, "page": 198,
    },
}

# 사건 -> 포털 유형 번호. 가상-001은 대표님이 2026-12-07 시연용으로 정했다.
# (갑 녹색 직진, 을 SUV 신호위반 좌회전, A=갑, B=을)
CASE_TYPE_NO = {"가상-001": {"type_no": "차3-6", "gap_is": "a"}}

def find_ratio(case_id: str):
    m = CASE_TYPE_NO.get(case_id)
    if not m:
        return None
    t = RATIO_TABLE[m["type_no"]]
    gap_a = m["gap_is"] == "a"
    return {
        "type_no": m["type_no"], "situation": t["situation"],
        "gap": t["ratio_a"] if gap_a else t["ratio_b"],
        "eul": t["ratio_b"] if gap_a else t["ratio_a"],
        "source": SOURCE_NAME, "page": t["page"],
    }
