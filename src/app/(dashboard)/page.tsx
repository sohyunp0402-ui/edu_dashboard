import { Home } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export default function HomePage() {
  return (
    <PagePlaceholder
      title="홈"
      description="기한이 지난 업무, 이번 주 마감 업무, 다가오는 교육을 한눈에 확인합니다."
      icon={Home}
    />
  );
}
