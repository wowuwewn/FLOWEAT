import { describe, expect, it } from "vitest";
import { avgText, MAX_REVIEW, normalizeRating, recentReviews, removeRating, sortByRating, summarize, upsertRating, type Rating } from "./ratings";

const r = (menuId: string, stars: number, text = "", at = 1): Rating => ({ menuId, stars, text, at });

describe("menu ratings", () => {
  it("accepts 1–5 stars, stars alone, and trims the review to 100 characters", () => {
    expect(normalizeRating("m1", 0, "", 1)).toBeNull();
    expect(normalizeRating("m1", 6, "", 1)).toBeNull();
    expect(normalizeRating("", 4, "", 1)).toBeNull();
    expect(normalizeRating("m1", 4, "", 1)).toEqual({ menuId: "m1", stars: 4, text: "", at: 1 });
    expect(normalizeRating("m1", 3, "  맛있  어요 \n", 1)!.text).toBe("맛있 어요");
    expect(Array.from(normalizeRating("m1", 5, "가".repeat(130), 1)!.text)).toHaveLength(MAX_REVIEW);
  });

  it("keeps one rating per menu: a second rating replaces the first", () => {
    let list: Rating[] = [];
    list = upsertRating(list, r("m1", 2, "별로", 1));
    list = upsertRating(list, r("m2", 5, "", 2));
    list = upsertRating(list, r("m1", 4, "다시 먹으니 괜찮아요", 3));
    expect(list.filter((x) => x.menuId === "m1")).toHaveLength(1);
    expect(summarize(list, "m1")).toEqual({ avg: 4, count: 1 });
    expect(removeRating(list, "m1").some((x) => x.menuId === "m1")).toBe(false);
  });

  it("averages exactly and shows one decimal", () => {
    const list = [r("m1", 5), r("m1", 4), r("m1", 4)];
    expect(summarize(list, "m1").avg).toBeCloseTo(13 / 3);
    expect(avgText(13 / 3)).toBe("4.3");
    expect(avgText(4.25)).toBe("4.3");
    expect(summarize(list, "none")).toEqual({ avg: null, count: 0 });
  });

  it("lists only reviews with words, newest first", () => {
    const list = [r("m1", 5, "", 9), r("m1", 3, "짜요", 2), r("m1", 4, "양 많음", 5), r("m2", 1, "다른 메뉴", 7)];
    expect(recentReviews(list, "m1").map((x) => x.text)).toEqual(["양 많음", "짜요"]);
  });

  it("sorts highest rated first, more ratings break ties, unrated keep their order at the end", () => {
    const items = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }, { id: "e" }];
    const list = [r("c", 4), r("b", 5), r("e", 4), r("e", 4)];
    expect(sortByRating(items, list).map((x) => x.id)).toEqual(["b", "e", "c", "a", "d"]);
  });
});
