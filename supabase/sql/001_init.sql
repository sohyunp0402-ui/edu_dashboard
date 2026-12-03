-- ============================================================
-- 교육 대시보드 초기 스키마 (PRD 4장 데이터 구조)
-- Supabase 대시보드 > SQL Editor 에서 전체를 한 번에 실행하세요.
-- ============================================================

-- ------------------------------------------------------------
-- 1. 테이블 생성
-- ------------------------------------------------------------

-- 담당자 (로그인 사용자)
create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  email text not null unique,
  role text not null default '담당자' check (role in ('관리자', '담당자')),
  created_at timestamptz not null default now()
);

-- 교육 유형
create table public.training_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  color text not null default '#64748b',
  created_at timestamptz not null default now()
);

-- 체크리스트 템플릿 (교육 유형별 업무 플로우)
create table public.checklist_templates (
  id uuid primary key default gen_random_uuid(),
  training_type_id uuid not null references public.training_types (id) on delete cascade,
  phase text not null check (phase in ('기획', '모집', '운영', '정산', '완료')),
  task_name text not null,
  offset_days integer not null,
  base_date text not null default '시작일' check (base_date in ('시작일', '종료일')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 업체·강사
create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_name text,
  phone text,
  field text,
  unit_price numeric,
  review_memo text,
  created_at timestamptz not null default now()
);

-- 교육과정
create table public.programs (
  id uuid primary key default gen_random_uuid(),
  year integer not null,
  name text not null,
  training_type_id uuid not null references public.training_types (id),
  purpose text,
  target_criteria text,
  is_mandatory boolean not null default false,
  created_at timestamptz not null default now()
);

-- 차수
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs (id) on delete cascade,
  session_no integer not null default 1,
  start_date date not null,
  end_date date not null,
  location text,
  owner_id uuid references public.users (id),
  vendor_id uuid references public.vendors (id),
  phase text not null default '기획' check (phase in ('기획', '모집', '운영', '정산', '완료')),
  budget numeric not null default 0,
  spent_amount numeric not null default 0,
  settlement_due date,
  is_settled boolean not null default false,
  satisfaction_score numeric,
  created_at timestamptz not null default now()
);

-- 업무
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  phase text not null check (phase in ('기획', '모집', '운영', '정산', '완료')),
  title text not null,
  assignee_id uuid references public.users (id),
  due_date date,
  is_done boolean not null default false,
  completed_at timestamptz,
  memo text,
  created_at timestamptz not null default now()
);

-- 교육생 (사번·이름만 저장)
create table public.trainees (
  employee_id text primary key,
  name text not null,
  created_at timestamptz not null default now()
);

-- 참석 (차수 x 교육생)
create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  employee_id text not null references public.trainees (employee_id) on delete cascade,
  status text not null default '대상' check (status in ('대상', '참석', '불참', '이수완료')),
  created_at timestamptz not null default now(),
  unique (session_id, employee_id)
);

-- 자료실 (차수별 첨부파일 메타데이터, 실제 파일은 Supabase Storage)
create table public.files (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  file_path text not null,
  category text,
  uploaded_by uuid references public.users (id),
  created_at timestamptz not null default now()
);

-- 활동 로그
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.sessions (id) on delete cascade,
  content text not null,
  actor_id uuid references public.users (id),
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 2. 역할 체크용 함수 (RLS 정책에서 사용, 순환참조 방지를 위해 security definer)
--    담당자/관리자 역할은 public.users 테이블에 저장됩니다.
--    테이블이 먼저 존재해야 하므로 1번 다음에 생성합니다.
-- ------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users u
    where u.id = auth.uid() and u.role = '관리자'
  );
$$;

-- ------------------------------------------------------------
-- 3. RLS 활성화 + 정책
--    공통 규칙: 로그인한 사용자만 읽고 쓸 수 있다 / 삭제는 관리자만 가능
-- ------------------------------------------------------------

do $$
declare
  t text;
begin
  for t in
    select unnest(array[
      'users', 'training_types', 'checklist_templates', 'vendors',
      'programs', 'sessions', 'tasks', 'trainees', 'enrollments',
      'files', 'activity_logs'
    ])
  loop
    execute format('alter table public.%I enable row level security;', t);

    execute format(
      'create policy "authenticated_select" on public.%I for select to authenticated using (true);',
      t
    );
    execute format(
      'create policy "authenticated_insert" on public.%I for insert to authenticated with check (true);',
      t
    );
    execute format(
      'create policy "authenticated_update" on public.%I for update to authenticated using (true) with check (true);',
      t
    );
    execute format(
      'create policy "admin_delete" on public.%I for delete to authenticated using (public.is_admin());',
      t
    );
  end loop;
end $$;

-- users 테이블은 관리자만 추가/수정 가능 (담당자는 자신의 정보만 조회)
drop policy "authenticated_select" on public.users;
create policy "self_or_admin_select_users" on public.users for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
drop policy "authenticated_insert" on public.users;
drop policy "authenticated_update" on public.users;
create policy "admin_insert_users" on public.users for insert to authenticated with check (public.is_admin());
create policy "admin_update_users" on public.users for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------
-- 4. 초기 데이터
-- ------------------------------------------------------------

-- 교육 유형 5개
insert into public.training_types (name, color) values
  ('신입사원 입문', '#2563eb'),
  ('리텐션', '#16a34a'),
  ('직무', '#f59e0b'),
  ('직책자', '#9333ea'),
  ('성과향상', '#dc2626');

-- 체크리스트 템플릿 예시 (PRD 2-3 공통 뼈대) — 5개 유형에 동일하게 적용
insert into public.checklist_templates
  (training_type_id, phase, task_name, offset_days, base_date, sort_order)
select
  tt.id, v.phase, v.task_name, v.offset_days, v.base_date, v.sort_order
from public.training_types tt
cross join (
  values
    ('기획', '교육 기획안 작성·결재', -60, '시작일', 1),
    ('기획', '업체·강사 섭외 및 견적',  -45, '시작일', 2),
    ('기획', '장소·숙박 예약',          -40, '시작일', 3),
    ('모집', '대상자 선정 및 명단 확정', -30, '시작일', 4),
    ('모집', '교육 안내메일 발송',       -21, '시작일', 5),
    ('운영', '교안·자료·물품 준비',       -7, '시작일', 6),
    ('운영', '리마인드 안내',             -3, '시작일', 7),
    ('운영', '출결 체크 및 현장 운영',     0, '시작일', 8),
    ('운영', '만족도 설문 및 결과보고서',  7, '시작일', 9),
    ('정산', '업체 정산 및 비용 처리',    30, '종료일', 10)
) as v(phase, task_name, offset_days, base_date, sort_order);
