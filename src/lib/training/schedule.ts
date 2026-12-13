import { createClient } from "@/lib/supabase/server";

import type { Phase } from "@/lib/training/phases";
export { PHASES, type Phase } from "@/lib/training/phases";

export type ScheduleSession = {
  id: string;
  sessionNo: number;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  phase: Phase;
  ownerName: string | null;
  vendorName: string | null;
  centerName: string | null;
  instructorName: string | null;
};

export type ScheduleProgram = {
  id: string;
  year: number;
  name: string;
  category: string | null;
  copiedFromId: string | null;
  typeId: string;
  typeName: string;
  typeColor: string;
  sessions: ScheduleSession[];
};

export type TrainingType = { id: string; name: string; color: string };

export type ScheduleData = {
  types: TrainingType[];
  programs: ScheduleProgram[];
};

export type ScheduleLoadResult =
  | { ok: true; data: ScheduleData }
  | { ok: false; reason: "migration" | "error"; message: string };

/** 한국 시간 기준 올해 */
export function currentYear() {
  return Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", year: "numeric" }).format(new Date())
  );
}

/** 연간 일정에서 화살표로 넘길 수 있는 연도 범위 */
export const MIN_YEAR = 2000;
export function maxYear() {
  return currentYear() + 5;
}
export function isSelectableYear(year: number) {
  return Number.isInteger(year) && year >= MIN_YEAR && year <= maxYear();
}

type Row = {
  id: string;
  year: number;
  name: string;
  category: string | null;
  copied_from_id: string | null;
  training_type_id: string;
  training_types: { name: string; color: string } | null;
  sessions: {
    id: string;
    session_no: number;
    start_date: string;
    end_date: string;
    phase: Phase;
    owner_id: string | null;
    vendor: { company_name: string } | null;
    center: { name: string } | null;
    instructor: { name: string } | null;
  }[];
};

export async function loadSchedule(years: number[]): Promise<ScheduleLoadResult> {
  const supabase = await createClient();

  // 담당자 이름: users 테이블은 관리자/본인만 읽을 수 있어서 이름만 공개하는 함수로 조회
  const [typesRes, programsRes, namesRes] = await Promise.all([
    supabase.from("training_types").select("id, name, color").order("name"),
    supabase
      .from("programs")
      .select(
        `id, year, name, category, copied_from_id, training_type_id,
         training_types ( name, color ),
         sessions (
           id, session_no, start_date, end_date, phase,
           owner_id,
           vendor:vendors ( company_name ),
           center:training_centers ( name ),
           instructor:instructors ( name )
         )`
      )
      .in("year", years)
      .order("name"),
    supabase.rpc("user_display_names"),
  ]);

  const err = typesRes.error ?? programsRes.error ?? namesRes.error;
  if (err) {
    // 004_annual_schedule.sql 을 아직 실행하지 않은 경우 (없는 열·테이블·관계·함수)
    const missing = ["42703", "42P01", "42883", "PGRST200", "PGRST202", "PGRST204"].includes(err.code);
    console.error("연간 일정 조회 실패", { code: err.code, message: err.message });
    return {
      ok: false,
      reason: missing ? "migration" : "error",
      message: err.message,
    };
  }

  const rows = (programsRes.data ?? []) as unknown as Row[];
  const ownerNames = new Map(
    ((namesRes.data ?? []) as { id: string; name: string }[]).map((u) => [u.id, u.name])
  );
  return {
    ok: true,
    data: {
      types: typesRes.data ?? [],
      programs: rows.map((r) => ({
        id: r.id,
        year: r.year,
        name: r.name,
        category: r.category,
        copiedFromId: r.copied_from_id,
        typeId: r.training_type_id,
        typeName: r.training_types?.name ?? "미지정",
        typeColor: r.training_types?.color ?? "#64748b",
        sessions: r.sessions
          .map((s) => ({
            id: s.id,
            sessionNo: s.session_no,
            startDate: s.start_date,
            endDate: s.end_date,
            phase: s.phase,
            ownerName: s.owner_id ? (ownerNames.get(s.owner_id) ?? null) : null,
            vendorName: s.vendor?.company_name ?? null,
            centerName: s.center?.name ?? null,
            instructorName: s.instructor?.name ?? null,
          }))
          .sort((a, b) => a.sessionNo - b.sessionNo),
      })),
    },
  };
}

// ------------------------------------------------------------
// 미리보기(데모) 데이터 — Supabase 설정 없이 화면을 볼 때만 사용
// ------------------------------------------------------------

