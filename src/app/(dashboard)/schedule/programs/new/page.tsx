import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";
import { demoFormOptions, loadFormOptions } from "@/lib/programs";
import { currentYear, isSelectableYear } from "@/lib/schedule";
import { FormShell, LoadErrorNotice } from "../form-shell";
import { ProgramForm } from "../program-form";

export default async function NewProgramPage({ searchParams }: PageProps<"/schedule/programs/new">) {
  const params = await searchParams;
  const requested = Number(Array.isArray(params.year) ? params.year[0] : params.year);
  const year = isSelectableYear(requested) ? requested : currentYear();

  const demoMode = isDemoMode();
  const [options, user] = demoMode
    ? [{ ok: true as const, data: demoFormOptions() }, null]
    : await Promise.all([loadFormOptions(), getCurrentUser()]);

  return (
    <FormShell title="교육 등록" backYear={year}>
      {options.ok ? (
        <ProgramForm
          initial={{
            year,
            name: "",
            training_type_id: "",
            category: "",
            purpose: "",
            target_criteria: "",
            is_mandatory: false,
            sessions: [],
          }}
          options={options.data}
          isAdmin={user?.role === "관리자"}
          demoMode={demoMode}
        />
      ) : (
        <LoadErrorNotice error={options} />
      )}
    </FormShell>
  );
}
