-- ============================================================
-- 엑셀 일괄 업로드용 함수
-- 005_program_form.sql 다음에 SQL Editor에서 전체를 한 번 실행하세요.
-- 여러 번 실행해도 안전합니다 (create or replace).
--
-- import_programs(p jsonb)
--   save_program 과 같은 형식의 교육 목록(배열)을 한 번에 등록합니다.
--   - 함수 전체가 한 트랜잭션이라, 한 건이라도 실패하면 아무것도 저장되지 않습니다.
--   - 같은 연도에 교육명(공백 무시)과 유형이 같은 교육이 이미 있으면 건너뜁니다
--     (같은 파일을 두 번 올려도 중복 등록되지 않음).
--   - 반환: 등록한 교육 수, 차수 수, 건너뛴 교육 수
-- ============================================================

create or replace function public.import_programs(p jsonb)
returns table (imported_programs integer, imported_sessions integer, skipped_programs integer)
language plpgsql
security invoker
set search_path = public
as $$
declare
  item jsonb;
  n_programs integer := 0;
  n_sessions integer := 0;
  n_skipped integer := 0;
begin
  if auth.uid() is null then
    raise exception '로그인이 필요합니다.';
  end if;
  if jsonb_typeof(p) <> 'array' then
    raise exception '업로드 형식이 올바르지 않습니다.';
  end if;

  for item in select value from jsonb_array_elements(p)
  loop
    if exists (
      select 1 from programs x
      where x.year = (item ->> 'year')::integer
        and x.training_type_id = (item ->> 'training_type_id')::uuid
        and lower(regexp_replace(x.name, '\s', '', 'g')) = lower(regexp_replace(item ->> 'name', '\s', '', 'g'))
    ) then
      n_skipped := n_skipped + 1;
      continue;
    end if;

    -- 새 교육으로만 등록 (id 가 들어와도 무시)
    perform public.save_program(item - 'id');
    n_programs := n_programs + 1;
    n_sessions := n_sessions + jsonb_array_length(coalesce(item -> 'sessions', '[]'::jsonb));
  end loop;

  return query select n_programs, n_sessions, n_skipped;
end;
$$;

revoke all on function public.import_programs(jsonb) from public, anon;
grant execute on function public.import_programs(jsonb) to authenticated;
