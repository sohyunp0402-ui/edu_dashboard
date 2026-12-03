"use client";

import { useActionState, useEffect } from "react";
import { GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  requestPasswordReset,
  signIn,
  type LoginState,
  type ResetPasswordState,
} from "./actions";

const initialState: LoginState = {};
const initialResetState: ResetPasswordState = {};

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(signIn, initialState);
  const [resetState, resetAction, resetPending] = useActionState(
    requestPasswordReset,
    initialResetState
  );

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    if (fragment.has("access_token") || fragment.has("error")) {
      window.location.replace(`/auth/callback${window.location.hash}`);
    }
  }, []);

  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <GraduationCap className="size-8" />
          <h1 className="text-xl font-semibold">교육 대시보드</h1>
          <p className="text-muted-foreground text-sm">
            관리자에게 초대받은 이메일로 로그인해주세요.
          </p>
        </div>

        <form action={formAction} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium">
              이메일
            </label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="password" className="text-sm font-medium">
              비밀번호
            </label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>

          {state.error && (
            <p className="text-destructive text-sm">{state.error}</p>
          )}

          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "로그인 중..." : "로그인"}
          </Button>
        </form>

        <p className="text-muted-foreground text-center text-xs">
          초대 이메일을 받으셨다면, 메일의 링크를 먼저 눌러 비밀번호를
          설정해주세요.
        </p>

        <form action={resetAction} className="space-y-3 border-t pt-5">
          <label htmlFor="resetEmail" className="block text-sm font-medium">
            초대 링크를 눌렀는데 비밀번호를 설정하지 못했나요?
          </label>
          <Input
            id="resetEmail"
            name="resetEmail"
            type="email"
            autoComplete="email"
            placeholder="초대받은 이메일"
            required
          />
          {resetState.error && <p className="text-destructive text-sm">{resetState.error}</p>}
          {resetState.success && <p className="text-sm">{resetState.success}</p>}
          <Button type="submit" variant="outline" className="w-full" disabled={resetPending}>
            {resetPending ? "메일 보내는 중..." : "비밀번호 설정 메일 받기"}
          </Button>
        </form>
      </div>
    </div>
  );
}
