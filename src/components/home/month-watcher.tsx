"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { todaySeoul } from "@/lib/calendar-utils";

/** 화면을 켜 둔 채 날짜(월)가 바뀌면 달력이 자동으로 다음 달로 넘어가도록 새로고침 */
export function MonthWatcher({ today }: { today: string }) {
  const router = useRouter();
  useEffect(() => {
    const check = () => {
      if (todaySeoul() !== today) router.refresh();
    };
    const timer = setInterval(check, 5 * 60 * 1000);
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [today, router]);
  return null;
}
