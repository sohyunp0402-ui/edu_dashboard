"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, GraduationCap, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EVENT_COLOR, shortDate, type CalEvent } from "@/lib/calendar-utils";
import { deleteCalendarEvent, saveCalendarEvent, type EventState } from "@/app/(dashboard)/calendar-actions";

export type DialogTarget = { mode: "new"; start: string; end: string } | { mode: "edit"; event: CalEvent };

type Kind = "training" | "event";

const textareaClass =
  "border-input bg-transparent placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-lg border px-2.5 py-1.5 text-sm outline-none focus-visible:ring-3";

/** 달력에서 일정 추가(교육 / 외부 일정) 또는 외부 일정 수정·삭제 */
export function EventDialog({
  target,
  eventsReady,
  onClose,
}: {
  target: DialogTarget;
  eventsReady: boolean;
  onClose: () => void;
}) {
  const isEdit = target.mode === "edit";
  const [kind, setKind] = useState<Kind>(isEdit ? "event" : "training");
  const initialStart = isEdit ? target.event.startDate : target.start;
  const initialEnd = isEdit ? target.event.endDate : target.end;
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);

  // Esc 로 닫기
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const title = isEdit
    ? "외부 일정 수정"
    : `${start === end ? shortDate(start, true) : `${shortDate(start, true)} ~ ${shortDate(end)}`} 일정 추가`;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 p-4 pt-[10vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="bg-background w-full max-w-md rounded-xl border shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="font-medium">{title}</h2>
          <Button type="button" variant="ghost" size="icon-sm" onClick={onClose} aria-label="닫기">
            <X />
          </Button>
        </div>

        <div className="space-y-4 p-4">
          {!isEdit && (
            <div>
              <p className="mb-1.5 text-sm font-medium">분류</p>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="분류">
                <KindButton active={kind === "training"} onClick={() => setKind("training")} icon={<GraduationCap className="size-4" />}>
                  교육
                  <span className="text-muted-foreground block text-[11px] font-normal">연간 일정에도 표시</span>
                </KindButton>
                <KindButton active={kind === "event"} onClick={() => setKind("event")} icon={<CalendarClock className="size-4" />}>
                  외부 일정
                  <span className="text-muted-foreground block text-[11px] font-normal">미팅 등 · 이 달력에만 표시</span>
                </KindButton>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              시작일
              <Input
                type="date"
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  if (e.target.value && (!end || end < e.target.value)) setEnd(e.target.value);
                }}
                required
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              종료일
              <Input type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} required />
            </label>
          </div>

          {kind === "training" ? (
            <TrainingPanel start={start} end={end} />
          ) : eventsReady ? (
            <EventForm event={isEdit ? target.event : null} start={start} end={end} onDone={onClose} />
          ) : (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              외부 일정을 쓰려면 Supabase SQL Editor에서 <code>supabase/sql/009_calendar_events.sql</code> 을 한 번 실행해야 합니다.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function KindButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`flex items-start gap-2 rounded-lg border p-2.5 text-left text-sm font-medium transition-colors ${
        active ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500 dark:bg-blue-950/40" : "hover:bg-muted"
      }`}
    >
      <span className="mt-0.5">{icon}</span>
      <span>{children}</span>
    </button>
  );
}

/** 교육: 날짜를 채운 채로 교육 등록 화면으로 이동 */
function TrainingPanel({ start, end }: { start: string; end: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const valid = !!start && !!end && end >= start;
  const go = () => {
    const q = new URLSearchParams({ year: start.slice(0, 4), start, end, from: "home" });
    if (name.trim()) q.set("name", name.trim());
    router.push(`/training/programs/new?${q}`);
  };
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) go();
      }}
    >
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        교육명 <span className="text-muted-foreground text-xs font-normal">(선택 — 다음 화면에서도 입력 가능)</span>
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="예: 신입사원 입문교육" autoFocus />
      </label>
      <p className="text-muted-foreground text-xs">
        교육 등록 화면에서 유형·담당자 등을 입력하면 연간 일정과 이 달력에 함께 표시됩니다. 기존 교육에 차수를 더하려면 달력의 교육을 눌러
        수정 화면에서 ‘차수 추가’를 사용하세요.
      </p>
      <div className="flex justify-end">
        <Button type="submit" disabled={!valid}>
          교육 등록 화면으로
        </Button>
      </div>
    </form>
  );
}

