"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { TrackResult } from "@/core/orders/service";
import type { StaffOrder } from "@/core/orders/types";
import type { ScenarioId } from "@/core/sim/simulator";
import { demoClock, getEngine, worldAt, type DemoClock, type Engine, type World, type WorldOptions } from "@/core/world";
import { backendInfo, getBackend, type BackendInfo, type OrderBackend } from "./backend";
import { currentScenario, currentSession } from "./session";
import { setRealTimeClock } from "@/core/world";
import { filmTime } from "@/core/film";
import { onFilmChange, syncFilmFromUrl, useFilm } from "./film";

/**
 * Clock settings for this page, in priority order (see src/client/film.ts):
 *  - film mode from the URL (`?sc=&date=&t=HH:MM[:SS]&play=1`, `?t=live`/`?film=off` to leave) or saved
 *  - `?clock=real` (remembered on this device) follows the real KST time during lunch; `?clock=loop`
 *    returns to the default peak replay. Ignored while film mode is on.
 */
export function applyTimeOverride() {
  try {
    const c = new URLSearchParams(location.search).get("clock");
    if (c === "real" || c === "loop") localStorage.setItem("floweat.clock", c);
    setRealTimeClock(localStorage.getItem("floweat.clock") === "real");
  } catch {
    /* ignore */
  }
  syncFilmFromUrl();
}

export function useBackend(): { backend: OrderBackend | null; info: BackendInfo | null } {
  const [backend, setBackend] = useState<OrderBackend | null>(null);
  useEffect(() => {
    let alive = true;
    getBackend().then((b) => alive && setBackend(b));
    return () => {
      alive = false;
    };
  }, []);
  return { backend, info: backend ? backendInfo() : null };
}

/** Session code + scenario, read on the client after mount. */
export function useDemoContext() {
  const [ctx, setCtx] = useState<{ session: string; scenario: ScenarioId } | null>(null);
  useEffect(() => {
    applyTimeOverride();
    const update = () => setCtx({ session: currentSession(), scenario: currentScenario() });
    update();
    window.addEventListener("floweat:scenario", update);
    window.addEventListener("storage", update);
    const offFilm = onFilmChange(update);
    return () => {
      window.removeEventListener("floweat:scenario", update);
      window.removeEventListener("storage", update);
      offFilm();
    };
  }, []);
  return ctx;
}

export function useSessionOrders(backend: OrderBackend | null, session: string | undefined) {
  const [state, setState] = useState<{ orders: StaffOrder[]; seq: number; loaded: boolean }>({ orders: [], seq: -1, loaded: false });
  useEffect(() => {
    if (!backend || !session) return;
    return backend.watchSession(session, (s) => setState({ orders: s.orders, seq: s.seq, loaded: true }));
  }, [backend, session]);
  return state;
}

export function useTracked(backend: OrderBackend | null, tokens: string[]) {
  const key = tokens.join(",");
  const [results, setResults] = useState<TrackResult[] | null>(null);
  useEffect(() => {
    if (!backend) return;
    if (!key) {
      setResults([]);
      return;
    }
    return backend.watchTokens(key.split(","), setResults);
  }, [backend, key]);
  return results;
}

/** Ticks every `ms`, aligned so all devices update on the same boundary. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(Date.now());
      timer = setTimeout(tick, ms - (Date.now() % ms));
    };
    timer = setTimeout(tick, ms - (Date.now() % ms));
    return () => clearTimeout(timer);
  }, [ms]);
  return now;
}

/**
 * Simulated moment shown on this page: film time when film mode is on (exact while paused, 15-s steps
 * while playing), otherwise the demo clock on the 15-s snapshot grid.
 */
export function useSimClock(): DemoClock {
  const film = useFilm();
  const paused = film !== null && film.anchorMs === null;
  const now = useNow(paused ? 60_000 : 5000);
  if (film) {
    const t = filmTime(film, now);
    return demoClock(paused ? now : film.anchorMs! + (Math.floor(t / 15) * 15 - film.posSec) * 1000);
  }
  return demoClock(Math.floor(now / 15000) * 15000);
}

/**
 * Cafeteria world. The engine (one simulated day) is keyed by (date, scenario); while a new engine is
 * being built after a setting change, `world` is null — the old day's data is never paired with the
 * new clock, so a screen never mixes two settings.
 */
export function useWorld(scenario: ScenarioId | undefined, opts?: WorldOptions): { world: World | null; engine: Engine | null; clock: DemoClock; error: boolean } {
  const clock = useSimClock();
  const [engine, setEngine] = useState<Engine | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const key = scenario ? `${clock.dateKey}|${scenario}` : null;
  useEffect(() => {
    if (!key) return;
    const [dateKey, sc] = key.split("|") as [string, ScenarioId];
    // build after first paint so the shell renders immediately
    const id = setTimeout(() => {
      try {
        setEngine(getEngine(dateKey, sc));
        setFailedKey(null);
      } catch {
        setFailedKey(key);
      }
    }, 0);
    return () => clearTimeout(id);
  }, [key]);
  const current = engine && key === `${engine.dateKey}|${engine.scenario}` ? engine : null;
  const optsKey = JSON.stringify(opts ?? {});
  const world = useMemo(() => {
    if (!current) return null;
    return worldAt(current, clock, opts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, clock.dateKey, clock.tSec, clock.film, optsKey]);
  return { world, engine: current, clock, error: failedKey !== null && failedKey === key };
}

/** Accepted demo orders per brand, so live orders raise the brand's prep estimate. */
export function liveBacklogOf(orders: StaffOrder[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const o of orders) if (o.status === "accepted") out[o.brandId] = (out[o.brandId] ?? 0) + 1;
  return out;
}

export function usePrevious<T>(value: T): T | undefined {
  const ref = useRef<T | undefined>(undefined);
  useEffect(() => {
    ref.current = value;
  });
  return ref.current;
}
