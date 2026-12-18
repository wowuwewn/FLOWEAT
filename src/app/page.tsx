"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { SCENARIOS, type ScenarioId } from "@/core/sim/simulator";
import { formatClock, type World } from "@/core/world";
import { formatHms } from "@/core/film";
import { ServerBackend } from "@/client/backend";
import { applyTimeOverride, useBackend, useNow, useWorld } from "@/client/hooks";
import { currentScenario, currentSession, newSessionCode, operatorKeyStored, saveOperatorKey, setScenario, setSession } from "@/client/session";
import { loadReplay, setVisionLinked, useVisionLinked, visionOverrides, type Replay } from "@/client/vision";
import { filmTime } from "@/core/film";
import { useFilm } from "@/client/film";
import { Wordmark } from "@/components/brand/Logo";
import { FastRow, fastestFirst } from "@/components/student/RouteGlance";
import { HallMap } from "@/components/student/HallMap";
import { Qr } from "@/components/Qr";
import { homeSummary } from "@/lib/home";

const SHORTCUTS = [
  ["/app", "학생 앱"],
  ["/kiosk", "키오스크"],
  ["/staff", "매장 호출기"],
  ["/monitor", "호출 모니터"],
  ["/ops", "AI 분석"],
] as const;

/** what the start button walks through, in order (the last two are optional) */
const TOUR: [string, boolean][] = [
  ["가기 전 줄·자리 확인", false],
  ["키오스크 주문", false],
  ["영수증 QR 연결", false],
  ["매장 호출", false],
  ["준비 완료", false],
  ["메뉴 별점", true],
  ["AI 분석", true],
];

/** how it works, in order: the sequence carries the meaning */
const FLOW = [
  ["AI 카메라가 세요", "줄 선 사람과 테이블 상태를 셉니다. 애매한 자리는 빈자리로 세지 않아요.", "camera"],
  ["가기 전에 앱으로", "가장 빠른 줄과 빈자리를 지도에서 바로 확인해요.", "map"],
  ["주문은 키오스크", "영수증 QR을 찍으면 내 주문이 휴대폰에 연결돼요.", "qr"],
  ["준비되면 폰으로", "매장이 번호를 부르면 휴대폰에서 바로 알 수 있어요.", "bell"],
] as const;

const HONESTY = [
  ["실제 동작", "주문·영수증 QR·호출·메뉴 별점", "bg-free-bg text-[#07603d]"],
  ["실제 추론", "테스트 영상 AI (학교 영상 아님)", "bg-ice text-blue-ink"],
  ["시뮬레이션", "대기·좌석 숫자", "bg-normal-bg text-normal"],
  ["모의", "결제·학교 장비 연동", "bg-white text-ink-2 ring-1 ring-line-2"],
] as const;

