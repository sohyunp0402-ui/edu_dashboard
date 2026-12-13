"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import { TASK_STATUSES, type BoardTask, type TaskStatus } from "@/lib/task-status";
import { shortDate, todaySeoul } from "@/lib/calendar-utils";
import { updateTaskAssignee, updateTaskStatus, type TaskUpdateResult } from "./actions";

type BoardSession = { id: string; label: string; range: string };
type BoardProgramInfo = { id: string; name: string; typeColor: string; sessions: BoardSession[] };
type User = { id: string; name: string };

const NO_ONE = "__none";

const COLUMN_STYLE: Record<TaskStatus, { head: string; dot: string }> = {
  "진행 전": { head: "text-slate-700 dark:text-slate-300", dot: "bg-slate-400" },
  "진행 중": { head: "text-blue-700 dark:text-blue-300", dot: "bg-blue-500" },
  완료: { head: "text-emerald-700 dark:text-emerald-300", dot: "bg-emerald-500" },
};

export function KanbanBoard({
  program,
  initialTasks,
  users,
}: {
  program: BoardProgramInfo;
  initialTasks: BoardTask[];
  users: User[];
}) {
  const [tasks, setTasks] = useState(initialTasks);
  const [sessionId, setSessionId] = useState<string>(program.sessions.length > 1 ? "" : (program.sessions[0]?.id ?? ""));
  const [person, setPerson] = useState<string>("");
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  const [, startTransition] = useTransition();
  const today = todaySeoul();

  const inSession = tasks.filter((t) => !sessionId || t.sessionId === sessionId);
  const visible = inSession.filter((t) => !person || (t.assigneeId ?? NO_ONE) === person);

  // 담당자별 줄 (이름순, 미지정은 맨 아래)
  const lanes = useMemo(() => {
    const map = new Map<string, { key: string; name: string; tasks: BoardTask[] }>();
    for (const t of visible) {
      const key = t.assigneeId ?? NO_ONE;
      const lane = map.get(key) ?? { key, name: t.assigneeName ?? "담당자 미지정", tasks: [] };
      lane.tasks.push(t);
      map.set(key, lane);
    }
    return [...map.values()].sort((a, b) =>
      a.key === NO_ONE ? 1 : b.key === NO_ONE ? -1 : a.name.localeCompare(b.name, "ko")
    );
  }, [visible]);

  const people = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of inSession) map.set(t.assigneeId ?? NO_ONE, t.assigneeName ?? "담당자 미지정");
    return [...map.entries()].sort((a, b) => (a[0] === NO_ONE ? 1 : b[0] === NO_ONE ? -1 : a[1].localeCompare(b[1], "ko")));
  }, [inSession]);

  const countOf = (list: BoardTask[], s: TaskStatus) => list.filter((t) => t.status === s).length;

  /** 화면 먼저 바꾸고 저장. 실패하면 되돌림 (미리보기는 화면만 바뀜) */
  function apply(id: string, patch: Partial<BoardTask>, save: () => Promise<TaskUpdateResult>) {
    const before = tasks.find((t) => t.id === id);
    if (!before) return;
    setTasks((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    startTransition(async () => {
      const res = await save();
      if (res.ok) {
        setMessage(null);
        return;
      }
      if (res.demo) {
        setMessage({ kind: "info", text: "미리보기에서는 화면만 바뀌고 저장되지 않습니다." });
        return;
      }
      setTasks((list) => list.map((t) => (t.id === id ? before : t)));
      setMessage({ kind: "error", text: res.error });
    });
  }

  const move = (id: string, status: TaskStatus) => {
    const t = tasks.find((x) => x.id === id);
    if (!t || t.status === status) return;
    apply(id, { status }, () => updateTaskStatus(id, status));
  };

  const reassign = (id: string, assigneeId: string) => {
    const name = users.find((u) => u.id === assigneeId)?.name ?? null;
    apply(id, { assigneeId: assigneeId || null, assigneeName: name }, () => updateTaskAssignee(id, assigneeId));
  };

  const total = inSession.length;
  const done = countOf(inSession, "완료");

  return (
    <div className="space-y-3">
      {/* 선택한 교육 */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="size-3 rounded-full" style={{ backgroundColor: program.typeColor }} />
        <h2 className="text-lg font-semibold">{program.name}</h2>
        <Link
          href={`/schedule/programs/${program.id}`}
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs"
        >
          <Pencil className="size-3" />
          교육 정보
        </Link>
        <span className="text-muted-foreground text-sm">
          완료 {done}/{total}
          {total > 0 && ` (${Math.round((done / total) * 100)}%)`}
        </span>
      </div>

      {/* 일정(차수)·담당자 거르기 */}
      <div className="flex flex-wrap items-center gap-2">
        {program.sessions.length > 1 && (
          <div className="bg-muted inline-flex rounded-lg p-0.5" role="tablist" aria-label="일정 선택">
            <Chip active={!sessionId} onClick={() => setSessionId("")}>
              전체
            </Chip>
            {program.sessions.map((s) => (
              <Chip key={s.id} active={sessionId === s.id} onClick={() => setSessionId(s.id)} title={s.range}>
                {s.label}
              </Chip>
            ))}
          </div>
        )}
        {program.sessions.length === 1 && (
          <span className="text-muted-foreground text-xs">교육 일정 {program.sessions[0].range}</span>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-1">
          <span className="text-muted-foreground mr-1 text-xs">담당자</span>
          <Chip active={!person} onClick={() => setPerson("")} outline>
            전체
          </Chip>
          {people.map(([key, name]) => (
            <Chip key={key} active={person === key} onClick={() => setPerson(person === key ? "" : key)} outline>
              {name} <span className="opacity-60">{inSession.filter((t) => (t.assigneeId ?? NO_ONE) === key).length}</span>
            </Chip>
          ))}
        </div>
      </div>

      {message && (
        <p
          role="status"
          className={`rounded-md px-3 py-2 text-sm ${
            message.kind === "error"
              ? "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {message.text}
        </p>
      )}

      {total === 0 ? (
        <div className="text-muted-foreground rounded-lg border border-dashed py-12 text-center text-sm">
          이 교육에는 아직 업무가 없습니다.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <div className="min-w-[760px]">
            {/* 칸 머리 */}
            <div className="bg-muted/40 sticky top-0 z-10 grid grid-cols-[9rem_repeat(3,minmax(0,1fr))] border-b">
              <div className="text-muted-foreground px-3 py-2 text-xs font-medium">담당자</div>
              {TASK_STATUSES.map((s) => (
                <div key={s} className={`flex items-center gap-1.5 border-l px-3 py-2 text-sm font-medium ${COLUMN_STYLE[s].head}`}>
                  <span className={`size-2 rounded-full ${COLUMN_STYLE[s].dot}`} />
                  {s}
                  <span className="text-muted-foreground font-normal">{countOf(visible, s)}</span>
                </div>
              ))}
            </div>

            {/* 담당자별 줄 */}
            {lanes.map((lane) => {
              const laneDone = countOf(lane.tasks, "완료");
              return (
                <div key={lane.key} className="grid grid-cols-[9rem_repeat(3,minmax(0,1fr))] border-b last:border-b-0">
                  <div className="space-y-1 px-3 py-3">
                    <div className="text-sm font-medium">{lane.name}</div>
                    <div className="text-muted-foreground text-xs">
                      완료 {laneDone}/{lane.tasks.length}
                    </div>
                  </div>
                  {TASK_STATUSES.map((status, col) => {
                    const cellKey = `${lane.key}|${status}`;
                    const cards = lane.tasks.filter((t) => t.status === status);
                    return (
                      <div
                        key={status}
                        onDragOver={(e) => {
                          if (!dragId) return;
                          e.preventDefault();
                          setDropTarget(cellKey);
                        }}
                        onDragLeave={() => setDropTarget((d) => (d === cellKey ? null : d))}
                        onDrop={(e) => {
                          e.preventDefault();
                          const id = e.dataTransfer.getData("text/plain") || dragId;
                          setDropTarget(null);
                          setDragId(null);
                          if (id) move(id, status);
                        }}
                        className={`min-h-20 space-y-2 border-l p-2 transition-colors ${
                          dropTarget === cellKey ? "bg-blue-50 dark:bg-blue-950/30" : status === "완료" ? "bg-muted/20" : ""
                        }`}
                      >
                        {cards.map((t) => (
                          <TaskCard
                            key={t.id}
                            task={t}
                            users={users}
                            today={today}
                            sessionLabel={
                              program.sessions.length > 1 && !sessionId
                                ? (program.sessions.find((s) => s.id === t.sessionId)?.label ?? "")
                                : ""
                            }
                            dragging={dragId === t.id}
                            onDragStart={(e) => {
                              e.dataTransfer.setData("text/plain", t.id);
                              e.dataTransfer.effectAllowed = "move";
                              setDragId(t.id);
                            }}
                            onDragEnd={() => {
                              setDragId(null);
                              setDropTarget(null);
                            }}
                            onPrev={col > 0 ? () => move(t.id, TASK_STATUSES[col - 1]) : undefined}
                            onNext={col < TASK_STATUSES.length - 1 ? () => move(t.id, TASK_STATUSES[col + 1]) : undefined}
                            onAssign={(id) => reassign(t.id, id)}
                          />
                        ))}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      )}
      <p className="text-muted-foreground text-xs">
        카드를 끌어 다른 칸에 놓거나 카드의 ◀ ▶ 버튼으로 옮깁니다. 담당자는 카드 아래에서 바꿀 수 있습니다.
      </p>
    </div>
  );
}

function TaskCard({
  task,
  users,
  today,
  sessionLabel,
  dragging,
  onDragStart,
  onDragEnd,
  onPrev,
  onNext,
  onAssign,
}: {
  task: BoardTask;
  users: User[];
  today: string;
  sessionLabel: string;
  dragging: boolean;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onAssign: (assigneeId: string) => void;
}) {
  const isDone = task.status === "완료";
  const days = task.dueDate ? Math.round((Date.parse(task.dueDate) - Date.parse(today)) / 86400000) : null;
  const dueClass =
    isDone || days === null
      ? "text-muted-foreground"
      : days < 0
        ? "text-red-600 font-medium"
        : days <= 3
          ? "text-amber-600 font-medium"
          : "text-muted-foreground";
  const dueText =
    days === null ? "기한 없음" : isDone ? shortDate(task.dueDate!) : days < 0 ? `${-days}일 지남` : days === 0 ? "오늘" : `D-${days}`;

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={`bg-background group cursor-grab rounded-md border px-2.5 py-2 text-sm shadow-xs active:cursor-grabbing ${
        dragging ? "opacity-40" : ""
      }`}
    >
      <div className="flex items-start gap-1">
        <span className={`min-w-0 flex-1 leading-snug break-keep ${isDone ? "text-muted-foreground line-through" : ""}`}>
          {task.title}
        </span>
      </div>
      <div className="mt-1 flex items-center gap-1.5 text-xs">
        <span className="bg-muted text-muted-foreground rounded px-1 py-px">{task.phase}</span>
        {sessionLabel && <span className="text-muted-foreground">{sessionLabel}</span>}
        {task.dueDate && (
          <span className={dueClass} title={`기한 ${shortDate(task.dueDate, true)}`}>
            {dueText}
          </span>
        )}
      </div>
      <div className="mt-1.5 flex items-center gap-1">
        <select
          aria-label={`${task.title} 담당자`}
          value={task.assigneeId ?? ""}
          onChange={(e) => onAssign(e.target.value)}
          className="border-input bg-background text-muted-foreground h-6 min-w-0 flex-1 rounded border px-1 text-xs"
        >
          <option value="">담당자 미지정</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label={`${task.title} 이전 칸으로`}
          disabled={!onPrev}
          onClick={onPrev}
          className="hover:bg-muted text-muted-foreground inline-flex size-6 items-center justify-center rounded disabled:opacity-25"
        >
          <ChevronLeft className="size-3.5" />
        </button>
        <button
          type="button"
          aria-label={`${task.title} 다음 칸으로`}
          disabled={!onNext}
          onClick={onNext}
          className="hover:bg-muted text-muted-foreground inline-flex size-6 items-center justify-center rounded disabled:opacity-25"
        >
          <ChevronRight className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
  title,
  outline,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  title?: string;
  outline?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={active}
      onClick={onClick}
      className={
        outline
          ? `rounded-full border px-2.5 py-0.5 text-xs ${active ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted"}`
          : `rounded-md px-2.5 py-1 text-xs ${active ? "bg-background shadow-xs font-medium" : "text-muted-foreground hover:text-foreground"}`
      }
    >
      {children}
    </button>
  );
}
