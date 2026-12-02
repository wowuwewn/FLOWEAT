// FLOWEAT V5 contest cut — style-frame helpers (Agent C, motion art direction).
// Loaded after ../../char.js and ../../op.js, so it reuses kid(), HERO5, FRIEND5, pal(), cafeteria(), QL, QR,
// box(), txt(), C (= V5C), E5, clamp5, lerp5, r2. Everything is plain SVG strings so each helper can be pasted
// into film5.js (front svg #fg) unchanged. Real captures are referenced, never redrawn.
/* global kid, HERO5, FRIEND5, pal, cafeteria, QL, QR, box, C, E5, clamp5, lerp5, r2 */
const SF_CAP = window.CAP_DIR || 'file:///tmp/claude-0/cap/';
const SF_F = 'font-family="Pretendard Variable, Pretendard, sans-serif"';
const sfEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** type: x,y baseline. o: w(weight) fill anchor ls op */
function T(x, y, s, size, o = {}) {
  return `<text x="${r2(x)}" y="${r2(y)}" ${SF_F} font-size="${size}" font-weight="${o.w ?? 800}" fill="${o.fill ?? C.ink}" text-anchor="${o.anchor ?? 'start'}" letter-spacing="${o.ls ?? -0.02 * size}" opacity="${r2(o.op ?? 1)}">${sfEsc(s)}</text>`;
}

/** shared <defs>: soft shadow + background blur (depth of field for the far layer) */
const SF_DEFS = `<defs>
<filter id="sh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#141b2d" flood-opacity=".18"/></filter>
<filter id="shS" x="-10%" y="-10%" width="120%" height="140%"><feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#141b2d" flood-opacity=".16"/></filter>
<filter id="bgBlur" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="3.2"/></filter>
</defs>`;

/**
 * Real screenshot crop as pure SVG (same contract as film5.js panel(): focus in capture CSS px → rect on screen).
 * cap: {w,h} CSS size of the capture (phone 390×844, video 784×441, kiosk 900×1300). Returns {svg, map(x,y), k}.
 */
let sfClipN = 0;
function uiCrop(href, cap, focus, rect, o = {}) {
  const [fx, fy, fw, fh] = focus, [X, Y, W, H] = rect;
  const k = Math.max(W / fw, H / fh);           // slice: fill the rect
  const ox = X + W / 2 - (fx + fw / 2) * k, oy = Y + H / 2 - (fy + fh / 2) * k;
  const id = 'cp' + (++sfClipN), rad = o.r ?? 22;
  const svg = `<g ${o.shadow === false ? '' : 'filter="url(#sh)"'}><rect x="${X}" y="${Y}" width="${W}" height="${H}" rx="${rad}" fill="#fff"/></g>
<clipPath id="${id}"><rect x="${X}" y="${Y}" width="${W}" height="${H}" rx="${rad}"/></clipPath>
<g clip-path="url(#${id})"><image href="${href}" x="${r2(ox)}" y="${r2(oy)}" width="${r2(cap.w * k)}" height="${r2(cap.h * k)}" preserveAspectRatio="none"/></g>`;
  return { svg, k, map: (x, y) => [ox + x * k, oy + y * k] };
}

/** highlight a capture rect (CSS px) through a crop's map — solid = chosen, dashed grey = not chosen */
function uiHL(crop, [x, y, w, h], o = {}) {
  const [a, b] = crop.map(x, y), pad = o.pad ?? 6, col = o.color ?? C.blue;
  return `<rect x="${r2(a - pad)}" y="${r2(b - pad)}" width="${r2(w * crop.k + 2 * pad)}" height="${r2(h * crop.k + 2 * pad)}" rx="${o.r ?? 20}" fill="none" stroke="${col}" stroke-width="${o.bw ?? 6}" ${o.dash ? 'stroke-dasharray="14 10"' : ''} opacity="${r2(o.a ?? 1)}"/>`;
}

/**
 * Source label (spec §e): one line, 24 px / weight 650, ink2 at 80 %, small 10 px brand dot.
 * Sits 14 px outside the object's bottom-left edge (or top-left when the object bleeds off the bottom).
 * plate: true on busy backgrounds (video) → white plate 88 %.
 */
