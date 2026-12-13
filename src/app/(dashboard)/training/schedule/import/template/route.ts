import { buildTemplate } from "@/lib/training/excel-import";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";
import { loadImportContext } from "../context";

/** 엑셀 업로드 양식 다운로드 — 현재 등록된 교육 유형·담당자를 선택 목록으로 넣어 생성 */
export async function GET() {
  if (!isDemoMode() && !(await getCurrentUser())) {
    return new Response("로그인이 필요합니다.", { status: 401 });
  }

  const ctx = await loadImportContext();
  if (!ctx.ok) return new Response(ctx.error, { status: 500 });

  const buffer = await buildTemplate(
    ctx.ctx.types.map((t) => t.name),
    ctx.ctx.users.map((u) => u.name).sort((a, b) => a.localeCompare(b, "ko"))
  );

  const filename = encodeURIComponent("교육일정_업로드양식.xlsx");
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="upload_template.xlsx"; filename*=UTF-8''${filename}`,
      "Cache-Control": "no-store",
    },
  });
}
