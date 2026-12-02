import { describe, expect, it } from "vitest";
import { LIST_MAX_DOTS, MAP_MAX_FIGURES, lineGlyph, lineLabel } from "./crowd";

describe("line glyph: drawn people + '+N' always add up to the real count", () => {
  for (const n of [0, 1, 8, 9, 10, 23, 140]) {
    for (const max of [LIST_MAX_DOTS, MAP_MAX_FIGURES]) {
      it(`${n} waiting, ${max} drawable`, () => {
        const g = lineGlyph(n, true, max);
        expect(g.waiting).toBe(n);
        expect(g.drawn + g.overflow).toBe(n);
        expect(g.drawn).toBe(Math.min(n, max));
        expect(g.overflow > 0).toBe(n > max);
      });
    }
  }
  it("the person ordering is separate from the people waiting", () => {
    expect(lineLabel(lineGlyph(0, true, 8))).toBe("대기 0명 · 주문 중 1명");
    expect(lineLabel(lineGlyph(12, false, 8))).toBe("대기 12명");
  });
  it("odd inputs never invent people", () => {
    expect(lineGlyph(NaN, false, 8).waiting).toBe(0);
    expect(lineGlyph(-3, false, 8).waiting).toBe(0);
    expect(lineGlyph(9.7, false, 8)).toEqual({ ordering: false, waiting: 9, drawn: 8, overflow: 1 });
  });
});
