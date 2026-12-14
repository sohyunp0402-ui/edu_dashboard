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
  // 업무 리스트 순서(sort_order, 011) → 기한 → 만든 순서. 011 실행 전이면 순서 없이 조회
  const query = (withOrder: boolean) => {
    let q = supabase
      .from("tasks")
      .select(`id, session_id, phase, title, assignee_id, due_date, status, memo, created_at${withOrder ? ", sort_order" : ""}`)
      .in("session_id", sessionIds);
    if (withOrder) q = q.order("sort_order", { ascending: true, nullsFirst: false });
    return q.order("due_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: true });
  };
  const [firstTry, usersRes] = await Promise.all([
    sessionIds.length ? query(true) : Promise.resolve({ data: [], error: null }),
    supabase.rpc("user_display_names"),
  ]);
  const tasksRes =
    firstTry.error && (firstTry.error.code === "42703" || firstTry.error.code === "PGRST204") ? await query(false) : firstTry;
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
    tasks: ((tasksRes.data ?? []) as unknown as Row[]).map((r) => ({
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
// supabase/sql/011_task_list.sql 의 업무 리스트와 같게 유지
// supabase/sql/011_task_list.sql 의 업무 리스트와 같게 유지
const DEMO_TEMPLATE: [string, string][] = [
  ["기획", "교육 일정 확정"],
  ["기획", "e-HR 교육과정 추가"],
  ["기획", "교육과정(연수원) 선정"],
  ["기획", "예산 검토"],
  ["기획", "커리큘럼 기획"],
  ["기획", "교육 기획안 작성"],
  ["기획", "기획안 최종 보고"],
  ["기획", "교육대상자 1차 사전 안내"],
  ["기획", "사업주 훈련 서류 취합 (강의장 평면도, 강사 서류 등)"],
  ["기획", "사업주 훈련 과정인정 신청"],
  ["기획", "사업주 훈련 실시신고 신청"],
  ["기획", "교육 시행품의"],
  ["시행", "교육 리마인드 안내"],
  ["시행", "교육 안내자료 및 만족도 조사 제작"],
  ["시행", "조 및 숙소배정표 확정"],
  ["시행", "명찰 및 인쇄물 제작"],
  ["시행", "배너/현수막 제작"],
  ["시행", "간식 주문"],
  ["시행", "선물 준비"],
  ["시행", "사전 준비물 체크리스트 최종검토"],
  ["정산", "세금계산서 확인"],
  ["정산", "법인카드 사용 내역 확인"],
  ["정산", "교육 결과보고서 작성 + 보고"],
  ["정산", "일반비용 품의서 작성"],
  ["정산", "전표 상신 및 자금계획 반영 + 가마감 + 초과 신청(필요 시)"],
];

// supabase/sql/012_task_deadlines.sql 의 기한과 같게 유지 (순서대로)
const DEMO_DUE: ["시작일" | "종료일", number][] = [
  ...Array(7).fill(["시작일", -60]),
  ...Array(5).fill(["시작일", -30]),
  ["시작일", -14],
  ...Array(6).fill(["시작일", -7]),
  ["시작일", -1],
  ...Array(4).fill(["종료일", 7]),
  ["종료일", 14],
];

function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const DEMO_USERS: BoardUser[] = ["김하늘", "박지민", "이서준", "최유나"].map((name, i) => ({ id: `demo-u${i + 1}`, name }));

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
    return DEMO_TEMPLATE.map(([phase, title], i) => {
      const [base, offset] = DEMO_DUE[i];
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
        dueDate: addDays(base === "종료일" ? s.endDate : s.startDate, offset),
        status,
        memo: "",
      };
    });
  });
}

