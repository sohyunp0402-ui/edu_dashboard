import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";
import { demoFormOptions, loadDisplayReady, loadFormOptions } from "@/lib/training/programs";
import { currentYear, isSelectableYear } from "@/lib/training/schedule";
import { FormShell, LoadErrorNotice } from "../form-shell";
import { ProgramForm } from "../program-form";

export default async function NewProgramPage({ searchParams }: PageProps<"/training/programs/new">) {
  const params = await searchParams;
  const requested = Number(Array.isArray(params.year) ? params.year[0] : params.year);
  const year = isSelectableYear(requested) ? requested : currentYear();
  const from = params.from === "home" ? "home" : undefined;
  // 홈 달력에서 날짜를 골라 들어온 경우: 첫 차수 날짜·교육명 채우기
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
  const startParam = one(params.start);
  const endParam = one(params.end);
  const prefillStart = isDate(startParam) ? startParam : "";
  const prefillEnd = isDate(endParam) && endParam >= prefillStart ? endParam : prefillStart;
  const prefillName = one(params.name).slice(0, 100);

  const demoMode = isDemoMode();
  const [options, user, displayReady] = demoMode
    ? [{ ok: true as const, data: demoFormOptions() }, null, true]
    : await Promise.all([loadFormOptions(), getCurrentUser(), loadDisplayReady()]);

  return (
    <FormShell title="교육 등록" backYear={year}>
      {options.ok ? (
        <ProgramForm
          initial={{
            year,
            name: prefillName,
            training_type_id: "",
            category: "",
            purpose: "",
            target_criteria: "",
            is_mandatory: false,
            sessions: prefillStart
              ? [
                  {
                    start_date: prefillStart,
                    end_date: prefillEnd,
                    location: "",
                    owner_id: user?.id ?? "",
                    phase: "기획",
                    budget: "",
                    vendor_name: "",
                    center_name: "",
                    instructor_name: "",
                  },
                ]
              : [],
            color: "",
            displayReady,
          }}
          options={options.data}
          isAdmin={user?.role === "관리자"}
          demoMode={demoMode}
          from={from}
        />
      ) : (
        <LoadErrorNotice error={options} />
      )}
    </FormShell>
  );
}
