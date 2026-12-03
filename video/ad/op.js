// FLOWEAT V5 — opening (0–13.44 s). Grid: 125 BPM, beat 0.48 s, bar 1.92 s (music: Disco Ain't Old School, Mixkit).
// Type, camera and transitions run at 30 fps; character poses step at 12 fps (Headspace narrative rate).
/* global kid, V5C, HERO5, FRIEND5, pal, E5, clamp5, lerp5, prog5 */
const BEAT = 0.48, BAR = 1.92;
const S = { s1: 0, s2: BAR, s3: 2 * BAR, s4: 3 * BAR, s5: 4 * BAR, rw: 5 * BAR, hold: 5 * BAR + BEAT, rev: 6 * BAR, end: 7 * BAR };
// film5 plays some stretches at half speed (window.SLOW_RANGES, source time): there the 12 fps acting steps at 1/24 s of source time so it stays 12 fps on screen
const Q12 = (t) => { const r = (window.SLOW_RANGES || []).some(([a, b]) => t >= a && t < b) ? 24 : 12; return Math.floor(t * r + 1e-6) / r; };
const F = 'font-family="Pretendard Variable, Pretendard, sans-serif"';
const r2 = (v) => Math.round(v * 100) / 100;
const C = V5C;
const blinkAt = (t, seed) => { const per = 2.7 + (seed % 5) * 0.4; const ph = (t + seed * 0.37) % per; return ph < 0.1 ? 1 : 0; };
function txt(x, y, s, size, o = {}) {
  return `<text x="${r2(x)}" y="${r2(y)}" ${F} font-size="${size}" font-weight="${o.w ?? 900}" fill="${o.fill ?? '#fff'}" text-anchor="${o.anchor ?? 'middle'}" letter-spacing="${o.ls ?? -0.03 * size}" ${o.op !== undefined ? `opacity="${r2(o.op)}"` : ''} ${o.tf ? `transform="${o.tf}"` : ''}>${s}</text>`;
}
const box = (x, y, w, h, r, fill, extra = '') => `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${r}" fill="${fill}" ${extra}/>`;

// ------------------------------------------------------------------ shot 1–2: 12:00 → stairs → portal
const DIG = [{ ch: '1', x: 520 }, { ch: '2', x: 800 }, { ch: ':', x: 1000 }, { ch: '0', x: 1200 }, { ch: '0', x: 1500 }];
const FS = 470, BASE = 700;            // glyph size and baseline
const STEP = [[380, 830, 300], [680, 720, 300], [980, 610, 300]]; // x, top, width (from '1','2','0')
const PORTAL = { x: 1400, y: 470, rx: 120, ry: 170, sw: 64 };       // the last '0' stands up as a doorway

