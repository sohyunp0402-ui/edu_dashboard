import { CalendarDays } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export default function SchedulePage() {
  return (
    <PagePlaceholder
      title="연간 일정"
      description="연도별 교육 일정을 캘린더·리스트로 보고, 전년도 실적과 비교합니다."
      icon={CalendarDays}
    />
  );
}
