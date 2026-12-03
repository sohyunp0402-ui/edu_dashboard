import { createClient } from "@supabase/supabase-js";

/**
 * 서버에서만 사용하는 관리자 클라이언트 (secret key 사용).
 * 담당자 초대(auth.admin.inviteUserByEmail) 같은 관리자 전용 작업에만 사용하고,
 * 절대 클라이언트 컴포넌트나 브라우저로 노출하지 않는다.
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
