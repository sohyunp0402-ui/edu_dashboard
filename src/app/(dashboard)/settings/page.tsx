import { Settings } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/demo";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InviteUserForm } from "./invite-user-form";
import { RemoveUserButton } from "./remove-user-button";

export default async function SettingsPage() {
  if (isDemoMode()) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">설정</h1>
        <p className="text-muted-foreground text-sm">
          미리보기에서는 사용자 관리와 데이터 저장을 사용할 수 없습니다.
        </p>
        <p className="text-sm">
          실제로 사용하려면 프로젝트 폴더에 Supabase 설정을 추가하세요.
          <a href="/setup" className="ml-1 underline">설정 방법 보기</a>
        </p>
      </div>
    );
  }

  const currentUser = await getCurrentUser();
  const supabase = await createClient();
  const { data: users } = await supabase
    .from("users")
    .select("id, name, email, role")
    .order("name");

  return (
    <div className="flex h-full flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">설정</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          교육 유형·체크리스트 템플릿, 문서 템플릿, 사용자 관리(관리자)를 설정합니다.
        </p>
      </div>

      <section className="space-y-4 rounded-lg border p-4">
        <div>
          <h2 className="font-medium">사용자 관리</h2>
          <p className="text-muted-foreground text-sm">
            이메일로 담당자를 초대하거나 계정을 제거합니다. 초대받은 사람은 메일의 링크로 비밀번호를 설정한 뒤 로그인할 수 있습니다.
          </p>
        </div>

        {currentUser?.role === "관리자" ? (
          <InviteUserForm />
        ) : (
          <p className="text-muted-foreground text-sm">
            담당자 초대는 관리자만 할 수 있습니다.
          </p>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>이름</TableHead>
              <TableHead>이메일</TableHead>
              <TableHead>역할</TableHead>
              {currentUser?.role === "관리자" && <TableHead className="text-right">관리</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {users?.map((user) => (
              <TableRow key={user.id}>
                <TableCell>{user.name}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>{user.role}</TableCell>
                {currentUser?.role === "관리자" && (
                  <TableCell className="text-right">
                    {user.id === currentUser.id ? (
                      <span className="text-muted-foreground text-xs">본인</span>
                    ) : (
                      <RemoveUserButton userId={user.id} name={user.name} email={user.email} />
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
            {!users?.length && (
              <TableRow>
                <TableCell colSpan={currentUser?.role === "관리자" ? 4 : 3} className="text-muted-foreground text-center">
                  등록된 담당자가 없습니다.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </section>

      <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed py-16 text-center">
        <Settings className="text-muted-foreground size-10" />
        <p className="text-muted-foreground text-sm">
          교육 유형·체크리스트 템플릿 편집은 다음 단계에서 구현됩니다.
        </p>
      </div>
    </div>
  );
}
