// Cartoon worlds: Jukjeon campus, Hyedang hall entrance, and the 1947 COMMONS hall with its lunch crowd.
// Space comes from checked school material (archival campus/Hyedang photos, team field notes of 2026-11-25):
// white + brick buildings with wide outdoor stairs, the dark entrance with the blue "1947 COMMONS" sign,
// white/light walls, grey floor, white-tiled counters with brand signs, a wooden louver pillar with two order
// monitors, three white kiosks on each side of the door with lines forming behind each user.
// Unverified details (exact distances, seat counts per row) are simplified on purpose.

/* global charSVG, blinkAt, makeCrowdSpec, rng, HERO, FRIEND, C, TAU, f1, clamp, lerp, E, prog, keys */

// ---------------------------------------------------------------- campus (1920x1080)
function campusSVG(t, o = {}) {
  const out = [];
  out.push(`<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe5fb"/><stop offset="1" stop-color="#f1f7ff"/></linearGradient></defs>`);
  out.push(`<rect width="1920" height="1080" fill="url(#sky)"/>`);
  // clouds drift
  const cx = (t * 6) % 2400;
  for (const [x, y, s] of [[300, 150, 1], [1250, 110, 1.3], [1800, 200, 0.8]]) {
    const xx = ((x + cx) % 2400) - 200;
    out.push(`<g transform="translate(${f1(xx)},${y}) scale(${s})" fill="#fff" opacity="0.9"><ellipse cx="0" cy="0" rx="90" ry="34"/><ellipse cx="60" cy="-18" rx="60" ry="36"/><ellipse cx="-60" cy="-8" rx="50" ry="26"/></g>`);
  }
  // hills
  out.push(`<path d="M0 520 C300 400 520 430 760 470 C1000 380 1300 400 1520 450 C1700 410 1820 430 1920 440 V700 H0Z" fill="#a9cf9f"/>`);
  out.push(`<path d="M0 600 C400 520 800 560 1100 540 C1400 520 1700 560 1920 540 V760 H0Z" fill="#93c08b"/>`);
  // white buildings (left), with window grid
  const bld = (x, y, w, h, color, win, rows, cols) => {
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`);
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="10" fill="#000" opacity="0.06"/>`);
    const gw = w / cols, gh = (h - 40) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push(`<rect x="${f1(x + c * gw + gw * 0.25)}" y="${f1(y + 24 + r * gh + gh * 0.22)}" width="${f1(gw * 0.5)}" height="${f1(gh * 0.5)}" rx="2" fill="${win}"/>`);
  };
  bld(60, 300, 420, 360, '#f4f5f2', '#a9c4dc', 5, 9);
  bld(470, 360, 160, 300, '#9fc0d8', '#c9dcea', 6, 3); // glass link
  bld(620, 330, 330, 330, '#f2f3ef', '#a9c4dc', 5, 7);
  // brick building (right)
  bld(1330, 260, 520, 400, '#c97b55', '#f3efe6', 5, 9);
  out.push(`<rect x="1330" y="560" width="520" height="100" fill="#f1ede4"/>`);
  bld(1210, 380, 140, 280, '#d08a63', '#f3efe6', 4, 2);
  // wide stairway climbing between them, lawns
  out.push(`<path d="M960 660 L1210 660 L1120 470 L1030 470Z" fill="#e7e4de"/>`);
  for (let i = 0; i < 12; i++) { const y = 660 - i * 16; const k = i / 12; out.push(`<path d="M${f1(960 + k * 70)} ${y} L${f1(1210 - k * 90)} ${y}" stroke="#cfcac2" stroke-width="2"/>`); }
  out.push(`<path d="M940 660 L1030 470 L990 470 L860 660Z" fill="#b5d99c"/><path d="M1230 660 L1120 470 L1160 470 L1330 660Z" fill="#b5d99c"/>`);
  // trees
  for (const [x, y, s] of [[160, 690, 1], [520, 700, 0.8], [880, 690, 0.9], [1290, 700, 0.85], [1700, 690, 1.05], [1880, 700, 0.8]]) {
    out.push(`<g transform="translate(${x},${y}) scale(${s})"><rect x="-6" y="-40" width="12" height="44" fill="#7c5b45"/><circle cx="0" cy="-70" r="46" fill="#6fae6a"/><circle cx="-26" cy="-50" r="30" fill="#7dbb77"/><circle cx="28" cy="-52" r="32" fill="#64a160"/></g>`);
  }
  // plaza
  out.push(`<rect x="0" y="690" width="1920" height="390" fill="#ece7df"/>`);
  out.push(`<path d="M0 760 H1920" stroke="#e1dbd1" stroke-width="3"/><path d="M0 860 H1920" stroke="#e1dbd1" stroke-width="3"/>`);
  for (let x = -40; x < 1960; x += 120) out.push(`<path d="M${x} 690 L${x - 60} 1080" stroke="#e1dbd1" stroke-width="2"/>`);
  // tiny students on the stairs (background, low contrast)
  const r = rng(77);
  for (let i = 0; i < 7; i++) {
    const sp = makeCrowdSpec(r, i);
    const ph = (t * 0.08 + i / 7) % 1;
    const y = 655 - ph * 180, x = 1050 + (i % 3) * 40 - ph * 40;
    out.push(`<g opacity="0.85">${charSVG(sp, { x, y, s: 0.22 + (1 - ph) * 0.06, walk: (t * 1.4 + i * 0.3) % 1, noShadow: true, noBrows: true })}</g>`);
  }
  for (let i = 0; i < 5; i++) {
    const sp = makeCrowdSpec(r, i + 20);
    const dir = i % 2 ? 1 : -1;
    const x = ((i * 430 + dir * t * 70) % 2200 + 2200) % 2200 - 140;
    out.push(charSVG(sp, { x, y: 735 + (i % 3) * 8, s: 0.42, walk: (t * 1.5 + i * 0.37) % 1, flip: dir < 0, turn: dir * 0.6, noBrows: true }));
  }
  return out.join('');
}

