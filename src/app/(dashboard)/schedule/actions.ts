"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";
import { isSelectableYear } from "@/lib/schedule";

export type CopyState = { error?: string; success?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  revalidatePath("/schedule");

  const copied = result?.copied_programs ?? 0;
  const sessions = result?.copied_sessions ?? 0;
  const skipped = result?.skipped_programs ?? 0;
  const parts = [`${targetYear}년 계획으로 교육 ${copied}개(차수 ${sessions}개)를 등록했습니다.`];
  if (skipped > 0) parts.push(`이미 복사된 ${skipped}개는 건너뛰었습니다.`);
  return { success: parts.join(" ") };
}
