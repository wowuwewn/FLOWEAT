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
  ["번호표 연결", false],
  ["매장 호출", false],
  ["준비 완료", false],
  ["메뉴 별점", true],
  ["AI 분석", true],
];

const JOURNEY = [
  ["가기 전 확인", "줄이 짧은 키오스크와 비어 보이는 자리를 미리 봐요."],
  ["키오스크 주문 · 번호표 연결", "번호표의 QR을 찍으면 내 주문이 휴대폰에 연결돼요."],
  ["준비되면 휴대폰으로", "매장이 번호를 부르면 휴대폰에서 바로 확인하고, 먹은 뒤엔 메뉴 별점을 남겨요."],
] as const;

const HONESTY = [
  ["실제 동작", "주문·번호표·호출·알림·메뉴 별점(이 브라우저에 저장)"],
  ["실제 추론", "테스트 영상 AI(학교 영상 아님)"],
  ["시뮬레이션", "대기·좌석 숫자"],
  ["모의", "결제·학교 장비 연동"],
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
          <section className="grid items-center gap-8 pt-6 pb-12 lg:grid-cols-[1fr_400px] lg:gap-16 lg:pt-16 lg:pb-20 [&>*]:min-w-0">
            <div>
              <p className="t-sub font-medium text-ink-3">단국대 죽전 · 1947 COMMONS</p>
              <h1 className="mt-2 text-[30px] leading-[38px] font-bold tracking-[-0.03em] lg:text-[44px] lg:leading-[54px]">
                학식 가기 전,
                <br />
                줄도 자리도 한눈에.
              </h1>
              <p className="t-body mt-3 text-ink-2 lg:mt-4 lg:text-[17px] lg:leading-[26px]">대기시간과 좌석을 미리 확인하고, 내 음식의 준비 상태까지.</p>
              <div className="mt-6 lg:mt-8">
                <Link
                  href={`/demo/split?${q}&fresh=1`}
                  className="guide-pulse flex h-[56px] w-full items-center justify-center gap-2 rounded-[var(--radius-tile)] bg-blue px-7 text-[17px] font-bold text-white transition-colors hover:bg-blue-ink sm:inline-flex sm:w-auto"
                >
                  FLOWEAT 체험 시작
                  <span className="rounded-full bg-blue-ink px-2 py-0.5 text-[13px] font-semibold text-white">약 2분</span>
                </Link>
                {/* the whole tour at a glance: what the start button will walk you through */}
                <ol className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-2" aria-label="체험 순서">
                  {TOUR.map(([label, extra], i) => (
                    <li key={label} className="flex items-center gap-1">
                      {i > 0 && (
                        <svg width="12" height="12" viewBox="0 0 12 12" className="text-ink-4" aria-hidden>
                          <path d="M4.5 2.5 8 6l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                      <span className={`inline-flex h-8 items-center gap-1.5 rounded-full pr-3 pl-1 text-[13.5px] font-semibold whitespace-nowrap ${extra ? "border border-dashed border-line-2 text-ink-3" : "bg-floor text-ink"}`}>
                        <span className={`num grid size-6 place-items-center rounded-full text-[12px] font-bold ${extra ? "text-ink-3" : i === 0 ? "bg-blue text-white" : "bg-white text-ink-2"}`}>{extra ? "+" : i + 1}</span>
                        {label}
                      </span>
                    </li>
                  ))}
                </ol>
                <p className="t-sub mt-3 text-ink-3">
                  따로 보기:{" "}
                  <Link href={`/app?${q}`} className="font-semibold text-ink-2 underline underline-offset-2 hover:text-ink">
                    학생 앱
                  </Link>
                  {" · "}
                  <Link href="/ops" className="font-semibold text-ink-2 underline underline-offset-2 hover:text-ink">
                    AI 분석
                  </Link>
                  {info && !shared && <span className="block text-[12.5px]">이 브라우저 안에서만 주문이 오가는 한 기기 체험이에요.</span>}
                </p>
              </div>
            </div>
            <GlancePanel world={world} q={q} />
          </section>

          <section className="border-t border-line pt-8" aria-labelledby="journey-h">
            <h2 id="journey-h" className="sr-only">
              이렇게 써요
            </h2>
            <ol className="grid gap-6 sm:grid-cols-3 sm:gap-8">
              {JOURNEY.map(([title, body], i) => (
                <li key={title}>
                  <p className="t-micro num font-semibold text-blue-ink">{String(i + 1).padStart(2, "0")}</p>
                  <p className="t-row mt-1 font-semibold">{title}</p>
                  <p className="t-sub mt-0.5 text-ink-2">{body}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-10 pb-8" aria-label="실제와 시뮬레이션">
            <dl className="t-sub flex flex-wrap items-center gap-x-5 gap-y-2">
              {HONESTY.map(([k, v]) => (
                <div key={k} className="flex gap-1.5">
                  <dt className="font-semibold text-ink">{k}</dt>
                  <dd className="text-ink-2">{v}</dd>
                </div>
              ))}
              <div>
                <dt className="sr-only">자세히</dt>
                <dd>
                  <Link href="/data" className="font-medium text-ink-2 underline decoration-line-2 underline-offset-[3px] hover:text-ink">
                    데이터 근거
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
