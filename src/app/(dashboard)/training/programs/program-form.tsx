"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PHASES } from "@/lib/training/phases";
import type { FormOptions, ProgramInput, SessionInput } from "@/lib/training/programs";
import { emptyReview, type ProgramReview } from "@/lib/training/review";
import { deleteProgram, saveProgram, type FormState } from "./actions";

type SessionRow = SessionInput & { key: string };

let keySeq = 0;
const newKey = () => `row-${++keySeq}`;

const emptySession = (prev?: SessionRow): SessionRow => ({
  key: newKey(),
  start_date: "",
  end_date: "",
  location: prev?.location ?? "",
  owner_id: prev?.owner_id ?? "",
  phase: "기획",
  budget: "",
  vendor_name: prev?.vendor_name ?? "",
  center_name: prev?.center_name ?? "",
  instructor_name: prev?.instructor_name ?? "",
});

const selectClass = "border-input bg-background h-8 w-full rounded-lg border px-2 text-sm";
const textareaClass =
  "border-input bg-transparent placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-lg border px-2.5 py-1.5 text-sm outline-none focus-visible:ring-3";

const formatBudget = (v: string) => {
  const digits = v.replace(/[^\d]/g, "");
  return digits ? Number(digits).toLocaleString("ko-KR") : "";
};

const initialState: FormState = {};

