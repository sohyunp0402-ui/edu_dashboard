import { AppSidebar } from "@/components/app-sidebar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { signOut } from "./actions";

export default async function DashboardLayout({
  children,
}: LayoutProps<"/">) {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-muted-foreground text-sm">
          로그인은 되었지만 담당자 정보가 등록되어 있지 않습니다.
          <br />
          관리자에게 계정 등록을 요청해주세요.
        </p>
        <form action={signOut}>
          <Button type="submit" variant="outline">
            로그아웃
          </Button>
        </form>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-5" />
          <span className="text-sm text-muted-foreground flex-1">
            인사지원팀 교육 대시보드
          </span>
          <span className="text-sm">
            {currentUser.name}
            <span className="text-muted-foreground ml-1">
              ({currentUser.role})
            </span>
          </span>
          <form action={signOut}>
            <Button type="submit" variant="ghost" size="sm">
              로그아웃
            </Button>
          </form>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