function shot12(t) {
  let g = box(0, 0, 1920, 1080, 0, C.blue);
  // light rays from the clock strike
  const ray = prog5(t, 0, 0.5, E5.out);
  if (t < 0.6) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, r0 = 380 + ray * 200, r1 = r0 + 90 * (1 - ray);
    g += `<path d="M${r2(960 + Math.cos(a) * r0)} ${r2(540 + Math.sin(a) * r0)} L${r2(960 + Math.cos(a) * r1)} ${r2(540 + Math.sin(a) * r1)}" stroke="${C.amber}" stroke-width="14" stroke-linecap="round" opacity="${r2(1 - ray)}"/>`;
  }
  const m = prog5(t, S.s2, S.s2 + 0.34, E5.snap); // digits → steps
  // steps (from 1, 2, 0)
  [0, 1, 3].forEach((di, si) => {
    const d = DIG[di];
    const land = E5.back(clamp5((t - di * 0.12) / 0.24));
    if (land <= 0) return;
    const sq = 1 - 0.12 * Math.sin(Math.PI * clamp5((t - di * 0.12 - 0.2) / 0.16));
    const ant = t > S.s2 - 0.3 && t < S.s2 ? 1 - 0.1 * prog5(t, S.s2 - 0.3, S.s2 - 0.05) : 1;
    if (m < 1) {
      const y = BASE - (1 - land) * 420;
      g += `<g transform="translate(${d.x},${r2(y)}) scale(${r2(1 + (1 - sq) * 0.5)},${r2(sq * ant)})" opacity="${r2(1 - m)}">${txt(0, 0, d.ch, FS)}</g>`;
    }
    if (m > 0) {
      const gb = [d.x - 140, BASE - 360, 280, 360];
      const st = STEP[si];
      const tgt = [st[0], st[1], st[2], 1080 - st[1]];
      const b = gb.map((v, i) => lerp5(v, tgt[i], m));
      g += box(b[0], b[1], b[2], b[3], 28 * m + 8, '#fff', `opacity="${r2(Math.min(1, m * 3))}"`);
      g += box(b[0], b[1], b[2], 26 * m, 0, C.blueSoft, `opacity="${r2(m)}"`);
    }
  });
  // the last 0 → portal ring (its hole shows the cafeteria)
  const d0 = DIG[4];
  const land0 = E5.back(clamp5((t - 4 * 0.12) / 0.24));
  if (land0 > 0) {
    const zoom = prog5(t, 3.42, S.s3 + 0.06, E5.in);
    const px = lerp5(d0.x, PORTAL.x, m), py = lerp5(BASE - 180, PORTAL.y, m);
    if (m < 1) g += `<g transform="translate(${d0.x},${r2(BASE - (1 - land0) * 420)})" opacity="${r2(1 - m)}">${txt(0, 0, '0', FS)}</g>`;
    if (m > 0) {
      const peek = prog5(t, 2.6, 3.2);
      g += `<defs><clipPath id="hole"><ellipse cx="${r2(px)}" cy="${r2(py)}" rx="${PORTAL.rx}" ry="${PORTAL.ry}"/></clipPath></defs>`;
      if (peek > 0) g += `<g clip-path="url(#hole)" opacity="${r2(peek)}"><g transform="translate(${r2(px)},${r2(py)}) scale(0.16) translate(-960,-540)">${cafeteria(S.s3, true)}</g></g>`;
      g += `<ellipse cx="${r2(px)}" cy="${r2(py)}" rx="${PORTAL.rx + PORTAL.sw / 2}" ry="${PORTAL.ry + PORTAL.sw / 2}" fill="none" stroke="#fff" stroke-width="${PORTAL.sw}" opacity="${r2(Math.min(1, m * 3))}"/>`;
      g += box(px - 150, py + PORTAL.ry + 30, 300, 1080, 28, '#fff', `opacity="${r2(m)}"`);
    }
    void zoom;
  }
  // colon dots → the two friends
  const pop = prog5(t, S.s2 + 0.1, S.s2 + 0.38, E5.back);
  if (t < S.s2 + 0.12) {
    const land = E5.back(clamp5((t - 2 * 0.12) / 0.24));
    const blinkC = Math.floor(t / (BEAT / 2)) % 2 === 0 || t < 0.5 ? 1 : 0.35;
    const y = BASE - (1 - land) * 420;
    if (land > 0) {
      const fall = prog5(t, S.s2 - 0.2, S.s2 + 0.12, E5.in);
      for (const [k, dy] of [[0, -250], [1, -70]]) g += `<circle cx="${r2(lerp5(1000, 440 + k * 110, fall))}" cy="${r2(lerp5(y + dy, STEP[0][1] - 40, fall))}" r="${r2(lerp5(38, 30, fall))}" fill="#fff" opacity="${blinkC}"/>`;
    }
  } else {
    // run up the steps, hopping on 8th notes, into the portal
    const tq = Q12(t);
    const path = [[440, STEP[0][1]], [740, STEP[1][1]], [1040, STEP[2][1]], [1270, STEP[2][1]], [PORTAL.x, PORTAL.y + 120]];
    const actor = (spec, delay, seed) => {
      const u = clamp5((t - S.s2 - BEAT / 2 - delay) / (4 * BEAT / 2));
      const seg = Math.min(3, Math.floor(u * 4)), k = u * 4 - seg;
      const a = path[seg], b = path[seg + 1];
      const x = lerp5(a[0], b[0], k), yb = lerp5(a[1], b[1], k) - Math.sin(Math.PI * k) * (seg < 2 ? 90 : 40);
      const sc = 0.9 * (seg === 3 ? 1 - 0.75 * k : 1) * lerp5(0.5, 1, pop);
      if (sc < 0.05) return '';
      return kid(spec, { x, y: yb, s: sc, run: u < 1 ? (tq * 2.6 + seed) % 1 : null, lean: 10, mouth: 'grin', gaze: [1, -0.3], blink: blinkAt(tq, seed) });
    };
    g += actor(FRIEND5, 0.12, 0.4) + actor(HERO5, 0, 0);
  }
  // words: 점심시간, / 시작!
  const w1 = prog5(t, 0.6, 0.78, E5.snap), w2 = E5.back(clamp5((t - 1.08) / 0.22));
  const wo = 1 - prog5(t, S.s2 - 0.2, S.s2 + 0.05);
  if (w1 > 0 && wo > 0) g += txt(860, 960 + (1 - w1) * 40, '점심시간,', 96, { fill: C.amber, op: w1 * wo, w: 800 });
  if (w2 > 0 && wo > 0) g += `<g transform="translate(1260,975) scale(${r2(0.6 + 0.4 * w2)})" opacity="${r2(wo)}">${txt(0, 0, '시작!', 150)}</g>`;
  // portal zoom: scale the whole frame about the hole until the cafeteria fills it
  const z = prog5(t, 3.42, S.s3, E5.in);
  if (z > 0) {
    const sc = lerp5(1, 6.6, z);
    g = `<g transform="translate(${PORTAL.x},${PORTAL.y}) scale(${r2(sc)}) translate(${-PORTAL.x},${-PORTAL.y})">${g}</g>`;
  }
  return g;
}