export default function EntryHub() {
  const { backend, info } = useBackend();
  const [session, setSess] = useState("DEMO");
  const [scenario, setSc] = useState<ScenarioId>("peak");
  const [ready, setReady] = useState(false);
  const [origin, setOrigin] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [opKey, setOpKey] = useState("");
  const [hasOp, setHasOp] = useState(false);
  const [pair, setPair] = useState<string | null>(null);
  const [realClock, setRealClock] = useState(false);
  const linked = useVisionLinked();
  const film = useFilm();
  const router = useRouter();
  useEffect(() => {
    applyTimeOverride();
    setHasOp(!!operatorKeyStored());
    try {
      setRealClock(localStorage.getItem("floweat.clock") === "real");
    } catch {
      /* ignore */
    }
    setSess(currentSession());
    setSc(currentScenario());
    setOrigin(location.origin);
    setReady(true);
  }, []);

  // the same world the student app shows: same scenario, clock and (when on) the recorded-video values
  const [replays, setReplays] = useState<{ lanes: Replay; tables: Replay } | null>(null);
  useEffect(() => {
    if (!linked || replays) return;
    Promise.all([loadReplay("bank_oblique"), loadReplay("tables")]).then(([lanes, tables]) => setReplays({ lanes, tables })).catch(() => {});
  }, [linked, replays]);
  const tick = useNow(linked ? 2000 : 60_000);
  const replayMs = film ? filmTime(film, tick) * 1000 : tick;
  const overrides = linked && replays ? visionOverrides(replays.lanes, replays.tables, replayMs) : {};
  const { world } = useWorld(ready ? scenario : undefined, overrides);

  const q = `s=${session}&sc=${scenario}`;
  const shared = info?.kind === "server";

  return (
    <div className="min-h-dvh bg-white text-ink">
      <div className="mx-auto max-w-[1080px] px-5 lg:px-8">
        <header className="flex h-14 items-center justify-between">
          <Wordmark size={18} />
          <span className="t-sub hidden text-ink-3 sm:inline">2026 「AI로 바꾸는 단국 라이프」 출품작</span>
        </header>

        <main>
          <section className="grid items-center gap-10 pt-6 pb-12 lg:min-h-[calc(100dvh-56px)] lg:grid-cols-[1fr_auto] lg:gap-12 lg:py-10 [&>*]:min-w-0">
            <HeroText q={q} info={info} shared={shared} />
            <div className="hidden lg:block">
              <PhoneFrame src={`/app?${q}&mode=device`} />
            </div>
            <div className="lg:hidden">
              <GlancePanel world={world} q={q} />
            </div>
          </section>

          {/* the hall as a miniature (a concept render, labelled as such): what "fastest line, empty seats" means at a glance */}
          <section className="mb-12" aria-label="식당 개념도">
            <figure className="relative overflow-hidden rounded-[24px] bg-canvas lg:rounded-[28px]">
              <img src="/media/landing/hall-closeup.webp" alt="" width={2000} height={1333} className="h-[240px] w-full object-cover object-[50%_60%] select-none sm:h-[340px] lg:h-[440px]" draggable={false} />
              <figcaption className="absolute top-3 right-3 rounded-full bg-white/90 px-3 py-1 text-[12px] text-ink-2 lg:top-auto lg:right-auto lg:bottom-4 lg:left-5 lg:text-[13px]">개념도 · 실제 배치와 인원은 다를 수 있어요</figcaption>
              <div className="bg-white p-5 lg:absolute lg:top-8 lg:left-8 lg:max-w-[360px] lg:rounded-[20px] lg:bg-white/95 lg:p-6 lg:shadow-[0_8px_24px_rgba(23,35,61,.12)]">
                <p className="text-[15px] font-semibold text-blue-ink">정문에서 가장 빠른 줄까지</p>
                <p className="mt-1 text-[22px] leading-[30px] font-bold tracking-[-0.025em] lg:text-[26px] lg:leading-[34px]">어느 줄이 짧은지, 어디가 비었는지 가기 전에 봐요.</p>
              </div>
            </figure>
          </section>

          <section className="-mx-5 bg-floor px-5 py-12 lg:-mx-8 lg:rounded-[28px] lg:px-12 lg:py-14" aria-labelledby="flow-h">
            <h2 id="flow-h" className="text-[24px] leading-8 font-bold tracking-[-0.025em] lg:text-[30px] lg:leading-10">
              카메라가 보고, 앱이 알려 주고, <span className="text-blue">줄은 짧게.</span>
            </h2>
            <ol className="mt-8 grid gap-4 lg:grid-cols-4 lg:gap-0">
              {FLOW.map(([title, body, icon], i) => (
                <li key={title} className="relative flex gap-4 lg:block lg:pr-8">
                  {i < FLOW.length - 1 && <span className="absolute top-7 right-4 left-[72px] hidden h-0.5 bg-line-2 lg:block" aria-hidden />}
                  <span className="grid size-14 shrink-0 place-items-center rounded-[16px] bg-white text-blue shadow-[0_1px_2px_rgba(0,0,0,.06),0_4px_12px_rgba(23,35,61,.06)]">
                    <FlowIcon name={icon} />
                  </span>
                  <span className="block lg:mt-4">
                    <span className="block text-[17px] leading-6 font-bold tracking-[-0.02em]">{title}</span>
                    <span className="mt-1 block text-[14.5px] leading-[22px] text-ink-2">{body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-10 pb-8" aria-label="실제와 시뮬레이션">
            <dl className="flex flex-wrap items-center gap-2">
              {HONESTY.map(([k, v, tone]) => (
                <div key={k} className="flex items-center gap-2 rounded-full bg-floor py-1.5 pr-3.5 pl-1.5 text-[13px]">
                  <dt className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${tone}`}>{k}</dt>
                  <dd className="text-ink-2">{v}</dd>
                </div>
              ))}
              <div className="px-1.5">
                <dt className="sr-only">자세히</dt>
                <dd>
                  <Link href="/data" className="text-[13px] font-semibold text-ink-2 underline decoration-line-2 underline-offset-[3px] hover:text-ink">
                    데이터 근거 →
                  </Link>
                </dd>
              </div>
            </dl>
          </section>

          <details className="group border-t border-line">
            <summary className="flex h-12 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
              <span className="t-row font-semibold">시연 설정</span>
              <span className="t-sub flex min-w-0 items-center gap-2 text-ink-3">
                <span className="truncate">
                  세션 <span className="num">{session}</span> · {SCENARIOS[scenario].name}
                </span>
                <svg viewBox="0 0 12 12" className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden>
                  <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </summary>

            <div className="grid gap-x-12 gap-y-8 pt-2 pb-10 lg:grid-cols-2 [&>*]:min-w-0">
              <div>
                <div className="flex items-end justify-between border-b border-line pb-4">
                  <div>
                    <p className="t-sub text-ink-3">세션</p>
                    <p className="num text-[26px] leading-8 font-bold tracking-[0.06em]">{session}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        const c = newSessionCode();
                        setSession(c);
                        setSess(c);
                        setMsg(`새 세션 ${c}`);
                      }}
                      className="h-10 rounded-[10px] bg-ink px-4 text-[14px] font-semibold text-white"
                    >
                      새 세션
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          await backend?.reset(session);
                          setMsg(`세션 ${session} 주문을 지웠어요`);
                        } catch {
                          setMsg("운영자 키가 필요해요");
                        }
                      }}
                      disabled={shared && !hasOp}
                      className="h-10 rounded-[10px] bg-floor px-4 text-[14px] font-semibold disabled:opacity-50"
                      title={shared && !hasOp ? "운영자 키가 필요해요" : undefined}
                    >
                      주문 초기화
                    </button>
                  </div>
                </div>
                {msg && (
                  <p role="status" className="t-sub mt-2 text-ink-2">
                    {msg}
                  </p>
                )}

                <p className="t-sub mt-5 text-ink-3">식당 상황 (시뮬레이션)</p>
                <div className="mt-2 grid grid-cols-3 gap-1 rounded-[12px] bg-floor p-1" role="radiogroup" aria-label="식당 상황">
                  {Object.values(SCENARIOS).map((s) => (
                    <button
                      key={s.id}
                      role="radio"
                      aria-checked={scenario === s.id}
                      title={s.description}
                      onClick={() => {
                        setScenario(s.id);
                        setSc(s.id);
                      }}
                      className={`h-10 rounded-[9px] text-[14px] font-semibold ${scenario === s.id ? "bg-white text-ink shadow-[0_1px_2px_rgba(16,24,40,.12)]" : "text-ink-3"}`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
                <label className="mt-4 flex items-center justify-between gap-4 border-b border-line pb-4">
                  <span>
                    <span className="t-row block">실제 시각 따라가기</span>
                    <span className="t-sub block text-ink-3">끄면 그날 가장 붐비는 45분을 반복해요</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={realClock}
                    onChange={(e) => {
                      setRealClock(e.target.checked);
                      try {
                        localStorage.setItem("floweat.clock", e.target.checked ? "real" : "loop");
                      } catch {
                        /* ignore */
                      }
                    }}
                    className="size-5 shrink-0 accent-[#1e62e6]"
                  />
                </label>
                <Link href="/film" className="flex min-h-12 items-center justify-between gap-4 border-b border-line py-3">
                  <span>
                    <span className="t-row block">촬영 설정</span>
                    <span className="t-sub block text-ink-3">
                      {film ? `고정 중 · ${SCENARIOS[film.scenario].name} ${film.dateKey} ${formatHms(film.startSec)} (위 설정보다 우선)` : "영상 녹화용으로 상황·날짜·시각을 고정해요"}
                    </span>
                  </span>
                  <span aria-hidden className="text-ink-4">
                    ›
                  </span>
                </Link>
                <div className="mt-4">
                  <button
                    onClick={() => {
                      setVisionLinked(true);
                      router.push(`/app?${q}`);
                    }}
                    className="h-10 rounded-[10px] bg-floor px-4 text-[14px] font-semibold text-ink"
                  >
                    {linked ? "사전 분석값 적용 중 · 학생 앱 보기" : "사전 분석값을 학생 앱에 적용"}
                  </button>
                </div>
              </div>

              <div>
                <nav aria-label="화면 바로가기">
                  <p className="t-sub text-ink-3">화면 바로가기</p>
                  <ul className="mt-1 flex flex-wrap gap-x-5">
                    {SHORTCUTS.map(([href, label]) => (
                      <li key={href}>
                        <Link href={href === "/ops" ? href : `${href}?${q}`} className="t-row flex min-h-11 items-center font-medium text-ink hover:text-blue-ink">
                          {label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>

                {shared && (
                  <div className="mt-5" aria-labelledby="op-h">
                    <h3 id="op-h" className="t-row font-semibold">
                      운영자
                    </h3>
                    {!hasOp ? (
                      <form
                        className="mt-2 flex gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!opKey.trim()) return;
                          saveOperatorKey(opKey.trim());
                          setHasOp(true);
                          setOpKey("");
                        }}
                      >
                        <label className="sr-only" htmlFor="op-key">
                          운영자 키
                        </label>
                        <input id="op-key" type="password" value={opKey} onChange={(e) => setOpKey(e.target.value)} placeholder="서버 시작 때 표시된 운영자 키" autoComplete="off" className="t-body h-10 min-w-0 flex-1 rounded-[10px] bg-floor px-3 outline-none" />
                        <button className="h-10 rounded-[10px] bg-ink px-4 text-[14px] font-semibold text-white">저장</button>
                      </form>
                    ) : (
                      <div className="t-sub mt-2 space-y-3 text-ink-2">
                        <div className="flex gap-2">
                          <button
                            onClick={async () => {
                              try {
                                const k = await (backend as ServerBackend).issueStaffKey(session);
                                setPair(`${origin}/staff?s=${session}#staff=${k}`);
                              } catch {
                                setMsg("운영자 키가 맞지 않아요");
                                saveOperatorKey(null);
                                setHasOp(false);
                              }
                            }}
                            className="h-10 flex-1 rounded-[10px] bg-ink text-[14px] font-semibold text-white"
                          >
                            매장 호출기 연결 QR
                          </button>
                          <button
                            onClick={() => {
                              saveOperatorKey(null);
                              setHasOp(false);
                              setPair(null);
                            }}
                            className="h-10 rounded-[10px] bg-floor px-3 text-[14px] font-semibold"
                          >
                            키 지우기
                          </button>
                        </div>
                        {pair && (
                          <div className="flex items-center gap-3">
                            <Qr value={pair} size={96} label={`세션 ${session} 매장 호출기 연결 QR`} />
                            <p>매장 기기로 찍으면 이 세션의 호출기가 열려요. 세션 코드만으로는 호출할 수 없어요.</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {shared && origin && (
                  <div className="mt-5 flex items-center gap-3">
                    <Qr value={`${origin}/app?${q}`} size={88} label="휴대폰으로 학생 앱 열기 QR" />
                    <p className="t-sub text-ink-2">휴대폰으로 찍으면 같은 세션의 학생 앱이 열려요</p>
                  </div>
                )}
                {shared && <p className="t-sub mt-5 text-ink-3">시연 서버 연결됨 · 다른 기기에서도 같은 세션을 열 수 있어요</p>}
              </div>
            </div>
          </details>
        </main>

        <footer className="border-t border-line py-6">
          <p className="t-micro text-ink-3">단국대학교·운영사·입점 브랜드의 공식 서비스가 아니에요.</p>
          <p className="t-micro mt-1 text-ink-3 sm:hidden">2026 「AI로 바꾸는 단국 라이프」 출품작</p>
        </footer>
      </div>
    </div>
  );
}

/** A number that eases in when it changes (still under reduced motion). */
function Tick({ value, className }: { value: string | number; className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return <span className={className}>{value}</span>;
  return (
    <span className={`relative inline-block ${className ?? ""}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={String(value)} className="inline-block" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** "Right now" at 1947 COMMONS — the same engine, clock and summary as the student home. */
function GlancePanel({ world, q }: { world: World | null; q: string }) {
  const s = homeSummary(world);
  return (
    <section aria-label="지금 1947 COMMONS" className="rounded-[var(--radius-sheet)] p-4 ring-1 ring-line lg:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="t-sub font-semibold text-ink-2">1947 COMMONS · 지금</p>
        <span className="t-micro num flex items-center gap-1.5 rounded-full bg-floor px-2.5 py-1 text-ink-2">
          <span className={`size-1.5 rounded-full ${world?.clock.film ? "bg-blue" : "bg-normal-dot"}`} aria-hidden />
          시뮬레이션 {world ? (world.clock.film ? formatHms(world.clock.tSec) : formatClock(world.clock.tSec)) : "–:–"}
        </span>
      </div>
      {!world || !s ? (
        <div aria-busy="true">
          <p className="sr-only" role="status">
            식당 상황을 불러오는 중이에요
          </p>
          <div className="mt-3 h-[26px] w-4/5 animate-pulse rounded bg-floor" aria-hidden />
          <div className="mt-2 h-8 w-2/5 animate-pulse rounded bg-floor" aria-hidden />
          <div className="-mx-4 mt-3 h-[230px] animate-pulse bg-floor lg:-mx-5 lg:h-[250px]" aria-hidden />
          <div className="mt-3 space-y-1.5" aria-hidden>
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="h-[52px] animate-pulse rounded-[var(--radius-tile)] bg-floor" />
            ))}
          </div>
          <div className="mt-3 h-6" aria-hidden />
          <div className="mt-2 h-11" aria-hidden />
        </div>
      ) : (
        <GlanceBody world={world} s={s} q={q} />
      )}
    </section>
  );
}

function GlanceBody({ world, s, q }: { world: World; s: NonNullable<ReturnType<typeof homeSummary>>; q: string }) {
  const ordered = fastestFirst(world.kiosks);
  const best = ordered[0];
  return (
    <>
      <p className="t-head mt-3">{s.sentence ?? "지금 상황 정보가 부족해요"}</p>
      <p className="mt-1">
        <Tick value={s.wait ?? "정보 부족"} className={`num ${s.wait ? "text-[26px] leading-8 font-bold tracking-[-0.02em] text-blue-ink" : "text-[20px] font-bold text-ink-3"}`} />
        <span className="t-sub ml-1.5 font-semibold text-ink-2">{s.faster?.kind === "all" ? "어느 줄이든 비슷해요" : "가장 빠른 줄 · 주문까지"}</span>
      </p>
      <div className="-mx-4 mt-3 overflow-hidden lg:-mx-5">
        <div className="h-[340px] bg-[#eef0f3]" data-testid="route-map">
          <HallMap fit kiosks={world.kiosks} zones={world.zones} targetId={best.id} />
        </div>
      </div>
      <ol className="mt-3 space-y-1.5" aria-label="빠른 줄 상위 3곳">
        {ordered.slice(0, 3).map((k, i) => (
          <FastRow key={k.id} k={k} rank={i + 1} first={i === 0} on={i === 0} />
        ))}
      </ol>
      <p className="t-sub mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-[var(--radius-tile)] px-1">
        <span className="font-semibold text-ink-2">빈자리</span>
        {s.seats ? (
          <span className="num text-ink-2">
            4인 테이블 <b className="text-[17px] text-free"><Tick value={s.seats.quad} /></b>개 · 1인석 <b className="text-[17px] text-free"><Tick value={s.seats.solo} /></b>석
          </span>
        ) : (
          <span className="text-ink-3">관측한 자리 정보가 없어요</span>
        )}
      </p>
      <Link href={`/app?${q}`} className="t-sub mt-1 flex min-h-11 items-center justify-end font-semibold text-blue-ink">
        학생 앱에서 6곳 모두 보기 →
      </Link>
    </>
  );
}

/** The real student app, live, in a phone: what a student would see right now. */
function PhoneFrame({ src }: { src: string }) {
  const S = 0.86;
  return (
    <div className="relative rounded-[54px] bg-[#16181d] p-[11px] shadow-[0_30px_60px_-20px_rgba(23,35,61,.35),0_0_0_1px_rgba(0,0,0,.04)]" style={{ width: 390 * S + 22 }}>
      <div className="overflow-hidden rounded-[44px] bg-white" style={{ width: 390 * S, height: 844 * S }}>
        <iframe title="FLOWEAT 학생 앱 (실제 화면)" src={src} width={390} height={844} className="origin-top-left border-0" style={{ transform: `scale(${S})` }} />
      </div>
      <p className="t-sub absolute -bottom-9 left-0 w-full text-center text-ink-3">실제 학생 앱 · 눌러서 써 볼 수 있어요</p>
    </div>
  );
}

const TOUR_MAIN = TOUR.filter(([, extra]) => !extra).map(([l]) => l);
const TOUR_EXTRA = TOUR.filter(([, extra]) => extra).map(([l]) => l);
function TourSteps() {
  return (
    <div className="mt-8 lg:mt-10">
      <ol className="flex max-w-[600px] items-start" aria-label="체험 순서">
        {TOUR_MAIN.map((label, i) => (
          <li key={label} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && <span className="absolute top-[13px] right-1/2 h-0.5 w-full bg-line-2" aria-hidden />}
            <span className={`num relative z-[1] grid size-7 place-items-center rounded-full text-[13px] font-bold ${i === 0 ? "bg-blue text-white" : "bg-white text-ink-2 ring-2 ring-line-2"}`}>{i + 1}</span>
            <span className="mt-2 px-1 text-[13px] leading-[18px] font-semibold text-ink-2 break-keep">{label}</span>
          </li>
        ))}
      </ol>
      <p className="t-sub mt-3 text-ink-3">더 보기: {TOUR_EXTRA.join(" · ")}</p>
    </div>
  );
}

function FlowIcon({ name }: { name: (typeof FLOW)[number][2] }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" className="size-7" aria-hidden>
      {name === "camera" && (
        <>
          <rect x="3" y="7" width="13" height="10" rx="2.5" {...p} />
          <path d="M16 11l5-3v8l-5-3" {...p} />
          <circle cx="9.5" cy="12" r="2.2" {...p} />
        </>
      )}
      {name === "map" && (
        <>
          <path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z" {...p} />
          <path d="M9 4v13.5M15 6.5V20" {...p} />
        </>
      )}
      {name === "qr" && (
        <>
          <rect x="4" y="4" width="6" height="6" rx="1" {...p} />
          <rect x="14" y="4" width="6" height="6" rx="1" {...p} />
          <rect x="4" y="14" width="6" height="6" rx="1" {...p} />
          <path d="M14 14h2v2M20 14v.01M14 20h.01M17 17h3v3" {...p} />
        </>
      )}
      {name === "bell" && (
        <>
          <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" {...p} />
          <path d="M10 20.5a2 2 0 0 0 4 0" {...p} />
        </>
      )}
    </svg>
  );
}

function HeroText({ q, info, shared }: { q: string; info: ReturnType<typeof useBackend>["info"]; shared: boolean }) {
  return (
    <div>
              <h1 className="text-[34px] leading-[42px] font-extrabold tracking-[-0.035em] text-balance lg:text-[60px] lg:leading-[70px]">
                학식 가기 전,
                <br />
                <span className="text-blue">줄도 자리도</span> 한눈에.
              </h1>
              <p className="mt-4 max-w-[34em] text-[16px] leading-[26px] text-ink-2 lg:mt-6 lg:text-[19px] lg:leading-[30px]">
                단국대 죽전 혜당관 <b className="font-semibold text-ink">1947 COMMONS</b>의 대기시간과 빈자리를 AI 카메라로 미리 보고, 주문한 음식이 준비되면 휴대폰으로 확인해요.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 lg:mt-9">
                {/* a full page load on purpose: entered by client-side navigation, the split demo's order feed missed the new order (guide stuck at step 2) */}
                <a
                  href={`/demo/split?${q}&fresh=1`}
                  className="guide-pulse flex h-[60px] w-full items-center justify-center gap-2.5 rounded-[14px] bg-blue px-8 text-[18px] font-bold text-white transition-colors hover:bg-blue-ink sm:inline-flex sm:w-auto"
                >
                  FLOWEAT 체험 시작
                  <span className="rounded-full bg-blue-ink px-2.5 py-0.5 text-[13px] font-semibold text-white">약 2분</span>
                </a>
                <Link href={`/app?${q}`} className="text-[15px] font-semibold text-ink-2 underline decoration-line-2 underline-offset-4 hover:text-ink">
                  학생 앱만 보기
                </Link>
              </div>
              {/* the whole tour at a glance: what the start button will walk you through */}
              <TourSteps />
              <p className="t-sub mt-4 text-ink-3">
                운영자 화면:{" "}
                <Link href="/ops" className="font-semibold text-ink-2 underline decoration-line-2 underline-offset-2 hover:text-ink">
                  AI 분석
                </Link>
                {info && !shared && <span className="block text-[12.5px]">이 브라우저 안에서만 주문이 오가는 한 기기 체험이에요.</span>}
              </p>
            </div>
  );
}
