"use client";
/**
 * The hall drawn flat, like a map app: counters along the back wall in the floor guide's colours,
 * seating zones with each table coloured empty (green) or not, a label pin per zone with its empty
 * count, the six kiosks by the door with their queues and waits, and a route from the door to one line.
 * Coordinates are schematic (same left/right/depth relations as src/core/layout.ts), not measured.
 */
import { FLOOR_GUIDE, ZONES } from "@/core/layout";
import type { KioskView, ZoneView } from "@/core/world";
import { getBrand } from "@/core/catalog";

const ACC = "#1e62e6";
const FREE = "#22a06b";
const FREE_INK = "#0e7a4c";
const TAKEN = "#dfe3e8";

const YELLOW = FLOOR_GUIDE.counters.filter((c) => c.band === "yellow");
const BLUE = FLOOR_GUIDE.counters.filter((c) => c.band === "blue");

/** Zone boxes in map units (390 × 430), placed where the guide's seating sits; "rest" is not observed and not drawn. */
const ZONE_BOX: Record<string, { x: number; y: number; w: number; h: number; pin: [number, number] }> = {
  window: { x: 16, y: 104, w: 22, h: 196, pin: [62, 214] },
  center: { x: 52, y: 100, w: 134, h: 100, pin: [119, 128] },
  long: { x: 206, y: 104, w: 164, h: 96, pin: [288, 132] },
  booth: { x: 282, y: 232, w: 88, h: 70, pin: [326, 256] },
};

const minutes = (sec: number) => (Number.isFinite(sec) ? `${Math.max(1, Math.round(sec / 60))}분` : "–");

/** Deterministic spread of `n` marked cells among `total` (same zone → same pattern every render). */
function pick(total: number, n: number, seed: string): Set<number> {
  let s = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7) || 7;
  const idx = Array.from({ length: total }, (_, i) => i);
  for (let i = total - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return new Set(idx.slice(0, Math.max(0, Math.min(total, n))));
}

function Pin({ x, y, title, sub, on }: { x: number; y: number; title: string; sub: React.ReactNode; on?: boolean }) {
  const w = Math.max(title.length * 12.5, 74) + 22;
  const h = 40;
  const top = y - h - 7;
  return (
    <g>
      <g filter="url(#hm-sh)">
        <rect x={x - w / 2} y={top} width={w} height={h} rx={12} fill={on ? ACC : "#fff"} />
        <path d={`M${x - 6} ${y - 7.5}L${x} ${y}L${x + 6} ${y - 7.5}Z`} fill={on ? ACC : "#fff"} />
      </g>
      <text x={x} y={top + 17} textAnchor="middle" fontSize={13} fontWeight={700} fill={on ? "#fff" : "#222"}>
        {title}
      </text>
      <text x={x} y={top + 32} textAnchor="middle" fontSize={11} fontWeight={500} fill={on ? "#dbe6ff" : "#666"}>
        {sub}
      </text>
    </g>
  );
}

