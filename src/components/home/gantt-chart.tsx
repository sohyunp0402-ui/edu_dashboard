"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  addMonths,
  KEY_COLOR,
  nameWithSession,
  sessionLabel,
  weekOfMonth,
  ymKey,
  type CalProgram,
  type CalSession,
  type YearMonth,
} from "@/lib/calendar-utils";
import { useSessionTooltip } from "./session-tooltip";

const MONTHS = 4;
const WEEKS = 5;
const W = 44; // 주차 칸 너비(px)
const LANE = 24; // 한 줄 높이(px)
const NAME_W = 208;
const NOTE_W = 260;

/** 날짜 → 표시 기간 안의 주차 칸 번호 (기간 밖이면 앞/뒤로 잘림) */
function weekIndex(date: string, start: YearMonth) {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const d = Number(date.slice(8, 10));
  const monthIdx = (y - start.y) * 12 + (m - start.m);
  return monthIdx * WEEKS + weekOfMonth(d) - 1;
}

type Placed = { s: CalSession; from: number; to: number; clipL: boolean; clipR: boolean; lane: number };

/** 한 교육의 차수를 칸에 배치 — 겹치면 아래 줄로 */
function place(sessions: CalSession[], start: YearMonth): { items: Placed[]; lanes: number } {
  const total = MONTHS * WEEKS;
  const laneEnds: number[] = [];
  const items: Placed[] = [];
  for (const s of sessions) {
    const a = weekIndex(s.startDate, start);
    const b = weekIndex(s.endDate, start);
    if (b < 0 || a >= total) continue;
    const from = Math.max(a, 0);
    const to = Math.min(b, total - 1);
    let lane = laneEnds.findIndex((end) => end < from);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(to);
    } else laneEnds[lane] = to;
    items.push({ s, from, to, clipL: a < 0, clipR: b >= total, lane });
  }
  return { items, lanes: Math.max(laneEnds.length, 1) };
}