// ------------------------------------------------------------------ cafeteria (2.5D layers)
const STALLS = [['바비든든', C.amber], ['포포420', C.coral], ['가오슝', '#ff8a4d'], ['폭풍분식', C.lilac], ['갑찌개', C.mint], ['경성카츠', '#7f9cf5']];
function queue(n, x0, y0, dx, dy, s0, ds, seedBase) {
  const out = [];
  for (let i = 0; i < n; i++) out.push({ x: x0 + dx * i, y: y0 + dy * i, s: s0 + ds * i, sp: pal(seedBase + i), i });
  return out;
}
const QL = queue(5, 610, 600, -46, 34, 0.44, 0.03, 3);      // left: short (ordering + 4 waiting)
const QR = queue(12, 1270, 600, 50, 30, 0.44, 0.028, 21);   // right: long (ordering + 11 waiting)
function cafeteria(t, still, lanes) {
  const tq = still ? t : Q12(t);
  let g = box(0, 0, 1920, 1080, 0, C.paper);
  // back wall + stall signs
  g += box(0, 0, 1920, 430, 0, C.paper2);
  STALLS.forEach(([n, col], i) => { g += box(170 + i * 270, 120, 240, 74, 16, col) + txt(290 + i * 270, 170, n, 34, { w: 800, fill: i === 0 ? C.ink : '#fff' }); });
  g += box(120, 230, 1680, 130, 22, '#fff') + box(120, 330, 1680, 30, 0, '#e4ded2');
  for (let i = 0; i < 9; i++) g += `<circle cx="${220 + i * 190}" cy="275" r="22" fill="${C.paper2}"/>`;
  g += box(0, 430, 1920, 650, 0, '#efe9de');
  for (let i = -8; i <= 8; i++) g += `<path d="M${960 + i * 70} 430 L${960 + i * 260} 1080" stroke="#e6dfd2" stroke-width="3"/>`;
  for (const y of [470, 540, 640, 780, 960]) g += `<path d="M0 ${y} L1920 ${y}" stroke="#e6dfd2" stroke-width="2"/>`;
  // pendant lights
  for (let i = 0; i < 6; i++) g += `<path d="M${260 + i * 280} 0 L${260 + i * 280} 60" stroke="#c9c1b2" stroke-width="3"/><path d="M${230 + i * 280} 84 Q${260 + i * 280} 50 ${290 + i * 280} 84Z" fill="${C.ink}"/><ellipse cx="${260 + i * 280}" cy="86" rx="16" ry="5" fill="${C.amber}"/>`;
  // seated diners behind tables (back row), heads and shoulders over the table tops
  for (let i = 0; i < 9; i++) {
    const x = 170 + i * 200, y = 500;
    for (let k = 0; k < 2 + (i % 2); k++) g += kid(pal(60 + i * 3 + k), { x: x - 40 + k * 46, y: y + 40, s: 0.3, detail: 0, turn: k % 2 ? -0.4 : 0.4, back: (i + k) % 3 === 0, blink: blinkAt(tq, i + k), noShadow: true, arms: { l: [120, -60], r: [100 + 30 * Math.sin(tq * 3 + i + k), -70] } });
    g += box(x - 80, y, 160, 22, 8, '#d8b48c') + box(x - 70, y + 22, 140, 30, 4, '#c49b72');
  }
  // kiosks
  for (const [x, y] of [[650, 590], [1230, 590]]) g += box(x - 26, y - 170, 52, 170, 14, '#fff') + box(x - 18, y - 160, 36, 52, 6, C.blue);
  // walkers with trays (midground)
  for (let i = 0; i < 5; i++) {
    const ph = (tq * (0.07 + i * 0.012) + i * 0.29) % 1;
    const x = i % 2 ? lerp5(2000, -80, ph) : lerp5(-80, 2000, ph);
    g += kid(pal(40 + i), { x, y: 545 + i * 14, s: 0.38 + i * 0.01, run: (tq * 1.8 + i * 0.3) % 1, flip: i % 2 === 1, prop: 'tray', arms: { l: [80, -50], r: [80, -50] }, detail: 0, blink: blinkAt(tq, i), gaze: [i % 2 ? -1 : 1, 0], turn: i % 2 ? -0.6 : 0.6 });
  }
  // lane highlight under a line (which line are we talking about?)
  if (lanes) for (const [Q, col, kx, a] of [[QL, C.blue, 650, lanes.l || 0], [QR, C.coral, 1230, lanes.r || 0]]) {
    if (a <= 0) continue;
    const pts = [[kx, 596], ...Q.map((p) => [p.x, p.y - 6])];
    const d = 'M' + pts.map((q) => `${r2(q[0])} ${r2(q[1])}`).join(' L');
    g += `<path d="${d}" stroke="${col}" stroke-width="86" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="${r2(0.26 * a)}"/>`;
    g += `<path d="${d}" stroke="${col}" stroke-width="6" stroke-dasharray="2 16" stroke-linecap="round" fill="none" opacity="${r2(0.9 * a)}"/>`;
    g += `<ellipse cx="${kx}" cy="598" rx="${r2(70 + 14 * a)}" ry="${r2(22 + 4 * a)}" fill="none" stroke="${col}" stroke-width="7" opacity="${r2(a)}"/>`;
  }
  // queues (diagonal toward the camera: depth, not a posed row)
  const ppl = [...QL.map((p) => ({ ...p, side: -1 })), ...QR.map((p) => ({ ...p, side: 1 }))].sort((a, b) => a.y - b.y);
  for (const p of ppl) {
    const face = p.side < 0 ? 1 : -1;
    const look = Math.floor((tq + p.i * 0.7) / 1.4) % 3;
    const ord = p.i === 0;
    const pose = { x: p.x, y: p.y, s: p.s, detail: p.s > 0.6 ? 1 : 0, blink: blinkAt(tq, p.i + p.side * 7), noShadow: false };
    if (ord) Object.assign(pose, { turn: face * 0.7, flip: face < 0, arms: { r: [100 + (Math.floor(tq * 6) % 2) * 10, -30] } });
    else if (look === 0) Object.assign(pose, { back: true });
    else if (look === 1) Object.assign(pose, { turn: face * 0.6, gaze: [face, 0], mouth: 'flat' });
    else Object.assign(pose, { prop: p.i % 3 === 0 ? 'phone' : null, arms: p.i % 3 === 0 ? { r: [150, 30] } : undefined, turn: face * 0.2, gaze: [0, 0.6], mouth: 'flat' });
    g += kid(p.sp, pose);
  }
  return g;
}
function fgSilhouettes(t, k = 1, spread = 0) {
  const dx = (t - S.s3) * 18 * k + spread;
  let g = '';
  for (const [x, y, r] of [[120 - dx, 1010, 150], [330 - dx, 1080, 120], [1700 + dx * 0.8, 1000, 160], [1880 + dx * 0.8, 1080, 120]]) {
    g += `<circle cx="${r2(x)}" cy="${r2(y - r * 1.25)}" r="${r2(r * 0.62)}" fill="${C.ink}"/><path d="M${r2(x - r)} ${r2(y + 40)} Q${r2(x - r)} ${r2(y - r * 0.6)} ${r2(x)} ${r2(y - r * 0.62)} Q${r2(x + r)} ${r2(y - r * 0.6)} ${r2(x + r)} ${r2(y + 40)}Z" fill="${C.ink}"/>`;
  }
  return g;
}
function shot3(t) {
  const k = prog5(t, S.s3, S.s3 + 0.9, E5.expo);
  const sc = lerp5(1.5, 1.0, k);
  let g = `<g transform="translate(960,560) scale(${r2(sc)}) translate(-960,-560)">${cafeteria(t)}`;
  // the duo arrives from the bottom (backs), stops, the hero looks left, right
  const tq = Q12(t);
  const a = prog5(tq, S.s3 + 0.35, S.s3 + 1.15, E5.out);
  const look = tq < S.s3 + 1.3 ? 0 : tq < S.s3 + 1.55 ? -1 : 1;
  g += kid(FRIEND5, { x: 1010, y: lerp5(1220, 960, a), s: 0.92, back: a < 0.9, turn: -0.4, run: a < 1 ? (tq * 2.4 + 0.5) % 1 : null });
  g += kid(HERO5, { x: 880, y: lerp5(1240, 980, a), s: 0.96, back: a < 0.9 || look === 0, turn: look * 0.8, gaze: [look, -0.2], run: a < 1 ? (tq * 2.4) % 1 : null, mouth: 'o' });
  g += '</g>' + fgSilhouettes(t);
  const pp = prog5(t, S.s3 + 1.0, S.s3 + 1.55, E5.lin);
  if (pp > 0 && pp < 1) g += kid(pal(77), { x: lerp5(-200, 2150, pp), y: 1330, s: 1.6, run: (Q12(t) * 2.2) % 1, prop: 'tray', arms: { l: [80, -50], r: [80, -50] }, turn: 0.6, gaze: [1, 0], mouth: 'smile' });
  return g;
}

