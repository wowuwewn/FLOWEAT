"use client";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { getBrand } from "@/core/catalog";
import type { StaffOrder } from "@/core/orders/types";
import type { OrderBackend } from "@/client/backend";
import { applyTimeOverride, useBackend, useTracked } from "@/client/hooks";
import { clearMyOrders, useMyOrders } from "@/client/my-orders";
import { currentScenario, currentSession, newSessionCode, setSession as saveSession } from "@/client/session";
import { Logo } from "@/components/brand/Logo";

/**
 * Whole-loop demo in one browser. All four surfaces are real pages in iframes and share this
 * browser's storage, so one-device mode works end to end. The arrangement adapts to the screen:
 *   phone   → one surface at a time (top switcher, guided steps)
 *   tablet  → student phone fixed on the left, kiosk / staff / monitor switch on the right
 *   desktop → student | kiosk | staff + monitor (staff / monitor switch when the window is short)
 * Iframes are never remounted when the arrangement changes, so no order state is lost.
 * The guide only reads real state (this session's orders and the orders this browser follows);
 * it never completes a step on its own.
 */
type Surface = "student" | "kiosk" | "staff" | "monitor";
type Mode = "tabs" | "duo" | "trio-short" | "trio";

const SURFACES: Record<Surface, { label: string; short: string; title: string }> = {
  student: { label: "학생 휴대폰", short: "학생 앱", title: "학생 화면" },
  kiosk: { label: "모의 키오스크", short: "키오스크", title: "모의 키오스크" },
  staff: { label: "매장 호출기", short: "호출기", title: "매장 호출기" },
  monitor: { label: "호출 모니터", short: "모니터", title: "호출 모니터" },
};
const ORDER: Surface[] = ["student", "kiosk", "staff", "monitor"];

const LAYOUT: Record<Mode, { areas: string; cols: string; rows: string; area: Record<Surface, string> }> = {
  tabs: { areas: `"a"`, cols: "1fr", rows: "1fr", area: { student: "a", kiosk: "a", staff: "a", monitor: "a" } },
  duo: { areas: `"s r"`, cols: "minmax(330px, 380px) 1fr", rows: "1fr", area: { student: "s", kiosk: "r", staff: "r", monitor: "r" } },
  "trio-short": { areas: `"s k r"`, cols: "minmax(330px, 380px) 1fr 1.08fr", rows: "1fr", area: { student: "s", kiosk: "k", staff: "r", monitor: "r" } },
  trio: { areas: `"s k t" "s k m"`, cols: "minmax(340px, 390px) 1fr 1.08fr", rows: "1.1fr 1fr", area: { student: "s", kiosk: "k", staff: "t", monitor: "m" } },
};

function modeFor(w: number, h: number): Mode {
  if (w < 760 || h < 480) return "tabs";
  if (w < 1180) return "duo";
  return h < 820 ? "trio-short" : "trio";
}

/** five steps make the loop; 6 (rate the dish) and 7 (see the AI) follow it and are optional */
type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7;
const STEPS: Record<Step, { title: string; go: Surface | null }> = {
  1: { title: "가기 전 확인", go: "student" },
  2: { title: "키오스크 주문", go: "kiosk" },
  3: { title: "내 주문 연결", go: "kiosk" },
  4: { title: "매장 호출", go: "staff" },
  5: { title: "준비 완료 확인", go: "student" },
  6: { title: "메뉴 별점", go: "student" },
  7: { title: "AI 분석", go: null },
};
const STEP_IDS: Step[] = [1, 2, 3, 4, 5, 6, 7];
const MAIN_STEPS = 5;
/** when each surface is used, so a waiting pane can say when its turn comes */
const USES: Record<Surface, Step[]> = { student: [1, 5, 6], kiosk: [2, 3], staff: [4], monitor: [5] };
const CIRCLED = ["", "①", "②", "③", "④", "⑤", "⑥", "⑦"];
const stepLabel = (s: Step) => (s <= MAIN_STEPS ? `${s}단계 · ${STEPS[s].title}` : s === 6 ? "더 해 보기 · 메뉴 별점 (선택)" : "마지막 · AI 분석 (선택)");

interface StoredTicket {
  orderId: string;
  brandId: string;
  number: number;
  token: string;
}

