-- ============================================================
-- 홈 달력·간트 차트 표시 설정
-- 007 다음에 SQL Editor에서 전체를 한 번 실행하세요. 여러 번 실행해도 안전합니다.
-- (주소창의 프로젝트 ID가 tyshyelnfdhqyddiazeg 인지 확인!)
--
--   programs.color   : 달력·간트 차트에 쓸 표시 색상 (#RRGGBB). 비우면 교육 유형 색상 사용
--   sessions.is_key  : 주요 일정·시험 여부 (간트 차트에서 강조 색상으로 표시)
-- 권한은 기존 RLS(로그인 사용자 조회·수정)를 그대로 따릅니다.
-- ============================================================

alter table public.programs
  add column if not exists color text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'programs_color_hex') then
    alter table public.programs
      add constraint programs_color_hex check (color is null or color ~ '^#[0-9a-fA-F]{6}$');
  end if;
end $$;

alter table public.sessions
  add column if not exists is_key boolean not null default false;

-- 간트 차트 기간 조회용
create index if not exists sessions_dates_idx on public.sessions (start_date, end_date);

-- API가 새 컬럼을 바로 인식하도록 갱신
notify pgrst, 'reload schema';