// ------------------------------------------------------------------ shot 4 (v3): 줄은? → the line folds into tables → 자리는?
// Message: you can't see the wait, and you can't see a free seat (not "which line is fastest").
const TB = (() => {           // 4×3 tables, seat slots above and below each table (top-down plan)
  const out = [];
  const w = 220, h = 100, gx = 120, x0 = (1920 - (5 * w + 4 * gx)) / 2;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) {
    const x = x0 + c * (w + gx) + w / 2, y = 470 + r * 300;
    out.push({ x, y, w, h, seats: [[x - 56, y - 78], [x + 56, y - 78], [x - 56, y + 78], [x + 56, y + 78]] });
  }
  return out;
})();
const SEATS = TB.flatMap((t, ti) => t.seats.map((s_, si) => ({ x: s_[0], y: s_[1], up: si < 2, ti, si })));
function token(sp, x, y, up, sc = 1, a = 1, bag = false) {
  // a person seen from above at a table: shoulders + head, head toward the table
  if (bag) return `<g opacity="${r2(a)}" transform="translate(${r2(x)},${r2(y)}) scale(${r2(sc)})"><rect x="-22" y="-18" width="44" height="36" rx="10" fill="#8c93a0"/><rect x="-12" y="-26" width="24" height="12" rx="6" fill="none" stroke="#8c93a0" stroke-width="5"/></g>`;
  const hy = up ? 14 : -14;
  return `<g opacity="${r2(a)}" transform="translate(${r2(x)},${r2(y)}) scale(${r2(sc)})"><ellipse cx="0" cy="${-hy * 0.4}" rx="36" ry="24" fill="${sp.top}"/><circle cx="0" cy="${hy}" r="21" fill="${sp.hair}"/></g>`;
}
function tableArt(t, k, col) {
  const w = lerp5(54, t.w, k), h = lerp5(26, t.h, k);
  return `<rect x="${r2(-w / 2)}" y="${r2(-h / 2)}" width="${r2(w)}" height="${r2(h)}" rx="${r2(lerp5(13, 18, k))}" fill="${col}"/>` + (k > 0.6 ? `<ellipse cx="-50" cy="-18" rx="18" ry="11" fill="#fff" opacity="${r2((k - 0.6) / 0.4)}"/><ellipse cx="50" cy="18" rx="18" ry="11" fill="#fff" opacity="${r2((k - 0.6) / 0.4)}"/>` : '');
}
const lerpCol = (a, b, k) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const c = [16, 8, 0].map((sh) => Math.round(lerp5((pa >> sh) & 255, (pb >> sh) & 255, k))); return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''); };
function slam(word, x, y, size, t0, t, col = C.ink) {
  // letters land one per 16th note, each with a little overshoot
  const adv = [...word].map((ch) => (/[가-힣]/.test(ch) ? 0.94 : 0.56) * size);
  const total = adv.reduce((a, b) => a + b, 0);
  let g = '', cx = x - total / 2;
  [...word].forEach((ch, i) => {
    const a = E5.back(clamp5((t - t0 - i * BEAT / 4) / 0.16));
    const mx = cx + adv[i] / 2; cx += adv[i];
    if (a > 0) g += `<g transform="translate(${r2(mx)},${r2(y - (1 - a) * 90)}) scale(${r2(0.7 + 0.3 * a)})" opacity="${r2(clamp5(a * 2))}">${txt(0, 0, ch, size, { fill: col, ls: 0 })}</g>`;
  });
  return `<g style="paint-order:stroke" stroke="${C.paper}" stroke-width="22" stroke-linejoin="round">${g}</g>`;
}
const A_END = S.s4 + 2 * BEAT, MORPH0 = S.s4 + 1.5 * BEAT;   // 6.72, 6.48
function shot4(t) {
  const tq = Q12(t);
  // camera on the long line (lit coral), the hero recoils in the foreground
  const push = prog5(t, S.s4, S.s4 + 0.3, E5.snap);
  const sc = lerp5(1.0, 1.22, push), px = 1330, py = 720;
  const cam = (x, y) => [(x - px) * sc + px, (y - py) * sc + py];
  const morph = prog5(t, MORPH0, A_END + 0.28, E5.inOut);
  let g = '';
  if (morph < 1) {
    g += `<g opacity="${r2(1 - morph)}"><g transform="translate(${px},${py}) scale(${r2(sc)}) translate(${-px},${-py})">${cafeteria(t, false, { r: E5.snap(clamp5((t - S.s4) / 0.12)) })}</g>${fgSilhouettes(t, 1, push * 160)}</g>`;
  }
  if (morph > 0) g += `<g opacity="${r2(morph)}">${box(0, 0, 1920, 1080, 0, C.paper)}${box(0, 0, 1920, 1080, 0, '#efe9de', 'opacity=".55"')}</g>`;
  // the line becomes the tables: lane pieces fly to the plan and grow into tables
  const laneA = cam(1230, 596), laneB = cam(QR[QR.length - 1].x, QR[QR.length - 1].y);
  TB.forEach((tb, j) => {
    const k = E5.snap(clamp5((t - MORPH0 - j * 0.02) / 0.34));
    if (k <= 0) return;
    const u = (j + 0.5) / TB.length;
    const sx = lerp5(laneA[0], laneB[0], u), sy = lerp5(laneA[1], laneB[1], u);
    const ang = Math.atan2(laneB[1] - laneA[1], laneB[0] - laneA[0]) * 180 / Math.PI;
    g += `<g transform="translate(${r2(lerp5(sx, tb.x, k))},${r2(lerp5(sy, tb.y, k))}) rotate(${r2(ang * (1 - k))})">${tableArt(tb, k, lerpCol(C.coral, '#d8b48c', k))}</g>`;
  });
  // people: the 11 waiting fly from the line to seats; then every other seat fills on 16ths (no free seat left)
  const fromLine = new Map(QR.slice(1).map((p, i) => [i * 4 + 1, p]));
  SEATS.forEach((st, i) => {
    let sp, x, y, a = 1, scl = 1, bag = false;
    const lp = fromLine.get(i);
    if (lp) {
      const k = E5.snap(clamp5((t - MORPH0 - 0.04 - (i / 4) * 0.025) / 0.4));
      if (k <= 0) return;
      const [hx, hy] = cam(lp.x, lp.y - 150 * lp.s);
      sp = lp.sp; x = lerp5(hx, st.x, k); y = lerp5(hy, st.y, k); scl = lerp5(0.8, 1, k); a = Math.min(1, morph * 2.2);
    } else {
      const k = E5.back(clamp5((t - A_END - ((i * 7) % 16) * BEAT / 16) / 0.18));
      if (k <= 0) return;
      sp = pal(100 + i); x = st.x; y = st.y; scl = k; bag = i % 13 === 6;
    }
    g += token(sp, x, y, st.up, scl, a, bag);
  });
  // the hero: recoils at the line, then stands in the plan with a tray, looking for a seat that isn't there
  if (morph < 0.6) {
    const hop = Math.sin(Math.PI * clamp5((t - S.s4) / 0.2)) * 18;
    g += `<g opacity="${r2(1 - morph / 0.6)}">${kid(HERO5, { x: 300, y: 1290, s: 1.75, mouth: 'open', gaze: [1, -0.4], brow: 0.8, hop, lean: -4, blink: 0, turn: 0.35 })}</g>`;
  }
  if (morph > 0.3) {
    const wander = Math.sin((t - A_END) * 5.2) * 70;
    const look = Math.floor((t - A_END) / (BEAT / 2)) % 2 ? 1 : -1;
    g += `<g opacity="${r2(clamp5((morph - 0.3) / 0.4))}">${kid(HERO5, { x: 960 + wander, y: 1200, s: 0.9, prop: 'tray', arms: { l: [80, -50], r: [80, -50] }, turn: look * 0.7, gaze: [look, -0.2], mouth: 'flat', brow: 0.6, blink: blinkAt(tq, 3) })}</g>`;
  }
  // type on the beat
  if (t < A_END + 0.05) g += slam('줄은?', 600, 330, 230, S.s4, t);
  else g += slam('자리는?', 960, 290, 210, A_END, t);
  return g;
}