function srcLabel(x, y, kind, detail, o = {}) {
  const size = o.size ?? 24;
  const a = o.a ?? 1;
  let g = '';
  const wEst = (kind.length + (detail ? detail.length + 3 : 0)) * size * 0.92 + 40;
  if (o.plate) g += `<rect x="${x - 14}" y="${y - size - 10}" width="${r2(wEst)}" height="${size + 22}" rx="${(size + 22) / 2}" fill="#fff" opacity=".88"/>`;
  g += `<circle cx="${x + 5}" cy="${r2(y - size * 0.34)}" r="5" fill="${o.dot ?? C.blue}"/>`;
  g += `<text x="${x + 20}" y="${y}" ${SF_F} font-size="${size}" font-weight="650" fill="#3b4459" letter-spacing="-0.3">${sfEsc(kind)}${detail ? `<tspan fill="#5b6478" font-weight="500"> · ${sfEsc(detail)}</tspan>` : ''}</text>`;
  return `<g opacity="${r2(a)}">${g}</g>`;
}

/** viewfinder brackets (reuse of film5 brackets(), thicker + tab). r = [x,y,w,h] */
function viewfinder(r, a = 1, col = C.blue, tab = '') {
  const [x, y, w, h] = r, L = Math.min(64, w / 4, h / 4);
  let g = `<path d="M${x} ${y + L}V${y}H${x + L} M${x + w - L} ${y}H${x + w}V${y + L} M${x + w} ${y + h - L}V${y + h}H${x + w - L} M${x + L} ${y + h}H${x}V${y + h - L}" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (tab) g += `<g transform="translate(${x + L + 18},${y - 26})"><rect x="0" y="0" width="${tab.length * 27 + 76}" height="52" rx="26" fill="${col}"/>${camIcon(30, 26, '#fff')}${T(58, 36, tab, 26, { fill: '#fff', w: 800 })}</g>`;
  return `<g opacity="${r2(a)}">${g}</g>`;
}
const camIcon = (cx, cy, col) => `<g transform="translate(${cx},${cy})"><rect x="-14" y="-9" width="22" height="18" rx="5" fill="${col}"/><path d="M8 -4 L15 -8 V8 L8 4Z" fill="${col}"/></g>`;

/** speech bubble with a tail toward (tx,ty) */
function bubble(x, y, w, h, tx, ty, line1, line2, col = C.blue) {
  const bx = clamp5(tx, x + 40, x + w - 80);
  return `<g filter="url(#shS)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2.4}" fill="${col}"/><path d="M${bx} ${y + h - 2} L${tx} ${ty} L${bx + 56} ${y + h - 2}Z" fill="${col}"/></g>${T(x + 44, y + (line2 ? 66 : h / 2 + 18), line1, 50, { fill: '#fff', w: 900 })}${line2 ? T(x + 46, y + 112, line2, 30, { fill: '#dfe6ff', w: 700 }) : ''}`;
}

/** count pill like the inference labels (colour of the line in the test video) */
const pill = (x, y, s, label, col, sc = 1, a = 1) => `<g transform="translate(${r2(x)},${r2(y)}) scale(${r2(sc)})" opacity="${r2(a)}"><rect x="${-label.length * s * 0.5 - 24}" y="${-s * 0.95}" width="${label.length * s + 48}" height="${s * 1.9}" rx="${s * 0.95}" fill="${col}"/>${T(0, s * 0.36, label, s, { anchor: 'middle', fill: '#fff', w: 900 })}</g>`;

/** dashed travel path (quadratic) with arrow dot at the head */
const travel = (x0, y0, cx, cy, x1, y1, col = C.blue, a = 1) => `<path d="M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}" stroke="${col}" stroke-width="5" stroke-dasharray="4 14" stroke-linecap="round" fill="none" opacity="${r2(a)}"/>`;

window.SF_READY = () => document.fonts.ready.then(() => Promise.all([...document.querySelectorAll('image')].map((im) => new Promise((res) => {
  const i = new Image(); i.onload = res; i.onerror = res; i.src = im.getAttribute('href');
})))).then(() => new Promise((r) => setTimeout(r, 300)));
