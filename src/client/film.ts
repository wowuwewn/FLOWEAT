"use client";
/**
 * Browser side of film mode (촬영 고정). See src/core/film.ts for what is pinned and what is not.
 *
 * Priority (highest first):
 *   1. URL — `?sc=&date=&t=&play=` sets film mode, `?t=live` / `?film=off` leaves it. Applied when the
 *      page loads and whenever the in-app URL changes to a *different* film query (so in-app links that
 *      carry the same query, and back/forward between them, do not restart playback).
 *   2. Saved state — localStorage `floweat.film`, shared by every tab and iframe of this browser so the
 *      student app, kiosk, monitor and the split demo all show the same simulated moment, and pause/play
 *      from one tab reaches the others (storage event).
 *   3. Defaults — no film: the usual peak loop (or `?clock=real`), today's date, the saved scenario.
 * Film mode never writes the order session (`floweat.session`) or the normal scenario choice
 * (`floweat.scenario`), so leaving it restores exactly what was there before.
 */
import { useSyncExternalStore } from "react";
import { filmQuery, parseFilmUrl, pauseFilm, playFilm, resetFilm, reviveFilm, sameSpec, startFilm, type FilmSpec, type FilmState } from "@/core/film";
import { kstDateKey, setFilm } from "@/core/world";
import type { ScenarioId } from "@/core/sim/simulator";

const KEY = "floweat.film";
const EVENT = "floweat:film";
const LEGACY_T = "floweat.t";

let cache: { raw: string | null; state: FilmState | null } = { raw: null, state: null };
let lastAppliedQuery: string | null = null;
let warnings: string[] = [];

function readRaw(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Current film state (validated); also keeps the core clock in sync. */
export function readFilm(): FilmState | null {
  const raw = readRaw();
  if (raw !== cache.raw) {
    let state: FilmState | null = null;
    try {
      state = raw ? reviveFilm(JSON.parse(raw)) : null;
    } catch {
      state = null;
    }
    cache = { raw, state };
  }
  setFilm(cache.state);
  return cache.state;
}

function emit() {
  try {
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {
    /* ignore */
  }
}

export function writeFilm(s: FilmState | null) {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
    sessionStorage.removeItem(LEGACY_T);
  } catch {
    /* storage blocked: film mode then lasts for this page only */
    cache = { raw: s ? JSON.stringify(s) : null, state: s };
  }
  setFilm(s);
  emit();
}

/** Problems found in the last applied film URL (bad date/time/scenario), for an on-screen notice. */
export function filmWarnings(): string[] {
  return warnings;
}

function savedScenario(): ScenarioId {
  try {
    const v = localStorage.getItem("floweat.scenario");
    return v === "calm" || v === "skew" || v === "peak" ? v : "peak";
  } catch {
    return "peak";
  }
}

/** True when the current URL carries film settings (then `sc` belongs to the film, not the saved choice). */
export function urlHasFilm(search = typeof location === "undefined" ? "" : location.search): boolean {
  return parseFilmUrl(search, "2000-01-01", "peak").kind === "set";
}

/**
 * Applies the URL (priority 1). Returns true when the state changed. Safe to call repeatedly: the
 * same query is applied once per page, so re-renders and in-app links do not restart playback.
 */
export function syncFilmFromUrl(search = location.search, nowMs = Date.now()): boolean {
  const parsed = parseFilmUrl(search, kstDateKey(nowMs), savedScenario());
  if (parsed.kind === "none") {
    readFilm();
    return false;
  }
  const sig = parsed.kind === "clear" ? "clear" : filmQuery(parsed.spec);
  if (sig === lastAppliedQuery) {
    readFilm();
    return false;
  }
  lastAppliedQuery = sig;
  if (parsed.kind === "clear") {
    warnings = [];
    const had = readFilm() !== null;
    writeFilm(null);
    return had;
  }
  warnings = parsed.warnings;
  writeFilm(startFilm(parsed.spec, nowMs));
  return true;
}

export function applyFilm(spec: FilmSpec) {
  warnings = [];
  writeFilm(startFilm(spec, Date.now()));
}
export function filmPause() {
  const s = readFilm();
  if (s) writeFilm(pauseFilm(s, Date.now()));
}
export function filmPlay() {
  const s = readFilm();
  if (s) writeFilm(playFilm(s, Date.now()));
}
export function filmReset() {
  const s = readFilm();
  if (s) writeFilm(resetFilm(s, Date.now()));
}
export function filmExit() {
  warnings = [];
  writeFilm(null);
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === KEY) cb();
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Film state as React state: re-renders on changes from this tab and from other tabs/iframes. */
export function useFilm(): FilmState | null {
  return useSyncExternalStore(subscribe, readFilm, () => null);
}

export function onFilmChange(cb: () => void): () => void {
  return subscribe(cb);
}