const DEMO_TYPES: TrainingType[] = [
  { id: "t-new", name: "신입사원 입문", color: "#2563eb" },
  { id: "t-ret", name: "리텐션", color: "#16a34a" },
  { id: "t-job", name: "직무", color: "#f59e0b" },
  { id: "t-lead", name: "직책자", color: "#9333ea" },
  { id: "t-perf", name: "성과향상", color: "#dc2626" },
];

type DemoSeed = {
  key: string;
  name: string;
  category: string;
  typeId: string;
  // [월, 시작일, 일수, 담당자]
  sessions: [number, number, number, string][];
};

const DEMO_SEEDS: DemoSeed[] = [
  { key: "a", name: "신입사원 입문교육", category: "계층교육", typeId: "t-new", sessions: [[1, 13, 5, "김하늘"], [7, 6, 5, "김하늘"]] },
  { key: "b", name: "입사 1년차 리텐션 워크숍", category: "계층교육", typeId: "t-ret", sessions: [[3, 18, 2, "이서준"], [9, 16, 2, "이서준"]] },
  { key: "c", name: "엑셀 데이터 분석", category: "직무교육", typeId: "t-job", sessions: [[4, 8, 1, "박지민"], [10, 14, 1, "박지민"]] },
  { key: "d", name: "신임 팀장 리더십", category: "리더십교육", typeId: "t-lead", sessions: [[2, 24, 3, "최유나"]] },
  { key: "e", name: "성과관리 코칭", category: "리더십교육", typeId: "t-perf", sessions: [[5, 20, 1, "최유나"], [11, 11, 1, "최유나"]] },
  { key: "f", name: "보고서 작성 실무", category: "직무교육", typeId: "t-job", sessions: [[6, 10, 1, "박지민"]] },
  { key: "g", name: "중간관리자 갈등관리", category: "리더십교육", typeId: "t-lead", sessions: [[8, 26, 2, "이서준"]] },
];

const pad = (n: number) => String(n).padStart(2, "0");
function demoDate(year: number, month: number, day: number, plusDays = 0) {
  const d = new Date(Date.UTC(year, month - 1, day + plusDays));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function demoProgram(
  seed: DemoSeed,
  year: number,
  phase: (month: number) => Phase,
  copiedFromId: string | null,
  sessionCount = seed.sessions.length
): ScheduleProgram {
  const type = DEMO_TYPES.find((t) => t.id === seed.typeId)!;
  const id = `demo-${year}-${seed.key}`;
  return {
    id,
    year,
    name: seed.name,
    category: seed.category,
    copiedFromId,
    typeId: type.id,
    typeName: type.name,
    typeColor: type.color,
    sessions: seed.sessions.slice(0, sessionCount).map(([m, d, len, owner], i) => ({
      id: `${id}-s${i + 1}`,
      sessionNo: i + 1,
      startDate: demoDate(year, m, d),
      endDate: demoDate(year, m, d, len - 1),
      phase: phase(m),
      ownerName: owner,
      vendorName: i % 2 === 0 ? "한빛교육컨설팅" : null,
      centerName: len > 1 ? "BGF 인재개발원" : null,
      instructorName: i % 2 === 0 ? "정다은" : null,
    })),
  };
}

/** 데모: 작년은 전체 실적, 올해는 일부만 계획(미계획 발생), 내년은 한 과정만 계획 */
export function demoSchedule(): ScheduleData {
  const y = currentYear();
  const thisMonth = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", month: "numeric" }).format(new Date())
  );

  const programs: ScheduleProgram[] = [];
  for (const seed of DEMO_SEEDS) {
    programs.push(demoProgram(seed, y - 1, () => "완료", null));
  }
  for (const seed of DEMO_SEEDS.filter((s) => ["a", "b", "c", "d", "e"].includes(s.key))) {
    programs.push(
      demoProgram(
        seed,
        y,
        (m) => (m < thisMonth ? "완료" : m === thisMonth ? "운영" : "기획"),
        `demo-${y - 1}-${seed.key}`,
        seed.key === "c" ? 1 : undefined
      )
    );
  }
  programs.push({
    id: `demo-${y}-new`,
    year: y,
    name: "AI 업무활용 실습",
    category: "직무교육",
    copiedFromId: null,
    typeId: "t-job",
    typeName: "직무",
    typeColor: "#f59e0b",
    sessions: [
      {
        id: `demo-${y}-new-s1`,
        sessionNo: 1,
        startDate: demoDate(y, 9, 3),
        endDate: demoDate(y, 9, 3),
        phase: 9 < thisMonth ? "완료" : "기획",
        ownerName: "박지민",
        vendorName: null,
        centerName: null,
        instructorName: "정다은",
      },
    ],
  });
  programs.push(demoProgram(DEMO_SEEDS[0], y + 1, () => "기획", `demo-${y}-a`, 1));

  return { types: DEMO_TYPES, programs };
}
