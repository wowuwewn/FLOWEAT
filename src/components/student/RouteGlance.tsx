"use client";
/**
 * "Where should I queue?" drawn twice the same way, on the student home and on the landing glance:
 * the hall map with a live route from the door to a line, and the six lines fastest first.
 */
import { useEffect, useRef, useState } from "react";
import { CommonsMap, fastestKiosk } from "@/components/map/CommonsMap";
import { QueueDots } from "@/components/student/Glance";
import { kioskById } from "@/core/layout";
import type { KioskView, ZoneView } from "@/core/world";
import { LIST_MAX_DOTS, lineGlyph, lineLabel } from "@/lib/crowd";
import { minuteRange } from "@/lib/format";

/** The six lines fastest first; the first is the one the map routes to (ties go nearer the door). */
export function fastestFirst(kiosks: KioskView[]): KioskView[] {
  const rows = [...kiosks].sort((a, b) => a.p50 - b.p50 || a.id.localeCompare(b.id));
  const best = fastestKiosk(kiosks) ?? rows[0];
  return best ? [best, ...rows.filter((k) => k.id !== best.id)] : rows;
}

export function RouteMapView({
  kiosks,
  zones,
  targetId,
  onSelect,
  interactive = true,
  highlightBrands = [],
  highlightLabels = {},
  className = "h-[min(34svh,270px)] min-h-[210px] short:h-[200px] short:min-h-0",
}: {
  kiosks: KioskView[];
  zones: ZoneView[];
  targetId: string;
  onSelect?: (id: string | null) => void;
  interactive?: boolean;
  highlightBrands?: string[];
  highlightLabels?: Record<string, string>;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className={`relative overflow-hidden bg-canvas ${className}`} data-testid="route-map">
      {size && size.h > 120 && (
        <CommonsMap
          kiosks={kiosks}
          selected={targetId}
          onSelect={onSelect}
          layer="queue"
          width={size.w}
          height={size.h}
          interactive={interactive}
          fitHalf={10.4}
          noticeTop={40}
          padBottom={10}
          highlightBrands={highlightBrands}
          highlightLabels={highlightLabels}
          zones={zones}
          animateRoute
        />
      )}
      <p className="pointer-events-none absolute top-2.5 left-3 flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[12.5px] font-semibold text-ink shadow-[0_1px_3px_rgba(16,24,40,.12)]" aria-live="polite">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-blue opacity-60 motion-reduce:hidden" />
          <span className="relative inline-flex size-2 rounded-full bg-blue" />
        </span>
        정문 → {kioskById(targetId)?.label} 줄
      </p>
    </div>
  );
}

/** One line in the fastest-first list: rank, where it stands (small plan), wait, people. Tappable when `onClick`. */
export function FastRow({ k, rank, first, on, onClick }: { k: KioskView; rank: number; first: boolean; on: boolean; onClick?: () => void }) {
  const spec = kioskById(k.id)!;
  const g = lineGlyph(k.people, k.inService, LIST_MAX_DOTS);
  const text = minuteRange(k.p20, k.p80);
  const label = `${rank}번째로 빠른 줄, ${spec.label} 키오스크, ${lineLabel(g)}, ${text}`;
  const cls = `flex min-h-[52px] w-full items-center gap-3 rounded-[var(--radius-tile)] px-3 py-1.5 text-left transition-colors short:min-h-[44px] ${on ? "bg-ice ring-2 ring-blue" : "bg-floor"}`;
  const body = (
    <>
      <span className={`num grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-bold ${first ? "bg-blue text-white" : "bg-white text-ink-3"}`}>{rank}</span>
      <SpotGlyph id={k.id} on={on} />
      <span className="min-w-0 flex-1">
        <span className={`num block text-[17px] leading-6 font-bold tracking-[-0.02em] ${first ? "text-blue-ink" : "text-ink"}`}>{text}</span>
        <span className="flex items-center gap-2">
          <span className="t-micro num text-ink-2" data-testid="kiosk-count">
            대기 {g.waiting}명
          </span>
          <QueueDots g={g} on={false} strong={first} />
        </span>
      </span>
      <span className="t-micro shrink-0 text-ink-3">{spec.label}</span>
    </>
  );
  return (
    <li>
      {onClick ? (
        <button data-kiosk={k.id} onClick={onClick} aria-pressed={on} aria-label={label} className={cls}>
          {body}
        </button>
      ) : (
        <div data-kiosk={k.id} aria-label={label} role="group" className={cls}>
          {body}
        </div>
      )}
    </li>
  );
}

/** Where a kiosk stands, drawn: the hall with six slots and the door gap at the bottom. */
export function SpotGlyph({ id, on }: { id: string; on: boolean }) {
  const col = id.startsWith("L") ? 0 : 1;
  const row = 3 - Number(id.slice(1));
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" className="shrink-0" aria-hidden>
      <path d="M9.5 28.5H1.5v-27h23v27h-8" fill="none" stroke={on ? "#1e62e6" : "#c3cad6"} strokeWidth="1.5" strokeLinejoin="round" />
      {[0, 1, 2].map((r) =>
        [0, 1].map((c) => <rect key={`${r}${c}`} x={c ? 14.5 : 4.5} y={4.5 + r * 7.5} width="7" height="5" rx="1.5" fill={r === row && c === col ? "#1e62e6" : "#dde2ea"} />),
      )}
    </svg>
  );
}

