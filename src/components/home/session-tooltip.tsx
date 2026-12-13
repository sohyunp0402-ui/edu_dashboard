"use client";

import { useCallback, useState } from "react";
import { dateRange, KEY_COLOR, sessionLabel, type CalEvent, type CalProgram, type CalSession } from "@/lib/calendar-utils";

type Tip =
  | { x: number; y: number; key: string; program: CalProgram; session: CalSession; event?: undefined }
  | { x: number; y: number; key: string; event: CalEvent; program?: undefined; session?: undefined }
  | null;
type TipBody = { key: string; program: CalProgram; session: CalSession } | { key: string; event: CalEvent };

/** 일정 위에 마우스를 올리면 상세 정보를 보여주는 떠 있는 상자 */
export function useSessionTooltip() {
  const [tip, setTip] = useState<Tip>(null);

  const handlers = useCallback(
    (body: TipBody) => ({
      onMouseEnter: (e: React.MouseEvent) => setTip({ x: e.clientX, y: e.clientY, ...body } as Tip),
      onMouseMove: (e: React.MouseEvent) =>
        setTip((t) => (t && t.key === body.key ? { ...t, x: e.clientX, y: e.clientY } : t)),
      onMouseLeave: () => setTip(null),
      onFocus: (e: React.FocusEvent) => {
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        setTip({ x: r.left, y: r.bottom, ...body } as Tip);
      },
      onBlur: () => setTip(null),
    }),
    []
  );
  const bind = useCallback(
    (program: CalProgram, session: CalSession) => handlers({ key: `s:${session.id}`, program, session }),
    [handlers]
  );
  const bindEvent = useCallback((event: CalEvent) => handlers({ key: `e:${event.id}`, event }), [handlers]);

  const node = tip ? <TooltipBox tip={tip} /> : null;
  return { bind, bindEvent, node, hide: () => setTip(null) };
}

function position(tip: NonNullable<Tip>, width: number): React.CSSProperties {
  const left = Math.min(tip.x + 14, (typeof window !== "undefined" ? window.innerWidth : 1200) - width - 8);
  const flipUp = typeof window !== "undefined" && tip.y > window.innerHeight - 220;
  return flipUp ? { left, bottom: window.innerHeight - tip.y + 14, width } : { left, top: tip.y + 16, width };
}

const BOX = "bg-popover text-popover-foreground pointer-events-none fixed z-50 rounded-lg border p-3 text-xs shadow-lg";

function TooltipBox({ tip }: { tip: NonNullable<Tip> }) {
  if (tip.event) return <EventBox tip={tip} event={tip.event} />;
  const p = tip.program!;
  const s = tip.session!;
  const style = position(tip, 288);

  const rows: [string, string][] = [
    ["일정", [sessionLabel(s.sessionNo, p.sessionTotal), dateRange(s, true)].filter(Boolean).join(" · ")],
    ["교육 대상", p.target || "—"],
    ["장소", s.location || "—"],
    ["유형", [p.typeName, p.category].filter(Boolean).join(" · ")],
    ["진행 단계", s.phase],
  ];

  return (
    <div
      role="tooltip"
      style={style}
      className={BOX}
    >
      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
        <span className="truncate">{p.name}</span>
      </p>
      {s.isKey && (
        <p className="mb-2 inline-block rounded px-1.5 py-0.5 text-[11px] font-medium text-white" style={{ backgroundColor: KEY_COLOR }}>
          ★ 주요 일정·시험
        </p>
      )}
      <dl className="grid grid-cols-[4.5rem_1fr] gap-x-2 gap-y-1">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="break-words">{v}</dd>
          </div>
        ))}
      </dl>
      {p.purpose && (
        <p className="text-muted-foreground mt-2 border-t pt-2 leading-relaxed">
          <span className="text-foreground font-medium">비고 </span>
          {p.purpose}
        </p>
      )}
      <p className="text-muted-foreground mt-2 text-[11px]">눌러서 수정·삭제</p>
    </div>
  );
}

function EventBox({ tip, event: e }: { tip: NonNullable<Tip>; event: CalEvent }) {
  const rows: [string, string][] = [
    ["일정", dateRange(e, true) + (e.time ? ` · ${e.time}` : "")],
    ["장소", e.location || "—"],
  ];
  return (
    <div role="tooltip" style={position(tip, 260)} className={BOX}>
      <p className="mb-1 text-[11px] font-medium text-slate-500">외부 일정</p>
      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: e.color }} />
        <span className="truncate">{e.title}</span>
      </p>
      <dl className="grid grid-cols-[3rem_1fr] gap-x-2 gap-y-1">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="break-words">{v}</dd>
          </div>
        ))}
      </dl>
      {e.memo && <p className="text-muted-foreground mt-2 border-t pt-2 leading-relaxed whitespace-pre-line">{e.memo}</p>}
      <p className="text-muted-foreground mt-2 text-[11px]">눌러서 수정·삭제</p>
    </div>
  );
}