// ---------------------------------------------------------------- Hyedang hall entrance (1920x1080)
function hyedangSVG(t) {
  const out = [];
  out.push(`<rect width="1920" height="1080" fill="#d7eafc"/>`);
  out.push(`<path d="M0 470 C400 380 900 420 1300 400 C1600 390 1800 420 1920 410 V700 H0Z" fill="#9cc694"/>`);
  // brick upper body + white base, as in the archival photo of Hyedang hall
  out.push(`<rect x="250" y="190" width="1420" height="420" fill="#c97b55"/>`);
  out.push(`<rect x="250" y="190" width="1420" height="14" fill="#b56b47"/>`);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 16; c++) out.push(`<rect x="${300 + c * 85}" y="${232 + r * 92}" width="40" height="54" rx="3" fill="#f2efe8"/>`);
  out.push(`<rect x="250" y="500" width="1420" height="250" fill="#f4f2ec"/>`);
  for (let c = 0; c < 16; c++) out.push(`<rect x="${300 + c * 85}" y="525" width="40" height="64" rx="3" fill="#bcd2e3"/>`);
  // 1947 COMMONS entrance: dark façade, wide glass doors, glowing blue sign (field photo, night)
  out.push(`<rect x="640" y="600" width="640" height="210" fill="#2a2f3a"/>`);
  const glow = 0.75 + 0.25 * Math.sin(t * 2.2);
  out.push(`<rect x="700" y="616" width="520" height="54" rx="8" fill="#0e1a3a"/>`);
  out.push(`<text x="960" y="655" text-anchor="middle" font-family="Pretendard Variable" font-weight="800" font-size="34" letter-spacing="6" fill="#7fb8ff" opacity="${f1(glow)}" style="filter:drop-shadow(0 0 10px #5aa0ff)">1947 COMMONS</text>`);
  for (let i = 0; i < 4; i++) out.push(`<rect x="${706 + i * 128}" y="684" width="116" height="126" fill="#9fc3df" opacity="0.55"/><rect x="${706 + i * 128}" y="684" width="116" height="126" fill="none" stroke="#1d2330" stroke-width="5"/>`);
  // wide outdoor stairs and plaza
  out.push(`<rect x="0" y="810" width="1920" height="270" fill="#ebe4d8"/>`);
  for (let i = 0; i < 5; i++) out.push(`<rect x="${560 - i * 40}" y="${810 + i * 16}" width="${800 + i * 80}" height="16" fill="${i % 2 ? '#e2dacb' : '#ece5d9'}"/>`);
  out.push(`<rect x="1300" y="560" width="420" height="250" fill="#e9e5dc"/><path d="M1300 810 L1720 560 L1720 600 L1340 810Z" fill="#dcd6ca"/>`);
  for (const [x, s] of [[150, 1.1], [420, 0.9], [1580, 1], [1830, 1.2]]) out.push(`<g transform="translate(${x},820) scale(${s})"><rect x="-6" y="-40" width="12" height="44" fill="#7c5b45"/><circle cx="0" cy="-70" r="46" fill="#6fae6a"/><circle cx="-26" cy="-50" r="30" fill="#7dbb77"/></g>`);
  // other students walking in
  const r = rng(91);
  for (let i = 0; i < 6; i++) {
    const sp = makeCrowdSpec(r, i + 40);
    const ph = (t * 0.22 + i / 6) % 1;
    const x = lerp(i % 2 ? 1650 : 260, 960 + (i - 3) * 30, ph);
    const y = lerp(1000, 820, ph);
    out.push(charSVG(sp, { x, y, s: lerp(0.62, 0.42, ph), walk: (t * 1.6 + i * 0.3) % 1, back: ph > 0.15, flip: i % 2 === 1, noBrows: true }));
  }
  return out.join('');
}

