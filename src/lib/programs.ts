import { createClient } from "@/lib/supabase/server";
import { demoSchedule, type Phase } from "@/lib/schedule";

/** 폼에서 다루는 차수 한 줄 (id 가 없으면 새 차수) */
export type SessionInput = {
  id?: string;
  start_date: string;
  end_date: string;
  location: string;
  owner_id: string;
  phase: Phase;
  budget: string;
  vendor_name: string;
  center_name: string;
  instructor_name: string;
};

import { emptyReview, toReview, type ProgramReview } from "@/lib/review";
export { REVIEW_KEYS, emptyReview, toReview, type ProgramReview } from "@/lib/review";

/** 폼 전체 값 — save_program(p jsonb) 에 그대로 전달 */
export type ProgramInput = {
  id?: string;
  year: number;
  name: string;
  training_type_id: string;
  category: string;
  purpose: string;
  target_criteria: string;
  is_mandatory: boolean;
  sessions: SessionInput[];
  /** 교육 결과·회고. null = DB에 review 컬럼이 아직 없음(007 미실행) */
  review?: ProgramReview | null;
};

export type FormOptions = {
  types: { id: string; name: string; color: string }[];
  users: { id: string; name: string }[];
  categories: string[];
  vendors: string[];
  centers: string[];
  instructors: string[];
};

export type LoadError = { reason: "migration" | "error"; message: string };

const MISSING = ["42703", "42P01", "42883", "PGRST200", "PGRST202", "PGRST204"];

function toError(err: { code: string; message: string }): LoadError {
  console.error(`교육 폼 데이터 조회 실패 (${err.code}): ${err.message}`);
  return { reason: MISSING.includes(err.code) ? "migration" : "error", message: err.message };
}

const uniqSorted = (values: (string | null)[]) =>
  Array.from(new Set(values.filter((v): v is string => !!v && v.trim() !== ""))).sort((a, b) =>
    a.localeCompare(b, "ko")
  );

export async function loadFormOptions(): Promise<{ ok: true; data: FormOptions } | ({ ok: false } & LoadError)> {
  const supabase = await createClient();
  const [types, users, programs, vendors, centers, instructors] = await Promise.all([
    supabase.from("training_types").select("id, name, color").order("name"),
    supabase.rpc("user_display_names"),
    supabase.from("programs").select("category"),
    supabase.from("vendors").select("company_name"),
    supabase.from("training_centers").select("name"),
    supabase.from("instructors").select("name"),
  ]);
  const err = types.error ?? users.error ?? programs.error ?? vendors.error ?? centers.error ?? instructors.error;
  if (err) return { ok: false, ...toError(err) };

  return {
    ok: true,
    data: {
      types: types.data ?? [],
      users: ((users.data ?? []) as { id: string; name: string }[]).sort((a, b) =>
        a.name.localeCompare(b.name, "ko")
      ),
      categories: uniqSorted((programs.data ?? []).map((r) => r.category)),
      vendors: uniqSorted((vendors.data ?? []).map((r) => r.company_name)),
      centers: uniqSorted((centers.data ?? []).map((r) => r.name)),
      instructors: uniqSorted((instructors.data ?? []).map((r) => r.name)),
    },
  };
}

type ProgramRow = {
  id: string;
  year: number;
  name: string;
  training_type_id: string;
  category: string | null;
  purpose: string | null;
  target_criteria: string | null;
  is_mandatory: boolean;
  sessions: {
    id: string;
    session_no: number;
    start_date: string;
    end_date: string;
    location: string | null;
    owner_id: string | null;
    phase: Phase;
    budget: number | null;
    vendor: { company_name: string } | null;
    center: { name: string } | null;
    instructor: { name: string } | null;
  }[];
};

export async function loadProgram(
  id: string
): Promise<{ ok: true; data: ProgramInput | null } | ({ ok: false } & LoadError)> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("programs")
    .select(
      `id, year, name, training_type_id, category, purpose, target_criteria, is_mandatory,
       sessions (
         id, session_no, start_date, end_date, location, owner_id, phase, budget,
         vendor:vendors ( company_name ),
         center:training_centers ( name ),
         instructor:instructors ( name )
       )`
    )
    .eq("id", id)
    .maybeSingle();
  if (error) return { ok: false, ...toError(error) };
  if (!data) return { ok: true, data: null };

  // 회고는 따로 조회 — 007 SQL 전이라 컬럼이 없어도 수정 화면은 열리게
  const reviewRes = await supabase.from("programs").select("review").eq("id", id).maybeSingle();
  let review: ProgramReview | null;
  if (reviewRes.error) {
    if (!MISSING.includes(reviewRes.error.code)) return { ok: false, ...toError(reviewRes.error) };
    review = null;
  } else {
    review = toReview((reviewRes.data as { review?: unknown } | null)?.review);
  }

  const row = data as unknown as ProgramRow;
  return {
    ok: true,
    data: {
      id: row.id,
      year: row.year,
      name: row.name,
      training_type_id: row.training_type_id,
      category: row.category ?? "",
      purpose: row.purpose ?? "",
      target_criteria: row.target_criteria ?? "",
      is_mandatory: row.is_mandatory,
      review,
      sessions: [...row.sessions]
        .sort((a, b) => a.session_no - b.session_no)
        .map((s) => ({
          id: s.id,
          start_date: s.start_date,
          end_date: s.end_date,
          location: s.location ?? "",
          owner_id: s.owner_id ?? "",
          phase: s.phase,
          budget: s.budget ? String(s.budget) : "",
          vendor_name: s.vendor?.company_name ?? "",
          center_name: s.center?.name ?? "",
          instructor_name: s.instructor?.name ?? "",
        })),
    },
  };
}

// ------------------------------------------------------------
// 미리보기(데모)
// ------------------------------------------------------------
export function demoFormOptions(): FormOptions {
  const demo = demoSchedule();
  return {
    types: demo.types,
    users: [
      { id: "demo-u1", name: "김하늘" },
      { id: "demo-u2", name: "박지민" },
      { id: "demo-u3", name: "이서준" },
      { id: "demo-u4", name: "최유나" },
    ],
    categories: uniqSorted(demo.programs.map((p) => p.category)),
    vendors: ["한빛교육컨설팅"],
    centers: ["BGF 인재개발원"],
    instructors: ["정다은"],
  };
}

export function demoProgram(id: string): ProgramInput | null {
  const p = demoSchedule().programs.find((x) => x.id === id);
  if (!p) return null;
  const users = demoFormOptions().users;
  return {
    id: p.id,
    year: p.year,
    name: p.name,
    training_type_id: p.typeId,
    category: p.category ?? "",
    purpose: "",
    target_criteria: "",
    is_mandatory: false,
    review: {
      ...emptyReview(),
      ...(p.year < new Date().getFullYear()
        ? {
            satisfaction: "4.5",
            respondents: "24",
            survey_summary: "전반적으로 만족. 실습 시간이 더 필요하다는 의견 다수",
            next_actions: "실습 비중을 30% → 50%로 확대",
          }
        : {}),
    },
    sessions: p.sessions.map((s) => ({
      id: s.id,
      start_date: s.startDate,
      end_date: s.endDate,
      location: "",
      owner_id: users.find((u) => u.name === s.ownerName)?.id ?? "",
      phase: s.phase,
      budget: "",
      vendor_name: s.vendorName ?? "",
      center_name: s.centerName ?? "",
      instructor_name: s.instructorName ?? "",
    })),
  };
}
