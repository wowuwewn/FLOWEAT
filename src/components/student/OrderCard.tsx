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

  return (
    <motion.article
      layout={!reduce}
      className={`overflow-hidden rounded-[16px] ${isReady ? "bg-white text-ink ring-2 ring-[#3cbf83]" : finished ? "bg-floor text-ink-3" : "bg-white text-ink ring-1 ring-line"}`}
      style={isReady && !reduce ? { animation: "ready-pop 520ms var(--ease-out-soft)" } : undefined}
      aria-label={`${brand?.name} ${o.displayNumber}번 주문, ${isReady ? "준비 완료" : finished ? "추적 종료" : "만드는 중"}`}
      data-testid="order-card"
      data-status={o.status}
    >
      {isReady && (
        <p className="flex items-center gap-2 bg-[#e7f7ee] px-5 py-2.5 text-[15px] font-bold text-[#08734a]">
          <svg viewBox="0 0 20 20" className="size-[18px]" aria-hidden>
            <circle cx="10" cy="10" r="9" fill="#3cbf83" />
            <path d="M6 10.2l2.6 2.6L14 7.4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          준비 완료 · 카운터에서 받아 가세요
        </p>
      )}
      <div className="flex items-start justify-between gap-3 px-5 pt-4">
        <div className="min-w-0">
          <p className="truncate text-[18px] leading-6 font-bold tracking-[-0.02em]">
            {brand?.name}
            {!finished && <span className={`ml-2 rounded px-1.5 py-0.5 align-[2px] text-[11px] font-bold ${isReady ? "bg-[#e7f7ee] text-[#08734a]" : "bg-[#eaf1ff] text-blue-ink"}`}>{isReady ? "준비 완료" : "만드는 중"}</span>}
          </p>
          <p className="t-sub text-ink-3">
            {isReady ? (o.readyAt ? `${since(o.readyAt, now)} 준비 완료` : "준비 완료") : finished ? (o.status === "closed" ? "받은 주문" : "추적 종료") : `${since(o.acceptedAt, now)} 주문`}
          </p>
        </div>
        <p className={`num shrink-0 text-right leading-none font-extrabold tracking-[-0.03em] ${isReady ? "text-[#08734a]" : finished ? "" : "text-blue"} ${large ? "text-[48px]" : "text-[40px]"}`}>
          <span className="mb-1 block text-[11px] font-semibold tracking-normal text-ink-3">주문번호</span>
          {o.displayNumber}
        </p>
      </div>

      {!finished && (
        <div className="px-5 pt-3 pb-4">
          <p className="text-[17px] leading-6 font-bold tracking-[-0.015em]">
            {isReady ? "영수증을 들고 카운터로 가요" : o.prepEstimate ? `보통 ${prepText(o.prepEstimate.p50, o.prepEstimate.p80)} 걸려요` : "만들고 있어요"}
          </p>
          {/* real states only: accepted (주문 받음 → 만드는 중) → ready → received */}
          <ol className="mt-3 grid grid-cols-4 text-center text-[12px]" aria-label="진행 상태">
            {(["주문 받음", "만드는 중", "준비 완료", "받음"] as const).map((t, i) => {
              const at = isReady ? 2 : 1;
              const done = i <= at;
              return (
                <li key={t} className={`relative pt-4 ${i === at ? "font-bold" : ""} ${isReady ? (done ? (i === at ? "text-[#08734a]" : "text-ink-2") : "text-ink-3") : done ? (i === at ? "text-blue-ink" : "text-ink-2") : "text-ink-3"}`} aria-current={i === at ? "step" : undefined}>
                  <span className={`absolute top-[5px] right-0 left-0 h-[3px] ${i < at ? (isReady ? "bg-[#3cbf83]" : "bg-blue") : i === at ? (isReady ? "bg-gradient-to-r from-[#3cbf83] from-50% to-line to-50%" : "bg-gradient-to-r from-blue from-50% to-line to-50%") : "bg-line"}`} aria-hidden />
                  <span className={`absolute top-0 left-1/2 size-[13px] -translate-x-1/2 rounded-full ${done ? (isReady ? "bg-[#3cbf83]" : "bg-blue") : "bg-line"}`} aria-hidden />
                  {t}
                </li>
              );
            })}
          </ol>
          {late && <p className="t-sub mt-2 text-ink-3">평소보다 늦어지고 있어요</p>}
          <p className={`mt-3 rounded-[8px] px-3.5 py-2.5 text-[12.5px] leading-5 bg-[#f5f6f8] text-ink-2`}>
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
          <div className="mt-3.5 flex items-center justify-between gap-2">
            <span className="text-[14px] font-bold text-ink">받는 곳</span>
            <Link href={pickupHref} className={`t-sub flex min-h-11 items-center gap-1 font-medium underline-offset-2 hover:underline text-ink-2`}>
              <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
                <path d="M10 17s5-4.6 5-8.5A5 5 0 0 0 5 8.5C5 12.4 10 17 10 17z" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="10" cy="8.5" r="1.8" fill="currentColor" />
              </svg>
              {loc ? `${bandName(o.brandId)}${loc.text}` : "위치 미확인"}
            </Link>
          </div>
          <PickupMap brandId={o.brandId} className="mt-1" />
        </div>
      )}
      {finished && <div className="h-4" />}
      {canRate && (
        <Link
          href={rateHref}
          className={`mx-5 mb-4 flex h-11 items-center justify-center gap-1.5 rounded-[12px] text-[15px] font-semibold bg-white text-ink ring-1 ring-line`}
          data-testid="rate-link"
        >
          <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
            <path d="M10 1.6l2.47 5.3 5.8.68-4.29 3.96 1.15 5.73L10 14.4l-5.13 2.87 1.15-5.73L1.73 7.58l5.8-.68z" fill="currentColor" />
          </svg>
          먹은 메뉴 평가하기 <span className="font-normal opacity-80">(선택)</span>
        </Link>
      )}

      {(onClose || onForget) && (
        <div className="flex border-t border-line">
          {isReady && onClose && (
            <button onClick={onClose} className="h-12 flex-1 text-[15px] font-bold text-[#08734a]">
              받았어요
            </button>
          )}
          {onForget && (
            <button onClick={onForget} className={`h-12 flex-1 text-[14px] font-medium ${isReady ? "border-l border-line text-ink-3" : "text-ink-3"}`}>
              {finished ? "목록에서 지우기" : "알림 그만 받기"}
            </button>
          )}
        </div>
      )}
    </motion.article>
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
