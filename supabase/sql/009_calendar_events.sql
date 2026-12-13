-- ============================================================
-- 외부 일정 (홈 월간 달력 전용 — 외부 미팅·출장 등)
-- 008 다음에 SQL Editor에서 전체를 한 번 실행하세요. 여러 번 실행해도 안전합니다.
-- (주소창의 프로젝트 ID가 tyshyelnfdhqyddiazeg 인지 확인!)
--
-- 교육(programs/sessions)과 별개 테이블이라 '연간 일정'과 간트 차트에는 나오지 않습니다.
-- 권한: 로그인 사용자 모두 조회·등록·수정, 삭제는 등록한 본인 또는 관리자
-- ============================================================

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  start_date date not null,
  end_date date not null,
  time_text text check (time_text is null or char_length(time_text) <= 50),
  location text check (location is null or char_length(location) <= 200),
  memo text check (memo is null or char_length(memo) <= 2000),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  created_by uuid default auth.uid() references public.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint calendar_events_dates check (end_date >= start_date)
);

create index if not exists calendar_events_dates_idx on public.calendar_events (start_date, end_date);

alter table public.calendar_events enable row level security;

drop policy if exists "authenticated_select" on public.calendar_events;
drop policy if exists "authenticated_insert" on public.calendar_events;
drop policy if exists "authenticated_update" on public.calendar_events;
drop policy if exists "owner_or_admin_delete" on public.calendar_events;

create policy "authenticated_select" on public.calendar_events
  for select to authenticated using (true);
create policy "authenticated_insert" on public.calendar_events
  for insert to authenticated with check (true);
create policy "authenticated_update" on public.calendar_events
  for update to authenticated using (true) with check (true);
create policy "owner_or_admin_delete" on public.calendar_events
  for delete to authenticated using (created_by = (select auth.uid()) or (select public.is_admin()));

-- API가 새 테이블을 바로 인식하도록 갱신
notify pgrst, 'reload schema';
