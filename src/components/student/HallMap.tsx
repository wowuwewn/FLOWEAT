"use client";
/**
 * The hall drawn flat, like a map app: counters along the back wall in the floor guide's colours,
 * seating zones with one cell per table (empty / can't tell / in use) and the empty count on the zone,
 * the six kiosks by the door with their queues and waits, a route from the door to one line, a legend.
 * Coordinates are schematic (same left/right/depth relations as src/core/layout.ts), not measured.
 */
import { FLOOR_GUIDE, ZONES } from "@/core/layout";
import type { KioskView, ZoneView } from "@/core/world";
import { getBrand } from "@/core/catalog";
import { minuteRange } from "@/lib/format";

const ACC = "#1e62e6";
const FREE = "#22a06b";
const FREE_INK = "#0e7a4c";
const TAKEN = "#e3e6ea";
/** queue bar: px per person waiting, and where it stops growing (the list has the exact number) */
const QUEUE_STEP = 4.5;
const QUEUE_CAP = 9;

const YELLOW = FLOOR_GUIDE.counters.filter((c) => c.band === "yellow");
const BLUE = FLOOR_GUIDE.counters.filter((c) => c.band === "blue");

/**
 * Zone boxes in map units (viewBox 0 31 390 386), placed where the guide's seating sits; "rest" is not
 * observed and not drawn. One cell = one table (or one seat by the window), so the green cells add up
 * to the number printed on the zone. `grid` = columns, rows, cell w/h, gaps.
 */
const ZONE_BOX: Record<string, { x: number; y: number; w: number; h: number; grid: [number, number, number, number, number, number]; top: number; label: "in" | "below" }> = {
  window: { x: 16, y: 104, w: 22, h: 132, grid: [2, 15, 7, 6.5, 4, 2], top: 6, label: "below" },
  center: { x: 52, y: 100, w: 134, h: 100, grid: [6, 4, 16, 12, 4, 4], top: 24, label: "in" },
  long: { x: 206, y: 104, w: 164, h: 96, grid: [4, 4, 32, 12, 6, 4], top: 24, label: "in" },
  booth: { x: 282, y: 212, w: 88, h: 56, grid: [6, 2, 10, 10, 4, 4], top: 24, label: "in" },
};