export function HallMap({
  kiosks,
  zones,
  targetId,
  onSelect,
  className = "",
}: {
  kiosks: KioskView[];
  zones: ZoneView[];
  targetId: string;
  onSelect?: (id: string) => void;
  className?: string;
}) {
  const kx = (k: KioskView) => 195 + (k.side === "left" ? -30 : 30);
  const ky = (k: KioskView) => 394 - k.depth * 27;
  const target = kiosks.find((k) => k.id === targetId);
  const fastest = kiosks.find((k) => k.isFastest);
  return (
    <svg viewBox="0 31 390 410" className={`block h-auto w-full select-none ${className}`} aria-hidden data-testid="hall-map">
      <defs>
        <filter id="hm-sh" x="-30%" y="-40%" width="160%" height="200%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#000" floodOpacity=".18" />
        </filter>
      </defs>
      <rect x="0" y="0" width="390" height="460" fill="#eef0f3" />
      {/* hall: the yellow (left) part reaches deeper than the blue (right) part, as on the floor guide */}
      <path d="M12 26 H258 V52 H378 V414 H12 Z" fill="#fff" stroke="#d5d9df" strokeWidth={1.5} />
      {YELLOW.map((c, i) => (
        <rect key={c.id} x={52 + i * 34} y={30} width={31} height={18} rx={3} fill="#f8edc9" />
      ))}
      {BLUE.map((c, i) => (
        <rect key={c.id} x={262 + i * 29} y={56} width={26} height={18} rx={3} fill="#dcebf8" />
      ))}
      <text x={154} y={63} textAnchor="middle" fontSize={11} fontWeight={600} fill="#7a6a30">
        매장 카운터
      </text>
      <rect x={16} y={30} width={32} height={62} rx={3} fill="#f3e6dc" />
      <text x={32} y={65} textAnchor="middle" fontSize={11} fontWeight={600} fill="#8a654c">
        카페
      </text>

      {/* seating: every table cell is empty (green) or not; the share follows the zone's numbers */}
      {zones.map((z) => {
        const b = ZONE_BOX[z.id];
        if (!b) return null;
        const cols = Math.floor((b.w - 6) / 16);
        const rows = Math.floor((b.h - 6) / 14);
        const cells = cols * rows;
        const free = z.tables ? Math.round((cells * z.apparentlyEmpty) / z.tables) : 0;
        const on = pick(cells, free, z.id);
        return (
          <g key={z.id}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={8} fill="#f7f8fa" stroke="#e6e9ed" />
            {Array.from({ length: cells }, (_, i) => (
              <rect key={i} x={b.x + 6 + (i % cols) * 16} y={b.y + 6 + Math.floor(i / cols) * 14} width={10} height={7} rx={2} fill={on.has(i) ? FREE : TAKEN} />
            ))}
          </g>
        );
      })}

      {/* kiosks by the door: queue dots outward, the wait at the end of each line */}
      {kiosks.map((k) => {
        const s = k.side === "left" ? -1 : 1;
        const x = kx(k);
        const y = ky(k);
        const on = k.id === targetId;
        const drawn = Math.min(k.people, 6);
        const end = x + s * (16 + drawn * 8 + (k.people > drawn ? 16 : 0) + 4);
        const label = on ? (k.id === fastest?.id ? `가장 빠름 ${minutes(k.p50)}` : `고른 줄 ${minutes(k.p50)}`) : minutes(k.p50);
        const w = on ? label.length * 9.5 + 18 : 30;
        const bx = s < 0 ? end - w : end;
        return (
          <g key={k.id} onClick={() => onSelect?.(k.id)} style={{ cursor: onSelect ? "pointer" : undefined }}>
            <rect x={Math.min(x, end) - 6} y={y - 12} width={Math.abs(end - x) + 12} height={24} fill="transparent" />
            {Array.from({ length: drawn }, (_, i) => (
              <circle key={i} cx={x + s * (16 + i * 8)} cy={y} r={3} fill={on ? ACC : "#8b9099"} />
            ))}
            {k.people > drawn && (
              <text x={x + s * (16 + drawn * 8 + 6)} y={y + 4} textAnchor="middle" fontSize={10} fontWeight={700} fill="#555">
                +{k.people - drawn}
              </text>
            )}
            <rect x={x - 7} y={y - 8} width={14} height={16} rx={3} fill={on ? ACC : "#4a4f57"} />
            {on ? (
              <g filter="url(#hm-sh)">
                <rect x={bx} y={y - 12} width={w} height={24} rx={12} fill={ACC} />
              </g>
            ) : (
              <rect x={bx} y={y - 8} width={w} height={16} rx={8} fill="#fff" stroke="#d5d9df" />
            )}
            <text x={bx + w / 2} y={y + (on ? 4.5 : 4)} textAnchor="middle" fontSize={on ? 11.5 : 10} fontWeight={on ? 700 : 600} fill={on ? "#fff" : "#555"}>
              {label}
            </text>
          </g>
        );
      })}

      {target && (
        <path
          d={`M195 426 V${ky(target)} H${kx(target) + (target.side === "left" ? 9 : -9)}`}
          fill="none"
          stroke={ACC}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="1 6"
        />
      )}
      <path d="M180 414 H210" stroke="#fff" strokeWidth={3} />
      <circle cx={195} cy={424} r={6} fill="#222" stroke="#fff" strokeWidth={2.5} />
      <text x={212} y={428} fontSize={10} fontWeight={600} fill="#555">
        정문
      </text>

      {/* zone pins last so they sit above the tables */}
      {zones.map((z) => {
        const b = ZONE_BOX[z.id];
        const spec = ZONES.find((s) => s.id === z.id);
        if (!b || !spec) return null;
        const single = spec.seatsPerTable === 1;
        const title = single ? "창가 1인석" : z.name;
        return (
          <Pin
            key={z.id}
            x={b.pin[0]}
            y={b.pin[1]}
            title={title}
            sub={
              <>
                {single ? "빈자리 " : "빈 테이블 "}
                <tspan fill={FREE_INK} fontWeight={700}>
                  {z.apparentlyEmpty}
                  {single ? "석" : "개"}
                </tspan>
              </>
            }
          />
        );
      })}
    </svg>
  );
}

