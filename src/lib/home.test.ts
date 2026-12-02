import { describe, expect, it } from "vitest";
import { getEngine, worldAt, type World } from "@/core/world";
import { homeSummary, lineLevel } from "./home";

const w0 = () => worldAt(getEngine("2026-11-30", "peak"), { dateKey: "2026-11-30", tSec: 12 * 3600 + 18 * 60, realTime: false });

describe("home summary", () => {
  it("line level tiers by people waiting per kiosk", () => {
    expect(lineLevel(0, 6)).toBe("quiet");
    expect(lineLevel(6, 6)).toBe("normal");
    expect(lineLevel(18, 6)).toBe("busy");
    expect(lineLevel(43, 6)).toBe("very_busy");
    expect(lineLevel(NaN, 6)).toBeNull();
  });

  it("seat numbers keep units apart and never count unsure or unobserved units as empty", () => {
    const w = w0();
    const s = homeSummary(w)!.seats!;
    const obs = w.zones.filter((z) => z.observed);
    expect(s.quad + s.solo).toBe(obs.reduce((a, z) => a + z.apparentlyEmpty, 0));
    expect(s.unsure).toBe(obs.reduce((a, z) => a + z.uncertain, 0));
    expect(s.unobserved).toBeGreaterThan(0);
  });

  it("missing data is unknown — not 0명, 0분 or 여유", () => {
    expect(homeSummary(null)).toBeNull();
    const w = w0();
    const broken: World = {
      ...w,
      kiosks: w.kiosks.map((k) => ({ ...k, people: NaN, p20: NaN, p50: NaN, p80: NaN, similar: false })),
      zones: w.zones.map((z) => ({ ...z, observed: false })),
      overall: { ...w.overall, fastestP20: NaN, fastestP80: NaN },
    };
    const s = homeSummary(broken)!;
    expect(s.wait).toBeNull();
    expect(s.line).toBeNull();
    expect(s.faster).toBeNull();
    expect(s.seats).toBeNull();
    expect(s.sentence).toBeNull();
  });
});
