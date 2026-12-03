"use client";

import { useActionState } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setPassword, type SetPasswordState } from "./actions";

const initialState: SetPasswordState = {};

export default function SetPasswordPage() {
  const [state, formAction, pending] = useActionState(
    setPassword,
    initialState
  );

  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <KeyRound className="size-8" />
          <h1 className="text-xl font-semibold">비밀번호 설정</h1>
          <p className="text-muted-foreground text-sm">
            처음 로그인하시는군요. 앞으로 사용할 비밀번호를 설정해주세요.
          </p>
        </div>

        <form action={formAction} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="password" className="text-sm font-medium">
              새 비밀번호
            </label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="confirm" className="text-sm font-medium">
              새 비밀번호 확인
            </label>
            <Input
              id="confirm"
              name="confirm"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </div>

          {state.error && (
            <p className="text-destructive text-sm">{state.error}</p>
          )}

          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "설정 중..." : "비밀번호 설정하고 시작하기"}
          </Button>
        </form>
      </div>
    </div>
  );
}
