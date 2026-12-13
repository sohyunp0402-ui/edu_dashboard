"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";
import { PHASES, isSelectableYear } from "@/lib/training/schedule";
import { REVIEW_KEYS, emptyReview, type ProgramInput, type ProgramReview, type SessionInput } from "@/lib/training/programs";

export type FormState = { error?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MISSING_FN = ["PGRST202", "42883"];

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function isRealDate(v: string) {
  if (!DATE.test(v)) return false;
  const [y, m, d] = v.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** 만족도·응답 인원 형식 검사 (값을 정리하고, 문제가 있으면 안내 문구 반환) */
function checkReview(review: ProgramReview): string | null {
  if (review.satisfaction) {
    const n = Number(review.satisfaction);
    if (!Number.isFinite(n) || n < 0 || n > 5) return "전체 만족도는 0~5 사이 숫자로 입력해주세요.";
    review.satisfaction = String(Math.round(n * 100) / 100);
  }
  review.respondents = review.respondents.replace(/[,명\s]/g, "");
  if (review.respondents && !/^\d+$/.test(review.respondents)) return "응답 인원은 숫자로 입력해주세요.";
  return null;
}

/** 클라이언트에서 온 JSON 을 검사해 save_program 에 넘길 값으로 정리 */
function parsePayload(raw: unknown): { ok: true; value: ProgramInput } | { ok: false; error: string } {
  if (typeof raw !== "string") return { ok: false, error: "입력 값을 읽을 수 없습니다. 화면을 새로고침해주세요." };
  let p: Record<string, unknown>;
  try {
    p = JSON.parse(raw);
  } catch {
    return { ok: false, error: "입력 값을 읽을 수 없습니다. 화면을 새로고침해주세요." };
  }

  const id = p.id ? String(p.id) : undefined;
  if (id && !UUID.test(id)) return { ok: false, error: "교육 정보가 올바르지 않습니다. 화면을 새로고침해주세요." };

  const year = Number(p.year);
  if (!isSelectableYear(year)) return { ok: false, error: "연도를 확인해주세요." };

  const name = str(p.name, 100);
  if (!name) return { ok: false, error: "교육명을 입력해주세요." };

  const typeId = str(p.training_type_id, 40);
  if (!UUID.test(typeId)) return { ok: false, error: "교육 유형을 선택해주세요." };

  if (!Array.isArray(p.sessions)) return { ok: false, error: "차수 정보가 올바르지 않습니다." };
  if (p.sessions.length === 0) return { ok: false, error: "차수를 하나 이상 입력해주세요." };
  if (p.sessions.length > 50) return { ok: false, error: "차수는 50개까지 입력할 수 있습니다." };

  const sessions: SessionInput[] = [];
  for (const [i, s] of (p.sessions as Record<string, unknown>[]).entries()) {
    const no = i + 1;
    const sid = s.id ? String(s.id) : undefined;
    if (sid && !UUID.test(sid)) return { ok: false, error: `${no}차 정보가 올바르지 않습니다. 화면을 새로고침해주세요.` };

    const start = str(s.start_date, 10);
    const end = str(s.end_date, 10) || start;
    if (!isRealDate(start)) return { ok: false, error: `${no}차 시작일을 입력해주세요.` };
    if (!isRealDate(end)) return { ok: false, error: `${no}차 종료일이 올바르지 않습니다.` };
    if (end < start) return { ok: false, error: `${no}차 종료일이 시작일보다 빠릅니다.` };

    const owner = str(s.owner_id, 40);
    if (owner && !UUID.test(owner)) return { ok: false, error: `${no}차 담당자를 다시 선택해주세요.` };

    const phase = str(s.phase, 10);
    if (!(PHASES as readonly string[]).includes(phase)) return { ok: false, error: `${no}차 진행 단계를 선택해주세요.` };

    const budget = str(s.budget, 20).replace(/,/g, "");
    if (budget && !/^\d+$/.test(budget)) return { ok: false, error: `${no}차 예산은 숫자(원)로 입력해주세요.` };

    sessions.push({
      id: sid,
      start_date: start,
      end_date: end,
      location: str(s.location, 200),
      owner_id: owner,
      phase: phase as SessionInput["phase"],
      budget,
      vendor_name: str(s.vendor_name, 100),
      center_name: str(s.center_name, 100),
      instructor_name: str(s.instructor_name, 100),
      is_key: s.is_key === true,
    });
  }

  // 교육 결과·회고 — 수정 화면에서만 보냄 (없으면 건드리지 않음)
  let review: ProgramReview | undefined;
  if (id && p.review && typeof p.review === "object") {
    review = emptyReview();
    const rawReview = p.review as Record<string, unknown>;
    for (const k of REVIEW_KEYS) review[k] = str(rawReview[k], 3000);
    const err = checkReview(review);
    if (err) return { ok: false, error: err };
  }

  // 표시 색상 (빈 값 = 교육 유형 색상)
  const color = str(p.color, 7);
  if (color && !/^#[0-9a-fA-F]{6}$/.test(color)) return { ok: false, error: "표시 색상이 올바르지 않습니다." };

  return {
    ok: true,
    value: {
      review,
      id,
      color,
      displayReady: p.displayReady === true,

      year,
      name,
      training_type_id: typeId,
      category: str(p.category, 50),
      purpose: str(p.purpose, 1000),
      target_criteria: str(p.target_criteria, 1000),
      is_mandatory: p.is_mandatory === true,
      sessions,
    },
  };
}

export async function saveProgram(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode()) {
    return { error: "미리보기에서는 저장되지 않습니다. Supabase를 연결한 뒤 사용해주세요." };
  }
  if (!(await getCurrentUser())) return { error: "로그인이 필요합니다." };

  const parsed = parsePayload(formData.get("payload"));
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  const { review, color, displayReady, ...program } = parsed.value;
  const { data: savedId, error } = await supabase.rpc("save_program", { p: program });
  if (error) {
    console.error(`교육 저장 실패 (${error.code}): ${error.message}`);
    if (MISSING_FN.includes(error.code)) {
      return { error: "DB에 저장 기능이 아직 없습니다. supabase/sql/005_program_form.sql 을 SQL Editor에서 실행해주세요." };
    }
    // save_program 이 raise 한 안내 문구는 그대로 보여줌
    if (error.code === "P0001") return { error: error.message };
    return { error: `저장하지 못했습니다: ${error.message}` };
  }

  const programId = typeof savedId === "string" ? savedId : program.id;
  // 홈 화면에서 들어왔으면 홈으로 돌아감
  const back = formData.get("from") === "home" ? "/" : `/training/schedule?year=${program.year}`;

  // 표시 색상·주요 일정 (008). 차수 번호는 save_program 이 입력 순서대로 1, 2, ... 로 매김
  if (displayReady && programId) {
    const keyNos = program.sessions.flatMap((s, i) => (s.is_key ? [i + 1] : []));
    const results = await Promise.all([
      supabase.from("programs").update({ color: color || null }).eq("id", programId),
      supabase.from("sessions").update({ is_key: false }).eq("program_id", programId).eq("is_key", true),
    ]);
    let displayError = results.find((r) => r.error)?.error ?? null;
    if (!displayError && keyNos.length) {
      const r = await supabase.from("sessions").update({ is_key: true }).eq("program_id", programId).in("session_no", keyNos);
      displayError = r.error;
    }
    if (displayError) {
      console.error(`표시 색상·주요 일정 저장 실패 (${displayError.code}): ${displayError.message}`);
      revalidatePath("/training/schedule");
      revalidatePath("/");
      // 새 교육은 이미 등록됐으니 다시 제출해 중복되지 않도록 수정 화면으로 이동
      if (!program.id) redirect(`/training/programs/${programId}`);
      return { error: `교육 정보와 차수는 저장됐지만, 표시 색상·주요 일정은 저장하지 못했습니다: ${displayError.message}` };
    }
  }

  // 교육 결과·회고 저장 (programs.review)
  if (review && program.id) {
    const { error: reviewError } = await supabase.from("programs").update({ review }).eq("id", program.id);
    if (reviewError) {
      console.error(`교육 회고 저장 실패 (${reviewError.code}): ${reviewError.message}`);
      revalidatePath("/training/schedule");
      const missing = ["42703", "PGRST204"].includes(reviewError.code);
      return {
        error: missing
          ? "교육 정보와 차수는 저장됐지만, 교육 결과·회고는 저장하지 못했습니다. supabase/sql/007_program_review.sql 을 SQL Editor에서 실행해주세요."
          : `교육 정보와 차수는 저장됐지만, 교육 결과·회고는 저장하지 못했습니다: ${reviewError.message}`,
      };
    }
  }

  revalidatePath("/training/schedule");
  revalidatePath("/");
  redirect(back);
}

export async function deleteProgram(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isDemoMode()) return { error: "미리보기에서는 삭제되지 않습니다." };

  const user = await getCurrentUser();
  if (!user || user.role !== "관리자") return { error: "교육 삭제는 관리자만 할 수 있습니다." };

  const id = formData.get("id");
  const year = Number(formData.get("year"));
  if (typeof id !== "string" || !UUID.test(id)) return { error: "교육 정보가 올바르지 않습니다." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("programs").delete().eq("id", id).select("id");
  if (error) {
    console.error(`교육 삭제 실패 (${error.code}): ${error.message}`);
    return { error: `삭제하지 못했습니다: ${error.message}` };
  }
  if (!data?.length) return { error: "삭제할 교육을 찾지 못했습니다. 화면을 새로고침해주세요." };

  revalidatePath("/training/schedule");
  revalidatePath("/");
  if (formData.get("from") === "home") redirect("/");
  redirect(isSelectableYear(year) ? `/training/schedule?year=${year}` : "/training/schedule");
}
