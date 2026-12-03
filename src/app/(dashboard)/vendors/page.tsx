import { Building2 } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export default function VendorsPage() {
  return (
    <PagePlaceholder
      title="업체·강사"
      description="업체·강사 목록과 상세 정보, 함께 진행한 교육 차수 이력을 관리합니다."
      icon={Building2}
    />
  );
}