// ---------------------------------------------------------------- the hall (world 2560x1440)
const HALL = (() => {
  const r = rng(2026);
  const kiosks = [];
  // waiting counts = the app's simulation at the filmed moment (peak, 12:18): L1 7, L2 4, L3 6, R1 11, R2 6, R3 9
  const waits = { L1: 7, L2: 4, L3: 6, R1: 11, R2: 6, R3: 9 };
  const depth = { 1: { y: 1250, s: 0.92, dx: 250 }, 2: { y: 1085, s: 0.78, dx: 214 }, 3: { y: 950, s: 0.66, dx: 184 } };
  for (const side of [-1, 1]) for (const d of [1, 2, 3]) {
    const id = `${side < 0 ? 'L' : 'R'}${d}`;
    const g = depth[d];
    const kx = 1280 + side * g.dx;
    const ux = kx + side * 46 * g.s;
    const people = [];
    for (let i = 0; i <= waits[id]; i++) people.push({ spec: makeCrowdSpec(r, kiosks.length * 20 + i), x: ux + side * (i * 56 + (i ? 14 : 0) + (r() - 0.5) * 12) * g.s, y: g.y + (i * 13 + ((i % 2) * 8 - 4)) * g.s, s: g.s * (1 + i * 0.012), ordering: i === 0, seed: Math.floor(r() * 1000) });
    kiosks.push({ id, side, d, kx, ky: g.y, s: g.s, ux, people });
  }
  // seating: back row = wooden partition tables, front row = long tables (right part has free tables)
  const tables = [];
  const rowA = { y: 820, s: 0.5 }, rowB = { y: 900, s: 0.56 };
  for (let i = 0; i < 9; i++) tables.push({ row: 'A', x: 520 + i * 182, y: rowA.y, s: rowA.s, seats: 4, occ: [1, 1, 1, 0.5, 1, 1, 1, 0.5, 0][i] });
  for (let i = 0; i < 8; i++) tables.push({ row: 'B', x: 600 + i * 195, y: rowB.y, s: rowB.s, seats: 4, occ: [1, 1, 1, 1, 1, 0, 1, 0][i] });
  for (const tb of tables) {
    tb.people = [];
    const n = tb.occ === 1 ? 2 + Math.floor(r() * 2) : tb.occ === 0.5 ? 1 : 0;
    for (let k = 0; k < n; k++) tb.people.push({ spec: makeCrowdSpec(r, 400 + tables.indexOf(tb) * 5 + k), dx: (k - (n - 1) / 2) * 62, seed: Math.floor(r() * 1000) });
  }
  tables.find((x) => x.row === 'A' && x.occ === 0).dishesOnly = true;
  // walkers with trays / returning trays / searching
  const walkers = [];
  for (let i = 0; i < 9; i++) walkers.push({ spec: makeCrowdSpec(r, 600 + i), lane: i, speed: 0.05 + r() * 0.04, off: r(), seed: Math.floor(r() * 1000), tray: r() < 0.7 });
  // pickup + monitor watchers
  const counterPeople = [];
  for (let i = 0; i < 7; i++) counterPeople.push({ spec: makeCrowdSpec(r, 700 + i), x: 640 + i * 230 + r() * 40, seed: Math.floor(r() * 1000) });
  const watchers = [];
  for (let i = 0; i < 5; i++) watchers.push({ spec: makeCrowdSpec(r, 760 + i), x: 230 + i * 44 + (i % 2) * 8, y: 760 + (i % 2) * 10, seed: Math.floor(r() * 1000) });
  const staff = [];
  for (let i = 0; i < 6; i++) staff.push({ x: 620 + i * 236 + 40, seed: Math.floor(r() * 1000) });
  // what each person in a line is doing (OpenTable: different small actions, not a posed row)
  const rr = rng(77);
  for (const k of kiosks) {
    for (let i = 1; i < k.people.length; i++) {
      const p = k.people[i];
      if (p.role) continue;
      const x = rr();
      if (x < 0.2 && i + 1 < k.people.length) { p.role = 'chatA'; k.people[i + 1].role = 'chatB'; }
      else if (x < 0.45) p.role = 'phone';
      else if (x < 0.58) p.role = 'watch';
      else if (x < 0.66) p.role = 'bag';
      else p.role = 'wait';
      p.h = 0.95 + rr() * 0.1; // height variety
    }
  }
  return { kiosks, tables, walkers, counterPeople, watchers, staff };
})();

// the line moves up: everyone behind the person ordering steps forward once, front to back
const QSTEP = { R1: [6.0], R2: [5.7], R3: [7.3], L1: [6.1], L3: [7.0, 52.8], L2: [52.05] };
function queuePos(k, i, t) {
  const p = k.people[i];
  if (i === 0) return { x: p.x, y: p.y, walk: null };
  let off = 0, walk = null;
  for (const e of QSTEP[k.id] || []) {
    const u = clamp((t - (e + i * 0.1)) / 0.42);
    off += E.inOut(u);
    if (u > 0 && u < 1) walk = u;
  }
  return { x: p.x - k.side * off * 14 * k.s, y: p.y, walk };
}
function queuePose(k, p, i, t, q) {
  const face = -k.side; // +1 = looking right
  if (p.ordering) return { s: p.s, turn: -face * -0.6, arms: { r: [k.side * 52, holdStep(t, p.seed, 0.45)[0] % 2 ? -166 : -154] }, blink: blinkAt(t, p.seed), flip: k.side > 0, noBrows: true };
  const s = p.s * (p.h || 1);
  const base = { s, blink: blinkAt(t, p.seed), noBrows: true };
  if (q.walk !== null) return { ...base, walk: q.walk, back: i % 2 === 0, turn: face * 0.8, gaze: face, flip: k.side > 0 };
  const [j, kk] = holdStep(t, p.seed, 2.8);
  switch (p.role) {
    case 'phone': return { ...base, turn: face * 0.25, look: 4, arms: { r: 'phone', l: 'phone' }, prop: 'phone', expr: 'neutral' };
    case 'watch': {
      const on = j % 2 === 0;
      return { ...base, back: !on, turn: on ? face * 0.35 : face * 0.6, gaze: on ? 0 : face, look: on ? 6 : 0, arms: on ? { l: 'watch' } : {}, expr: on ? 'worry' : 'neutral' };
    }
    case 'chatA': return { ...base, turn: -face * 0.6, gaze: -face, expr: j % 2 ? 'happy' : 'smile', arms: j % 3 === 0 ? { r: 'hip' } : {} };
    case 'chatB': return { ...base, turn: face * 0.6, gaze: face, expr: j % 2 ? 'smile' : 'neutral', arms: { l: 'hip' } };
    case 'bag': return { ...base, back: true, turn: face * 0.55, arms: { l: 'hip' } };
    default: {
      // mostly toward the kiosk, a quick glance around now and then (hold, then snap)
      const looks = [face * 0.7, face * 0.6, -face * 0.3, face * 0.75, 0.1];
      const away = (p.seed + j) % 3 !== 0; // mostly the back of the head, sometimes a glance around
      return { ...base, back: away, turn: lerp(pick(j - 1, p.seed, looks), pick(j, p.seed, looks), kk), gaze: pick(j, p.seed, [face, face * 0.5, -face * 0.6]), expr: ['neutral', 'think', 'neutral', 'smile'][(p.seed + j) % 4] };
    }
  }
}

const BRANDS = ['바비든든', '포포420', '가오슝', '폭풍분식', '값찌개', '경성카츠'];
const scaleAtY = (y) => 0.66 + ((y - 950) / (1250 - 950)) * (0.92 - 0.66);

