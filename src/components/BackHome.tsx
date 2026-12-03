"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * A plain "back to the start" control for pages a judge reaches from the landing page.
 * Hidden inside the guided demo's frames, where it would load the landing page into a pane.
 */
export function BackHome({ label = "처음 화면", iconOnly = false, tone = "light", className = "" }: { label?: string; iconOnly?: boolean; tone?: "light" | "dark"; className?: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => setShow(window.top === window.self), []);
  if (!show) return null;
  const color = tone === "dark" ? "text-white/85 hover:bg-white/10" : "text-ink-2 hover:bg-floor";
  return (
    <Link
      href="/"
      aria-label={`${label}으로`}
      className={`inline-flex shrink-0 items-center rounded-full ${iconOnly ? "size-9 justify-center" : "h-9 gap-0.5 pr-3 pl-1.5 text-[14px] font-semibold"} ${color} ${className}`}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
        <path d="M12.5 4.5 7 10l5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {!iconOnly && <span>{label}</span>}
    </Link>
  );
}
