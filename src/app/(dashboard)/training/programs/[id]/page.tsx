import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";
import { demoFormOptions, demoProgram, loadFormOptions, loadProgram } from "@/lib/training/programs";
import { currentYear } from "@/lib/training/schedule";
import { FormShell, LoadErrorNotice } from "../form-shell";
import { ProgramForm } from "../program-form";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditProgramPage({ params, searchParams }: PageProps<"/training/programs/[id]">) {
  const { id } = await params;
  const from = (await searchParams).from === "home" ? "home" : undefined;
  const demoMode = isDemoMode();

  if (demoMode) {
    const program = demoProgram(id);
    return (
      <FormShell title={program ? `교육 수정 · ${program.name}` : "교육 수정"} backYear={program?.year ?? currentYear()}>
        {program ? (
          <ProgramForm initial={program} options={demoFormOptions()} isAdmin={false} demoMode from={from} />
        ) : (
          <NotFound />
        )}
      </FormShell>
    );
  }

  if (!UUID.test(id)) {
    return (
      <FormShell title="교육 수정" backYear={currentYear()}>
        <NotFound />
      </FormShell>
    );
  }

  const [program, options, user] = await Promise.all([loadProgram(id), loadFormOptions(), getCurrentUser()]);
  const failed = !program.ok ? program : !options.ok ? options : null;

  return (
    <FormShell
      title={program.ok && program.data ? `교육 수정 · ${program.data.name}` : "교육 수정"}
      backYear={program.ok && program.data ? program.data.year : currentYear()}
    >
      {failed ? (
        <LoadErrorNotice error={failed} />
      ) : program.ok && options.ok && program.data ? (
        <ProgramForm
          initial={program.data}
          options={options.data}
          isAdmin={user?.role === "관리자"}
          demoMode={false}
          from={from}
        />
      ) : (
        <NotFound />
      )}
    </FormShell>
  );
}

function NotFound() {
  return (
    <div className="space-y-2 rounded-lg border p-6 text-sm">
      <p>교육을 찾을 수 없습니다. 삭제되었거나 주소가 잘못되었을 수 있습니다.</p>
      <Link href="/training/schedule" className="underline">
        연간 일정으로 돌아가기
      </Link>
    </div>
  );
}
