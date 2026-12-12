"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { createPortal } from "react-dom";
import type { KioskView, ZoneView } from "@/core/world";

// three.js is only downloaded when someone opens the preview
const CommonsVR = dynamic(() => import("./CommonsVR"), { ssr: false });

/**
 * Secondary entry to the 360° look-around ("식당 둘러보기"). It is a concept model, not a photo, so it
 * sits below the decision info as a plain row, never over the map or the key numbers.
 */
export function VRButton(props: { kiosks: KioskView[]; zones: ZoneView[]; tSec: number; highlightBrands?: string[]; highlightLabels?: Record<string, string>; className?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const { className, compact, ...vr } = props;
  if (compact)
    return (
      <>
        <button onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label="식당 둘러보기 360° (개념 모델, 실제 사진 아님)" className={className}>
          <span className="text-[11px] font-bold tracking-[-0.02em]" aria-hidden>
            360°
          </span>
        </button>
        {open && createPortal(<CommonsVR {...vr} onClose={() => setOpen(false)} />, document.body)}
      </>
    );
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={className ?? "flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-tile)] px-1 py-2 text-left active:bg-floor"}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-floor text-ink-2" aria-hidden>
          <svg viewBox="0 0 20 20" className="size-[18px]">
            <path d="M3 8.5C3 6.6 6.1 5 10 5s7 1.6 7 3.5v3C17 13.4 13.9 15 10 15S3 13.4 3 11.5z" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M12.5 15.2 10.8 13.6l1.7-1.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="t-row block font-semibold">식당 둘러보기</span>
          <span className="t-sub block text-ink-3">360° 개념 모델 · 실제 사진이 아니에요</span>
        </span>
        <svg viewBox="0 0 12 12" className="size-3 shrink-0 text-ink-4" aria-hidden>
          <path d="M4.5 2.5 8 6l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {/* portal: the map sits in its own stacking context, the viewer must cover the whole app */}
      {open && createPortal(<CommonsVR {...vr} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}