const CHECKED_KEY = (s: string) => `floweat.split.checked.${s}`;
const RATING_KEY = (s: string) => `floweat.split.rating.${s}`;
const RATED_KEY = (s: string) => `floweat.split.rated.${s}`;
const TICKETS_KEY = (s: string) => `floweat.split.tickets.${s}`;
function readSession<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeSession(key: string, v: unknown) {
  try {
    if (v === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* ignore */
  }
}

const isDone = (o: StaffOrder) => o.status === "ready" || o.status === "closed";
const brandName = (id: string) => getBrand(id)?.name ?? "";

export default function SplitDemo() {
  const [q, setQ] = useState<string | null>(null);
  const [session, setSession] = useState<string>();
  const [scenario, setScenarioId] = useState<string>("peak");
  const [fresh, setFresh] = useState(false);
  const [mode, setMode] = useState<Mode>("trio");
  const [active, setActive] = useState<Record<string, Surface>>({ a: "student", r: "kiosk", s: "student", k: "kiosk", t: "staff", m: "monitor" });
  const [badge, setBadge] = useState<Partial<Record<Surface, boolean>>>({});
  const [toast, setToast] = useState<{ id: string; text: string; linked: boolean } | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [checked, setCheckedState] = useState(false);
  const [tickets, setTickets] = useState<StoredTicket[]>([]);
  const [finish, setFinish] = useState(false);
  /** which screen the kiosk frame shows (it tells us); the reopen button is only for when its tickets are gone */
  const [kioskStep, setKioskStep] = useState<string | null>(null);
  /** after the loop: the rating form was opened (6), then a rating was saved or skipped (7) */
  const [rating, setRatingState] = useState(false);
  const [rated, setRatedState] = useState(false);
  const [guideText, setGuideText] = useState("");
  const frames = useRef<Partial<Record<Surface, HTMLIFrameElement | null>>>({});

  useEffect(() => {
    // film settings in this page's URL are saved before the four frames load, so all four read them
    applyTimeOverride();
    const s = currentSession();
    const sc = currentScenario();
    setSession(s);
    setScenarioId(sc);
    setCheckedState(readSession(CHECKED_KEY(s), false));
    setTickets(readSession(TICKETS_KEY(s), []));
    setRatingState(readSession(RATING_KEY(s), false));
    setRatedState(readSession(RATED_KEY(s), false));
    // only the home page's start button asks for a clean slate; a normal visit never resets anything
    if (new URLSearchParams(location.search).get("fresh") === "1") setFresh(true);
    else setQ(`s=${s}&sc=${sc}`);
    const update = () => setMode(modeFor(window.innerWidth, window.innerHeight));
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const { backend, info } = useBackend();
  const { orders, loaded } = useGuideOrders(backend, session);
  const mine = useMyOrders();
  const tracked = useTracked(backend, useMemo(() => mine.map((m) => m.token), [mine]));
  const layout = LAYOUT[mode];

  const setChecked = useCallback(
    (v: boolean) => {
      setCheckedState(v);
      if (session) writeSession(CHECKED_KEY(session), v ? true : null);
    },
    [session],
  );

  const setRating = useCallback(
    (v: boolean) => {
      setRatingState(v);
      if (session) writeSession(RATING_KEY(session), v ? true : null);
    },
    [session],
  );
  const setRated = useCallback(
    (v: boolean) => {
      setRatedState(v);
      if (session) writeSession(RATED_KEY(session), v ? true : null);
    },
    [session],
  );

  const isVisible = useCallback(
    (s: Surface) => {
      const group = ORDER.filter((x) => layout.area[x] === layout.area[s]);
      const cur = active[layout.area[s]];
      return group.length === 1 || (group.includes(cur) ? cur === s : group[0] === s);
    },
    [active, layout],
  );
  const focus = useCallback(
    (s: Surface) => {
      setActive((a) => ({ ...a, [layout.area[s]]: s }));
      setBadge((b) => ({ ...b, [s]: false }));
    },
    [layout],
  );
  // a surface that becomes visible has been "seen"
  useEffect(() => {
    setBadge((b) => {
      const n = { ...b };
      for (const s of ORDER) if (isVisible(s)) n[s] = false;
      return n;
    });
  }, [isVisible]);

  // ---- the guide follows real state only: this session's orders + the orders this browser follows
  const ids = useMemo(() => new Set(orders.map((o) => o.id)), [orders]);
  const linkedIds = useMemo(() => new Set((tracked ?? []).flatMap((r) => (r.order && ids.has(r.order.id) ? [r.order.id] : []))), [tracked, ids]);
  const linked = useMemo(() => orders.filter((o) => linkedIds.has(o.id)).sort((a, b) => a.acceptedAt - b.acceptedAt), [orders, linkedIds]);
  const base: Step = !checked && orders.length === 0 ? 1 : orders.length === 0 ? 2 : linked.length === 0 ? 3 : !linked.some(isDone) ? 4 : 5;
  const step: Step = base < 5 ? base : rated ? 7 : rating ? 6 : 5;
  const cur = STEPS[step];
  const toCall = linked.find((o) => o.status === "accepted") ?? null;
  const readyLinked = linked.find(isDone) ?? null;
  const wrongCall = step === 4 && orders.some((o) => isDone(o) && !linkedIds.has(o.id));
  const reopen = step === 3 && kioskStep !== "tickets" ? tickets.find((t) => ids.has(t.orderId)) ?? null : null;
  const judged = loaded && tracked !== null;

  // tickets printed by the kiosk frame, kept so a reload or the kiosk's idle reset is never a dead end
  useEffect(() => {
    if (!session) return;
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frames.current.kiosk?.contentWindow) return;
      const d = e.data as { type?: string; session?: string; step?: string; tickets?: StoredTicket[] } | null;
      if (d?.type === "floweat:kiosk-step" && typeof d.step === "string") setKioskStep(d.step);
      if (d?.type !== "floweat:tickets" || d.session !== session || !Array.isArray(d.tickets)) return;
      setTickets((prev) => {
        const next = [...prev.filter((p) => !d.tickets!.some((t) => t.orderId === p.orderId)), ...d.tickets!].slice(-12);
        writeSession(TICKETS_KEY(session), next);
        return next;
      });
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [session]);

  // remember what was already known, so a fast click (order placed and completed between two polls) still counts
  const known = useRef<{ ids: Set<string>; ready: Set<string> } | null>(null);
  useEffect(() => {
    if (!loaded) return;
    if (!known.current) {
      known.current = { ids: new Set(orders.map((o) => o.id)), ready: new Set(orders.filter((o) => o.status !== "accepted").map((o) => o.id)) };
      return;
    }
    const k = known.current;
    const added = orders.filter((o) => !k.ids.has(o.id));
    const turned = orders.filter((o) => o.status === "ready" && !k.ready.has(o.id));
    const undone = orders.filter((o) => o.status === "accepted" && k.ready.has(o.id));
    added.forEach((o) => k.ids.add(o.id));
    turned.forEach((o) => k.ready.add(o.id));
    undone.forEach((o) => k.ready.delete(o.id));
    if (undone.length) {
      const o = undone[0];
      const mine = linkedIds.has(o.id);
      setToast({ id: `${o.id}-undo`, linked: mine, text: `${brandName(o.brandId)} ${o.displayNumber}번 호출을 취소했어요. ${mine ? "학생 앱 알림과 모니터 번호도" : "모니터 번호도"} 함께 내려갔어요.` });
    }
    if (added.length) {
      // placing an order also counts as having looked first
      setChecked(true);
      setBadge((b) => ({ ...b, staff: !isVisible("staff") || b.staff }));
    }
    if (turned.length) {
      const o = turned.find((x) => linkedIds.has(x.id)) ?? turned[0];
      setBadge((b) => ({ ...b, student: !isVisible("student"), monitor: !isVisible("monitor") }));
      const mine = linkedIds.has(o.id);
      setToast({
        id: o.id,
        linked: mine,
        text: mine
          ? `${brandName(o.brandId)} ${o.displayNumber}번을 호출했어요. 학생 앱 알림과 호출 모니터에 떴어요.`
          : `${brandName(o.brandId)} ${o.displayNumber}번을 호출했어요. 호출 모니터에 떴어요. 연결한 주문이 아니라 학생 앱 알림은 없어요.`,
      });
      // the payoff is on the phone: show the student app first
      if (mode === "tabs" && mine) focus("student");
      // on tablet / short desktop the monitor shares space with staff: show it once the number is up
      if (mode !== "tabs" && layout.area.monitor === layout.area.staff) setTimeout(() => focus("monitor"), 1400);
    }
  }, [orders, loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  // step changes seen while on this page (not the state found on arrival)
  const lastStep = useRef<Step | null>(null);
  useEffect(() => {
    if (!judged) return;
    const prev = lastStep.current;
    lastStep.current = step;
    if (prev === null) {
      // arriving mid-way on a phone: open the surface the next step happens on
      if (mode === "tabs" && cur.go) focus(cur.go);
      return;
    }
    if (prev === step) return;
    // the next surface comes forward by itself (after a beat, so the result of the last action is seen first)
    const go = STEPS[step].go;
    if (go && !isVisible(go) && step !== 5) {
      const t = setTimeout(() => focus(go), mode === "tabs" ? 1600 : 700);
      return () => clearTimeout(t);
    }
    if (step === 7 && prev === 6) {
      const t = setTimeout(() => setFinish(true), 900);
      return () => clearTimeout(t);
    }
  }, [step, judged]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 9000);
    return () => clearTimeout(t);
  }, [toast]);

  // ---- the next thing to press, found in the real screens (same origin) and outlined there; the sentence names it
  const hl = useRef<Element | null>(null);
  // the interval reads the latest state through a ref, so order polls never restart the highlight
  const live = useRef({ step, kioskStep, toCall, reopen: !!reopen });
  live.current = { step, kioskStep, toCall, reopen: !!reopen };
  useEffect(() => {
    const tick = () => {
      const L = live.current;
      const t = findTarget(L.step, frames.current, L.kioskStep, L.toCall, L.reopen);
      if (t.el !== hl.current) {
        hl.current?.removeAttribute("data-guide-target");
        if (t.el) {
          t.el.setAttribute("data-guide-target", t.soft ? "soft" : "");
          try {
            (t.el as HTMLElement).scrollIntoView({ block: "nearest", behavior: "smooth" });
          } catch {
            /* ignore */
          }
        }
        hl.current = t.el;
      }
      setGuideText((prev) => (prev === t.text ? prev : t.text));
      if (t.rated) setRated(true);
    };
    tick();
    const id = setInterval(tick, 400);
    return () => {
      clearInterval(id);
      hl.current?.removeAttribute("data-guide-target");
      hl.current = null;
    };
  }, [epoch, setRated]);
  // a rating saved in the student frame (same browser storage) completes the optional step
  useEffect(() => {
    if (step !== 6) return;
    const on = (e: StorageEvent) => {
      if (e.key === "floweat.ratings.v1") setRated(true);
    };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, [step, setRated]);

  // ticket links target the student frame: bring it forward when it navigates to an order
  const onStudentLoad = () => {
    try {
      const path = frames.current.student?.contentWindow?.location.pathname ?? "";
      if (path.startsWith("/o/")) focus("student");
    } catch {
      /* cross-origin never happens here */
    }
  };

  const openTicket = (t: StoredTicket) => {
    try {
      frames.current.student?.contentWindow?.location.assign(`/o/${t.token}`);
    } catch {
      /* same origin */
    }
  };

  /** Clear this session (or move to a fresh one when the server will not let us) and reload the frames empty. */
  const clean = useCallback(
    async (s: string, sc: string): Promise<string> => {
      let sid = s;
      try {
        if (!backend) throw new Error("no backend");
        await backend.reset(s);
      } catch {
        // shared server without an operator key: start a new, empty session instead
        sid = newSessionCode();
        saveSession(sid);
      }
      clearMyOrders();
      writeSession(CHECKED_KEY(s), null);
      writeSession(TICKETS_KEY(s), null);
      writeSession(RATING_KEY(s), null);
      writeSession(RATED_KEY(s), null);
      try {
        const u = new URL(location.href);
        u.searchParams.delete("fresh");
        if (sid !== s) u.searchParams.set("s", sid);
        history.replaceState(history.state, "", u.pathname + u.search + u.hash);
      } catch {
        /* ignore */
      }
      setSession(sid);
      setQ(`s=${sid}&sc=${sc}`);
      known.current = null;
      lastStep.current = null;
      setCheckedState(false);
      setRatingState(false);
      setRatedState(false);
      setTickets([]);
      setToast(null);
      setBadge({});
      setFinish(false);
      return sid;
    },
    [backend],
  );

  // ?fresh=1 (only from the home page's start button): clean once before any frame loads
  const freshRan = useRef(false);
  useEffect(() => {
    if (!fresh || !backend || !session || freshRan.current) return;
    freshRan.current = true;
    clean(session, scenario).then(() => setFresh(false));
  }, [fresh, backend, session, scenario, clean]);

  const restart = async () => {
    if (!session) return;
    await clean(session, scenario);
    setEpoch((e) => e + 1);
    setKioskStep(null);
    setActive((a) => ({ ...a, a: "student", r: "kiosk", s: "student" }));
  };

  const srcOf = useMemo(
    () =>
      q
        ? {
            student: `/app?${q}`,
            kiosk: `/kiosk?${q}&k=L2&embed=1`,
            staff: `/staff?${q}&b=all&embed=1`,
            monitor: `/monitor?${q}&embed=1`,
          }
        : null,
    [q],
  );

  if (!srcOf || fresh) return <div className="min-h-dvh bg-canvas" aria-busy="true" />;

  const groupOf = (s: Surface) => ORDER.filter((x) => layout.area[x] === layout.area[s]);
  const tabs = mode === "tabs";

  // ---- what the guide offers right now
  const openRating = () => {
    const o = readyLinked;
    const menuId = o?.items[0]?.menuId;
    setRating(true);
    if (o && menuId) {
      try {
        frames.current.student?.contentWindow?.location.assign(`/app/menu/${encodeURIComponent(o.brandId)}?${q}&rate=${encodeURIComponent(menuId)}`);
      } catch {
        /* same origin */
      }
    }
    focus("student");
  };
  const go = cur.go;
  const primary: { label: string; onClick?: () => void; href?: string } | null =
    step === 1
      ? {
          label: "확인했어요 · 주문하러 가기",
          onClick: () => {
            setChecked(true);
            focus("kiosk");
          },
        }
      : step === 5
        ? { label: "다음: 먹은 메뉴 별점 남기기", onClick: openRating }
        : step === 7
          ? { label: "AI 분석 보기", href: "/ops" }
          : go && !isVisible(go)
            ? { label: `${SURFACES[go].short} 열기`, onClick: () => focus(go) }
            : null;
  const text =
    wrongCall && toCall
      ? `방금 호출한 번호는 연결한 주문이 아니에요. ${brandName(toCall.brandId)} ${toCall.displayNumber}번을 호출해 보세요.`
      : guideText;
  const chip =
    step === 4 && toCall ? (
      <span className="inline-flex shrink-0 items-center gap-1.5">
        <span className="inline-flex h-8 items-center rounded-full bg-ice px-3 text-[13.5px] font-semibold whitespace-nowrap text-blue-ink" data-testid="call-target">
          내 주문번호 · {brandName(toCall.brandId)} <span className="num ml-1 text-[16px] font-bold">{toCall.displayNumber}</span>번
        </span>
        {linked.length > 1 && <span className="t-micro whitespace-nowrap text-ink-3">(다른 매장 주문은 그대로 둬요)</span>}
      </span>
    ) : null;
  const reopenBtn = reopen ? (
    <button onClick={() => openTicket(reopen)} className="guide-pulse h-10 shrink-0 rounded-full bg-blue px-4 text-[14px] font-semibold text-white hover:bg-blue-ink">
      학생 앱에 바로 연결
    </button>
  ) : null;
  const primaryCls = `inline-flex shrink-0 items-center rounded-full bg-blue font-semibold whitespace-nowrap text-white hover:bg-blue-ink guide-pulse ${tabs ? "h-10 px-4 text-[14px]" : "h-12 px-5 text-[16px] font-bold"}`;
  const primaryBtn = primary ? (
    primary.href ? (
      <a href={primary.href} className={primaryCls}>
        {primary.label}
      </a>
    ) : (
      <button onClick={primary.onClick} className={primaryCls}>
        {primary.label}
      </button>
    )
  ) : null;
  const skipBtn =
    step === 6 ? (
      <button onClick={() => setRated(true)} className="h-10 shrink-0 rounded-full px-3 text-[13px] font-semibold text-ink-3 hover:bg-floor">
        건너뛰기
      </button>
    ) : null;
  const restartBtn = (
    <button onClick={restart} className="h-9 shrink-0 rounded-full px-3 text-[13px] font-semibold text-ink-2 ring-1 ring-line hover:bg-floor" aria-label="주문을 모두 지우고 처음부터">
      처음부터
    </button>
  );
  const home = (
    <Link href={`/?${q}`} className="-ml-1 flex shrink-0 items-center rounded-full pr-1 text-ink-2 hover:bg-floor" aria-label="체험 홈으로">
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
        <path d="M12.5 4.5 7 10l5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <Logo size={26} />
    </Link>
  );
  // past the loop the next instruction matters more than the last event
  const toastLine = toast && !finish && step <= MAIN_STEPS ? (
    <div className="flex min-w-0 items-start gap-2" role="status">
      <span className="mt-1 h-[14px] w-[3px] shrink-0 rounded-full bg-free" aria-hidden />
      <p className="line-clamp-2 min-w-0 text-[14px] leading-5 font-semibold text-ink">{toast.text}</p>
      <button onClick={() => setToast(null)} className="-my-1 shrink-0 rounded-full px-2 py-1 text-[12px] font-semibold text-ink-3 hover:bg-floor" aria-label="알림 닫기">
        닫기
      </button>
    </div>
  ) : null;
  /** the one sentence that says what to do now, next to the button that does it */
  const actionBox = (
    <div className={`flex min-w-0 items-center gap-3 rounded-card bg-white ${tabs ? "flex-wrap px-3 py-2.5 ring-2 ring-blue/25" : "flex-1 px-4 py-2 shadow-e1"}`} data-testid="guide-action">
      <span className={`num grid size-8 shrink-0 place-items-center rounded-full text-[14px] font-bold ${step <= MAIN_STEPS ? "bg-blue text-white" : "bg-ice text-blue-ink"} ${tabs ? "" : "min-[1280px]:hidden"}`} aria-hidden>
        {step === 7 ? "✓" : step <= MAIN_STEPS ? step : "+"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] leading-[18px] font-semibold text-blue-ink">{stepLabel(step)}</p>
        {toastLine ?? (
          <p className={`font-semibold text-ink ${tabs ? "text-[15px] leading-[21px]" : "line-clamp-2 text-[17px] leading-6 tracking-[-0.01em]"}`} aria-live="polite">
            {text}
          </p>
        )}
      </div>
      {(chip || reopenBtn || primaryBtn || skipBtn) && (
        <div className={`flex items-center gap-2 ${tabs ? "w-full flex-wrap" : "shrink-0"}`}>
          {chip}
          {reopenBtn}
          {primaryBtn}
          {skipBtn}
        </div>
      )}
    </div>
  );
  const compactStepper = (
    <ol className="flex shrink-0 items-center min-[1280px]:hidden" aria-label="체험 순서">
      {STEP_IDS.map((i) => {
        const done = i < step || step === 7;
        const extra = i > MAIN_STEPS;
        return (
          <li key={i} className="flex items-center" aria-current={i === step ? "step" : undefined}>
            {i > 1 && <span className={`${i === MAIN_STEPS + 1 ? "mx-1 h-3 w-px bg-line-2" : `h-px w-2 ${i <= step ? "bg-blue" : "bg-line-2"}`}`} aria-hidden />}
            <span
              className={`num grid place-items-center rounded-full font-bold ${extra ? "size-[18px] text-[10px]" : "size-[22px] text-[11px]"} ${
                i === step ? "bg-blue text-white" : done ? "bg-ice text-blue-ink" : extra ? "border border-dashed border-line-2 text-ink-4" : "bg-floor text-ink-4"
              }`}
              aria-hidden
            >
              {done && i !== step ? "✓" : i}
            </span>
            <span className="sr-only">
              {stepLabel(i)}
              {done ? " 완료" : ""}
            </span>
          </li>
        );
      })}
    </ol>
  );

  /** wide screens: the five steps by name (done = dark check, now = blue with a halo), the optional extras as one dashed chip */
  const namedStepper = (
    <ol className="hidden shrink-0 items-start min-[1280px]:flex" aria-label="체험 순서">
      {STEP_IDS.filter((i) => i <= MAIN_STEPS).map((i) => {
        const done = i < step;
        const now = i === step;
        return (
          <li key={i} className="relative flex w-[92px] flex-col items-center text-center" aria-current={now ? "step" : undefined}>
            {i > 1 && <span className={`absolute top-[8px] right-1/2 h-0.5 w-full ${i <= step ? "bg-ink" : "bg-line-2"}`} aria-hidden />}
            <span className="relative z-[1] grid size-[18px] place-items-center" aria-hidden>
              {done ? (
                <span className="grid size-[18px] place-items-center rounded-full bg-ink">
                  <svg viewBox="0 0 12 12" className="size-2.5">
                    <path d="M2.5 6.2l2.2 2.2 4.8-4.8" fill="none" stroke="#fff" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              ) : now ? (
                <span className="size-3.5 rounded-full bg-blue ring-[5px] ring-blue/20" />
              ) : (
                <span className="size-2.5 rounded-full bg-line-2" />
              )}
            </span>
            <span className={`mt-1.5 text-[14px] leading-[18px] break-keep ${now ? "font-bold text-blue-ink" : done ? "font-medium text-ink-2" : "font-medium text-ink-3"}`}>{STEPS[i].title}</span>
            <span className="sr-only">
              {stepLabel(i)}
              {done ? " 완료" : ""}
            </span>
          </li>
        );
      })}
      <li className={`mt-[-2px] ml-2 self-start rounded-full px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap ${step > MAIN_STEPS ? "bg-ice text-blue-ink" : "border border-dashed border-line-2 text-ink-3"}`} aria-current={step > MAIN_STEPS ? "step" : undefined}>
        + 더 해 보기
        <span className="sr-only">: {stepLabel(6)}, {stepLabel(7)}</span>
      </li>
    </ol>
  );
  return (
    <div className="flex h-dvh flex-col bg-canvas text-ink" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      {/* guide: where you are, what to do now (one sentence + the button), start over */}
      {tabs ? (
        <header className="shrink-0 px-3 pt-2.5 pb-2">
          <div className="flex items-center gap-2.5">
            {home}
            <p className="min-w-0 flex-1 truncate text-[14px] font-semibold">
              <span className="num mr-1.5 text-blue-ink">{step <= MAIN_STEPS ? `${step}/${MAIN_STEPS}` : "+"}</span>
              {cur.title}
            </p>
            {restartBtn}
          </div>
          <div className="mt-2 grid grid-cols-7 gap-1" role="progressbar" aria-label="체험 진행" aria-valuemin={1} aria-valuemax={7} aria-valuenow={step}>
            {STEP_IDS.map((i) => (
              <span key={i} className={`h-1 rounded-full ${i <= step ? (i > MAIN_STEPS ? "bg-blue/45" : "bg-blue") : "bg-line-2"}`} />
            ))}
          </div>
          <div className="mt-2">{actionBox}</div>
        </header>
      ) : (
        <header className="flex shrink-0 items-center gap-3 px-3 py-2 sm:px-4">
          {home}
          {compactStepper}
          {namedStepper}
          {actionBox}
          {restartBtn}
        </header>
      )}

      {/* phone: one surface at a time */}
      {tabs && (
        <nav className="mx-3 mb-2 grid shrink-0 grid-cols-4 gap-1 rounded-2xl bg-white p-1 ring-1 ring-line" aria-label="화면 전환" role="tablist">
          {ORDER.map((s) => (
            <TabButton key={s} s={s} selected={isVisible(s)} dot={!!badge[s]} onClick={() => focus(s)} />
          ))}
        </nav>
      )}


      <div
        className="grid min-h-0 flex-1 gap-2.5 px-2.5 pb-2.5 sm:gap-3 sm:px-3 sm:pb-3"
        style={{ gridTemplateAreas: layout.areas, gridTemplateColumns: layout.cols, gridTemplateRows: layout.rows, paddingBottom: "max(10px, env(safe-area-inset-bottom))" }}
      >
        {ORDER.map((s) => {
          const vis = isVisible(s);
          const group = groupOf(s);
          const now = step === 7 || s === cur.go || (step === 5 && s === "monitor");
          const here = !tabs && now && step !== 7 && vis;
          const next = USES[s].find((u) => u > step);
          const wait = !now && vis ? (next ? `${CIRCLED[next]} ${STEPS[next].title} 때 써요` : "여기서 할 일은 끝났어요") : null;
          return (
            <section
              key={s}
              style={{ gridArea: layout.area[s] }}
              className={`relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[var(--radius-card)] bg-white transition-shadow ${here ? "shadow-[0_0_0_3px_#1e62e6,0_12px_32px_rgba(30,98,230,.18)]" : "ring-1 ring-line-2"} ${vis ? "" : "pointer-events-none invisible"}`}
              aria-hidden={!vis}
              aria-label={SURFACES[s].label}
            >
              {!tabs && (
                <div className="flex h-9 shrink-0 items-center gap-1 border-b border-line bg-white px-2 text-[12px]">
                  {group.length > 1 ? (
                    <div className="flex gap-1" role="tablist" aria-label="화면 전환">
                      {group.map((g) => (
                        <TabButton key={g} s={g} selected={g === s} dot={!!badge[g]} onClick={() => focus(g)} compact />
                      ))}
                    </div>
                  ) : (
                    <p className="t-micro px-1.5 font-semibold text-ink-2">{SURFACES[s].label}</p>
                  )}
                  {here && <span className="ml-1 rounded-full bg-blue px-2.5 py-0.5 text-[12px] font-bold whitespace-nowrap text-white">지금 여기</span>}
                  <a href={srcOf[s].replace("&embed=1", "")} target="_blank" rel="noreferrer" className="ml-auto rounded-full px-2.5 py-1 text-[12px] whitespace-nowrap text-ink-3 hover:bg-floor" aria-label={`${SURFACES[s].label} 새 탭에서 크게 보기`}>
                    크게 ↗
                  </a>
                </div>
              )}
              <iframe
                key={`${s}-${epoch}`}
                ref={(el) => {
                  frames.current[s] = el;
                }}
                title={SURFACES[s].title}
                name={s === "student" ? "student" : undefined}
                src={srcOf[s]}
                onLoad={s === "student" ? onStudentLoad : undefined}
                tabIndex={vis ? 0 : -1}
                className="min-h-0 w-full flex-1"
              />
              {wait && (
                <div className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center bg-[#f6f7f9]/60 ${tabs ? "top-0 items-center" : "top-9 items-start pt-3"}`} data-testid="pane-wait">
                  <div className="flex flex-col items-center gap-2">
                    <span className="rounded-full bg-white px-3.5 py-1.5 text-[13.5px] font-semibold text-ink-2 shadow-[0_2px_10px_rgba(16,24,40,.1)] ring-1 ring-line">{wait}</span>
                    {tabs && go && (
                      <button onClick={() => focus(go)} className="pointer-events-auto h-10 rounded-full bg-blue px-4 text-[14px] font-semibold text-white">
                        지금 할 곳: {SURFACES[go].short}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <Finish
        open={finish}
        sheet={tabs}
        order={readyLinked}
        onClose={() => setFinish(false)}
        onRestart={() => {
          setFinish(false);
          restart();
        }}
        q={q!}
      />

      <p className="sr-only" aria-live="polite">
        {info?.kind === "device" ? "한 기기 체험 모드: 이 브라우저 안의 화면끼리 주문이 연결돼요." : ""} 조리 중 {orders.filter((o) => o.status === "accepted").length}건, 완료{" "}
        {orders.filter((o) => o.status === "ready").length}건
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ the next thing to press
/** Outline for the one control to use now, injected into the real (same-origin) screens. */
const GUIDE_CSS = `[data-guide-target]{outline:3px solid #1e62e6!important;outline-offset:3px!important;box-shadow:0 0 0 7px rgba(30,98,230,.2)!important;animation:fe-guide 1.3s ease-in-out infinite;scroll-margin:72px}
[data-guide-target="soft"]{animation:none;box-shadow:none!important;outline:2px dashed #1e62e6!important}
@keyframes fe-guide{50%{box-shadow:0 0 0 13px rgba(30,98,230,.05)}}
@media (prefers-reduced-motion:reduce){[data-guide-target]{animation:none}}`;

function frameDoc(f: HTMLIFrameElement | null | undefined): Document | null {
  try {
    const d = f?.contentDocument ?? null;
    if (d && d.head && !d.getElementById("fe-guide-css")) {
      const st = d.createElement("style");
      st.id = "fe-guide-css";
      st.textContent = GUIDE_CSS;
      d.head.appendChild(st);
    }
    return d;
  } catch {
    return null;
  }
}
const shown = (e: Element | null | undefined): e is Element => {
  if (!e) return false;
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && !(e as HTMLButtonElement).disabled;
};
const buttonByText = (d: Document, re: RegExp) => Array.from(d.querySelectorAll("button")).find((b) => re.test((b.textContent ?? "").trim()) && shown(b)) ?? null;

interface Target {
  el: Element | null;
  text: string;
  soft?: boolean;
  rated?: boolean;
}

/**
 * Reads the real screens and returns the control the visitor should use next, with a short sentence
 * that names it. Only reads; never clicks or changes anything in the frames.
 */
function findTarget(step: Step, frames: Partial<Record<Surface, HTMLIFrameElement | null>>, kioskStep: string | null, toCall: StaffOrder | null, reopen: boolean): Target {
  if (step === 1) {
    const d = frameDoc(frames.student);
    return { el: d?.querySelector('[data-testid="route-map"]') ?? null, soft: true, text: "지도의 파란 길이 지금 가장 빠른 줄이고, 초록 칸이 빈 테이블이에요. 아래 카드에서 시간과 빈자리를 확인했으면 오른쪽 버튼을 누르세요." };
  }
  if (step === 2) {
    const d = frameDoc(frames.kiosk);
    if (!d) return { el: null, text: "키오스크에서 메뉴를 하나 주문하세요." };
    if (kioskStep === "pay") return { el: buttonByText(d, /^모의 결제 완료$/), text: "‘모의 결제 완료’를 누르면 영수증이 나와요." };
    if (kioskStep === "menu") {
      const pay = buttonByText(d, /결제하기/);
      if (pay) return { el: pay, text: "‘결제하기’를 누르세요. 메뉴 하나면 충분해요." };
      const item = Array.from(d.querySelectorAll('section[aria-label$="메뉴"] li button')).find(shown) ?? null;
      return { el: item, text: "먹고 싶은 메뉴를 하나 누르세요." };
    }
    return { el: buttonByText(d, /^주문하기$/), text: "키오스크에서 노란 ‘주문하기’를 누르세요." };
  }
  if (step === 3) {
    if (reopen) return { el: null, text: "영수증 화면이 닫혔어요. ‘학생 앱에 바로 연결’을 누르세요. 영수증 QR을 찍은 것과 같아요." };
    const d = frameDoc(frames.kiosk);
    const link = d ? Array.from(d.querySelectorAll('[data-testid="ticket-link"]')).find((e) => shown(e) && !/연결됨/.test(e.textContent ?? "")) ?? null : null;
    return { el: link, text: "영수증 아래 ‘학생 앱에 연결’을 누르세요. 영수증 QR을 휴대폰으로 찍은 것과 같아요." };
  }
  if (step === 4) {
    const d = frameDoc(frames.staff);
    if (!d || !toCall) return { el: null, text: "매장 호출기에서 내 번호를 호출하세요." };
    const name = brandName(toCall.brandId);
    const n = String(toCall.displayNumber);
    const tab = Array.from(d.querySelectorAll('[role="tab"]')).find((e) => (e.getAttribute("aria-label") ?? "").startsWith(name));
    if (tab && tab.getAttribute("aria-selected") !== "true") return { el: tab, text: `매장 직원이 되어 볼게요. 호출기에서 ‘${name}’ 탭을 누르세요.` };
    const typed = (d.querySelector('[data-testid="pad-display"]')?.textContent ?? "").trim();
    if (typed !== n) {
      const chip = d.querySelector(`button[aria-label="${n}번 입력"]`);
      return { el: shown(chip) ? chip : d.querySelector('[aria-label="숫자 키패드"]'), text: `내 주문번호 ${n}번을 누르세요. ‘접수된 번호’에 있어요.` };
    }
    return { el: buttonByText(d, /^호출$/), text: `${n}번이 들어갔어요. ‘호출’을 누르세요.` };
  }
  if (step === 5) {
    const d = frameDoc(frames.student);
    return { el: d?.querySelector('[data-testid="order-card"][data-status="ready"]') ?? null, soft: true, text: "학생 앱에 ‘준비 완료’가 떴어요. 이제 모니터 앞에서 기다리지 않아도 돼요." };
  }
  if (step === 6) {
    const d = frameDoc(frames.student);
    if (!d) return { el: null, text: "먹은 메뉴에 별점을 남겨 보세요." };
    if (/평가를 (남겼|고쳤)어요/.test(d.querySelector('[data-testid="menu-sheet"] [role="status"]')?.textContent ?? "")) return { el: null, text: "별점을 남겼어요.", rated: true };
    const group = d.querySelector('[role="radiogroup"][aria-label="별점"]');
    if (shown(group)) {
      if (!group!.querySelector('[aria-checked="true"]')) return { el: group, text: "별을 눌러 점수를 고르세요." };
      return { el: buttonByText(d, /^(등록|고치기)$/), text: "한 줄 후기는 선택이에요. ‘등록’을 누르세요." };
    }
    const link = d.querySelector('[data-testid="rate-link"]');
    return { el: shown(link) ? link : null, text: "‘먹은 메뉴 평가하기’를 누르세요." };
  }
  return { el: null, text: "체험을 모두 마쳤어요. 마지막으로 AI가 카메라 영상으로 줄을 세는 모습을 보세요." };
}

/** The end of the guided loop: what just happened, and where to go next. */
function Finish({ open, sheet, order, onClose, onRestart, q }: { open: boolean; sheet: boolean; order: StaffOrder | null; onClose: () => void; onRestart: () => void; q: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const labelId = useId();
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>("button, a");
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);
  const title = order ? `${brandName(order.brandId)} ${order.displayNumber}번까지, 체험 완료!` : "체험 완료!";
  const from = reduce ? { opacity: 0 } : sheet ? { opacity: 0, y: 40 } : { opacity: 0, y: 12, scale: 0.98 };
  return (
    <AnimatePresence>
      {open && (
        <div className={`fixed inset-0 z-50 flex justify-center ${sheet ? "items-end" : "items-center px-4"}`}>
          <motion.div className="absolute inset-0 bg-white/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={onClose} />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelId}
            tabIndex={-1}
            initial={from}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={from}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className={`relative bg-white p-6 shadow-[0_16px_48px_rgba(16,24,40,.16)] outline-none ${
              sheet ? "w-full rounded-t-[var(--radius-sheet)] pb-[max(env(safe-area-inset-bottom),24px)]" : "w-[min(520px,calc(100vw-32px))] rounded-[var(--radius-sheet)] ring-1 ring-line"
            }`}
          >
            <button onClick={onClose} className="absolute top-4 right-4 h-9 rounded-full px-3 text-[13px] font-semibold text-ink-2 hover:bg-floor">
              닫기
            </button>
            <p className="t-sub font-semibold text-free">체험 완료</p>
            <h2 id={labelId} className="t-title mt-1 pr-14">
              {title}
            </h2>
            <ul className="mt-4 space-y-2">
              {["가기 전에 줄과 자리를 미리 확인했어요", "주문 후 내 음식 상태를 휴대폰으로 확인했어요", "호출 모니터 앞에서 계속 기다리지 않아도 돼요", "먹은 메뉴는 별점으로 남겨요"].map((t) => (
                <li key={t} className="t-body flex items-start gap-2.5 text-ink-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-blue" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
            <p className="t-sub mt-5 font-semibold text-ink-2">마지막으로, 이 숫자들은 어디서 왔을까요?</p>
            <a href="/ops" className="mt-2 flex h-12 w-full items-center justify-center rounded-[var(--radius-tile)] bg-blue text-[16px] font-semibold text-white hover:bg-blue-ink">
              AI 분석 보기
            </a>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <a href={`/app?${q}`} className="flex h-11 items-center justify-center rounded-[var(--radius-tile)] bg-floor text-[15px] font-semibold text-ink hover:bg-line">
                학생 앱 자유 사용
              </a>
              <button onClick={onRestart} className="h-11 rounded-[var(--radius-tile)] bg-floor text-[15px] font-semibold text-ink hover:bg-line">
                처음부터 다시
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/**
 * The guide follows the same feed as the surfaces. In server mode the backend shares one long-poll
 * per browser (Web Locks + BroadcastChannel), so this adds no connection of its own.
 */
function useGuideOrders(backend: OrderBackend | null, session: string | undefined): { orders: StaffOrder[]; loaded: boolean } {
  const [state, setState] = useState<{ orders: StaffOrder[]; loaded: boolean; session?: string }>({ orders: [], loaded: false });
  useEffect(() => {
    if (!backend || !session) return;
    return backend.watchSession(session, (s) => setState({ orders: s.orders, loaded: true, session }));
  }, [backend, session]);
  // a session switch (restart on a shared server) never shows the old session's orders
  return state.session === session ? state : { orders: [], loaded: false };
}

function TabButton({ s, selected, dot, onClick, compact }: { s: Surface; selected: boolean; dot: boolean; onClick: () => void; compact?: boolean }) {
  return (
    <button
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={`relative rounded-xl font-semibold transition-colors ${compact ? "h-7 px-2.5 text-[12px]" : "h-10 text-[13.5px]"} ${selected ? "bg-ink text-white" : "text-ink-2 hover:bg-floor"}`}
    >
      {compact ? SURFACES[s].label : SURFACES[s].short}
      {dot && (
        <>
          <span className="absolute top-1 right-1 size-2 rounded-full bg-blue" aria-hidden />
          <span className="sr-only"> 새 소식</span>
        </>
      )}
    </button>
  );
}
