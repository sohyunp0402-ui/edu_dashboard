-- ============================================================
-- 012_task_deadlines.sql
-- 업무 리스트 25개에 기한 넣기
--   · 기한 = 그 날까지 끝내야 하는 날 (범위로 정한 업무는 늦은 쪽 기준)
--       교육 2달 전 → 시작일 60일 전,  1~2달 전 → 30일 전,  1달 전 → 30일 전
--       2~3주 전 → 14일 전,  1주 전 → 7일 전,  1일 전 → 1일 전
--       종료 후 1주일 내 → 종료일 7일 후,  종료 후 2주일 내 → 종료일 14일 후
--   · 앞으로 등록·복사·업로드하는 교육에 자동 적용
--   · 이미 있는 교육의 업무 중 기한이 비어 있는 업무에 기한을 채움
--   · 교육 일정(시작일·종료일)을 바꾸면 완료되지 않은 업무의 기한도 함께 다시 계산됨
-- 여러 번 실행해도 안전합니다.
-- ============================================================

-- 1. 템플릿 기한 (순서 번호 기준)
update public.checklist_templates ct
set
  base_date = v.base_date,
  offset_days = v.offset_days
from (
  values
    (1, '시작일', -60), (2, '시작일', -60), (3, '시작일', -60), (4, '시작일', -60),
    (5, '시작일', -60), (6, '시작일', -60), (7, '시작일', -60),
    (8, '시작일', -30),
    (9, '시작일', -30), (10, '시작일', -30), (11, '시작일', -30), (12, '시작일', -30),
    (13, '시작일', -14),
    (14, '시작일', -7), (15, '시작일', -7), (16, '시작일', -7), (17, '시작일', -7),
    (18, '시작일', -7), (19, '시작일', -7),
    (20, '시작일', -1),
    (21, '종료일', 7), (22, '종료일', 7), (23, '종료일', 7), (24, '종료일', 7),
    (25, '종료일', 14)
) as v(sort_order, base_date, offset_days)
where ct.sort_order = v.sort_order;

-- 2. 기존 업무 중 기한이 없는 업무에 기한 채우기
update public.tasks t
set due_date = case ct.base_date when '종료일' then s.end_date else s.start_date end + ct.offset_days
from public.sessions s
join public.programs p on p.id = s.program_id
join public.checklist_templates ct on ct.training_type_id = p.training_type_id
where t.session_id = s.id
  and ct.task_name = t.title
  and ct.offset_days is not null
  and t.due_date is null;

-- 3. 교육 일정이 바뀌면 완료 전 업무의 기한을 다시 계산
create or replace function public.recalc_task_due_dates()
returns trigger
language plpgsql
as $$
begin
  if new.start_date is distinct from old.start_date or new.end_date is distinct from old.end_date then
    update public.tasks t
    set due_date = case ct.base_date when '종료일' then new.end_date else new.start_date end + ct.offset_days
    from public.programs p
    join public.checklist_templates ct on ct.training_type_id = p.training_type_id
    where p.id = new.program_id
      and t.session_id = new.id
      and ct.task_name = t.title
      and ct.offset_days is not null
      and t.status <> '완료';
  end if;
  return new;
end;
$$;

drop trigger if exists sessions_recalc_task_due on public.sessions;
create trigger sessions_recalc_task_due
  after update of start_date, end_date on public.sessions
  for each row execute function public.recalc_task_due_dates();
