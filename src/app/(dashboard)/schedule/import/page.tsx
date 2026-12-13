import { isDemoMode } from "@/lib/demo";
import { currentYear, isSelectableYear } from "@/lib/schedule";
import { FormShell } from "../programs/form-shell";
import { ImportView } from "./import-view";

export default async function ImportPage({ searchParams }: PageProps<"/schedule/import">) {
  const params = await searchParams;
  const requested = Number(Array.isArray(params.year) ? params.year[0] : params.year);
  const backYear = isSelectableYear(requested) ? requested : currentYear();

  return (
    <FormShell title="엑셀로 교육 일괄 등록" backYear={backYear}>
      <ImportView backYear={backYear} demoMode={isDemoMode()} />
    </FormShell>
  );
}
