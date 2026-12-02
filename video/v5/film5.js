// FLOWEAT V5 — full 75 s film. 0–13.44 s is the approved opening v3 (op.js); this file continues to 75 s.
// Grid: 125 BPM (beat 0.48 s, bar 1.92 s), music bed from music/edit935.py.
// Real captures (app, kiosk, staff pager, vision replays) are the V4-verified ones; numbers are never redrawn,
// only framed (card crops), highlighted and labelled. Type, camera and transitions 30 fps; characters 12 fps.
/* global kid, V5C, HERO5, FRIEND5, pal, E5, clamp5, lerp5, prog5, BEAT, BAR, Q12, r2, C, txt, box, blinkAt,
   cafeteria, QL, QR, TB, token, tableArt, lerpCol, slam */
const CAP = window.CAP_DIR || 'file:///tmp/claude-0/cap/';
const pad3 = (n) => String(n).padStart(3, '0');
const opRender = window.renderAt;
const T = {
  logo: 13.44, kcard: 15.36, seats: 21.12, zones: 26.88,
  qex: 32.64, qsep: 36.48, qreal: 37.44, tex: 42.24, tsep: 46.08, treal: 47.04,
  arrive: 51.84, kiosk: 53.76, qr: 57.60, chat: 61.44, call: 63.36, buzz: 64.32, ready: 64.80, end: 69.12, lock: 72.96,
};
const pulse = (t, off = 0) => Math.exp(-(((t - off) / BEAT) % 1 + 1) % 1 * 6);   // sharp on every beat, decays
const drift = (t, a = 6) => Math.sin(2 * Math.PI * t / (2 * BAR)) * a;                 // slow float, never static
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ------------------------------------------------------------------ DOM layers: back svg (#s) · app panels (#app) · front svg (#fg) · chips (#ui)
const appLayer = document.getElementById('app');
const fgSvg = document.getElementById('fg');
const ui = document.getElementById('ui');
const panels = {};
const pending = [];
function getPanel(id) {
  if (panels[id]) return panels[id];
  const el = document.createElement('div');
  el.className = 'panel';
  el.innerHTML = '<div class="bezel"></div><img class="scr" decoding="sync"><div class="ov"></div>';
  appLayer.appendChild(el);
  panels[id] = { el, img: el.querySelector('img'), ov: el.querySelector('.ov'), bezel: el.querySelector('.bezel'), src: null };
  return panels[id];
}
/** real screenshot panel: focus [x,y,w,h] in capture CSS px is fitted into rect [X,Y,W,H] on screen */
function panel(id, o) {
  const P = getPanel(id);
  const [fx0, fy0, fw, fh] = o.focus;
  const [X, Y, W, H] = o.rect;
  const k = Math.min(W / fw, H / fh);
  const tx = X + W / 2 - (fx0 + fw / 2) * k;
  const ty = Y + H / 2 - (fy0 + fh / 2) * k;
  P.k = k; P.tx = tx; P.ty = ty; P.used = true;
  const el = P.el;
  el.style.width = o.w + 'px';
  el.style.height = o.h + 'px';
  el.style.transform = `translate(${tx}px,${ty}px) scale(${k})${o.rot ? ` rotate(${o.rot}deg)` : ''}`;
  el.style.opacity = o.alpha ?? 1;
  el.style.display = 'block';
  el.style.zIndex = o.z ?? 1;
  const kind = o.frame || 'phone';
  const b = P.bezel;
  if (kind === 'phone') { b.style.cssText = 'inset:-12px;border-radius:58px;background:#141b2d;box-shadow:0 30px 80px rgba(20,27,45,.28)'; P.img.style.borderRadius = '46px'; }
  else if (kind === 'kiosk') { b.style.cssText = 'inset:-26px;border-radius:34px;background:#fbfbfc;box-shadow:0 30px 80px rgba(20,27,45,.2)'; P.img.style.borderRadius = '10px'; }
  else if (kind === 'card') { b.style.cssText = `inset:0;border-radius:${o.radius ?? 18}px;background:#fff;box-shadow:0 24px 70px rgba(20,27,45,.18)`; P.img.style.borderRadius = (o.radius ?? 18) + 'px'; }
  else if (kind === 'tablet') { b.style.cssText = 'inset:-18px;border-radius:40px;background:#141b2d;box-shadow:0 30px 80px rgba(20,27,45,.24)'; P.img.style.borderRadius = '14px'; }
  el.style.clipPath = o.clip ? `inset(${fy0}px ${o.w - fx0 - fw}px ${o.h - fy0 - fh}px ${fx0}px round ${(o.clipR ?? 22) / k}px)` : 'none';
  el.style.filter = o.clip ? 'drop-shadow(0 22px 44px rgba(20,27,45,.2))' : 'none';
  if (P.src !== o.src) { P.src = o.src; P.img.src = o.src; pending.push(P.img); }
  P.ov.innerHTML = (o.ov || []).map((v) => overlayHTML(v, k)).join('');
  return P;
}
const toScreen = (P, x, y) => [P.tx + x * P.k, P.ty + y * P.k];
function overlayHTML(v, k) {
  const a = v.a ?? 1;
  if (v.type === 'hl') {
    const bw = (v.bw ?? 6) / k, pad = (v.pad ?? 6) / k, col = v.color || C.blue;
    return `<div style="position:absolute;left:${v.x - pad}px;top:${v.y - pad}px;width:${v.w + 2 * pad}px;height:${v.h + 2 * pad}px;border:${bw}px ${v.dash ? 'dashed' : 'solid'} ${col};border-radius:${(v.r ?? 14) + pad}px;opacity:${a};box-shadow:0 0 0 ${10 / k}px ${col}26"></div>`;
  }
  if (v.type === 'tap') {
    const p = clamp5(v.p), r = (18 + p * 44) / k;
    return `<div style="position:absolute;left:${v.x - r}px;top:${v.y - r}px;width:${2 * r}px;height:${2 * r}px;border-radius:50%;background:${C.blue};opacity:${r2((1 - p) * 0.45)}"></div><div style="position:absolute;left:${v.x - 15 / k}px;top:${v.y - 15 / k}px;width:${30 / k}px;height:${30 / k}px;border-radius:50%;background:#fff;border:${4 / k}px solid ${C.blue};opacity:${r2(clamp5(1.6 - p * 1.6))}"></div>`;
  }
  if (v.type === 'scan') return `<div style="position:absolute;left:${v.x}px;top:${v.y + v.h * v.p}px;width:${v.w}px;height:${5 / k}px;background:${C.blue};box-shadow:0 0 ${20 / k}px ${C.blue};opacity:${a}"></div>`;
  return '';
}
const PHONE = { w: 390, h: 844, frame: 'phone' }, KIOSK = { w: 900, h: 1300, frame: 'kiosk' }, STAFF = { w: 1180, h: 820, frame: 'tablet' };
const VID = { w: 784, h: 441, frame: 'card', radius: 8 }, SIGQ = { w: 360, h: 343, frame: 'card', radius: 10 }, SIGT = { w: 360, h: 298, frame: 'card', radius: 10 };
const FULL = [-26, -26, 442, 896];
const keys = (t, ks, e = E5.inOut) => {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) {
    const [t0, v0] = ks[i - 1], [t1, v1] = ks[i], k = e(clamp5((t - t0) / (t1 - t0)));
    return Array.isArray(v0) ? v0.map((v, j) => lerp5(v, v1[j], k)) : lerp5(v0, v1, k);
  }
  return ks[ks.length - 1][1];
};
const seq = (dir, t, t0, t1, n) => `${CAP}${dir}/${pad3(Math.round(clamp5((t - t0) / (t1 - t0)) * (n - 1)))}.png`;

// ------------------------------------------------------------------ V5 type helpers (front svg)
const F5 = 'font-family="Pretendard Variable, Pretendard, sans-serif"';
function T5(x, y, s, size, o = {}) {
  return `<text x="${r2(x)}" y="${r2(y)}" ${F5} font-size="${size}" font-weight="${o.w ?? 800}" fill="${o.fill ?? C.ink}" text-anchor="${o.anchor ?? 'start'}" letter-spacing="${o.ls ?? -0.02 * size}" opacity="${r2(o.op ?? 1)}">${esc(s)}</text>`;
}
/** a stacked label: small eyebrow line, a big figure, a sub line — rises in on its own beat */
function stat(x, y, small, big, sub, col, a, bigSize = 132) {
  if (a <= 0) return '';
  const dy = (1 - E5.snap(clamp5(a))) * 24;
  return `<g opacity="${r2(clamp5(a * 1.6))}" transform="translate(0,${r2(dy)})">${T5(x, y, small, 34, { w: 700, fill: C.ink2 })}${T5(x - 4, y + bigSize * 0.95, big, bigSize, { w: 900, fill: col })}${sub ? T5(x, y + bigSize * 0.95 + 58, sub, 36, { w: 700, fill: C.ink2 }) : ''}</g>`;
}
const chip = (txt1, sub, a, x = 48, y = 40) => (a <= 0 ? '' : `<div class="chip" style="left:${x}px;top:${y}px;opacity:${r2(clamp5(a))}"><i></i><b>${esc(txt1)}</b>${sub ? `<em>${esc(sub)}</em>` : ''}</div>`);
function elbow(pts, p, a = 1, col = C.blue) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const d = 'M' + pts.map((q) => `${r2(q[0])} ${r2(q[1])}`).join(' L');
  const [x1, y1] = pts[pts.length - 2], [x2, y2] = pts[pts.length - 1];
  const ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
  return `<g opacity="${r2(a)}"><path d="${d}" stroke="${col}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" fill="none" stroke-dasharray="${r2(L)} ${r2(L)}" stroke-dashoffset="${r2(L * (1 - p))}"/>${p > 0.97 ? `<path d="M0 -12 L20 0 L0 12Z" fill="${col}" transform="translate(${r2(x2)},${r2(y2)}) rotate(${r2(ang)})"/>` : ''}<circle cx="${r2(pts[0][0])}" cy="${r2(pts[0][1])}" r="8" fill="${col}"/></g>`;
}
function camGlyph(x, y, s, rot, a, glow) {
  return `<g opacity="${r2(a)}" transform="translate(${r2(x)},${r2(y)}) rotate(${r2(rot)}) scale(${r2(-s)},${r2(s)})"><rect x="-12" y="-86" width="24" height="60" rx="8" fill="#c4cad3"/><rect x="-74" y="-40" width="128" height="80" rx="22" fill="#fff"/><path d="M-74 10 H54 V18 A22 22 0 0 1 32 40 H-52 A22 22 0 0 1 -74 18Z" fill="#e3e7ee"/><rect x="44" y="-32" width="38" height="64" rx="12" fill="${C.ink}"/><circle cx="62" cy="0" r="21" fill="${C.blue}"/><circle cx="62" cy="0" r="9" fill="#fff" opacity="${r2(0.45 + 0.55 * glow)}"/><circle cx="-48" cy="-16" r="7" fill="${C.coral}"/></g>`;
}
function brackets(r, a, col = C.blue) {
  const [x, y, w, h] = r, L = Math.min(48, w / 3, h / 3);
  return `<path d="M${x} ${y + L}V${y}H${x + L} M${x + w - L} ${y}H${x + w}V${y + L} M${x + w} ${y + h - L}V${y + h}H${x + w - L} M${x + L} ${y + h}H${x}V${y + h - L}" fill="none" stroke="${col}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" opacity="${r2(a)}"/>`;
}
/** a soft wipe of colour: the circle grows from a point (mask reveal) */
const iris = (cx, cy, k, col) => (k <= 0 ? '' : `<circle cx="${cx}" cy="${cy}" r="${r2(k * 2300)}" fill="${col}"/>`);
/** full-screen break card between the explanatory drawing and a recorded test video */
function sepCard(t, t0, big, sub) {
  const a = E5.snap(clamp5((t - t0) / 0.18)), out = prog5(t, t0 + 0.72, t0 + 0.96, E5.in);
  const w = lerp5(0, 1920, a);
  return `<g transform="translate(0,${r2(-1080 * out)})">${box(960 - w / 2, 0, w, 1080, 0, C.ink)}${a > 0.6 ? T5(960, 430, '여기부터 별도 자료', 40, { anchor: 'middle', fill: C.coral, w: 800 }) + T5(960, 560, big, 112, { anchor: 'middle', fill: '#fff', w: 900 }) + T5(960, 650, sub, 38, { anchor: 'middle', fill: '#c9cfdc', w: 700 }) : ''}</g>`;
}

