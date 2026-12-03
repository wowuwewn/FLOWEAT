"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { IconSearch } from "@/components/icons";
import { PageHeader } from "@/components/student/Chrome";
import { RatingInline } from "@/components/student/Rating";
import { useStudent } from "@/components/student/StudentProvider";
import { catalog, getBrand, menusOf, searchMenus } from "@/core/catalog";
import { prepForMenu } from "@/core/world";
import { pickupShort } from "@/core/layout";
import { prepText, won } from "@/lib/format";

type Sort = "fast" | "default";

function summary(brandId: string) {
  const mains = menusOf(brandId).filter((m) => !m.isSide);
  const prices = mains.map((m) => m.listedPriceKrw).filter((p): p is number => p != null);
  return { from: prices.length ? Math.min(...prices) : null, picks: [...new Set(mains.map((m) => m.name.replace(/\(.*?\)/g, "").trim()))].slice(0, 3) };
}

const krw = (n: number | null) => (n == null ? "가격 미정" : `${n.toLocaleString("ko-KR")}원`);

export default function MenuPage() {
  const { world, engine } = useStudent();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("fast");
  const [open, setOpen] = useState<string | null>(null);
  const results = useMemo(() => searchMenus(q).slice(0, 40), [q]);
  const list = useMemo(() => {
    const base = world?.brands ?? catalog.brands.map((b) => ({ ...b, p20: NaN, p50: NaN, p80: NaN, backlog: 0, liveOrders: 0 }));
    const rows = base.map((b) => ({ ...b, ...summary(b.id) }));
    return sort === "fast" && world ? [...rows].sort((a, b) => a.p50 - b.p50) : rows;
  }, [world, sort]);

  return (
    <div className="pb-8">
      <PageHeader title="메뉴" />
      <div className="sticky top-0 z-10 bg-white px-5 pt-1 pb-3">
        <label className="flex h-11 items-center gap-2 rounded-[var(--radius-tile)] bg-floor px-3.5">
          <IconSearch className="size-[18px] text-ink-3" />
          <span className="sr-only">메뉴 검색</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="찌개, 쌀국수, 돈카츠" className="t-body min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-4" />
        </label>
        {!q && (
          <div className="mt-3 flex gap-1.5" role="radiogroup" aria-label="정렬">
            {(
              [
                ["fast", "빨리 나오는 순"],
                ["default", "키오스크 순"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                role="radio"
                aria-checked={sort === id}
                onClick={() => setSort(id)}
                className={`h-8 rounded-full px-3 text-[13px] font-semibold ${sort === id ? "bg-ink text-white" : "bg-floor text-ink-2"}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {q ? (
        <section aria-live="polite">
          {results.length === 0 ? (
            <p className="t-body px-5 py-12 text-center text-ink-3">‘{q}’ 메뉴가 없어요</p>
          ) : (
            <ul>
              {results.map((m) => {
                const e = engine && world ? prepForMenu(engine, world.clock, m.id) : null;
                const b = getBrand(m.brandId)!;
                return (
                  <li key={m.id}>
                    <Link href={`/app/menu/${m.brandId}#${m.id}`} className="flex items-center gap-3 px-5 py-3 active:bg-floor">
                      <span className="min-w-0 flex-1">
                        <span className="t-row block truncate">{m.name}</span>
                        <span className="flex flex-wrap items-center gap-x-2">
                          <span className="t-sub num text-ink-3">
                            {b.name} · {krw(m.listedPriceKrw)}
                          </span>
                          <RatingInline menuId={m.id} />
                        </span>
                      </span>
                      {e && !m.isSide && <span className="num shrink-0 text-[15px] font-semibold">{prepText(e.p50, e.p80)}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : (
        <>
          <p className="t-micro mx-5 mb-1 text-ink-3">주문 후 예상 준비시간 · 매장을 누르면 메뉴별 시간과 받는 곳을 보여 드려요</p>
          <ul aria-label="매장">
            {list.map((b) => {
              const ok = Number.isFinite(b.p50);
              const on = open === b.id;
              return (
                <li key={b.id} className={on ? "bg-floor/60" : ""}>
                  <button
                    onClick={() => setOpen(on ? null : b.id)}
                    aria-expanded={on}
                    aria-controls={`store-${b.id}`}
                    className="flex w-full items-center gap-4 px-5 py-3.5 text-left active:bg-floor"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="t-row block">{b.name}</span>
                      <span className="t-sub block truncate text-ink-3">{b.picks.join(" · ")}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="num block text-[16px] font-semibold tracking-[-0.01em]">{ok ? prepText(b.p50, b.p80) : "–"}</span>
                      <span className="t-micro num block text-ink-3">{b.from != null ? `${b.from.toLocaleString("ko-KR")}원~` : ""}</span>
                    </span>
                    <svg viewBox="0 0 12 12" className={`size-3 shrink-0 text-ink-4 transition-transform ${on ? "rotate-180" : ""}`} aria-hidden>
                      <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {on && <StoreDetail id={b.id} />}
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p className="t-micro mx-5 mt-5 text-ink-3">시간은 주문 후 조리 예상(시뮬레이션) · 가격은 11월 현장 키오스크 기준</p>
    </div>
  );
}

/**
 * One store, opened in place: its time is the middle of its main dishes (never one time for the whole
 * hall), with the current backlog it assumes, the first dishes' own times, and where to pick up.
 */
function StoreDetail({ id }: { id: string }) {
  const { world, engine } = useStudent();
  const pickupHref = usePickupHref(id);
  const b = world?.brands.find((x) => x.id === id) ?? null;
  if (!world || !engine || !b) return null;
  const mains = menusOf(b.id).filter((m) => !m.isSide).slice(0, 3);
  const brandPrep = Number.isFinite(b.p50) ? prepText(b.p50, b.p80) : null;
  const loc = pickupShort(b.id);
  return (
    <div id={`store-${id}`} className="px-5 pb-4" data-testid="store-detail" aria-live="polite">
      <div className="rounded-[var(--radius-card)] bg-white px-4 py-3.5 ring-1 ring-line">
        <p className="t-micro text-ink-3">주문 후 예상 준비시간 (주문 접수 → 호출)</p>
        <p className="mt-0.5">
          <span className={`num ${brandPrep ? "t-display" : "text-[20px] font-bold text-ink-3"}`}>{brandPrep ?? "정보 부족"}</span>
        </p>
        <p className="t-micro text-ink-3">
          대표 메뉴들의 가운데 값 · 지금 밀린 주문 <span className="num">{b.backlog}</span>건 기준
        </p>
        {mains.length > 0 && (
          <ul className="mt-2 divide-y divide-line">
            {mains.map((m) => {
              const e = prepForMenu(engine, world.clock, m.id, b.liveOrders);
              return (
                <li key={m.id} className="flex items-center justify-between gap-3 py-2">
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
        <p className="t-sub mt-2 text-ink-3">
          받는 곳 · {loc ? `${loc.text}${loc.sure ? "" : " (추정)"}` : "위치 미확인"}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={`/app/menu/${b.id}`} className="flex h-11 items-center rounded-[var(--radius-tile)] bg-ink px-4 text-[15px] font-semibold text-white">
            메뉴 전체 보기
          </Link>
          <Link href={pickupHref} className="flex h-11 items-center rounded-[var(--radius-tile)] bg-floor px-4 text-[15px] font-semibold text-ink">
            받는 곳 보기
          </Link>
        </div>
      </div>
    </div>
  );
}

/** The home's map on the pickup layer for this store, keeping the demo context already in the URL. */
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
