"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";
import { isSelectableYear } from "@/lib/training/schedule";

export type CopyState = { error?: string; success?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 연간 일정 목록에서 선택한 교육 처리: 올해로 복사 / 다음 해로 복사 / 삭제(관리자) */
export async function bulkScheduleAction(prev: CopyState, formData: FormData): Promise<CopyState> {
  const mode = formData.get("mode");
  const year = Number(formData.get("year"));
  if (!isSelectableYear(year)) return { error: "연도가 올바르지 않습니다. 화면을 새로고침해주세요." };

  if (mode === "delete") return deletePrograms(formData.getAll("deleteId"));

  const copy = new FormData();
  for (const k of ["copyVendor", "copyCenter", "copyInstructor"]) {
    const v = formData.get(k);
    if (v) copy.set(k, v);
  }
  if (mode === "copyNext") {
    copy.set("targetYear", String(year + 1));
    for (const id of formData.getAll("nextId")) copy.append("programId", id);
  } else {
    copy.set("targetYear", String(year));
    for (const id of formData.getAll("thisId")) copy.append("programId", id);
  }
  return copyPreviousYearPrograms(prev, copy);
}

async function deletePrograms(raw: FormDataEntryValue[]): Promise<CopyState> {
  if (isDemoMode()) return { error: "미리보기에서는 삭제되지 않습니다." };
  const user = await getCurrentUser();
  if (!user || user.role !== "관리자") return { error: "교육 삭제는 관리자만 할 수 있습니다." };

  const ids = raw.filter((v): v is string => typeof v === "string");
  if (ids.length === 0) return { error: "삭제할 교육을 하나 이상 선택해주세요." };
  if (ids.length > 200 || !ids.every((id) => UUID.test(id))) {
    return { error: "선택한 교육 정보가 올바르지 않습니다. 화면을 새로고침해주세요." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("programs").delete().in("id", ids).select("id");
  if (error) {
    console.error("교육 일괄 삭제 실패", { code: error.code, message: error.message });
    return { error: `삭제하지 못했습니다: ${error.message}` };
  }
  revalidatePath("/training/schedule");
  revalidatePath("/");
  return { success: `교육 ${data?.length ?? 0}개를 삭제했습니다.` };
}

export async function copyPreviousYearPrograms(
  _prevState: CopyState,
  formData: FormData
): Promise<CopyState> {
  if (isDemoMode()) {
    return { error: "미리보기에서는 복사한 내용이 저장되지 않습니다. Supabase를 연결한 뒤 사용해주세요." };
  }

  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return { error: "로그인이 필요합니다." };
  }

  const targetYear = Number(formData.get("targetYear"));
  if (!isSelectableYear(targetYear)) {
    return { error: "복사할 연도가 올바르지 않습니다. 화면을 새로고침해주세요." };
  }

  const programIds = formData.getAll("programId").filter((v): v is string => typeof v === "string");
  if (programIds.length === 0) {
    return { error: "복사할 교육을 하나 이상 선택해주세요." };
  }
  if (programIds.length > 200 || !programIds.every((id) => UUID.test(id))) {
    return { error: "선택한 교육 정보가 올바르지 않습니다. 화면을 새로고침해주세요." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("copy_programs_to_year", {
    p_program_ids: programIds,
    p_target_year: targetYear,
    p_copy_vendor: formData.get("copyVendor") === "on",
    p_copy_center: formData.get("copyCenter") === "on",
    p_copy_instructor: formData.get("copyInstructor") === "on",
  });

  if (error) {
    console.error("전년도 교육 복사 실패", { code: error.code, message: error.message });
    if (error.code === "PGRST202" || error.code === "42883") {
      return { error: "DB에 복사 기능이 아직 없습니다. supabase/sql/004_annual_schedule.sql 을 SQL Editor에서 실행해주세요." };
    }
    return { error: `복사하지 못했습니다: ${error.message}` };
  }

  const result = (Array.isArray(data) ? data[0] : data) as
    | { copied_programs: number; copied_sessions: number; skipped_programs: number }
    | undefined;

  revalidatePath("/training/schedule");
  revalidatePath("/");

  const copied = result?.copied_programs ?? 0;
  const sessions = result?.copied_sessions ?? 0;
  const skipped = result?.skipped_programs ?? 0;
  const parts = [`${targetYear}년 계획으로 교육 ${copied}개(차수 ${sessions}개)를 등록했습니다.`];
  if (skipped > 0) parts.push(`이미 복사된 ${skipped}개는 건너뛰었습니다.`);
  return { success: parts.join(" ") };
}
