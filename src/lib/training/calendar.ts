import { createClient } from "@/lib/supabase/server";
import type { Phase } from "@/lib/training/phases";
import { addMonths, EVENT_COLOR, iso, ymOf, type CalEvent, type CalProgram } from "@/lib/calendar-utils";

export type CalendarLoadResult =
  | { ok: true; programs: CalProgram[] }
  | { ok: false; message: string };

type Row = {
  id: string;
  session_no: number;
  start_date: string;
  end_date: string;
  location: string | null;
  phase: Phase;
  is_key?: boolean;
  program: {
    id: string;
    name: string;
    year: number;
    category: string | null;
    purpose: string | null;
    target_criteria: string | null;
    color?: string | null;
    training_types: { name: string; color: string } | null;
  } | null;
};

const MISSING = ["42703", "PGRST204", "PGRST200"];

/** from~to 기간과 겹치는 차수를 교육별로 묶어서 반환 */
export async function loadCalendar(from: string, to: string): Promise<CalendarLoadResult> {
  const supabase = await createClient();
  const select = (display: boolean) =>
    supabase
      .from("sessions")
      .select(
        `id, session_no, start_date, end_date, location, phase${display ? ", is_key" : ""},
         program:programs ( id, name, year, category, purpose, target_criteria${display ? ", color" : ""},
           training_types ( name, color ) )`
      )
      .lte("start_date", to)
      .gte("end_date", from)
      .order("start_date");

  let res = await select(true);
  // 008 SQL 전이면 표시 색상·주요 일정 없이 조회
  if (res.error && MISSING.includes(res.error.code)) res = await select(false);
  if (res.error) {
    console.error(`홈 달력 조회 실패 (${res.error.code}): ${res.error.message}`);
    return { ok: false, message: res.error.message };
  }

  const map = new Map<string, CalProgram>();
  for (const r of (res.data ?? []) as unknown as Row[]) {
    if (!r.program) continue;
    let p = map.get(r.program.id);
    if (!p) {
      p = {
        id: r.program.id,
        name: r.program.name,
        year: r.program.year,
        typeName: r.program.training_types?.name ?? "미지정",
        color: r.program.color || r.program.training_types?.color || "#64748b",
        category: r.program.category ?? "",
        purpose: r.program.purpose ?? "",
        target: r.program.target_criteria ?? "",
        sessions: [],
        sessionTotal: 1,
      };
      map.set(p.id, p);
    }
    p.sessions.push({
      id: r.id,
      sessionNo: r.session_no,
      startDate: r.start_date,
      endDate: r.end_date,
      location: r.location ?? "",
      phase: r.phase,
      isKey: r.is_key === true,
    });
  }
  // 교육별 전체 차수 (기간 밖 차수 포함) — 1개면 '1차' 표시를 생략
  const ids = [...map.keys()];
  if (ids.length) {
    const counts = await supabase.from("sessions").select("program_id").in("program_id", ids);
    if (counts.error) console.error(`차수 수 조회 실패 (${counts.error.code}): ${counts.error.message}`);
    const tally = new Map<string, number>();
    for (const r of (counts.data ?? []) as { program_id: string }[]) tally.set(r.program_id, (tally.get(r.program_id) ?? 0) + 1);
    for (const p of map.values()) p.sessionTotal = Math.max(tally.get(p.id) ?? 1, p.sessions.length);
  }
  return { ok: true, programs: sortPrograms([...map.values()]) };
}

/** 기간 안에서 먼저 시작하는 교육부터 */
export function sortPrograms(programs: CalProgram[]) {
  for (const p of programs) p.sessions.sort((a, b) => a.startDate.localeCompare(b.startDate));
  return programs.sort(
    (a, b) => a.sessions[0].startDate.localeCompare(b.sessions[0].startDate) || a.name.localeCompare(b.name, "ko")
  );
}

