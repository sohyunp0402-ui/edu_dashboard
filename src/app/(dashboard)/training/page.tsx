import { redirect } from "next/navigation";

// 교육 파트 첫 화면 = 연간 일정
export default function TrainingPage() {
  redirect("/training/schedule");
}
