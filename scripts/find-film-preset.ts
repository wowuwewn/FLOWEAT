/**
 * Searches the existing simulation for a filming moment: "busy, but lines and stores clearly differ".
 * Nothing is tuned — it only scans (scenario, date, time) and reports what the unchanged model shows.
 *   npx tsx scripts/find-film-preset.ts [days=21]
 */
import { getEngine, worldAt } from "../src/core/world";
import { ZONES } from "../src/core/layout";
import type { ScenarioId } from "../src/core/sim/simulator";

const days = Number(process.argv[2] ?? 21);
const rows: { score: number; line: string }[] = [];
const single = new Set(ZONES.filter((z) => z.seatsPerTable === 1).map((z) => z.id));
for (const sc of (process.argv[3] ? [process.argv[3]] : ["peak", "skew"]) as ScenarioId[]) {
  for (let d = 0; d < days; d++) {
    const date = new Date(Date.UTC(2026, 10, 24 + d)).toISOString().slice(0, 10);
    const e = getEngine(date, sc);
    for (let t = 11 * 3600 + 45 * 60; t <= 12 * 3600 + 40 * 60; t += 60) {
      const w = worldAt(e, { dateKey: date, tSec: t, realTime: false });
      const people = w.overall.linePeople;
      const maxQ = Math.max(...w.kiosks.map((k) => k.people));
      const fast = w.kiosks.filter((k) => k.similar).length;
      const spread = w.overall.slowestP50 - Math.min(...w.kiosks.map((k) => k.p50));
      const prep = w.brands.map((b) => b.p50).filter(Number.isFinite);
      const prepSpread = Math.max(...prep) - Math.min(...prep);
      const obs = w.zones.filter((z) => z.observed);
      const freeQuad = obs.filter((z) => !single.has(z.id)).reduce((s, z) => s + z.apparentlyEmpty, 0);
      const freeSingle = obs.filter((z) => single.has(z.id)).reduce((s, z) => s + z.apparentlyEmpty, 0);
      const unsure = obs.reduce((s, z) => s + z.uncertain, 0);
      const ok = maxQ >= 10 && fast >= 1 && fast <= 3 && spread >= 180 && freeQuad >= 2 && freeSingle >= 1 && w.overall.tableLevel !== "free";
      if (!ok) continue;
      const score = people + spread / 30 + prepSpread / 60 - Math.abs(freeQuad - 4);
      const hh = `${Math.floor(t / 3600)}:${String((t / 60) % 60).padStart(2, "0")}`;
      rows.push({ score, line: `${sc} ${date} ${hh}  줄 합계 ${people}명, 최대 ${maxQ}명, 빠른 줄 ${fast}곳, 줄 차이 ${Math.round(spread)}초, 준비 차이 ${Math.round(prepSpread)}초, 4인 ${freeQuad} 1인 ${freeSingle} 확인어려움 ${unsure}, 좌석 ${w.overall.tableLevel}` });
    }
  }
}
rows.sort((a, b) => b.score - a.score);
for (const r of rows.slice(0, 15)) console.log(r.score.toFixed(1), r.line);
console.log(`${rows.length} candidate minutes`);
