# DMA 대시보드 (가상-001 시연)

기술: React(화면) / FastAPI(서버, 계산) / Supabase(자료 보관) / 외부 LLM API(자리만 있음)
가상 사건만 씁니다. 실제 사건 자료는 넣지 않습니다.

## 켜는 순서
1. 서버: `cd backend` → `pip install -r requirements.txt` → `python -m uvicorn app.main:app --port 8000 --env-file .env` (`.env`가 없으면 `.env.example`를 복사해 `.env`로 이름을 바꾸고 값을 적는다)
2. 화면 만들기: `cd frontend` → `npm install` → `npm run build`
3. 브라우저에서 http://localhost:8000 을 연다. (개발 중에는 `npm run dev`로 화면을 따로 켜도 된다.)

## 폴더
- backend/app/calc.py : 날짜·금액 계산 (AI가 아니라 프로그램이 한다)
- backend/app/types_data.py : 교통-01~11 유형과 핵심 증빙
- backend/app/demo_data.py : 가상-001 자료
- backend/app/repo.py : Supabase에서 읽기, 설정이 없으면 시연 자료
- backend/app/llm.py : 외부 LLM 자리 (아직 쓰지 않음)
- supabase/schema.sql : 표와 사건 멤버 권한 규칙
- frontend/src/App.jsx : 대시보드 화면

## 확인한 것 / 못한 것
- 확인: 서버 계산(12분, 5,000원, 5일), 화면 표시, 유형 고르기와 확인 버튼.
- 미확인: Supabase 실제 연결, 외부 LLM 호출, 사건 멤버 권한(schema.sql을 Supabase에 넣어 보지 않음).
- 키와 주소는 backend/.env 에만 적는다. .env.example 참고. 코드는 환경변수만 읽으므로 `--env-file .env`로 켜야 `.env`가 적용된다(python-dotenv 필요).
