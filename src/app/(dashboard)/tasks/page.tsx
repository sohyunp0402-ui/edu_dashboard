import { Kanban } from "lucide-react";
import { PagePlaceholder } from "@/components/page-placeholder";

export default function TasksPage() {
  return (
    <PagePlaceholder
      title="업무 보드"
      description="차수별 단계(기획·모집·운영·정산·완료)와 담당자별 업무를 칸반으로 관리합니다."
      icon={Kanban}
    />
  );
}
