-- 기존 Supabase 프로젝트에 1회 실행합니다.
-- 담당자는 자신의 사용자 정보만 읽고, 관리자는 전체 목록을 읽습니다.

drop policy if exists "authenticated_select" on public.users;
drop policy if exists "self_or_admin_select_users" on public.users;

create policy "self_or_admin_select_users" on public.users
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
