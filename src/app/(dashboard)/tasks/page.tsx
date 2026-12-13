import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { isDemoMode } from "@/lib/demo";
import { MIN_YEAR, currentYear, isSelectableYear, maxYear } from "@/lib/schedule";
import { demoBoard, demoBoardList, loadBoardList, loadBoardTasks, type BoardProgram } from "@/lib/task-board";
import { TASK_STATUSES } from "@/lib/task-status";
import { dateRange, sessionLabel } from "@/lib/calendar-utils";
import { KanbanBoard } from "./kanban-board";

const arrowClass = "border-input hover:bg-muted inline-flex size-8 items-center justify-center rounded-lg border";
const arrowDisabledClass =
  "border-input text-muted-foreground/40 inline-flex size-8 items-center justify-center rounded-lg border";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  const params = await searchParams;
  const thisYear = currentYear();
  const requested = Number(first(params.year));
  const year = isSelectableYear(requested) ? requested : thisYear;
  const demoMode = isDemoMode();

  const list = demoMode ? demoBoardList(year) : await loadBoardList(year);
  const programs = list.ok ? list.programs : [];
  const selected = programs.find((p) => p.id === first(params.program)) ?? null;
  const board = selected
    ? demoMode
      ? demoBoard(selected)
      : await loadBoardTasks(selected.sessions.map((s) => s.id))
    : null;

  const yearHref = (y: number) => `/tasks?year=${y}`;

  return (
    <div className="flex h-full flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">업무 보드</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          교육을 고르면 담당자별 업무가 진행 전 · 진행 중 · 완료 칸으로 나옵니다. 카드를 옆 칸으로 옮기며 진행하세요.
        </p>
      </div>

      {!list.ok ? (
        <Notice>
          {list.reason === "migration"
            ? "연간 일정 DB 설정이 아직 끝나지 않았습니다. supabase/sql 폴더의 SQL을 순서대로 실행해주세요."
            : `교육 목록을 불러오지 못했습니다: ${list.message}`}
        </Notice>
      ) : (
        <>
          {!list.ready && (
            <Notice>
              DB에 업무 상태 기능이 아직 없습니다. Supabase SQL Editor에서{" "}
              <code className="bg-muted rounded px-1">supabase/sql/010_task_board.sql</code> 을 실행해주세요.
            </Notice>
          )}

          <section className="space-y-2">
            <div className="flex items-center gap-2">
              {year > MIN_YEAR ? (
                <Link href={yearHref(year - 1)} className={arrowClass} aria-label="이전 연도">
                  <ChevronLeft className="size-4" />
                </Link>
              ) : (
                <span className={arrowDisabledClass}>
                  <ChevronLeft className="size-4" />
                </span>
              )}
              <h2 className="text-lg font-semibold">{year}년 교육</h2>
              {year < maxYear() ? (
                <Link href={yearHref(year + 1)} className={arrowClass} aria-label="다음 연도">
                  <ChevronRight className="size-4" />
                </Link>
              ) : (
                <span className={arrowDisabledClass}>
                  <ChevronRight className="size-4" />
                </span>
              )}
              <span className="text-muted-foreground text-sm">· {programs.length}개</span>
              {year !== thisYear && (
                <Link href={yearHref(thisYear)} className="text-muted-foreground ml-1 text-xs underline">
                  올해로
                </Link>
              )}
            </div>
            <ProgramList programs={programs} year={year} selectedId={selected?.id ?? null} />
          </section>

          {selected && board && (
            <section className="space-y-3">
              {!board.ok ? (
                <Notice>
                  {board.reason === "migration"
                    ? "DB에 업무 상태 기능이 아직 없습니다. supabase/sql/010_task_board.sql 을 실행해주세요."
                    : `업무를 불러오지 못했습니다: ${board.message}`}
                </Notice>
              ) : (
                <KanbanBoard
                  key={selected.id}
                  program={{
                    id: selected.id,
                    name: selected.name,
                    typeColor: selected.typeColor,
                    sessions: selected.sessions.map((s) => ({
                      id: s.id,
                      label: sessionLabel(s.sessionNo, selected.sessions.length),
                      range: dateRange(s),
                    })),
                  }}
                  initialTasks={board.tasks}
                  users={board.users}
                />
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function ProgramList({ programs, year, selectedId }: { programs: BoardProgram[]; year: number; selectedId: string | null }) {
  if (programs.length === 0) {
    return (
      <div className="text-muted-foreground rounded-lg border border-dashed py-10 text-center text-sm">
        {year}년 연간 일정에 등록된 교육이 없습니다.{" "}
        <Link href={`/schedule?year=${year}`} className="underline">
          연간 일정으로 가기
        </Link>
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="text-muted-foreground bg-muted/40 grid grid-cols-[minmax(0,2fr)_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1.6fr)] gap-3 border-b px-4 py-2 text-xs font-medium">
        <span>교육명</span>
        <span>일정</span>
        <span>담당자</span>
        <span>업무 진행</span>
      </div>
      <ul className="max-h-80 overflow-y-auto">
        {programs.map((p) => {
          const total = TASK_STATUSES.reduce((n, k) => n + p.counts[k], 0);
          const done = p.counts["완료"];
          const doing = p.counts["진행 중"];
          const active = p.id === selectedId;
          const owners = Array.from(new Set(p.sessions.map((s) => s.ownerName).filter(Boolean)));
          return (
            <li key={p.id} className="border-b last:border-b-0">
              <Link
                href={active ? `/tasks?year=${year}` : `/tasks?year=${year}&program=${p.id}`}
                scroll={false}
                aria-current={active ? "true" : undefined}
                className={`grid grid-cols-[minmax(0,2fr)_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1.6fr)] items-center gap-3 px-4 py-2.5 text-sm ${
                  active ? "bg-primary/5 ring-primary ring-1 ring-inset" : "hover:bg-muted/50"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2 font-medium">
                  <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: p.typeColor }} />
                  <span className="truncate">{p.name}</span>
                </span>
                <span className="text-muted-foreground truncate text-xs">
                  {p.sessions.length === 0
                    ? "일정 없음"
                    : p.sessions.map((s) => `${sessionLabel(s.sessionNo, p.sessions.length)} ${dateRange(s)}`.trim()).join(", ")}
                </span>
                <span className="text-muted-foreground truncate text-xs">{owners.join(", ") || "미지정"}</span>
                <span className="flex items-center gap-2">
                  <span className="bg-muted relative h-1.5 flex-1 overflow-hidden rounded-full">
                    <span
                      className="absolute inset-y-0 left-0 bg-emerald-500"
                      style={{ width: total ? `${(done / total) * 100}%` : 0 }}
                    />
                    <span
                      className="absolute inset-y-0 bg-blue-400"
                      style={{ left: total ? `${(done / total) * 100}%` : 0, width: total ? `${(doing / total) * 100}%` : 0 }}
                    />
                  </span>
                  <span className="text-muted-foreground w-20 shrink-0 text-right text-xs tabular-nums">
                    {total ? `완료 ${done}/${total}` : "업무 없음"}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
      {children}
    </div>
  );
}
