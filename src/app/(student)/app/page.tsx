"use client";
/**
 * Student home — "should I go up now, and to which line?" answered on one phone screen:
 *   0. my orders (only while tracking) — on top, ready first
 *   1. place + current state + data time / simulation label
 *   2. before you go: the map with a live route to the fastest line, every line fastest first, seats in one row
 *   3. more: busyness by time (sheet), the map with lines / seat zones / pickup (full view on phones;
 *      on the desktop the map stays on the left and its details sit below), the 360° look-around
 * Per-store prep times live in the 메뉴 tab. Every number comes from the world model
 * (src/core/world.ts); missing values are "정보 부족".
 */
import { BackHome } from "@/components/BackHome";
import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { getBrand } from "@/core/catalog";
import { kioskById, pickupShort, ZONES } from "@/core/layout";
import { SCENES } from "@/core/vision/scenes";
import { HISTORY_DAYS, popularTimes, type KioskView, type ZoneView } from "@/core/world";
import { trendWord } from "@/core/insight";
import { CommonsMap, fastestKiosk, type MapLayer } from "@/components/map/CommonsMap";
import { VRButton } from "@/components/map/VRButton";
import { Wordmark } from "@/components/brand/Logo";
import { PopularLegend, PopularTimes } from "@/components/PopularTimes";
import { Sheet } from "@/components/Sheet";
import { ClockChip } from "@/components/student/DataNote";
import { useStudent } from "@/components/student/StudentProvider";
import { LIST_MAX_DOTS, lineGlyph, lineLabel } from "@/lib/crowd";
import { QueueDots, StatusPill, UnitMark, type Cell } from "@/components/student/Glance";
import { minuteRange, prepText, TABLE_LEVEL } from "@/lib/format";
import { homeSummary, LINE_LEVEL } from "@/lib/home";

const LAYERS: { id: MapLayer; label: string }[] = [
  { id: "queue", label: "대기열" },
  { id: "seats", label: "좌석" },
  { id: "pickup", label: "수령" },
];

type HowTopic = "wait" | "prep" | "seats";

export default function HomePage() {
  const { world, engine, worldError, active, layerRequest, setLayer } = useStudent();
  const [how, setHow] = useState<HowTopic | null>(null);
  const [view, setView] = useState<"map" | "trends" | null>(null);
  const desktop = useIsDesktop();
  const mapRef = useRef<HTMLElement>(null);
  // phones open the map as its own view; the desktop keeps the map beside the panel and the details below
  const openMap = useCallback(
    (l?: MapLayer) => {
      if (l) setLayer(l);
      if (desktop) mapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      else setView("map");
    },
    [desktop, setLayer],
  );
  // a link such as an order card's "수령 위치" asks for a layer: open the map on it (once per request)
  useEffect(() => {
    if (layerRequest <= handledLayerRequest || !world) return;
    handledLayerRequest = layerRequest;
    if (desktop) mapRef.current?.scrollIntoView({ block: "start" });
    else setView("map");
  }, [layerRequest, world, desktop]);

  return (
    <div className="pb-6">
      <header className="flex items-center justify-between px-5 pt-[max(env(safe-area-inset-top),12px)] short:pt-2 lg:pt-5">
        <span className="-ml-2 flex items-center gap-0.5">
          <BackHome iconOnly />
          <span className="lg:hidden">
            <Wordmark size={17} />
          </span>
          <span className="t-sub hidden font-medium text-ink-3 lg:inline">학생 홈</span>
        </span>
        <ClockChip />
      </header>

      {active.length > 0 && <OrderPasses />}

      {worldError ? (
        <StateNote title="식당 상황을 불러오지 못했어요" body="대기·좌석 숫자를 보여 줄 수 없어요. 주문 알림은 계속 받을 수 있어요." action={{ label: "다시 불러오기", onClick: () => location.reload() }} />
      ) : !world || !engine ? (
        <Loading />
      ) : (
        <>
          <Summary onHow={setHow} />
          <FastHome onHow={setHow} onSeats={() => openMap("seats")} desktop={desktop} />
          <MoreList onTrends={() => setView("trends")} onMap={() => openMap()} />
          {desktop && <MapSection sectionRef={mapRef} />}
        </>
      )}

      {!desktop && (
        <MapView open={view === "map"} onClose={() => setView(null)}>
          <MapSection />
        </MapView>
      )}
      <Sheet open={view === "trends"} onClose={() => setView(null)} title="시간대별 혼잡">
        <Trends bare />
      </Sheet>
      <HowItWorks topic={how} onClose={() => setHow(null)} />
    </div>
  );
}

/** Highest map-layer request already acted on; survives this page remounting (the provider stays). */
let handledLayerRequest = 0;

const lgQuery = "(min-width: 1024px)";
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(lgQuery);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(lgQuery).matches,
    () => false,
  );
}

