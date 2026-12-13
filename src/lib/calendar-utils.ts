// 홈 달력·간트 차트 공용 (클라이언트·서버 모두 사용 — 서버 전용 모듈을 import 하지 않음)
import type { Phase } from "@/lib/training/phases";

export type CalSession = {
  id: string;
  sessionNo: number;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  location: string;
  phase: Phase;
  isKey: boolean;
};

export type CalProgram = {
  id: string;
  name: string;
  year: number;
  typeName: string;
  /** 표시 색상 (지정 색상 → 없으면 유형 색상) */
  color: string;
  category: string;
  purpose: string;
  target: string;
  sessions: CalSession[];
  /** 이 교육의 전체 차수 (기간 밖 포함). 1개면 차수를 표시하지 않음 */
  sessionTotal: number;
};

/** YYYY-MM (월 단위 위치) */
export type YearMonth = { y: number; m: number };

const pad = (n: number) => String(n).padStart(2, "0");
export const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
export const ymKey = ({ y, m }: YearMonth) => `${y}-${pad(m)}`;

export function addMonths({ y, m }: YearMonth, n: number): YearMonth {
  const idx = y * 12 + (m - 1) + n;
  return { y: Math.floor(idx / 12), m: (idx % 12) + 1 };
}

export const daysInMonth = ({ y, m }: YearMonth) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const monthStart = (ym: YearMonth) => iso(ym.y, ym.m, 1);
export const monthEnd = (ym: YearMonth) => iso(ym.y, ym.m, daysInMonth(ym));

export function parseYm(v: unknown): YearMonth | null {
  if (typeof v !== "string") return null;
  const m = v.match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  return y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 ? { y, m: mo } : null;
}

/** 한국 시간 기준 오늘 (YYYY-MM-DD) */
export const todaySeoul = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());

export function ymOf(date: string): YearMonth {
  return { y: Number(date.slice(0, 4)), m: Number(date.slice(5, 7)) };
}

/** 월 안의 주차 (1~7일=1주, 8~14일=2주, 15~21일=3주, 22~28일=4주, 29일~=5주) */
export const weekOfMonth = (day: number) => Math.min(5, Math.ceil(day / 7));

export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
export function weekday(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}
export function shortDate(date: string, withYear = false) {
  const [y, m, d] = date.split("-").map(Number);
  return `${withYear ? `${y}.` : ""}${m}.${d}(${weekday(date)})`;
}
export function dateRange(s: Pick<CalSession, "startDate" | "endDate">, withYear = false) {
  return s.startDate === s.endDate
    ? shortDate(s.startDate, withYear)
    : `${shortDate(s.startDate, withYear)} ~ ${shortDate(s.endDate, s.startDate.slice(0, 4) !== s.endDate.slice(0, 4))}`;
}

/** 주요 일정·시험 강조 색상 */
export const KEY_COLOR = "#e11d48";

/** 외부 일정 (홈 월간 달력 전용 — 연간 일정·간트 차트에는 나오지 않음) */
export type CalEvent = {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  time: string;
  location: string;
  memo: string;
  color: string;
  /** 지금 사용자가 삭제할 수 있는지 (등록한 본인 또는 관리자) */
  canDelete: boolean;
};

/** 외부 일정 기본 색상 */
export const EVENT_COLOR = "#475569";

/** 차수 표시 — 한 해에 한 번만 하는 교육(일정 1개)이면 차수를 표시하지 않음 */
export const sessionLabel = (no: number, total: number) => (total > 1 ? `${no}차` : "");
/** "교육명 2차" / 일정이 하나면 "교육명" */
export const nameWithSession = (name: string, no: number, total: number) =>
  total > 1 ? `${name} ${no}차` : name;
