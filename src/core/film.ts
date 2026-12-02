/**
 * Film mode ("촬영 고정"): pins the cafeteria SIMULATION to a reproducible state for recordings.
 *
 * What is pinned: scenario + simulated day (the seed is the date string) + simulated time of day,
 * optionally playing forward from that time. Nothing else: orders, QR expiry, calls, undo and the
 * monitor's "방금 호출" all keep using the real clock (Date.now()), exactly as without film mode.
 *
 * Same (scenario, date, time) → the same cafeteria on any day, any device, because the simulator is a
 * pure function of (date string, scenario) and the world is a pure function of (simulation, time).
 *
 * This file is pure (no window/localStorage) so it can be unit-tested; the browser store lives in
 * src/client/film.ts.
 */
import { DAY_END, DAY_START, SCENARIOS, type ScenarioId } from "./sim/simulator";

/** What a film URL describes. `playing` = the simulated clock runs forward from `startSec` after opening. */
export interface FilmSpec {
  scenario: ScenarioId;
  dateKey: string;
  startSec: number;
  playing: boolean;
}

/** The stored, running state. Current simulated time = posSec (+ real seconds since anchorMs while playing). */
export interface FilmState extends FilmSpec {
  v: 1;
  posSec: number;
  /** real time (ms) when playback last (re)started; null = paused */
  anchorMs: number | null;
}

export const FILM_DEFAULT_START = 12 * 3600 + 20 * 60;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;

