"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { previewImport, runImport, type ImportState, type PreviewState } from "./actions";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
function shortDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return `${y}.${m}.${d}(${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`;
}
const range = (a: string, b: string) => (a === b ? shortDate(a) : `${shortDate(a)} ~ ${shortDate(b)}`);

export function ImportView({ backYear, demoMode }: { backYear: number; demoMode: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, previewAction, previewing] = useActionState(previewImport, {} as PreviewState);
  const [importResult, importAction, importing] = useActionState(runImport, {} as ImportState);
  // 등록 결과는 그 결과를 만든 파일에만 표시 (다른 파일을 고르면 숨김)
  const [importedFile, setImportedFile] = useState<File | null>(null);
  const result: ImportState = importedFile && importedFile === file ? importResult : {};

  const send = (action: (fd: FormData) => void, f: File) => {
    const fd = new FormData();
    fd.set("file", f);
    startTransition(() => action(fd));
  };

  const onPick = (f: File | null) => {
    setFile(f);
    if (f) send(previewAction, f);
  };

  const programs = preview.programs ?? [];
  const newPrograms = programs.filter((p) => !p.duplicate);
  const dupPrograms = programs.filter((p) => p.duplicate);
  const errors = preview.errors ?? [];
  const warnings = preview.warnings ?? [];
  const byYear = new Map<number, { programs: number; sessions: number }>();
  for (const p of newPrograms) {
    const v = byYear.get(p.year) ?? { programs: 0, sessions: 0 };
    v.programs += 1;
    v.sessions += p.sessions.length;
    byYear.set(p.year, v);
  }
  const canImport = !!file && !!preview.programs && errors.length === 0 && newPrograms.length > 0 && !result.success;

  return (
    <div className="space-y-6">
      {demoMode && (
        <p className="text-muted-foreground rounded-lg border border-dashed px-4 py-2 text-sm">
          미리보기 모드입니다. 양식 다운로드와 파일 확인은 해볼 수 있지만 등록은 되지 않습니다.
        </p>
      )}

      <ol className="grid gap-3 md:grid-cols-3">
        <Step n={1} title="양식 내려받기">
          <p className="text-muted-foreground text-sm">현재 등록된 교육 유형·담당자가 선택 목록으로 들어 있습니다.</p>
          <a href="/training/schedule/import/template" className={buttonVariants({ variant: "outline", size: "sm" })} download>
            <Download />
            엑셀 양식 다운로드
          </a>
        </Step>
        <Step n={2} title="내용 적기">
          <p className="text-muted-foreground text-sm">
            ‘교육목록’ 시트에 <b>한 줄에 차수 하나</b>씩 적습니다. 시작일 기준으로 해당 연도·월에 들어갑니다. 예시는 ‘작성 예시’
            시트를 참고하세요.
          </p>
        </Step>
        <Step n={3} title="올리고 확인하기">
          <p className="text-muted-foreground text-sm">파일을 고르면 먼저 미리보기로 확인하고, 문제가 없을 때만 등록합니다.</p>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={(e) => {
              onPick(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
          <Button size="sm" onClick={() => inputRef.current?.click()} disabled={previewing || importing}>
            <Upload />
            {previewing ? "파일 확인 중..." : file ? "다른 파일 선택" : "엑셀 파일 업로드"}
          </Button>
        </Step>
      </ol>

      {preview.error && <Notice tone="error">{preview.error}</Notice>}

      {preview.programs && !preview.error && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <FileSpreadsheet className="text-muted-foreground size-4" />
            <span className="font-medium">{preview.fileName}</span>
            <span className="text-muted-foreground">· 입력 {preview.rowCount}줄</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Summary label="새로 등록" value={`교육 ${newPrograms.length}개`} sub={`차수 ${newPrograms.reduce((n, p) => n + p.sessions.length, 0)}개`} />
            <Summary label="이미 있음 (건너뜀)" value={`${dupPrograms.length}개`} sub="같은 연도·유형·교육명" />
            <Summary
              label="오류"
              value={`${errors.length}건`}
              sub={errors.length ? "고친 뒤 다시 올려주세요" : "없음"}
              tone={errors.length ? "error" : undefined}
            />
          </div>

          {byYear.size > 0 && (
            <p className="text-sm">
              등록될 연도:{" "}
              {[...byYear.entries()]
                .sort((a, b) => a[0] - b[0])
                .map(([y, v]) => `${y}년 교육 ${v.programs}개(차수 ${v.sessions}개)`)
                .join(", ")}
            </p>
          )}

          {errors.length > 0 && (
            <IssueList tone="error" title={`오류 ${errors.length}건 — 오류가 있으면 아무것도 등록되지 않습니다`} items={errors} />
          )}
          {warnings.length > 0 && <IssueList tone="warn" title={`확인 ${warnings.length}건 (등록은 됩니다)`} items={warnings} />}

          {programs.length > 0 && (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>연도</TableHead>
                    <TableHead>교육명</TableHead>
                    <TableHead>유형</TableHead>
                    <TableHead>대분류</TableHead>
                    <TableHead>일자</TableHead>
                    <TableHead>담당자</TableHead>
                    <TableHead>결과</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {programs.map((p) => (
                    <TableRow key={p.key} className={p.duplicate ? "text-muted-foreground" : undefined}>
                      <TableCell>{p.year}</TableCell>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <span className="size-2.5 rounded-full" style={{ backgroundColor: p.typeColor }} />
                          {p.typeName}
                        </span>
                      </TableCell>
                      <TableCell>{p.category || "—"}</TableCell>
                      <TableCell>
                        <ul className="space-y-0.5 text-xs whitespace-nowrap">
                          {p.sessions.map((s) => (
                            <li key={s.row}>
                              {p.sessions.length > 1 && <span className="text-muted-foreground mr-1">{s.no}차</span>}
                              {range(s.startDate, s.endDate)}
                              <span className="text-muted-foreground ml-1">· {s.phase}</span>
                            </li>
                          ))}
                        </ul>
                      </TableCell>
                      <TableCell className="text-xs">
                        {[...new Set(p.sessions.map((s) => s.ownerName ?? "미지정"))].join(", ")}
                      </TableCell>
                      <TableCell>
                        {p.duplicate ? (
                          <span className="text-xs">이미 있음 · 건너뜀</span>
                        ) : (
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                            새로 등록
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {result.error && <Notice tone="error">{result.error}</Notice>}
          {result.success ? (
            <Notice tone="success">
              {result.success}{" "}
              <Link href={`/training/schedule?year=${result.year}`} className="font-medium underline">
                {result.year}년 연간 일정 보기
              </Link>
            </Notice>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                disabled={!canImport || importing}
                onClick={() => {
                  if (!file) return;
                  setImportedFile(file);
                  send(importAction, file);
                }}
              >
                {importing ? "등록 중..." : `교육 ${newPrograms.length}개 등록`}
              </Button>
              <Link href={`/training/schedule?year=${backYear}`} className={buttonVariants({ variant: "ghost" })}>
                취소
              </Link>
              {errors.length > 0 && <span className="text-destructive text-sm">오류를 고친 파일을 다시 올려주세요.</span>}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-col items-start gap-2 rounded-lg border p-4">
      <p className="text-sm font-medium">
        <span className="bg-primary text-primary-foreground mr-2 inline-flex size-5 items-center justify-center rounded-full text-xs">
          {n}
        </span>
        {title}
      </p>
      {children}
    </li>
  );
}

function Summary({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: "error" }) {
  return (
    <div className={tone ? "rounded-lg border border-red-200 bg-red-50/60 p-4 dark:border-red-900 dark:bg-red-950/30" : "rounded-lg border p-4"}>
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className={tone ? "mt-1 text-xl font-semibold text-red-700 dark:text-red-300" : "mt-1 text-xl font-semibold"}>{value}</p>
      <p className="text-muted-foreground mt-0.5 text-xs">{sub}</p>
    </div>
  );
}

function IssueList({ tone, title, items }: { tone: "error" | "warn"; title: string; items: { row: number; message: string }[] }) {
  const cls =
    tone === "error"
      ? "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200"
      : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200";
  return (
    <div className={`rounded-lg border p-3 text-sm ${cls}`}>
      <p className="mb-1.5 flex items-center gap-1.5 font-medium">
        <AlertTriangle className="size-4" />
        {title}
      </p>
      <ul className="max-h-60 space-y-0.5 overflow-y-auto">
        {items.map((it, i) => (
          <li key={i}>
            <span className="mr-1.5 font-mono text-xs">{it.row}행</span>
            {it.message}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Notice({ tone, children }: { tone: "error" | "success"; children: React.ReactNode }) {
  return tone === "error" ? (
    <p className="text-destructive rounded-lg border border-red-200 p-3 text-sm dark:border-red-900">{children}</p>
  ) : (
    <p className="flex items-center gap-1.5 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/30 dark:text-green-200">
      <CheckCircle2 className="size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
