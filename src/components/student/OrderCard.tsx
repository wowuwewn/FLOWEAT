"use client";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { getBrand } from "@/core/catalog";
import { counterFor, pickupShort } from "@/core/layout";
import type { TrackResult } from "@/core/orders/service";
import { prepText, since } from "@/lib/format";
import { useNow } from "@/client/hooks";
import { PickupMap } from "@/components/student/HallMap";

/** One tracked order, as a pass. Status only changes on real events — never from the estimate. */
export function OrderCard({ r, onClose, onForget, large }: { r: TrackResult; onClose?: () => void; onForget?: () => void; large?: boolean }) {
  const o = r.order!;
  const brand = getBrand(o.brandId);
  const now = useNow(1000);
  const reduce = useReducedMotion();
  const isReady = o.status === "ready";
  const finished = o.status === "closed" || o.status === "expired" || r.state !== "ok";
  const loc = pickupShort(o.brandId);
  const late = o.status === "accepted" && o.prepEstimate && now - o.acceptedAt > o.prepEstimate.p80 * 1000;
  const pickupHref = usePickupHref(o.brandId);
  // after the meal: rate what was ordered (first dish of this store's order); never required
  const rateId = o.items[0]?.menuId ?? null;
  const rateHref = useRateHref(o.brandId, rateId);
  const canRate = !!rateId && (isReady || o.status === "closed");

  const accent = isReady ? "text-free-ink" : finished ? "text-ink-3" : "text-blue";
  return (
    <motion.article
      layout={!reduce}
      className={`border-b-8 border-floor bg-white last:border-b-0 ${finished ? "text-ink-3" : "text-ink"}`}
      style={isReady && !reduce ? { animation: "ready-pop 520ms var(--ease-out-soft)" } : undefined}
      aria-label={`${brand?.name} ${o.displayNumber}번 주문, ${isReady ? "준비 완료" : finished ? "추적 종료" : "만드는 중"}`}
      data-testid="order-card"
      data-status={o.status}
    >
      {isReady && (
        <p className="flex h-12 items-center gap-2 bg-free-bg px-5 text-[16px] font-bold text-free-ink">
          <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
            <circle cx="10" cy="10" r="9" fill="currentColor" />
            <path d="M6 10.2l2.6 2.6L14 7.4" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          준비 완료 · 카운터에서 받아 가세요
        </p>
      )}

      <div className="px-5 pt-5">
        <p className="truncate text-[20px] leading-7 font-bold tracking-[-0.02em]">{brand?.name}</p>
        <p className="t-label mt-0.5 text-ink-3">
          {isReady ? (o.readyAt ? `${since(o.readyAt, now)} 준비 완료` : "준비 완료") : finished ? (o.status === "closed" ? "받은 주문" : "추적 종료") : `만드는 중 · ${since(o.acceptedAt, now)} 주문`}
        </p>

        <p className="t-label mt-5 text-ink-3">주문번호</p>
        <p className={`t-num-xl num ${accent} ${large ? "lg:text-[56px] lg:leading-[60px]" : ""}`}>{o.displayNumber}</p>
        {!finished && (
          <p className="mt-2 text-[16px] leading-6 font-semibold tracking-[-0.01em]">
            {isReady ? "영수증을 들고 카운터로 가요" : o.prepEstimate ? `보통 ${prepText(o.prepEstimate.p50, o.prepEstimate.p80)} 걸려요` : "만들고 있어요"}
          </p>
        )}
      </div>

      {!finished && (
        <>
          <div className="px-5 pt-5 pb-5">
            {/* real states only: accepted (주문 받음 → 만드는 중) → ready → received */}
            <StepTracker steps={["주문 받음", "만드는 중", "준비 완료", "받음"]} at={isReady ? 2 : 1} tone={isReady ? "free" : "blue"} label="진행 상태" />
            {late && <p className="t-label mt-3 text-ink-3">평소보다 늦어지고 있어요</p>}
            <p className="t-label mt-4 rounded-tile bg-floor px-4 py-3.5 text-ink-2">
              {isReady ? (
                <>
                  <b className="num font-bold">{o.displayNumber}</b>번이 호출됐어요. 영수증을 들고 아래 받는 곳으로 가요.
                </>
              ) : (
                <>
                  호출 모니터에 <b className="num font-bold">{o.displayNumber}</b>번이 뜨면 영수증을 들고 카운터로 가요.
                </>
              )}
            </p>
          </div>

          <div className="h-2 bg-floor" aria-hidden />

          <div className="px-5 pt-5 pb-5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="t-head">받는 곳</h3>
              <Link href={pickupHref} className="flex min-h-11 items-center gap-1 text-[15px] font-medium text-ink-2 underline-offset-2 hover:underline">
                <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
                  <path d="M10 17s5-4.6 5-8.5A5 5 0 0 0 5 8.5C5 12.4 10 17 10 17z" fill="none" stroke="currentColor" strokeWidth="1.75" />
                  <circle cx="10" cy="8.5" r="1.8" fill="currentColor" />
                </svg>
                {loc ? `${bandName(o.brandId)}${loc.text}` : "위치 미확인"}
              </Link>
            </div>
            <PickupMap brandId={o.brandId} className="mt-2" />
          </div>
        </>
      )}

      {(canRate || onClose || onForget) && (
        <div className={`space-y-2 px-5 pb-5 ${finished ? "pt-4" : ""}`}>
          {isReady && onClose && (
            <button onClick={onClose} className="flex h-13 w-full items-center justify-center rounded-tile bg-blue text-[17px] font-bold text-white active:bg-blue-ink">
              받았어요
            </button>
          )}
          {canRate && (
            <Link href={rateHref} className="flex h-12 items-center justify-center gap-1.5 rounded-tile bg-floor text-[15px] font-semibold text-ink" data-testid="rate-link">
              <svg viewBox="0 0 20 20" className="size-4 text-normal-dot" aria-hidden>
                <path d="M10 1.6l2.47 5.3 5.8.68-4.29 3.96 1.15 5.73L10 14.4l-5.13 2.87 1.15-5.73L1.73 7.58l5.8-.68z" fill="currentColor" />
              </svg>
              먹은 메뉴 평가하기 <span className="font-normal text-ink-3">(선택)</span>
            </Link>
          )}
          {onForget && (
            <button onClick={onForget} className="t-label flex min-h-11 w-full items-center justify-center text-ink-3 underline-offset-2 hover:underline">
              {finished ? "목록에서 지우기" : "알림 그만 받기"}
            </button>
          )}
        </div>
      )}
    </motion.article>
  );
}

