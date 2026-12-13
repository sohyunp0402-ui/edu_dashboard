-- ============================================================
-- 교육 결과·회고 기록 (교육 수정 화면의 '교육 결과·회고' 섹션)
-- 006 다음에 SQL Editor에서 전체를 한 번 실행하세요. 여러 번 실행해도 안전합니다.
--
-- programs.review (jsonb) 에 아래 항목을 저장합니다. 항목이 늘어나도 SQL을 다시 실행할 필요가 없습니다.
--   satisfaction(전체 만족도, 5점 만점) · respondents(응답 인원) · survey_summary(만족도 조사 결과)
--   content(강의 내용) · instructor_review(강사 평가) · feedback(교육생 후기)
--   issues(특이사항) · next_actions(다음 교육 반영 사항) · memo(기타 메모)
-- 권한은 programs 테이블의 기존 RLS(로그인 사용자 조회·수정)를 그대로 따릅니다.
-- ============================================================

alter table public.programs
  add column if not exists review jsonb not null default '{}'::jsonb;

-- API가 새 컬럼을 바로 인식하도록 갱신
notify pgrst, 'reload schema';