/** Deterministic shuffle of cell indexes (same zone → same pattern every render). */
function order(total: number, seed: string): number[] {
  let s = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7) || 7;
  const idx = Array.from({ length: total }, (_, i) => i);
  for (let i = total - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

/** Rough text width for the pill sizes (Hangul ≈ 1 em, digits/punctuation ≈ 0.6 em). */
const textW = (t: string, size: number) => [...t].reduce((w, c) => w + (/[가-힣]/.test(c) ? size : c === " " ? size * 0.3 : size * 0.6), 0);

export function HallMap({
  kiosks,
  zones,
  targetId,
  onSelect,
  className = "",
  fit = false,
}: {
  kiosks: KioskView[];
  zones: ZoneView[];
  targetId: string;
  onSelect?: (id: string) => void;
  className?: string;
  /** fill a fixed-size box (keeps proportions) instead of taking the width */
  fit?: boolean;
}) {
  const kx = (k: KioskView) => 195 + (k.side === "left" ? -30 : 30);
  const ky = (k: KioskView) => 364 - k.depth * 27;
  const target = kiosks.find((k) => k.id === targetId);
  const fastest = kiosks.find((k) => k.isFastest);
  // lines as quick as the fastest (the model's "similar") are tinted too, so not everyone heads to one line
  const similar = new Set(kiosks.filter((k) => k.similar).length <= 4 ? kiosks.filter((k) => k.similar).map((k) => k.id) : []);
  return (
    <svg viewBox="0 31 390 386" className={`block select-none ${fit ? "h-full w-full" : "h-auto w-full"} ${className}`} aria-hidden data-testid="hall-map">
      <defs>
        <filter id="hm-sh" x="-30%" y="-40%" width="160%" height="200%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#000" floodOpacity=".18" />
        </filter>
      </defs>
      <rect x="0" y="0" width="390" height="460" fill="#eef0f3" />
      {/* hall: the yellow (left) part reaches deeper than the blue (right) part, as on the floor guide */}
      <path d="M12 26 H258 V52 H378 V384 H12 Z" fill="#fff" stroke="#d5d9df" strokeWidth={1.5} />
      {YELLOW.map((c, i) => (
        <rect key={c.id} x={52 + i * 34} y={30} width={31} height={18} rx={3} fill="#f8edc9" />
      ))}
      {BLUE.map((c, i) => (
        <rect key={c.id} x={262 + i * 29} y={56} width={26} height={18} rx={3} fill="#dcebf8" />
      ))}
      <text x={154} y={64} textAnchor="middle" fontSize={12} fontWeight={600} fill="#6b5a1f">
        매장 카운터
      </text>
      <rect x={16} y={30} width={32} height={62} rx={3} fill="#f3e6dc" />
      <text x={32} y={65} textAnchor="middle" fontSize={12} fontWeight={600} fill="#7a5a44">
        카페
      </text>
      {/* the source of the numbers */}
      <g>
        <rect x={262} y={33} width={112} height={18} rx={9} fill="#fff" stroke="#d5d9df" />
        <rect x={271} y={38.5} width={9} height={7} rx={1.5} fill="none" stroke="#444" strokeWidth={1.3} />
        <path d="M280 42 l4 -2.5 v5 z" fill="#444" />
        <text x={288} y={46} fontSize={10.5} fontWeight={700} fill="#333">
          AI 카메라 집계
        </text>
      </g>

      {/* seating: one cell per table — green empty, white dashed can't tell, grey in use */}
      {zones.map((z) => {
        const b = ZONE_BOX[z.id];
        const spec = ZONES.find((x) => x.id === z.id);
        if (!b || !spec) return null;
        const [cols, rows, cw, ch, gx, gy] = b.grid;
        const cells = Math.min(z.tables, cols * rows);
        const ord = order(cells, z.id);
        const free = new Set(ord.slice(0, Math.min(cells, z.apparentlyEmpty)));
        const unsure = new Set(ord.slice(free.size, Math.min(cells, free.size + z.uncertain)));
        const single = spec.seatsPerTable === 1;
        const gridW = cols * cw + (cols - 1) * gx;
        const x0 = b.x + (b.w - gridW) / 2;
        return (
          <g key={z.id}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={8} fill="#f8f9fb" stroke="#e8ebef" />
            {Array.from({ length: cells }, (_, i) => {
              const cx = x0 + (i % cols) * (cw + gx);
              const cy = b.y + b.top + Math.floor(i / cols) * (ch + gy);
              return free.has(i) ? (
                <rect key={i} x={cx} y={cy} width={cw} height={ch} rx={2} fill={FREE} />
              ) : unsure.has(i) ? (
                <rect key={i} x={cx + 0.5} y={cy + 0.5} width={cw - 1} height={ch - 1} rx={2} fill="#fff" stroke="#8b9099" strokeDasharray="2 1.5" />
              ) : (
                <rect key={i} x={cx} y={cy} width={cw} height={ch} rx={2} fill={TAKEN} />
              );
            })}
            {b.label === "in" ? (
              <text x={b.x + 7} y={b.y + 17} fontSize={13.5} fontWeight={700} fill="#2b3038">
                {z.name}
                <tspan dx={5} fill={FREE_INK}>
                  빈 {z.apparentlyEmpty}
                  {single ? "석" : "개"}
                </tspan>
              </text>
            ) : (
              <text x={b.x - 1} y={b.y + b.h + 15} fontSize={12.5} fontWeight={700} fill="#2b3038">
                <tspan x={b.x - 1}>창가 1인석</tspan>
                <tspan x={b.x - 1} dy={15} fill={FREE_INK}>
                  빈 {z.apparentlyEmpty}석
                </tspan>
              </text>
            )}
          </g>
        );
      })}

      {/* kiosks by the door: the queue as one bar (longer = more people waiting), the wait at its end */}
      {kiosks.map((k) => {
        const s = k.side === "left" ? -1 : 1;
        const x = kx(k);
        const y = ky(k);
        const on = k.id === targetId;
        const alt = !on && similar.has(k.id);
        const len = Math.min(k.people, QUEUE_CAP) * QUEUE_STEP;
        const b0 = x + s * 11;
        const end = b0 + s * (len + (len ? 6 : 2));
        const t = minuteRange(k.p20, k.p80);
        const label = on ? `${k.id === fastest?.id ? "가장 빠름" : "고른 줄"} ${t}` : t;
        const fs = on ? 14 : 13;
        const w = textW(label, fs) + (on ? 22 : 16);
        const bx = s < 0 ? end - w : end;
        return (
          <g key={k.id} data-kiosk-map={k.id} data-people={k.people} onClick={() => onSelect?.(k.id)} style={{ cursor: onSelect ? "pointer" : undefined }}>
            <rect x={Math.min(x, bx) - 6} y={y - 13} width={Math.abs(end - x) + w + 12} height={26} fill="transparent" />
            {len > 0 && <path d={`M${b0} ${y} H${b0 + s * len}`} stroke={on ? ACC : alt ? "#8fb0f0" : "#b4bac3"} strokeWidth={5} strokeLinecap="round" />}
            <rect x={x - 7} y={y - 8} width={14} height={16} rx={3} fill={on ? ACC : "#3f444c"} />
            {on ? (
              <g filter="url(#hm-sh)">
                <rect x={bx} y={y - 14} width={w} height={28} rx={14} fill={ACC} />
              </g>
            ) : (
              <rect x={bx} y={y - 11} width={w} height={22} rx={11} fill={alt ? "#eaf1ff" : "#fff"} stroke={alt ? "#9dbaf5" : "#d1d6db"} />
            )}
            <text x={bx + w / 2} y={y + (on ? 5 : 4.5)} textAnchor="middle" fontSize={fs} fontWeight={on ? 700 : 600} fill={on ? "#fff" : alt ? "#1550c4" : "#3a3f47"}>
              {label}
            </text>
          </g>
        );
      })}

      {target && (
        <path
          d={`M195 396 V${ky(target)} H${kx(target) + (target.side === "left" ? 9 : -9)}`}
          fill="none"
          stroke={ACC}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="1 6"
        />
      )}
      <path d="M180 384 H210" stroke="#fff" strokeWidth={3} />
      <circle cx={195} cy={394} r={6} fill="#222" stroke="#fff" strokeWidth={2.5} />
      <text x={210} y={399} fontSize={12} fontWeight={600} fill="#444">
        정문
      </text>

      {/* legend */}
      <g fontSize={11.5} fontWeight={500} fill="#4a5059">
        <rect x={20} y={355} width={10} height={8} rx={1.5} fill={FREE} />
        <text x={34} y={363}>빈 테이블</text>
        <rect x={104} y={355} width={10} height={8} rx={1.5} fill={TAKEN} />
        <text x={118} y={363}>사용 중</text>
        <rect x={20.5} y={370.5} width={9} height={7} rx={1.5} fill="#fff" stroke="#8b9099" strokeDasharray="2 1.5" />
        <text x={34} y={378}>판단 어려움</text>
        <rect x={106} y={368} width={6} height={10} rx={1.5} fill="#3f444c" />
        <path d="M115 373 H124" stroke="#b4bac3" strokeWidth={4} strokeLinecap="round" />
        <text x={129} y={378}>줄</text>
      </g>
    </svg>
  );
}

/**
 * Where to pick up, in two steps: the whole hall small (that store's counter in blue, so you know which
 * side of the hall), and under it that counter row enlarged with every store's name, so the neighbours
 * printed on the signs ("광뚝 옆") can be matched on site.
 */
export function PickupMap({ brandId, className = "" }: { brandId: string; className?: string }) {
  const has = (c: (typeof YELLOW)[number]) => c.brandId === brandId || (!c.brandId && !!c.candidates?.includes(brandId));
  const yi = YELLOW.findIndex(has);
  const bi = BLUE.findIndex(has);
  const yellow = yi >= 0;
  const at = yellow ? { x: 40 + yi * 29 + 13, y: 20.5 } : bi >= 0 ? { x: 220 + bi * 27 + 12, y: 40.5 } : null;
  const band = yellow ? { x0: 40, x1: 211, y0: 14, y1: 27 } : { x0: 220, x1: 342, y0: 34, y1: 64 };
  const row: { name: string; on: boolean; tone: "y" | "b" | "o" }[] = yellow
    ? YELLOW.map((c, i) => ({ name: c.brandId ? (getBrand(c.brandId)?.name ?? "") : "미확인", on: i === yi, tone: "y" }))
    : [...BLUE.map((c, i) => ({ name: c.brandId ? (getBrand(c.brandId)?.name ?? "") : "미확인", on: i === bi, tone: "b" as const })), { name: "영양사실", on: false, tone: "o" as const }];
  const gap = 5;
  const w = (342 - gap * (row.length - 1)) / row.length;
  // same tints as the hall map above, so the enlarged row reads as that coloured zone
  const fill = { y: "#f8edc9", b: "#dcebf8", o: "#e9ebee" };
  const ink = { y: "#6b5a1f", b: "#2f5687", o: "#555" };
  return (
    <svg viewBox="0 0 354 222" className={`block h-auto w-full rounded-[8px] bg-[#f2f3f5] ${className}`} aria-hidden data-testid="pickup-map">
      <path d="M8 10 H214 V30 H346 V142 H8 Z" fill="#fff" stroke="#d5d9df" strokeWidth={1.2} />
      {YELLOW.map((c, i) => (
        <rect key={c.id} x={40 + i * 29} y={14} width={26} height={13} rx={2} fill={i === yi ? ACC : "#f8edc9"} />
      ))}
      {BLUE.map((c, i) => (
        <rect key={c.id} x={220 + i * 27} y={34} width={24} height={13} rx={2} fill={i === bi ? ACC : "#dcebf8"} />
      ))}
      <rect x={328} y={34} width={14} height={30} rx={2} fill="#e4e6ea" />
      <rect x={12} y={14} width={24} height={40} rx={2} fill="#f3e6dc" />
      {[
        [44, 40, 100, 52],
        [176, 60, 140, 38],
        [260, 106, 80, 28],
        [12, 62, 16, 70],
      ].map(([x, y, w2, h]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w2} height={h} rx={5} fill="#f4f5f7" />
      ))}
      <rect x={130} y={100} width={64} height={28} rx={5} fill="#e9eefb" />
      <text x={162} y={118.5} textAnchor="middle" fontSize={11} fontWeight={600} fill="#3d5aa6">
        키오스크
      </text>
      <path d="M148 142 H176" stroke="#fff" strokeWidth={3} />
      <text x={186} y={140} fontSize={11} fontWeight={600} fill="#555">
        정문
      </text>
      {at && <circle cx={at.x} cy={at.y} r={12} fill={ACC} opacity={0.18} />}
      {/* the counter row, enlarged */}
      <rect x={band.x0 - 3} y={band.y0 - 3} width={band.x1 - band.x0 + 6} height={band.y1 - band.y0 + 6} rx={4} fill="none" stroke={ACC} strokeWidth={1.2} strokeDasharray="3 2" />
      <text x={6} y={159} fontSize={13} fontWeight={700} fill={ACC}>
        {yellow ? "노란" : "파란"} 구역(점선) 크게 보기
      </text>
      {row.map((r, i) => {
        const x = 6 + i * (w + gap);
        return (
          <g key={r.name + i}>
            <rect x={x} y={166} width={w} height={44} rx={6} fill={r.on ? ACC : fill[r.tone]} />
            <text x={x + w / 2} y={193} textAnchor="middle" fontSize={row.length > 5 ? 13 : 14.5} fontWeight={r.on ? 700 : 600} fill={r.on ? "#fff" : ink[r.tone]}>
              {r.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
