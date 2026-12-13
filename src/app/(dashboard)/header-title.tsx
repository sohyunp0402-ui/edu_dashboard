"use client";

import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { partOfPath } from "@/lib/parts";

/** 헤더 제목: "인사지원팀 대시보드 › 교육" */
export function HeaderTitle({ appName }: { appName: string }) {
  const part = partOfPath(usePathname());
  return (
    <span className="text-muted-foreground flex flex-1 items-center gap-1 text-sm">
      {appName}
      {part && (
        <>
          <ChevronRight className="size-3.5" />
          <span className="text-foreground font-medium">{part.name}</span>
        </>
      )}
    </span>
  );
}
