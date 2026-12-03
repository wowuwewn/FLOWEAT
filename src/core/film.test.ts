import { afterEach, describe, expect, it } from "vitest";
import { FILM_PRESETS, filmQuery, filmTime, parseFilmUrl, pauseFilm, playFilm, resetFilm, reviveFilm, startFilm } from "./film";
import { demoClock, getEngine, setFilm, worldAt } from "./world";

const DAY = 24 * 3600 * 1000;
const T0 = Date.UTC(2026, 11, 2, 3, 0, 0); // 2026-12-02 12:00 KST

afterEach(() => setFilm(null));

describe("film URL", () => {
  it("reads scenario, date, time with seconds and play flag", () => {
    const r = parseFilmUrl("?sc=skew&date=2026-11-24&t=12:31:15&play=1", "2026-12-02", "peak");
    expect(r).toEqual({ kind: "set", spec: { scenario: "skew", dateKey: "2026-11-24", startSec: 12 * 3600 + 31 * 60 + 15, playing: true }, warnings: [] });
  });

  it("keeps the old ?t=HH:MM link working, now fully pinned (paused) on today's date", () => {
    const r = parseFilmUrl("?t=12:20", "2026-12-02", "calm");
    expect(r).toEqual({ kind: "set", spec: { scenario: "calm", dateKey: "2026-12-02", startSec: 12 * 3600 + 20 * 60, playing: false }, warnings: [] });
  });

  it("t=live and film=off leave film mode; unrelated URLs change nothing", () => {
    expect(parseFilmUrl("?t=live", "2026-12-02", "peak").kind).toBe("clear");
    expect(parseFilmUrl("?film=off&t=12:20", "2026-12-02", "peak").kind).toBe("clear");
    expect(parseFilmUrl("?s=ABCDE&sc=calm&layer=seats", "2026-12-02", "peak").kind).toBe("none");
  });

  it("bad pieces fall back to safe defaults with a readable warning", () => {
    const r = parseFilmUrl("?t=25:99&date=2026-02-30&sc=party", "2026-12-02", "peak");
    if (r.kind !== "set") throw new Error("expected set");
    expect(r.spec).toEqual({ scenario: "peak", dateKey: "2026-12-02", startSec: 12 * 3600 + 20 * 60, playing: false });
    expect(r.warnings).toHaveLength(3);
    // outside the simulated service (10:50–14:10) is refused too
    const early = parseFilmUrl("?t=09:00", "2026-12-02", "peak");
    expect(early.kind === "set" && early.warnings.length).toBe(1);
  });

  it("the copied filming URL round-trips", () => {
    const spec = { scenario: "peak" as const, dateKey: "2026-11-24", startSec: 12 * 3600 + 5 * 60 + 30, playing: false };
    const r = parseFilmUrl(`?${filmQuery(spec)}`, "2030-01-01", "calm");
    expect(r.kind === "set" && r.spec).toEqual(spec);
  });
});

describe("film clock", () => {
  const spec = { scenario: "peak" as const, dateKey: "2026-11-24", startSec: 12 * 3600 + 20 * 60, playing: false };

  it("paused stays on the exact second; play runs; pause keeps the position; reset returns to the start", () => {
    let s = startFilm(spec, T0);
    expect(filmTime(s, T0 + 90_000)).toBe(spec.startSec);
    s = playFilm(s, T0 + 90_000);
    expect(filmTime(s, T0 + 100_000)).toBe(spec.startSec + 10);
    s = pauseFilm(s, T0 + 130_000);
    expect(filmTime(s, T0 + 999_000)).toBe(spec.startSec + 40);
    s = resetFilm(s, T0 + 999_000);
    expect(filmTime(s, T0 + 2_000_000)).toBe(spec.startSec);
  });

  it("stops at the end of the simulated service instead of running past it", () => {
    const s = startFilm({ ...spec, startSec: 14 * 3600 + 9 * 60, playing: true }, T0);
    expect(filmTime(s, T0 + 3600_000)).toBe(14 * 3600 + 10 * 60);
  });

  it("rejects tampered or foreign stored state", () => {
    expect(reviveFilm({ ...startFilm(spec, T0), dateKey: "yesterday" })).toBeNull();
    expect(reviveFilm({ ...startFilm(spec, T0), posSec: 99999 })).toBeNull();
    expect(reviveFilm("x")).toBeNull();
    expect(reviveFilm(startFilm(spec, T0))).toEqual(startFilm(spec, T0));
  });

  it("only the simulation is pinned: demoClock follows film, Date.now stays real", () => {
    const before = Date.now();
    setFilm(startFilm(spec, T0));
    expect(Date.now()).toBeGreaterThanOrEqual(before);
    expect(demoClock(T0 + 5 * DAY)).toEqual({ dateKey: "2026-11-24", tSec: spec.startSec, realTime: false, film: "paused" });
    setFilm(null);
    expect(demoClock(T0).dateKey).toBe("2026-12-02");
  });
});

