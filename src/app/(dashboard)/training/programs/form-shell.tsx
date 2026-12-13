import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { LoadError } from "@/lib/training/programs";

export function FormShell({
  title,
  backYear,
  children,
}: {
  title: string;
  backYear: number;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div>
        <Link
          href={`/training/schedule?year=${backYear}`}
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
        >
          <ChevronLeft className="size-4" />
          연간 일정
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{title}</h1>
      </div>
      {children}
    </div>
  );
}

export function LoadErrorNotice({ error }: { error: LoadError }) {
  if (error.reason === "migration") {
    return (
      <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm dark:bg-amber-950/30">
        <p className="font-medium">DB에 교육 등록용 항목이 아직 없습니다.</p>
        <p>
          Supabase <b>SQL Editor</b>에서 <code className="bg-muted rounded px-1">004_annual_schedule.sql</code>과{" "}
          <code className="bg-muted rounded px-1">005_program_form.sql</code>을 순서대로 실행한 뒤 새로고침해주세요.
        </p>
        <p className="text-muted-foreground text-xs">오류 내용: {error.message}</p>
      </div>
    );
  }
  return (
    <div className="text-destructive rounded-lg border p-4 text-sm">
      데이터를 불러오지 못했습니다: {error.message}
    </div>
  );
}
