"use client";
import { notFound } from "next/navigation";
import { use, useEffect, useMemo, useState } from "react";
import { useRatings } from "@/client/ratings";
import { PageHeader } from "@/components/student/Chrome";
import { MenuSheet, RatingInline } from "@/components/student/Rating";
import { useStudent } from "@/components/student/StudentProvider";
import { getBrand, menusOf, type Menu } from "@/core/catalog";
import { pickupShort } from "@/core/layout";
import { sortByRating } from "@/core/ratings";
import { prepForMenu } from "@/core/world";
import { prepText } from "@/lib/format";

type Sort = "kiosk" | "rating";

export default function BrandPage({ params }: { params: Promise<{ brandId: string }> }) {
  const { brandId } = use(params);
  const brand = getBrand(brandId);
  const { world, engine } = useStudent();
  const all = useRatings();
  const [sort, setSort] = useState<Sort>("kiosk");
  const [sheet, setSheet] = useState<{ id: string; write: boolean } | null>(null);
  // "?rate=<menuId>" (from a ready order or the guided demo) opens that menu straight to the form
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("rate");
    if (id && menusOf(brandId).some((m) => m.id === id)) {
      setSheet({ id, write: true });
      const u = new URL(window.location.href);
      u.searchParams.delete("rate");
      history.replaceState(history.state, "", u.pathname + u.search + u.hash);
    }
  }, [brandId]);
  const items = useMemo(() => menusOf(brandId), [brandId]);
  const mains = useMemo(() => {
    const m = items.filter((x) => !x.isSide);
    return sort === "rating" ? sortByRating(m, all) : m;
  }, [items, sort, all]);
  if (!brand) notFound();
  const view = world?.brands.find((b) => b.id === brandId);
  const sides = items.filter((m) => !!m.isSide);
  const loc = pickupShort(brandId);
  const prepOf = (m: Menu) => {
    if (m.isSide) return null;
    const e = engine && world ? prepForMenu(engine, world.clock, m.id, view?.liveOrders ?? 0) : null;
    return e && Number.isFinite(e.p50) ? prepText(e.p50, e.p80) : null;
  };
  const open = sheet ? (items.find((m) => m.id === sheet.id) ?? null) : null;

  return (
    <div className="pb-8">
      <PageHeader title={brand.name} back="/app/menu" />
      <section className="px-5 pt-1 pb-5">
        <p className="t-sub text-ink-3">주문 후 조리</p>
        <p className="t-display num">{view ? prepText(view.p50, view.p80) : "–"}</p>
        <dl className="mt-4 divide-y divide-line border-y border-line">
          <Row k="수령 위치" v={loc ? `${loc.text}${loc.sure ? "" : " (추정)"}` : "미확인"} muted={!loc} />
          {view && <Row k="밀린 주문" v={`${view.backlog}건`} />}
        </dl>
      </section>

      <section aria-label="메뉴">
        <div className="flex items-center justify-between gap-3 px-5 pb-1">
          <h2 className="t-head">메뉴</h2>
          <div className="flex gap-1.5" role="radiogroup" aria-label="메뉴 정렬">
            {(
              [
                ["kiosk", "키오스크 순"],
                ["rating", "평점 높은 순"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                role="radio"
                aria-checked={sort === id}
                onClick={() => setSort(id)}
                className={`relative h-8 rounded-full px-3 text-[13px] font-semibold after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] ${sort === id ? "bg-ink text-white" : "bg-floor text-ink-2"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <ul data-testid="menu-list">
          {mains.map((m) => (
            <MenuRow key={m.id} m={m} right={prepOf(m)} onOpen={() => setSheet({ id: m.id, write: false })} />
          ))}
        </ul>
        {sides.length > 0 && (
          <>
            <h2 className="t-head mt-6 px-5 pb-1">사이드</h2>
            <ul>
              {sides.map((m) => (
                <MenuRow key={m.id} m={m} right={null} onOpen={() => setSheet({ id: m.id, write: false })} />
              ))}
            </ul>
          </>
        )}
      </section>
      <p className="t-micro mx-5 mt-5 text-ink-3">가격은 2026년 11월 현장 키오스크 기준이고, 회색 가격은 확인 전이에요. 판매 여부는 실시간이 아니에요. 별점은 이 브라우저에서 남긴 평가만 보여요.</p>

      <MenuSheet menu={open} prep={open ? prepOf(open) : null} open={!!open} startWriting={sheet?.write ?? false} onClose={() => setSheet(null)} />
    </div>
  );
}

function Row({ k, v, muted }: { k: string; v: string; muted?: boolean }) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <dt className="t-body text-ink-3">{k}</dt>
      <dd className={`t-body num text-right ${muted ? "text-ink-3" : "font-medium"}`}>{v}</dd>
    </div>
  );
}

function MenuRow({ m, right, onOpen }: { m: Menu; right: string | null; onOpen: () => void }) {
  const unconfirmed = m.priceBasis === "reference";
  return (
    <li id={m.id} className="target:bg-ice">
      <button onClick={onOpen} className="flex w-full items-center gap-3 px-5 py-3 text-left active:bg-floor" aria-haspopup="dialog" data-menu={m.id}>
        <span className="min-w-0 flex-1">
          <span className="t-row flex items-center gap-1.5">
            <span className="truncate">{m.name}</span>
            {m.field?.badge && <span className={`shrink-0 text-[11px] font-bold ${m.field.badge === "BEST" ? "text-very" : "text-normal"}`}>{m.field.badge}</span>}
          </span>
          <span className="flex flex-wrap items-center gap-x-2">
            <span className={`t-sub num ${unconfirmed ? "text-ink-3" : "text-ink-2"}`}>{m.listedPriceKrw == null ? "가격 미정" : `${m.listedPriceKrw.toLocaleString("ko-KR")}원`}</span>
            <RatingInline menuId={m.id} />
          </span>
        </span>
        {right && <span className="num shrink-0 text-[15px] font-semibold text-ink-2">{right}</span>}
      </button>
    </li>
  );
}
