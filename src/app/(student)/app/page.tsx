"use client";
/**
 * Student home — "should I go up now, and to which line / store?"
 * Order of information (mobile first, the desktop keeps the map on the left):
 *   0. my orders (only while tracking) — on top, ready first
 *   1. place + current state + data time / simulation label
 *   2. before you go: wait until ordering (kiosk lines), seats (4-seat tables vs single seats)
 *   3. store / menu: prep time after ordering, only once a store is chosen
 *   4. busyness by time: now vs usual vs forecast
 *   5. where: map of lines, seat zones and pickup counters; the 360° look-around is a secondary row
 * Every number comes from the world model (src/core/world.ts); missing values are "정보 부족".
 */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { getBrand, menusOf } from "@/core/catalog";
import { kioskById, pickupShort, ZONES } from "@/core/layout";
import { SCENES } from "@/core/vision/scenes";
import { HISTORY_DAYS, popularTimes, prepForMenu, type KioskView, type ZoneView } from "@/core/world";
import { trendWord } from "@/core/insight";
import { CommonsMap, recommendedKiosk, type MapLayer } from "@/components/map/CommonsMap";
import { VRButton } from "@/components/map/VRButton";
import { Wordmark } from "@/components/brand/Logo";
import { PopularLegend, PopularTimes } from "@/components/PopularTimes";
import { Sheet } from "@/components/Sheet";
import { ClockChip } from "@/components/student/DataNote";
import { useStudent } from "@/components/student/StudentProvider";
import { LIST_MAX_DOTS, lineGlyph, lineLabel } from "@/lib/crowd";
import { minuteRange, prepText, TABLE_LEVEL, won } from "@/lib/format";
import { homeSummary, LINE_LEVEL } from "@/lib/home";

const LAYERS: { id: MapLayer; label: string }[] = [
  { id: "queue", label: "대기열" },
  { id: "seats", label: "좌석" },
  { id: "pickup", label: "수령" },
];

type HowTopic = "wait" | "prep" | "seats";

export default function HomePage() {
  const { world, engine, worldError, active, layerRequest } = useStudent();
  const [how, setHow] = useState<HowTopic | null>(null);
  const mapRef = useRef<HTMLElement>(null);
  const goMap = () => mapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  // a link such as an order card's "수령 위치" asks for a layer: bring the map into view
  useEffect(() => {
    if (layerRequest > 0 && world) mapRef.current?.scrollIntoView({ block: "start" });
  }, [layerRequest, world]);

  return (
    <div className="pb-10">
      <header className="flex items-center justify-between px-5 pt-[max(env(safe-area-inset-top),14px)] lg:pt-5">
        <span className="lg:hidden">
          <Wordmark size={17} />
        </span>
        <span className="t-sub hidden font-medium text-ink-3 lg:inline">학생 홈</span>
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
          <BeforeYouGo onHow={setHow} onMap={goMap} />
          <StorePicker onHow={setHow} onMap={goMap} />
          <Trends />
          <MapSection sectionRef={mapRef} />
        </>
      )}

      <HowItWorks topic={how} onClose={() => setHow(null)} />
    </div>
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
    <section className="px-5 pt-5" aria-label="현재 상황">
      <p className="t-sub font-medium text-ink-3">1947 COMMONS · 혜당관 1층</p>
      <h1 className="t-title mt-1">{s.sentence ?? "지금 상황 정보가 부족해요"}</h1>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {s.line ? (
          <StatusPill dot={LINE_LEVEL[s.line.level].dot} bg={LINE_LEVEL[s.line.level].bg} text={LINE_LEVEL[s.line.level].text} label={`줄 ${LINE_LEVEL[s.line.level].label}`} sub={`${s.line.people}명 대기`} />
        ) : (
          <StatusPill dot="bg-unknown" bg="bg-floor" text="text-ink-3" label="줄 정보 부족" />
        )}
        {tl ? <StatusPill dot={tl.dot} bg={tl.bg} text={tl.text} label={`자리 ${tl.label}`} /> : <StatusPill dot="bg-unknown" bg="bg-floor" text="text-ink-3" label="자리 정보 부족" />}
      </div>
      <p className="t-micro mt-2.5 text-ink-3">
        {world.scenarioName} 시뮬레이션 · 실제 현장 데이터가 아니에요 · <HowLink topic="wait" onHow={onHow} label="데이터와 계산" />
      </p>
    </section>
  );
}