function hallBackground(t, opt = {}) {
  const out = [];
  // ceiling with linear indirect lights
  out.push(`<rect x="-400" y="-200" width="3360" height="400" fill="#eef0f3"/>`);
  for (let i = 0; i < 4; i++) out.push(`<rect x="-400" y="${40 + i * 38}" width="3360" height="6" rx="3" fill="#fff" opacity="0.95"/><rect x="-400" y="${46 + i * 38}" width="3360" height="6" fill="#e8eaee"/>`);
  // back wall (light, white-brick feel)
  out.push(`<rect x="-400" y="200" width="3360" height="460" fill="#f7f6f3"/>`);
  for (let y = 214; y < 400; y += 18) out.push(`<path d="M-400 ${y} H2960" stroke="#ecebe6" stroke-width="2"/>`);
  // serving counter: brand signs, kitchen, white square tile front, stainless top
  out.push(`<rect x="430" y="400" width="1700" height="70" fill="#2e3442"/>`);
  BRANDS.forEach((b, i) => {
    const x = 450 + i * 280;
    out.push(`<rect x="${x}" y="410" width="260" height="50" rx="6" fill="${['#f3c64b', '#f08a4b', '#e9604f', '#f2a33a', '#d9483b', '#3a3f4b'][i]}"/>`);
    out.push(`<text x="${x + 130}" y="445" text-anchor="middle" font-family="Pretendard Variable" font-weight="800" font-size="26" fill="${i === 5 ? '#fff' : '#1b2333'}">${b}</text>`);
  });
  out.push(`<rect x="430" y="470" width="1700" height="90" fill="#dfe4ea"/>`);
  for (let i = 0; i < 12; i++) out.push(`<rect x="${450 + i * 140}" y="482" width="110" height="10" rx="3" fill="#c2c9d2"/>`);
  out.push(`<rect x="430" y="555" width="1700" height="12" fill="#b8c0ca"/>`);
  out.push(`<rect x="430" y="567" width="1700" height="93" fill="#ffffff"/>`);
  for (let x = 430; x <= 2130; x += 34) out.push(`<path d="M${x} 567 V660" stroke="#e8ebef" stroke-width="2"/>`);
  for (let y = 600; y < 660; y += 33) out.push(`<path d="M430 ${y} H2130" stroke="#e8ebef" stroke-width="2"/>`);
  out.push(`<rect x="430" y="655" width="1700" height="6" fill="#f2c770" opacity="0.7"/>`);
  // staff behind the counter (white caps)
  for (const sf of HALL.staff) {
    const bob = holdStep(t, sf.seed, 1.8)[0] % 2 ? 3 : 0;
    out.push(`<g transform="translate(${sf.x},${f1(548 + bob)}) scale(0.42)"><rect x="-29" y="-70" width="58" height="80" rx="26" fill="#fff"/><ellipse cx="0" cy="-110" rx="35" ry="37" fill="${C.skin[sf.seed % 5]}"/><path d="M-36 -116 C-36 -160 36 -160 36 -116Z" fill="#fff"/><ellipse cx="-12" cy="-106" rx="4" ry="${f1(5.5 * (1 - blinkAt(t, sf.seed)))}" fill="#1e1b22"/><ellipse cx="12" cy="-106" rx="4" ry="${f1(5.5 * (1 - blinkAt(t, sf.seed)))}" fill="#1e1b22"/></g>`);
  }
  // wooden louver pillar with the two order-number monitors
  out.push(`<rect x="250" y="200" width="150" height="470" fill="#c9a27a"/>`);
  for (let i = 0; i < 7; i++) out.push(`<rect x="${256 + i * 21}" y="200" width="9" height="470" fill="#b48a62"/>`);
  for (const mx of [182, 328]) {
    out.push(`<rect x="${mx}" y="262" width="140" height="84" rx="5" fill="#1b2333"/><rect x="${mx + 5}" y="267" width="130" height="74" rx="3" fill="#8ec5f5"/>`);
    out.push(`<text x="${mx + 70}" y="285" text-anchor="middle" font-family="Pretendard Variable" font-weight="800" font-size="12" fill="#13305e">주문 번호 리스트</text>`);
    for (let c = 0; c < 4; c++) out.push(`<rect x="${mx + 12 + c * 30}" y="293" width="24" height="42" rx="3" fill="#e9f4ff"/><text x="${mx + 24 + c * 30}" y="${310}" text-anchor="middle" font-family="Pretendard Variable" font-weight="800" font-size="10" fill="${c === 0 && opt.monitorRed ? '#d6332c' : '#2a3550'}">${[154, 512, 513, 519][c]}</text>`);
  }
  // wall clock above the right counter
  const ck = opt.clock ?? 0; // hours fraction advance for the "time passes" beat
  out.push(`<g transform="translate(2290,300)"><circle r="52" fill="#fff" stroke="#c9ced6" stroke-width="6"/>`);
  for (let i = 0; i < 12; i++) out.push(`<rect x="-2" y="-46" width="4" height="9" fill="#9aa2ae" transform="rotate(${i * 30})"/>`);
  const mins = 18 + ck * 60;
  out.push(`<rect x="-3" y="-30" width="6" height="34" rx="3" fill="#1b2333" transform="rotate(${f1((12 + mins / 60) * 30)})"/><rect x="-2" y="-42" width="4" height="46" rx="2" fill="#2448db" transform="rotate(${f1(mins * 6)})"/><circle r="5" fill="#1b2333"/></g>`);
  // return station (right)
  out.push(`<rect x="2180" y="470" width="300" height="190" fill="#dfe4ea"/><rect x="2200" y="490" width="260" height="90" fill="#c3cad4"/><rect x="2215" y="505" width="230" height="12" rx="4" fill="#9aa4b2"/><rect x="2215" y="530" width="230" height="12" rx="4" fill="#9aa4b2"/><text x="2330" y="620" text-anchor="middle" font-family="Pretendard Variable" font-weight="700" font-size="24" fill="#6b7380">퇴식구</text>`);
  // floor
  out.push(`<rect x="-400" y="660" width="3360" height="1000" fill="#e6e8ec"/>`);
  for (let i = 0; i < 9; i++) { const y = 680 + i * i * 12; out.push(`<path d="M-400 ${y} H2960" stroke="#dadde2" stroke-width="${f1(1 + i * 0.4)}"/>`); }
  // entrance doormat hint at the bottom centre
  out.push(`<rect x="1060" y="1400" width="440" height="60" rx="8" fill="#d4d8de"/>`);
  return out.join('');
}

