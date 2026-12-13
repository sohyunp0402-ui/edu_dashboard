// 클라이언트·서버 공용 (서버 전용 모듈을 import 하지 않음)

/** 교육 결과·회고 (programs.review jsonb) */
export type ProgramReview = {
  satisfaction: string; // 전체 만족도 (5점 만점)
  respondents: string; // 응답 인원
  survey_summary: string; // 만족도 조사 결과
  content: string; // 강의 내용
  instructor_review: string; // 강사 평가
  feedback: string; // 교육생 후기
  issues: string; // 특이사항
  next_actions: string; // 다음 교육 반영 사항
  memo: string; // 기타 메모
};

export const REVIEW_KEYS = [
  "satisfaction",
  "respondents",
  "survey_summary",
  "content",
  "instructor_review",
  "feedback",
  "issues",
  "next_actions",
  "memo",
] as const satisfies readonly (keyof ProgramReview)[];

export const emptyReview = (): ProgramReview =>
  Object.fromEntries(REVIEW_KEYS.map((k) => [k, ""])) as ProgramReview;

/** DB 값(jsonb)을 폼 값으로 — 모르는 키는 버리고 빠진 키는 빈 값 */
export function toReview(raw: unknown): ProgramReview {
  const r = emptyReview();
  if (raw && typeof raw === "object") {
    for (const k of REVIEW_KEYS) {
      const v = (raw as Record<string, unknown>)[k];
      if (typeof v === "string" || typeof v === "number") r[k] = String(v);
    }
  }
  return r;
}