/** 외부 일정 등록·수정·삭제 */
function EventForm({
  event,
  start,
  end,
  onDone,
}: {
  event: CalEvent | null;
  start: string;
  end: string;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState(saveCalendarEvent, {} as EventState);
  const [delState, delAction, deleting] = useActionState(deleteCalendarEvent, {} as EventState);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [color, setColor] = useState(event?.color ?? EVENT_COLOR);

  // 저장·삭제가 끝나면 닫기 (달력은 서버에서 새로 그려짐)
  useEffect(() => {
    if (state.ok || delState.ok) onDone();
  }, [state.at, delState.at, state.ok, delState.ok, onDone]);

  return (
    <div className="space-y-3">
      <form action={action} className="space-y-3">
        {event && <input type="hidden" name="id" value={event.id} />}
        <input type="hidden" name="start_date" value={start} />
        <input type="hidden" name="end_date" value={end} />
        <input type="hidden" name="color" value={color} />
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          제목 <span className="sr-only">(필수)</span>
          <Input name="title" defaultValue={event?.title} maxLength={100} required placeholder="예: 교육업체 미팅" autoFocus />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <TimeRangeSelect initial={event?.time ?? ""} />
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            장소
            <Input name="location" defaultValue={event?.location} maxLength={200} />
          </label>
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          메모
          <textarea name="memo" defaultValue={event?.memo} maxLength={2000} rows={3} className={textareaClass} />
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          색상
          <input
            type="color"
            aria-label="외부 일정 색상"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="h-7 w-10 cursor-pointer rounded border"
          />
        </label>
        {state.error && <p className="text-destructive text-sm">{state.error}</p>}
        <div className="flex justify-end">
          <Button type="submit" disabled={pending || !start || !end || end < start}>
            {pending ? "저장 중..." : event ? "수정 저장" : "외부 일정 추가"}
          </Button>
        </div>
      </form>

      {event && (
        <div className="border-t pt-3">
          {!event.canDelete ? (
            <p className="text-muted-foreground text-xs">삭제는 등록한 본인이나 관리자만 할 수 있습니다.</p>
          ) : !confirmDelete ? (
            <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setConfirmDelete(true)}>
              <Trash2 />
              외부 일정 삭제
            </Button>
          ) : (
            <form action={delAction} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={event.id} />
              <span className="text-sm">‘{event.title}’을(를) 삭제할까요? 되돌릴 수 없습니다.</span>
              <Button type="submit" variant="destructive" size="sm" disabled={deleting}>
                {deleting ? "삭제 중..." : "삭제 확인"}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                취소
              </Button>
            </form>
          )}
          {delState.error && <p className="text-destructive mt-1 text-sm">{delState.error}</p>}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------
// 시간 선택 (10분 단위) — 저장 형식은 기존과 같은 "14:00~15:30"
// ------------------------------------------------------------
const TIME_OPTIONS = Array.from({ length: 24 * 6 }, (_, i) => {
  const h = String(Math.floor(i / 6)).padStart(2, "0");
  const m = String((i % 6) * 10).padStart(2, "0");
  return `${h}:${m}`;
});
const timeSelectClass = "border-input bg-background h-8 min-w-0 flex-1 rounded-lg border px-1.5 text-sm";

function normalizeTime(h: string, m: string) {
  return `${h.padStart(2, "0")}:${m}`;
}

/** "14:00~15:30" / "14:00" → [시작, 종료]. 10분 단위가 아닌 기존 값은 그대로 보여 줌 */
function parseTimeText(text: string): { start: string; end: string; legacy: string } {
  const m = text.trim().match(/^(\d{1,2}):(\d{2})\s*(?:[~\-–]\s*(\d{1,2}):(\d{2}))?$/);
  if (!m) return { start: "", end: "", legacy: text.trim() };
  return { start: normalizeTime(m[1], m[2]), end: m[3] ? normalizeTime(m[3], m[4]) : "", legacy: "" };
}

function TimeRangeSelect({ initial }: { initial: string }) {
  const parsed = parseTimeText(initial);
  const [start, setStart] = useState(parsed.start);
  const [end, setEnd] = useState(parsed.end);
  const [legacy, setLegacy] = useState(parsed.legacy);

  // 목록에 없는 기존 값(예: 14:05)도 선택지로 남겨 둠
  const startOptions = start && !TIME_OPTIONS.includes(start) ? [start, ...TIME_OPTIONS].sort() : TIME_OPTIONS;
  const endBase = TIME_OPTIONS.filter((t) => !start || t > start);
  const endOptions = end && !endBase.includes(end) ? [end, ...endBase].sort() : endBase;

  const value = legacy || (start ? (end ? `${start}~${end}` : start) : "");

  return (
    <div className="flex flex-col gap-1.5 text-sm font-medium">
      <span id="event-time-label">시간</span>
      <input type="hidden" name="time_text" value={value} />
      <div className="flex items-center gap-1" role="group" aria-labelledby="event-time-label">
        <select
          aria-label="시작 시간"
          className={timeSelectClass}
          value={legacy ? "__legacy" : start}
          onChange={(e) => {
            const v = e.target.value;
            setLegacy("");
            setStart(v === "__legacy" ? "" : v);
            if (!v || (end && end <= v)) setEnd("");
          }}
        >
          <option value="">시작</option>
          {legacy && <option value="__legacy">{legacy}</option>}
          {startOptions.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <span className="text-muted-foreground">~</span>
        <select
          aria-label="종료 시간"
          className={timeSelectClass}
          value={end}
          disabled={!start}
          onChange={(e) => setEnd(e.target.value)}
        >
          <option value="">종료</option>
          {endOptions.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