function kioskSVG(k) {
  const s = k.s;
  // tall white kiosk seen from the side, screen facing the outer side (users stand outside, facing the aisle)
  return `<g transform="translate(${f1(k.kx)},${f1(k.ky)}) scale(${s})"><ellipse cx="0" cy="2" rx="34" ry="7" fill="#000" opacity="0.08"/><rect x="-24" y="-250" width="48" height="250" rx="10" fill="#fdfdfd" stroke="#dde1e7" stroke-width="3"/><rect x="${k.side < 0 ? -26 : 14}" y="-232" width="12" height="120" rx="4" fill="#1e2433"/><rect x="-14" y="-30" width="28" height="10" rx="3" fill="#c9ced6"/><text x="0" y="-262" text-anchor="middle" font-family="Pretendard Variable" font-weight="800" font-size="26" fill="#9aa2ae">${k.id}</text></g>`;
}

/** hold a pose, then change it quickly (no lazy drifting): returns [index of current hold, eased 0..1 into it] */
function holdStep(t, seed, period) {
  const per = period * (0.8 + ((seed * 7919) % 100) / 250);
  const u = (t + (seed % 17) * 0.37) / per;
  const i = Math.floor(u);
  return [i, E.snap(clamp((u - i) * per / 0.18))];
}
const pick = (i, seed, arr) => arr[Math.abs((i * 31 + seed * 17) % arr.length)];
function personIdle(p, t, extra = {}) {
  const sd = p.seed || 0;
  const [i, k] = holdStep(t, sd, 2.6);
  const turns = [-0.5, -0.15, 0.2, 0.55, 0];
  const turn = lerp(pick(i - 1, sd, turns), pick(i, sd, turns), k);
  const lookPhone = (Math.floor((t + sd * 0.37) / 4.2) + sd) % 3 === 0;
  const faces = ['neutral', 'think', 'smile', 'neutral', 'happy'];
  return { s: p.s, blink: blinkAt(t, sd), lean: 0, turn: lookPhone ? 0.1 : turn, gaze: lookPhone ? 0 : pick(i, sd + 3, [-1, -0.4, 0.4, 1]), look: lookPhone ? 4 : 0, expr: lookPhone ? 'neutral' : faces[(sd + i) % faces.length], arms: lookPhone ? { r: 'phone', l: 'phone' } : {}, prop: lookPhone ? 'phone' : null, noBrows: true, ...extra };
}
/** bite: rest at the table, a quick lift, a short hold at the mouth, back down */
function biteCycle(t, seed) {
  const per = 2.4 + (seed % 5) * 0.3;
  const u = ((t + seed * 0.53) % per) / per * per;
  if (u < 1.2) return 0;
  if (u < 1.42) return E.snap((u - 1.2) / 0.22);
  if (u < 1.9) return 1;
  if (u < 2.12) return 1 - E.snap((u - 1.9) / 0.22);
  return 0;
}

