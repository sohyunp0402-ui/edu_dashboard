"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { inviteUser, type InviteState } from "./actions";

const initialState: InviteState = {};

export function InviteUserForm() {
  const [state, formAction, pending] = useActionState(
    inviteUser,
    initialState
  );

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <div className="space-y-1.5">
        <Label htmlFor="name">이름</Label>
        <Input id="name" name="name" required className="w-40" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="email">이메일</Label>
        <Input id="email" name="email" type="email" required className="w-64" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="role">역할</Label>
        <Select name="role" defaultValue="담당자">
          <SelectTrigger id="role" className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="담당자">담당자</SelectItem>
            <SelectItem value="관리자">관리자</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" name="delivery" value="email" disabled={pending}>
        {pending ? "초대 중..." : "이메일로 초대"}
      </Button>
      <Button type="submit" name="delivery" value="link" variant="outline" disabled={pending}>
        초대 링크 만들기
      </Button>

      {state.error && (
        <p className="text-destructive w-full text-sm">{state.error}</p>
      )}
      {state.success && (
        <p className="w-full text-sm text-green-600">{state.success}</p>
      )}
      {state.inviteLink && (
        <div className="w-full space-y-1">
          <Label htmlFor="inviteLink">초대 링크</Label>
          <Input id="inviteLink" value={state.inviteLink} readOnly onFocus={(event) => event.currentTarget.select()} />
          <p className="text-muted-foreground text-xs">이 링크를 열면 해당 계정에 접근할 수 있습니다. 초대받을 사람에게만 전달하고, 상대방 PC에서 앱이 실행 중일 때 열어주세요.</p>
        </div>
      )}
    </form>
  );
}