// ------------------------------------------------------------------ shot 5 (v3): beat words, each with its own picture
const WORDS = [['줄 서고', C.ink, '#fff', '12:10'], ['자리 없고', C.blue, '#fff', '12:25'], ['식판 들고', C.ink, C.amber, '12:40'], ['시간 끝.', C.coral, '#fff', '12:55']];
function vignette(i, lt, fg) {
  let g = '';
  if (i === 0) for (let k = 0; k < 14; k++) {          // a line that never moves up
    const x = 120 + k * 130 - (lt / BEAT) * 30;
    g += `<circle cx="${r2(x)}" cy="930" r="34" fill="${fg}"/><circle cx="${r2(x)}" cy="868" r="24" fill="${fg}"/>`;
  }
  if (i === 1) TB.forEach((tb) => {                     // every table full
    g += `<rect x="${tb.x - tb.w / 2}" y="${tb.y - tb.h / 2}" width="${tb.w}" height="${tb.h}" rx="18" fill="${fg}"/>`;
    for (const [sx, sy] of tb.seats) g += `<circle cx="${sx}" cy="${sy}" r="24" fill="${fg}"/>`;
  });
  if (i === 2) {                                        // a tray zigzagging between tables
    const pts = [[160, 900], [520, 640], [820, 880], [1120, 620], [1440, 860], [1760, 600]];
    const u = clamp5(lt / BEAT);
    g += `<path d="M${pts.map((q) => q.join(' ')).join(' L')}" stroke="${fg}" stroke-width="8" stroke-dasharray="4 22" stroke-linecap="round" fill="none"/>`;
    const seg = Math.min(4, Math.floor(u * 5)), kk = u * 5 - seg;
    const x = lerp5(pts[seg][0], pts[seg + 1][0], kk), y = lerp5(pts[seg][1], pts[seg + 1][1], kk);
    g += `<rect x="${r2(x - 70)}" y="${r2(y - 22)}" width="140" height="44" rx="12" fill="${fg}"/>`;
  }
  return `<g opacity=".22">${g}</g>`;
}
function shot5(t) {
  const i = Math.min(3, Math.floor((t - S.s5) / BEAT));
  const [w, bg, fg, clk] = WORDS[i];
  const lt = t - S.s5 - i * BEAT;
  const pop = E5.snap(clamp5(lt / 0.1));
  let g = box(0, 0, 1920, 1080, 0, bg) + vignette(i, lt, fg);
  g += `<g transform="translate(960,600) scale(${r2(1.12 - 0.12 * pop)})">${txt(0, 0, w, 230, { fill: fg })}</g>`;
  const left = [50, 35, 20, 5][i] - lt / BEAT * 15;
  const a = (Math.max(0, left) / 60) * Math.PI * 2;
  const cx = 960, cy = 820, R = 70;
  if (i === 3) {
    g += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${fg}" stroke-width="10" opacity=".9"/>`;
    if (a > 0.01) g += `<path d="M${cx} ${cy} L${cx} ${cy - R + 14} A${R - 14} ${R - 14} 0 ${a > Math.PI ? 1 : 0} 1 ${r2(cx + Math.sin(a) * (R - 14))} ${r2(cy - Math.cos(a) * (R - 14))}Z" fill="${fg}"/>`;
  }
  g += txt(cx, 120, clk, 52, { fill: fg, w: 700 });
  return g;
}

