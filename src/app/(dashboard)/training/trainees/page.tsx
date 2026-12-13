import { Users } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export default function TraineesPage() {
  return (
    <PagePlaceholder
      title="교육생 이력"
      description="사번으로 검색해 개인별 이수 이력과 필수 교육 미이수자 목록을 확인합니다."
      icon={Users}
    />
  );
}
