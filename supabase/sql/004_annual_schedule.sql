-- ============================================================
-- 연간 일정 화면용 추가 스키마 (PRD 2-1)
-- 001~003 다음에 SQL Editor에서 전체를 한 번 실행하세요.
-- 여러 번 실행해도 안전하도록 if not exists / or replace 로 작성했습니다.
--
-- 추가 내용
--   1) 교육 대분류 (programs.category)
--   2) 연수원 테이블 (training_centers) + 차수에 연수원 연결
--   3) 강사 테이블 (instructors) + 차수에 강사 연결
--   4) 전년도 복사 이력 (programs.copied_from_id)
--   5) 전년도 교육을 선택 연도로 복사하는 함수 (copy_programs_to_year)
--   6) 담당자 이름 조회 함수 (user_display_names)
-- ============================================================

-- ------------------------------------------------------------
-- 0. 담당자 이름 조회
--    003_settings_access.sql 이후 담당자는 users 테이블에서 본인만 볼 수 있습니다.
--    일정 화면의 '담당자' 칸을 채우기 위해 로그인 사용자에게 id·이름만 공개합니다.
--    (이메일·역할은 공개하지 않습니다)
-- ------------------------------------------------------------
create or replace function public.user_display_names()
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = public
as $$
  select u.id, u.name from public.users u where auth.uid() is not null;
$$;

revoke all on function public.user_display_names() from public, anon;
grant execute on function public.user_display_names() to authenticated;

-- ------------------------------------------------------------
-- 1. 교육 대분류 · 복사 이력
-- ------------------------------------------------------------
alter table public.programs
  add column if not exists category text,
  add column if not exists copied_from_id uuid references public.programs (id) on delete set null;

create index if not exists programs_year_idx on public.programs (year);
create index if not exists programs_copied_from_idx on public.programs (copied_from_id);

-- ------------------------------------------------------------
-- 2. 연수원
-- ------------------------------------------------------------
create table if not exists public.training_centers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  contact_name text,
  phone text,
  memo text,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 3. 강사 (소속 업체가 있으면 vendors 와 연결)
-- ------------------------------------------------------------
create table if not exists public.instructors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  vendor_id uuid references public.vendors (id) on delete set null,
  phone text,
  field text,
  memo text,
  created_at timestamptz not null default now()
);

alter table public.sessions
  add column if not exists training_center_id uuid references public.training_centers (id) on delete set null,
  add column if not exists instructor_id uuid references public.instructors (id) on delete set null;

-- ------------------------------------------------------------
-- 4. RLS (001과 같은 규칙: 로그인 사용자 읽기·쓰기, 삭제는 관리자)
-- ------------------------------------------------------------
do $$
declare
  t text;
begin
  for t in select unnest(array['training_centers', 'instructors'])
  loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('drop policy if exists "authenticated_select" on public.%I;', t);
    execute format('drop policy if exists "authenticated_insert" on public.%I;', t);
    execute format('drop policy if exists "authenticated_update" on public.%I;', t);
    execute format('drop policy if exists "admin_delete" on public.%I;', t);
    execute format(
      'create policy "authenticated_select" on public.%I for select to authenticated using (true);', t);
    execute format(
      'create policy "authenticated_insert" on public.%I for insert to authenticated with check (true);', t);
    execute format(
      'create policy "authenticated_update" on public.%I for update to authenticated using (true) with check (true);', t);
    execute format(
      'create policy "admin_delete" on public.%I for delete to authenticated using (public.is_admin());', t);
  end loop;
end $$;

-- ------------------------------------------------------------
-- 5. 전년도 교육 → 선택 연도로 복사
--    - 교육과정과 모든 차수를 복사하고, 일자는 연도 차이만큼 옮깁니다.
--    - 진행 단계는 '기획'으로, 집행액·정산·만족도는 비웁니다. 예산과 담당자는 유지합니다.
--    - 업체·연수원·강사 연결은 인자로 받은 선택에 따라 복사합니다.
--    - 이미 같은 교육에서 복사된 과정이 대상 연도에 있으면 건너뜁니다.
--    - 새 차수마다 교육 유형의 체크리스트 템플릿으로 업무를 만듭니다 (PRD 4장 자동 처리 규칙).
--    - 함수 전체가 한 트랜잭션이라 중간에 실패하면 아무것도 저장되지 않습니다.
--    - security invoker: 호출한 사용자의 RLS 권한으로 실행됩니다.
-- ------------------------------------------------------------
create or replace function public.copy_programs_to_year(
  p_program_ids uuid[],
  p_target_year integer,
  p_copy_vendor boolean default true,
  p_copy_center boolean default true,
  p_copy_instructor boolean default true
)
returns table (copied_programs integer, copied_sessions integer, skipped_programs integer)
language plpgsql
security invoker
set search_path = public
as $$
declare
  src record;
  ses record;
  new_program_id uuid;
  new_session_id uuid;
  year_shift interval;
  n_programs integer := 0;
  n_sessions integer := 0;
  n_skipped integer := 0;
begin
  if auth.uid() is null then
    raise exception '로그인이 필요합니다.';
  end if;

  for src in
    select p.* from programs p where p.id = any (p_program_ids)
  loop
    if src.year >= p_target_year then
      raise exception '%년 교육은 %년으로 복사할 수 없습니다. 이전 연도 교육만 복사할 수 있습니다.', src.year, p_target_year;
    end if;

    if exists (
      select 1 from programs t where t.year = p_target_year and t.copied_from_id = src.id
    ) then
      n_skipped := n_skipped + 1;
      continue;
    end if;

    year_shift := make_interval(years => p_target_year - src.year);

    insert into programs (year, name, training_type_id, category, purpose, target_criteria, is_mandatory, copied_from_id)
    values (p_target_year, src.name, src.training_type_id, src.category, src.purpose, src.target_criteria, src.is_mandatory, src.id)
    returning id into new_program_id;
    n_programs := n_programs + 1;

    for ses in
      select s.* from sessions s where s.program_id = src.id order by s.session_no
    loop
      insert into sessions (
        program_id, session_no, start_date, end_date, location, owner_id,
        vendor_id, training_center_id, instructor_id,
        phase, budget, spent_amount, settlement_due, is_settled, satisfaction_score
      )
      values (
        new_program_id, ses.session_no,
        (ses.start_date + year_shift)::date, (ses.end_date + year_shift)::date,
        ses.location, ses.owner_id,
        case when p_copy_vendor then ses.vendor_id end,
        case when p_copy_center then ses.training_center_id end,
        case when p_copy_instructor then ses.instructor_id end,
        '기획', ses.budget, 0,
        ((ses.end_date + year_shift)::date + 30),
        false, null
      )
      returning id into new_session_id;
      n_sessions := n_sessions + 1;

      insert into tasks (session_id, phase, title, assignee_id, due_date)
      select
        new_session_id, ct.phase, ct.task_name, ses.owner_id,
        case ct.base_date
          when '종료일' then (ses.end_date + year_shift)::date
          else (ses.start_date + year_shift)::date
        end + ct.offset_days
      from checklist_templates ct
      where ct.training_type_id = src.training_type_id
      order by ct.sort_order;
    end loop;
  end loop;

  return query select n_programs, n_sessions, n_skipped;
end;
$$;

grant execute on function public.copy_programs_to_year(uuid[], integer, boolean, boolean, boolean) to authenticated;