// ------------------------------------------------------------------ states
function Loading() {
  return (
    <div className="px-5 pt-6" aria-busy="true">
      <p className="t-sub text-ink-3" role="status">
        식당 상황을 불러오는 중이에요
      </p>
      <div className="mt-3 h-7 w-48 animate-pulse rounded bg-floor" aria-hidden />
      <div className="mt-6 h-40 animate-pulse rounded-[var(--radius-card)] bg-floor" aria-hidden />
      <div className="mt-3 h-24 animate-pulse rounded-[var(--radius-card)] bg-floor" aria-hidden />
    </div>
  );
}

function StateNote({ title, body, action }: { title: string; body: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div role="alert" className="mx-5 mt-6 rounded-[var(--radius-card)] bg-floor px-4 py-4">
      <p className="t-row font-semibold">{title}</p>
      <p className="t-sub mt-1 text-ink-2">{body}</p>
      {action && (
        <button onClick={action.onClick} className="mt-3 h-11 rounded-[var(--radius-tile)] bg-ink px-4 text-[15px] font-semibold text-white">
          {action.label}
        </button>
      )}
    </div>
  );
}

function HowLink({ topic, onHow, label = "어떻게 계산하나요?" }: { topic: HowTopic; onHow: (t: HowTopic) => void; label?: string }) {
  return (
    <button onClick={() => onHow(topic)} aria-haspopup="dialog" className="t-sub -my-2 inline-flex min-h-11 items-center gap-1 font-medium text-ink-3 underline decoration-line-2 underline-offset-[3px]">
      {label}
    </button>
  );
}

