"""외부 LLM API 자리. 대시보드는 아직 이 파일을 쓰지 않는다.
AI는 정리·초안만 하고, 날짜와 금액 계산은 calc.py가 한다.
키는 환경변수 LLM_API_KEY로만 읽고 코드와 문서에 쓰지 않는다."""
import os

class LlmNotConfigured(Exception):
    pass

def draft_summary(confirmed_table: dict) -> str:
    if not os.getenv("LLM_API_KEY"):
        raise LlmNotConfigured("LLM_API_KEY가 없습니다. 서술 초안은 아직 만들지 않습니다.")
    raise NotImplementedError("외부 LLM 호출은 다음 단계에서 연결합니다.")
