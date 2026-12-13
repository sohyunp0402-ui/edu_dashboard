"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Copy, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Phase, ScheduleData, ScheduleProgram, ScheduleSession } from "@/lib/training/schedule";
import { bulkScheduleAction, type CopyState } from "./actions";
import { nameWithSession, sessionLabel } from "@/lib/calendar-utils";

type View = "compare" | "list" | "calendar";

const VIEWS: { id: View; label: string }[] = [
  { id: "compare", label: "전년도 비교" },
  { id: "list", label: "리스트" },
  { id: "calendar", label: "캘린더" },
];

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const PHASE_STYLE: Record<Phase, string> = {
  기획: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  모집: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  운영: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  정산: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  완료: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
};

// ------------------------------------------------------------
// 날짜 도우미 (YYYY-MM-DD 문자열을 그대로 다뤄 시간대 영향을 받지 않음)
// ------------------------------------------------------------
function parts(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m, d };
}
function weekday(date: string) {
  const { y, m, d } = parts(date);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}
function shortDate(date: string) {
  const { m, d } = parts(date);
  return `${m}.${d}(${weekday(date)})`;
}
function dateRange(s: Pick<ScheduleSession, "startDate" | "endDate">) {
  return s.startDate === s.endDate
    ? shortDate(s.startDate)
    : `${shortDate(s.startDate)} ~ ${shortDate(s.endDate)}`;
}
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

function todaySeoul() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
}

const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();

// ------------------------------------------------------------
// 전년도 ↔ 선택 연도 매칭
//   1순위: 전년도에서 복사해 만든 과정 (copied_from_id)
//   2순위: 교육명(공백 무시)과 유형이 같은 과정
// ------------------------------------------------------------
type CompareRow =
  | { kind: "planned"; prev: ScheduleProgram; curr: ScheduleProgram }
  | { kind: "unplanned"; prev: ScheduleProgram; curr: null }
  | { kind: "new"; prev: null; curr: ScheduleProgram };

function buildCompareRows(prev: ScheduleProgram[], curr: ScheduleProgram[]): CompareRow[] {
  const used = new Set<string>();
  const rows: CompareRow[] = [];

  for (const p of prev) {
    const match =
      curr.find((c) => !used.has(c.id) && c.copiedFromId === p.id) ??
      curr.find((c) => !used.has(c.id) && norm(c.name) === norm(p.name) && c.typeId === p.typeId);
    if (match) {
      used.add(match.id);
      rows.push({ kind: "planned", prev: p, curr: match });
    } else {
      rows.push({ kind: "unplanned", prev: p, curr: null });
    }
  }
  for (const c of curr) {
    if (!used.has(c.id)) rows.push({ kind: "new", prev: null, curr: c });
  }

  const order = { unplanned: 0, planned: 1, new: 2 };
  return rows.sort((a, b) => {
    if (order[a.kind] !== order[b.kind]) return order[a.kind] - order[b.kind];
    const pa = (a.curr ?? a.prev)!;
    const pb = (b.curr ?? b.prev)!;
    return firstDate(pa).localeCompare(firstDate(pb));
  });
}

function firstDate(p: ScheduleProgram) {
  return p.sessions[0]?.startDate ?? "9999";
}