// ------------------------------------------------------------------ 0. my orders
function OrderPasses() {
  const { active } = useStudent();
  const sorted = [...active].sort((a, b) => Number(b.order!.status === "ready") - Number(a.order!.status === "ready"));
  const shown = sorted.slice(0, 3);
  const ready = active.filter((r) => r.order!.status === "ready").length;
  return (
    <section className="px-5 pt-4" aria-label="내 주문">
      <div className="flex items-baseline justify-between">
        <h2 className="t-sub font-semibold text-ink-2">
          내 주문 <span className="num">{active.length}</span>건{ready > 0 && <span className="text-free"> · 준비 완료 {ready}건</span>}
        </h2>
        <Link href="/app/orders" className="t-sub -my-2 flex min-h-11 items-center font-medium text-ink-3">
          전체 보기
        </Link>
      </div>
      <ul className="mt-1 space-y-2">
        {shown.map((r) => {
          const o = r.order!;
          const isReady = o.status === "ready";
          const name = getBrand(o.brandId)?.name ?? "";
          return (
            <li key={r.token}>
              <Link
                href="/app/orders"
                data-testid="home-order-pass"
                data-status={o.status}
                aria-label={`${name} ${o.displayNumber}번, ${isReady ? "준비 완료, 영수증 들고 카운터로" : "조리 중"}`}
                className={`flex items-center gap-3 rounded-[var(--radius-card)] px-4 py-3 ${isReady ? "bg-free text-white" : "bg-ice text-ink"}`}
              >
                <span className="min-w-0 flex-1">
                  <span className={`t-sub block font-semibold ${isReady ? "text-white/90" : "text-blue-ink"}`}>{name}</span>
                  <span className="block text-[17px] leading-6 font-bold tracking-[-0.015em]">
                    {isReady ? "준비 완료 · 카운터로" : o.prepEstimate ? `조리 중 · 보통 ${prepText(o.prepEstimate.p50, o.prepEstimate.p80)}` : "조리 중"}
                  </span>
                </span>
                <span className="text-right">
                  <span className={`t-micro block ${isReady ? "text-white/85" : "text-ink-3"}`}>주문번호</span>
                  <span className="num block text-[28px] leading-8 font-bold tracking-[-0.03em]">{o.displayNumber}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {sorted.length > shown.length && (
        <Link href="/app/orders" className="t-sub mt-2 block font-semibold text-blue-ink">
          외 {sorted.length - shown.length}건 더 보기
        </Link>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ 1. place + state
function Summary({ onHow }: { onHow: (t: HowTopic) => void }) {
  const { world } = useStudent();
  const s = homeSummary(world);
  if (!world || !s) return null;
  const tl = s.seats ? TABLE_LEVEL[s.seats.level] : null;
  return (
    <section className="px-5 pt-3 short:pt-2" aria-label="현재 상황">
      <p className="t-sub font-medium text-ink-3 short:hidden">1947 COMMONS · 혜당관 1층</p>
      <h1 className="t-title mt-1 short:mt-0">{s.sentence ?? "지금 상황 정보가 부족해요"}</h1>
      <div className="mt-2 flex flex-wrap gap-1.5 short:mt-1.5">
        {s.line ? (
          <StatusPill dot={LINE_LEVEL[s.line.level].dot} bg={LINE_LEVEL[s.line.level].bg} text={LINE_LEVEL[s.line.level].text} label={`줄 ${LINE_LEVEL[s.line.level].label}`} sub={`${s.line.people}명 대기`} />
        ) : (
          <StatusPill dot="bg-unknown" bg="bg-floor" text="text-ink-3" label="줄 정보 부족" />
        )}
        {tl ? <StatusPill dot={tl.dot} bg={tl.bg} text={tl.text} label={`자리 ${tl.label}`} /> : <StatusPill dot="bg-unknown" bg="bg-floor" text="text-ink-3" label="자리 정보 부족" />}
      </div>
      <p className="t-micro mt-2 text-ink-3 short:mt-1.5">
        {world.scenarioName} 시뮬레이션 · 실제 현장 데이터가 아니에요 · <HowLink topic="wait" onHow={onHow} label="데이터와 계산" />
      </p>
      <VideoNote />
    </section>
  );
}

/** Only while the recorded test-video values are switched on: say exactly which numbers they replace. */
function VideoNote() {
  const { world } = useStudent();
  if (!world) return null;
  const kiosks = world.kiosks.filter((k) => k.source !== "simulated");
  const zones = world.zones.filter((z) => z.source !== "simulated");
  if (!kiosks.length && !zones.length) return null;
  const side = kiosks.every((k) => k.id.startsWith("L")) ? "왼쪽 " : kiosks.every((k) => k.id.startsWith("R")) ? "오른쪽 " : "";
  const parts = [
    kiosks.length ? `${side}키오스크 ${kiosks.length}대 줄` : null,
    ...zones.map((z) => `${z.name} ${videoTablesOf(z.id)}개`),
  ].filter(Boolean);
  return (
    <p className="t-micro mt-1.5 text-ink-2">
      <span className="mr-1.5 inline-block size-1.5 rounded-full bg-blue align-middle" aria-hidden />
      테스트 영상 AI 분석값 반영 중 · {parts.join(" · ")} ·{" "}
      <Link href="/ops" className="font-semibold text-blue-ink underline decoration-blue/30 underline-offset-[3px]">
        AI 분석 보기
      </Link>
    </p>
  );
}

// ------------------------------------------------------------------ 2. before you go
/** Before you go: the route to the fastest line on the map, then every line fastest first, then seats. */
function FastHome({ onHow, onSeats, desktop }: { onHow: (t: HowTopic) => void; onSeats: () => void; desktop: boolean }) {
  const { world, selected, setSelected } = useStudent();
  const s = homeSummary(world);
  if (!world || !s) return null;
  const rows = [...world.kiosks].sort((a, b) => a.p50 - b.p50 || a.id.localeCompare(b.id));
  const best = fastestKiosk(world.kiosks) ?? rows[0];
  const ordered = [best, ...rows.filter((k) => k.id !== best.id)];
  const target = (selected && world.kiosks.find((k) => k.id === selected)) || best;
  const same = s.faster?.kind === "all";
  return (
    <section className="pt-3 short:pt-2" aria-labelledby="h-before">
      <h2 id="h-before" className="sr-only">
        가기 전에
      </h2>
      {!desktop && <RouteMap target={target} />}
      <div className="px-5 pt-3">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0">
            <span className={`num ${s.wait ? "text-[26px] leading-8 font-bold tracking-[-0.02em] text-blue-ink" : "text-[20px] font-bold text-ink-3"}`} data-testid="home-wait">
              {s.wait ?? "정보 부족"}
            </span>
            <span className="t-sub ml-1.5 font-semibold text-ink-2">{same ? "어느 줄이든 비슷해요" : "가장 빠른 줄 · 주문까지"}</span>
          </p>
          <HowLink topic="wait" onHow={onHow} />
        </div>
        <ol className="mt-2 space-y-1.5" aria-label="키오스크 6대, 빠른 순서">
          {ordered.map((k, i) => (
            <FastRow key={k.id} k={k} rank={i + 1} first={i === 0} on={target.id === k.id} onClick={() => setSelected(selected === k.id ? null : k.id)} />
          ))}
        </ol>
        <SeatRow onOpen={onSeats} />
      </div>
    </section>
  );
}

/** Phones: the hall with a live route from the door to the chosen (by default the fastest) line. */
function RouteMap({ target }: { target: KioskView }) {
  const { world, setSelected, active } = useStudent();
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
    <div ref={box} className="relative h-[min(34svh,270px)] min-h-[210px] overflow-hidden bg-canvas short:h-[200px] short:min-h-0" data-testid="route-map">
      {world && size && size.h > 120 && (
        <CommonsMap
          kiosks={world.kiosks}
          selected={target.id}
          onSelect={(id) => setSelected(id)}
          layer="queue"
          width={size.w}
          height={size.h}
          fitHalf={10.4}
          noticeTop={40}
          padBottom={10}
          highlightBrands={active.map((r) => r.order!.brandId)}
          highlightLabels={Object.fromEntries(active.map((r) => [r.order!.brandId, String(r.order!.displayNumber)]))}
          zones={world.zones}
          animateRoute
        />
      )}
      <p className="pointer-events-none absolute top-2.5 left-3 flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[12.5px] font-semibold text-ink shadow-[0_1px_3px_rgba(16,24,40,.12)]" aria-live="polite">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-blue opacity-60 motion-reduce:hidden" />
          <span className="relative inline-flex size-2 rounded-full bg-blue" />
        </span>
        정문 → {kioskById(target.id)?.label} 줄
      </p>
    </div>
  );
}

/** One line in the fastest-first list: rank, where it stands (small plan), wait, people. */
function FastRow({ k, rank, first, on, onClick }: { k: KioskView; rank: number; first: boolean; on: boolean; onClick: () => void }) {
  const spec = kioskById(k.id)!;
  const g = lineGlyph(k.people, k.inService, LIST_MAX_DOTS);
  const text = minuteRange(k.p20, k.p80);
  return (
    <li>
      <button
        data-kiosk={k.id}
        onClick={onClick}
        aria-pressed={on}
        aria-label={`${rank}번째로 빠른 줄, ${spec.label} 키오스크, ${lineLabel(g)}, ${text}`}
        className={`flex min-h-[52px] w-full items-center gap-3 rounded-[var(--radius-tile)] px-3 py-1.5 text-left transition-colors short:min-h-[44px] ${on ? "bg-ice ring-2 ring-blue" : "bg-floor"}`}
      >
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
      </button>
    </li>
  );
}

/** Where a kiosk stands, drawn: the hall with six slots and the door gap at the bottom. */
function SpotGlyph({ id, on }: { id: string; on: boolean }) {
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

function SeatRow({ onOpen }: { onOpen: () => void }) {
  const { world } = useStudent();
  const s = homeSummary(world)?.seats ?? null;
  return (
    <button
      onClick={onOpen}
      className="mt-2.5 flex w-full items-center gap-3 rounded-[var(--radius-card)] px-4 py-3 text-left ring-1 ring-line active:bg-floor short:mt-2 short:py-2"
      aria-label={s ? `지금 빈자리 추정: 4인 테이블 ${s.quad}개, 1인석 ${s.solo}석. 구역별로 보기` : "좌석 정보 부족. 구역별로 보기"}
      data-testid="home-seats"
    >
      <span className="min-w-0 shrink-0">
        <span className="t-sub block font-semibold text-ink-2">빈자리</span>
        <span className="t-micro block text-ink-3">추정치</span>
      </span>
      {s ? (
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-end gap-x-4 gap-y-0.5">
          <span className="flex items-center gap-1.5">
            <UnitMark unit="table" state="free" small />
            <span className="t-sub text-ink-2">4인 테이블</span>
            <span className="num">
              <b className={`text-[18px] font-bold ${s.quad ? "text-free" : "text-ink-3"}`}>{s.quad}</b>
              <span className="text-[14px] font-semibold">개</span>
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <UnitMark unit="seat" state="free" small />
            <span className="t-sub text-ink-2">1인석</span>
            <span className="num">
              <b className={`text-[18px] font-bold ${s.solo ? "text-free" : "text-ink-3"}`}>{s.solo}</b>
              <span className="text-[14px] font-semibold">석</span>
            </span>
          </span>
        </span>
      ) : (
        <span className="t-sub flex-1 text-right text-ink-3">관측한 자리 정보가 없어요</span>
      )}
      <Chevron />
    </button>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 12 12" className="size-3 shrink-0 text-ink-4" aria-hidden>
      <path d="M4.5 2.5 8 6l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ------------------------------------------------------------------ 3. more
/** Everything past the one-screen answer: one row each, with a live one-line summary. */
function MoreList({ onTrends, onMap }: { onTrends: () => void; onMap: () => void }) {
  const { world, engine, active } = useStudent();
  const pt = useMemo(() => (engine && world ? popularTimes(engine, world, "lines") : null), [engine, world]);
  if (!world) return null;
  const fc = world.forecast.lines?.find((p) => p.horizonSec === 900) ?? null;
  const nowV = pt?.slots.find((x) => x.isNow)?.today ?? null;
  const word = fc && nowV !== null ? trendWord(nowV, fc.value, 3) : null;
  const vs = pt ? { busier: "평소보다 붐벼요", quieter: "평소보다 한산해요", usual: "평소와 비슷해요", unknown: null }[pt.vsUsual] : null;
  const trendLine = [vs ?? "평소와 비교할 정보가 부족해요", word ? `15분 뒤 줄은 ${word} (예측)` : null].filter(Boolean).join(" · ");
  const row = "flex min-h-[60px] w-full items-center gap-3 py-2.5 text-left active:bg-floor";
  return (
    <section className="px-5 pt-6" aria-labelledby="h-more">
      <h2 id="h-more" className="t-sub font-semibold text-ink-3">
        더 보기
      </h2>
      <ul className="mt-1 divide-y divide-line border-y border-line">
        <li>
          <button onClick={onTrends} className={row} aria-haspopup="dialog">
            <span className="min-w-0 flex-1">
              <span className="t-row block">시간대별 혼잡</span>
              <span className="t-sub block truncate text-ink-3">{trendLine}</span>
            </span>
            <Chevron />
          </button>
        </li>
        <li className="lg:hidden">
          <button onClick={onMap} className={row} aria-haspopup="dialog">
            <span className="min-w-0 flex-1">
              <span className="t-row block">지도로 보기</span>
              <span className="t-sub block truncate text-ink-3">줄·좌석 구역·받는 곳</span>
            </span>
            <Chevron />
          </button>
        </li>
        <li>
          <VRButton
            kiosks={world.kiosks}
            zones={world.zones}
            tSec={world.clock.tSec}
            highlightBrands={active.map((r) => r.order!.brandId)}
            highlightLabels={Object.fromEntries(active.map((r) => [r.order!.brandId, String(r.order!.displayNumber)]))}
          />
        </li>
      </ul>
    </section>
  );
}

/** Phones: the map and its details as one full-height view over the app (back / Esc closes). */
function MapView({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="fixed inset-0 z-50 mx-auto flex max-w-[480px] flex-col bg-white outline-none lg:hidden">
      <div className="flex h-14 shrink-0 items-center gap-1 border-b border-line px-2 pt-[env(safe-area-inset-top)]">
        <button onClick={onClose} className="grid size-11 place-items-center rounded-full text-ink-2 active:bg-floor" aria-label="지도 닫기">
          <svg viewBox="0 0 12 12" className="size-4" aria-hidden>
            <path d="M7.5 2.5 4 6l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h2 id={titleId} className="t-head">
          지도로 보기
        </h2>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-[max(env(safe-area-inset-bottom),20px)]">{children}</div>
    </div>
  );
}

// ------------------------------------------------------------------ 4. by time
function Trends({ bare }: { bare?: boolean }) {
  const { world, engine } = useStudent();
  const [metric, setMetric] = useState<"lines" | "tables">("lines");
  const pt = useMemo(() => (engine && world ? popularTimes(engine, world, metric) : null), [engine, world, metric]);
  if (!world) return null;
  const fc = (metric === "lines" ? world.forecast.lines : world.forecast.tables)?.find((p) => p.horizonSec === 900) ?? null;
  const nowV = pt?.slots.find((s) => s.isNow)?.today ?? null;
  const word = fc && nowV !== null ? trendWord(nowV, fc.value, metric === "lines" ? 3 : 0.05) : null;
  const vs = pt ? { busier: "평소보다 붐벼요", quieter: "평소보다 한산해요", usual: "평소와 비슷해요", unknown: null }[pt.vsUsual] : null;
  return (
    <section className={bare ? "" : "px-5 pt-8"} aria-labelledby={bare ? undefined : "h-trend"} aria-label={bare ? "시간대별 혼잡" : undefined}>
      <div className="flex items-center justify-between gap-3">
        {bare ? (
          <span className="t-sub font-semibold text-ink-2">보기</span>
        ) : (
          <h2 id="h-trend" className="t-head">
            시간대별 혼잡
          </h2>
        )}
        <div className="flex rounded-full bg-floor p-0.5" role="radiogroup" aria-label="보기">
          {(
            [
              ["lines", "줄"],
              ["tables", "좌석"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} role="radio" aria-checked={metric === id} onClick={() => setMetric(id)} className={`h-9 min-w-12 rounded-full px-3 text-[13.5px] font-semibold ${metric === id ? "bg-white text-ink shadow-[0_1px_3px_rgba(16,24,40,.12)]" : "text-ink-3"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="t-sub mt-1 text-ink-2">
        {vs ?? "평소와 비교할 정보가 부족해요"}
        {word && (
          <>
            {" "}· 15분 뒤 {metric === "lines" ? "대기 인원" : "좌석 사용"}은 <b className="font-semibold">{word}</b> <span className="text-ink-3">(예측)</span>
          </>
        )}
      </p>
      {pt ? (
        <div className="mt-3">
          {metric === "lines" ? (
            <PopularTimes slots={pt.slots} max={Math.max(20, ...pt.slots.map((s) => Math.max(s.usual, s.today ?? 0, s.forecast ?? 0)))} label="시간대별 전체 대기 인원" unit={(v) => `${Math.round(v)}명`} />
          ) : (
            <PopularTimes slots={pt.slots} max={1} label="시간대별 좌석 사용률" unit={(v) => `${Math.round(v * 100)}%`} color="#0b8457" />
          )}
          <PopularLegend />
          <p className="t-micro mt-1 text-ink-3">평소 = 같은 상황의 다른 날 {HISTORY_DAYS}일 평균(시뮬레이션) · 예측 = 5–15분 뒤</p>
        </div>
      ) : (
        <p className="t-sub mt-3 text-ink-3">시간대별 정보가 부족해요.</p>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ 5. where
function MapSection({ sectionRef }: { sectionRef?: React.Ref<HTMLElement> }) {
  const { world, layer, setLayer } = useStudent();
  if (!world) return null;
  const inline = !!sectionRef;
  return (
    <section ref={sectionRef} className={`scroll-mt-2 ${inline ? "pt-8" : "pt-3"}`} aria-labelledby={inline ? "h-map" : undefined} aria-label={inline ? undefined : "위치와 자세히"} id="map">
      {inline && (
        <h2 id="h-map" className="t-head px-5">
          위치와 자세히
        </h2>
      )}
      <p className="t-sub px-5 text-ink-3">
        <span className="lg:hidden">줄·좌석 구역·받는 곳을 지도에서 확인해요</span>
        <span className="hidden lg:inline">왼쪽 지도가 고른 탭에 맞춰 바뀌어요</span>
      </p>
      <div role="tablist" aria-label="지도 정보" className="mt-2 flex gap-5 border-b border-line px-5">
        {LAYERS.map((l) => (
          <button
            key={l.id}
            role="tab"
            aria-selected={layer === l.id}
            onClick={() => setLayer(l.id)}
            className={`relative -mb-px h-11 text-[16px] font-semibold tracking-[-0.01em] transition-colors ${layer === l.id ? "text-ink" : "text-ink-3"}`}
          >
            {l.label}
            {layer === l.id && <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-ink" />}
          </button>
        ))}
      </div>
      <MobileMap />
      {layer === "queue" && <QueueDetail />}
      {layer === "seats" && <SeatLayer />}
      {layer === "pickup" && <PickupLayer />}
    </section>
  );
}

/** Phones: the map inside the page, under the tabs (the desktop keeps its map on the left). */
function MobileMap() {
  const { world, selected, setSelected, layer, active, brandFocus } = useStudent();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const labels = Object.fromEntries(active.map((r) => [r.order!.brandId, String(r.order!.displayNumber)]));
  return (
    <div ref={box} className="relative h-[min(52svh,360px)] min-h-[260px] overflow-hidden bg-canvas lg:hidden">
      {world && size && size.h > 120 && (
        <CommonsMap
          kiosks={world.kiosks}
          selected={selected}
          onSelect={setSelected}
          layer={layer}
          width={size.w}
          height={size.h}
          fitHalf={10.4}
          noticeTop={12}
          padBottom={12}
          highlightBrands={active.map((r) => r.order!.brandId)}
          highlightLabels={labels}
          focusBrand={brandFocus}
          zones={world.zones}
        />
      )}
    </div>
  );
}

function QueueDetail() {
  const { world } = useStudent();
  if (!world) return null;
  const rows = [...world.kiosks].sort((a, b) => a.p50 - b.p50);
  return (
    <section className="px-5 pt-4" aria-label="키오스크별 대기">
      <p className="t-sub text-ink-3">빠른 순서 · 사람 그림이 모자라면 줄 끝에 +N으로 표시해요</p>
      <ul className="mt-2 divide-y divide-line">
        {rows.map((k) => {
          const g = lineGlyph(k.people, k.inService, LIST_MAX_DOTS);
          return (
            <li key={k.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="t-body block">{kioskById(k.id)?.label}</span>
                <span className="t-micro num block text-ink-3">{lineLabel(g)}</span>
              </span>
              <span className="num shrink-0 text-[15px] font-semibold">{minuteRange(k.p20, k.p80)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ------------------------------------------------------------------ seats detail
function SeatLayer() {
  const { world } = useStudent();
  if (!world) return null;
  const observed = world.zones.filter((z) => z.observed);
  const isSingle = (z: ZoneView) => ZONES.find((x) => x.id === z.id)!.seatsPerTable === 1;
  const quad = observed.filter((z) => !isSingle(z));
  const single = observed.filter(isSingle);
  const live = observed.some((z) => z.source !== "simulated");
  return (
    <section className="px-5 pt-4" aria-label="좌석">
      <p className="t-sub break-keep text-ink-3">{live ? "일부 사전 분석 영상·나머지 추정치" : "추정치"} · 지도 배치는 개념도예요</p>
      <SeatLegend />
      <ul className="mt-5 space-y-6">
        {[...quad, ...single].map((z) => (
          <ZoneGrid key={z.id} z={z} single={isSingle(z)} />
        ))}
      </ul>
      <p className="t-micro mt-4 text-ink-3">칸 순서는 실제 자리 순서가 아니에요. 비어 보이는 자리부터 모아 보여 줘요.</p>
    </section>
  );
}

function ZoneGrid({ z, single }: { z: ZoneView; single: boolean }) {
  const cells: Cell[] = [...Array<Cell>(z.apparentlyEmpty).fill("free"), ...Array<Cell>(z.uncertain).fill("unsure"), ...Array<Cell>(z.occupied).fill("busy")];
  return (
    <li>
      <div className="flex items-baseline justify-between">
        <span className="t-row">
          {z.name}
          <span className="t-sub ml-1.5 text-ink-3">{single ? "1인" : "4인 테이블"}</span>
        </span>
        <span className="t-sub num text-ink-3">
          <b className={`font-semibold ${z.apparentlyEmpty ? "text-free" : "text-ink-3"}`}>{z.apparentlyEmpty}</b> / {z.tables}
          {single ? "석" : "개"}
          {z.source !== "simulated" && <span className="ml-1 font-semibold text-blue-ink">· {videoTablesOf(z.id)}개 영상 기반</span>}
        </span>
      </div>
      <div
        className={`mt-2.5 grid ${single ? "grid-cols-[repeat(auto-fill,30px)] gap-1.5" : "grid-cols-[repeat(auto-fill,38px)] gap-1.5"}`}
        role="img"
        aria-label={`${z.name}: 비어 보임 ${z.apparentlyEmpty}, 사용 중 ${z.occupied}, 확인 어려움 ${z.uncertain}`}
      >
        {cells.map((c, i) => (
          <UnitMark key={i} unit={single ? "seat" : "table"} state={c} />
        ))}
      </div>
    </li>
  );
}

function SeatLegend() {
  return (
    <p className="t-micro mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-ink-2">
      <span className="flex items-center gap-1.5">
        <UnitMark unit="table" state="free" small />
        비어 보임
      </span>
      <span className="flex items-center gap-1.5">
        <UnitMark unit="table" state="busy" small />
        사용 중
      </span>
      <span className="flex items-center gap-1.5">
        <UnitMark unit="table" state="unsure" small />
        짐만 있거나 가려져 확인 어려움
      </span>
    </p>
  );
}

// ------------------------------------------------------------------ pickup detail
function PickupLayer() {
  const { world, active, brandFocus, setBrandFocus } = useStudent();
  if (!world) return null;
  const mine = new Map(active.map((r) => [r.order!.brandId, r.order!]));
  const list = [...world.brands].sort((a, b) => Number(mine.has(b.id)) - Number(mine.has(a.id)));
  const show = (id: string) => {
    setBrandFocus(brandFocus === id ? null : id);
    // phones: bring the map back into view
    if (window.matchMedia("(max-width: 1023px)").matches) document.getElementById("map")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <section className="pt-2" aria-label="수령">
      <p className="t-sub mx-5 mt-3 flex items-center gap-1.5 text-ink-2">
        <svg viewBox="0 0 20 20" className="size-4 text-ink-3" aria-hidden>
          <path d="M5 3h10v14l-2-1.3L11 17l-2-1.3L7 17l-2-1.3z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
        모니터에 번호가 뜨면 영수증을 들고 카운터로
      </p>
      <ul className="mt-2">
        {list.map((b) => {
          const loc = pickupShort(b.id);
          const o = mine.get(b.id);
          const on = brandFocus === b.id;
          return (
            <li key={b.id} className={`flex items-stretch ${on ? "bg-ice" : o ? "bg-ice/50" : ""}`}>
              <button onClick={() => show(b.id)} aria-pressed={on} aria-label={`${b.name} 위치를 지도에 표시`} className="flex min-w-0 flex-1 items-center gap-3 py-3 pr-2 pl-5 text-left active:bg-floor">
                <PinGlyph on={on} />
                <span className="min-w-0 flex-1">
                  <span className="t-row flex items-center gap-2">
                    {b.name}
                    {o && <span className={`num rounded-md px-1.5 text-[12px] leading-5 font-bold text-white ${o.status === "ready" ? "bg-free" : "bg-blue"}`}>{o.displayNumber}</span>}
                  </span>
                  <span className="t-sub block text-ink-3">
                    {loc ? (
                      <>
                        {loc.text}
                        {!loc.sure && " (추정)"}
                      </>
                    ) : (
                      "위치 미확인"
                    )}
                  </span>
                </span>
                <span className="text-right">
                  <span className="num block text-[15px] font-semibold">{prepText(b.p50, b.p80)}</span>
                  <span className="t-micro block text-ink-3">주문 후 준비</span>
                </span>
              </button>
              <Link href={`/app/menu/${b.id}`} aria-label={`${b.name} 메뉴`} className="flex w-14 shrink-0 flex-col items-center justify-center border-l border-line text-ink-3 active:bg-floor">
                <span className="t-micro font-semibold">메뉴</span>
                <svg viewBox="0 0 12 12" className="mt-0.5 size-3" aria-hidden>
                  <path d="M4.5 2.5 8 6l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function PinGlyph({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className={`size-5 shrink-0 ${on ? "text-blue" : "text-ink-4"}`} aria-hidden>
      <path d="M10 18s5.5-5.2 5.5-9.3A5.5 5.5 0 0 0 4.5 8.7C4.5 12.8 10 18 10 18Z" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" />
      <circle cx="10" cy="8.6" r="2" fill={on ? "#fff" : "currentColor"} />
    </svg>
  );
}

/** How many tables of a zone the recorded test video actually covers (the rest stay simulated). */
function videoTablesOf(zoneId: string): number {
  return SCENES.find((sc) => sc.mapsTo.zoneId === zoneId)?.tables.length ?? 0;
}

// ------------------------------------------------------------------ how it is calculated
/** Mirrors src/core/predict/eta.ts, prep.ts, forecast.ts and world.ts observeTable — keep in sync. */
function HowItWorks({ topic, onClose }: { topic: HowTopic | null; onClose: () => void }) {
  const { world } = useStudent();
  const videoLinked = world?.kiosks.some((k) => k.source !== "simulated") || world?.zones.some((z) => z.source !== "simulated");
  const seats = homeSummary(world)?.seats ?? null;
  const order: HowTopic[] = topic === "prep" ? ["prep", "wait", "seats"] : topic === "seats" ? ["seats", "wait", "prep"] : ["wait", "prep", "seats"];
  const blocks: Record<HowTopic, React.ReactNode> = {
    wait: (
      <HowBlock key="wait" title="주문까지 예상 대기" what="줄 맨 뒤에 선 뒤 내 차례가 되어 키오스크 화면을 누르기까지예요. 음식 준비시간은 들어 있지 않아요.">
        <li>앞에 선 사람 수에 ‘사람당 결제 건수’를 곱해요. 일행은 한 번에 결제하기도 해서 1보다 작아요.</li>
        <li>그 키오스크의 최근 30분 결제 시간을 쓰되, 기록이 적으면 전체 평균 쪽으로 당겨요.</li>
        <li>지금 주문 중인 사람의 남은 시간을 더해 400번 모의 계산하고, 가운데 60% 범위(20–80%)를 보여 줘요.</li>
        <li>가장 빠른 줄과 차이가 1분 또는 25% 안이면 함께 ‘빠른 편’으로 묶어요. 한 줄로 몰리지 않게요.</li>
      </HowBlock>
    ),
    prep: (
      <HowBlock key="prep" title="주문 후 예상 준비시간" what="키오스크 주문이 접수된 뒤 매장이 번호를 호출할 때까지예요. 줄 서는 시간과 자리 찾는 시간은 빠져요.">
        <li>한가할 때 그 매장·조리 유형(찌개, 덮밥 등)이 걸린 시간의 가운데 값에서 시작해요.</li>
        <li>그 매장에 먼저 들어온 주문 1건마다 추가 시간을 더하고, 메뉴 개수도 반영해요.</li>
        <li>매장 시간은 그 매장 대표 메뉴들의 가운데 값이에요. 매장을 고르기 전에는 하나의 시간으로 말하지 않아요.</li>
        <li>‘준비 완료’는 예측이 아니라 직원이 번호를 눌러야만 바뀌어요.</li>
      </HowBlock>
    ),
    seats: (
      <HowBlock key="seats" title="좌석 상황과 혼잡 전망" what="지금 관측한 자리 상태와, 시간대별로 붐비는 정도예요. 자리를 맡아 주거나 보장하지 않아요.">
        <li>관측 구역의 자리를 ‘비어 보임 / 사용 중 / 확인 어려움’으로 나눠요. 짐만 있거나 가려진 자리는 빈자리로 세지 않아요.</li>
        <li>4인 테이블은 ‘개’, 1인석은 ‘석’으로 따로 세요. 관측 범위 밖 자리는 숫자에 넣지 않아요.</li>
        {seats && (
          <li>
            지금은 짐만 있거나 가려진 <span className="num">{seats.unsure}</span>곳을 빈자리로 세지 않았고, 관측 밖 <span className="num">{seats.unobserved}</span>개는 숫자에 없어요.
          </li>
        )}
        <li>언제 어느 자리가 빌지는 예측하지 않아요. 도착했을 때 상황은 달라질 수 있어요.</li>
        <li>시간대별: 평소 = 같은 상황의 다른 날 {HISTORY_DAYS}일 평균, 오늘 = 지금까지, 예측 = 5–15분 뒤(세 가지 방법 중 지난 기록에서 더 잘 맞은 것).</li>
      </HowBlock>
    ),
  };
  return (
    <Sheet open={topic !== null} onClose={onClose} title="어떻게 계산하나요?">
      <div className="space-y-6">{order.map((t) => blocks[t])}</div>
      <div className="mt-6 rounded-[var(--radius-tile)] bg-floor px-4 py-3">
        <p className="t-sub font-semibold text-ink-2">세 시간을 더하지 않아요</p>
        <p className="t-sub mt-0.5 text-ink-2">줄 서는 동안 주문이 쌓이고 자리 상황도 바뀌어서, 대기·준비·자리를 하나의 ‘총 소요시간’으로 단정하지 않아요.</p>
      </div>
      <dl className="mt-4 divide-y divide-line">
        <div className="flex gap-4 py-2.5">
          <dt className="t-sub w-24 shrink-0 text-ink-3">시뮬레이션</dt>
          <dd className="t-sub">대기·좌석·준비시간의 기본 데이터와 학습 기록{videoLinked ? " (일부 제외)" : ""}</dd>
        </div>
        <div className="flex gap-4 py-2.5">
          <dt className="t-sub w-24 shrink-0 text-ink-3">사전 분석 영상</dt>
          <dd className="t-sub">{videoLinked ? "연결됨 — 왼쪽 키오스크 3대와 칸막이석 4개는 테스트 영상의 AI 분석값" : "연결 안 됨 (체험 홈에서 켤 수 있어요)"}</dd>
        </div>
        <div className="flex gap-4 py-2.5">
          <dt className="t-sub w-24 shrink-0 text-ink-3">실제 현장 연동</dt>
          <dd className="t-sub">없음 — 학교 CCTV·키오스크와 연결되지 않았어요</dd>
        </div>
      </dl>
    </Sheet>
  );
}

function HowBlock({ title, what, children }: { title: string; what: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="t-row font-semibold">{title}</h3>
      <p className="t-sub mt-0.5 text-ink-2">{what}</p>
      <ul className="t-sub mt-2 list-disc space-y-1 pl-5 text-ink-2">{children}</ul>
    </section>
  );
}
