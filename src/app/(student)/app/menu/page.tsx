"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { IconSearch } from "@/components/icons";
import { PageHeader } from "@/components/student/Chrome";
import { RatingInline } from "@/components/student/Rating";
import { useStudent } from "@/components/student/StudentProvider";
import { catalog, getBrand, menusOf, searchMenus, type CookType, type Menu } from "@/core/catalog";
import { KITCHENS } from "@/core/sim/simulator";
import { avgText, sortByRating, summarize } from "@/core/ratings";
import { useRatings } from "@/client/ratings";
import { prepForMenu } from "@/core/world";
import { pickupShort } from "@/core/layout";
import { prepText, won } from "@/lib/format";

type Sort = "fast" | "default";
type MenuSort = "popular" | "rating" | "price" | "fast";
type View = "menus" | "stores";
type Cat = "all" | "quick" | "noodle" | "stew" | "rice" | "wok" | "snack" | "fried";

const CATS: [Cat, string][] = [
  ["all", "전체"],
  ["quick", "빨리 나와요"],
  ["noodle", "면"],
  ["stew", "찌개"],
  ["rice", "밥·덮밥"],
  ["wok", "볶음·중식"],
  ["snack", "분식"],
  ["fried", "튀김·카츠"],
];
const CAT_OF: Record<CookType, Exclude<Cat, "all" | "quick">> = {
  noodle_soup: "noodle",
  cold_noodle: "noodle",
  stew: "stew",
  rice_bowl: "rice",
  curry: "rice",
  grill: "rice",
  wok: "wok",
  snack: "snack",
  fried: "fried",
  side: "snack",
};
const CAT_LABEL: Record<Exclude<Cat, "all" | "quick">, string> = { noodle: "면", stew: "찌개", rice: "밥·덮밥", wok: "볶음·중식", snack: "분식", fried: "튀김·카츠" };
const SORTS: [MenuSort, string][] = [
  ["popular", "인기순"],
  ["rating", "평점순"],
  ["price", "가격순"],
  ["fast", "빠른순"],
];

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
  const [view, setView] = useState<View>("menus");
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
          <div className="mt-3 flex gap-1.5" role="radiogroup" aria-label="보기">
            {(
              [
                ["menus", "메뉴별"],
                ["stores", "매장별"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                role="radio"
                aria-checked={view === id}
                onClick={() => setView(id)}
                className={`h-8 rounded-full border px-3 text-[13px] font-semibold ${view === id ? "border-ink bg-ink text-white" : "border-line-2 bg-white text-ink-2"}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {!q && view === "stores" && (
          <div className="mt-2 flex gap-1.5" role="radiogroup" aria-label="정렬">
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
      ) : view === "menus" ? (
        <MenuList />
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
      <p className="t-micro mx-5 mt-5 text-ink-3">
        {view === "menus" && !q ? "인기순은 시뮬레이션의 매장별 주문 비율 기준 · 평점순은 이 기기에 별점을 남기면 생겨요 · " : "시간은 주문 후 조리 예상(시뮬레이션) · "}가격은 11월 현장 키오스크 기준
      </p>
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

/**
 * Every main dish as one list (catch-table style): category chips, four sorts, and per row the dish, its
 * rating and store, the price, and "빨리 나와요" only for the quickest quarter. Prep minutes stay in the
 * store view and on the dish page.
 */
function MenuList() {
  const { world, engine } = useStudent();
  const ratings = useRatings();
  const [cat, setCat] = useState<Cat>("all");
  const [sortPick, setSort] = useState<MenuSort>("popular");
  // 평점순 only once someone has rated something on this device; until then it would sort nothing
  const anyRated = ratings.length > 0;
  const sort: MenuSort = sortPick === "rating" && !anyRated ? "popular" : sortPick;
  const mains = useMemo(() => catalog.menus.filter((m) => !m.isSide), []);
  const prep = useMemo(() => {
    const out = new Map<string, number>();
    if (engine && world) for (const m of mains) out.set(m.id, prepForMenu(engine, world.clock, m.id)?.p50 ?? NaN);
    return out;
  }, [engine, world, mains]);
  // the quickest quarter of dishes, by rank (ties keep catalog order), so the tag stays rare
  const quick = useMemo(() => {
    const ranked = mains.filter((m) => Number.isFinite(prep.get(m.id))).sort((a, b) => prep.get(a.id)! - prep.get(b.id)!);
    return new Set(ranked.slice(0, Math.floor(ranked.length / 4)).map((m) => m.id));
  }, [mains, prep]);
  const isQuick = (m: Menu) => quick.has(m.id);
  const rows = useMemo(() => {
    const byCat = mains.filter((m) => cat === "all" || (cat === "quick" ? isQuick(m) : CAT_OF[m.cookType] === cat));
    // store share of orders in the simulation, spread over its dishes in kiosk order (1st dish full weight, 2nd half…)
    const pop = (m: Menu) => (KITCHENS[m.brandId]?.popularity ?? 1) / (1 + menusOf(m.brandId).indexOf(m));
    if (sort === "rating") return sortByRating(byCat, ratings);
    if (sort === "price") return [...byCat].sort((a, b) => (a.listedPriceKrw ?? Infinity) - (b.listedPriceKrw ?? Infinity));
    if (sort === "fast") return [...byCat].sort((a, b) => (prep.get(a.id) ?? Infinity) - (prep.get(b.id) ?? Infinity));
    return [...byCat].sort((a, b) => pop(b) - pop(a));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mains, cat, sort, ratings, prep, quick]);
  return (
    <section aria-label="메뉴 목록">
      <div className="-mt-1 flex gap-1.5 overflow-x-auto px-5 pb-3 [scrollbar-width:none]" role="radiogroup" aria-label="분류">
        {CATS.map(([id, label]) => (
          <button
            key={id}
            role="radio"
            aria-checked={cat === id}
            onClick={() => setCat(id)}
            className={`h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-medium ${cat === id ? "border-ink bg-ink text-white" : "border-line-2 bg-white text-ink-2"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-line px-5 py-2.5">
        <span className="t-sub text-ink-2">
          총 <b className="num font-semibold text-ink">{rows.length}</b>개
        </span>
        <div className="flex gap-3" role="radiogroup" aria-label="정렬">
          {SORTS.filter(([id]) => id !== "rating" || anyRated).map(([id, label]) => (
            <button key={id} role="radio" aria-checked={sort === id} onClick={() => setSort(id)} className={`-my-2 min-h-11 text-[13px] ${sort === id ? "font-bold text-ink" : "font-medium text-ink-3"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <ul data-testid="menu-all">
        {rows.map((m, i) => {
          const b = getBrand(m.brandId)!;
          return (
            <li key={m.id} className="border-t border-line">
              <Link href={`/app/menu/${m.brandId}#${m.id}`} className="flex gap-3.5 px-5 py-3.5 active:bg-floor">
                <span className="relative shrink-0">
                  <DishThumb type={m.cookType} />
                  {sort === "popular" && (
                    <span className="num absolute top-0 left-0 grid size-6 place-items-center rounded-tl-[8px] rounded-br-[8px] bg-ink text-[12px] font-bold text-white">{i + 1}</span>
                  )}
                </span>
                <span className="min-w-0 flex-1 pt-0.5">
                  <span className="block truncate text-[16px] leading-6 font-bold">{m.name}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5">
                    <Stars menuId={m.id} list={ratings} />
                    <span className="t-micro text-ink-2">
                      {b.name} · {CAT_LABEL[CAT_OF[m.cookType]]}
                    </span>
                  </span>
                  <span className="mt-1.5 flex items-center gap-1.5">
                    <span className="num text-[15px] font-bold">{krw(m.listedPriceKrw)}</span>
                    {isQuick(m) && <span className="rounded bg-[#eaf1ff] px-1.5 py-0.5 text-[11px] font-semibold text-blue-ink">빨리 나와요</span>}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A small drawn plate per kind of dish (no stock photos): colour and shape tell 면/찌개/밥/튀김 apart. */
function DishThumb({ type }: { type: CookType }) {
  const k = CAT_OF[type];
  const bg = { noodle: "#f6ead8", stew: "#f6e0d6", rice: "#e3f0e3", wok: "#f3e3e3", snack: "#f8e1d3", fried: "#efe6d4" }[k];
  const food = {
    noodle: (
      <>
        <circle cx="40" cy="42" r="22" fill="#f2d79b" />
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M24 ${34 + i * 5} q8 -5 16 0 t16 0`} fill="none" stroke="#fff6dc" strokeWidth="2.4" strokeLinecap="round" />
        ))}
      </>
    ),
    stew: (
      <>
        <circle cx="40" cy="42" r="22" fill="#d6452f" />
        <circle cx="35" cy="38" r="7" fill="#fff3d6" />
        <circle cx="47" cy="47" r="5" fill="#fff3d6" />
      </>
    ),
    rice: (
      <>
        <circle cx="40" cy="42" r="22" fill="#fffdf6" />
        {["#f08c2b", "#3fae5a", "#f5c33b", "#d9472f", "#8b5cf6"].map((c, i) => (
          <circle key={c} cx={40 + Math.cos((i / 5) * 6.283) * 11} cy={42 + Math.sin((i / 5) * 6.283) * 11} r="6.5" fill={c} />
        ))}
      </>
    ),
    wok: (
      <>
        <circle cx="40" cy="42" r="22" fill="#9b3d22" />
        <rect x="29" y="35" width="9" height="6" rx="2" fill="#f2b05e" />
        <rect x="42" y="43" width="10" height="6" rx="2" fill="#7cc36a" />
      </>
    ),
    snack: (
      <>
        <circle cx="40" cy="42" r="22" fill="#eb8a4e" />
        {[
          [33, 38],
          [46, 36],
          [39, 49],
        ].map(([x, y], i) => (
          <rect key={i} x={x - 6} y={y - 2.5} width="12" height="5" rx="2.5" fill="#fff3e8" transform={`rotate(${i * 40} ${x} ${y})`} />
        ))}
      </>
    ),
    fried: (
      <>
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={23 + i * 9} y="30" width="8" height="24" rx="2" fill="#c47a2c" />
        ))}
      </>
    ),
  }[k];
  return (
    <svg width="80" height="80" viewBox="0 0 80 80" className="rounded-[8px]" aria-hidden>
      <rect width="80" height="80" fill={bg} />
      <circle cx="40" cy="42" r="28" fill="#fff" />
      {food}
    </svg>
  );
}

/** "★ 4.5 (3) ·" only when this menu has ratings on this device; nothing otherwise. */
function Stars({ menuId, list }: { menuId: string; list: ReturnType<typeof useRatings> }) {
  const r = summarize(list, menuId);
  if (r.avg == null) return null;
  return (
    <span className="t-micro num inline-flex items-center gap-0.5 font-semibold text-ink" aria-label={`평점 ${avgText(r.avg)}점, 평가 ${r.count}개`}>
      <span className="text-[#f5a524]" aria-hidden>
        ★
      </span>
      {avgText(r.avg)}
      <span className="font-normal text-ink-3">({r.count}) ·</span>
    </span>
  );
}
