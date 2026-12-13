import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, Plus, Upload } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { isDemoMode } from "@/lib/demo";
import { getCurrentUser } from "@/lib/auth";
import {
  MIN_YEAR,
  currentYear,
  demoSchedule,
  isSelectableYear,
  loadSchedule,
  maxYear,
} from "@/lib/training/schedule";
import { ScheduleView } from "./schedule-view";

const arrowClass =
  "border-input hover:bg-muted inline-flex size-8 items-center justify-center rounded-lg border";
const arrowDisabledClass =
  "border-input text-muted-foreground/40 inline-flex size-8 items-center justify-center rounded-lg border";

export default async function SchedulePage({ searchParams }: PageProps<"/training/schedule">) {
  const params = await searchParams;
  const thisYear = currentYear();
  const requested = Number(Array.isArray(params.year) ? params.year[0] : params.year);
  const year = isSelectableYear(requested) ? requested : thisYear;
  const prevYear = year - 1;
  const canPrev = year > MIN_YEAR;
  const canNext = year < maxYear();

  const demoMode = isDemoMode();
  const [result, user] = demoMode
    ? [{ ok: true as const, data: demoSchedule() }, null]
    : await Promise.all([loadSchedule([prevYear, year]), getCurrentUser()]);

  return (
    <div className="flex h-full flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">연간 일정</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {year}년 교육 계획을 {prevYear}년 실적과 나란히 비교합니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
        <a href="/training/schedule/import/template" download className={buttonVariants({ variant: "outline" })}>
          <Download />
          양식 다운로드
        </a>
        <Link href={`/training/schedule/import?year=${year}`} className={buttonVariants({ variant: "outline" })}>
          <Upload />
          엑셀 업로드
        </Link>
        <Link href={`/training/programs/new?year=${year}`} className={buttonVariants()}>
          <Plus />
          교육 등록
        </Link>
        <nav aria-label="연도 선택" className="flex items-center gap-2">
          {year !== thisYear && (
            <Link
              href={`/training/schedule?year=${thisYear}`}
              className="text-muted-foreground hover:text-foreground mr-1 text-sm underline-offset-4 hover:underline"
            >
              올해로
            </Link>
          )}
          {canPrev ? (
            <Link href={`/training/schedule?year=${year - 1}`} aria-label={`${year - 1}년으로`} className={arrowClass}>
              <ChevronLeft className="size-4" />
            </Link>
          ) : (
            <span aria-hidden className={arrowDisabledClass}>
              <ChevronLeft className="size-4" />
            </span>
          )}
          <span className="min-w-24 text-center text-lg font-semibold whitespace-nowrap tabular-nums" aria-live="polite">
            {year}년
            {year === thisYear && <span className="text-muted-foreground ml-1 text-xs font-normal">올해</span>}
          </span>
          {canNext ? (
            <Link href={`/training/schedule?year=${year + 1}`} aria-label={`${year + 1}년으로`} className={arrowClass}>
              <ChevronRight className="size-4" />
            </Link>
          ) : (
            <span aria-hidden className={arrowDisabledClass}>
              <ChevronRight className="size-4" />
            </span>
          )}
        </nav>
        </div>
      </div>

      {result.ok ? (
        <ScheduleView
          key={year}
          year={year}
          data={{
            types: result.data.types,
            programs: result.data.programs.filter((p) => p.year === year || p.year === prevYear),
          }}
          demoMode={demoMode}
          isAdmin={user?.role === "관리자"}
        />
      ) : result.reason === "migration" ? (
        <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm dark:bg-amber-950/30">
          <p className="font-medium">DB에 연간 일정용 항목이 아직 없습니다.</p>
          <p>
            Supabase 대시보드의 <b>SQL Editor</b>에서{" "}
            <code className="bg-muted rounded px-1">supabase/sql/004_annual_schedule.sql</code> 전체를
            한 번 실행한 뒤 이 화면을 새로고침해주세요.
          </p>
          <p className="text-muted-foreground text-xs">오류 내용: {result.message}</p>
        </div>
      ) : (
        <div className="text-destructive rounded-lg border p-4 text-sm">
          연간 일정을 불러오지 못했습니다: {result.message}
        </div>
      )}
    </div>
  );
}
