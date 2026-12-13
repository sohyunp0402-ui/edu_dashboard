// 인사지원팀 파트 정의 — 사이드바·헤더·파트별 첫 화면이 모두 이 목록을 따른다.
// 새 파트 화면을 만들 때는 여기 status 를 "active" 로 바꾸고 menu 를 채우면 된다.
// (클라이언트 컴포넌트에서도 쓰므로 서버 전용 모듈을 import 하지 말 것)

import {
  BadgeDollarSign,
  Building2,
  CalendarDays,
  GraduationCap,
  Kanban,
  ListChecks,
  Scale,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

export type PartId = "training" | "recruiting" | "compensation" | "labor";

export type PartMenuItem = { title: string; href: string; icon: LucideIcon };

export type Part = {
  id: PartId;
  name: string;
  icon: LucideIcon;
  /** URL 최상위 경로 (예: /training) — 이 파트의 화면은 모두 이 아래에 둔다 */
  basePath: `/${string}`;
  /** active: 사용 중, planned: 준비 중(안내 화면만) */
  status: "active" | "planned";
  /** 준비 중 화면에 보여 줄 예정 기능 */
  summary: string;
  menu: PartMenuItem[];
};

export const PARTS: Part[] = [
  {
    id: "training",
    name: "교육",
    icon: GraduationCap,
    basePath: "/training",
    status: "active",
    summary: "연간 교육 일정, 교육 운영 업무, 교육생 이력, 업체·강사를 관리합니다.",
    menu: [
      { title: "연간 일정", href: "/training/schedule", icon: CalendarDays },
      { title: "업무 보드", href: "/training/tasks", icon: Kanban },
      { title: "교육 상세", href: "/training/details", icon: ListChecks },
      { title: "교육생 이력", href: "/training/trainees", icon: Users },
      { title: "업체·강사", href: "/training/vendors", icon: Building2 },
    ],
  },
  {
    id: "recruiting",
    name: "채용",
    icon: UserPlus,
    basePath: "/recruiting",
    status: "planned",
    summary: "채용 공고, 지원자 진행 단계, 면접 일정, 입사 예정자를 관리할 예정입니다.",
    menu: [],
  },
  {
    id: "compensation",
    name: "보상",
    icon: BadgeDollarSign,
    basePath: "/compensation",
    status: "planned",
    summary: "급여·상여, 평가 보상, 복리후생 일정과 진행 현황을 관리할 예정입니다.",
    menu: [],
  },
  {
    id: "labor",
    name: "노무",
    icon: Scale,
    basePath: "/labor",
    status: "planned",
    summary: "근태·휴가, 노사 협의, 노무 이슈와 법정 신고 일정을 관리할 예정입니다.",
    menu: [],
  },
];

export const TEAM_NAME = "인사지원팀";
export const APP_NAME = `${TEAM_NAME} 대시보드`;

export function getPart(id: PartId): Part {
  return PARTS.find((p) => p.id === id)!;
}

/** 현재 경로가 속한 파트 (홈·설정 등 공통 화면이면 null) */
export function partOfPath(pathname: string): Part | null {
  return PARTS.find((p) => pathname === p.basePath || pathname.startsWith(`${p.basePath}/`)) ?? null;
}
