"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  addMonths,
  daysInMonth,
  iso,
  KEY_COLOR,
  nameWithSession,
  WEEKDAYS,
  type CalEvent,
  type CalProgram,
  type CalSession,
  type YearMonth,
} from "@/lib/calendar-utils";
import { useSessionTooltip } from "./session-tooltip";
import { EventDialog, type DialogTarget } from "./event-dialog";

/** 한 주에 보여줄 최대 줄 수 (넘치면 날짜칸에 '+N개 더') */
const MAX_LANES = 3;
const BAR_H = 18; // 막대 높이(px)
const BAR_GAP = 2;
const DAY_HEAD = 24; // 날짜 숫자 영역 높이(px)

type Tooltip = ReturnType<typeof useSessionTooltip>;
type Drag = { anchor: string; current: string } | null;

/** 전월·당월·익월 달력 (당월이 항상 가운데). 날짜를 클릭·드래그하면 일정 추가 */
export function MonthCalendars({
  center,
  today,
  programs,
  events,
  eventsReady,
}: {
  center: YearMonth;
  today: string;
  programs: CalProgram[];
  events: CalEvent[];
  /** 외부 일정 테이블(009)이 있는지 */
  eventsReady: boolean;
}) {
  const tooltip = useSessionTooltip();
  const months = [-1, 0, 1].map((n) => addMonths(center, n));
  const [drag, setDrag] = useState<Drag>(null);
  const [dialog, setDialog] = useState<DialogTarget | null>(null);

  // 드래그 끝 (달력 밖에서 마우스를 놓아도)
  useEffect(() => {
    if (!drag) return;
    const up = () => {
      const [start, end] = [drag.anchor, drag.current].sort();
      setDrag(null);
      setDialog({ mode: "new", start, end });
    };
    window.addEventListener("mouseup", up);
    return () => window.removeEventListener("mouseup", up);
  }, [drag]);

  const selected = drag ? ([drag.anchor, drag.current].sort() as [string, string]) : null;
  const dayHandlers = useCallback(
    (date: string) => ({
      onMouseDown: (e: React.MouseEvent) => {
        if (e.button !== 0) return;
        e.preventDefault();
        tooltip.hide();
        setDrag({ anchor: date, current: date });
      },
      onMouseEnter: () => setDrag((d) => (d ? { ...d, current: date } : d)),
    }),
    [tooltip]
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs">
          날짜를 <b>클릭</b>하거나 여러 날을 <b>드래그</b>하면 교육·외부 일정을 추가할 수 있습니다. 일정을 누르면 수정·삭제할 수 있습니다.
        </p>
        <Button size="sm" variant="outline" onClick={() => setDialog({ mode: "new", start: today, end: today })}>
          <Plus />
          일정 추가
        </Button>
      </div>
      <div className="grid gap-4 select-none xl:grid-cols-3">
        {months.map((ym, i) => (
          <MonthGrid
            key={`${ym.y}-${ym.m}`}
            ym={ym}
            isCurrent={i === 1}
            today={today}
            programs={programs}
            events={events}
            tooltip={tooltip}
            selected={selected}
            dayHandlers={dayHandlers}
            onEventClick={(event) => {
              tooltip.hide();
              setDialog({ mode: "edit", event });
            }}
          />
        ))}
      </div>
      {tooltip.node}
      {dialog && (
        <EventDialog
          key={dialog.mode === "edit" ? dialog.event.id : `${dialog.start}-${dialog.end}`}
          target={dialog}
          eventsReady={eventsReady}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

type Item =
  | { kind: "session"; key: string; p: CalProgram; s: CalSession; start: string; end: string }
  | { kind: "event"; key: string; e: CalEvent; start: string; end: string };

type Segment = Item & {
  startCol: number; // 0=일 ~ 6=토
  endCol: number;
  isStart: boolean; // 이 주에서 일정이 시작하는지 (왼쪽 둥글게)
  isEnd: boolean; // 이 주에서 일정이 끝나는지 (오른쪽 둥글게)
  lane: number;
};

/** 한 주(7칸) 안에 일정 막대 배치 — 겹치면 아래 줄로 */
function layoutWeek(week: (string | null)[], items: Item[]): Segment[] {
  const dates = week.filter((d): d is string => d !== null);
  const first = dates[0];
  const last = dates[dates.length - 1];
  const col = (date: string) => week.indexOf(date);

  const segs: Omit<Segment, "lane">[] = [];
  for (const it of items) {
    if (it.start > last || it.end < first) continue;
    const a = it.start < first ? first : it.start;
    const b = it.end > last ? last : it.end;
    segs.push({ ...it, startCol: col(a), endCol: col(b), isStart: it.start >= first, isEnd: it.end <= last });
  }
  // 먼저 시작하고 긴 일정부터 위 줄에
  segs.sort((x, y) => x.startCol - y.startCol || y.endCol - y.startCol - (x.endCol - x.startCol));

  const laneEnds: number[] = [];
  return segs.map((seg) => {
    let lane = laneEnds.findIndex((end) => end < seg.startCol);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(seg.endCol);
    } else laneEnds[lane] = seg.endCol;
    return { ...seg, lane } as Segment;
  });
}

function MonthGrid({
  ym,
  isCurrent,
  today,
  programs,
  events,
  tooltip,
  selected,
  dayHandlers,
  onEventClick,
}: {
  ym: YearMonth;
  isCurrent: boolean;
  today: string;
  programs: CalProgram[];
  events: CalEvent[];
  tooltip: Tooltip;
  selected: [string, string] | null;
  dayHandlers: (date: string) => Record<string, (e: React.MouseEvent) => void>;
  onEventClick: (e: CalEvent) => void;
}) {
  const days = daysInMonth(ym);
  const firstDow = new Date(Date.UTC(ym.y, ym.m - 1, 1)).getUTCDay();
  const cells: (string | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: days }, (_, i) => iso(ym.y, ym.m, i + 1)),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  const first = iso(ym.y, ym.m, 1);
  const last = iso(ym.y, ym.m, days);
  const items: Item[] = [
    ...programs.flatMap((p) =>
      p.sessions
        .filter((s) => s.startDate <= last && s.endDate >= first)
        .map((s) => ({ kind: "session" as const, key: `s${s.id}`, p, s, start: s.startDate, end: s.endDate }))
    ),
    ...events
      .filter((e) => e.startDate <= last && e.endDate >= first)
      .map((e) => ({ kind: "event" as const, key: `e${e.id}`, e, start: e.startDate, end: e.endDate })),
  ];
  const sessionCount = items.filter((i) => i.kind === "session").length;
  const eventCount = items.length - sessionCount;

  return (
    <section
      className={
        isCurrent
          ? "rounded-lg border border-blue-300 shadow-sm ring-1 ring-blue-200 dark:border-blue-800 dark:ring-blue-900"
          : "rounded-lg border"
      }
    >
      <header
        className={`flex items-center justify-between rounded-t-lg border-b px-3 py-2 ${
          isCurrent ? "bg-blue-50 dark:bg-blue-950/40" : ""
        }`}
      >
        <h3 className={`text-sm ${isCurrent ? "font-semibold" : "font-medium"}`}>
          {ym.y}년 {ym.m}월
          {isCurrent && (
            <span className="ml-2 rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-medium text-white">이번 달</span>
          )}
        </h3>
        <span className="text-muted-foreground text-xs">
          교육 {sessionCount}건{eventCount > 0 && ` · 외부 ${eventCount}건`}
        </span>
      </header>

      <div className="grid grid-cols-7 text-center text-[11px]">
        {WEEKDAYS.map((w, i) => (
          <div
            key={w}
            className={`border-b py-1 font-medium ${
              i === 0 ? "text-red-500" : i === 6 ? "text-blue-500" : "text-muted-foreground"
            }`}
          >
            {w}
          </div>
        ))}
      </div>

      {weeks.map((week, wi) => (
        <Week
          key={wi}
          week={week}
          today={today}
          items={items}
          tooltip={tooltip}
          selected={selected}
          dayHandlers={dayHandlers}
          onEventClick={onEventClick}
          last={wi === weeks.length - 1}
        />
      ))}
    </section>
  );
}

function Week({
  week,
  today,
  items,
  tooltip,
  selected,
  dayHandlers,
  onEventClick,
  last,
}: {
  week: (string | null)[];
  today: string;
  items: Item[];
  tooltip: Tooltip;
  selected: [string, string] | null;
  dayHandlers: (date: string) => Record<string, (e: React.MouseEvent) => void>;
  onEventClick: (e: CalEvent) => void;
  last: boolean;
}) {
  const segs = layoutWeek(week, items);
  const shown = segs.filter((g) => g.lane < MAX_LANES);
  const lanes = Math.min(Math.max(...segs.map((g) => g.lane + 1), 0), MAX_LANES);

  // 숨겨진 일정 (날짜별)
  const hidden = week.map((_, c) => segs.filter((g) => g.lane >= MAX_LANES && g.startCol <= c && g.endCol >= c));
  const hasHidden = hidden.some((h) => h.length);
  const height = DAY_HEAD + Math.max(lanes, 2) * (BAR_H + BAR_GAP) + (hasHidden ? 14 : 4);

  return (
    <div className={`relative grid grid-cols-7 ${last ? "" : "border-b"}`} style={{ height }}>
      {/* 날짜 칸 — 클릭·드래그로 일정 추가 */}
      {week.map((date, c) => {
        const dow = c;
        if (!date) return <div key={`e${c}`} className={`bg-muted/30 ${c < 6 ? "border-r" : ""}`} />;
        const d = Number(date.slice(8));
        const isToday = date === today;
        const isSelected = selected && date >= selected[0] && date <= selected[1];
        return (
          <div
            key={date}
            {...dayHandlers(date)}
            className={`relative cursor-pointer px-1 pt-0.5 transition-colors ${c < 6 ? "border-r" : ""} ${
              isSelected ? "bg-blue-100 dark:bg-blue-900/50" : "hover:bg-muted/60"
            }`}
          >
            <span
              className={`inline-flex size-5 items-center justify-center rounded-full text-[11px] ${
                isToday
                  ? "bg-blue-600 font-semibold text-white"
                  : dow === 0
                    ? "text-red-500"
                    : dow === 6
                      ? "text-blue-500"
                      : ""
              }`}
            >
              {d}
            </span>
            {hidden[c].length > 0 && (
              <span
                className="text-muted-foreground absolute bottom-0.5 left-1 text-[10px]"
                title={hidden[c].map((g) => (g.kind === "session" ? nameWithSession(g.p.name, g.s.sessionNo, g.p.sessionTotal) : g.e.title)).join("\n")}
              >
                +{hidden[c].length}개 더
              </span>
            )}
          </div>
        );
      })}

      {/* 일정 막대 — 여러 날이면 날짜칸을 가로질러 하나로 표시 */}
      {shown.map((g) => {
        const style: React.CSSProperties = {
          left: `calc(${(g.startCol / 7) * 100}% + ${g.isStart ? 2 : 0}px)`,
          width: `calc(${((g.endCol - g.startCol + 1) / 7) * 100}% - ${(g.isStart ? 2 : 0) + (g.isEnd ? 2 : 0)}px)`,
          top: DAY_HEAD + g.lane * (BAR_H + BAR_GAP),
          height: BAR_H,
          lineHeight: `${BAR_H - (g.kind === "event" ? 2 : 0)}px`,
        };
        const round = `${g.isStart ? "rounded-l" : ""} ${g.isEnd ? "rounded-r" : ""}`;

        if (g.kind === "event") {
          return (
            <button
              key={`${g.key}-${g.startCol}`}
              type="button"
              {...tooltip.bindEvent(g.e)}
              onClick={() => onEventClick(g.e)}
              aria-label={`외부 일정 ${g.e.title}`}
              className={`bg-background absolute z-[1] flex items-center gap-1 truncate border px-1 text-left text-[11px] font-medium hover:brightness-95 ${round}`}
              style={{ ...style, borderColor: g.e.color, color: g.e.color, backgroundColor: `${g.e.color}14` }}
            >
              <CalendarClock className="size-3 shrink-0" />
              <span className="truncate">
                {!g.isStart && "◀ "}
                {g.e.title}
              </span>
            </button>
          );
        }
        return (
          <Link
            key={`${g.key}-${g.startCol}`}
            href={`/schedule/programs/${g.p.id}?from=home`}
            {...tooltip.bind(g.p, g.s)}
            aria-label={nameWithSession(g.p.name, g.s.sessionNo, g.p.sessionTotal)}
            className={`absolute z-[1] truncate px-1.5 text-[11px] font-medium text-white hover:brightness-110 ${round}`}
            style={{ ...style, backgroundColor: g.s.isKey ? KEY_COLOR : g.p.color }}
          >
            {!g.isStart && "◀ "}
            {g.s.isKey && "★ "}
            {nameWithSession(g.p.name, g.s.sessionNo, g.p.sessionTotal)}
          </Link>
        );
      })}
    </div>
  );
}