// ------------------------------------------------------------
// 미리보기(데모) — 오늘 기준으로 앞뒤 몇 달에 걸친 예시 일정
// ------------------------------------------------------------
export function demoCalendar(today: string, from: string, to: string): CalProgram[] {
  const base = ymOf(today);
  const at = (offset: number, day: number) => {
    const ym = addMonths(base, offset);
    return iso(ym.y, ym.m, day);
  };
  const s = (id: string, no: number, start: string, end: string, extra: Partial<CalProgram["sessions"][number]> = {}) => ({
    id,
    sessionNo: no,
    startDate: start,
    endDate: end,
    location: "BGF 인재개발원",
    phase: (end < today ? "완료" : start <= today ? "운영" : "모집") as Phase,
    isKey: false,
    ...extra,
  });
  const all: Omit<CalProgram, "sessionTotal">[] = [
    {
      id: "demo-2025-a",
      name: "신입사원 입문교육",
      year: base.y,
      typeName: "신입사원 입문",
      color: "#2563eb",
      category: "계층교육",
      purpose: "회사 이해·조직 적응, 기본 업무 역량 확보",
      target: "하반기 입사자 전원",
      sessions: [
        s("d1", 1, at(-1, 3), at(-1, 14)),
        s("d2", 2, at(0, 8), at(0, 19)),
        s("d3", 3, at(0, 22), at(0, 22), { isKey: true, location: "본사 대회의실" }),
      ],
    },
    {
      id: "demo-2025-b",
      name: "신임 팀장 리더십",
      year: base.y,
      typeName: "직책자",
      color: "#9333ea",
      category: "리더십교육",
      purpose: "성과 코칭·피드백 역량 강화",
      target: "올해 신규 보임 팀장",
      sessions: [s("d4", 1, at(0, 2), at(0, 4)), s("d5", 2, at(1, 15), at(1, 17))],
    },
    {
      id: "demo-2025-c",
      name: "데이터 리터러시",
      year: base.y,
      typeName: "직무",
      color: "#f59e0b",
      category: "직무교육",
      purpose: "엑셀·BI 기반 데이터 분석 실무",
      target: "희망 사원~과장",
      sessions: [
        s("d6", 1, at(0, 12), at(0, 12), { location: "온라인" }),
        s("d7", 2, at(1, 9), at(1, 9), { location: "온라인" }),
        s("d8", 3, at(2, 5), at(2, 5), { isKey: true, location: "온라인 (평가)" }),
      ],
    },
    {
      id: "demo-2025-d",
      name: "핵심인재 리텐션 프로그램",
      year: base.y,
      typeName: "리텐션",
      color: "#16a34a",
      category: "계층교육",
      purpose: "핵심인재 동기부여·경력 비전 수립",
      target: "핵심인재 풀 30명",
      sessions: [s("d9", 1, at(-1, 20), at(1, 10))],
    },
    {
      id: "demo-2025-e",
      name: "법정 의무교육",
      year: base.y,
      typeName: "직무",
      color: "#0891b2",
      category: "법정교육",
      purpose: "성희롱 예방·개인정보보호 등 법정 의무 이수",
      target: "전 임직원",
      sessions: [s("d10", 1, at(2, 1), at(2, 28)), s("d11", 2, at(-2, 25), at(-2, 25), { isKey: true })],
    },
  ];
  return sortPrograms(
    all
      .map((p) => ({
        ...p,
        sessionTotal: p.sessions.length,
        sessions: p.sessions.filter((x) => x.startDate <= to && x.endDate >= from),
      }))
      .filter((p) => p.sessions.length)
  );
}

// ------------------------------------------------------------
// 외부 일정 (calendar_events — 009)
// ------------------------------------------------------------
export type EventsLoadResult = { ready: boolean; events: CalEvent[]; error?: string };

type EventRow = {
  id: string;
  title: string;
  start_date: string;
  end_date: string;
  time_text: string | null;
  location: string | null;
  memo: string | null;
  color: string | null;
  created_by: string | null;
};

export async function loadEvents(
  from: string,
  to: string,
  user: { id: string; isAdmin: boolean } | null
): Promise<EventsLoadResult> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("calendar_events")
    .select("id, title, start_date, end_date, time_text, location, memo, color, created_by")
    .lte("start_date", to)
    .gte("end_date", from)
    .order("start_date");
  if (error) {
    // 009 SQL 전이면 테이블이 없음
    if (["42P01", "PGRST205", "PGRST200"].includes(error.code)) return { ready: false, events: [] };
    console.error(`외부 일정 조회 실패 (${error.code}): ${error.message}`);
    return { ready: true, events: [], error: error.message };
  }
  return {
    ready: true,
    events: ((data ?? []) as EventRow[]).map((r) => ({
      id: r.id,
      title: r.title,
      startDate: r.start_date,
      endDate: r.end_date,
      time: r.time_text ?? "",
      location: r.location ?? "",
      memo: r.memo ?? "",
      color: r.color || EVENT_COLOR,
      canDelete: !!user && (user.isAdmin || r.created_by === user.id),
    })),
  };
}

export function demoEvents(today: string, from: string, to: string): CalEvent[] {
  const base = ymOf(today);
  const at = (offset: number, day: number) => {
    const ym = addMonths(base, offset);
    return iso(ym.y, ym.m, day);
  };
  const all: CalEvent[] = [
    { id: "ev1", title: "교육업체 미팅", startDate: at(0, 16), endDate: at(0, 16), time: "14:00~15:30", location: "OO교육컨설팅 본사", memo: "내년 리더십 과정 제안 검토", color: EVENT_COLOR, canDelete: true },
    { id: "ev2", title: "HRD 콘퍼런스", startDate: at(0, 24), endDate: at(0, 25), time: "", location: "코엑스", memo: "", color: "#0f766e", canDelete: true },
    { id: "ev3", title: "연수원 답사", startDate: at(1, 6), endDate: at(1, 6), time: "10:00", location: "OO 연수원", memo: "", color: EVENT_COLOR, canDelete: true },
  ];
  return all.filter((e) => e.startDate <= to && e.endDate >= from);
}