/**
 * A few named steps on one line: done = dark dot with a check, current = accent dot with a halo and a bold
 * label, later = small grey dot. Used by the order card (and sized up for the split demo's guide).
 */
export function StepTracker({ steps, at, tone = "blue", label, size = "md" }: { steps: readonly string[]; at: number; tone?: "blue" | "free"; label: string; size?: "md" | "lg" }) {
  const accent = tone === "free" ? { dot: "bg-free-line", halo: "ring-free-line/25", text: "text-free-ink" } : { dot: "bg-blue", halo: "ring-blue/20", text: "text-blue-ink" };
  const big = size === "lg";
  return (
    <ol className="grid text-center" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label={label}>
      {steps.map((t, i) => {
        const done = i < at;
        const cur = i === at;
        return (
          <li key={t} className={`relative flex flex-col items-center ${big ? "text-[15px] leading-5" : "t-label"} ${cur ? `font-bold ${accent.text}` : done ? "text-ink-2" : "text-ink-3"}`} aria-current={cur ? "step" : undefined}>
            {i > 0 && <span className={`absolute top-[8px] right-1/2 h-0.5 w-full ${i <= at ? "bg-ink" : "bg-line-2"}`} aria-hidden />}
            <span className="relative z-[1] grid size-[18px] place-items-center" aria-hidden>
              {done ? (
                <span className="grid size-[18px] place-items-center rounded-full bg-ink">
                  <svg viewBox="0 0 12 12" className="size-2.5">
                    <path d="M2.5 6.2l2.2 2.2 4.8-4.8" fill="none" stroke="#fff" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              ) : cur ? (
                <span className={`size-3 rounded-full ${accent.dot} ring-[5px] ${accent.halo}`} />
              ) : (
                <span className="size-2 rounded-full bg-line-2" />
              )}
            </span>
            <span className={`mt-2 px-0.5 break-keep ${done ? "" : ""}`}>{t}</span>
            {done && <span className="sr-only">(완료)</span>}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * "/app?layer=pickup&brand=<id>" plus whatever the current URL already carries (session, scenario,
 * demo clock…), so the jump keeps the same demo context. The home reads these on every navigation.
 */
function usePickupHref(brandId: string): string {
  const base = `/app?layer=pickup&brand=${encodeURIComponent(brandId)}`;
  const [href, setHref] = useState(base);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    q.set("layer", "pickup");
    q.set("brand", brandId);
    setHref(`/app?${q.toString()}`);
  }, [brandId]);
  return href;
}

/** "/app/menu/<brand>?rate=<menu>" keeping the demo context, like the pickup link above. */
function useRateHref(brandId: string, menuId: string | null): string {
  const base = `/app/menu/${encodeURIComponent(brandId)}${menuId ? `?rate=${encodeURIComponent(menuId)}` : ""}`;
  const [href, setHref] = useState(base);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    for (const k of ["layer", "brand", "rate"]) q.delete(k);
    if (menuId) q.set("rate", menuId);
    setHref(`/app/menu/${encodeURIComponent(brandId)}?${q.toString()}`);
  }, [brandId, menuId]);
  return href;
}

/** "파란 구역 · " / "노란 구역 · " — the counter row's colour on the guide and on the map below. */
function bandName(brandId: string): string {
  const band = counterFor(brandId).slots[0]?.band;
  return band === "blue" ? "파란 구역 · " : band === "yellow" ? "노란 구역 · " : "";
}
