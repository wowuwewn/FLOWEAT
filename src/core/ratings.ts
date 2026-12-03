/**
 * Menu ratings: pure rules shared by the store, the screens and the tests.
 * One rating per author per menu (the author is this browser; see src/client/ratings.ts).
 */

export const MAX_REVIEW = 100;

export interface Rating {
  menuId: string;
  stars: number; // 1..5
  text: string; // optional one-liner, ≤ MAX_REVIEW characters
  at: number; // last written (ms)
}

export interface RatingSummary {
  avg: number | null; // null when nobody rated
  count: number;
}

/** Returns a clean rating, or null when it cannot be saved (no menu, stars outside 1–5). */
export function normalizeRating(menuId: string, stars: number, text: string, at: number): Rating | null {
  if (!menuId) return null;
  const s = Math.round(stars);
  if (!Number.isFinite(s) || s < 1 || s > 5) return null;
  const t = Array.from(text.replace(/\s+/g, " ").trim()).slice(0, MAX_REVIEW).join("");
  return { menuId, stars: s, text: t, at };
}

/** Insert or replace the author's rating for that menu: never two for the same menu. */
export function upsertRating(list: Rating[], r: Rating): Rating[] {
  return [r, ...list.filter((x) => x.menuId !== r.menuId)];
}

export function removeRating(list: Rating[], menuId: string): Rating[] {
  return list.filter((x) => x.menuId !== menuId);
}

export function summarize(list: Rating[], menuId: string): RatingSummary {
  const mine = list.filter((x) => x.menuId === menuId);
  if (!mine.length) return { avg: null, count: 0 };
  return { avg: mine.reduce((n, x) => n + x.stars, 0) / mine.length, count: mine.length };
}

/** "4.5" — one decimal, as rating apps show it. */
export function avgText(avg: number): string {
  return (Math.round(avg * 10) / 10).toFixed(1);
}

/** Newest first, only the ones with words (stars alone are counted, not listed). */
export function recentReviews(list: Rating[], menuId: string, n = 5): Rating[] {
  return list.filter((x) => x.menuId === menuId && x.text).sort((a, b) => b.at - a.at).slice(0, n);
}

/**
 * Highest rated first; ties by more ratings; unrated keep their original order at the end.
 * Stable for equal keys, so the kiosk order survives among unrated items.
 */
export function sortByRating<T extends { id: string }>(items: T[], list: Rating[]): T[] {
  const s = new Map(items.map((m) => [m.id, summarize(list, m.id)]));
  return items
    .map((m, i) => ({ m, i, r: s.get(m.id)! }))
    .sort((a, b) => {
      if (a.r.avg == null || b.r.avg == null) return a.r.avg == null && b.r.avg == null ? a.i - b.i : a.r.avg == null ? 1 : -1;
      return b.r.avg - a.r.avg || b.r.count - a.r.count || a.i - b.i;
    })
    .map((x) => x.m);
}