// ------------------------------------------------------------------ A · the app (13.44–32.64)
const KCARD = [14, 282, 362, 482], SCARD = [14, 62, 362, 284], ZONES = [-6, 380, 402, 470];
const CARD_RECT = [180, 110, 640, 860];
function secApp(t) {
  let back = box(0, 0, 1920, 1080, 0, C.paper), front = '', html = '';
  // logo → app icon: the blue frame shrinks into the phone; paper opens from it (iris)
  if (t < T.kcard) {
    const k = prog5(t, T.logo, T.logo + 0.62, E5.snap);
    back = box(0, 0, 1920, 1080, 0, C.paper) + `<g opacity="${r2(1 - prog5(t, T.logo + 0.5, T.logo + 0.9))}">${box(0, 0, 1920, 1080, 0, C.blue)}</g>`;
    const lg = 1 - k;
    if (lg > 0) front += `<g transform="translate(${r2(lerp5(960, 1078, k))},${r2(lerp5(430, 268, k))}) scale(${r2(lerp5(1, 0.22, k))})" opacity="${r2(clamp5(lg * 3))}"><rect x="-110" y="-110" width="220" height="220" rx="56" fill="#fff"/><image href="floweat.svg" x="-80" y="-80" width="160" height="160"/></g>`;
    front += `<g opacity="${r2(1 - prog5(t, T.logo, T.logo + 0.24))}">${T5(960, 700, 'FLOWEAT', 160, { anchor: 'middle', fill: '#fff', w: 900, ls: -2 })}</g>`;
    const rise = prog5(t, T.logo + 0.24, T.logo + 0.72, E5.snap);
    const slide = prog5(t, T.logo + 1.2, T.kcard + 0.4, E5.inOut);
    const r = [lerp5(720, CARD_RECT[0], slide), lerp5(60 + (1 - rise) * 900, CARD_RECT[1], slide), lerp5(480, CARD_RECT[2], slide), lerp5(960, CARD_RECT[3], slide)];
    panel('phone', { ...PHONE, src: `${CAP}home_top.png`, focus: FULL, rect: r, rot: lerp5(-10, 0, rise), alpha: clamp5(rise * 2) });
    html += chip('실제 FLOWEAT 앱 화면', '점심 피크 시뮬레이션 데이터 · 12:18 고정', prog5(t, T.logo + 0.9, T.logo + 1.2));
    return { back, front, html };
  }
  // the card focus moves through the real home screen: queue card → seats → zones
  let src = `${CAP}home_top.png`;
  if (t >= 18.0 && t < T.seats + 0.24) src = `${CAP}home_L2.png`;
  if (t >= T.seats + 0.24 && t < T.seats + 1.08) src = seq('home_scroll1', t, T.seats + 0.24, T.seats + 1.06, 30);
  if (t >= T.seats + 1.08 && t < T.zones + 0.24) src = `${CAP}home_seats.png`;
  if (t >= T.zones + 0.24 && t < T.zones + 1.2) src = seq('home_scroll2', t, T.zones + 0.24, T.zones + 1.18, 36);
  if (t >= T.zones + 1.2) src = `${CAP}home_afterzones.png`;
  const focus = keys(t, [[T.kcard, FULL], [T.kcard + 0.42, KCARD], [T.seats, KCARD], [T.seats + 0.24, FULL], [T.seats + 1.08, FULL], [T.seats + 1.5, SCARD], [T.zones, SCARD], [T.zones + 0.24, FULL], [T.zones + 1.2, FULL], [T.zones + 1.6, ZONES]], E5.inOut);
  const ov = [];
  // queue card: two lines, the same numbers as V4 (simulation: L2 4 waiting 1–4 min, R1 11 waiting 5–9 min)
  if (t < T.seats + 0.1) {
    ov.push({ type: 'hl', x: 32, y: 466, w: 157, h: 80, a: prog5(t, 16.1, 16.35) });
    ov.push({ type: 'hl', x: 201, y: 552, w: 157, h: 80, color: '#8a919c', dash: true, a: prog5(t, 16.5, 16.75) });
    if (t > 17.76 && t < 18.46) ov.push({ type: 'tap', x: 110, y: 506, p: (t - 17.76) / 0.7 });
  }
  if (t > T.seats + 1.6 && t < T.zones + 0.1) ov.push({ type: 'hl', x: 24, y: 128, w: 166, h: 104, a: prog5(t, T.seats + 1.6, T.seats + 1.85) });
  if (t > T.zones - 0.1 && t < T.zones + 0.6) ov.push({ type: 'tap', x: 318, y: 292, p: (t - T.zones + 0.05) / 0.7 });
  if (t > T.zones + 1.6) ov.push({ type: 'hl', x: 12, y: 572, w: 366, h: 196, color: C.mint, a: prog5(t, T.zones + 1.6, T.zones + 1.85) });
  const P = panel('phone', { ...PHONE, src, focus, rect: [CARD_RECT[0], CARD_RECT[1] + drift(t), CARD_RECT[2], CARD_RECT[3]], ov, clip: t >= T.kcard + 0.05, clipR: 30 });
  const out = prog5(t, T.qex - 0.24, T.qex, E5.inOut);
  // colour field behind the card changes with the topic (queue = blue, seats = mint, zones = amber)
  const fieldCol = t < T.seats ? C.blueSoft : t < T.zones ? '#d6f3ea' : '#fff1cc';
  const fk = t < T.seats ? prog5(t, T.kcard, T.kcard + 0.4) : t < T.zones ? prog5(t, T.seats, T.seats + 0.4) : prog5(t, T.zones, T.zones + 0.4);
  back += `<rect x="${r2(lerp5(-100, 0, fk))}" y="0" width="1000" height="1080" fill="${fieldCol}"/>`;
  // queue card: people from the opening fly in and are absorbed by their cells (4 blue → left middle, 11 coral → right gate)
  if (t < T.seats) {
    const [ax, ay] = toScreen(P, 110, 506), [bx, by] = toScreen(P, 279, 592);
    for (let i = 0; i < 15; i++) {
      const L = i < 4, j = L ? i : i - 4;
      const t0 = T.kcard + 0.3 + j * (BEAT / 4) * (L ? 1 : 0.45) + (L ? 0 : 0.12);
      const k = E5.in(clamp5((t - t0) / 0.32));
      if (k <= 0 || k >= 1) continue;
      const sx = L ? -60 : 1980, sy = 300 + ((i * 97) % 600);
      const x = lerp5(sx, L ? ax : bx, k), y = lerp5(sy, L ? ay : by, k) - Math.sin(Math.PI * k) * 120;
      const sp = pal(L ? 3 + j : 21 + j);
      front += `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(lerp5(30, 8, k))}" fill="${sp.top}"/><circle cx="${r2(x)}" cy="${r2(y - 6 * (1 - k))}" r="${r2(lerp5(20, 5, k))}" fill="${sp.hair}"/>`;
    }
    front += stat(1000, 250, '왼쪽 가운데', '대기 4명', '1–4분 · 짧은 줄', C.blue, prog5(t, 16.2, 16.5));
    front += stat(1000, 640, '오른쪽 정문 쪽', '대기 11명', '5–9분 · 긴 줄', C.ink2, prog5(t, 16.6, 16.9));
    for (const [n, y0, a0, col] of [[4, 520, 16.5, C.blue], [11, 910, 16.9, '#8a919c']]) {
      const ha = prog5(t, a0, a0 + 0.3);
      if (ha <= 0) continue;
      for (let i = 0; i < n; i++) {
        const k = E5.back(clamp5((t - a0 - i * 0.04) / 0.25)), hop = 14 * pulse(t, 19.2 + i * BEAT / 8);
        const sp = pal(col === C.blue ? 3 + i : 21 + i);
        front += `<g transform="translate(${1016 + i * 52},${r2(y0 - hop)}) scale(${r2(k)})"><circle r="19" fill="${col}"/><circle cy="-4" r="12" fill="${sp.hair}"/></g>`;
      }
    }
    const ga = prog5(t, 16.3, 16.6) * (1 - prog5(t, T.seats - 0.2, T.seats));
    const [l1x, l1y] = toScreen(P, 189, 506), [l2x, l2y] = toScreen(P, 358, 592);
    front += `<g opacity="${r2(ga)}"><path d="M${r2(l1x + 14)} ${r2(l1y)} C 900 ${r2(l1y)} 920 330 990 330" stroke="${C.blue}" stroke-width="4" fill="none"/><path d="M${r2(l2x + 14)} ${r2(l2y)} C 900 ${r2(l2y)} 920 720 990 720" stroke="#8a919c" stroke-width="4" stroke-dasharray="8 8" fill="none"/></g>`;
  }
  // seats card: a counter rolls to 13 as tables pop in green
  if (t >= T.seats && t < T.zones) {
    const ra = prog5(t, T.seats + 1.6, T.seats + 1.9);
    const n = Math.min(13, Math.floor(clamp5((t - T.seats - 1.6) / (13 * BEAT / 4)) * 13 + (ra > 0 ? 1 : 0)));
    front += stat(1000, 250, '여럿이 앉을 4인 테이블', `${n}개`, '비어 보여요 · 추정치', '#11845b', ra, 170);
    for (let i = 0; i < 13; i++) {
      const k = E5.back(clamp5((t - T.seats - 1.6 - i * BEAT / 4) / 0.2)) * (1 + 0.09 * pulse(t, 24.96 + (i % 7) * BEAT / 8) * (t > 24.96 ? 1 : 0));
      if (k <= 0) continue;
      const x = 1010 + (i % 7) * 112, y = 760 + Math.floor(i / 7) * 92;
      front += `<g transform="translate(${x + 44},${y + 30}) scale(${r2(k)})"><rect x="-44" y="-26" width="88" height="52" rx="14" fill="#d6f3ea" stroke="#11845b" stroke-width="5"/><circle cx="-24" cy="-38" r="9" fill="#11845b" opacity=".35"/><circle cx="24" cy="38" r="9" fill="#11845b" opacity=".35"/></g>`;
    }
  }
  // zones card + the decision
  if (t >= T.zones) {
    const za = prog5(t, T.zones + 1.6, T.zones + 1.9);
    front += stat(1000, 250, '구역별 빈 4인 테이블', '5 / 24개', '중앙 칸막이석 · 추정치', '#b06d00', za, 150);
    for (let i = 0; i < 24; i++) {
      const k = E5.back(clamp5((t - T.zones + -1.68 - i * BEAT / 8) / 0.18));
      if (k <= 0) continue;
      const free = i < 5, x = 1004 + (i % 12) * 54, y = 540 + Math.floor(i / 12) * 54;
      const pz = free ? 1 + 0.12 * pulse(t, 29.76 + i * BEAT / 8) * (t > 29.76 ? 1 : 0) : 1;
      front += `<rect x="${r2(x + 22 - 22 * k * pz)}" y="${r2(y + 22 - 22 * k * pz)}" width="${r2(44 * k * pz)}" height="${r2(44 * k * pz)}" rx="10" fill="${free ? '#22c19a' : '#fff'}" stroke="${free ? '#11845b' : '#c9cfdc'}" stroke-width="4" ${free ? '' : 'stroke-dasharray="6 5"'}/>`;
    }
    const da = E5.back(clamp5((t - 30.72) / 0.3)) * (1 - out);
    if (da > 0) {
      const tq = Q12(t);
      front += `<g transform="translate(1180,1010) scale(${r2(da)})">${kid(HERO5, { x: 0, y: 0, s: 0.86, hop: 16 * pulse(tq, 30.72), happy: tq < 31.2 || (tq % 0.96) < 0.48, mouth: 'grin', gaze: [-0.6, -0.3], arms: { r: [150, 20] }, prop: 'phone', phoneGlow: C.blue })}</g>`;
      front += `<g opacity="${r2(clamp5(da))}" transform="translate(1310,700)"><rect x="0" y="0" width="520" height="150" rx="40" fill="${C.blue}"/><path d="M40 150 L20 190 L90 150Z" fill="${C.blue}"/>${T5(40, 66, '왼쪽 가운데 줄로 가자!', 40, { fill: '#fff', w: 900 })}${T5(40, 116, '중앙 칸막이석에 자리도 있어', 32, { fill: '#dfe6ff', w: 700 })}</g>`;
    }
  }
  if (out > 0) front += `<rect width="1920" height="1080" fill="${C.paper}" opacity="${r2(out)}"/>`;
  html += chip('실제 FLOWEAT 앱 화면', '점심 피크 시뮬레이션 데이터 · 12:18 고정', 1 - out);
  P.el.style.opacity = r2(1 - out);
  return { back, front, html };
}

