// 업무 보드 공통 타입 (클라이언트에서도 사용 — 서버 전용 모듈 import 금지)

export const TASK_STATUSES = ["진행 전", "진행 중", "완료"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const isTaskStatus = (v: unknown): v is TaskStatus =>
  typeof v === "string" && (TASK_STATUSES as readonly string[]).includes(v);

export type BoardTask = {
  id: string;
  sessionId: string;
  /** 업무 단계 (기획·모집·운영·정산·완료) — 카드에 작게 표시 */
  phase: string;
  title: string;
  assigneeId: string | null;
  assigneeName: string | null;
  dueDate: string | null;
  status: TaskStatus;
  memo: string;
};