// ------------------------------------------------------------
// 화면
// ------------------------------------------------------------
export function ScheduleView({
  year,
  data,
  demoMode,
  isAdmin = false,
}: {
  year: number;
  data: ScheduleData;
  demoMode: boolean;
  /** 관리자면 선택 삭제 가능 */
  isAdmin?: boolean;
}) {
  const prevYear = year - 1;
  const [view, setView] = useState<View>("compare");
  const [category, setCategory] = useState("");
  const [typeId, setTypeId] = useState("");

  const categories = useMemo(
    () =>
      Array.from(new Set(data.programs.map((p) => p.category).filter((c): c is string => !!c))).sort(),
    [data.programs]
  );

  const matchesFilter = (p: ScheduleProgram) =>
    (!category || p.category === category) && (!typeId || p.typeId === typeId);

  const prevAll = data.programs.filter((p) => p.year === prevYear);
  const currAll = data.programs.filter((p) => p.year === year);
  const rows = buildCompareRows(prevAll, currAll).filter((r) => matchesFilter((r.curr ?? r.prev)!));
  const currPrograms = currAll.filter(matchesFilter);
  const prevPrograms = prevAll.filter(matchesFilter);

  const unplannedCount = rows.filter((r) => r.kind === "unplanned").length;
  const sessionCount = (list: ScheduleProgram[]) => list.reduce((n, p) => n + p.sessions.length, 0);

  return (
    <div className="flex flex-col gap-5">
      {demoMode && (
        <p className="text-muted-foreground rounded-lg border border-dashed px-4 py-2 text-sm">
          미리보기용 예시 데이터입니다. Supabase를 연결하면 실제 교육 데이터가 표시됩니다.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryCard
          label={`${prevYear}년 실적`}
          value={`교육 ${prevPrograms.length}개`}
          sub={`일정 ${sessionCount(prevPrograms)}건`}
        />
        <SummaryCard
          label={`${year}년 계획`}
          value={`교육 ${currPrograms.length}개`}
          sub={`일정 ${sessionCount(currPrograms)}건`}
        />
        <SummaryCard
          label="미계획"
          value={`${unplannedCount}개`}
          sub={`${prevYear}년에 있었지만 ${year}년 계획에 없는 교육`}
          tone={unplannedCount > 0 ? "warn" : undefined}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="보기 방식" className="bg-muted inline-flex rounded-lg p-1">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={view === v.id}
              onClick={() => setView(v.id)}
              className={
                view === v.id
                  ? "bg-background rounded-md px-3 py-1.5 text-sm font-medium shadow-sm"
                  : "text-muted-foreground hover:text-foreground rounded-md px-3 py-1.5 text-sm"
              }
            >
              {v.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect label="대분류" value={category} onChange={setCategory} options={categories.map((c) => ({ value: c, label: c }))} />
          <FilterSelect
            label="유형"
            value={typeId}
            onChange={setTypeId}
            options={data.types.map((t) => ({ value: t.id, label: t.name }))}
          />
          {(category || typeId) && (
            <Button variant="ghost" size="sm" onClick={() => { setCategory(""); setTypeId(""); }}>
              필터 해제
            </Button>
          )}
        </div>
      </div>

      {view === "compare" && <CompareView key={`${category}|${typeId}`} year={year} rows={rows} isAdmin={isAdmin} />}
      {view === "list" && <ListView year={year} prevYear={prevYear} curr={currPrograms} prev={prevPrograms} />}
      {view === "calendar" && <CalendarView year={year} programs={currPrograms} types={data.types} />}
    </div>
  );
}

function SummaryCard({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: "warn" }) {
  return (
    <div
      className={
        tone === "warn"
          ? "rounded-lg border border-red-200 bg-red-50/60 p-4 dark:border-red-900 dark:bg-red-950/30"
          : "rounded-lg border p-4"
      }
    >
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className={tone === "warn" ? "mt-1 text-xl font-semibold text-red-700 dark:text-red-300" : "mt-1 text-xl font-semibold"}>
        {value}
      </p>
      <p className="text-muted-foreground mt-0.5 text-xs">{sub}</p>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="flex items-center gap-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <select
        aria-label={`${label} 필터`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="border-input bg-background h-8 rounded-lg border px-2 text-sm"
      >
        <option value="">전체</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function TypeBadge({ program }: { program: Pick<ScheduleProgram, "typeName" | "typeColor"> }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: program.typeColor }} />
      {program.typeName}
    </span>
  );
}

function ProgramLink({ program }: { program: Pick<ScheduleProgram, "id" | "name"> }) {
  return (
    <Link
      href={`/training/programs/${program.id}`}
      title="눌러서 수정·삭제"
      className="group inline-flex items-center gap-1.5 text-blue-700 underline decoration-blue-300 underline-offset-4 hover:decoration-blue-700 dark:text-blue-300 dark:decoration-blue-700"
    >
      {program.name}
      <Pencil className="size-3.5 opacity-50 group-hover:opacity-100" aria-hidden />
    </Link>
  );
}

function PhaseBadge({ phase }: { phase: Phase }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${PHASE_STYLE[phase]}`}>{phase}</span>;
}

function SessionLines({ program }: { program: ScheduleProgram | null }) {
  if (!program) return <span className="text-muted-foreground">—</span>;
  if (program.sessions.length === 0) return <span className="text-muted-foreground text-xs">일정 없음</span>;
  return (
    <ul className="space-y-0.5 text-xs">
      {program.sessions.map((s) => (
        <li key={s.id} className="whitespace-nowrap">
          {program.sessions.length > 1 && <span className="text-muted-foreground mr-1">{s.sessionNo}차</span>}
          {dateRange(s)}
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------
// 전년도 비교 + 복사
// ------------------------------------------------------------
const initialCopyState: CopyState = {};

/** 행 하나가 가리키는 교육 (올해 교육이 있으면 그것, 없으면 전년도 교육) */
const rowKey = (r: CompareRow) => `${r.prev?.id ?? ""}:${r.curr?.id ?? ""}`;

function CompareView({ year, rows, isAdmin }: { year: number; rows: CompareRow[]; isAdmin: boolean }) {
  const prevYear = year - 1;
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (prev: CopyState, formData: FormData) => {
      const result = await bulkScheduleAction(prev, formData);
      if (result.success) {
        setSelected(new Set());
        setConfirmDelete(false);
      }
      return result;
    },
    initialCopyState
  );

  const keys = rows.map(rowKey);
  const chosen = rows.filter((r) => selected.has(rowKey(r)));
  const allChecked = rows.length > 0 && chosen.length === rows.length;
  const someChecked = chosen.length > 0 && !allChecked;

  // 선택한 행별로 할 수 있는 일
  const toThisYear = chosen.flatMap((r) => (r.kind === "unplanned" ? [r.prev.id] : [])); // 전년도 → 올해
  const toNextYear = chosen.flatMap((r) => (r.curr ? [r.curr.id] : [])); // 올해 → 다음 해
  const toDelete = chosen.map((r) => (r.curr ?? r.prev)!);

  const toggle = (key: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="space-y-3">
      <form action={formAction} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border bg-muted/40 px-4 py-3">
        <input type="hidden" name="year" value={year} />
        {toThisYear.map((id) => (
          <input key={`t${id}`} type="hidden" name="thisId" value={id} />
        ))}
        {toNextYear.map((id) => (
          <input key={`n${id}`} type="hidden" name="nextId" value={id} />
        ))}
        {confirmDelete &&
          toDelete.map((p) => <input key={`d${p.id}`} type="hidden" name="deleteId" value={p.id} />)}
        <span className="text-sm font-medium">
          {chosen.length > 0 ? `${chosen.length}개 선택됨` : "교육을 선택해 복사하거나 삭제하세요"}
        </span>
        <span className="text-muted-foreground text-sm">복사할 때 함께:</span>
        <CheckOption name="copyVendor" label="업체" />
        <CheckOption name="copyCenter" label="연수원" />
        <CheckOption name="copyInstructor" label="강사" />
        <div className="ml-auto flex flex-wrap gap-2">
          <Button type="submit" name="mode" value="copyThis" size="sm" disabled={pending || toThisYear.length === 0}>
            <Copy />
            {year}년 계획으로 복사{toThisYear.length > 0 && ` (${toThisYear.length})`}
          </Button>
          <Button
            type="submit"
            name="mode"
            value="copyNext"
            size="sm"
            variant="outline"
            disabled={pending || toNextYear.length === 0}
          >
            <Copy />
            {year + 1}년으로 복사{toNextYear.length > 0 && ` (${toNextYear.length})`}
          </Button>
          {isAdmin && !confirmDelete && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-destructive"
              disabled={pending || toDelete.length === 0}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 />
              선택 삭제{toDelete.length > 0 && ` (${toDelete.length})`}
            </Button>
          )}
        </div>
        {confirmDelete && (
          <div className="w-full space-y-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
            <p>
              아래 교육 {toDelete.length}개와 모든 일정·업무·교육생·첨부파일이 삭제됩니다. 되돌릴 수 없습니다.
            </p>
            <p className="text-xs">{toDelete.map((p) => `${p.year}년 ${p.name}`).join(", ")}</p>
            <div className="flex gap-2">
              <Button type="submit" name="mode" value="delete" size="sm" variant="destructive" disabled={pending || toDelete.length === 0}>
                {pending ? "삭제 중..." : "삭제 확인"}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                취소
              </Button>
            </div>
          </div>
        )}
        {state.error && <p className="text-destructive w-full text-sm">{state.error}</p>}
        {state.success && <p className="w-full text-sm text-green-700 dark:text-green-400">{state.success}</p>}
        <p className="text-muted-foreground w-full text-xs">
          ‘{year}년 계획으로 복사’는 선택한 미계획 교육({prevYear}년)을, ‘{year + 1}년으로 복사’는 선택한 {year}년 교육을 1년 뒤로 옮겨
          등록합니다. 진행 단계는 ‘기획’으로 시작하고 담당자·예산은 그대로, 체크리스트 업무는 새로 만들어집니다. 이미 복사된 교육은
          건너뜁니다.
        </p>
      </form>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <input
                  type="checkbox"
                  aria-label="교육 전체 선택"
                  className="size-4 align-middle"
                  disabled={rows.length === 0}
                  checked={allChecked}
                  ref={(el) => {
                    if (el) el.indeterminate = someChecked;
                  }}
                  onChange={() => {
                    setConfirmDelete(false);
                    setSelected(allChecked ? new Set() : new Set(keys));
                  }}
                />
              </TableHead>
              <TableHead>교육명</TableHead>
              <TableHead>대분류</TableHead>
              <TableHead>유형</TableHead>
              <TableHead>{prevYear}년 실적</TableHead>
              <TableHead>{year}년 계획</TableHead>
              <TableHead>상태</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const p = (r.curr ?? r.prev)!;
              const key = rowKey(r);
              const isChecked = selected.has(key);
              return (
                <TableRow
                  key={key}
                  data-state={isChecked ? "selected" : undefined}
                  className={r.kind === "unplanned" ? "bg-red-50/50 dark:bg-red-950/20" : undefined}
                >
                  <TableCell>
                    <input
                      type="checkbox"
                      aria-label={`${p.name} 선택`}
                      className="size-4 align-middle"
                      checked={isChecked}
                      onChange={() => {
                        setConfirmDelete(false);
                        toggle(key);
                      }}
                    />
                  </TableCell>
                  <TableCell className="font-medium">
                    <ProgramLink program={p} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.category ?? "—"}</TableCell>
                  <TableCell>
                    <TypeBadge program={p} />
                  </TableCell>
                  <TableCell>
                    <SessionLines program={r.prev} />
                  </TableCell>
                  <TableCell>
                    <SessionLines program={r.curr} />
                  </TableCell>
                  <TableCell>
                    {r.kind === "unplanned" && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                        미계획
                      </span>
                    )}
                    {r.kind === "planned" && (
                      <span className="text-muted-foreground text-xs">
                        계획됨
                        {r.prev.sessions.length !== r.curr.sessions.length &&
                          ` · 차수 ${r.prev.sessions.length}→${r.curr.sessions.length}`}
                      </span>
                    )}
                    {r.kind === "new" && (
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                        신규
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-muted-foreground py-10 text-center">
                  {prevYear}년과 {year}년에 등록된 교육이 없습니다.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function CheckOption({ name, label }: { name: string; label: string }) {
  return (
    <label className="flex items-center gap-1.5 text-sm">
      <input type="checkbox" name={name} defaultChecked className="size-4" />
      {label}
    </label>
  );
}

// ------------------------------------------------------------
// 리스트: 선택 연도와 전년도를 나란히
// ------------------------------------------------------------
type SessionRow = { program: ScheduleProgram; session: ScheduleSession };

function toSessionRows(programs: ScheduleProgram[]): SessionRow[] {
  return programs
    .flatMap((program) => program.sessions.map((session) => ({ program, session })))
    .sort((a, b) => a.session.startDate.localeCompare(b.session.startDate));
}

function ListView({
  year,
  prevYear,
  curr,
  prev,
}: {
  year: number;
  prevYear: number;
  curr: ScheduleProgram[];
  prev: ScheduleProgram[];
}) {
  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <SessionTable title={`${year}년 계획`} rows={toSessionRows(curr)} />
      <SessionTable title={`${prevYear}년 실적`} rows={toSessionRows(prev)} muted />
    </div>
  );
}

function SessionTable({ title, rows, muted }: { title: string; rows: SessionRow[]; muted?: boolean }) {
  return (
    <section className={muted ? "rounded-lg border bg-muted/30" : "rounded-lg border"}>
      <h2 className="border-b px-4 py-2.5 text-sm font-medium">
        {title} <span className="text-muted-foreground font-normal">· 일정 {rows.length}건</span>
      </h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>교육명</TableHead>
            <TableHead>유형</TableHead>
            <TableHead>차수</TableHead>
            <TableHead>일자</TableHead>
            <TableHead>담당자</TableHead>
            <TableHead>상태</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ program, session }) => (
            <TableRow key={session.id}>
              <TableCell className="font-medium">
                <ProgramLink program={program} />
              </TableCell>
              <TableCell>
                <TypeBadge program={program} />
              </TableCell>
              <TableCell>
                {sessionLabel(session.sessionNo, program.sessions.length) || <span className="text-muted-foreground">—</span>}
              </TableCell>
              <TableCell className="whitespace-nowrap">{dateRange(session)}</TableCell>
              <TableCell>{session.ownerName ?? <span className="text-muted-foreground">미지정</span>}</TableCell>
              <TableCell>
                <PhaseBadge phase={session.phase} />
              </TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="text-muted-foreground py-8 text-center">
                등록된 일정이 없습니다.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </section>
  );
}

// ------------------------------------------------------------
// 월별 캘린더 (유형 색상으로 구분)
// ------------------------------------------------------------
function CalendarView({
  year,
  programs,
  types,
}: {
  year: number;
  programs: ScheduleProgram[];
  types: ScheduleData["types"];
}) {
  const today = todaySeoul();
  const [month, setMonth] = useState(() => (parts(today).y === year ? parts(today).m : 1));

  const sessions = toSessionRows(programs);
  const countByMonth = Array.from({ length: 12 }, (_, i) => {
    const m = i + 1;
    const first = iso(year, m, 1);
    const last = iso(year, m, new Date(Date.UTC(year, m, 0)).getUTCDate());
    return sessions.filter((r) => r.session.startDate <= last && r.session.endDate >= first).length;
  });

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const leading = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const cells: (string | null)[] = [
    ...Array<null>(leading).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => iso(year, month, i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const usedTypeIds = new Set(programs.map((p) => p.typeId));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon-sm" aria-label="이전 달" disabled={month === 1} onClick={() => setMonth((m) => m - 1)}>
          <ChevronLeft />
        </Button>
        <h2 className="w-28 text-center text-lg font-semibold">
          {year}년 {month}월
        </h2>
        <Button variant="outline" size="icon-sm" aria-label="다음 달" disabled={month === 12} onClick={() => setMonth((m) => m + 1)}>
          <ChevronRight />
        </Button>
        <div className="ml-2 flex flex-wrap gap-1">
          {countByMonth.map((n, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setMonth(i + 1)}
              aria-label={`${i + 1}월, 일정 ${n}건`}
              className={
                month === i + 1
                  ? "bg-primary text-primary-foreground rounded-md px-2 py-1 text-xs"
                  : "hover:bg-muted rounded-md px-2 py-1 text-xs"
              }
            >
              {i + 1}월{n > 0 && <span className="ml-0.5 opacity-70">·{n}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 text-xs">
        {types
          .filter((t) => usedTypeIds.has(t.id))
          .map((t) => (
            <span key={t.id} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ backgroundColor: t.color }} />
              {t.name}
            </span>
          ))}
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <div className="min-w-[720px]">
          <div className="grid grid-cols-7">
            {WEEKDAYS.map((w, i) => (
              <div
                key={w}
                className={`border-b px-2 py-1.5 text-center text-xs font-medium ${
                  i === 0 ? "text-red-600" : i === 6 ? "text-blue-600" : "text-muted-foreground"
                }`}
              >
                {w}
              </div>
            ))}
          </div>
          {Array.from({ length: cells.length / 7 }, (_, w) => (
            <CalendarWeek key={w} week={cells.slice(w * 7, w * 7 + 7)} sessions={sessions} today={today} last={w === cells.length / 7 - 1} />
          ))}
        </div>
      </div>
    </div>
  );
}

const WEEK_BAR_H = 22;
const WEEK_BAR_GAP = 3;
const WEEK_DAY_HEAD = 26;

/** 한 주 — 같은 교육 일정은 날짜칸을 가로질러 한 줄 막대로 표시 */
function CalendarWeek({
  week,
  sessions,
  today,
  last,
}: {
  week: (string | null)[];
  sessions: SessionRow[];
  today: string;
  last: boolean;
}) {
  const dates = week.filter((d): d is string => d !== null);
  const first = dates[0];
  const end = dates[dates.length - 1];

  const segs = sessions
    .filter(({ session: s }) => s.startDate <= end && s.endDate >= first)
    .map((row) => {
      const a = row.session.startDate < first ? first : row.session.startDate;
      const b = row.session.endDate > end ? end : row.session.endDate;
      return {
        ...row,
        startCol: week.indexOf(a),
        endCol: week.indexOf(b),
        isStart: row.session.startDate >= first,
        isEnd: row.session.endDate <= end,
      };
    })
    .sort((x, y) => x.startCol - y.startCol || y.endCol - y.startCol - (x.endCol - x.startCol));

  // 겹치면 아래 줄로
  const laneEnds: number[] = [];
  const placed = segs.map((seg) => {
    let lane = laneEnds.findIndex((e) => e < seg.startCol);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(seg.endCol);
    } else laneEnds[lane] = seg.endCol;
    return { ...seg, lane };
  });
  const height = WEEK_DAY_HEAD + Math.max(laneEnds.length, 3) * (WEEK_BAR_H + WEEK_BAR_GAP) + 6;

  return (
    <div className={`relative grid grid-cols-7 ${last ? "" : "border-b"}`} style={{ height }}>
      {week.map((date, i) => (
        <div key={date ?? `empty-${i}`} className={`p-1.5 ${i !== 6 ? "border-r" : ""} ${date ? "" : "bg-muted/30"}`}>
          {date && (
            <div
              className={`text-xs ${
                date === today
                  ? "bg-primary text-primary-foreground inline-flex size-5 items-center justify-center rounded-full"
                  : i === 0
                    ? "text-red-600"
                    : i === 6
                      ? "text-blue-600"
                      : "text-muted-foreground"
              }`}
            >
              {parts(date).d}
            </div>
          )}
        </div>
      ))}

      {placed.map(({ program, session, startCol, endCol, isStart, isEnd, lane }) => (
        <Link
          key={`${session.id}-${startCol}`}
          href={`/training/programs/${program.id}`}
          title={[
            nameWithSession(program.name, session.sessionNo, program.sessions.length),
            dateRange(session),
            `유형: ${program.typeName}`,
            `담당자: ${session.ownerName ?? "미지정"}`,
            `상태: ${session.phase}`,
          ].join("\n")}
          className={`absolute truncate px-1.5 text-xs hover:underline ${isStart ? "rounded-l-sm border-l-[3px]" : ""} ${
            isEnd ? "rounded-r-sm" : ""
          }`}
          style={{
            left: `calc(${(startCol / 7) * 100}% + ${isStart ? 4 : 0}px)`,
            width: `calc(${((endCol - startCol + 1) / 7) * 100}% - ${(isStart ? 4 : 0) + (isEnd ? 4 : 0)}px)`,
            top: WEEK_DAY_HEAD + lane * (WEEK_BAR_H + WEEK_BAR_GAP),
            height: WEEK_BAR_H,
            lineHeight: `${WEEK_BAR_H}px`,
            borderLeftColor: program.typeColor,
            backgroundColor: `${program.typeColor}1f`,
          }}
        >
          {!isStart && "◀ "}
          {program.name}
          {program.sessions.length > 1 && <span className="opacity-70"> {session.sessionNo}차</span>}
        </Link>
      ))}
    </div>
  );
}