// ------------------------------------------------------------------ B · where the numbers come from (32.64–51.84)
function secQueueExplain(t) {
  // explanatory drawing on the V5 hall: the left line (QL: 1 ordering + 4 waiting) — the app's simulation value
  const lt = t - T.qex;
  const z = keys(lt, [[0, 1.0], [0.42, 2.05]], E5.snap);
  const cx = keys(lt, [[0, 960], [0.42, 540]], E5.snap), cy = keys(lt, [[0, 560], [0.42, 600]], E5.snap);
  const map = (x, y) => [(x - cx) * z + 960, (y - cy) * z + 540];
  let back = `<g transform="translate(960,540) scale(${r2(z)}) translate(${r2(-cx)},${r2(-cy)})">${cafeteria(t, false, { l: prog5(lt, 0.3, 0.5) * 0.6 })}</g>`;
  let front = '', html = '';
  const zone = [...map(384, 448), ...map(690, 760)];
  const vf = [zone[0] - 20, zone[1] - 20, zone[2] - zone[0] + 40, zone[3] - zone[1] + 40];
  const m = prog5(lt, 0.42, 0.7);
  front += `<path d="M0 0H1920V1080H0Z M${r2(vf[0])} ${r2(vf[1])}h${r2(vf[2])}v${r2(vf[3])}h${r2(-vf[2])}Z ${t > 34.4 ? 'M1392 682h436v249h-436Z' : ''}" fill="${C.paper}" fill-rule="evenodd" opacity="${r2(0.74 * m)}"/>`;
  front += brackets(vf, m);
  front += camGlyph(1240, lerp5(-160, 150, E5.back(clamp5(lt / 0.4))), 1.0, -20, clamp5(lt / 0.1), 0.5 + 0.5 * Math.sin(t * 9));
  if (m > 0.5) front += T5(vf[0], vf[1] - 22, '설명용 그림 · 왼쪽 가운데 줄', 30, { fill: C.blue, w: 800, op: m });
  // boxes on 8th notes: ordering first (not counted), then 1–4
  let cnt = 0;
  QL.forEach((p, i) => {
    const tb = T.qex + 0.48 + i * BEAT / 2;
    const d = E5.snap(clamp5((t - tb) / 0.14));
    if (d <= 0) return;
    const [x0, y0] = map(p.x - 34 * p.s, p.y - 300 * p.s), [x1, y1] = map(p.x + 34 * p.s, p.y + 6);
    const col = i === 0 ? C.blue : C.amber;
    front += `<rect x="${r2(x0)}" y="${r2(y0)}" width="${r2((x1 - x0) * d)}" height="${r2(y1 - y0)}" rx="10" fill="${i ? '#ffb62722' : 'none'}" stroke="${col}" stroke-width="6"/>`;
    const b = E5.back(clamp5((t - tb - 0.06) / 0.2));
    if (i === 0) front += `<g opacity="${r2(clamp5(b))}">${box(x0 - 30, y0 - 54, 250, 44, 22, C.blue)}${T5(x0 + 95, y0 - 22, '주문 중 · 세지 않음', 24, { anchor: 'middle', fill: '#fff' })}</g>`;
    else { cnt += E5.snap(clamp5((t - tb) / 0.14)); front += `<g transform="translate(${r2((x0 + x1) / 2)},${r2(y0 - 30)}) scale(${r2(b)})"><circle r="26" fill="${C.amber}"/>${T5(0, 10, String(i), 30, { anchor: 'middle', fill: '#fff', w: 900 })}</g>`; }
  });
  // counter rolls on each box
  const ca = prog5(lt, 0.4, 0.62, E5.snap);
  if (ca > 0) {
    let digits = '';
    for (let d = 0; d <= 4; d++) digits += T5(0, (d - cnt) * 230, String(d), 170, { anchor: 'middle', w: 900 });
    front += `<g opacity="${r2(ca)}">${box(1380, 300, 460, 300, 36, '#fff', 'filter="url(#sh)"')}${box(1380, 300, 460, 12, 6, C.amber)}${T5(1420, 362, '줄에 선 사람 · 설명용', 30, { fill: C.ink2, w: 700 })}<defs><clipPath id="odo"><rect x="1400" y="380" width="200" height="160"/></clipPath></defs><g clip-path="url(#odo)"><g transform="translate(1500,520)">${digits}</g></g>${T5(1590, 520, '명', 70, { w: 900 })}${T5(1420, 578, '주문 중인 1명은 따로 봐요', 26, { fill: C.ink2, w: 700 })}</g>`;
  }
  // the number lands in the app's own cell (real capture: left middle, 대기 4명 · simulation)
  const fly = prog5(t, 34.56, 35.04, E5.inOut);
  const card = { rect: [1400, 690, 420, 233], focus: [24, 459, 173, 96] };
  const appA = prog5(t, 34.4, 34.7) * (1 - prog5(t, T.qsep - 0.1, T.qsep));
  if (appA > 0) panel('mini', { ...PHONE, src: `${CAP}home_top.png`, focus: card.focus, rect: card.rect, alpha: appA, clip: true, clipR: 22, ov: [{ type: 'hl', x: 32, y: 467, w: 157, h: 80, a: prog5(t, 35.0, 35.2) }] });
  if (fly > 0 && fly < 1) {
    const x = lerp5(1530, 1500, fly), y = lerp5(470, 800, fly) - Math.sin(Math.PI * fly) * 60;
    front += `<g transform="translate(${r2(x)},${r2(y)}) scale(${r2(lerp5(1.1, 0.6, fly))})">${box(-80, -42, 160, 84, 42, C.amber)}${T5(0, 18, '4명', 48, { anchor: 'middle', fill: '#fff', w: 900 })}</g>`;
  }
  if (appA > 0) front += T5(1400, 670, '앞에서 본 앱 화면의 같은 줄 · 시뮬레이션 값', 26, { fill: C.blue, w: 800, op: appA });
  html += chip('설명용 그림', '앱 시뮬레이션 값으로 그린 그림 · 실제 카메라 아님', prog5(lt, 0.3, 0.6));
  return { back, front, html };
}

