import { GraduationCap } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export default function TrainingsPage() {
  return (
    <PagePlaceholder
      title="교육 상세"
      description="차수 기본정보와 체크리스트·교육생·예산·자료·활동 로그 탭을 확인합니다."
      icon={GraduationCap}
    />
  );
}
