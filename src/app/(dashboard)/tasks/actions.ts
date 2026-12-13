"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";
import { isTaskStatus } from "@/lib/task-status";

export type TaskUpdateResult = { ok: true } | { ok: false; demo?: boolean; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function guard(id: string): Promise<TaskUpdateResult | null> {
  if (isDemoMode()) return { ok: false, demo: true, error: "미리보기에서는 저장되지 않습니다." };
  if (!(await getCurrentUser())) return { ok: false, error: "로그인이 필요합니다." };
  if (!UUID.test(id)) return { ok: false, error: "업무 정보가 올바르지 않습니다. 화면을 새로고침해주세요." };
  return null;
}

/** 업무 칸 옮기기 (진행 전 / 진행 중 / 완료) */
export async function updateTaskStatus(id: string, status: string): Promise<TaskUpdateResult> {
  const denied = await guard(id);
  if (denied) return denied;
  if (!isTaskStatus(status)) return { ok: false, error: "상태 값이 올바르지 않습니다." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").update({ status }).eq("id", id).select("id");
  if (error) {
    console.error("업무 상태 변경 실패", { code: error.code, message: error.message });
    if (error.code === "42703" || error.code === "PGRST204") {
      return { ok: false, error: "DB에 업무 상태 기능이 아직 없습니다. supabase/sql/010_task_board.sql 을 실행해주세요." };
    }
    return { ok: false, error: `저장하지 못했습니다: ${error.message}` };
  }
  if (!data?.length) return { ok: false, error: "업무를 찾을 수 없습니다. 화면을 새로고침해주세요." };
  revalidatePath("/tasks");
  return { ok: true };
}

/** 업무 담당자 바꾸기 */
export async function updateTaskAssignee(id: string, assigneeId: string): Promise<TaskUpdateResult> {
  const denied = await guard(id);
  if (denied) return denied;
  if (assigneeId && !UUID.test(assigneeId)) return { ok: false, error: "담당자 정보가 올바르지 않습니다." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .update({ assignee_id: assigneeId || null })
    .eq("id", id)
    .select("id");
  if (error) {
    console.error("업무 담당자 변경 실패", { code: error.code, message: error.message });
    return { ok: false, error: `저장하지 못했습니다: ${error.message}` };
  }
  if (!data?.length) return { ok: false, error: "업무를 찾을 수 없습니다. 화면을 새로고침해주세요." };
  revalidatePath("/tasks");
  return { ok: true };
}