function analysisPanels(t, Q) {
  // recorded test video → real inference result → the same zone in the app (V4-verified captures)
  const t0 = Q ? T.qreal : T.treal, tEnd = Q ? T.tex : T.arrive;
  const lt = t - t0;
  let front = '', html = '';
  const dir = Q ? 'ops_queue' : 'ops_tables';
  const fi = Math.min(120, Math.max(0, Math.round(lt * 30)));
  const A = [180, 120, 1560, 878], B = [60, 150, 1000, 563];
  const kB = prog5(lt, 0.6, 1.1, E5.snap);
  const vr = A.map((v, i) => lerp5(v, B[i], kB));
  const out = prog5(t, tEnd - 0.24, tEnd);
  panel('vid', { ...VID, src: `${CAP}${dir}/v${pad3(fi)}.png`, focus: [0, 0, 784, 441], rect: vr, alpha: clamp5(lt / 0.2) * (1 - out), z: 2 });
  const sigRect = Q ? [60, 748, 560, 300] : [60, 748, 600, 300];
  const sA = prog5(lt, 0.8, 1.1) * (1 - out);
  if (sA > 0) panel('sig', { ...(Q ? SIGQ : SIGT), src: `${CAP}${dir}/s${pad3(Math.min(120, Math.floor(fi / 6) * 6))}.png`, focus: Q ? [0, 118, 360, 225] : [0, 118, 360, 180], rect: sigRect, alpha: sA, z: 3, clip: true, clipR: 18 });
  const appA = prog5(lt, 1.0, 1.3) * (1 - out);
  let P = null;
  if (appA > 0) {
    const ov = Q ? [{ type: 'hl', x: 32, y: 380, w: 157, h: 80, a: prog5(lt, 1.5, 1.8) }]
      : [{ type: 'hl', x: 290, y: 398, w: 86, h: 25, r: 8, a: prog5(lt, 1.5, 1.8) }, { type: 'hl', x: 20, y: 430, w: 170, h: 38, r: 8, color: '#8a919c', dash: true, a: prog5(lt, 2.0, 2.3) }, { type: 'hl', x: 241, y: 398, w: 48, h: 25, r: 8, color: '#8a919c', dash: true, a: prog5(lt, 2.0, 2.3) }];
    P = panel('phone2', { ...PHONE, src: `${CAP}${Q ? 'vis_L3' : 'vis_zones'}.png`, focus: Q ? [14, 282, 362, 482] : [-2, 330, 394, 236], rect: Q ? [1150, 120, 700, 840] : [1110, 200, 770, 470], alpha: appA, z: 2, ov, clip: true, clipR: 24 });
  }
  const step = (x, y, n, s, a) => (a <= 0 ? '' : `<g opacity="${r2(a)}"><circle cx="${x + 20}" cy="${y - 11}" r="20" fill="${C.blue}"/>${T5(x + 20, y - 1, n, 24, { anchor: 'middle', fill: '#fff', w: 900 })}${T5(x + 52, y, s, 28, { w: 800 })}</g>`);
  front += step(vr[0], vr[1] - 22, '1', '입력 영상 · 별도 테스트 영상', prog5(kB, 0.85, 1) * (1 - out));
  front += step(sigRect[0] + sigRect[2] + 24, sigRect[1] + 30, '2', Q ? '실제 추론 · L3 대기 3명' : '실제 추론 · 4개 판정', sA);
  if (P) {
    front += step(Q ? 1150 : 1110, Q ? 96 : 176, '3', Q ? '이 결과가 들어간 앱 화면 · L3 줄' : '앱의 중앙 칸막이석 · 24개 중 4개만 이 영상', appA);
    const p = prog5(lt, 1.4, 1.85, E5.snap);
    if (Q) {
      const [bx, by] = toScreen(P, 30, 420);
      front += elbow([[sigRect[0] + sigRect[2], 1000], [1100, 1000], [1100, by], [bx - 16, by]], p, appA);
    } else {
      const [bx, by] = toScreen(P, 4, 408);
      front += elbow([[sigRect[0] + sigRect[2], 898], [1076, 898], [1076, by], [bx - 16, by]], p, appA);
      const la = prog5(lt, 2.0, 2.3) * (1 - out);
      front += `<g opacity="${r2(la)}">${box(1110, 700, 760, 128, 22, '#fff')}${box(1110, 700, 10, 128, 5, C.blue)}${T5(1140, 750, '영상 판정 4개 → “4개 영상 기반”', 34, { fill: C.blueDeep, w: 900 })}${T5(1140, 800, '사용 중 3 · 판단 어려움 1 · 영상 속 빈자리 0', 28, { fill: C.ink2, w: 700 })}</g>`;
      const lb = prog5(lt, 2.3, 2.6) * (1 - out);
      front += `<g opacity="${r2(lb)}">${box(1110, 848, 760, 128, 22, '#fff')}${box(1110, 848, 10, 128, 5, '#8a919c')}${T5(1140, 898, '빈 4개는 시뮬레이션 추정', 34, { w: 900 })}${T5(1140, 948, '영상에 없는 나머지 20개 테이블에서 나온 값', 28, { fill: C.ink2, w: 700 })}</g>`;
    }
  }
  if (Q && lt > 1.6) front += `<g opacity="${r2(prog5(lt, 1.6, 1.9) * (1 - out))}">${box(1150, 990, 700, 60, 18, '#fff')}${T5(1176, 1030, '키오스크 3대(L1–L3)만 영상 기반 · 나머지 3대는 시뮬레이션', 24, { fill: C.ink2, w: 700 })}</g>`;
  html += chip(Q ? '별도 테스트 영상 · 실제 추론 (합성 영상)' : '별도 테스트 영상 · 실제 추론 (공개 영상)', '학교 CCTV 아님 · 미리 계산한 추론 결과 재생 (YOLOX-Nano)', prog5(lt, 0.1, 0.4) * (1 - out));
  return { back: box(0, 0, 1920, 1080, 0, '#eef1f7'), front, html };
}

// table explainer on the V5 seat plan: 10 tables, states classified as a scan passes
const TSTATE = ['busy', 'busy', 'busy', 'free', 'unsure', 'busy', 'busy', 'free', 'busy', 'busy']; // 7 · 2 · 1 (explanatory)
function secTableExplain(t) {
  const lt = t - T.tex;
  let back = box(0, 0, 1920, 1080, 0, C.paper), front = '', html = '';
  const scan0 = T.tex + 0.48, scan1 = T.tex + 1.44;   // v4: the explainer is one bar, the scan finishes inside it
  const stats = { busy: 0, free: 0, unsure: 0 };
  const lift = E5.snap(clamp5(lt / 0.4));
  TB.forEach((tb, j) => {
    const st = TSTATE[j];
    const tf = scan0 + ((tb.x - 230) / 1460) * (scan1 - scan0);
    const q = clamp5((t - tf) / 0.2);
    if (q >= 0.5) stats[st]++;
    const fx = q > 0 && q < 1 ? Math.max(0.05, Math.abs(Math.cos(Math.PI * q))) : 1;
    const col = { busy: C.coral, free: C.mint, unsure: '#7b8494' }[st];
    let g = '';
    const br = st === 'free' && t > 44.16 ? 1 + 0.05 * pulse(t, 44.16) : 1;
    if (q >= 0.5) g += `<rect x="${r2(-140 * br)}" y="${r2(-118 * br)}" width="${r2(280 * br)}" height="${r2(236 * br)}" rx="34" fill="${col}${st === 'free' && t > 44.16 ? '33' : '22'}" stroke="${col}" stroke-width="7" ${st === 'unsure' ? 'stroke-dasharray="18 12"' : ''}/>`;
    g += tableArt({ w: tb.w, h: tb.h }, 1, '#d8b48c');
    if (st === 'unsure') g += `<circle cx="-40" cy="-6" r="16" fill="#fff"/><circle cx="20" cy="12" r="13" fill="#fff"/><circle cx="62" cy="-14" r="10" fill="#cfe3f5"/>`;
    tb.seats.forEach((s_, si) => { if (st === 'busy' && (si + j) % 4 !== 3) g += token(pal(200 + j * 4 + si), s_[0] - tb.x, s_[1] - tb.y, si < 2, 1, 1); });
    if (q >= 0.5) g += `<g transform="translate(0,140)">${box(-92, -26, 184, 48, 24, col)}${T5(0, 8, { busy: '사용 중', free: '비어 보임', unsure: '판단 어려움' }[st], 26, { anchor: 'middle', fill: '#fff', w: 800 })}</g>`;
    back += `<g transform="translate(${tb.x},${r2(tb.y + 30 + (1 - lift) * 40)}) scale(${r2(fx * lerp5(0.9, 1, lift))},1)" opacity="${r2(lift)}">${g}</g>`;
  });
  const sc = prog5(t, scan0 - 0.1, scan1 + 0.1);
  if (sc > 0 && sc < 1) { const x = lerp5(160, 1760, sc); back += `<rect x="${r2(x - 4)}" y="300" width="8" height="640" fill="${C.blue}"/><rect x="${r2(x - 120)}" y="300" width="120" height="640" fill="${C.blue}" opacity=".12"/>`; }
  front += camGlyph(1800, lerp5(-160, 140, E5.back(clamp5(lt / 0.4))), 0.95, -12, clamp5(lt / 0.1), 0.5 + 0.5 * Math.sin(t * 9));
  // legend with live counts
  const la = prog5(lt, 0.8, 1.0);
  if (la > 0) {
    let x = 120;
    for (const [nm, n, col] of [['사용 중', stats.busy, C.coral], ['비어 보임', stats.free, '#11845b'], ['판단 어려움', stats.unsure, C.ink2]]) {
      const s = `${nm} ${n}`; const w = s.length * 30 + 60;
      front += `<g opacity="${r2(la)}">${box(x, 160, w, 70, 22, '#fff')}${box(x, 160, 10, 70, 5, col)}${T5(x + 30, 208, s, 34, { fill: col === C.ink2 ? C.ink2 : col, w: 900 })}</g>`;
      x += w + 18;
    }
  }
  const ra = E5.back(clamp5((t - (T.tex + 2.16)) / 0.3));
  if (ra > 0) {
    const tb = TB[4];
    front += `<g opacity="${r2(clamp5(ra))}"><path d="M${tb.x} ${tb.y - 90} V250" stroke="#7b8494" stroke-width="4" stroke-dasharray="8 8"/>${box(1120, 150, 700, 100, 24, '#fff')}${box(1120, 150, 10, 100, 5, '#7b8494')}${T5(1150, 196, '그릇·컵만 남은 자리', 36, { w: 900 })}${T5(1150, 236, '빈자리로 세지 않아요', 28, { fill: C.ink2, w: 700 })}</g>`;
  }
  html += chip('설명용 그림', '테이블 10개를 그림으로 설명 · 실제 카메라 아님', prog5(lt, 0.2, 0.5));
  return { back, front, html };
}