/** draw the hall crowd; `actors` = extra characters [{spec,pose}] merged in by depth */
function hallSVG(t, opt = {}) {
  const items = []; // [y, svg]
  const push = (y, svg) => items.push([y, svg]);
  // focus: the line that matters stays in full colour, the rest of the room steps back (soft haze)
  const Hz = (svg) => (opt.focus ? `<g filter="url(#haze)">${svg}</g>` : svg);
  // counter pickup people (backs) and monitor watchers
  for (const cp of HALL.counterPeople) {
    const step = holdStep(t, cp.seed, 3.2)[0] % 2 ? 6 : 0;
    push(690, Hz(charSVG(cp.spec, { x: cp.x + step, y: 690, s: 0.46, back: true, blink: 0, arms: {}, lean: 0 })));
  }
  for (const w of HALL.watchers) push(w.y, Hz(charSVG(w.spec, { x: w.x, y: w.y, s: 0.5, back: true, lean: holdStep(t, w.seed, 2.2)[0] % 2 ? 2 : -1 })));
  // tables
  for (const tb of HALL.tables) {
    const s = tb.s;
    let g = '';
    for (const pp of tb.people) {
      const chew = (t * 0.9 + pp.seed * 0.01) % 1;
      const toMouth = biteCycle(t, pp.seed);
      g += charSVG(pp.spec, { x: tb.x + pp.dx * s, y: tb.y, s, seated: true, expr: toMouth > 0.6 ? 'eat' : (pp.seed % 2 ? 'smile' : 'neutral'), chew, blink: blinkAt(t, pp.seed), turn: [-0.4, 0, 0.35][holdStep(t, pp.seed, 3)[0] % 3], arms: { r: [16, lerp(-110, -150, toMouth)], l: [-24, -104] }, noBrows: true });
    }
    // table top + partition (row A: wooden partitions, row B: long tables)
    g += `<g transform="translate(${tb.x},${tb.y}) scale(${s})">`;
    if (tb.row === 'A') g += `<rect x="-150" y="-150" width="12" height="150" fill="#c9a27a"/><rect x="138" y="-150" width="12" height="150" fill="#c9a27a"/>`;
    g += `<rect x="-150" y="-62" width="300" height="20" rx="6" fill="#d8b48c"/><rect x="-140" y="-42" width="280" height="42" fill="#c49b72"/>`;
    if (tb.people.length) for (const pp of tb.people) g += `<ellipse cx="${pp.dx}" cy="-66" rx="20" ry="7" fill="#fff"/><ellipse cx="${pp.dx}" cy="-68" rx="12" ry="4" fill="#e7a55a"/>`;
    if (tb.dishesOnly) g += `<ellipse cx="-40" cy="-66" rx="20" ry="7" fill="#fff"/><ellipse cx="30" cy="-66" rx="16" ry="6" fill="#fff"/><rect x="60" y="-82" width="14" height="18" rx="3" fill="#cfe3f5"/>`;
    g += '</g>';
    push(tb.y, Hz(g));
  }
  // free-table hint (optional glow for the "after" scene)
  if (opt.freeGlow) for (const tb of HALL.tables) if (!tb.people.length) push(tb.y + 1, `<rect x="${tb.x - 80 * tb.s}" y="${tb.y - 50 * tb.s}" width="${160 * tb.s}" height="${44 * tb.s}" rx="8" fill="none" stroke="${C.free}" stroke-width="4" opacity="${f1(opt.freeGlow)}"/>`);
  // kiosks + queues
  for (const k of HALL.kiosks) {
    const gh = opt.ghost ? opt.ghost(k) : 1; // analysis view: lines that are not being counted fade back
    const hz = opt.focus && opt.focus !== k.id;
    const sil = opt.sil && opt.sil(k); // a line close to the lens becomes a flat foreground silhouette (OpenTable framing)
    const G = (svg) => { const v = sil ? `<g filter="url(#silhouette)">${svg}</g>` : hz ? `<g filter="url(#haze)">${svg}</g>` : svg; return gh < 1 ? `<g opacity="${f1(gh)}">${v}</g>` : v; };
    push(k.ky - 1, sil ? (gh < 1 ? `<g opacity="${f1(gh)}"><g filter="url(#haze)">${kioskSVG(k)}</g></g>` : `<g filter="url(#haze)">${kioskSVG(k)}</g>`) : G(kioskSVG(k)));
    k.people.forEach((p, i) => {
      if (opt.skipQueue && opt.skipQueue(k, i)) return;
      const q = queuePos(k, i, t);
      push(q.y, G(charSVG(p.spec, { x: q.x, y: q.y, ...queuePose(k, p, i, t, q) })));
    });
  }
  // walkers
  HALL.walkers.forEach((w, i) => {
    const ph = (t * w.speed + w.off) % 1;
    let x, y, flip = false, back = false;
    if (i % 3 === 0) { x = lerp(700, 2100, ph); y = 735; flip = false; } // across, in front of counter
    else if (i % 3 === 1) { x = lerp(2150, 650, ph); y = 765; flip = true; }
    else { x = 1280 + Math.sin(i) * 90; y = lerp(1420, 980, ph); back = true; } // up the centre aisle
    if (opt.noAisleWalkers && i % 3 === 2) return;
    const s = y > 950 ? scaleAtY(y) : 0.46 + (y - 700) * 0.0012;
    push(y, Hz(charSVG(w.spec, { x, y, s, walk: (t * 1.6 + w.seed * 0.01) % 1, flip, back, turn: back ? 0 : flip ? -0.7 : 0.7, arms: w.tray ? { l: 'tray', r: 'tray' } : {}, prop: w.tray ? 'tray' : null, blink: blinkAt(t, w.seed), noBrows: true })));
  });
  for (const a of opt.actors || []) push(a.pose.y + (a.z || 0), charSVG(a.spec, a.pose));
  items.sort((a, b) => a[0] - b[0]);
  return hallBackground(t, opt) + items.map((x) => x[1]).join('') + (opt.cams ? camerasSVG(t, opt.cams) : '') + (opt.overlay || '');
}

// assumed camera positions (drawn small, labelled as an assumption in the film)
function camerasSVG(t, which) {
  let g = '';
  const cam = (x, y, rot, glow) => `<g transform="translate(${x},${y}) rotate(${rot})"><rect x="-26" y="-14" width="52" height="28" rx="8" fill="#fff" stroke="#c4cad3" stroke-width="3"/><circle cx="18" cy="0" r="9" fill="#1b2333"/><circle cx="18" cy="0" r="4" fill="${C.blue}"/><rect x="-8" y="-34" width="8" height="22" fill="#c4cad3"/>${glow ? `<path d="M30 0 L360 -120 L360 160Z" fill="${C.blue}" opacity="${f1(glow)}"/>` : ''}</g>`;
  if (which.queue !== undefined) g += cam(560, 700, 28, which.queue);
  if (which.tables !== undefined) g += cam(1950, 620, 160, which.tables);
  return g;
}

if (typeof module !== 'undefined') module.exports = { campusSVG, hyedangSVG, hallSVG, HALL, scaleAtY };

