"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createBrowserClient } from "@supabase/ssr";

export default function AuthCallbackPage() {
  const started = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function finishSignIn() {
      const url = new URL(window.location.href);
      const fragment = new URLSearchParams(url.hash.slice(1));
      const accessToken = fragment.get("access_token");
      const refreshToken = fragment.get("refresh_token");
      const tokenHash = url.searchParams.get("token_hash");
      const code = url.searchParams.get("code");
      const type = url.searchParams.get("type");

      if (fragment.has("error") || (!accessToken && !tokenHash && !code)) {
        setErrorMessage("초대 링크가 만료되었거나 올바르지 않습니다. 로그인 화면에서 비밀번호 설정 메일을 다시 받아주세요.");
        return;
      }

      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { isSingleton: false, auth: { detectSessionInUrl: false } }
      );

      let error;
      if (accessToken && refreshToken) {
        ({ error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        }));
      } else if (tokenHash && (type === "invite" || type === "recovery")) {
        ({ error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type }));
      } else if (code) {
        ({ error } = await supabase.auth.exchangeCodeForSession(code));
      } else {
        setErrorMessage("초대 링크 형식을 확인할 수 없습니다. 로그인 화면에서 비밀번호 설정 메일을 다시 받아주세요.");
        return;
      }

      if (error) {
        setErrorMessage("초대 링크를 처리하지 못했습니다. 링크가 만료되었다면 비밀번호 설정 메일을 다시 받아주세요.");
        return;
      }

      window.history.replaceState(null, "", url.pathname);
      window.location.replace("/auth/set-password");
    }

    void finishSignIn().catch(() => {
      setErrorMessage("Supabase에 연결할 수 없습니다. 인터넷 연결을 확인하고 다시 시도해주세요.");
    });
  }, []);

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      {errorMessage ? (
        <>
          <p className="text-destructive text-sm">{errorMessage}</p>
          <Link className="text-sm underline" href="/login">로그인 화면으로</Link>
        </>
      ) : (
        <p className="text-muted-foreground text-sm">초대 링크를 확인하고 있습니다...</p>
      )}
    </div>
  );
}