// ------------------------------------------------------------------ C · arrive → kiosk → QR → call → ready (51.84–69.12)
function secArrive(t) {
  const lt = t - T.arrive, tq = Q12(t);
  const z = lerp5(1.0, 1.18, prog5(lt, 0.2, 1.9, E5.inOut)), cx = lerp5(960, 760, prog5(lt, 0.2, 1.9)), cy = lerp5(540, 560, prog5(lt, 0.2, 1.9));
  let back = `<g transform="translate(960,540) scale(${r2(z)}) translate(${r2(-cx)},${r2(-cy)})">${cafeteria(t, false, { l: prog5(lt, 0.48, 0.7) })}`;
  const k = prog5(lt, 0.1, 1.25, E5.out), walking = lt < 1.25;
  const last = QL[QL.length - 1];
  back += kid(FRIEND5, { x: lerp5(1100, last.x - 60, k), y: lerp5(1180, last.y + 74, k), s: lerp5(0.95, 0.66, k), flip: true, run: walking ? (tq * 2.2 + 0.5) % 1 : null, turn: -0.6, gaze: [-1, 0], mouth: 'smile', blink: blinkAt(tq, 11) });
  back += kid(HERO5, { x: lerp5(980, last.x - 20, k), y: lerp5(1200, last.y + 52, k), s: lerp5(1.0, 0.68, k), flip: true, run: walking ? (tq * 2.2) % 1 : null, turn: walking ? -0.6 : 0.3, gaze: walking ? [-1, 0] : [0.4, -0.2], mouth: 'grin', happy: !walking && tq % 1.2 < 0.6, blink: blinkAt(tq, 3) });
  back += '</g>';
  let front = '';
  const la = prog5(lt, 0.7, 0.95) * (1 - prog5(lt, 1.7, 1.9));
  if (la > 0) front += `<g opacity="${r2(la)}">${box(90, 860, 600, 112, 28, '#fff')}${box(90, 860, 12, 112, 6, C.blue)}${T5(126, 910, '왼쪽 가운데 줄', 38, { fill: C.blueDeep, w: 900 })}${T5(126, 952, '앱에서 본 대기 4명 · 같은 점심 피크', 28, { fill: C.ink2, w: 700 })}</g>`;
  // match cut: the kiosk pillar grows into the kiosk screen
  const mc = window.NO_MATCHCUT ? 0 : prog5(t, T.kiosk - 0.3, T.kiosk, E5.in);
  if (mc > 0) { const [kx, ky] = [(650 - cx) * z + 960, (500 - cy) * z + 540]; front += `<rect x="${r2(lerp5(kx - 20, -40, mc))}" y="${r2(lerp5(ky - 40, -40, mc))}" width="${r2(lerp5(40, 2000, mc))}" height="${r2(lerp5(80, 1160, mc))}" rx="${r2(lerp5(10, 0, mc))}" fill="#eef1f7" opacity="${r2(clamp5(mc * 1.5))}"/>`; }
  return { back, front, html: chip('FLOWEAT로 확인하고 갔을 때', '같은 점심 피크', prog5(lt, 0.1, 0.4) * (1 - mc)) };
}
const NUMC = [240, 481, 420, 186], QRC = [258, 698, 112, 112];
function secKiosk(t) {
  const K = T.kiosk;
  let back = box(0, 0, 1920, 1080, 0, '#eef1f7'), front = '', html = '';
  // taps fall on the beat: brand, item, pay, confirm → the result (number) cuts in on the next beat
  const MENU = [40, 0, 820, 540], CART = [40, 1092, 820, 176], PAY = [150, 70, 600, 450];
  const RM = [260, 80, 1400, 870], RC = [160, 330, 1600, 360], RP = [460, 90, 1000, 800];
  if (t < K + 2.4) {
    let src = `${CAP}k1_menu.png`;
    if (t >= K + 0.6) src = `${CAP}k2_babi.png`;
    if (t >= K + 1.08) src = `${CAP}k3_cart.png`;
    if (t >= K + 1.68) src = `${CAP}k4_pay.png`;
    const ov = [];
    if (t > K + 0.24 && t < K + 0.94) ov.push({ type: 'tap', x: 125, y: 102, p: (t - K - 0.24) / 0.7 });
    if (t > K + 0.72 && t < K + 1.42) ov.push({ type: 'tap', x: 748, y: 344, p: (t - K - 0.72) / 0.7 });
    if (t > K + 1.44 && t < K + 2.14) ov.push({ type: 'tap', x: 495, y: 1217, p: (t - K - 1.44) / 0.7 });
    if (t > K + 1.92 && t < K + 2.4) ov.push({ type: 'tap', x: 450, y: 475, p: (t - K - 1.92) / 0.7 });
    const enter = prog5(t, K, K + 0.24, E5.snap);
    const r = keys(t, [[K, RM], [K + 1.08, RM], [K + 1.32, RC], [K + 1.56, RC], [K + 1.8, RP]], E5.snap);
    panel('kiosk', { ...KIOSK, src, focus: keys(t, [[K, MENU], [K + 1.08, MENU], [K + 1.32, CART], [K + 1.56, CART], [K + 1.8, PAY]], E5.snap), rect: r.map((v, i) => i === 1 ? v + (1 - enter) * 60 + drift(t, 5) : v), alpha: enter, ov, clip: true, clipR: 26 });
  } else {
    const pin = prog5(t, K + 2.4, K + 2.7, E5.snap);
    const mv = prog5(t, T.qr, T.qr + 0.45, E5.snap);
    panel('kiosk', { ...KIOSK, src: `${CAP}k5_ticket.png`, focus: NUMC, rect: [lerp5(160 + (1 - pin) * 40, 60, mv), lerp5(190, 170, mv), lerp5(1000 - (1 - pin) * 80, 760, mv), lerp5(470, 340, mv)], clip: true, clipR: 26, ov: [{ type: 'hl', x: 330, y: 560, w: 240, h: 92, a: prog5(t, K + 2.88, K + 3.1) }] });
    const qa = prog5(t, K + 2.88, K + 3.2, E5.snap);
    if (qa > 0) panel('kqr', { ...KIOSK, src: `${CAP}k5_ticket.png`, focus: QRC, rect: [lerp5(1250, 250, mv), lerp5(210, 560, mv) + (1 - qa) * 30, lerp5(420, 380, mv), lerp5(420, 380, mv)], alpha: qa, clip: true, clipR: 20, ov: [{ type: 'scan', x: 258, y: 698, w: 112, h: 112, p: ((t - T.qr) * 1.6) % 1, a: t >= T.qr && t < T.qr + 0.9 ? 1 : 0 }] });
    if (t < T.qr) {
      front += stat(170, 760, '번호표', '154번', '종이 번호표에 시연용 QR이 같이 나와요', C.blue, prog5(t, K + 3.0, K + 3.25), 110);
      front += `<g opacity="${r2(prog5(t, K + 3.2, K + 3.45))}">${T5(1250, 700, '시연용 QR', 40, { fill: C.blueDeep, w: 900 })}${T5(1250, 748, '찍으면 앱에서 주문 상태 확인', 30, { fill: C.ink2, w: 700 })}</g>`;
    }
  }
  html += chip('모의 키오스크 · 실제 동작', '바비든든 제육덮밥 1개', prog5(t, K + 0.1, K + 0.4) * (1 - prog5(t, T.qr - 0.1, T.qr)));
  return { back, front, html };
}
function secQR(t) {
  const L = T.qr;
  const r = secKiosk(t);          // number + QR stay on the left
  let front = r.front, html = '';
  const pa = prog5(t, L + 0.24, L + 0.7, E5.snap);
  const pf = keys(t, [[L + 0.24, FULL], [L + 0.96, FULL], [L + 1.44, [0, 56, 390, 196]]], E5.inOut);
  panel('phone', { ...PHONE, src: `${CAP}p1_linked.png`, focus: pf, rect: [960, 60 + drift(t, 5), 900, 900].map((v, i) => lerp5([1500, 500, 300, 400][i], v, pa)), alpha: pa, z: 3, clip: true, clipR: 28 });
  const ca = prog5(t, L + 1.8, L + 2.0);
  if (ca > 0) {
    for (let i = 0; i < 3; i++) front += `<circle cx="${1352 + i * 34}" cy="${r2(846 - 10 * pulse(t, 59.52 + i * BEAT / 4))}" r="10" fill="${C.blue}" opacity="${r2(ca * (0.35 + 0.65 * pulse(t, 59.52 + i * BEAT / 4)))}"/>`;
    const bx = 1720, by = 860;
    front += `<g opacity="${r2(ca)}"><path d="M${bx - 70} ${by} h140 a70 70 0 0 1 -140 0z" fill="#fff" stroke="${C.ink}" stroke-width="7"/><rect x="${bx - 82}" y="${by - 12}" width="164" height="14" rx="7" fill="${C.ink}"/>`;
    for (let k = 0; k < 3; k++) { const u = ((t - L) * 0.9 + k / 3) % 1; front += `<path d="M${bx - 34 + k * 34} ${r2(by - 26 - u * 70)} q-14 -16 0 -32 q14 -16 0 -32" stroke="${C.ink2}" stroke-width="6" fill="none" stroke-linecap="round" opacity="${r2(0.7 * Math.sin(Math.PI * u))}"/>`; }
    front += '</g>';
  }
  // burst on the re-entry downbeat (57.60): a ring from the QR
  const bu = clamp5((t - L) / 0.45);
  if (bu > 0 && bu < 1) front += `<circle cx="440" cy="750" r="${r2(80 + 420 * E5.out(bu))}" fill="none" stroke="${C.blue}" stroke-width="${r2(14 * (1 - bu))}" opacity="${r2(1 - bu)}"/>`;
  front += stat(1000, 760, '내 주문 · 번호표와 같은 154번', '조리 중', '보통 2–4분 · 앱에서 상태 확인', C.blue, prog5(t, L + 1.55, L + 1.8), 110);
  html += chip('실제 FLOWEAT 앱 · 시연용 QR로 연결', '같은 기기 체험 서버 · 앱에서 주문 상태 확인', prog5(t, L + 0.3, L + 0.6) * (1 - prog5(t, T.chat - 0.1, T.chat)));
  return { back: r.back, front, html };
}
function tableScene(t, phase) {
  // the duo at a table, waist-up, phones lying on the table (12 fps acting). Back row: a lively hall, not a queue.
  const tq = Q12(t);
  let g = box(0, 0, 1920, 1080, 0, C.paper2) + box(0, 520, 1920, 560, 0, '#e8e1d2');
  g += box(0, 120, 1920, 150, 0, '#efe9dc');
  for (let i = 0; i < 7; i++) g += box(60 + i * 280, 150, 200, 90, 18, '#dfe8f7');
  for (let i = 0; i < 6; i++) {
    const x = 170 + i * 320;
    g += kid(pal(300 + i), { x: x - 48, y: 548, s: 0.48, detail: 0, turn: 0.6, gaze: [1, 0], mouth: (Math.floor(tq / 0.5) + i) % 2 ? 'smile' : 'open', noShadow: true, blink: blinkAt(tq, i) });
    g += kid(pal(320 + i), { x: x + 48, y: 548, s: 0.48, detail: 0, flip: true, turn: -0.6, gaze: [-1, 0], mouth: 'smile', noShadow: true, blink: blinkAt(tq, i + 7) });
    g += box(x - 110, 520, 220, 34, 12, '#d8b48c') + box(x - 104, 554, 208, 14, 7, '#c49b72');
  }
  const talk = Math.floor(tq / 0.5) % 2;
  const buzz = phase === 'buzz', eat = phase === 'eat';
  const mH = buzz ? 'o' : eat ? (talk ? 'open' : 'grin') : talk ? 'grin' : 'smile';
  const mF = buzz ? 'o' : eat ? (talk ? 'grin' : 'open') : talk ? 'smile' : 'open';
  g += kid(HERO5, { x: 640, y: 905, s: 1.5, turn: 0.45, gaze: buzz ? [0.5, 0.9] : [1, -0.1], mouth: mH, happy: (eat || !buzz) && talk === 1, blink: blinkAt(tq, 3) });
  g += kid(FRIEND5, { x: 1280, y: 905, s: 1.5, flip: true, turn: -0.45, gaze: buzz ? [-0.5, 0.9] : [-1, -0.1], mouth: mF, happy: (eat || !buzz) && talk === 0, blink: blinkAt(tq, 11) });
  g += box(220, 800, 1480, 300, 40, '#d8b48c') + box(220, 800, 1480, 16, 8, '#e6c7a2');
  // trays with bowls (steam while eating); the contest cut waits without trays (window.NO_TRAYS) — ticket + phone only
  if (window.NO_TRAYS) g += `<g transform="translate(1160,880) rotate(6)">${box(-70, -40, 140, 80, 8, '#fff')}${T5(0, 18, '154', 44, { anchor: 'middle', w: 900 })}</g>`;
  else for (const tx of [470, 1150]) {
    g += box(tx, 840, 300, 110, 20, '#9aa3b5') + `<ellipse cx="${tx + 90}" cy="${tx === 470 ? 880 : 880}" rx="62" ry="26" fill="#fff"/><ellipse cx="${tx + 90}" cy="872" rx="48" ry="14" fill="#c46a2c"/><ellipse cx="${tx + 215}" cy="890" rx="50" ry="22" fill="#fff"/><ellipse cx="${tx + 215}" cy="884" rx="38" ry="11" fill="#f3e6c4"/>`;
    if (eat) for (let k = 0; k < 2; k++) { const u = ((t * 0.9) + k * 0.5) % 1; g += `<path d="M${tx + 80 + k * 22} ${r2(840 - u * 90)} q-14 -20 0 -40" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" opacity="${r2(0.8 * (1 - u))}"/>`; }
  }
  const shake = buzz ? Math.sin(t * 90) * 5 : 0;
  g += `<g transform="translate(${r2(960 + shake)},900) rotate(-8)">${box(-62, -26, 124, 52, 12, C.ink)}${box(-54, -19, 108, 38, 7, buzz ? '#bfe9d8' : '#3b4459')}</g>`;
  if (buzz) for (let i = 0; i < 3; i++) { const u = ((t - T.buzz) * 3 + i / 3) % 1; g += `<path d="M${r2(1040 + u * 40)} ${r2(880 - u * 30)} q14 -16 0 -32" stroke="${C.mint}" stroke-width="7" fill="none" stroke-linecap="round" opacity="${r2(1 - u)}"/><path d="M${r2(880 - u * 40)} ${r2(880 - u * 30)} q-14 -16 0 -32" stroke="${C.mint}" stroke-width="7" fill="none" stroke-linecap="round" opacity="${r2(1 - u)}"/>`; }
  return g;
}
function secCall(t) {
  // the store calls the number first (music stops for one beat) — then the phone on the table reacts
  if (t < T.buzz) {
    const S0 = T.call;
    const src = t < S0 + 0.24 ? `${CAP}s1_digit2.png` : `${CAP}s2_called.png`;
    const ov = t > S0 + 0.06 && t < S0 + 0.76 ? [{ type: 'tap', x: 590, y: 542, p: (t - S0 - 0.06) / 0.7 }] : [];
    const a = prog5(t, S0, S0 + 0.12, E5.snap);
    panel('staff', { ...STAFF, src, focus: [360, 10, 460, 580], rect: [560, 70 + drift(t, 6), 800, 880], alpha: a, z: 2, ov });
    return { back: box(0, 0, 1920, 1080, 0, C.ink), front: '', html: chip('매장 호출기 (모의)', '직원이 154 입력 → 호출', a) };
  }
  return { back: tableScene(t, 'buzz'), front: '', html: chip('매장이 154번을 호출하면', '앱을 열어 둔 폰 화면에 표시 · 푸시 알림 아님', prog5(t, T.buzz + 0.04, T.buzz + 0.2)) };
}
function secReady(t) {
  const R = T.ready;
  const a = prog5(t, R, R + 0.24, E5.snap);
  const focus = keys(t, [[R, FULL], [R + 0.3, FULL], [R + 0.75, [0, 0, 390, 346]]], E5.inOut);
  const out = 0;
  panel('phone', { ...PHONE, src: `${CAP}p3_ready.png`, focus, rect: [180, 110 + drift(t, 5), 760, 860], alpha: a * (1 - out), clip: true, clipR: 30, ov: [{ type: 'hl', x: 12, y: 8, w: 366, h: 90, pad: 4, color: C.amber, a: prog5(t, R + 0.85, R + 1.1), r: 20 }] });
  let back = box(0, 0, 1920, 1080, 0, C.paper) + iris(560, 540, prog5(t, R, R + 0.5, E5.out), '#d6f3ea');
  let front = stat(1000, 300, '매장 호출 → 휴대폰에 바로', '154번', '준비 완료', '#11845b', prog5(t, R + 0.9, R + 1.15), 180);
  if (t > R + 1.15) {
    const b0 = Math.floor((t - 65.76) / BEAT), u = (t - 65.76) / BEAT - b0;
    if (b0 >= 0) for (let i = 0; i < 10; i++) {          // a ring of dashes bursts from the check mark on every beat
      const ang = (i / 10) * Math.PI * 2 + (b0 % 2) * 0.31, r0 = 82 + 70 * E5.out(u), r1 = r0 + 34 * (1 - u);
      front += `<path d="M${r2(1790 + Math.cos(ang) * r0)} ${r2(410 + Math.sin(ang) * r0)} L${r2(1790 + Math.cos(ang) * r1)} ${r2(410 + Math.sin(ang) * r1)}" stroke="${i % 2 ? C.amber : C.mint}" stroke-width="10" stroke-linecap="round" opacity="${r2(1 - u)}"/>`;
    }
    const ck = prog5(t, R + 1.15, R + 1.5, E5.out);
    front += `<g transform="translate(1790,410)"><circle r="64" fill="#11845b"/><path d="M-28 2 L-8 22 L30 -20" stroke="#fff" stroke-width="14" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="90" stroke-dashoffset="${r2(90 * (1 - ck))}"/></g>`;
  }
  front += `<g opacity="${r2(prog5(t, R + 1.3, R + 1.55) * (1 - out))}">${T5(1000, 760, '호출 모니터 앞에서', 36, { fill: C.ink2, w: 700 })}${T5(1000, 812, '계속 서 있지 않아도 돼요', 36, { fill: C.ink2, w: 700 })}</g>`;
  if (out > 0) front += `<rect width="1920" height="1080" fill="${C.paper}" opacity="${r2(out)}"/>`;
  return { back, front, html: chip('실제 FLOWEAT 앱 화면', '앱을 열어 두면 매장 호출이 화면에 표시', a * (1 - out)) };
}

