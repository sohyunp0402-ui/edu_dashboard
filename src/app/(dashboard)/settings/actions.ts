"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";

export type InviteState = { error?: string; success?: string };

export async function inviteUser(
  _prevState: InviteState,
  formData: FormData
): Promise<InviteState> {
  const currentUser = await getCurrentUser();
  if (!currentUser || currentUser.role !== "관리자") {
    return { error: "관리자만 담당자를 초대할 수 있습니다." };
  }

  const name = (formData.get("name") as string)?.trim();
  const email = (formData.get("email") as string)?.trim();
  const role = formData.get("role") as string;

  if (!name || !email || (role !== "관리자" && role !== "담당자")) {
    return { error: "이름, 이메일, 역할을 모두 입력해주세요." };
  }

  if (!process.env.SUPABASE_SECRET_KEY) {
    return { error: ".env.local에 SUPABASE_SECRET_KEY를 설정해야 담당자를 초대할 수 있습니다." };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${siteUrl}/auth/callback`,
  });

  if (error || !data.user) {
    return {
      error: `초대 메일 발송에 실패했습니다: ${error?.message ?? "알 수 없는 오류"}`,
    };
  }

  const supabase = await createClient();
  const { error: insertError } = await supabase.from("users").insert({
    id: data.user.id,
    name,
    email,
    role,
  });

  if (insertError) {
    return { error: `사용자 등록에 실패했습니다: ${insertError.message}` };
  }

  revalidatePath("/settings");
  return { success: `${email} 으로 초대 메일을 보냈습니다.` };
}
