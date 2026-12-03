-- ============================================================
-- 교육 등록·수정 화면용 저장 함수 (PRD 3단계)
-- 004_annual_schedule.sql 다음에 SQL Editor에서 전체를 한 번 실행하세요.
-- 여러 번 실행해도 안전합니다 (create or replace).
--
-- save_program(p jsonb)
--   교육과정 1개와 그 차수 목록을 한 번에 저장합니다. 함수 전체가 한 트랜잭션이라
--   중간에 실패하면 아무것도 저장되지 않습니다.
--   - p.id 가 없으면 새 교육, 있으면 수정
--   - 차수는 목록 순서대로 1차, 2차 ... 로 번호를 매깁니다
--   - 목록에서 빠진 기존 차수는 삭제합니다 (관리자만 가능)
--   - 업체·연수원·강사는 이름으로 받아, 같은 이름이 있으면 연결하고 없으면 새로 만듭니다
--   - 새 차수에는 교육 유형의 체크리스트 템플릿으로 업무를 만듭니다 (PRD 4장 자동 처리 규칙)
--   - 정산기한은 종료일 + 30일로 맞춥니다
--   security invoker: 호출한 사용자의 RLS 권한으로 실행됩니다.
-- ============================================================

create or replace function public.save_program(p jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_type uuid := (p ->> 'training_type_id')::uuid;
  s jsonb;
  v_sid uuid;
  v_vendor uuid;
  v_center uuid;
  v_instructor uuid;
  v_name text;
  v_start date;
  v_end date;
  keep uuid[] := '{}';
  idx integer := 0;
begin
  if auth.uid() is null then
    raise exception '로그인이 필요합니다.';
  end if;

  if v_id is null then
    insert into programs (year, name, training_type_id, category, purpose, target_criteria, is_mandatory)
    values (
      (p ->> 'year')::integer,
      trim(p ->> 'name'),
      v_type,
      nullif(trim(p ->> 'category'), ''),
      nullif(trim(p ->> 'purpose'), ''),
      nullif(trim(p ->> 'target_criteria'), ''),
      coalesce((p ->> 'is_mandatory')::boolean, false)
    )
    returning id into v_id;
  else
    update programs set
      year = (p ->> 'year')::integer,
      name = trim(p ->> 'name'),
      training_type_id = v_type,
      category = nullif(trim(p ->> 'category'), ''),
      purpose = nullif(trim(p ->> 'purpose'), ''),
      target_criteria = nullif(trim(p ->> 'target_criteria'), ''),
      is_mandatory = coalesce((p ->> 'is_mandatory')::boolean, false)
    where id = v_id;
    if not found then
      raise exception '수정할 교육을 찾을 수 없습니다. 화면을 새로고침해주세요.';
    end if;
  end if;

  for s in select value from jsonb_array_elements(coalesce(p -> 'sessions', '[]'::jsonb))
  loop
    idx := idx + 1;
    v_start := (s ->> 'start_date')::date;
    v_end := (s ->> 'end_date')::date;
    if v_end < v_start then
      raise exception '%차의 종료일이 시작일보다 빠릅니다.', idx;
    end if;

    -- 업체
    v_name := nullif(trim(s ->> 'vendor_name'), '');
    v_vendor := null;
    if v_name is not null then
      select id into v_vendor from vendors where company_name = v_name order by created_at limit 1;
      if v_vendor is null then
        insert into vendors (company_name) values (v_name) returning id into v_vendor;
      end if;
    end if;

    -- 연수원
    v_name := nullif(trim(s ->> 'center_name'), '');
    v_center := null;
    if v_name is not null then
      select id into v_center from training_centers where name = v_name order by created_at limit 1;
      if v_center is null then
        insert into training_centers (name) values (v_name) returning id into v_center;
      end if;
    end if;

    -- 강사 (새로 만들 때 이 차수의 업체를 소속으로 연결)
    v_name := nullif(trim(s ->> 'instructor_name'), '');
    v_instructor := null;
    if v_name is not null then
      select id into v_instructor from instructors where name = v_name order by created_at limit 1;
      if v_instructor is null then
        insert into instructors (name, vendor_id) values (v_name, v_vendor) returning id into v_instructor;
      end if;
    end if;

    v_sid := nullif(s ->> 'id', '')::uuid;
    if v_sid is null then
      insert into sessions (
        program_id, session_no, start_date, end_date, location, owner_id,
        vendor_id, training_center_id, instructor_id, phase, budget, settlement_due
      )
      values (
        v_id, idx, v_start, v_end,
        nullif(trim(s ->> 'location'), ''),
        nullif(s ->> 'owner_id', '')::uuid,
        v_vendor, v_center, v_instructor,
        coalesce(nullif(s ->> 'phase', ''), '기획'),
        coalesce(nullif(s ->> 'budget', '')::numeric, 0),
        v_end + 30
      )
      returning id into v_sid;

      insert into tasks (session_id, phase, title, assignee_id, due_date)
      select
        v_sid, ct.phase, ct.task_name, nullif(s ->> 'owner_id', '')::uuid,
        case ct.base_date when '종료일' then v_end else v_start end + ct.offset_days
      from checklist_templates ct
      where ct.training_type_id = v_type
      order by ct.sort_order;
    else
      update sessions set
        session_no = idx,
        start_date = v_start,
        end_date = v_end,
        location = nullif(trim(s ->> 'location'), ''),
        owner_id = nullif(s ->> 'owner_id', '')::uuid,
        vendor_id = v_vendor,
        training_center_id = v_center,
        instructor_id = v_instructor,
        phase = coalesce(nullif(s ->> 'phase', ''), phase),
        budget = coalesce(nullif(s ->> 'budget', '')::numeric, 0),
        settlement_due = v_end + 30
      where id = v_sid and program_id = v_id;
      if not found then
        raise exception '%차 정보를 찾을 수 없습니다. 화면을 새로고침해주세요.', idx;
      end if;
    end if;

    keep := keep || v_sid;
  end loop;

  -- 목록에서 빠진 기존 차수 삭제 (업무·교육생·파일도 함께 삭제되므로 관리자만)
  if exists (select 1 from sessions where program_id = v_id and not (id = any (keep))) then
    if not public.is_admin() then
      raise exception '차수 삭제는 관리자만 할 수 있습니다.';
    end if;
    delete from sessions where program_id = v_id and not (id = any (keep));
  end if;

  return v_id;
end;
$$;

revoke all on function public.save_program(jsonb) from public, anon;
grant execute on function public.save_program(jsonb) to authenticated;
