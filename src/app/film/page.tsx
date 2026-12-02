"use client";
/**
 * 촬영 설정 — pin the simulated cafeteria for video recording (film mode, src/core/film.ts).
 * Only the restaurant simulation is pinned; orders, QR, calls and undo keep real time.
 */
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { FILM_PRESETS, filmQuery, filmTime, formatHms, parseTimeOfDay, isValidDateKey, type FilmSpec } from "@/core/film";
import { SCENARIOS, type ScenarioId } from "@/core/sim/simulator";
import { getEngine, worldAt } from "@/core/world";
import { ZONES } from "@/core/layout";
import { applyFilm, filmExit, filmPause, filmPlay, filmReset, filmWarnings, syncFilmFromUrl, useFilm } from "@/client/film";
import { useNow } from "@/client/hooks";
import { Wordmark } from "@/components/brand/Logo";
import { minuteRange } from "@/lib/format";

const SCREENS = [
  { path: "/app", label: "학생 앱" },
  { path: "/demo/split", label: "한 화면 체험 (4개 화면)" },
  { path: "/kiosk", label: "키오스크" },
  { path: "/monitor", label: "호출 모니터" },
];

const single = new Set(ZONES.filter((z) => z.seatsPerTable === 1).map((z) => z.id));

function summarize(spec: FilmSpec) {
  try {
    const w = worldAt(getEngine(spec.dateKey, spec.scenario), { dateKey: spec.dateKey, tSec: spec.startSec, realTime: false });
    const obs = w.zones.filter((z) => z.observed);
    const longest = [...w.kiosks].sort((a, b) => b.people - a.people)[0];
    return {
      people: w.overall.linePeople,
      longest: `${longest.label} 대기 ${longest.people}명${longest.inService ? " + 주문 중 1명" : ""}`,
      fastest: minuteRange(w.overall.fastestP20, w.overall.fastestP80),
      quad: obs.filter((z) => !single.has(z.id)).reduce((s, z) => s + z.apparentlyEmpty, 0),
      solo: obs.filter((z) => single.has(z.id)).reduce((s, z) => s + z.apparentlyEmpty, 0),
      unsure: obs.reduce((s, z) => s + z.uncertain, 0),
    };
  } catch {
    return null;
  }
}

