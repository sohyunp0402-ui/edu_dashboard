"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";
import { parseWorkbook, type PreviewProgram, type RowIssue } from "@/lib/training/excel-import";
import { loadImportContext } from "./context";

const MAX_BYTES = 3 * 1024 * 1024;

export type PreviewState = {
  error?: string;
  fileName?: string;
  rowCount?: number;
  errors?: RowIssue[];
  warnings?: RowIssue[];
  programs?: PreviewProgram[];
};

export type ImportState = {
  error?: string;
  success?: string;
  /** 등록 후 이동할 연도 */
  year?: number;
};

async function readUpload(formData: FormData) {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "업로드할 엑셀 파일을 선택해주세요." } as const;
  if (!/\.xlsx$/i.test(file.name)) return { error: "엑셀(.xlsx) 파일만 올릴 수 있습니다. .xls 파일은 엑셀에서 .xlsx로 다시 저장해주세요." } as const;
  if (file.size > MAX_BYTES) return { error: "파일이 너무 큽니다 (3MB까지). 파일을 나눠서 올려주세요." } as const;

  const ctx = await loadImportContext();
  if (!ctx.ok) return { error: ctx.error } as const;

  const parsed = await parseWorkbook(await file.arrayBuffer(), ctx.ctx);
  if ("fatal" in parsed) return { error: parsed.fatal } as const;
  return { file, parsed } as const;
}

/** 1단계: 파일을 해석해 미리보기만 돌려줌 (저장하지 않음) */
export async function previewImport(_prev: PreviewState, formData: FormData): Promise<PreviewState> {
  if (!isDemoMode() && !(await getCurrentUser())) return { error: "로그인이 필요합니다." };

  const result = await readUpload(formData);
  if ("error" in result) return { error: result.error };
  const { file, parsed } = result;

  if (parsed.rowCount === 0) {
    return { error: "‘교육목록’ 시트에 입력된 줄이 없습니다. 2번째 줄부터 내용을 적어주세요." };
  }
  return {
    fileName: file.name,
    rowCount: parsed.rowCount,
    errors: parsed.errors,
    warnings: parsed.warnings,
    programs: parsed.programs,
  };
}

/** 2단계: 같은 파일을 다시 해석해 오류가 없을 때만 한 번에 등록 */
export async function runImport(_prev: ImportState, formData: FormData): Promise<ImportState> {
  if (isDemoMode()) {
    return { error: "미리보기에서는 등록되지 않습니다. Supabase를 연결한 뒤 사용해주세요." };
  }
  if (!(await getCurrentUser())) return { error: "로그인이 필요합니다." };

  const result = await readUpload(formData);
  if ("error" in result) return { error: result.error };
  const { parsed } = result;

  if (parsed.errors.length) {
    return { error: `오류가 ${parsed.errors.length}건 있어 등록하지 않았습니다. 파일을 고친 뒤 다시 미리보기 해주세요.` };
  }
  if (parsed.inputs.length === 0) {
    return { error: "새로 등록할 교육이 없습니다. 모두 이미 등록된 교육입니다." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("import_programs", { p: parsed.inputs });

  let row: { imported_programs: number; imported_sessions: number; skipped_programs: number } | undefined;
  if (error && (error.code === "PGRST202" || error.code === "42883")) {
    // 006 일괄 등록 함수가 없으면 교육 등록 함수(save_program, 005)로 한 건씩 등록
    console.warn("import_programs 없음 — save_program 으로 한 건씩 등록합니다");
    let programs = 0;
    let sessions = 0;
    for (const input of parsed.inputs) {
      const r = await supabase.rpc("save_program", { p: input });
      if (r.error) {
        console.error(`엑셀 등록 실패 (${r.error.code}): ${r.error.message}`);
        if (programs > 0) revalidatePath("/training/schedule");
        return {
          error: `‘${input.name}’(${input.year}년) 등록 중 오류: ${r.error.message}${
            programs ? ` — 앞의 교육 ${programs}개는 등록됐습니다. 고친 뒤 같은 파일을 다시 올리면 등록된 교육은 건너뜁니다.` : ""
          }`,
        };
      }
      programs += 1;
      sessions += input.sessions.length;
    }
    row = { imported_programs: programs, imported_sessions: sessions, skipped_programs: 0 };
  } else if (error) {
    console.error(`엑셀 일괄 등록 실패 (${error.code}): ${error.message}`);
    if (error.code === "P0001") return { error: error.message };
    return { error: `등록하지 못했습니다: ${error.message}` };
  } else {
    row = (Array.isArray(data) ? data[0] : data) as typeof row;
  }

  revalidatePath("/training/schedule");

  // 가장 많이 등록된 연도로 이동
  const counts = new Map<number, number>();
  parsed.inputs.forEach((p) => counts.set(p.year, (counts.get(p.year) ?? 0) + 1));
  const year = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];

  const parts = [`교육 ${row?.imported_programs ?? 0}개(차수 ${row?.imported_sessions ?? 0}개)를 등록했습니다.`];
  const skipped = (row?.skipped_programs ?? 0) + parsed.programs.filter((p) => p.duplicate).length;
  if (skipped) parts.push(`이미 있던 ${skipped}개는 건너뛰었습니다.`);
  return { success: parts.join(" "), year };
}