// ------------------------------------------------------------------ D · ending: lunch, then every motif gathers into the logo (69.12–75)
function secEnd(t) {
  const tq = Q12(t);
  let back, front = '', html = '';
  const gather = prog5(t, 70.56, T.lock, E5.inOut);
  if (t < 70.8) {
    back = tableScene(t, 'eat');
    const cheer = E5.back(clamp5((t - T.end - 0.3) / 0.3));
    back += `<g transform="translate(960,280) scale(${r2(cheer)})">${T5(0, 0, '맛있게, 제시간에.', 96, { anchor: 'middle', w: 900 })}</g>`;
  } else back = box(0, 0, 1920, 1080, 0, C.paper);
  // motifs fly in on 16ths and converge: 12:00 digits, queue heads, table tiles, QR blocks, the phone
  if (t >= 70.56) {
    back += `<rect width="1920" height="1080" fill="${C.blue}" opacity="${r2(prog5(t, 70.56, 71.0))}"/>`;
    const rg = prog5(t, 70.8, 71.4, E5.out) * (1 - gather);
    if (rg > 0) back += `<ellipse cx="960" cy="430" rx="${r2(460 * (1 - gather))}" ry="${r2(300 * (1 - gather))}" fill="none" stroke="#ffffff" stroke-opacity=".25" stroke-width="4" stroke-dasharray="${r2(2400 * rg)} 4000"/>`;
    const items = [];
    '12:00'.split('').forEach((ch, i) => items.push({ kind: 'd', ch, sx: 300 + i * 120, sy: -120 }));
    for (let i = 0; i < 6; i++) items.push({ kind: 'h', sx: -80, sy: 220 + i * 120, c: pal(3 + i) });
    for (let i = 0; i < 5; i++) items.push({ kind: 't', sx: 2000, sy: 200 + i * 150 });
    for (let i = 0; i < 6; i++) items.push({ kind: 'q', sx: 600 + i * 140, sy: 1180 });
    items.forEach((it, i) => {
      const t0 = 70.56 + (i % 16) * BEAT / 8;
      const u = clamp5((t - t0) / 0.5);
      const orbit = E5.out(u), conv = gather;
      const ang = (i / items.length) * Math.PI * 2 + (t - 70.56) * 1.4 - 3.88;   // offset: the 12:00 digits pass over the top, reading left → right     // an even ring that spins and closes into the logo
      const ox = 960 + Math.cos(ang) * 460 * (1 - conv), oy = 430 + Math.sin(ang) * 300 * (1 - conv);
      const x = lerp5(it.sx, ox, orbit), y = lerp5(it.sy, oy, orbit);
      const s = lerp5(1.35, 0.2, conv);
      if (u <= 0 || conv >= 0.98) return;
      let g = '';
      if (it.kind === 'd') g = T5(0, 30, it.ch, 110, { anchor: 'middle', fill: '#fff', w: 900 });
      if (it.kind === 'h') g = `<circle r="30" fill="${it.c.top}"/><circle cy="-6" r="20" fill="${it.c.hair}"/>`;
      if (it.kind === 't') g = `<rect x="-60" y="-34" width="120" height="68" rx="16" fill="#d8b48c"/>`;
      if (it.kind === 'q') g = `<rect x="-26" y="-26" width="52" height="52" rx="6" fill="#fff"/><rect x="-14" y="-14" width="28" height="28" fill="${C.ink}"/>`;
      front += `<g transform="translate(${r2(x)},${r2(y)}) scale(${r2(s)}) rotate(${r2((1 - orbit) * 90)})" opacity="${r2(1 - conv * 0.6)}">${g}</g>`;
    });
  }
  if (t >= T.lock - 0.06) {
    const lt = t - T.lock;
    const lg = E5.back(clamp5((lt + 0.06) / 0.3));
    if (lt < 0.5) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, u = E5.out(clamp5(lt / 0.5)); front += `<path d="M${r2(960 + Math.cos(a) * (130 + 420 * u))} ${r2(430 + Math.sin(a) * (130 + 420 * u))} L${r2(960 + Math.cos(a) * (180 + 500 * u))} ${r2(430 + Math.sin(a) * (180 + 500 * u))}" stroke="${C.amber}" stroke-width="14" stroke-linecap="round" opacity="${r2(1 - u)}"/>`; }
    front += `<g transform="translate(960,400) scale(${r2(lg)})"><rect x="-110" y="-110" width="220" height="220" rx="56" fill="#fff"/><image href="floweat.svg" x="-80" y="-80" width="160" height="160"/></g>`;
    front += T5(960, 640, 'FLOWEAT', 150, { anchor: 'middle', fill: '#fff', w: 900, ls: -2, op: prog5(lt, 0.1, 0.3) });
    front += T5(960, 760, window.END_SLOGAN || '올라가기 전에, 알 수 있도록.', 66, { anchor: 'middle', fill: '#fff', w: 800, op: prog5(lt, 0.4, 0.7) });
    if (!window.NO_END_CREDITS) front += T5(960, 1020, '음악 “Disco Ain’t Old School” Michael Ramir C. (Mixkit) · 내레이션 AI 음성 합성(Supertonic 3, 임시) · FLOWEAT 데모, 일부 수치는 시뮬레이션', 22, { anchor: 'middle', fill: '#c9d4ff', w: 600, op: prog5(lt, 0.7, 1.0) });
  }
  return { back, front, html };
}


