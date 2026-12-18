/**
 * What the student home says, as data — built only from the world model, with explicit "unknown"
 * (null) whenever an input is missing or not a number. A missing value is never shown as 0명/0분/여유.
 */
import { ZONES } from "@/core/layout";
import { TABLE_LEVEL, minuteRange } from "@/lib/format";
import type { World } from "@/core/world";

export type LineLevel = "quiet" | "normal" | "busy" | "very_busy";

/**
 * Line level from people waiting per kiosk on average (all six kiosks):
 * under 1 → 한산, under 3 → 보통, under 6 → 붐빔, otherwise 매우 붐빔.
 */
export function lineLevel(peopleWaiting: number, kiosks: number): LineLevel | null {
  if (!Number.isFinite(peopleWaiting) || peopleWaiting < 0 || kiosks <= 0) return null;
  const per = peopleWaiting / kiosks;
  if (per < 1) return "quiet";
  if (per < 3) return "normal";
  if (per < 6) return "busy";
  return "very_busy";
}

export const LINE_LEVEL: Record<LineLevel, { label: string; sentence: string; text: string; dot: string; bg: string }> = {
  quiet: { label: "한산", sentence: "줄이 거의 없어요", text: "text-free", dot: "bg-free", bg: "bg-free-bg" },
  normal: { label: "보통", sentence: "줄이 조금 있어요", text: "text-normal", dot: "bg-normal-dot", bg: "bg-normal-bg" },
  busy: { label: "붐빔", sentence: "줄이 길어요", text: "text-busy", dot: "bg-busy-dot", bg: "bg-busy-bg" },
  very_busy: { label: "매우 붐빔", sentence: "줄이 아주 길어요", text: "text-very", dot: "bg-very-dot", bg: "bg-very-bg" },
};

const SEAT_SENTENCE = { free: "자리는 여유 있어 보여요", normal: "자리는 보통이에요", busy: "자리가 붐벼요", full: "자리가 거의 찼어요" } as const;

export interface HomeSummary {
  line: { level: LineLevel; people: number } | null;
  /** fastest kiosk's wait range, e.g. "2–4분"; null when unknown */
  wait: string | null;
  /** which lines are faster: one name, "파란 줄 N곳", or "어느 줄이든 비슷해요" */
  faster: { kind: "one"; label: string } | { kind: "some"; count: number } | { kind: "all" } | null;
  seats: {
    /** 4-seat tables that look empty (unit: 개) */
    quad: number;
    /** single seats that look empty (unit: 석) */
    solo: number;
    /** observed units that could not be judged — never counted as empty */
    unsure: number;
    /** units outside the observed area — not in any number */
    unobserved: number;
    level: keyof typeof SEAT_SENTENCE;
  } | null;
  sentence: string | null;
  /** the line half of the sentence alone (the home card's headline) */
  lineSentence: string | null;
}

const isSingle = (zoneId: string) => ZONES.find((z) => z.id === zoneId)?.seatsPerTable === 1;

export function homeSummary(w: World | null): HomeSummary | null {
  if (!w) return null;
  const people = w.kiosks.reduce((s, k) => s + k.people, 0);
  const lvl = w.kiosks.length && w.kiosks.every((k) => Number.isFinite(k.people)) ? lineLevel(people, w.kiosks.length) : null;
  const waitText = minuteRange(w.overall.fastestP20, w.overall.fastestP80);
  const wait = waitText === "정보 부족" ? null : waitText;
  const fast = w.kiosks.filter((k) => k.similar && Number.isFinite(k.p50));
  const fastest = w.kiosks.find((k) => k.isFastest);
  const faster: HomeSummary["faster"] = !wait || !fast.length ? null : fast.length > 4 ? { kind: "all" } : fast.length === 1 && fastest ? { kind: "one", label: fastest.label } : { kind: "some", count: fast.length };
  const obs = w.zones.filter((z) => z.observed);
  const seats: HomeSummary["seats"] = obs.length
    ? {
        quad: obs.filter((z) => !isSingle(z.id)).reduce((s, z) => s + z.apparentlyEmpty, 0),
        solo: obs.filter((z) => isSingle(z.id)).reduce((s, z) => s + z.apparentlyEmpty, 0),
        unsure: obs.reduce((s, z) => s + z.uncertain, 0),
        unobserved: w.overall.unobservedTables,
        level: w.overall.tableLevel,
      }
    : null;
  // a long hall but one line that moves now: say both, so the headline and the fastest wait never read as a contradiction
  const quickLine = (lvl === "busy" || lvl === "very_busy") && Number.isFinite(w.overall.fastestP80) && w.overall.fastestP80 <= 180;
  const lineSentence = lvl ? (quickLine ? "줄이 길지만, 금방 되는 줄이 있어요" : LINE_LEVEL[lvl].sentence) : null;
  const parts = [lineSentence, seats ? SEAT_SENTENCE[seats.level] : null].filter(Boolean);
  return { line: lvl ? { level: lvl, people } : null, wait, faster, seats, sentence: parts.length ? `${parts.join(". ")}.` : null, lineSentence };
}

export { TABLE_LEVEL };
