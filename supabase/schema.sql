-- DMA 대시보드 시연용 표. 사건 단위로 분리하고, 사건 멤버만 읽을 수 있게 한다.
create table if not exists cases (
  id text primary key,
  data jsonb not null,            -- 사건 자료(가상-001 시연 값은 backend/app/demo_data.py 참고)
  created_at timestamptz default now()
);
create table if not exists case_members (
  case_id text references cases(id) on delete cascade,
  user_id uuid not null,
  role text not null check (role in ('owner','expert_readonly')),
  primary key (case_id, user_id)
);
alter table cases enable row level security;
alter table case_members enable row level security;
create policy "사건 멤버만 읽기" on cases for select
  using (exists (select 1 from case_members m where m.case_id = cases.id and m.user_id = auth.uid()));
create policy "본인 멤버 행만 읽기" on case_members for select using (user_id = auth.uid());