/** Status = coloured dot + tinted pill + words; the words stay ink so they read on every tint (AA). */
function StatusPill({ dot, bg, label, sub }: { dot: string; bg: string; text?: string; label: string; sub?: string }) {
  return (
    <span className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-semibold text-ink ${bg}`}>
      <span className={`size-2 rounded-full ${dot}`} aria-hidden />
      {label}
      {sub && <span className="num font-medium text-ink-2">· {sub}</span>}
    </span>
  );
}

// ------------------------------------------------------------------ 2. before you go
function BeforeYouGo({ onHow, onMap }: { onHow: (t: HowTopic) => void; onMap: () => void }) {
  const { world, selected, setSelected, setLayer } = useStudent();
  const s = homeSummary(world);
  if (!world || !s) return null;
  const byId = Object.fromEntries(world.kiosks.map((k) => [k.id, k]));
  const clear = s.faster?.kind === "one" || s.faster?.kind === "some";
  const rec = recommendedKiosk(world.kiosks);
  const sel = selected ? byId[selected] : null;

  return (
    <section className="px-5 pt-8" aria-labelledby="h-before">
      <h2 id="h-before" className="t-head">
        가기 전에
      </h2>

      {/* wait until ordering */}
      <div className="mt-3 rounded-[var(--radius-card)] ring-1 ring-line">
        <div className="px-4 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="t-sub font-semibold text-ink-2">주문까지 예상 대기</p>
              <p className="t-micro text-ink-3">줄에 선 뒤 키오스크 앞에 서기까지</p>
            </div>
            <HowLink topic="wait" onHow={onHow} />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <p>
              <span className={`num ${s.wait ? "t-display" : "text-[20px] font-bold text-ink-3"}`} data-testid="home-wait">
                {s.wait ?? "정보 부족"}
              </span>
              {s.wait && <span className="t-sub ml-1.5 text-ink-3">가장 빠른 줄</span>}
            </p>
            <p className="t-sub text-right font-semibold text-blue-ink">
              {s.faster?.kind === "all" ? (
                <span className="text-ink-2">어느 줄이든 비슷해요</span>
              ) : s.faster?.kind === "one" && rec ? (
                <>{kioskById(rec.id)?.label} 줄이 빠른 편</>
              ) : s.faster?.kind === "some" ? (
                <>
                  파란 줄 <span className="num">{s.faster.count}</span>곳이 빠른 편
                </>
              ) : null}
            </p>
          </div>
        </div>

        {/* the six kiosks as they stand at the door: left bank | aisle | right bank */}
        <div className="mt-3 grid grid-cols-[1fr_12px_1fr] gap-y-1.5 px-3" role="list" aria-label="키오스크 6대, 정문 기준 배치">
          {([3, 2, 1] as const).map((d) =>
            (["L", "R"] as const).map((side, i) => {
              const k = byId[`${side}${d}`];
              return (
                <div key={`${side}${d}`} role="listitem" style={{ gridColumn: i === 0 ? 1 : 3 }}>
                  <KioskCell k={k} strong={k.similar && clear} on={selected === k.id} onClick={() => setSelected(selected === k.id ? null : k.id)} />
                </div>
              );
            }),
          )}
          <p className="col-span-3 mt-0.5 flex items-center gap-2 text-[12px] font-semibold text-ink-3" aria-hidden>
            <span className="h-px flex-1 bg-line-2" />
            정문
            <span className="h-px flex-1 bg-line-2" />
          </p>
        </div>

        <div className="flex min-h-11 items-center justify-between gap-3 px-4 pb-1">
          <p className="t-sub min-w-0 text-ink-3" aria-live="polite">
            {sel ? (
              <>
                <span className="font-semibold text-ink-2">{kioskById(sel.id)?.label}</span> · 한 건에 평균 <span className="num">{Math.round(sel.meanServiceSec)}</span>초
                {sel.source !== "simulated" && <span className="ml-1 font-semibold text-blue-ink">· 사전 분석 영상</span>}
              </>
            ) : (
              <QueueKey />
            )}
          </p>
          <button
            onClick={() => {
              setLayer("queue");
              onMap();
            }}
            className="t-sub -my-1 flex min-h-11 shrink-0 items-center font-semibold text-blue-ink"
          >
            지도로 보기
          </button>
        </div>
      </div>

      {/* seats */}
      <SeatSummary onHow={onHow} onMore={() => {
        setLayer("seats");
        onMap();
      }} />
    </section>
  );
}

/** Legend for the dots in the kiosk cells. */
function QueueKey() {
  return (
    <span className="t-micro flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="flex items-center gap-1">
        <span className="size-[7px] rounded-full ring-[1.5px] ring-ink-2" aria-hidden />
        주문 중
      </span>
      <span className="flex items-center gap-1">
        <span className="size-[6px] rounded-full bg-ink-3" aria-hidden />
        대기 1명
      </span>
    </span>
  );
}

function KioskCell({ k, strong, on, onClick }: { k: KioskView; strong: boolean; on: boolean; onClick: () => void }) {
  const spec = kioskById(k.id)!;
  const text = minuteRange(k.p20, k.p80);
  const g = lineGlyph(k.people, k.inService, LIST_MAX_DOTS);
  const tone = on ? "bg-ink text-white" : strong ? "bg-ice text-blue-ink" : "bg-floor text-ink";
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      aria-label={`${spec.label}, ${text}, ${lineLabel(g)}${strong ? ", 빠른 편" : ""}`}
      data-kiosk={k.id}
      className={`flex min-h-[68px] w-full flex-col justify-center rounded-[var(--radius-tile)] px-3 py-2.5 text-left transition-colors ${tone}`}
    >
      <span className="flex items-baseline justify-between gap-1">
        <span className="num text-[17px] leading-6 font-bold tracking-[-0.02em]">{text}</span>
        <span className={`t-micro num shrink-0 ${on ? "text-white/75" : strong ? "text-blue-ink" : "text-ink-3"}`}>{spec.shortLabel}</span>
      </span>
      <span className={`t-micro num mt-0.5 block ${on ? "text-white/80" : "text-ink-2"}`} data-testid="kiosk-count">
        대기 {g.waiting}명
      </span>
      <QueueDots g={g} on={on} strong={strong} />
    </button>
  );
}

/** The line itself: a ring for the person ordering, one dot per person waiting (up to 8), then "+N". */
function QueueDots({ g, on, strong }: { g: ReturnType<typeof lineGlyph>; on: boolean; strong: boolean }) {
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

function SeatSummary({ onHow, onMore }: { onHow: (t: HowTopic) => void; onMore: () => void }) {
  const { world } = useStudent();
  const s = homeSummary(world)?.seats ?? null;
  return (
    <div className="mt-3 rounded-[var(--radius-card)] px-4 pt-4 pb-1 ring-1 ring-line">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="t-sub font-semibold text-ink-2">지금 좌석</p>
          <p className="t-micro text-ink-3">관측한 자리 중 비어 보이는 곳 · 추정치</p>
        </div>
        <HowLink topic="seats" onHow={onHow} />
      </div>
      {s ? (
        <>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <SeatCount label="여럿이라면" caption="4인 테이블이 비어 보여요" n={s.quad} unit="개" glyph="table" />
            <SeatCount label="혼자라면" caption="1인석이 비어 보여요" n={s.solo} unit="석" glyph="seat" />
          </div>
          <p className="t-micro mt-2.5 text-ink-3">
            짐만 있거나 가려진 <span className="num font-semibold text-ink-2">{s.unsure}</span>곳은 빈자리로 세지 않았어요. 관측 밖 <span className="num">{s.unobserved}</span>개는 숫자에 없어요.
          </p>
        </>
      ) : (
        <p className="t-body mt-2 text-ink-3">관측한 자리 정보가 없어 빈자리를 셀 수 없어요.</p>
      )}
      <div className="flex justify-end">
        <button onClick={onMore} className="t-sub flex min-h-11 items-center font-semibold text-blue-ink">
          구역별로 보기
        </button>
      </div>
    </div>
  );
}

function SeatCount({ label, caption, n, unit, glyph }: { label: string; caption: string; n: number; unit: string; glyph: "seat" | "table" }) {
  return (
    <div className="rounded-[var(--radius-tile)] bg-floor px-3.5 py-3">
      <p className="t-sub flex items-center gap-1.5 font-medium text-ink-2">
        <UnitMark unit={glyph} state="free" small />
        {label}
      </p>
      <p className="num mt-1">
        <span className={`text-[28px] leading-9 font-bold tracking-[-0.02em] ${n ? "text-free" : "text-ink-3"}`}>{n}</span>
        <span className="ml-0.5 text-[16px] font-semibold">{unit}</span>
      </p>
      <p className="t-micro text-ink-3">{caption}</p>
    </div>
  );
}

// ------------------------------------------------------------------ 3. store / menu
function StorePicker({ onHow, onMap }: { onHow: (t: HowTopic) => void; onMap: () => void }) {
  const { world, engine, setLayer, setBrandFocus } = useStudent();
  const [pick, setPick] = useState<string | null>(null);
  if (!world || !engine) return null;
  const b = pick ? world.brands.find((x) => x.id === pick) ?? null : null;
  const mains = b ? menusOf(b.id).filter((m) => !m.isSide).slice(0, 3) : [];
  const brandPrep = b && Number.isFinite(b.p50) ? prepText(b.p50, b.p80) : null;
  return (
    <section className="px-5 pt-8" aria-labelledby="h-store">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="h-store" className="t-head">
            매장 고르기
          </h2>
          <p className="t-sub text-ink-3">고르면 주문 후 예상 준비시간을 보여 드려요</p>
        </div>
        <HowLink topic="prep" onHow={onHow} />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label="매장">
        {world.brands.map((x) => (
          <button
            key={x.id}
            role="radio"
            aria-checked={pick === x.id}
            onClick={() => setPick(pick === x.id ? null : x.id)}
            className={`h-10 rounded-full px-3.5 text-[14px] font-semibold ${pick === x.id ? "bg-ink text-white" : "bg-floor text-ink-2"}`}
          >
            {x.name}
          </button>
        ))}
      </div>

      {b ? (
        <div className="mt-3 rounded-[var(--radius-card)] px-4 py-4 ring-1 ring-line" aria-live="polite" data-testid="store-detail">
          <p className="t-sub font-semibold text-ink-2">
            {b.name} <span className="font-normal text-ink-3">· {b.cuisine}</span>
          </p>
          <p className="t-micro mt-2 text-ink-3">주문 후 예상 준비시간 (주문 접수 → 호출)</p>
          <p className="mt-0.5">
            <span className={`num ${brandPrep ? "t-display" : "text-[20px] font-bold text-ink-3"}`}>{brandPrep ?? "정보 부족"}</span>
          </p>
          <p className="t-micro text-ink-3">
            이 매장 대표 메뉴들의 가운데 값 · 지금 밀린 주문 <span className="num">{b.backlog}</span>건 기준
          </p>
          {mains.length > 0 && (
            <ul className="mt-3 divide-y divide-line">
              {mains.map((m) => {
                const e = prepForMenu(engine, world.clock, m.id, b.liveOrders);
                return (
                  <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="t-body block truncate">{m.name}</span>
                      <span className="t-micro num block text-ink-3">{won(m.listedPriceKrw)}</span>
                    </span>
                    <span className="num shrink-0 text-[15px] font-semibold">{e && Number.isFinite(e.p50) ? prepText(e.p50, e.p80) : "정보 부족"}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            <Link href={`/app/menu/${b.id}`} className="flex h-11 items-center rounded-[var(--radius-tile)] bg-ink px-4 text-[15px] font-semibold text-white">
              메뉴 전체 보기
            </Link>
            <button
              onClick={() => {
                setLayer("pickup");
                setBrandFocus(b.id);
                onMap();
              }}
              className="h-11 rounded-[var(--radius-tile)] bg-floor px-4 text-[15px] font-semibold text-ink"
            >
              받는 곳 보기
            </button>
          </div>
        </div>
      ) : (
        <p className="t-sub mt-3 flex min-h-11 items-center justify-between gap-3 rounded-[var(--radius-tile)] bg-floor px-4 text-ink-3">
          매장을 고르기 전에는 준비시간을 하나로 말하지 않아요.
          <Link href="/app/menu" className="shrink-0 font-semibold text-blue-ink">
            메뉴 검색
          </Link>
        </p>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ 4. by time
function Trends() {
  const { world, engine } = useStudent();
  const [metric, setMetric] = useState<"lines" | "tables">("lines");
  const pt = useMemo(() => (engine && world ? popularTimes(engine, world, metric) : null), [engine, world, metric]);
  if (!world) return null;
  const fc = (metric === "lines" ? world.forecast.lines : world.forecast.tables)?.find((p) => p.horizonSec === 900) ?? null;
  const nowV = pt?.slots.find((s) => s.isNow)?.today ?? null;
  const word = fc && nowV !== null ? trendWord(nowV, fc.value, metric === "lines" ? 3 : 0.05) : null;
  const vs = pt ? { busier: "평소보다 붐벼요", quieter: "평소보다 한산해요", usual: "평소와 비슷해요", unknown: null }[pt.vsUsual] : null;
  return (
    <section className="px-5 pt-8" aria-labelledby="h-trend">
      <div className="flex items-center justify-between gap-3">
        <h2 id="h-trend" className="t-head">
          시간대별 혼잡
        </h2>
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
function MapSection({ sectionRef }: { sectionRef: React.Ref<HTMLElement> }) {
  const { world, layer, setLayer, active } = useStudent();
  if (!world) return null;
  return (
    <section ref={sectionRef} className="scroll-mt-2 pt-8" aria-labelledby="h-map" id="map">
      <h2 id="h-map" className="t-head px-5">
        위치와 자세히
      </h2>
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
      <div className="mx-4 mt-6 border-t border-line pt-2">
        <VRButton kiosks={world.kiosks} zones={world.zones} tSec={world.clock.tSec} highlightBrands={active.map((r) => r.order!.brandId)} highlightLabels={Object.fromEntries(active.map((r) => [r.order!.brandId, String(r.order!.displayNumber)]))} />
      </div>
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
type Cell = "free" | "busy" | "unsure";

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

/**
 * One cell per seating unit, cinema-seat-map style: free = green outline you could "pick",
 * taken = filled grey, unsure = dashed. The glyph inside says what the unit is (one seat / a 4-seat table).
 */
function UnitMark({ unit, state, small }: { unit: "seat" | "table"; state: Cell; small?: boolean }) {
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