export function GanttChart({
  start,
  today,
  programs,
  isDefault,
}: {
  /** 첫 번째(가장 왼쪽) 달 */
  start: YearMonth;
  today: string;
  programs: CalProgram[];
  /** 기본 위치(전월부터)인지 */
  isDefault: boolean;
}) {
  const { bind, node } = useSessionTooltip();
  const months = Array.from({ length: MONTHS }, (_, i) => addMonths(start, i));
  const total = MONTHS * WEEKS;
  const todayYm = { y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) };
  const curMonthIdx = months.findIndex((ym) => ym.y === todayYm.y && ym.m === todayYm.m);
  const curWeek = weekIndex(today, start);
  const showCurWeek = curWeek >= 0 && curWeek < total;
  const rows = programs
    .map((p) => ({ p, ...place(p.sessions, start) }))
    .filter((r) => r.items.length);

  const prev = ymKey(addMonths(start, -1));
  const next = ymKey(addMonths(start, 1));
  const label = `${months[0].y}년 ${months[0].m}월 ~ ${months[MONTHS - 1].y}년 ${months[MONTHS - 1].m}월`;

  /** 칸 배경 (월 구분선·당월·이번 주) */
  const columns = (withLines = true) =>
    Array.from({ length: total }, (_, i) => {
      const monthStart = i % WEEKS === 0;
      const inCurMonth = Math.floor(i / WEEKS) === curMonthIdx;
      const isCurWeek = showCurWeek && i === curWeek;
      return (
        <div
          key={i}
          aria-hidden
          className={`absolute inset-y-0 ${
            withLines ? (monthStart && i > 0 ? "border-l-2 border-l-slate-400 dark:border-l-slate-500" : i > 0 ? "border-l border-l-border" : "") : ""
          } ${isCurWeek ? "bg-amber-100/80 dark:bg-amber-900/30" : inCurMonth ? "bg-blue-50/70 dark:bg-blue-950/25" : ""}`}
          style={{ left: i * W, width: W }}
        />
      );
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Link
            href={`/?g=${prev}`}
            scroll={false}
            className={buttonVariants({ variant: "outline", size: "icon-sm" })}
            aria-label="이전 달"
          >
            <ChevronLeft />
          </Link>
          <span className="min-w-56 text-center text-sm font-medium tabular-nums">{label}</span>
          <Link
            href={`/?g=${next}`}
            scroll={false}
            className={buttonVariants({ variant: "outline", size: "icon-sm" })}
            aria-label="다음 달"
          >
            <ChevronRight />
          </Link>
          {!isDefault && (
            <Link href="/" scroll={false} className={buttonVariants({ variant: "ghost", size: "sm" })}>
              오늘
            </Link>
          )}
        </div>
        <Link href={`/training/programs/new?year=${todayYm.y}&from=home`} className={buttonVariants({ size: "sm" })}>
          <Plus />
          교육 등록
        </Link>
      </div>

      <div className="max-h-[70vh] overflow-auto rounded-lg border">
        <table
          className="border-separate border-spacing-0 text-xs"
          style={{ width: NAME_W + total * W + NOTE_W, tableLayout: "fixed" }}
        >
          <colgroup>
            <col style={{ width: NAME_W }} />
            {Array.from({ length: total }, (_, i) => (
              <col key={i} style={{ width: W }} />
            ))}
            <col style={{ width: NOTE_W }} />
          </colgroup>
          <thead>
            <tr className="h-8">
              <th
                rowSpan={2}
                className="bg-muted sticky top-0 left-0 z-30 border-r border-b px-3 text-left font-semibold"
              >
                교육과정
              </th>
              {months.map((ym, i) => (
                <th
                  key={ymKey(ym)}
                  colSpan={WEEKS}
                  className={`sticky top-0 z-20 border-b font-semibold ${i > 0 ? "border-l-2 border-l-slate-400 dark:border-l-slate-500" : ""} ${
                    i === curMonthIdx ? "bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100" : "bg-muted"
                  }`}
                >
                  {ym.y}년 {ym.m}월
                </th>
              ))}
              <th rowSpan={2} className="bg-muted sticky top-0 z-20 border-b border-l px-3 text-left font-semibold">
                비고 <span className="text-muted-foreground font-normal">(교육 방향성·목표)</span>
              </th>
            </tr>
            <tr className="h-7">
              {Array.from({ length: total }, (_, i) => {
                const isCurWeek = showCurWeek && i === curWeek;
                const inCurMonth = Math.floor(i / WEEKS) === curMonthIdx;
                return (
                  <th
                    key={i}
                    className={`sticky top-8 z-20 border-b font-normal ${
                      i % WEEKS === 0 && i > 0 ? "border-l-2 border-l-slate-400 dark:border-l-slate-500" : i > 0 ? "border-l" : ""
                    } ${
                      isCurWeek
                        ? "bg-amber-200 font-semibold text-amber-950 dark:bg-amber-800 dark:text-amber-50"
                        : inCurMonth
                          ? "bg-blue-50 dark:bg-blue-950/60"
                          : "bg-muted/80 backdrop-blur"
                    }`}
                    title={isCurWeek ? "이번 주" : undefined}
                  >
                    {(i % WEEKS) + 1}주
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td className="bg-background sticky left-0 z-10 border-r border-b px-3 py-6" />
                <td colSpan={total} className="relative border-b p-0" style={{ height: 72 }}>
                  {columns()}
                  <p className="text-muted-foreground absolute inset-0 flex items-center justify-center text-sm">
                    이 기간에 등록된 교육 일정이 없습니다.
                  </p>
                </td>
                <td className="border-b border-l" />
              </tr>
            )}
            {rows.map(({ p, items, lanes }) => (
              <tr key={p.id}>
                <td className="bg-background sticky left-0 z-10 border-r border-b px-3 py-1.5 align-middle">
                  <Link
                    href={`/training/programs/${p.id}?from=home`}
                    className="flex items-center gap-1.5 font-medium hover:underline"
                    title="눌러서 수정·삭제"
                  >
                    <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: p.color }} />
                    <span className="line-clamp-2">{p.name}</span>
                  </Link>
                  <span className="text-muted-foreground ml-4 text-[11px]">{p.typeName}</span>
                </td>
                <td colSpan={total} className="relative border-b p-0" style={{ height: lanes * LANE + 12 }}>
                  {columns()}
                  {items.map(({ s, from, to, clipL, clipR, lane }) => {
                    const color = s.isKey ? KEY_COLOR : p.color;
                    const top = 6 + lane * LANE;
                    const single = s.startDate === s.endDate;
                    if (single) {
                      return (
                        <Link
                          key={s.id}
                          href={`/training/programs/${p.id}?from=home`}
                          {...bind(p, s)}
                          aria-label={nameWithSession(p.name, s.sessionNo, p.sessionTotal)}
                          className="absolute z-[1] flex items-center justify-center"
                          style={{ left: from * W, width: W, top, height: LANE - 4 }}
                        >
                          <span
                            className={`flex size-4 items-center justify-center rounded-full text-[9px] leading-none text-white shadow-sm ring-2 ring-white dark:ring-slate-900 ${
                              s.isKey ? "size-[18px]" : ""
                            }`}
                            style={{ backgroundColor: color }}
                          >
                            {s.isKey ? "★" : ""}
                          </span>
                        </Link>
                      );
                    }
                    return (
                      <Link
                        key={s.id}
                        href={`/training/programs/${p.id}?from=home`}
                        {...bind(p, s)}
                        aria-label={nameWithSession(p.name, s.sessionNo, p.sessionTotal)}
                        className={`absolute z-[1] flex items-center overflow-hidden px-1.5 text-[11px] font-medium whitespace-nowrap text-white shadow-sm hover:brightness-110 ${
                          clipL ? "" : "rounded-l-full"
                        } ${clipR ? "" : "rounded-r-full"}`}
                        style={{
                          left: from * W + (clipL ? 0 : 3),
                          width: (to - from + 1) * W - (clipL ? 0 : 3) - (clipR ? 0 : 3),
                          top: top + 2,
                          height: LANE - 8,
                          backgroundColor: color,
                        }}
                      >
                        {clipL && "◀ "}
                        {s.isKey && "★ "}
                        {sessionLabel(s.sessionNo, p.sessionTotal)}
                        {clipR && " ▶"}
                      </Link>
                    );
                  })}
                </td>
                <td className="border-b border-l px-3 py-1.5 align-middle leading-relaxed whitespace-pre-line">
                  {p.purpose || <span className="text-muted-foreground">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-8 rounded-full bg-slate-500" /> 기간 교육 (시작~종료 주차)
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-full bg-slate-500" /> 하루 교육
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-8 rounded-full" style={{ backgroundColor: KEY_COLOR }} /> ★ 주요 일정·시험
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-sm bg-blue-100 dark:bg-blue-950" /> 이번 달
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-sm bg-amber-200 dark:bg-amber-800" /> 이번 주
        </li>
        <li>주차: 1~7일=1주, 8~14일=2주, 15~21일=3주, 22~28일=4주, 29일~=5주 · 색상은 교육 수정 화면의 ‘표시 색상’</li>
      </ul>
      {node}
    </div>
  );
}
