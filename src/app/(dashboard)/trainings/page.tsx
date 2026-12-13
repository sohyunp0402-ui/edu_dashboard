import { GraduationCap } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export default function TrainingsPage() {
  return (
    <PagePlaceholder
      title="교육 상세"
      description="교육별 기본정보와 업무 진행, 예산·자료·결과·회고·활동 로그를 한곳에서 확인합니다."
      icon={GraduationCap}
    />
  );
}