// ------------------------------------------------------------------ v3 scenes (virtual source time ≥ 110, see timing table)
// how the wait is computed — wording follows the app's own "어떻게 계산하나요?" text (src/app/(student)/app/page.tsx, core/predict/eta.ts)
const MON = { w: 1200, h: 675, frame: 'card', radius: 14 };
const invNorm = (p) => {            // Acklam's inverse normal CDF (enough for an illustrative graph)
  const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924];
  const b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857];
  const c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878];
  const d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
  const q = Math.min(p, 1 - p);
  let x;
  if (q < 0.02425) { const r = Math.sqrt(-2 * Math.log(q)); x = (((((c[0] * r + c[1]) * r + c[2]) * r + c[3]) * r + c[4]) * r + c[5]) / ((((d[0] * r + d[1]) * r + d[2]) * r + d[3]) * r + 1); }
  else { const r = q - 0.5, r2_ = r * r; x = (((((a[0] * r2_ + a[1]) * r2_ + a[2]) * r2_ + a[3]) * r2_ + a[4]) * r2_ + a[5]) * r / (((((b[0] * r2_ + b[1]) * r2_ + b[2]) * r2_ + b[3]) * r2_ + b[4]) * r2_ + 1); return p < 0.5 ? x : -x; }
  return p < 0.5 ? x : -x;
};
// 120 illustrative outcomes whose middle 60 % is exactly 1–4 min (the range the app shows for this line)
const SIMS = Array.from({ length: 120 }, (_, i) => Math.exp(Math.log(2) + 0.824 * invNorm((i + 0.5) / 120)));
const SIM_ORDER = SIMS.map((v, i) => [Math.sin(i * 12.9898) * 43758.5453 % 1, i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
function termCard(x, y, w, h, a, icon, big, label, sub, col) {
  if (a <= 0) return '';
  const k = E5.back(clamp5(a));
  return `<g transform="translate(${x + w / 2},${y + h / 2}) scale(${r2(k)}) translate(${-w / 2},${-h / 2})" opacity="${r2(clamp5(a * 2))}">${box(0, 0, w, h, 30, '#fff', 'filter="url(#sh)"')}${box(0, 0, w, 12, 6, col)}${icon}${T5(28, 150, big, 58, { fill: col, w: 900 })}${T5(28, 196, label, 26, { w: 800 })}${sub ? T5(28, 230, sub, 21, { fill: C.ink2, w: 600 }) : ''}</g>`;
}
function secWaitCalc(t) {
  const lt = t - 110;
  let back = box(0, 0, 1920, 1080, 0, C.paper), front = '', html = '';
  front += T5(135, 175, '예상 대기 시간은 이렇게 계산해요', 50, { w: 900, op: prog5(lt, 0, 0.2) });
  const W = 360, Hh = 250, X0 = 135, GAP = 70, Y = lerp5(400, 230, prog5(lt, BAR - 0.24, BAR + 0.12, E5.inOut));
  const heads = (n, col) => Array.from({ length: n }, (_, i) => `<circle cx="${40 + i * 34}" cy="62" r="14" fill="${col}"/>`).join('');
  const icons = [
    heads(4, C.amber) + `<circle cx="${40 + 4 * 34 + 10}" cy="62" r="14" fill="none" stroke="${C.blue}" stroke-width="4" stroke-dasharray="5 4"/>`,
    `<circle cx="44" cy="62" r="14" fill="${C.blue}"/><circle cx="78" cy="62" r="14" fill="${C.blue}"/><rect x="112" y="46" width="34" height="40" rx="5" fill="#fff" stroke="${C.ink}" stroke-width="4"/><path d="M119 58h20M119 68h14" stroke="${C.ink}" stroke-width="3"/>`,
    `<circle cx="62" cy="66" r="26" fill="none" stroke="${C.mint}" stroke-width="6"/><path d="M62 66 L${r2(62 + 18 * Math.sin(lt * 4))} ${r2(66 - 18 * Math.cos(lt * 4))}" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/><rect x="54" y="30" width="16" height="8" rx="3" fill="${C.ink}"/>`,
    `<path d="M40 38 h44 l-18 28 l18 28 h-44 l18 -28z" fill="none" stroke="${C.coral}" stroke-width="5" stroke-linejoin="round"/><path d="M50 88 h24 l-12 -14z" fill="${C.coral}"/>`,
  ];
  const terms = [['4명', '줄 선 사람 수', '주문 중인 1명은 빼고', C.amber], ['× 건수', '사람당 결제 건수', '일행은 한 번에 결제해 1보다 작아요', C.blue], ['51초', '이 키오스크 한 건 평균', '최근 30분 결제 시간', '#11845b'], ['+ 남은 시간', '지금 주문 중인 사람', '끝날 때까지 남은 시간', C.coral]];
  terms.forEach(([big, label, sub, col], i) => {
    const x = X0 + i * (W + GAP);
    front += termCard(x, Y, W, Hh, (lt - i * BEAT) / 0.24, icons[i], big, label, sub, col);
    if (i < 3) front += T5(x + W + GAP / 2, Y + Hh / 2 + 22, i === 2 ? '+' : '×', 64, { anchor: 'middle', fill: C.ink2, w: 900, op: prog5(lt, i * BEAT + 0.2, i * BEAT + 0.4) });
  });
  // 400-run simulation, drawn as 120 illustrative outcomes stacking into a histogram (on the second bar)
  const g0 = BAR, gx0 = 135, gx1 = 1105, gy = 990, binW = (gx1 - gx0) / 24;   // 24 bins of 20 s: 0–8 min
  const ga = prog5(lt, g0 - 0.1, g0 + 0.1);
  if (ga > 0) {
    front += `<g opacity="${r2(ga)}">${T5(gx0, 600, '400번 모의 계산 → 가운데 60%', 34, { w: 900 })}${T5(gx0 + 520, 600, '설명용 그래프', 24, { fill: C.ink2, w: 700 })}<path d="M${gx0} ${gy} H${gx1}" stroke="${C.ink}" stroke-width="4"/>`;
    for (let m = 0; m <= 8; m++) front += T5(gx0 + m * 3 * binW, gy + 40, `${m}분`, 24, { anchor: 'middle', fill: C.ink2, w: 700 });
    front += '</g>';
    const band = prog5(lt, g0 + 1.2, g0 + 1.45, E5.snap);
    if (band > 0) front += `<rect x="${r2(gx0 + 3 * binW)}" y="640" width="${r2(9 * binW * band)}" height="${gy - 640}" fill="${C.blue}" opacity=".12"/><path d="M${r2(gx0 + 3 * binW)} 640 V${gy} M${r2(gx0 + 12 * binW)} 640 V${gy}" stroke="${C.blue}" stroke-width="4" stroke-dasharray="10 8" opacity="${r2(band)}"/>`;
    const counts = new Array(24).fill(0);
    SIM_ORDER.forEach((idx, k) => {
      const tk = g0 + 0.05 + k * (1.1 / 120);
      const u = clamp5((t - 110 - tk) / 0.18);
      if (u <= 0) return;
      if (SIMS[idx] >= 8) return;
      const bin = Math.floor(SIMS[idx] * 3);
      const h = counts[bin]++;
      const x = gx0 + (bin + 0.5) * binW, y = gy - 12 - h * 17;
      const inBand = SIMS[idx] >= 1 && SIMS[idx] <= 4;
      front += `<circle cx="${r2(x)}" cy="${r2(lerp5(620, y, E5.in(u)))}" r="8" fill="${band > 0.5 && inBand ? C.blue : '#9aa3b5'}"/>`;
    });
    const ra = E5.back(clamp5((lt - g0 - 1.44) / 0.3));
    if (ra > 0) front += `<g transform="translate(${r2(gx0 + 7.5 * binW)},690) scale(${r2(ra)})">${box(-110, -44, 220, 88, 44, C.blue)}${T5(0, 18, '1–4분', 52, { anchor: 'middle', fill: '#fff', w: 900 })}</g>`;
  }
  // the same numbers in the real app (simulation data): the line's cell and its average transaction time
  const pa = prog5(lt, g0 + 0.96, g0 + 1.2);
  if (pa > 0) {
    panel('mini', { ...PHONE, src: `${CAP}home_L2.png`, focus: [24, 459, 173, 96], rect: [1240, 640, 520, 290], alpha: pa, clip: true, clipR: 22 });
    panel('mini2', { ...PHONE, src: `${CAP}home_L2.png`, focus: [20, 662, 350, 40], rect: [1240, 950, 520, 60], alpha: pa, clip: true, clipR: 14 });
    front += T5(1240, 620, '실제 앱 · 같은 줄 (시뮬레이션 값)', 26, { fill: C.blue, w: 800, op: pa });
  }
  html += chip('설명용 그림 · 대기 시간 계산', "앱의 '어떻게 계산하나요?' 설명 기준 · 값은 시뮬레이션", prog5(lt, 0.1, 0.4));
  return { back, front, html };
}

// table rules — follows the app's explanation and the vision analysis (core/vision/analysis.ts): person/bag → occupied,
// tableware only → uncertain, long occlusion → uncertain, nothing → apparently empty
function ruleIcon(kind) {
  let g = `<rect x="-58" y="-34" width="116" height="68" rx="14" fill="#d8b48c"/>`;
  if (kind === 'person') g += `<circle cx="0" cy="-58" r="22" fill="${C.coral}"/><circle cx="0" cy="-64" r="13" fill="#3b2a20"/>`;
  if (kind === 'bag') g += `<rect x="-26" y="-74" width="52" height="40" rx="10" fill="${C.ink2}"/><path d="M-12 -74 q12 -18 24 0" stroke="${C.ink2}" stroke-width="6" fill="none"/>`;
  if (kind === 'ware') g += `<circle cx="-20" cy="-4" r="16" fill="#fff"/><circle cx="22" cy="6" r="12" fill="#fff"/><circle cx="26" cy="-14" r="8" fill="#cfe3f5"/>`;
  if (kind === 'cover') g += `<rect x="-30" y="-92" width="60" height="150" rx="30" fill="${C.blue}" opacity=".85"/><circle cx="0" cy="-104" r="22" fill="${C.blue}"/>`;
  return g;
}
function secTableRules(t) {
  const lt = t - 120;
  let back = box(0, 0, 1920, 1080, 0, C.paper), front = '', html = '';
  front += T5(160, 170, '자리는 이렇게 판정해요', 50, { w: 900, op: prog5(lt, 0, 0.2) });
  const rows = [['person', '사람이 앉아 있으면', '사용 중', C.coral, false], ['bag', '가방·짐만 놓여 있어도', '사용 중', C.coral, false],
    ['ware', '그릇·컵만 남아 있으면', '판단 어려움', '#7b8494', true], ['cover', '서 있는 사람이 오래 가리면', '판단 어려움', '#7b8494', true],
    ['empty', '아무것도 없으면', '비어 보임', '#11845b', false]];
  rows.forEach(([kind, cond, res, col, dash], i) => {
    const a = (lt - 0.24 - i * BEAT * 1.25) / 0.24;
    if (a <= 0) return;
    const k = E5.snap(clamp5(a)), y = 230 + i * 158, dx = (1 - k) * 80;
    const last = i === 4, hi = last ? prog5(lt, 3.12, 3.36) : 0;
    front += `<g transform="translate(${r2(dx)},0)" opacity="${r2(k)}">${box(150, y, 1620, 136, 30, last && hi > 0 ? '#d6f3ea' : '#fff', 'filter="url(#sh)"')}<g transform="translate(270,${y + 84}) scale(.9)">${ruleIcon(kind)}</g>${T5(380, y + 84, cond, 40, { w: 800 })}<path d="M1060 ${y + 70} h150" stroke="${C.ink2}" stroke-width="6" stroke-linecap="round"/><path d="M1200 ${y + 56} l22 14 l-22 14z" fill="${C.ink2}"/><rect x="1260" y="${y + 34}" width="${last ? 260 : 300}" height="72" rx="36" fill="${col}${dash ? '00' : ''}" stroke="${col}" stroke-width="5" ${dash ? 'stroke-dasharray="14 10"' : ''}/>${T5(1260 + (last ? 130 : 150), y + 83, res, 34, { anchor: 'middle', fill: dash ? col : '#fff', w: 900 })}</g>`;
  });
  const fa = prog5(lt, 3.2, 3.45);
  if (fa > 0) front += T5(1640, 1040, '빈자리로 세는 건 이 경우뿐', 30, { fill: '#11845b', w: 900, anchor: 'middle', op: fa });
  html += chip('설명용 그림 · 자리 판정 규칙', "앱의 '어떻게 계산하나요?' 설명과 분석 코드 기준", prog5(lt, 0.1, 0.4));
  return { back, front, html };
}

// the call monitor: everyone staring up at it vs. sitting down with the app open (QR linked)
function secMonitor(t) {
  const lt = t - 130, tq = Q12(t);
  let back = '', front = '', html = '';
  const sw = prog5(lt, BAR - 0.18, BAR + 0.12, E5.inOut);          // diagonal wipe into the table on the second downbeat
  // bar 1: the crowd in front of the monitor (real demo monitor screen, other shops' columns only — 154 is not called yet)
  let A = box(0, 0, 1920, 1080, 0, '#efe9dc') + box(0, 700, 1920, 380, 0, '#e3dccd');
  A += box(500, 40, 920, 540, 24, C.ink);
  back += A;
  const push = 1 + 0.03 * clamp5(lt / BAR);
  if (sw < 1) panel('mon', { ...MON, src: `${CAP}m0_monitor.png`, focus: [255, 15, 925, 575], rect: [530 - 10 * push, 66, 860 * push, 488], alpha: 1, z: 1, clip: true, clipR: 10 });
  let crowd = '';
  const people = [[380, 1130, 1.05, 31], [640, 1170, 1.15, 32], [900, 1150, 1.1, 33], [1160, 1180, 1.15, 34], [1420, 1140, 1.05, 35], [1660, 1160, 1.1, 36], [260, 1010, 0.8, 37], [780, 990, 0.8, 38], [1060, 1000, 0.82, 39], [1540, 990, 0.8, 40]];
  people.sort((a, b) => a[1] - b[1]).forEach(([x, y, sc, i]) => {
    const look = (Math.floor(tq / 0.5) + i) % 3;
    crowd += kid(pal(i), { x: x + Math.sin(tq * 3 + i) * 4, y: y - (i % 2 ? 8 * Math.abs(Math.sin(tq * 4 + i)) : 0), s: sc, back: look !== 0, turn: look === 0 ? (i % 2 ? 0.4 : -0.4) : 0, gaze: [0, -1], mouth: 'hmm', noShadow: true, blink: blinkAt(tq, i) });
  });
  back += crowd;
  front += `<g opacity="${r2(prog5(lt, 0.2, 0.45) * (1 - sw))}">${box(60, 640, 620, 120, 28, '#fff', 'filter="url(#sh)"')}${T5(96, 694, '호출 모니터 앞에서', 34, { fill: C.ink2, w: 800 })}${T5(96, 742, '계속 쳐다보며 기다리기', 40, { w: 900 })}</g>`;
  const x1 = prog5(lt, 1.2, 1.44, E5.snap);
  if (x1 > 0 && sw < 1) front += `<path d="M84 730 L${r2(84 + 580 * x1)} 730" stroke="${C.coral}" stroke-width="10" stroke-linecap="round"/>`;
  html += chip('매장 호출 모니터 (모의)', '실제 데모 화면 · 다른 매장 번호', prog5(lt, 0.1, 0.35) * (1 - sw));
  // bar 2: sitting at the table, the phone lies face-up — the app shows the call (when it is open)
  if (sw > 0) {
    const cx = lerp5(-300, 2400, sw);
    front += `<defs><clipPath id="wipe"><path d="M-400 -100 L${r2(cx)} -100 L${r2(cx - 500)} 1180 L-400 1180Z"/></clipPath></defs><g clip-path="url(#wipe)">${tableScene(63.0 + lt - BAR, 'chat')}`;
    const ga = prog5(lt, BAR + 0.3, BAR + 0.6);
    front += `<circle cx="960" cy="900" r="${r2(70 + 14 * pulse(t, 0))}" fill="${C.mint}" opacity="${r2(0.25 * ga)}"/>`;
    front += `<g opacity="${r2(ga)}">${box(1250, 150, 600, 150, 30, '#fff', 'filter="url(#sh)"')}${box(1250, 150, 12, 150, 6, C.mint)}${T5(1286, 210, '앉아서 기다리기', 44, { fill: '#11845b', w: 900 })}${T5(1286, 262, '앱을 열어 두면 호출이 폰 화면에 떠요', 28, { fill: C.ink2, w: 700 })}</g></g>`;
    html = chip('FLOWEAT 앱 · 시연용 QR로 연결된 주문', '앱 화면에 호출 표시 · 푸시 알림 아님', prog5(lt, BAR + 0.2, BAR + 0.45));
  }
  return { back, front, html };
}

// ------------------------------------------------------------------ dispatcher
// v2 timing (~90 s, user notes: the opening question "줄은 길고… 앉을 자리는… 없고" and the core demo passed too fast).
// The film is drawn in v1 "source" time; this table (same as timing.json) maps film time → source time.
// Rows: [film_start, src_start, src_end, speed]; speed 0.5 = that stretch is shown twice as long. Rows start on bars.
const SEGS = [[0.0, 0, 5.76, 1], [5.76, 5.76, 9.6, 0.5], [13.44, 9.6, 15.36, 1], [19.2, 15.36, 17.28, 0.5], [23.04, 17.28, 24.96, 1], [30.72, 32.64, 34.56, 0.5], [34.56, 110, 113.84, 1], [38.4, 36.48, 38.4, 0.5], [42.24, 38.4, 42.24, 1], [46.08, 42.24, 44.16, 0.5], [49.92, 120, 123.84, 1], [53.76, 46.08, 48.0, 0.5], [57.6, 48.0, 51.84, 1], [61.44, 53.76, 57.6, 0.5], [69.12, 57.6, 59.52, 0.5], [72.96, 59.52, 61.44, 1], [74.88, 130, 133.84, 1], [78.72, 64.32, 65.28, 0.5], [80.64, 65.28, 69.12, 1], [84.48, 71.04, 75.04, 1]];
window.SLOW_RANGES = SEGS.filter((r) => r[3] < 1).map((r) => [r[1], r[2]]);
function filmToSource(t) {
  let row = SEGS[0];
  for (const r of SEGS) if (t >= r[0] - 1e-6) row = r;
  return Math.min(row[2], row[1] + (t - row[0]) * row[3]);
}
window.filmToSource = filmToSource;
window.renderAt = async (tFilm) => {
  const t = filmToSource(tFilm);
  for (const id in panels) panels[id].used = false;
  let r = null;
  if (t >= 130) r = secMonitor(t);
  else if (t >= 120) r = secTableRules(t);
  else if (t >= 110) r = secWaitCalc(t);
  else if (t < T.logo) opRender(t);
  else if (t < T.qex) r = secApp(t);
  else if (t < T.qsep) r = secQueueExplain(t);
  else if (t < T.qreal) r = { back: box(0, 0, 1920, 1080, 0, '#eef1f7'), front: sepCard(t, T.qsep, '테스트 영상 · 실제 추론', '왼쪽 안쪽(L3) 줄 · 앞의 설명 그림(L2 4명)과 다른 영상 · 학교 CCTV 아님'), html: '' };
  else if (t < T.tex) r = analysisPanels(t, true);
  else if (t < T.tsep) r = secTableExplain(t);
  else if (t < T.treal) r = { back: box(0, 0, 1920, 1080, 0, '#eef1f7'), front: sepCard(t, T.tsep, '테스트 영상 · 실제 추론', '테이블 4개 · 앞의 설명 그림(테이블 10개)과 다른 영상 · 학교 CCTV 아님'), html: '' };
  else if (t < T.arrive) r = analysisPanels(t, false);
  else if (t < T.kiosk) r = secArrive(t);
  else if (t < T.qr) r = secKiosk(t);
  else if (t < T.chat) r = secQR(t);
  else if (t < T.call) r = { back: tableScene(t, 'chat'), front: '', html: '' };
  else if (t < T.ready) r = secCall(t);
  else if (t < T.end) r = secReady(t);
  else r = secEnd(t);
  if (r) { document.getElementById('s').innerHTML = r.back; fgSvg.innerHTML = '<defs><filter id="sh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="14" stdDeviation="18" flood-color="#141b2d" flood-opacity=".16"/></filter></defs>' + r.front; ui.innerHTML = r.html; }
  else { fgSvg.innerHTML = ''; ui.innerHTML = ''; }
  for (const id in panels) if (!panels[id].used) panels[id].el.style.display = 'none';
  await Promise.all(pending.splice(0).map((im) => (im.complete && im.naturalWidth ? Promise.resolve() : im.decode().catch(() => {}))));
  await Promise.all(Object.values(panels).filter((p) => p.used).map((p) => p.img.decode().catch(() => {})));
  return true;
};
