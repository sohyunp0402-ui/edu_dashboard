import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/demo";
import { demoFormOptions } from "@/lib/training/programs";
import { demoSchedule } from "@/lib/training/schedule";
import { programKey, type ImportContext } from "@/lib/training/excel-import";

const todaySeoul = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());

/** 업로드 해석에 필요한 유형·담당자·기존 교육 목록 */
export async function loadImportContext(): Promise<{ ok: true; ctx: ImportContext } | { ok: false; error: string }> {
  if (isDemoMode()) {
    const opts = demoFormOptions();
    return {
      ok: true,
      ctx: {
        types: opts.types,
        users: opts.users,
        existingKeys: new Set(demoSchedule().programs.map((p) => programKey(p.year, p.typeId, p.name))),
        today: todaySeoul(),
      },
    };
  }

  const supabase = await createClient();
  const [types, users, programs] = await Promise.all([
    supabase.from("training_types").select("id, name, color").order("name"),
    supabase.rpc("user_display_names"),
    supabase.from("programs").select("year, training_type_id, name"),
  ]);
  const err = types.error ?? users.error ?? programs.error;
  if (err) {
    console.error(`엑셀 업로드 준비 실패 (${err.code}): ${err.message}`);
    return { ok: false, error: `데이터를 불러오지 못했습니다: ${err.message}` };
  }

  return {
    ok: true,
    ctx: {
      types: types.data ?? [],
      users: (users.data ?? []) as { id: string; name: string }[],
      existingKeys: new Set((programs.data ?? []).map((p) => programKey(p.year, p.training_type_id, p.name))),
      today: todaySeoul(),
    },
  };
}