// ------------------------------------------------------------------ shot 6: rewind, then the idea
function shot6(t) {
  if (t < S.hold) {
    // tape rewind: the last seconds run backwards, faster and faster
    const u = (t - S.rw) / (S.hold - S.rw);
    // skip the word cards (no strobe): the last card smears away, then the hall runs backwards (continuous camera)
    const tb = S.s5 - 0.05 - (u * u * 1.6 + u * 1.4) * 1.0;
    const inner = shot4(Math.max(S.s4 + 0.02, tb)) ;
    const card = 1 - E5.out(clamp5(u / 0.3));
    if (card > 0) return `<g style="filter:saturate(.15) contrast(.45) brightness(1.25) blur(1.5px)">${inner}</g><g opacity="${r2(card)}" transform="translate(${r2(-u * 900)},0)">${shot5(S.rw - 0.02)}</g>` + (() => { let o = ''; for (let y = 0; y < 1080; y += 9) o += box(0, y, 1920, 3, 0, '#ffffff', 'opacity=".12"'); return o; })() + box(1650, 60, 200, 96, 24, C.blue) + txt(1750, 132, '◀◀', 64, { ls: -10 });
    let g = `<g style="filter:saturate(.15) contrast(.45) brightness(1.25) blur(1.5px)">${inner}</g>`;
    for (let y = 0; y < 1080; y += 9) g += box(0, y, 1920, 3, 0, '#ffffff', 'opacity=".12"');
    g += box(1650, 60, 200, 96, 24, C.blue) + txt(1750, 132, '◀◀', 64, { ls: -10 });
    return g;
  }
  // still: paper, the hero alone, thinking → aha → phone up (anticipation dip, then snap)
  const tq = Q12(t);
  let g = box(0, 0, 1920, 1080, 0, C.paper);
  const aha = tq > 10.95;
  const up = prog5(tq, 11.12, 11.36, E5.snap) - 0.12 * Math.sin(Math.PI * clamp5((tq - 11.0) / 0.12));
  g += kid(HERO5, { x: 960, y: 1250, s: 2.1, gaze: aha ? [0.2, -0.1] : [0.6, -1], happy: aha && tq < 11.12, mouth: aha ? 'grin' : 'hmm', brow: aha ? undefined : 0.5, blink: 0, arms: { r: [lerp5(10, 150, clamp5(up)), lerp5(30, 25, clamp5(up))] }, prop: up > 0.2 ? 'phone' : null, phoneGlow: C.blue, hop: aha ? 6 : 0 });
  // typed line (BUCK-style cursor), synced to the voice
  const line = '가기 전에, 보면 되잖아?';
  const n = Math.max(0, Math.min(line.length, Math.floor((t - 10.16) / 0.075) + 1));
  const cur = Math.floor(t * 4) % 2 ? '' : '|';
  g += txt(960, 210, line.slice(0, n) + cur, 92, { fill: C.ink, w: 800 });
  return g;
}

