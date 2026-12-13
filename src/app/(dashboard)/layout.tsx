import { AppSidebar } from "@/components/app-sidebar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";
import { APP_NAME } from "@/lib/parts";
import { signOut } from "./actions";
import { HeaderTitle } from "./header-title";

export default async function DashboardLayout({
  children,
}: LayoutProps<"/">) {
  const demoMode = isDemoMode();
  const currentUser = demoMode
    ? { name: "미리보기", role: "담당자" as const }
    : await getCurrentUser();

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
      <AppSidebar isAdmin={currentUser.role === "관리자"} />
      <SidebarInset className="min-w-0">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-5" />
          <HeaderTitle appName={APP_NAME} />
          {demoMode && (
            <span className="text-muted-foreground text-xs">
              미리보기 · 데이터 저장 안 됨
            </span>
          )}
          <span className="text-sm">
            {currentUser.name}
            <span className="text-muted-foreground ml-1">
              ({currentUser.role})
            </span>
          </span>
          {!demoMode && (
            <form action={signOut}>
              <Button type="submit" variant="ghost" size="sm">
                로그아웃
              </Button>
            </form>
          )}
        </header>
        <main className="flex-1 p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
