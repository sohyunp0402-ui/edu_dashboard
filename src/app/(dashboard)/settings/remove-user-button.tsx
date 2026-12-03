"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { removeUser, type RemoveUserState } from "./actions";

const initialState: RemoveUserState = {};

export function RemoveUserButton({
  userId,
  name,
  email,
}: {
  userId: string;
  name: string;
  email: string;
}) {
  const [state, formAction, pending] = useActionState(removeUser, initialState);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(`${name} (${email}) 계정을 제거하시겠습니까? 이 계정은 더 이상 로그인할 수 없습니다.`)) {
          event.preventDefault();
        }
      }}
      className="flex flex-col items-end gap-1"
    >
      <input type="hidden" name="userId" value={userId} />
      <Button type="submit" variant="destructive" size="sm" disabled={pending}>
        {pending ? "제거 중..." : "제거"}
      </Button>
      {state.error && <p role="alert" className="text-destructive max-w-64 text-xs">{state.error}</p>}
    </form>
  );
}
