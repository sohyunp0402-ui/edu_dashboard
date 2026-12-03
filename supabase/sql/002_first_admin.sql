-- ============================================================
-- 첫 관리자 등록 (1회만 실행)
-- 아래 순서를 먼저 따라주세요.
--
-- 1) Supabase 대시보드 > Authentication > Users > Add user
--    본인 이메일로 계정을 만듭니다 ("Auto Confirm User" 체크, 비밀번호는 직접 지정).
-- 2) 아래에서 '이름'과 '이메일'을 본인 정보로 바꾼 뒤 SQL Editor에서 실행합니다.
-- ============================================================

insert into public.users (id, name, email, role)
select id, '이름을 입력하세요', email, '관리자'
from auth.users
where email = 'your-email@example.com';
