"use client";
import { useEffect, useId, useRef, useState } from "react";
import { deleteRating, rateMenu, useRatings } from "@/client/ratings";
import { getBrand, type Menu } from "@/core/catalog";
import { avgText, MAX_REVIEW, recentReviews, summarize } from "@/core/ratings";
import { Sheet } from "@/components/Sheet";

const STAR = "M10 1.6l2.47 5.3 5.8.68-4.29 3.96 1.15 5.73L10 14.4l-5.13 2.87 1.15-5.73L1.73 7.58l5.8-.68z";

function Star({ on, size = 14 }: { on: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden className="shrink-0">
      <path d={STAR} fill={on ? "#f5a524" : "#dde2ea"} />
    </svg>
  );
}

/** "★ 4.5 (12)" or "아직 평가가 없어요" — the line under a menu name. */
export function RatingInline({ menuId }: { menuId: string }) {
  const s = summarize(useRatings(), menuId);
  if (s.avg == null) return <span className="t-micro text-ink-3">아직 평가가 없어요</span>;
  return (
    <span className="t-micro num inline-flex items-center gap-0.5 font-semibold text-ink-2" aria-label={`평점 ${avgText(s.avg)}점, 평가 ${s.count}개`}>
      <Star on />
      {avgText(s.avg)}
      <span className="font-normal text-ink-3">({s.count})</span>
    </span>
  );
}

/** Five big stars to tap (44px targets); arrow keys move like any radio group. */
function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (to: number) => {
    onChange(to);
    refs.current[to - 1]?.focus();
  };
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="별점">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          ref={(el) => {
            refs.current[n - 1] = el;
          }}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`별 ${n}개`}
          tabIndex={value === n || (value === 0 && n === 1) ? 0 : -1}
          onClick={() => onChange(n)}
          onKeyDown={(e) => {
            // like any radio group: arrows move from the focused star and focus follows the choice
            if (e.key === "ArrowRight" || e.key === "ArrowUp") {
              e.preventDefault();
              move(Math.min(5, n + 1));
            }
            if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
              e.preventDefault();
              move(Math.max(1, n - 1));
            }
          }}
          className="grid size-11 place-items-center rounded-full active:scale-95"
        >
          <Star on={n <= value} size={32} />
        </button>
      ))}
    </div>
  );
}

const WORD = ["", "별로예요", "아쉬워요", "보통이에요", "좋아요", "최고예요"];

/**
 * One menu in a bottom sheet: price, prep time, rating, recent reviews and this browser's own rating
 * (write, edit, delete). Opens straight to the form when `startWriting`.
 */
