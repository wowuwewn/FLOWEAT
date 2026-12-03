/**
 * Small, prop-driven pieces of the student home's "before you go" block (kiosk lines, status pills,
 * seat counts). Shared by the student home (/app) and the entry page's live glance (/), so both show
 * the same numbers the same way. No data fetching here: everything comes in through props.
 */
import type { KioskView } from "@/core/world";
import { kioskById } from "@/core/layout";
import { LIST_MAX_DOTS, lineGlyph, lineLabel } from "@/lib/crowd";
import { minuteRange } from "@/lib/format";

/** Status = coloured dot + tinted pill + words; the words stay ink so they read on every tint (AA). */
export function StatusPill({ dot, bg, label, sub }: { dot: string; bg: string; text?: string; label: string; sub?: string }) {
  return (
    <span className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-semibold text-ink ${bg}`}>
      <span className={`size-2 rounded-full ${dot}`} aria-hidden />
      {label}
      {sub && <span className="num font-medium text-ink-2">· {sub}</span>}
    </span>
  );
}

/**
 * One kiosk line. With `onClick` it is a toggle button (student home); without it, a plain tile whose
 * reading is given to screen readers as text (entry page glance).
 */
export function KioskCell({ k, strong, on, onClick }: { k: KioskView; strong: boolean; on: boolean; onClick?: () => void }) {
  const spec = kioskById(k.id)!;
  const text = minuteRange(k.p20, k.p80);
  const g = lineGlyph(k.people, k.inService, LIST_MAX_DOTS);
  const tone = on ? "bg-ink text-white" : strong ? "bg-ice text-blue-ink" : "bg-floor text-ink";
  const label = `${spec.label}, ${text}, ${lineLabel(g)}${strong ? ", 빠른 편" : ""}`;
  const cls = `flex min-h-[68px] w-full flex-col justify-center rounded-[var(--radius-tile)] px-3 py-2.5 text-left transition-colors ${tone}`;
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-1">
        <span className="num text-[17px] leading-6 font-bold tracking-[-0.02em]">{text}</span>
        <span className={`t-micro num shrink-0 ${on ? "text-white/75" : strong ? "text-blue-ink" : "text-ink-3"}`}>{spec.shortLabel}</span>
      </span>
      <span className={`t-micro num mt-0.5 block ${on ? "text-white/80" : "text-ink-2"}`} data-testid="kiosk-count">
        대기 {g.waiting}명
      </span>
      <QueueDots g={g} on={on} strong={strong} />
    </>
  );
  if (!onClick) {
    return (
      <div data-kiosk={k.id} className={cls}>
        <span className="sr-only">{label}</span>
        <span aria-hidden className="contents">
          {body}
        </span>
      </div>
    );
  }
  return (
    <button onClick={onClick} aria-pressed={on} aria-label={label} data-kiosk={k.id} className={cls}>
      {body}
    </button>
  );
}

/** The line itself: a ring for the person ordering, one dot per person waiting (up to 8), then "+N". */
export function QueueDots({ g, on, strong }: { g: ReturnType<typeof lineGlyph>; on: boolean; strong: boolean }) {
  const c = on ? "bg-white" : strong ? "bg-blue" : "bg-ink-3";
  const ring = on ? "ring-white" : strong ? "ring-blue" : "ring-ink-2";
  return (
    <span className="mt-1.5 flex h-3 items-center gap-[3px]" aria-hidden data-testid="kiosk-dots" data-drawn={g.drawn} data-overflow={g.overflow}>
      {g.ordering && <span className={`mr-0.5 size-[7px] rounded-full ring-[1.5px] ${ring}`} />}
      {Array.from({ length: g.drawn }, (_, i) => (
        <span key={i} className={`size-[6px] rounded-full ${c}`} />
      ))}
      {g.overflow > 0 && <span className={`num ml-0.5 text-[11px] leading-3 font-bold ${on ? "text-white" : strong ? "text-blue-ink" : "text-ink-2"}`}>+{g.overflow}</span>}
      {!g.ordering && g.waiting === 0 && <span className={`text-[11px] leading-3 ${on ? "text-white/75" : "text-ink-3"}`}>비어 있음</span>}
    </span>
  );
}

export function SeatCount({ label, caption, n, unit, glyph, value }: { label: string; caption: string; n: number; unit: string; glyph: "seat" | "table"; value?: React.ReactNode }) {
  return (
    <div className="rounded-[var(--radius-tile)] bg-floor px-3.5 py-3">
      <p className="t-sub flex items-center gap-1.5 font-medium text-ink-2">
        <UnitMark unit={glyph} state="free" small />
        {label}
      </p>
      <p className="num mt-1">
        <span className={`text-[28px] leading-9 font-bold tracking-[-0.02em] ${n ? "text-free" : "text-ink-3"}`}>{value ?? n}</span>
        <span className="ml-0.5 text-[16px] font-semibold">{unit}</span>
      </p>
      <p className="t-micro text-ink-3">{caption}</p>
    </div>
  );
}

export type Cell = "free" | "busy" | "unsure";

/**
 * One cell per seating unit, cinema-seat-map style: free = green outline you could "pick",
 * taken = filled grey, unsure = dashed. The glyph inside says what the unit is (one seat / a 4-seat table).
 */
export function UnitMark({ unit, state, small }: { unit: "seat" | "table"; state: Cell; small?: boolean }) {
  const tone =
    state === "free" ? "border-2 border-free bg-free-bg text-free" : state === "busy" ? "border-2 border-transparent bg-[#d5d9df] text-[#8a919c]" : "border-2 border-dashed border-[#b9bfc8] bg-white text-[#a9afb8]";
  const sz = small ? "size-4 rounded-[4px] !border-[1.5px]" : unit === "seat" ? "size-[30px] rounded-[8px]" : "size-[38px] rounded-[9px]";
  return (
    <span className={`grid shrink-0 place-items-center ${sz} ${tone}`} aria-hidden>
      {!small && (
        <svg viewBox="0 0 20 20" className={unit === "seat" ? "size-4" : "size-5"}>
          {unit === "seat" ? (
            <path d="M6 4.5h8M5 9h10v4H5zM6.5 13v3M13.5 13v3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <rect x="6" y="6" width="8" height="8" rx="1.5" />
              <path d="M8.5 3h3M8.5 17h3M3 8.5v3M17 8.5v3" />
            </g>
          )}
        </svg>
      )}
    </span>
  );
}
