"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";

export type EventState = { ok?: boolean; error?: string; at?: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MISSING_TABLE = ["42P01", "PGRST205"];
const MIGRATION_MSG = "외부 일정 기능을 쓰려면 Supabase SQL Editor에서 supabase/sql/009_calendar_events.sql 을 실행해주세요.";

const str = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function isRealDate(v: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return y >= 2000 && y <= 2100 && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** 외부 일정 등록·수정 (홈 월간 달력) */
export async function saveCalendarEvent(_prev: EventState, formData: FormData): Promise<EventState> {
  if (isDemoMode()) return { error: "미리보기에서는 저장되지 않습니다." };
  if (!(await getCurrentUser())) return { error: "로그인이 필요합니다." };

  const id = str(formData.get("id"), 40);
  if (id && !UUID.test(id)) return { error: "일정 정보가 올바르지 않습니다. 화면을 새로고침해주세요." };

  const title = str(formData.get("title"), 100);
  if (!title) return { error: "일정 제목을 입력해주세요." };

  const start = str(formData.get("start_date"), 10);
  const end = str(formData.get("end_date"), 10) || start;
  if (!isRealDate(start)) return { error: "시작일을 확인해주세요." };
  if (!isRealDate(end)) return { error: "종료일을 확인해주세요." };
  if (end < start) return { error: "종료일이 시작일보다 빠릅니다." };

  const color = str(formData.get("color"), 7);
  if (color && !/^#[0-9a-fA-F]{6}$/.test(color)) return { error: "색상이 올바르지 않습니다." };

  const row = {
    title,
    start_date: start,
    end_date: end,
    time_text: str(formData.get("time_text"), 50) || null,
    location: str(formData.get("location"), 200) || null,
    memo: str(formData.get("memo"), 2000) || null,
    color: color || null,
    updated_at: new Date().toISOString(),
  };

  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("calendar_events").update(row).eq("id", id).select("id")
    : await supabase.from("calendar_events").insert(row).select("id");
  if (error) {
    console.error(`외부 일정 저장 실패 (${error.code}): ${error.message}`);
    if (MISSING_TABLE.includes(error.code)) return { error: MIGRATION_MSG };
    return { error: `저장하지 못했습니다: ${error.message}` };
  }
  if (!data?.length) return { error: "일정을 찾지 못했습니다. 화면을 새로고침해주세요." };

  revalidatePath("/");
  return { ok: true, at: Date.now() };
}

/** 외부 일정 삭제 (등록한 본인 또는 관리자 — DB 권한으로 확인) */
export async function deleteCalendarEvent(_prev: EventState, formData: FormData): Promise<EventState> {
  if (isDemoMode()) return { error: "미리보기에서는 삭제되지 않습니다." };
  if (!(await getCurrentUser())) return { error: "로그인이 필요합니다." };

  const id = str(formData.get("id"), 40);
  if (!UUID.test(id)) return { error: "일정 정보가 올바르지 않습니다." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("calendar_events").delete().eq("id", id).select("id");
  if (error) {
    console.error(`외부 일정 삭제 실패 (${error.code}): ${error.message}`);
    if (MISSING_TABLE.includes(error.code)) return { error: MIGRATION_MSG };
    return { error: `삭제하지 못했습니다: ${error.message}` };
  }
  if (!data?.length) return { error: "삭제할 수 없습니다. 등록한 본인이나 관리자만 삭제할 수 있습니다." };

  revalidatePath("/");
  return { ok: true, at: Date.now() };
}
