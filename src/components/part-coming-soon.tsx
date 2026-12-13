import { getPart, type PartId } from "@/lib/parts";

/** 아직 화면이 없는 파트의 첫 화면 */
export function PartComingSoon({ partId }: { partId: PartId }) {
  const part = getPart(partId);
  const Icon = part.icon;
  return (
    <div className="flex h-full flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{part.name}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{part.summary}</p>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed py-24 text-center">
        <Icon className="text-muted-foreground size-10" />
        <p className="text-muted-foreground text-sm">{part.name} 파트 화면은 준비 중입니다.</p>
      </div>
    </div>
  );
}