// ---------------------------------------------------------------- medium shot at a long table (screen space, 1920x1080)
// Same hall, closer: the duo at a table the app showed as free; diners all around, people waiting under the
// order monitors, trays passing — the lunch peak does not go away.
function tableShotSVG(t, o = {}) {
  const out = [];
  out.push(`<g transform="translate(960,540) scale(1.05) translate(-1000,-520)">${hallBackground(t, { monitorRed: o.monitorRed })}</g>`);
  const r = rng(515);
  // people waiting under the order monitors (backs, looking up)
  for (let i = 0; i < 7; i++) {
    const sp = makeCrowdSpec(r, 900 + i);
    out.push(charSVG(sp, { x: 150 + i * 52 + (i % 2) * 10, y: 760 + (i % 3) * 8, s: 0.62, back: true, lean: holdStep(t, 900 + i, 2.4)[0] % 2 ? 2 : -1, arms: i % 3 === 0 ? { r: 'phoneLow' } : {} }));
  }
  // trays passing behind
  for (let i = 0; i < 4; i++) {
    const sp = makeCrowdSpec(r, 920 + i);
    const dir = i % 2 ? -1 : 1;
    const ph = (t * 0.06 + i * 0.27) % 1;
    const x = dir > 0 ? lerp(420, 2000, ph) : lerp(2000, 420, ph);
    out.push(charSVG(sp, { x, y: 735 + i * 6, s: 0.6, walk: (t * 1.6 + i * 0.3) % 1, flip: dir < 0, turn: dir * 0.7, arms: { l: 'tray', r: 'tray' }, prop: i % 3 ? 'tray' : 'trayEmpty', noBrows: true, blink: blinkAt(t, 920 + i) }));
  }
  // midground tables, full
  for (let k = 0; k < 4; k++) {
    const tx = 560 + k * 360, ty = 860, s = 0.74;
    let g = '';
    for (let j = 0; j < 3; j++) {
      const sp = makeCrowdSpec(r, 940 + k * 3 + j);
      const seed = 940 + k * 3 + j;
      const toMouth = biteCycle(t, seed);
      g += charSVG(sp, { x: tx + (j - 1) * 64 * s, y: ty, s, seated: true, expr: toMouth > 0.6 ? 'eat' : seed % 2 ? 'smile' : 'neutral', chew: t % 1, blink: blinkAt(t, seed), turn: [-0.4, 0, 0.35][holdStep(t, seed, 3)[0] % 3], arms: { r: [16, lerp(-110, -150, toMouth)], l: [-24, -104] }, noBrows: true });
    }
    g += `<g transform="translate(${tx},${ty}) scale(${s})"><rect x="-150" y="-62" width="300" height="20" rx="6" fill="#d8b48c"/><rect x="-140" y="-42" width="280" height="42" fill="#c49b72"/>`;
    for (let j = 0; j < 3; j++) g += `<ellipse cx="${(j - 1) * 64}" cy="-66" rx="20" ry="7" fill="#fff"/><ellipse cx="${(j - 1) * 64}" cy="-68" rx="12" ry="4" fill="#e7a55a"/>`;
    out.push(g + '</g>');
  }
  // foreground: the duo's table
  const TY = 1005, S = 1.35;
  const actors = o.actors || [];
  for (const a of actors.filter((a) => a.behind)) out.push(charSVG(a.spec, a.pose));
  out.push(`<rect x="520" y="${TY - 92}" width="760" height="30" rx="10" fill="#d8b48c"/><rect x="536" y="${TY - 62}" width="728" height="160" fill="#c49b72"/>`);
  for (const d of o.dishes || []) out.push(`<ellipse cx="${d}" cy="${TY - 96}" rx="38" ry="12" fill="#fff"/><ellipse cx="${d}" cy="${TY - 99}" rx="24" ry="7" fill="#e7a55a"/>`);
  if (o.tablePhone) out.push(`<g transform="translate(${o.tablePhone.x},${TY - 98})"><rect x="-22" y="-8" width="44" height="16" rx="5" fill="#1e2433"/>${o.tablePhone.glow ? `<rect x="-20" y="-7" width="40" height="13" rx="4" fill="#7fd3a8"/><circle r="${f1(28 + 10 * Math.sin(t * 12))}" fill="none" stroke="#11845b" stroke-width="3" opacity="0.5"/>` : ''}</g>`);
  for (const a of actors.filter((a) => !a.behind)) out.push(charSVG(a.spec, a.pose));
  return out.join('');
}
if (typeof module !== 'undefined') module.exports.tableShotSVG = tableShotSVG;


// ---------------------------------------------------------------- explainer overlays (illustration, not model output)
const TAG = (x, y, text, col, a, size = 26) => `<g opacity="${f1(a)}" transform="translate(${f1(x)},${f1(y)})"><rect x="${f1(-text.length * size * 0.5 - 12)}" y="${-size - 12}" width="${f1(text.length * size + 24)}" height="${size + 18}" rx="${(size + 18) / 2}" fill="${col}"/><text x="0" y="-6" text-anchor="middle" font-family="Pretendard Variable" font-weight="800" font-size="${size}" fill="#fff">${text}</text></g>`;

/** camera counts the people standing in one kiosk's line zone (the left-middle kiosk, L2) */
function queueExplainSVG(t, t0) {
  const k = HALL.kiosks.find((x) => x.id === 'L2');
  const s = k.s;
  const ppl = k.people;
  const last = ppl[ppl.length - 1];
  const x0 = last.x - 46 * s, x1 = k.ux + 40 * s, yT = k.ky - 230 * s, yB = k.ky + 14 * s;
  let g = '';
  const za = clamp((t - t0) / 0.4);
  // assumed camera + its view
  const cam = [430, 760];
  g += `<path d="M${cam[0] + 30} ${cam[1]} L${x1} ${yT} L${x1} ${yB} L${x0} ${yB}Z" fill="#2448db" opacity="${f1(0.10 * za)}"/>`;
  g += `<g transform="translate(${cam[0]},${cam[1]}) rotate(24) scale(1.4)"><rect x="-26" y="-14" width="52" height="28" rx="8" fill="#fff" stroke="#c4cad3" stroke-width="3"/><circle cx="18" cy="0" r="9" fill="#1b2333"/><circle cx="18" cy="0" r="4" fill="#2448db" opacity="${f1(0.5 + 0.5 * Math.sin(t * 8))}"/><rect x="-8" y="-34" width="8" height="22" fill="#c4cad3"/></g>`;
  // line zone
  g += `<rect x="${f1(x0)}" y="${f1(yT)}" width="${f1(x1 - x0)}" height="${f1(yB - yT)}" rx="14" fill="none" stroke="#2448db" stroke-width="5" stroke-dasharray="16 10" opacity="${f1(za)}"/>`;
  g += TAG((x0 + x1) / 2, yT - 12, '왼쪽 가운데 줄 구역', '#2448db', za, 24);
  // boxes appear one by one: the person at the kiosk = ordering, the rest = waiting
  let counted = 0;
  ppl.forEach((p, i) => {
    const ta = t0 + 0.15 + i * 0.2;
    const a = clamp((t - ta) / 0.18);
    if (a <= 0) return;
    const col = p.ordering ? '#2448db' : '#e89b1c';
    const bx = p.x - 34 * s, by = p.y - 212 * s, bw = 68 * s, bh = 216 * s;
    const sc = 1 + (1 - a) * 0.25;
    g += `<g opacity="${f1(a)}" transform="translate(${f1(p.x)},${f1(p.y - 106 * s)}) scale(${f1(sc)}) translate(${f1(-p.x)},${f1(-(p.y - 106 * s))})"><rect x="${f1(bx)}" y="${f1(by)}" width="${f1(bw)}" height="${f1(bh)}" rx="6" fill="none" stroke="${col}" stroke-width="4"/><rect x="${f1(bx)}" y="${f1(by - 24)}" width="${p.ordering ? 62 : 42}" height="24" rx="4" fill="${col}"/><text x="${f1(bx + 6)}" y="${f1(by - 6)}" font-family="Pretendard Variable" font-weight="800" font-size="17" fill="#fff">${p.ordering ? '주문 중' : '대기'}</text></g>`;
    if (!p.ordering) counted++;
  });
  return { svg: g, counted, total: ppl.length - 1, zoneCenter: [(x0 + x1) / 2, yT] };
}

