"use client";
import Link from "next/link";
import { useState } from "react";
import { formatClock } from "@/core/world";
import { formatHms } from "@/core/film";
import { SCENARIOS } from "@/core/sim/simulator";
import { filmExit, filmPause, filmPlay, filmReset, useFilm } from "@/client/film";
import { Sheet } from "../Sheet";
import { useStudent } from "./StudentProvider";
import { useVisionLinked } from "@/client/vision";

/**
 * The one place that says "simulation" — a small chip that opens what is real and what is not.
 * In film mode (촬영 고정) it shows the pinned time with seconds and a "고정"/"촬영" tag, and its sheet
 * holds pause / play / back-to-start / leave, so a recording never looks like live data by accident.
 */
export function ClockChip() {
  const { world } = useStudent();
  const film = useFilm();
  const [open, setOpen] = useState(false);
  const pinned = world?.clock.film;
  const time = world ? (pinned ? formatHms(world.clock.tSec) : formatClock(world.clock.tSec)) : "–:–";
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12.5px] font-semibold text-ink-2 shadow-[0_1px_4px_rgba(16,24,40,.12)]"
        aria-haspopup="dialog"
        aria-label={`시뮬레이션 데이터, ${time} 기준${pinned ? (pinned === "paused" ? ", 촬영 고정 멈춤" : ", 촬영 고정 재생 중") : ""}. 데이터 안내 보기`}
        data-testid="clock-chip"
      >
        <span className={`size-1.5 rounded-full ${pinned ? "bg-blue" : "bg-normal-dot"}`} aria-hidden />
        시뮬레이션 <span className="num font-medium text-ink-3">{time}</span>
        {pinned && <span className="rounded bg-ice px-1 text-[11px] leading-4 font-bold text-blue-ink">{pinned === "paused" ? "고정" : "촬영"}</span>}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={film ? "촬영 고정 중인 시뮬레이션이에요" : "시뮬레이션 데이터예요"}>
        {film && (
          <div className="mb-4 rounded-[var(--radius-tile)] bg-ice px-4 py-3">
            <p className="t-sub text-blue-ink">
              {SCENARIOS[film.scenario].name} · {film.dateKey} · {world ? formatHms(world.clock.tSec) : ""} {pinned === "paused" ? "멈춤" : "재생 중"}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button onClick={pinned === "paused" ? filmPlay : filmPause} className="h-10 rounded-[var(--radius-tile)] bg-white px-3 text-[14px] font-semibold">
                {pinned === "paused" ? "재생" : "일시정지"}
              </button>
              <button onClick={filmReset} className="h-10 rounded-[var(--radius-tile)] bg-white px-3 text-[14px] font-semibold">
                시작 시각으로
              </button>
              <button
                onClick={() => {
                  filmExit();
                  stripFilmParams();
                  setOpen(false);
                }}
                className="h-10 rounded-[var(--radius-tile)] bg-white px-3 text-[14px] font-semibold text-very"
              >
                고정 해제
              </button>
              <Link href="/film" className="flex h-10 items-center rounded-[var(--radius-tile)] px-2 text-[14px] font-semibold text-blue-ink underline underline-offset-2" onClick={() => setOpen(false)}>
                촬영 설정
              </Link>
            </div>
          </div>
        )}
        <DataSources />
        <Link href="/app/about" className="mt-5 block rounded-[var(--radius-tile)] bg-floor py-3.5 text-center text-[15px] font-semibold text-ink" onClick={() => setOpen(false)}>
          데이터 안내
        </Link>
      </Sheet>
    </>
  );
}

/** After leaving film mode, drop film settings from the address so a refresh does not turn it back on. */
function stripFilmParams() {
  try {
    const q = new URLSearchParams(location.search);
    for (const k of ["t", "date", "play", "film"]) q.delete(k);
    const s = q.toString();
    history.replaceState(history.state, "", location.pathname + (s ? `?${s}` : ""));
  } catch {
    /* ignore */
  }
}

export function DataSources() {
  const { info } = useStudent();
  const linked = useVisionLinked();
  const rows: [string, string][] = [
    ["대기열·좌석", linked ? "왼쪽 키오스크 3대와 중앙 칸막이석 24개 중 4개는 테스트 영상의 사전 분석값, 나머지와 시간대별 추이는 시뮬레이션" : "시뮬레이션"],
    ["예상 시간", "예측 모델 (시뮬레이션 기록으로 학습)"],
    ["메뉴·가격", "2026년 11월 현장 키오스크 기준, 판매 여부는 실시간 아님"],
    ["주문·번호", info?.kind === "server" ? "모의 키오스크 주문 (시연 서버)" : "모의 키오스크 주문 (이 기기 안에서만)"],
  ];
  return (
    <dl className="divide-y divide-line">
      {rows.map(([k, v]) => (
        <div key={k} className="flex gap-4 py-3">
          <dt className="t-sub w-20 shrink-0 text-ink-3">{k}</dt>
          <dd className="t-body">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
