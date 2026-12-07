"""사건 자료 읽기. SUPABASE_URL과 SUPABASE_KEY가 있으면 Supabase에서, 없으면 시연 자료에서 읽는다.
Supabase 연결은 이 세션에서 시험하지 못했다(미확인)."""
import os, httpx
from .demo_data import CASE

def get_case(case_id: str) -> dict:
    url, key = os.getenv("SUPABASE_URL"), os.getenv("SUPABASE_KEY")
    if url and key:
        r = httpx.get(f"{url}/rest/v1/cases", params={"id": f"eq.{case_id}", "select": "data"},
                      headers={"apikey": key, "Authorization": f"Bearer {key}"}, timeout=10)
        r.raise_for_status()
        rows = r.json()
        if rows:
            return rows[0]["data"]
    return CASE if case_id == CASE["id"] else None