export function MenuSheet({ menu, prep, open, onClose, startWriting = false }: { menu: Menu | null; prep: string | null; open: boolean; onClose: () => void; startWriting?: boolean }) {
  const all = useRatings();
  const mine = menu ? (all.find((r) => r.menuId === menu.id) ?? null) : null;
  const [writing, setWriting] = useState(false);
  const [stars, setStars] = useState(0);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const textId = useId();

  useEffect(() => {
    if (!open || !menu) return;
    setWriting(startWriting);
    setStars(mine?.stars ?? 0);
    setText(mine?.text ?? "");
    setMsg(null);
    // only when a sheet opens for a menu, not on every rating change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, menu?.id, startWriting]);

  if (!menu) return null;
  const s = summarize(all, menu.id);
  const reviews = recentReviews(all, menu.id);
  const brand = getBrand(menu.brandId);
  const price = menu.listedPriceKrw == null ? "가격 미정" : `${menu.listedPriceKrw.toLocaleString("ko-KR")}원`;

  const submit = () => {
    if (!stars) return;
    if (rateMenu(menu.id, stars, text)) {
      setMsg(mine ? "평가를 고쳤어요" : "평가를 남겼어요");
      setWriting(false);
    } else setMsg("이 브라우저에 저장할 수 없어요 (개인정보 보호 모드인지 확인해 주세요)");
  };

  return (
    <Sheet open={open} onClose={onClose} title={menu.name}>
      <div data-testid="menu-sheet">
        <p className="t-sub text-ink-3">{brand?.name}</p>
        <p className="t-body num mt-1 text-ink-2">
          {price}
          {prep && <> · 예상 준비 {prep}</>}
        </p>

        <div className="mt-3 flex items-baseline gap-2" data-testid="menu-rating">
          {s.avg == null ? (
            <span className="t-body text-ink-3">아직 평가가 없어요</span>
          ) : (
            <>
              <span className="flex items-center gap-1 text-[26px] leading-8 font-bold tracking-[-0.02em]">
                <Star on size={22} />
                <span className="num">{avgText(s.avg)}</span>
              </span>
              <span className="t-sub num text-ink-3">평가 {s.count}개</span>
            </>
          )}
        </div>

        {reviews.length > 0 && (
          <ul className="mt-3 divide-y divide-line border-y border-line" aria-label="최근 후기">
            {reviews.map((r) => (
              <li key={r.menuId + r.at} className="py-2.5">
                <span className="flex items-center gap-0.5" aria-label={`별 ${r.stars}개`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} on={n <= r.stars} size={12} />
                  ))}
                  <span className="t-micro ml-1.5 text-ink-3">내 후기</span>
                </span>
                <p className="t-body mt-0.5 break-words">{r.text}</p>
              </li>
            ))}
          </ul>
        )}

        {writing ? (
          <form
            className="mt-4"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <p className="t-sub font-semibold text-ink-2">{mine ? "내 평가 고치기" : "이 메뉴 어땠어요?"}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3">
              <StarPicker value={stars} onChange={setStars} />
              <span className="t-sub font-semibold text-ink-2" aria-live="polite">
                {stars ? WORD[stars] : "별을 눌러 주세요"}
              </span>
            </div>
            <label htmlFor={textId} className="sr-only">
              한 줄 후기 (선택)
            </label>
            <input
              id={textId}
              value={text}
              onChange={(e) => {
                const next = Array.from(e.target.value);
                // a full line takes no more typing (a paste is cut to the limit instead)
                if (next.length > MAX_REVIEW && Array.from(text).length >= MAX_REVIEW) return;
                setText(next.slice(0, MAX_REVIEW).join(""));
              }}
              placeholder="한 줄 후기 (선택)"
              autoComplete="off"
              className="t-body mt-2 h-12 w-full rounded-[var(--radius-tile)] bg-floor px-3.5 outline-none focus:ring-2 focus:ring-blue"
            />
            <p className="t-micro num mt-1 text-right text-ink-3">
              {Array.from(text).length}/{MAX_REVIEW}
            </p>
            <div className="mt-2 flex gap-2">
              <button type="submit" disabled={!stars} className="h-12 flex-1 rounded-[var(--radius-tile)] bg-blue text-[16px] font-semibold text-white disabled:opacity-40">
                {mine ? "고치기" : "등록"}
              </button>
              <button type="button" onClick={() => setWriting(false)} className="h-12 rounded-[var(--radius-tile)] bg-floor px-4 text-[15px] font-semibold">
                취소
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4">
            {mine && (
              <p className="t-sub flex items-center gap-1 text-ink-2">
                내 평가
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} on={n <= mine.stars} size={14} />
                ))}
              </p>
            )}
            <div className="mt-2 flex gap-2">
              <button onClick={() => setWriting(true)} className="h-12 flex-1 rounded-[var(--radius-tile)] bg-blue text-[16px] font-semibold text-white">
                {mine ? "내 평가 고치기" : "내 평가 남기기"}
              </button>
              {mine && (
                <button
                  onClick={() => {
                    if (deleteRating(menu.id)) {
                      setStars(0);
                      setText("");
                      setMsg("평가를 지웠어요");
                    }
                  }}
                  className="h-12 rounded-[var(--radius-tile)] bg-floor px-4 text-[15px] font-semibold text-ink"
                >
                  삭제
                </button>
              )}
            </div>
          </div>
        )}
        {msg && (
          <p role="status" className="t-sub mt-2 font-semibold text-free">
            {msg}
          </p>
        )}
        <p className="t-micro mt-4 text-ink-3">평가는 이 브라우저에만 저장돼요. 다른 기기나 다른 학생과 공유되지 않아요.</p>
      </div>
    </Sheet>
  );
}
