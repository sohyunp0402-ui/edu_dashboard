-- ============================================================
-- 011_task_list.sql
-- 업무 보드의 업무 리스트를 인사지원팀 교육 업무 25개로 바꿈
--   · 업무 단계: 기획(1~12) / 시행(13~20) / 정산(21~25) — '시행' 단계를 새로 허용
--   · 모든 교육 유형의 체크리스트 템플릿을 아래 25개로 교체 (기한은 정하지 않음)
--   · 업무에 순서(sort_order)를 추가해 보드에 리스트 순서대로 나오게 함
--   · 기존 교육 일정의 '예전 기본 업무 10개'를 지우고 새 25개로 채움
--     (예전 업무를 진행 중·완료로 옮겨 둔 기록도 함께 지워집니다)
-- 여러 번 실행해도 안전합니다. (두 번째부터는 바뀌는 것이 없음)
-- ============================================================

-- 1. 기한 없이 쓸 수 있게 (교육 날짜 기준 며칠 전/후를 아직 정하지 않음)
alter table public.checklist_templates alter column offset_days drop not null;

-- 1-1. 업무 단계에 '시행' 추가 (업무·템플릿만 해당, 교육 일정의 진행 단계는 그대로)
alter table public.tasks drop constraint if exists tasks_phase_check;
alter table public.tasks
  add constraint tasks_phase_check check (phase in ('기획', '모집', '운영', '시행', '정산', '완료'));
alter table public.checklist_templates drop constraint if exists checklist_templates_phase_check;
alter table public.checklist_templates
  add constraint checklist_templates_phase_check check (phase in ('기획', '모집', '운영', '시행', '정산', '완료'));

-- 2. 업무 순서
alter table public.tasks add column if not exists sort_order integer;

-- 새 업무가 만들어질 때 템플릿의 순서를 따라가게 함 (교육 등록·복사·엑셀 업로드 모두 적용)
create or replace function public.set_task_sort_order()
returns trigger
language plpgsql
as $$
begin
  if new.sort_order is null then
    select ct.sort_order into new.sort_order
    from public.sessions s
    join public.programs p on p.id = s.program_id
    join public.checklist_templates ct
      on ct.training_type_id = p.training_type_id and ct.task_name = new.title
    where s.id = new.session_id
    limit 1;
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_set_sort_order on public.tasks;
create trigger tasks_set_sort_order
  before insert on public.tasks
  for each row execute function public.set_task_sort_order();

-- 3. 템플릿 교체 (교육 유형마다 같은 25개)
delete from public.checklist_templates
where task_name not in (
  '교육 일정 확정', 'e-HR 교육과정 추가', '교육과정(연수원) 선정', '예산 검토', '커리큘럼 기획',
  '교육 기획안 작성', '기획안 최종 보고', '교육대상자 1차 사전 안내',
  '사업주 훈련 서류 취합 (강의장 평면도, 강사 서류 등)', '사업주 훈련 과정인정 신청',
  '사업주 훈련 실시신고 신청', '교육 시행품의', '교육 리마인드 안내',
  '교육 안내자료 및 만족도 조사 제작', '조 및 숙소배정표 확정', '명찰 및 인쇄물 제작',
  '배너/현수막 제작', '간식 주문', '선물 준비', '사전 준비물 체크리스트 최종검토',
  '세금계산서 확인', '법인카드 사용 내역 확인', '교육 결과보고서 작성 + 보고', '일반비용 품의서 작성',
  '전표 상신 및 자금계획 반영 + 가마감 + 초과 신청(필요 시)'
);

insert into public.checklist_templates (training_type_id, phase, task_name, offset_days, base_date, sort_order)
select tt.id, v.phase, v.task_name, null, '시작일', v.sort_order
from public.training_types tt
cross join (
  values
    ('기획', '교육 일정 확정', 1),
    ('기획', 'e-HR 교육과정 추가', 2),
    ('기획', '교육과정(연수원) 선정', 3),
    ('기획', '예산 검토', 4),
    ('기획', '커리큘럼 기획', 5),
    ('기획', '교육 기획안 작성', 6),
    ('기획', '기획안 최종 보고', 7),
    ('기획', '교육대상자 1차 사전 안내', 8),
    ('기획', '사업주 훈련 서류 취합 (강의장 평면도, 강사 서류 등)', 9),
    ('기획', '사업주 훈련 과정인정 신청', 10),
    ('기획', '사업주 훈련 실시신고 신청', 11),
    ('기획', '교육 시행품의', 12),
    ('시행', '교육 리마인드 안내', 13),
    ('시행', '교육 안내자료 및 만족도 조사 제작', 14),
    ('시행', '조 및 숙소배정표 확정', 15),
    ('시행', '명찰 및 인쇄물 제작', 16),
    ('시행', '배너/현수막 제작', 17),
    ('시행', '간식 주문', 18),
    ('시행', '선물 준비', 19),
    ('시행', '사전 준비물 체크리스트 최종검토', 20),
    ('정산', '세금계산서 확인', 21),
    ('정산', '법인카드 사용 내역 확인', 22),
    ('정산', '교육 결과보고서 작성 + 보고', 23),
    ('정산', '일반비용 품의서 작성', 24),
    ('정산', '전표 상신 및 자금계획 반영 + 가마감 + 초과 신청(필요 시)', 25)
) as v(phase, task_name, sort_order)
where not exists (
  select 1 from public.checklist_templates ct
  where ct.training_type_id = tt.id and ct.task_name = v.task_name
);

update public.checklist_templates ct
set phase = case when ct.sort_order <= 12 then '기획' when ct.sort_order <= 20 then '시행' else '정산' end
where ct.offset_days is null;

-- 4. 기존 교육 일정: 예전 기본 업무 10개 삭제
delete from public.tasks
where title in (
  '교육 기획안 작성·결재', '업체·강사 섭외 및 견적', '장소·숙박 예약', '대상자 선정 및 명단 확정',
  '교육 안내메일 발송', '교안·자료·물품 준비', '리마인드 안내', '출결 체크 및 현장 운영',
  '만족도 설문 및 결과보고서', '업체 정산 및 비용 처리'
);

-- 5. 새 업무 25개 채우기 (이미 있는 업무는 건너뜀, 담당자 = 일정 담당자, 상태 = 진행 전)
insert into public.tasks (session_id, phase, title, assignee_id, due_date, sort_order)
select s.id, ct.phase, ct.task_name, s.owner_id, null, ct.sort_order
from public.sessions s
join public.programs p on p.id = s.program_id
join public.checklist_templates ct on ct.training_type_id = p.training_type_id
where not exists (
  select 1 from public.tasks t where t.session_id = s.id and t.title = ct.task_name
);
