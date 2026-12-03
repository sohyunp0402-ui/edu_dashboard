"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error?: string };
export type ResetPasswordState = { error?: string; success?: string };

export async function signIn(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = (formData.get("email") as string)?.trim();
  const password = formData.get("password") as string;

  if (!email || !password) {
    return { error: "이메일과 비밀번호를 모두 입력해주세요." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    if (error.code === "invalid_credentials") {
      return { error: "이메일 또는 비밀번호가 올바르지 않습니다. 입력한 계정이 같은 Supabase 프로젝트에 등록되어 있는지도 확인해주세요." };
    }

    if (error.code === "email_not_confirmed") {
      return { error: "이메일 인증이 완료되지 않았습니다. 초대 메일의 링크를 먼저 열어주세요." };
    }

    if (error.status === 429) {
      return { error: "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해주세요." };
    }

    if (error.name === "AuthRetryableFetchError") {
      return { error: "Supabase에 연결할 수 없습니다. 인터넷 연결과 .env.local의 프로젝트 주소를 확인해주세요." };
    }

    console.error("Supabase 로그인 실패", { code: error.code, status: error.status, name: error.name });
    return { error: `로그인 중 오류가 발생했습니다 (${error.code ?? error.name}). 관리자에게 이 오류 코드를 알려주세요.` };
  }

  redirect("/");
}

export async function requestPasswordReset(
  _prevState: ResetPasswordState,
  formData: FormData
): Promise<ResetPasswordState> {
  const email = (formData.get("resetEmail") as string)?.trim();
  if (!email) {
    return { error: "이메일을 입력해주세요." };
  }

  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/auth/callback`,
  });

  if (error) {
    if (error.status === 429) {
      return { error: "메일 발송 횟수 제한에 걸렸습니다. 잠시 후 다시 시도해주세요." };
    }
    return { error: "비밀번호 설정 메일을 보내지 못했습니다. 잠시 후 다시 시도해주세요." };
  }

  return { success: "등록된 이메일이라면 비밀번호 설정 메일이 전송됩니다. 메일의 링크를 열어주세요." };
}