export function ProgramForm({
  initial,
  options,
  isAdmin,
  demoMode,
  from,
}: {
  initial: ProgramInput;
  options: FormOptions;
  isAdmin: boolean;
  demoMode: boolean;
  /** 홈에서 들어왔으면 저장·취소 후 홈으로 */
  from?: "home";
}) {
  const isEdit = !!initial.id;
  const backHref = from === "home" ? "/" : `/training/schedule?year=${initial.year}`;
  const typeColor = (id: string) => options.types.find((t) => t.id === id)?.color ?? "#64748b";
  const [program, setProgram] = useState(() => ({ ...initial }));
  const [sessions, setSessions] = useState<SessionRow[]>(() =>
    initial.sessions.length
      ? initial.sessions.map((s) => ({ ...s, budget: formatBudget(s.budget), key: newKey() }))
      : [emptySession()]
  );
  const [state, formAction, pending] = useActionState(saveProgram, initialState);

  const removedSaved = initial.sessions.filter((s) => s.id && !sessions.some((r) => r.id === s.id)).length;

  const set = <K extends keyof ProgramInput>(k: K, v: ProgramInput[K]) => setProgram((p) => ({ ...p, [k]: v }));
  const setSession = (key: string, patch: Partial<SessionInput>) =>
    setSessions((rows) =>
      rows.map((r) => {
        if (r.key !== key) return r;
        const next = { ...r, ...patch };
        // 시작일만 넣으면 종료일도 같은 날로 (하루 교육)
        if (patch.start_date && (!r.end_date || r.end_date < patch.start_date)) next.end_date = patch.start_date;
        return next;
      })
    );

  // 교육 결과·회고 (수정 화면에서만). null = DB 준비 전(007 미실행)
  const [review, setReview] = useState<ProgramReview | null>(() =>
    initial.review === null ? null : { ...emptyReview(), ...initial.review }
  );
  const setReviewField = (k: keyof ProgramReview, v: string) => setReview((r) => (r ? { ...r, [k]: v } : r));

  const { review: _initialReview, ...programFields } = program;
  void _initialReview;
  const payload = JSON.stringify({
    ...programFields,
    ...(isEdit && review ? { review } : {}),
    sessions: sessions.map((row) => {
      const { key, ...s } = row;
      void key;
      return { ...s, budget: s.budget.replace(/,/g, "") };
    }),
  });

  return (
    <div className="space-y-6">
      {demoMode && (
        <p className="text-muted-foreground rounded-lg border border-dashed px-4 py-2 text-sm">
          미리보기에서는 입력은 해볼 수 있지만 저장되지 않습니다.
        </p>
      )}
      {isEdit && (
        <div className="flex justify-end">
          {isAdmin ? (
            <a
              href="#delete-program"
              className={buttonVariants({ variant: "destructive", size: "sm" })}
            >
              <Trash2 />
              교육 삭제
            </a>
          ) : (
            <span className="text-muted-foreground text-xs">교육 삭제는 관리자만 할 수 있습니다.</span>
          )}
        </div>
      )}

      <form action={formAction} className="space-y-6">
        <input type="hidden" name="payload" value={payload} />
        {from && <input type="hidden" name="from" value={from} />}

        <datalist id="category-options">
          {options.categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <datalist id="vendor-options">
          {options.vendors.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <datalist id="center-options">
          {options.centers.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <datalist id="instructor-options">
          {options.instructors.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>

        <section className="space-y-4 rounded-lg border p-4">
          <h2 className="font-medium">교육 기본 정보</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="교육명" required className="sm:col-span-2">
              <Input
                value={program.name}
                onChange={(e) => set("name", e.target.value)}
                maxLength={100}
                required
                placeholder="예: 신입사원 입문교육"
              />
            </Field>
            <Field label="연도" required>
              <Input
                type="number"
                value={program.year}
                onChange={(e) => set("year", Number(e.target.value))}
                min={2000}
                required
              />
            </Field>
            <Field label="교육 유형" required>
              <select
                className={selectClass}
                value={program.training_type_id}
                onChange={(e) => set("training_type_id", e.target.value)}
                required
              >
                <option value="">선택하세요</option>
                {options.types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="대분류" hint="선택 또는 입력">
              <Input
                list="category-options"
                value={program.category}
                onChange={(e) => set("category", e.target.value)}
                maxLength={50}
                placeholder="예: 계층교육"
              />
            </Field>
            <Field label="필수 교육" asDiv>
              <label className="flex h-8 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4"
                  checked={program.is_mandatory}
                  onChange={(e) => set("is_mandatory", e.target.checked)}
                />
                법정·필수 교육
              </label>
            </Field>
            <Field label="표시 색상" hint="홈 달력·간트 차트" asDiv>
              {program.displayReady ? (
                <div className="flex h-8 items-center gap-3 text-sm">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="size-4"
                      checked={!program.color}
                      onChange={(e) =>
                        set("color", e.target.checked ? "" : typeColor(program.training_type_id))
                      }
                    />
                    유형 색상
                  </label>
                  <input
                    type="color"
                    aria-label="표시 색상 선택"
                    className="h-7 w-10 cursor-pointer rounded border disabled:cursor-not-allowed disabled:opacity-60"
                    value={program.color || typeColor(program.training_type_id)}
                    onChange={(e) => set("color", e.target.value)}
                  />
                </div>
              ) : (
                <span className="text-muted-foreground text-xs leading-8">008 SQL 실행 후 설정할 수 있습니다</span>
              )}
            </Field>
            <Field label="교육 목적·방향성" hint="홈 간트 차트의 비고에 표시" className="sm:col-span-2 lg:col-span-4">
              <textarea
                className={textareaClass}
                rows={2}
                value={program.purpose}
                onChange={(e) => set("purpose", e.target.value)}
                maxLength={1000}
              />
            </Field>
            <Field label="대상 기준 (교육 대상)" className="sm:col-span-2 lg:col-span-4">
              <textarea
                className={textareaClass}
                rows={2}
                value={program.target_criteria}
                onChange={(e) => set("target_criteria", e.target.value)}
                maxLength={1000}
                placeholder="예: 2026년 상반기 입사자 전원"
              />
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">
              교육 일정
              {sessions.length > 1 && (
                <span className="text-muted-foreground text-sm font-normal"> · 차수 {sessions.length}개</span>
              )}
            </h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSessions((rows) => [...rows, emptySession(rows[rows.length - 1])])}
            >
              <Plus />
              {sessions.length > 1 ? "차수 추가" : "차수 추가 (같은 해 여러 번 진행 시)"}
            </Button>
          </div>

          {sessions.map((s, i) => {
            const canRemove = sessions.length > 1 && (!s.id || isAdmin);
            return (
              <div key={s.key} className="space-y-3 rounded-lg border p-4">
                {/* 일정이 하나면 차수 표시 없이 바로 입력 */}
                {sessions.length > 1 && (
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">{i + 1}차</h3>
                  {canRemove ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSessions((rows) => rows.filter((r) => r.key !== s.key))}
                    >
                      <Trash2 />
                      차수 삭제
                    </Button>
                  ) : (
                    s.id &&
                    sessions.length > 1 && (
                      <span className="text-muted-foreground text-xs">저장된 차수 삭제는 관리자만 가능</span>
                    )
                  )}
                </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="시작일" required>
                    <Input
                      type="date"
                      value={s.start_date}
                      onChange={(e) => setSession(s.key, { start_date: e.target.value })}
                      required
                    />
                  </Field>
                  <Field label="종료일" required>
                    <Input
                      type="date"
                      value={s.end_date}
                      min={s.start_date || undefined}
                      onChange={(e) => setSession(s.key, { end_date: e.target.value })}
                      required
                    />
                  </Field>
                  <Field label="담당자">
                    <select
                      className={selectClass}
                      value={s.owner_id}
                      onChange={(e) => setSession(s.key, { owner_id: e.target.value })}
                    >
                      <option value="">미지정</option>
                      {options.users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="진행 단계">
                    <select
                      className={selectClass}
                      value={s.phase}
                      onChange={(e) => setSession(s.key, { phase: e.target.value as SessionInput["phase"] })}
                    >
                      {PHASES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="장소">
                    <Input
                      value={s.location}
                      onChange={(e) => setSession(s.key, { location: e.target.value })}
                      maxLength={200}
                      placeholder="예: 본사 3층 교육장"
                    />
                  </Field>
                  <Field label="예산 (원)">
                    <Input
                      inputMode="numeric"
                      value={s.budget}
                      onChange={(e) => setSession(s.key, { budget: formatBudget(e.target.value) })}
                      placeholder="0"
                    />
                  </Field>
                  <Field label="업체" hint="없으면 새로 등록">
                    <Input
                      list="vendor-options"
                      value={s.vendor_name}
                      onChange={(e) => setSession(s.key, { vendor_name: e.target.value })}
                      maxLength={100}
                    />
                  </Field>
                  <Field label="연수원" hint="없으면 새로 등록">
                    <Input
                      list="center-options"
                      value={s.center_name}
                      onChange={(e) => setSession(s.key, { center_name: e.target.value })}
                      maxLength={100}
                    />
                  </Field>
                  <Field label="강사" hint="없으면 새로 등록">
                    <Input
                      list="instructor-options"
                      value={s.instructor_name}
                      onChange={(e) => setSession(s.key, { instructor_name: e.target.value })}
                      maxLength={100}
                    />
                  </Field>
                  {program.displayReady && (
                    <Field label="주요 일정" hint="간트 차트 강조" asDiv>
                      <label className="flex h-8 items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="size-4"
                          checked={!!s.is_key}
                          onChange={(e) => setSession(s.key, { is_key: e.target.checked })}
                        />
                        주요 일정·시험
                      </label>
                    </Field>
                  )}
                </div>
              </div>
            );
          })}
          <p className="text-muted-foreground text-xs">
            차수는 선택입니다. 같은 해에 여러 번 진행할 때만 ‘차수 추가’로 1차, 2차...를 나눠 입력하세요. 새 일정을 저장하면 교육 유형의
            체크리스트 업무가 마감일과 함께 자동으로 만들어집니다. 정산기한은 종료일 + 30일입니다.
          </p>
        </section>

        {isEdit && <ReviewSection review={review} onChange={setReviewField} />}

        {removedSaved > 0 && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            저장하면 기존 차수 {removedSaved}개가 삭제됩니다. 그 차수의 업무·교육생·첨부파일도 함께 삭제되며 되돌릴 수 없습니다.
          </p>
        )}
        {state.error && <p className="text-destructive text-sm">{state.error}</p>}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? "저장 중..." : isEdit ? "수정 저장" : "교육 등록"}
          </Button>
          <Link href={backHref} className={buttonVariants({ variant: "outline" })}>
            취소
          </Link>
        </div>
      </form>

      {isEdit && isAdmin && <DeleteProgram id={initial.id!} year={initial.year} name={initial.name} from={from} />}
    </div>
  );
}

const REVIEW_TEXT_FIELDS: { key: keyof ProgramReview; label: string; placeholder: string; rows: number }[] = [
  { key: "survey_summary", label: "만족도 조사 결과", placeholder: "예: 항목별 점수, 주요 응답 요약", rows: 3 },
  { key: "content", label: "강의 내용", placeholder: "예: 모듈 구성, 실습 내용, 사용 교재", rows: 3 },
  { key: "instructor_review", label: "강사 평가", placeholder: "예: 전달력·전문성, 재섭외 의향", rows: 2 },
  { key: "feedback", label: "교육생 후기", placeholder: "예: 인상 깊은 후기, 개선 요청", rows: 3 },
  { key: "issues", label: "특이사항", placeholder: "예: 불참자, 일정 변경, 시설 문제", rows: 2 },
  { key: "next_actions", label: "다음 교육 반영 사항", placeholder: "예: 실습 시간 확대, 사전 과제 추가", rows: 3 },
  { key: "memo", label: "기타 메모", placeholder: "", rows: 2 },
];

function ReviewSection({
  review,
  onChange,
}: {
  review: ProgramReview | null;
  onChange: (k: keyof ProgramReview, v: string) => void;
}) {
  return (
    <section className="space-y-4 rounded-lg border p-4">
      <div>
        <h2 className="font-medium">교육 결과·회고</h2>
        <p className="text-muted-foreground mt-0.5 text-xs">
          교육 전체(모든 차수)에 대한 결과를 기록합니다. 다음 해 교육을 기획할 때 참고하세요.
        </p>
      </div>
      {review === null ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          이 기능을 쓰려면 Supabase SQL Editor에서 <code>supabase/sql/007_program_review.sql</code> 을 한 번 실행해야 합니다.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="전체 만족도" hint="5점 만점">
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              max={5}
              step={0.01}
              value={review.satisfaction}
              onChange={(e) => onChange("satisfaction", e.target.value)}
              placeholder="예: 4.5"
            />
          </Field>
          <Field label="응답 인원" hint="명">
            <Input
              inputMode="numeric"
              value={review.respondents}
              onChange={(e) => onChange("respondents", e.target.value.replace(/[^\d]/g, ""))}
              placeholder="예: 24"
            />
          </Field>
          {REVIEW_TEXT_FIELDS.map((f) => (
            <Field key={f.key} label={f.label} className="sm:col-span-2 lg:col-span-4">
              <textarea
                className={textareaClass}
                rows={f.rows}
                value={review[f.key]}
                onChange={(e) => onChange(f.key, e.target.value)}
                maxLength={3000}
                placeholder={f.placeholder}
              />
            </Field>
          ))}
        </div>
      )}
    </section>
  );
}

function DeleteProgram({ id, year, name, from }: { id: string; year: number; name: string; from?: "home" }) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState(deleteProgram, initialState);

  return (
    <section id="delete-program" className="scroll-mt-6 space-y-2 rounded-lg border border-red-200 p-4 dark:border-red-900">
      <h2 className="text-sm font-medium text-red-700 dark:text-red-300">교육 삭제 (관리자)</h2>
      {!confirming ? (
        <Button type="button" variant="destructive" size="sm" onClick={() => setConfirming(true)}>
          <Trash2 />이 교육 삭제
        </Button>
      ) : (
        <form action={formAction} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="year" value={year} />
          {from && <input type="hidden" name="from" value={from} />}
          <p className="w-full text-sm">
            ‘{name}’과 모든 차수·업무·교육생·첨부파일이 삭제됩니다. 되돌릴 수 없습니다.
          </p>
          <Button type="submit" variant="destructive" size="sm" disabled={pending}>
            {pending ? "삭제 중..." : "삭제 확인"}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(false)}>
            취소
          </Button>
        </form>
      )}
      {state.error && <p className="text-destructive text-sm">{state.error}</p>}
    </section>
  );
}

function Field({
  label,
  hint,
  required,
  className,
  asDiv,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  className?: string;
  /** 안에 자체 label(체크박스 등)이 있을 때 label 중첩을 피하려고 div 로 렌더 */
  asDiv?: boolean;
  children: React.ReactNode;
}) {
  const Tag = asDiv ? "div" : "label";
  return (
    <Tag className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <span className="text-sm font-medium">
        {label}
        {required && <span className="text-destructive ml-0.5">*</span>}
        {hint && <span className="text-muted-foreground ml-1.5 text-xs font-normal">{hint}</span>}
      </span>
      {children}
    </Tag>
  );
}