// ------------------------------------------------------------------ shot 7: the phone becomes FLOWEAT
function shot7(t) {
  const lt = t - S.rev;
  const k = E5.expo(clamp5(lt / 0.32));
  const ph = [960 + 0.85 * 0, 0, 0, 0];
  void ph;
  // phone rect from the hero's hand (approx) to full frame
  const from = [1060, 360, 80, 136], to = [-40, -40, 2000, 1160];
  const r = from.map((v, i) => lerp5(v, to[i], k));
  let g = box(0, 0, 1920, 1080, 0, C.paper) + box(r[0], r[1], r[2], r[3], lerp5(16, 0, k), C.blue);
  // burst on the downbeat
  if (lt < 0.5) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, u = E5.out(clamp5(lt / 0.5));
    g += `<path d="M${r2(960 + Math.cos(a) * (120 + 420 * u))} ${r2(500 + Math.sin(a) * (120 + 420 * u))} L${r2(960 + Math.cos(a) * (170 + 520 * u))} ${r2(500 + Math.sin(a) * (170 + 520 * u))}" stroke="${C.amber}" stroke-width="16" stroke-linecap="round" opacity="${r2(1 - u)}"/>`;
  }
  const lg = E5.back(clamp5((lt - 0.06) / 0.3));
  if (lg > 0) g += `<g transform="translate(960,430) scale(${r2(lg)})"><rect x="-110" y="-110" width="220" height="220" rx="56" fill="#fff"/><image href="floweat.svg" x="-80" y="-80" width="160" height="160"/></g>`;
  const wa = E5.back(clamp5((lt - 0.12) / 0.3));
  const rev = Math.min(1, Math.floor(clamp5((lt - 0.12) / 0.42) * 7 + 0.999) / 7);
  if (wa > 0) g += `<defs><clipPath id="wm"><rect x="560" y="560" width="${r2(800 * rev)}" height="200"/></clipPath></defs><g clip-path="url(#wm)">${txt(960, 700 + (1 - wa) * 50, 'FLOWEAT', 160, { ls: -2 })}</g>`;
  const tg = prog5(t, S.rev + 4 * BEAT / 2 + 0.1, S.rev + 4 * BEAT / 2 + 0.35, E5.snap);
  if (tg > 0) g += txt(960, 820 + (1 - tg) * 24, '줄도, 자리도. 가기 전에.', 64, { op: tg, w: 700, fill: C.blueSoft });
  return g;
}

function renderAt(t) {
  let g;
  if (t < S.s3) g = shot12(t);
  else if (t < S.s4 - 0.0) g = shot3(t);
  else if (t < S.s5) g = shot4(t);
  else if (t < S.rw) g = shot5(t);
  else if (t < S.rev) g = shot6(t);
  else g = shot7(t);
  document.getElementById('s').innerHTML = g;
  return true;
}
window.renderAt = renderAt;
window.FILM_READY = document.fonts.ready.then(() => true);
