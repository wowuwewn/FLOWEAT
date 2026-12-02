/**
 * How a kiosk line is drawn when there is not room for everyone: the people waiting are drawn up to
 * `maxDrawn`, the rest become an explicit "+N". The person at the kiosk (ordering) is never counted as
 * waiting. The input count is shown as is — it is never rounded up or capped for display.
 */
export interface LineGlyph {
  /** someone is using the kiosk right now (drawn separately, not part of `waiting`) */
  ordering: boolean;
  waiting: number;
  drawn: number;
  /** people waiting who are not drawn; shown as "+N" */
  overflow: number;
}

/** list rows: 8 dots, then "+N" */
export const LIST_MAX_DOTS = 8;
/** map / 3D: the same number of standing figures as list dots (so "+N" matches everywhere), then a "+N" marker */
export const MAP_MAX_FIGURES = LIST_MAX_DOTS;

export function lineGlyph(waiting: number, ordering: boolean, maxDrawn: number): LineGlyph {
  const w = Number.isFinite(waiting) && waiting > 0 ? Math.floor(waiting) : 0;
  const drawn = Math.min(w, Math.max(0, Math.floor(maxDrawn)));
  return { ordering, waiting: w, drawn, overflow: w - drawn };
}

/** Spoken/label form, e.g. "대기 12명 · 주문 중 1명". */
export function lineLabel(g: LineGlyph): string {
  return `대기 ${g.waiting}명${g.ordering ? " · 주문 중 1명" : ""}`;
}
