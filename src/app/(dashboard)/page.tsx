import { isDemoMode } from "@/lib/demo";
import { addMonths, monthEnd, monthStart, parseYm, todaySeoul, ymOf, type YearMonth } from "@/lib/calendar-utils";
import { demoCalendar, demoEvents, loadCalendar, loadEvents, type CalendarLoadResult, type EventsLoadResult } from "@/lib/training/calendar";
import { getCurrentUser } from "@/lib/auth";
import { MonthCalendars } from "@/components/home/month-calendars";
import { GanttChart } from "@/components/home/gantt-chart";
import { MonthWatcher } from "@/components/home/month-watcher";

/** 외부 일정 (월간 달력 전용) */
async function loadMonthEvents(today: string, from: string, to: string): Promise<EventsLoadResult> {
  if (isDemoMode()) return { ready: true, events: demoEvents(today, from, to) };
  const user = await getCurrentUser();
  return loadEvents(from, to, user ? { id: user.id, isAdmin: user.role === "관리자" } : null);
}

async function load(today: string, from: YearMonth, to: YearMonth): Promise<CalendarLoadResult> {
  const a = monthStart(from);
  const b = monthEnd(to);
  if (isDemoMode()) return { ok: true, programs: demoCalendar(today, a, b) };
  return loadCalendar(a, b);
}

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const today = todaySeoul();
  const center = ymOf(today);

  // 간트 차트 시작 달: ?g=YYYY-MM (기본: 전월)
  const defaultStart = addMonths(center, -1);
  const ganttStart = parseYm(Array.isArray(params.g) ? params.g[0] : params.g) ?? defaultStart;
  const isDefault = ganttStart.y === defaultStart.y && ganttStart.m === defaultStart.m;

  const monthFrom = monthStart(addMonths(center, -1));
  const monthTo = monthEnd(addMonths(center, 1));
  const [monthly, gantt, events] = await Promise.all([
    load(today, addMonths(center, -1), addMonths(center, 1)),
    load(today, ganttStart, addMonths(ganttStart, 3)),
    loadMonthEvents(today, monthFrom, monthTo),
  ]);

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <MonthWatcher today={today} />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">홈</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          팀 일정과 교육 일정을 한눈에 확인합니다. 일정에 마우스를 올리면 상세 정보가, 누르면 수정 화면이 열립니다.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="font-medium">월간 달력</h2>
        {monthly.ok ? (
          <>
            <MonthCalendars
              center={center}
              today={today}
              programs={monthly.programs}
              events={events.events}
              eventsReady={events.ready}
            />
            {events.error && <LoadError message={`외부 일정 — ${events.error}`} />}
          </>
        ) : (
          <LoadError message={monthly.message} />
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">교육과정별 주간 일정</h2>
        {gantt.ok ? (
          <GanttChart start={ganttStart} today={today} programs={gantt.programs} isDefault={isDefault} />
        ) : (
          <LoadError message={gantt.message} />
        )}
      </section>
    </div>
  );
}

function LoadError({ message }: { message: string }) {
  return (
    <p className="text-destructive rounded-lg border border-red-200 p-4 text-sm dark:border-red-900">
      일정을 불러오지 못했습니다: {message}
    </p>
  );
}