export function isValidDateKey(s: string): boolean {
  const m = DATE_RE.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/** "12:20" or "12:20:05" → seconds of day, only inside the simulated lunch service (10:50–14:10). */
export function parseTimeOfDay(s: string): number | null {
  const m = TIME_RE.exec(s);
  if (!m) return null;
  const h = +m[1];
  const mi = +m[2];
  const se = m[3] ? +m[3] : 0;
  if (h > 23 || mi > 59 || se > 59) return null;
  const t = h * 3600 + mi * 60 + se;
  return t >= DAY_START && t <= DAY_END ? t : null;
}

export function formatHms(tSec: number): string {
  const t = Math.max(0, Math.floor(tSec));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export type FilmUrl =
  | { kind: "none" }
  | { kind: "clear" }
  | { kind: "set"; spec: FilmSpec; warnings: string[] };

/**
 * Reads film settings from a query string.
 * - `t=live` or `film=off` → leave film mode (and the legacy pinned time).
 * - film mode starts when any of `t=HH:MM[:SS]`, `date=YYYY-MM-DD`, `film=1` is present.
 *   `sc` picks the scenario, `play=1` starts the clock running (default: paused at `t`).
 * - Invalid pieces fall back to safe defaults and are reported in `warnings` (shown on screen).
 * `?t=12:20` (the old recording link) therefore means "paused at 12:20:00 today" — it used to keep
 * ticking seconds, which made two recordings of the "same" link differ.
 */
export function parseFilmUrl(search: string, todayKey: string, fallbackScenario: ScenarioId): FilmUrl {
  const q = new URLSearchParams(search);
  const t = q.get("t");
  const film = q.get("film");
  if (t === "live" || film === "off" || film === "0") return { kind: "clear" };
  const date = q.get("date");
  if (t === null && date === null && film !== "1" && film !== "on") return { kind: "none" };
  const warnings: string[] = [];
  let startSec = FILM_DEFAULT_START;
  if (t !== null) {
    const v = parseTimeOfDay(t);
    if (v === null) warnings.push(`시각 '${t}'을(를) 쓸 수 없어 ${formatHms(FILM_DEFAULT_START)}로 맞췄어요 (10:50–14:10 사이)`);
    else startSec = v;
  }
  let dateKey = todayKey;
  if (date !== null) {
    if (isValidDateKey(date)) dateKey = date;
    else warnings.push(`날짜 '${date}'을(를) 쓸 수 없어 오늘(${todayKey})로 맞췄어요`);
  }
  let scenario = fallbackScenario;
  const sc = q.get("sc");
  if (sc !== null) {
    if (sc in SCENARIOS) scenario = sc as ScenarioId;
    else warnings.push(`상황 '${sc}'을(를) 몰라 '${SCENARIOS[fallbackScenario].name}'(으)로 맞췄어요`);
  }
  const play = q.get("play");
  return { kind: "set", spec: { scenario, dateKey, startSec, playing: play === "1" || play === "true" }, warnings };
}

/** Canonical query for a spec — what "촬영 URL" copies. Always carries the date so it reproduces later. */
export function filmQuery(spec: FilmSpec): string {
  // written by hand (not URLSearchParams) so the time stays readable: t=12:18:00
  const hms = formatHms(spec.startSec).padStart(8, "0");
  return `sc=${spec.scenario}&date=${spec.dateKey}&t=${hms}${spec.playing ? "&play=1" : ""}`;
}

export function sameSpec(a: FilmSpec, b: FilmSpec): boolean {
  return a.scenario === b.scenario && a.dateKey === b.dateKey && a.startSec === b.startSec && a.playing === b.playing;
}

export function startFilm(spec: FilmSpec, nowMs: number): FilmState {
  return { v: 1, ...spec, posSec: spec.startSec, anchorMs: spec.playing ? nowMs : null };
}

/** Simulated time of day now; stops at the end of the simulated service. */
export function filmTime(s: FilmState, nowMs: number): number {
  const run = s.anchorMs === null ? 0 : Math.max(0, (nowMs - s.anchorMs) / 1000);
  return Math.min(DAY_END, Math.max(DAY_START, Math.floor(s.posSec + run)));
}

export function filmPaused(s: FilmState, nowMs: number): boolean {
  return s.anchorMs === null || filmTime(s, nowMs) >= DAY_END;
}

export function pauseFilm(s: FilmState, nowMs: number): FilmState {
  return { ...s, posSec: filmTime(s, nowMs), anchorMs: null };
}

export function playFilm(s: FilmState, nowMs: number): FilmState {
  if (s.anchorMs !== null) return s;
  return { ...s, posSec: filmTime(s, nowMs) >= DAY_END ? s.startSec : s.posSec, anchorMs: nowMs };
}

/** Back to the start time; keeps playing if it was playing (the spec's play flag decides after reload). */
export function resetFilm(s: FilmState, nowMs: number): FilmState {
  return { ...s, posSec: s.startSec, anchorMs: s.anchorMs === null ? null : nowMs };
}

/** Validates something read back from storage; anything odd → null (= film off). */
export function reviveFilm(x: unknown): FilmState | null {
  if (!x || typeof x !== "object") return null;
  const s = x as Partial<FilmState>;
  if (s.v !== 1 || typeof s.scenario !== "string" || !(s.scenario in SCENARIOS)) return null;
  if (typeof s.dateKey !== "string" || !isValidDateKey(s.dateKey)) return null;
  const ok = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= DAY_START && n <= DAY_END;
  if (!ok(s.startSec) || !ok(s.posSec)) return null;
  if (s.anchorMs !== null && !(typeof s.anchorMs === "number" && Number.isFinite(s.anchorMs))) return null;
  return { v: 1, scenario: s.scenario as ScenarioId, dateKey: s.dateKey, startSec: s.startSec!, posSec: s.posSec!, anchorMs: s.anchorMs ?? null, playing: !!s.playing };
}

export interface FilmPreset {
  id: string;
  label: string;
  /** what the unchanged model shows at this moment (checked by src/core/film.test.ts) */
  note: string;
  spec: FilmSpec;
}

/**
 * Found by scanning the existing simulation (scripts/find-film-preset.ts) — no numbers were set by hand.
 * peak-busy: busy, and lines/stores clearly differ (one line of 11 waiting + 1 ordering, two faster lines,
 * store prep from about 2 to 10 minutes). calm-compare: same day and time on a quiet day, for contrast.
 */
export const FILM_PRESETS: FilmPreset[] = [
  {
    id: "peak-busy",
    label: "점심 피크 · 줄마다 차이",
    note: "줄 합계 43명, 가장 긴 줄 대기 11명 + 주문 중 1명, 빠른 줄 2곳, 매장별 준비시간 차이 큼",
    spec: { scenario: "peak", dateKey: "2026-11-30", startSec: 12 * 3600 + 18 * 60, playing: false },
  },
  {
    id: "calm-compare",
    label: "한산한 날 · 같은 시각 비교",
    note: "줄이 거의 없음, 좌석 여유",
    spec: { scenario: "calm", dateKey: "2026-11-30", startSec: 12 * 3600 + 18 * 60, playing: false },
  },
];