describe("film reproducibility", () => {
  const spec = { scenario: "peak" as const, dateKey: "2026-11-24", startSec: 12 * 3600 + 20 * 7, playing: false };

  it("the same filming input gives the same cafeteria on another day", () => {
    setFilm(startFilm(spec, T0));
    const a = worldAt(getEngine(spec.dateKey, spec.scenario), demoClock(T0 + 1000));
    setFilm(startFilm(spec, T0 + 3 * DAY));
    const b = worldAt(getEngine(spec.dateKey, spec.scenario), demoClock(T0 + 3 * DAY + 77_000));
    expect(b.kiosks).toEqual(a.kiosks);
    expect(b.zones).toEqual(a.zones);
    expect(b.brands).toEqual(a.brands);
  });

  it("changing date, time or scenario changes the cafeteria", () => {
    const key = (sc: "peak" | "calm" | "skew", d: string, t: number) => {
      const w = worldAt(getEngine(d, sc), { dateKey: d, tSec: t, realTime: false });
      return JSON.stringify([w.kiosks.map((k) => [k.people, Math.round(k.p50)]), w.zones.map((z) => z.apparentlyEmpty)]);
    };
    const base = key("peak", "2026-11-24", 12 * 3600 + 20 * 60);
    expect(key("calm", "2026-11-24", 12 * 3600 + 20 * 60)).not.toBe(base);
    expect(key("peak", "2026-11-25", 12 * 3600 + 20 * 60)).not.toBe(base);
    expect(key("peak", "2026-11-24", 12 * 3600 + 35 * 60)).not.toBe(base);
  });
});

describe("filming presets", () => {
  it("peak-busy still shows a busy hall where lines and stores differ (no hand-set numbers)", () => {
    const p = FILM_PRESETS.find((x) => x.id === "peak-busy")!.spec;
    const w = worldAt(getEngine(p.dateKey, p.scenario), { dateKey: p.dateKey, tSec: p.startSec, realTime: false });
    expect(w.overall.linePeople).toBeGreaterThanOrEqual(35);
    expect(Math.max(...w.kiosks.map((k) => k.people))).toBeGreaterThanOrEqual(10);
    const fast = w.kiosks.filter((k) => k.similar).length;
    expect(fast).toBeGreaterThanOrEqual(1);
    expect(fast).toBeLessThanOrEqual(3);
    expect(w.overall.slowestP50 - Math.min(...w.kiosks.map((k) => k.p50))).toBeGreaterThan(180);
    const prep = w.brands.map((b) => b.p50);
    expect(Math.max(...prep) - Math.min(...prep)).toBeGreaterThan(300);
  });
  it("calm-compare is quiet at the same moment", () => {
    const p = FILM_PRESETS.find((x) => x.id === "calm-compare")!.spec;
    const w = worldAt(getEngine(p.dateKey, p.scenario), { dateKey: p.dateKey, tSec: p.startSec, realTime: false });
    expect(w.overall.linePeople).toBeLessThanOrEqual(5);
  });
});
