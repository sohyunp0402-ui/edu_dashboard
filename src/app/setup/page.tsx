export default function SetupPage() {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <div className="w-full max-w-xl space-y-5 rounded-lg border p-6">
        <h1 className="text-xl font-semibold">Supabase 연결 방법</h1>
        <p className="text-sm text-muted-foreground">
          미리보기는 Supabase 없이 사용할 수 있습니다. 실제 로그인과 데이터 저장을 사용하려면 프로젝트 폴더에
          <code className="mx-1">.env.local</code>파일을 만들고 Supabase 프로젝트의
          URL과 Publishable key를 입력해 주세요.
        </p>
        <pre className="overflow-x-auto rounded-md bg-muted p-4 text-sm"><code>{`NEXT_PUBLIC_SUPABASE_URL=https://프로젝트주소.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...`}</code></pre>
        <p className="text-sm text-muted-foreground">
          값은 Supabase 대시보드의 Project Settings → API Keys에서 확인할 수 있습니다.
          파일을 저장한 뒤 실행 창을 닫고 Run.bat을 다시 실행해 주세요.
        </p>
      </div>
    </main>
  );
}