export default function FilmPage() {
  const film = useFilm();
  const now = useNow(1000);
  const [origin, setOrigin] = useState("");
  const [warn, setWarn] = useState<string[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [form, setForm] = useState<FilmSpec>(FILM_PRESETS[0].spec);
  const [dateText, setDateText] = useState(FILM_PRESETS[0].spec.dateKey);
  const [timeText, setTimeText] = useState(formatHms(FILM_PRESETS[0].spec.startSec).padStart(8, "0"));

  useEffect(() => {
    setOrigin(location.origin);
    syncFilmFromUrl();
    setWarn(filmWarnings());
  }, []);
  // the form starts from the running film, if any
  useEffect(() => {
    if (!film) return;
    setForm({ scenario: film.scenario, dateKey: film.dateKey, startSec: film.startSec, playing: film.playing });
    setDateText(film.dateKey);
    setTimeText(formatHms(film.startSec).padStart(8, "0"));
    // only when a different film is started
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [film?.scenario, film?.dateKey, film?.startSec, film?.playing]);

  const t = parseTimeOfDay(timeText);
  const dateOk = isValidDateKey(dateText);
  const formSpec: FilmSpec | null = t !== null && dateOk ? { ...form, dateKey: dateText, startSec: t } : null;
  const preview = useMemo(() => (formSpec ? summarize(formSpec) : null), [formSpec?.scenario, formSpec?.dateKey, formSpec?.startSec]); // eslint-disable-line react-hooks/exhaustive-deps

  const running = film ? { ...film } : null;
  const simT = film ? filmTime(film, now) : null;
  const paused = !film || film.anchorMs === null;

  const copy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied(null);
    }
  };

  return (
    <main className="mx-auto max-w-[720px] px-5 pt-6 pb-16">
      <header className="flex items-center justify-between">
        <Link href="/" aria-label="FLOWEAT 처음 화면">
          <Wordmark size={18} />
        </Link>
        <Link href="/" className="t-sub font-medium text-ink-2 underline underline-offset-2">
          체험 홈
        </Link>
      </header>
      <h1 className="t-title mt-6">촬영 설정</h1>
      <p className="t-body mt-1 text-ink-2">
        식당 혼잡 <b>시뮬레이션</b>만 원하는 상황·날짜·시각에 고정해요. 같은 설정이면 다른 날 열어도 같은 장면이 나와요. 주문·QR·호출·되돌리기는 실제 시간 그대로 동작해요.
      </p>

      {warn.length > 0 && (
        <div role="alert" className="mt-4 rounded-[var(--radius-tile)] bg-normal-bg px-4 py-3 text-[14px] text-normal">
          <p className="font-semibold">주소의 촬영 설정 일부를 바꿔 적용했어요</p>
          <ul className="mt-1 list-disc pl-5">
            {warn.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* current state */}
      <section aria-labelledby="film-now" className="mt-6 rounded-[var(--radius-card)] bg-floor p-4">
        <h2 id="film-now" className="t-sub font-semibold text-ink-3">
          지금 이 브라우저
        </h2>
        {running && simT !== null ? (
          <>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <span className="num text-[28px] leading-9 font-bold tracking-[-0.02em]" data-testid="film-time">
                {formatHms(simT)}
              </span>
              <span className={`t-sub font-semibold ${paused ? "text-ink-2" : "text-blue-ink"}`}>{paused ? "멈춤" : "재생 중"}</span>
            </p>
            <p className="t-sub text-ink-2">
              {SCENARIOS[running.scenario].name} · 시뮬레이션 날짜 {running.dateKey} · 시작 {formatHms(running.startSec)}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {paused ? (
                <button onClick={filmPlay} className="h-11 rounded-[var(--radius-tile)] bg-ink px-4 text-[15px] font-semibold text-white">
                  재생
                </button>
              ) : (
                <button onClick={filmPause} className="h-11 rounded-[var(--radius-tile)] bg-ink px-4 text-[15px] font-semibold text-white">
                  일시정지
                </button>
              )}
              <button onClick={filmReset} className="h-11 rounded-[var(--radius-tile)] bg-white px-4 text-[15px] font-semibold text-ink ring-1 ring-line-2">
                시작 시각으로
              </button>
              <button
                onClick={() => {
                  filmExit();
                  setWarn([]);
                  history.replaceState(null, "", location.pathname);
                }}
                className="h-11 rounded-[var(--radius-tile)] bg-white px-4 text-[15px] font-semibold text-very ring-1 ring-line-2"
              >
                촬영 고정 해제
              </button>
            </div>
          </>
        ) : (
          <p className="t-body mt-1 text-ink-2">촬영 고정이 꺼져 있어요. 기본 시연은 그날 가장 붐비는 45분을 반복해요.</p>
        )}
      </section>

      {/* presets */}
      <section aria-labelledby="film-presets" className="mt-8">
        <h2 id="film-presets" className="t-head">
          추천 장면
        </h2>
        <p className="t-sub text-ink-3">기존 시뮬레이션을 날짜·시각별로 훑어서 찾은 장면이에요. 숫자를 따로 고치지 않았어요.</p>
        <ul className="mt-3 space-y-2">
          {FILM_PRESETS.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 rounded-[var(--radius-tile)] px-4 py-3 ring-1 ring-line">
              <span className="min-w-0">
                <span className="t-row block font-semibold">{p.label}</span>
                <span className="t-sub block text-ink-3">
                  {SCENARIOS[p.spec.scenario].name} · {p.spec.dateKey} · {formatHms(p.spec.startSec)} — {p.note}
                </span>
              </span>
              <button onClick={() => applyFilm(p.spec)} className="h-10 shrink-0 rounded-[var(--radius-tile)] bg-blue px-4 text-[14px] font-semibold text-white">
                적용
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* custom */}
      <section aria-labelledby="film-custom" className="mt-8">
        <h2 id="film-custom" className="t-head">
          직접 고르기
        </h2>
        <fieldset className="mt-3">
          <legend className="t-sub font-semibold text-ink-2">상황</legend>
          <div className="mt-1.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label="상황">
            {(Object.keys(SCENARIOS) as ScenarioId[]).map((id) => (
              <button
                key={id}
                role="radio"
                aria-checked={form.scenario === id}
                onClick={() => setForm({ ...form, scenario: id })}
                className={`h-10 rounded-full px-4 text-[14px] font-semibold ${form.scenario === id ? "bg-ink text-white" : "bg-floor text-ink-2"}`}
              >
                {SCENARIOS[id].name}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="block">
            <span className="t-sub font-semibold text-ink-2">시뮬레이션 날짜</span>
            <input type="date" value={dateText} onChange={(e) => setDateText(e.target.value)} className="mt-1.5 h-11 w-full rounded-[var(--radius-tile)] bg-floor px-3 text-[15px]" />
            {!dateOk && <span className="t-micro mt-1 block text-very">날짜를 확인해 주세요</span>}
          </label>
          <label className="block">
            <span className="t-sub font-semibold text-ink-2">시각 (초까지)</span>
            <input type="time" step={1} min="10:50:00" max="14:10:00" value={timeText} onChange={(e) => setTimeText(e.target.value)} className="mt-1.5 h-11 w-full rounded-[var(--radius-tile)] bg-floor px-3 text-[15px]" />
            {t === null && <span className="t-micro mt-1 block text-very">10:50:00–14:10:00 사이로 골라 주세요</span>}
          </label>
        </div>
        <label className="mt-3 flex items-center gap-2 text-[15px]">
          <input type="checkbox" checked={form.playing} onChange={(e) => setForm({ ...form, playing: e.target.checked })} className="size-5" />
          열자마자 시간이 흐르게 (끄면 그 시각에 멈춤)
        </label>
        {preview && (
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 rounded-[var(--radius-tile)] bg-floor px-4 py-3 text-[14px] sm:grid-cols-3" aria-label="이 설정의 식당 상황 미리보기">
            <div>
              <dt className="t-micro text-ink-3">줄 합계</dt>
              <dd className="num font-semibold">{preview.people}명</dd>
            </div>
            <div>
              <dt className="t-micro text-ink-3">가장 긴 줄</dt>
              <dd className="font-semibold">{preview.longest}</dd>
            </div>
            <div>
              <dt className="t-micro text-ink-3">가장 빠른 줄 예상 대기</dt>
              <dd className="num font-semibold">{preview.fastest}</dd>
            </div>
            <div>
              <dt className="t-micro text-ink-3">비어 보이는 4인 테이블</dt>
              <dd className="num font-semibold">{preview.quad}개</dd>
            </div>
            <div>
              <dt className="t-micro text-ink-3">비어 보이는 1인석</dt>
              <dd className="num font-semibold">{preview.solo}석</dd>
            </div>
            <div>
              <dt className="t-micro text-ink-3">확인 어려움 (빈자리로 안 셈)</dt>
              <dd className="num font-semibold">{preview.unsure}곳</dd>
            </div>
          </dl>
        )}
        <button
          disabled={!formSpec}
          onClick={() => formSpec && applyFilm(formSpec)}
          className="mt-4 h-12 w-full rounded-[var(--radius-tile)] bg-blue text-[16px] font-semibold text-white disabled:opacity-40"
        >
          이 설정으로 고정
        </button>
      </section>

      {/* URLs */}
      {running && (
        <section aria-labelledby="film-urls" className="mt-8">
          <h2 id="film-urls" className="t-head">
            촬영 URL
          </h2>
          <p className="t-sub text-ink-3">주소를 열면 이 설정이 적용돼요. 새로고침하면 시작 시각으로 돌아가요.</p>
          <ul className="mt-3 divide-y divide-line">
            {SCREENS.map((s) => {
              const url = `${origin}${s.path}?${filmQuery(running)}`;
              return (
                <li key={s.path} className="flex items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="t-row block font-semibold">{s.label}</span>
                    <span className="t-micro block break-all text-ink-3">{url}</span>
                  </span>
                  <button onClick={() => copy(url, s.path)} className="h-10 shrink-0 rounded-[var(--radius-tile)] bg-floor px-3 text-[14px] font-semibold">
                    {copied === s.path ? "복사됨" : "복사"}
                  </button>
                  <a href={url} target="_blank" rel="noreferrer" className="flex h-10 shrink-0 items-center rounded-[var(--radius-tile)] bg-floor px-3 text-[14px] font-semibold">
                    열기
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="film-order" className="mt-8">
        <h2 id="film-order" className="t-head">
          주문 시연 순서
        </h2>
        <ol className="t-body mt-2 list-decimal space-y-1 pl-5 text-ink-2">
          <li>학생 앱 첫 화면에서 대기·좌석·매장 준비시간을 보여 줘요.</li>
          <li>키오스크에서 두 매장을 주문하고 번호표 QR을 학생 앱에 연결해요.</li>
          <li>호출기에서 한 매장 번호만 호출 → 학생 앱 상단 주문 패스가 ‘준비 완료’로 바뀌어요.</li>
          <li>호출 취소(10초 안) → 학생 앱에 ‘호출이 취소됐어요’ → 다시 호출.</li>
        </ol>
        <p className="t-sub mt-2 text-ink-3">주문 번호·QR 만료·호출·호출 취소는 촬영 고정과 상관없이 실제 시간으로 계산돼요.</p>
      </section>
    </main>
  );
}