/** The whole hall, small: only where to pick up — that store's counter in blue with its name. */
export function PickupMap({ brandId, className = "" }: { brandId: string; className?: string }) {
  const yi = YELLOW.findIndex((c) => c.brandId === brandId || (!c.brandId && c.candidates?.includes(brandId)));
  const bi = BLUE.findIndex((c) => c.brandId === brandId || (!c.brandId && c.candidates?.includes(brandId)));
  const at = yi >= 0 ? { x: 40 + yi * 29 + 13, y: 27 } : bi >= 0 ? { x: 220 + bi * 27 + 12, y: 47 } : null;
  const name = getBrand(brandId)?.name ?? "";
  const lw = name.length * 11 + 20;
  const lx = at ? Math.min(Math.max(at.x - lw / 2, 6), 348 - lw) : 0;
  return (
    <svg viewBox="0 0 354 150" className={`block h-auto w-full rounded-[8px] bg-[#f2f3f5] ${className}`} aria-hidden data-testid="pickup-map">
      <defs>
        <filter id="pm-sh" x="-30%" y="-40%" width="160%" height="200%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#000" floodOpacity=".18" />
        </filter>
      </defs>
      <path d="M8 10 H214 V30 H346 V142 H8 Z" fill="#fff" stroke="#d5d9df" strokeWidth={1.2} />
      {YELLOW.map((c, i) => (
        <rect key={c.id} x={40 + i * 29} y={14} width={26} height={13} rx={2} fill={i === yi ? ACC : "#f8edc9"} />
      ))}
      {BLUE.map((c, i) => (
        <rect key={c.id} x={220 + i * 27} y={34} width={24} height={13} rx={2} fill={i === bi ? ACC : "#dcebf8"} />
      ))}
      <rect x={328} y={34} width={14} height={30} rx={2} fill="#e4e6ea" />
      <text x={348} y={88} textAnchor="end" fontSize={8} fill="#767676">
        영양사실
      </text>
      <rect x={12} y={14} width={24} height={40} rx={2} fill="#f3e6dc" />
      {[
        [44, 40, 100, 52],
        [176, 60, 140, 38],
        [260, 106, 80, 28],
        [12, 62, 16, 70],
      ].map(([x, y, w, h]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx={5} fill="#f4f5f7" />
      ))}
      <rect x={140} y={104} width={44} height={30} rx={5} fill="#e9eefb" />
      <text x={162} y={123} textAnchor="middle" fontSize={8} fill="#5b73b0">
        키오스크
      </text>
      <path d="M150 142 H174" stroke="#fff" strokeWidth={3} />
      <text x={162} y={139} textAnchor="middle" fontSize={8} fill="#767676">
        정문
      </text>
      {at && (
        <>
          <circle cx={at.x} cy={at.y - 6.5} r={13} fill={ACC} opacity={0.15} />
          <g filter="url(#pm-sh)">
            <path d={`M${at.x - 5} ${at.y + 9}L${at.x} ${at.y + 3}L${at.x + 5} ${at.y + 9}Z`} fill={ACC} />
            <rect x={lx} y={at.y + 8} width={lw} height={22} rx={11} fill={ACC} />
          </g>
          <text x={lx + lw / 2} y={at.y + 23} textAnchor="middle" fontSize={11} fontWeight={700} fill="#fff">
            {name}
          </text>
        </>
      )}
    </svg>
  );
}
