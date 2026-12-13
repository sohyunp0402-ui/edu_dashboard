// 업무 보드 데이터 (서버 전용)
import { createClient } from "@/lib/supabase/server";
import { loadSchedule, demoSchedule, type ScheduleProgram } from "@/lib/schedule";
import { TASK_STATUSES, type BoardTask, type TaskStatus } from "@/lib/task-status";

export type BoardProgram = ScheduleProgram & {
  counts: Record<TaskStatus, number>;
};

export type BoardUser = { id: string; name: string };

export type BoardListResult =
  | { ok: true; ready: boolean; programs: BoardProgram[] }
  | { ok: false; reason: "migration" | "error"; message: string };

const MISSING = ["42703", "42P01", "PGRST200", "PGRST204", "PGRST205"];
const emptyCounts = (): Record<TaskStatus, number> => ({ "진행 전": 0, "진행 중": 0, 완료: 0 });

/** 상단 목록: 그 해 연간 일정의 교육과 업무 진행 수 */
export async function loadBoardList(year: number): Promise<BoardListResult> {
  const schedule = await loadSchedule([year]);
  if (!schedule.ok) return schedule;
  const programs = schedule.data.programs
    .filter((p) => p.year === year)
    .sort((a, b) => firstDate(a).localeCompare(firstDate(b)) || a.name.localeCompare(b.name, "ko"));

  const sessionIds = programs.flatMap((p) => p.sessions.map((s) => s.id));
  const countsBySession = new Map<string, Record<TaskStatus, number>>();
  let ready = true;

  if (sessionIds.length > 0) {
    const supabase = await createClient();
    const { data, error } = await supabase.from("tasks").select("session_id, status").in("session_id", sessionIds);
    if (error) {
      if (!MISSING.includes(error.code)) {
        console.error("업무 수 조회 실패", { code: error.code, message: error.message });
        return { ok: false, reason: "error", message: error.message };
      }
      ready = false;
    }
    for (const row of (data ?? []) as { session_id: string; status: TaskStatus }[]) {
      const c = countsBySession.get(row.session_id) ?? emptyCounts();
      if (row.status in c) c[row.status] += 1;
      countsBySession.set(row.session_id, c);
    }
  }

  return {
    ok: true,
    ready,
    programs: programs.map((p) => {
      const counts = emptyCounts();
      for (const s of p.sessions) {
        const c = countsBySession.get(s.id);
        if (c) for (const k of TASK_STATUSES) counts[k] += c[k];
      }
      return { ...p, counts };
    }),
  };
}

export type BoardResult =
  | { ok: true; tasks: BoardTask[]; users: BoardUser[] }
  | { ok: false; reason: "migration" | "error"; message: string };

/** 선택한 교육의 업무 (모든 일정) */
export async function loadBoardTasks(sessionIds: string[]): Promise<BoardResult> {
  const supabase = await createClient();
  const [tasksRes, usersRes] = await Promise.all([
    sessionIds.length
      ? supabase
          .from("tasks")
          .select("id, session_id, phase, title, assignee_id, due_date, status, memo, created_at")
          .in("session_id", sessionIds)
          .order("due_date", { ascending: true, nullsFirst: false })
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    supabase.rpc("user_display_names"),
  ]);
  const err = tasksRes.error ?? usersRes.error;
  if (err) {
    console.error("업무 조회 실패", { code: err.code, message: err.message });
    return { ok: false, reason: MISSING.includes(err.code) ? "migration" : "error", message: err.message };
  }
  const users = ((usersRes.data ?? []) as BoardUser[]).sort((a, b) => a.name.localeCompare(b.name, "ko"));
  const names = new Map(users.map((u) => [u.id, u.name]));
  type Row = {
    id: string;
    session_id: string;
    phase: string;
    title: string;
    assignee_id: string | null;
    due_date: string | null;
    status: TaskStatus;
    memo: string | null;
  };
  return {
    ok: true,
    users,
    tasks: ((tasksRes.data ?? []) as Row[]).map((r) => ({
      id: r.id,
      sessionId: r.session_id,
      phase: r.phase,
      title: r.title,
      assigneeId: r.assignee_id,
      assigneeName: r.assignee_id ? (names.get(r.assignee_id) ?? null) : null,
      dueDate: r.due_date,
      status: r.status,
      memo: r.memo ?? "",
    })),
  };
}

function firstDate(p: ScheduleProgram) {
  return p.sessions[0]?.startDate ?? "9999";
}

// ------------------------------------------------------------
// 미리보기(데모) 데이터
// ------------------------------------------------------------
const DEMO_TEMPLATE: [string, string, number, "시작일" | "종료일"][] = [
  ["기획", "교육 기획안 작성·결재", -60, "시작일"],
  ["기획", "업체·강사 섭외 및 견적", -45, "시작일"],
  ["기획", "장소·숙박 예약", -40, "시작일"],
  ["모집", "대상자 선정 및 명단 확정", -30, "시작일"],
  ["모집", "교육 안내메일 발송", -21, "시작일"],
  ["운영", "교안·자료·물품 준비", -7, "시작일"],
  ["운영", "리마인드 안내", -3, "시작일"],
  ["운영", "출결 체크 및 현장 운영", 0, "시작일"],
  ["운영", "만족도 설문 및 결과보고서", 7, "시작일"],
  ["정산", "업체 정산 및 비용 처리", 30, "종료일"],
];

const DEMO_USERS: BoardUser[] = ["김하늘", "박지민", "이서준", "최유나"].map((name, i) => ({ id: `demo-u${i + 1}`, name }));

function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function demoBoardList(year: number): BoardListResult {
  const programs = demoSchedule()
    .programs.filter((p) => p.year === year)
    .sort((a, b) => firstDate(a).localeCompare(firstDate(b)));
  return {
    ok: true,
    ready: true,
    programs: programs.map((p) => {
      const counts = emptyCounts();
      for (const t of demoTasksFor(p)) counts[t.status] += 1;
      return { ...p, counts };
    }),
  };
}

export function demoBoard(program: ScheduleProgram): BoardResult {
  return { ok: true, users: DEMO_USERS, tasks: demoTasksFor(program) };
}

function demoTasksFor(p: ScheduleProgram): BoardTask[] {
  return p.sessions.flatMap((s) => {
    const owner = DEMO_USERS.find((u) => u.name === s.ownerName) ?? null;
    return DEMO_TEMPLATE.map(([phase, title, offset, base], i) => {
      const due = addDays(base === "종료일" ? s.endDate : s.startDate, offset);
      // 실제와 같이 처음에는 모두 '진행 전' (첫 교육만 몇 개 진행해 둔 모습)
      const status: TaskStatus = p.id.endsWith("-a") && s.sessionNo === 1 ? (i < 3 ? "완료" : i < 5 ? "진행 중" : "진행 전") : "진행 전";
      // 몇 개는 다른 담당자에게 나눠 둠 (담당자별 보기 확인용)
      const helper = i % 4 === 3 ? DEMO_USERS[(DEMO_USERS.indexOf(owner ?? DEMO_USERS[0]) + 1) % DEMO_USERS.length] : owner;
      return {
        id: `${s.id}-t${i + 1}`,
        sessionId: s.id,
        phase,
        title,
        assigneeId: helper?.id ?? null,
        assigneeName: helper?.name ?? null,
        dueDate: due,
        status,
        memo: "",
      };
    });
  });
}