/** camera looks at the tables: seated person → 사용 중, nothing → 비어 보임, only dishes → 판단 어려움 */
function tableExplainSVG(t, t0) {
  let g = '';
  const za = clamp((t - t0) / 0.4);
  const cam = [2080, 600];
  g += `<path d="M${cam[0] - 30} ${cam[1]} L1100 760 L1100 920 L2060 920Z" fill="#2448db" opacity="${f1(0.08 * za)}"/>`;
  g += `<g transform="translate(${cam[0]},${cam[1]}) rotate(160) scale(1.4)"><rect x="-26" y="-14" width="52" height="28" rx="8" fill="#fff" stroke="#c4cad3" stroke-width="3"/><circle cx="18" cy="0" r="9" fill="#1b2333"/><circle cx="18" cy="0" r="4" fill="#2448db" opacity="${f1(0.5 + 0.5 * Math.sin(t * 8))}"/></g>`;
  const pick = HALL.tables.filter((tb) => tb.x > 1080);
  const stats = { busy: 0, free: 0, unsure: 0 };
  pick.sort((a, b) => a.x - b.x || a.y - b.y).forEach((tb, i) => {
    const a = clamp((t - (t0 + 0.25 + i * 0.1)) / 0.15);
    if (a <= 0) return;
    const st = tb.people.length ? 'busy' : tb.dishesOnly ? 'unsure' : 'free';
    stats[st]++;
    const col = { busy: '#a8533a', free: '#11845b', unsure: '#7b8494' }[st];
    const txt = { busy: '사용 중', free: '비어 보임', unsure: '판단 어려움' }[st];
    const s = tb.s;
    const bx = tb.x - 160 * s, by = tb.y - (tb.people.length ? 190 : 110) * s, bw = 320 * s, bh = tb.y + 4 - by;
    g += `<g opacity="${f1(a)}"><rect x="${f1(bx)}" y="${f1(by)}" width="${f1(bw)}" height="${f1(bh)}" rx="8" fill="${st === 'free' ? '#11845b22' : 'none'}" stroke="${col}" stroke-width="4" ${st === 'unsure' ? 'stroke-dasharray="10 7"' : ''}/>${TAG(tb.x, by - 4, txt, col, 1, 18)}</g>`;
  });
  return { svg: g, stats };
}
if (typeof module !== 'undefined') Object.assign(module.exports, { queueExplainSVG, tableExplainSVG });


// ---------------------------------------------------------------- foreground framing (screen space)
// backs of other students close to the lens, flattened to one tone, so the crowd frames the action
function fgFrame(t, which = 'both', alpha = 1) {
  const r = rng(808);
  let g = `<g opacity="${f1(alpha)}" filter="url(#silhouette)">`;
  const people = [];
  if (which !== 'right') people.push({ x: 120, y: 1260, s: 2.3 }, { x: 330, y: 1330, s: 2.0 });
  if (which !== 'left') people.push({ x: 1800, y: 1280, s: 2.35 }, { x: 1600, y: 1350, s: 1.9 });
  people.forEach((q, i) => {
    const sp = makeCrowdSpec(r, 980 + i);
    g += charSVG(sp, { x: q.x, y: q.y, s: q.s, back: true, lean: holdStep(t, 980 + i, 2.4)[0] % 2 ? 1.5 : -1, noShadow: true });
  });
  return g + '</g>';
}
/** a student carrying a tray crossing close to the lens; p = 0..1 across the frame */
function fgPasser(p, dir = 1, tone = true) {
  const sp = makeCrowdSpec(rng(4242), 1);
  const x = dir > 0 ? lerp(-300, 2250, p) : lerp(2250, -300, p);
  const body = charSVG(sp, { x, y: 1320, s: 2.6, walk: (p * 6) % 1, flip: dir < 0, turn: dir * 0.7, arms: { l: 'tray', r: 'tray' }, prop: 'tray', noBrows: true, noShadow: true });
  return tone ? `<g filter="url(#silhouette)">${body}</g>` : body;
}
const SIL_DEFS = '<defs><filter id="silhouette" color-interpolation-filters="sRGB"><feFlood flood-color="#39425a" result="f"/><feComposite in="f" in2="SourceAlpha" operator="in"/></filter><filter id="haze" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0.55"/><feColorMatrix type="matrix" values="0.76 0 0 0 0.224  0 0.76 0 0 0.228  0 0 0.76 0 0.234  0 0 0 1 0"/></filter></defs>';
if (typeof module !== 'undefined') Object.assign(module.exports, { fgFrame, fgPasser, SIL_DEFS, holdStep, biteCycle });
