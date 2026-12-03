"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/auth";

export type InviteState = { error?: string; success?: string; inviteLink?: string };
export type RemoveUserState = { error?: string };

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
  const delivery = formData.get("delivery");

  if (!name || !email || (role !== "관리자" && role !== "담당자") || (delivery !== "email" && delivery !== "link")) {
    return { error: "이름, 이메일, 역할을 모두 입력해주세요." };
  }

  if (!process.env.SUPABASE_SECRET_KEY) {
    return { error: ".env.local에 SUPABASE_SECRET_KEY를 설정해야 담당자를 초대할 수 있습니다." };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const admin = createAdminClient();
  let userId: string;
  let inviteLink: string | undefined;

  if (delivery === "link") {
    const { data, error } = await admin.auth.admin.generateLink({
      type: "invite",
      email,
      options: { redirectTo: `${siteUrl}/auth/callback` },
    });
    if (error || !data.user || !data.properties?.action_link) {
      return { error: `초대 링크를 만들지 못했습니다: ${error?.message ?? "알 수 없는 오류"}` };
    }
    userId = data.user.id;
    inviteLink = data.properties.action_link;
  } else {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${siteUrl}/auth/callback`,
    });
    if (error || !data.user) {
      if (error?.code === "over_email_send_rate_limit" || error?.status === 429) {
        return { error: "Supabase 기본 메일은 프로젝트 전체에서 시간당 2통까지 보낼 수 있습니다. 잠시 후 다시 시도하거나 '초대 링크 만들기'를 이용해주세요." };
      }
      return { error: `초대 메일 발송에 실패했습니다: ${error?.message ?? "알 수 없는 오류"}` };
    }
    userId = data.user.id;
  }

  const { data: existingUser, error: lookupError } = await admin
    .from("users")
    .select("id")
    .eq("id", userId)
    .maybeSingle();
  if (lookupError) {
    return { error: "사용자 정보를 확인하지 못했습니다. 다시 시도해주세요." };
  }

  if (!existingUser) {
    const { error: insertError } = await admin.from("users").insert({
      id: userId,
      name,
      email,
      role,
    });
    if (insertError) {
      return { error: `사용자 등록에 실패했습니다: ${insertError.message}` };
    }
  }

  revalidatePath("/settings");
  return delivery === "link"
    ? { success: `${email}의 초대 링크를 만들었습니다. 해당 사람에게만 전달해주세요.`, inviteLink }
    : { success: `${email} 으로 초대 메일을 보냈습니다.` };
}

export async function removeUser(
  _prevState: RemoveUserState,
  formData: FormData
): Promise<RemoveUserState> {
  const currentUser = await getCurrentUser();
  if (!currentUser || currentUser.role !== "관리자") {
    return { error: "관리자만 사용자를 제거할 수 있습니다." };
  }

  const userId = formData.get("userId");
  if (typeof userId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
    return { error: "사용자 정보가 올바르지 않습니다." };
  }
  if (userId === currentUser.id) {
    return { error: "자기 계정은 제거할 수 없습니다." };
  }
  if (!process.env.SUPABASE_SECRET_KEY) {
    return { error: "SUPABASE_SECRET_KEY가 설정되어 있지 않습니다." };
  }

  const admin = createAdminClient();
  const { data: target, error: lookupError } = await admin
    .from("users")
    .select("id, role")
    .eq("id", userId)
    .single();
  if (lookupError || !target) {
    return { error: "사용자를 찾을 수 없습니다. 화면을 새로고침해 주세요." };
  }

  if (target.role === "관리자") {
    const { count, error: countError } = await admin
      .from("users")
      .select("id", { count: "exact", head: true })
      .eq("role", "관리자");
    if (countError || count === null) {
      return { error: "관리자 수를 확인할 수 없습니다. 다시 시도해주세요." };
    }
    if (count <= 1) {
      return { error: "마지막 관리자는 제거할 수 없습니다." };
    }
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error("사용자 제거 실패", { code: error.code, status: error.status, message: error.message });
    return {
      error: "사용자를 제거하지 못했습니다. 해당 사용자의 교육·업무 배정이나 파일 소유권을 먼저 정리한 뒤 다시 시도해주세요.",
    };
  }

  revalidatePath("/settings");
  return {};
}
