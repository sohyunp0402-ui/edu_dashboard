-- ============================================================
-- 010_task_board.sql
-- 업무 보드: 업무(tasks)에 진행 상태(진행 전 / 진행 중 / 완료) 추가
--   · 기존 is_done=true 업무는 '완료'로 옮김
--   · 상태를 바꾸면 is_done·completed_at 이 자동으로 맞춰짐
--   · 업무가 하나도 없는 기존 교육 일정에는 체크리스트 템플릿으로 업무를 채워 넣음
-- 여러 번 실행해도 안전합니다.
-- ============================================================

-- 1. 상태 열
alter table public.tasks add column if not exists status text not null default '진행 전';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'tasks_status_check' and conrelid = 'public.tasks'::regclass
  ) then
    alter table public.tasks
      add constraint tasks_status_check check (status in ('진행 전', '진행 중', '완료'));
  end if;
end $$;

update public.tasks set status = '완료' where is_done and status <> '완료';

create index if not exists tasks_session_idx on public.tasks (session_id);

-- 2. 상태 ↔ 완료 여부 맞추기
create or replace function public.sync_task_status()
returns trigger
language plpgsql
as $$
begin
  new.is_done := new.status = '완료';
  if new.status = '완료' then
    new.completed_at := coalesce(new.completed_at, now());
  else
    new.completed_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_sync_status on public.tasks;
create trigger tasks_sync_status
  before insert or update of status on public.tasks
  for each row execute function public.sync_task_status();

-- 3. 업무가 없는 교육 일정에 업무 채우기 (교육 유형별 체크리스트 템플릿 기준, 담당자 = 일정 담당자)
insert into public.tasks (session_id, phase, title, assignee_id, due_date)
select
  s.id, ct.phase, ct.task_name, s.owner_id,
  case ct.base_date when '종료일' then s.end_date else s.start_date end + ct.offset_days
from public.sessions s
join public.programs p on p.id = s.program_id
join public.checklist_templates ct on ct.training_type_id = p.training_type_id
where not exists (select 1 from public.tasks t where t.session_id = s.id)
order by s.id, ct.sort_order;
