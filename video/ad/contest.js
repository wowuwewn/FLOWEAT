// FLOWEAT V5 — contest cut (86.40 s). One student's lunch: problem → discovery → looks at the app and decides →
// walks the chosen way → how the app knows (AI on separate test videos) → kiosk → ticket QR → order status →
// store call → ready → lunch with a friend → brand.
// Final structure, script and checks: docs/FINAL.md; fact rules: docs/PRODUCT_CLAIMS.md. Loaded after char.js, op.js and film5.js and reuses their
// scenes and helpers; film5.js / the v5 film are unchanged by this file (it only sets default-off flags).
/* global kid, HERO5, FRIEND5, pal, E5, clamp5, lerp5, prog5, BEAT, BAR, Q12, r2, C, box, blinkAt, cafeteria, QL, QR,
   slam, panel, panels, pending, toScreen, keys, seq, pulse, drift, PHONE, KIOSK, VID, SIGQ, SIGT, CAP, T, T5, stat,
   secApp, secQueueExplain, analysisPanels, secTableExplain, sepCard, secArrive, secKiosk, secQR, tableScene, secCall,
   secReady, secEnd, secWaitCalc, secTableRules, secMonitor, opRender, fgSvg, ui */
const CSEGS = [[0.0, 0, 5.76, 1], [5.76, 5.76, 7.68, 0.5], [9.6, 7.68, 9.6, 0.5], [13.44, 9.6, 13.44, 1], [17.28, 250, 261.52, 1], [28.8, 264, 265.92, 1], [30.72, 270, 273.84, 1], [34.56, 202, 203.92, 1], [36.48, 204, 205.92, 1], [38.4, 206, 207.92, 1], [40.32, 208, 211.84, 1], [44.16, 216, 217.92, 0.5], [48.0, 51.84, 53.76, 1], [49.92, 218, 219.92, 0.5], [53.76, 53.76, 57.6, 0.5], [61.44, 57.6, 61.44, 1], [65.28, 130, 133.84, 1], [69.12, 64.32, 65.28, 0.5], [71.04, 65.28, 69.12, 1], [74.88, 238, 239.92, 1], [76.8, 240, 241.92, 0.5], [80.64, 71.04, 74.88, 1], [84.48, 242, 245.84, 1]];   // = timing_contest.json segments
window.SLOW_RANGES = CSEGS.filter((r) => r[3] < 1).map((r) => [r[1], r[2]]);
window.END_SLOGAN = '가기 전에, 알 수 있도록.';
window.NO_END_CREDITS = true;
window.NO_MATCHCUT = true;
function filmToSourceC(t) {
  let row = CSEGS[0];
  for (const r of CSEGS) if (t >= r[0] - 1e-6) row = r;
  return Math.min(row[2], row[1] + (t - row[0]) * row[3]);
}
window.filmToSource = filmToSourceC;

// ------------------------------------------------------------------ helpers (after assets/contest/sf_lib.js, renamed; T5 for type)
const SH = '<defs><filter id="sh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#141b2d" flood-opacity=".18"/></filter><filter id="shS" x="-10%" y="-10%" width="120%" height="140%"><feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#141b2d" flood-opacity=".16"/></filter><filter id="bgBlur" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="3.2"/></filter></defs>';
/** quiet source label (spec MOTION_DIRECTION §e): 24 px, dot, optional plate on busy backgrounds */
function srcLabel(x, y, kind, detail, o = {}) {
  const size = 24, a = o.a ?? 1;
  let g = '';
  const wEst = (kind.length + (detail ? detail.length + 3 : 0)) * size * 0.9 + 44;
  if (o.plate) g += `<rect x="${x - 14}" y="${y - size - 10}" width="${r2(wEst)}" height="${size + 22}" rx="${(size + 22) / 2}" fill="#fff" opacity=".9"/>`;
  g += `<circle cx="${x + 5}" cy="${r2(y - size * 0.34)}" r="5" fill="${o.dot ?? C.blue}"/>`;
  g += `<text x="${x + 20}" y="${y}" font-family="Pretendard Variable, Pretendard, sans-serif" font-size="${size}" font-weight="650" fill="#3b4459" letter-spacing="-0.3">${kind}${detail ? `<tspan fill="#5b6478" font-weight="500"> · ${detail}</tspan>` : ''}</text>`;
  return `<g opacity="${r2(a)}">${g}</g>`;
}
function viewfinder(r, a = 1, col = C.blue) {
  const [x, y, w, h] = r, L = Math.min(64, w / 4, h / 4);
  return `<path d="M${r2(x)} ${r2(y + L)}V${r2(y)}H${r2(x + L)} M${r2(x + w - L)} ${r2(y)}H${r2(x + w)}V${r2(y + L)} M${r2(x + w)} ${r2(y + h - L)}V${r2(y + h)}H${r2(x + w - L)} M${r2(x + L)} ${r2(y + h)}H${r2(x)}V${r2(y + h - L)}" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity="${r2(a)}"/>`;
}
function bubble(x, y, w, h, tx, ty, line1, line2, k = 1, col = C.blue) {
  if (k <= 0) return '';
  const bx = clamp5(tx, x + 40, x + w - 80);
  return `<g transform="translate(${tx},${ty}) scale(${r2(k)}) translate(${-tx},${-ty})"><g filter="url(#shS)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2.4}" fill="${col}"/><path d="M${bx} ${y + h - 2} L${tx} ${ty} L${bx + 56} ${y + h - 2}Z" fill="${col}"/></g>${T5(x + 44, y + (line2 ? 66 : h / 2 + 18), line1, 50, { fill: '#fff', w: 900 })}${line2 ? T5(x + 46, y + 112, line2, 30, { fill: '#dfe6ff', w: 700 }) : ''}</g>`;
}
const pill = (x, y, s, label, col, sc = 1, a = 1) => `<g transform="translate(${r2(x)},${r2(y)}) scale(${r2(sc)})" opacity="${r2(a)}"><rect x="${r2(-label.length * s * 0.5 - 24)}" y="${r2(-s * 0.95)}" width="${r2(label.length * s + 48)}" height="${r2(s * 1.9)}" rx="${r2(s * 0.95)}" fill="${col}"/>${T5(0, s * 0.36, label, s, { anchor: 'middle', fill: '#fff', w: 900 })}</g>`;
const travel = (x0, y0, cx, cy, x1, y1, col = C.blue, a = 1) => `<path d="M${r2(x0)} ${r2(y0)} Q${r2(cx)} ${r2(cy)} ${r2(x1)} ${r2(y1)}" stroke="${col}" stroke-width="5" stroke-dasharray="4 14" stroke-linecap="round" fill="none" opacity="${r2(a)}"/>`;
/** rectangle of a capture region on screen through a panel */
const capRect = (P, [x, y, w, h], pad = 6) => { const [a, b] = toScreen(P, x, y); return [a - pad, b - pad, w * P.k + 2 * pad, h * P.k + 2 * pad]; };
const hlRect = (r, col = C.blue, o = {}) => `<rect x="${r2(r[0])}" y="${r2(r[1])}" width="${r2(r[2])}" height="${r2(r[3])}" rx="${o.r ?? 20}" fill="${o.fill ?? 'none'}" stroke="${col}" stroke-width="${o.bw ?? 6}" ${o.dash ? 'stroke-dasharray="14 10"' : ''} opacity="${r2(o.a ?? 1)}"/>`;
/** a cell of a real capture lifted out at the same pixels, bigger (never retyped) */
function lift(id, src, cell, rect, col, a = 1, z = 6) {
  if (a <= 0) return '';
  panel(id, { ...PHONE, src, focus: cell, rect, clip: true, clipR: 20, z, alpha: a });
  return `<rect x="${rect[0] - 6}" y="${rect[1] - 6}" width="${rect[2] + 12}" height="${rect[3] + 12}" rx="26" fill="none" stroke="${col}" stroke-width="8" opacity="${r2(a)}"/>`;
}
/** a phone held up to the camera (POV): device body (back), the real screen (panel), sleeve + thumb (front) */
function povPhone(id, src, focus, R, a = 1) {
  const [x, y, w, h] = R;
  const back = `<g opacity="${r2(a)}" filter="url(#sh)"><rect x="${r2(x - 16)}" y="${r2(y - 16)}" width="${r2(w + 32)}" height="${r2(h + 32)}" rx="${r2(w * 0.09)}" fill="${C.ink}"/></g>`;
  const P = panel(id, { ...PHONE, src, focus, rect: R, clip: true, clipR: w * 0.07, alpha: a, z: 2 });
  const hx = x, hy = y + h;
  const front = a > 0.5 ? `<path d="M${r2(hx - 300)} 1200 Q${r2(hx - 140)} ${r2(hy - 40)} ${r2(hx + 30)} ${r2(Math.min(hy - 60, 1040))}" stroke="${HERO5.top}" stroke-width="150" stroke-linecap="round" fill="none"/><ellipse cx="${r2(hx + 20)}" cy="${r2(Math.min(hy - 120, 980))}" rx="36" ry="58" fill="${HERO5.skin}" transform="rotate(-24 ${r2(hx + 20)} ${r2(Math.min(hy - 120, 980))})"/>` : '';
  return { back, front, P };
}
/** the stair landing before the hall (decision scenes) */
function stairsBG(blur) {
  let bg = box(0, 0, 1920, 1080, 0, C.paper2) + box(0, 760, 1920, 320, 0, '#efe9de');
  for (let i = 0; i < 9; i++) { const x = -40 + i * 128, y = 820 - i * 84; bg += box(x, y, 132, 1080 - y, 0, '#ffffff') + box(x, y, 132, 16, 0, C.blueSoft); }
  bg += `<path d="M-40 700 L1110 -60" stroke="${C.ink2}" stroke-width="12" stroke-linecap="round" opacity=".5"/>`;
  bg += box(1680, 210, 210, 96, 22, C.amber) + T5(1785, 274, '식당 ↑', 46, { w: 900, anchor: 'middle' });
  return blur ? `<g filter="url(#bgBlur)">${bg}</g>` + box(0, 0, 1920, 1080, 0, C.paper, 'opacity=".18"') : bg;
}
const HOME = `${CAP}home_top.png`, L2C = [32, 466, 157, 80], R1C = [201, 552, 157, 80], POV = [560, 60, 800, 1100];

// ------------------------------------------------------------------ act 2 · looks, decides (17.28–28.80)
function nPhoneOpen(lt) {                       // T2: logo tile → app icon → his phone → POV
  const tq = Q12(lt + 200);
  let back = stairsBG(true), front = '', html = '';
  const k = prog5(lt, BEAT, BEAT + 0.42, E5.expo);
  back += kid(FRIEND5, { x: 270, y: 1250, s: 2.1, turn: 0.6, gaze: [1, 0.3], mouth: 'smile', blink: blinkAt(tq, 11) });
  back += kid(HERO5, { x: 640, y: 1210, s: 2.5, turn: 0.5, gaze: lt > BEAT ? [0.85, 0.6] : [0.2, -0.4], mouth: 'smile', arms: { l: [-8, 12], r: [70, 80] }, prop: 'phone', phoneGlow: lt > BEAT ? C.blue : undefined, blink: blinkAt(tq, 3) });
  const f = prog5(lt, 0, BEAT, E5.in);          // the logo tile drops into the hand
  if (f < 1) front += `<g transform="translate(${r2(lerp5(960, 905, f))},${r2(lerp5(380, 690, f))}) scale(${r2(lerp5(1, 0.2, f))})"><rect x="-110" y="-110" width="220" height="220" rx="56" fill="#fff" filter="url(#sh)"/><image href="floweat.svg" x="-80" y="-80" width="160" height="160"/></g>`;
  if (k > 0) {
    const from = [858, 560, 90, 150];
    const R = from.map((v, i) => lerp5(v, POV[i], k));
    const p = povPhone('pov', HOME, [0, 0, 390, 536], R, clamp5(k * 3));
    back += `<rect width="1920" height="1080" fill="${C.paper}" opacity="${r2(0.5 * k)}"/>` + p.back;
    front += p.front + srcLabel(64, 80, '실제 FLOWEAT 앱', '프로토타입 · 예시 데이터', { a: prog5(k, 0.8, 1) });
  }
  return { back, front, html };
}
function nPov11(lt) {                           // the line he always takes: 정문 쪽 11명
  let back = box(0, 0, 1920, 1080, 0, C.paper), front = '', html = '';
  const fy = keys(lt, [[0, 0], [0.42, 300]], E5.inOut);
  const p = povPhone('pov', HOME, [0, fy, 390, 536], POV);
  back += p.back;
  front += p.front + srcLabel(64, 80, '실제 FLOWEAT 앱', '프로토타입 · 예시 데이터');
  const a1 = prog5(lt, BEAT, BEAT + 0.2);
  if (a1 > 0) front += hlRect(capRect(p.P, R1C), C.coral, { a: a1, dash: false });
  const la = prog5(lt, 1.5 * BEAT, 1.5 * BEAT + 0.24, E5.snap);
  front += lift('lift', HOME, R1C, [70, 330, 420, 214], C.coral, la);
  front += stat(70, 640, '늘 가던 오른쪽 정문 쪽', '대기 11명', '5–9분', C.coral, prog5(lt, 2 * BEAT, 2 * BEAT + 0.3), 120);
  return { back, front, html };
}
function decisionScene(lt, phase) {             // SF1 composition: friend + hero waist-up, the real app in his phone
  const tq = Q12(lt + (phase === 'decide' ? 206 : 204));
  let back = stairsBG(true), front = '', html = '';
  const decide = phase === 'decide';
  const lookL = decide || lt > BEAT;
  back += kid(FRIEND5, { x: 270, y: 1250 - (decide ? 6 * pulse(lt, BEAT) * (lt > BEAT && lt < 2 * BEAT ? 1 : 0) : 0), s: 2.1, turn: 0.6, gaze: [1, 0.35], mouth: decide && lt > BEAT ? 'grin' : 'o', lean: 6, arms: { l: [-6, 10], r: decide && lt > 3 * BEAT ? [150, 30] : [10, 20] }, blink: blinkAt(tq, 11) });
  const turn = decide && lt > 2 * BEAT ? -0.6 : 0.5;
  back += kid(HERO5, { x: 640, y: 1210, s: 2.5, turn, gaze: decide && lt > 2 * BEAT ? [-0.8, -0.2] : lookL ? [0.85, 0.6] : [0.95, 0.75], mouth: decide ? 'grin' : lookL ? 'o' : 'hmm', brow: 0.4, arms: { l: [-8, 12], r: decide && lt > 3 * BEAT ? [150, 20] : [70, 80] }, prop: 'phone', phoneGlow: C.blue, blink: blinkAt(tq, 3) });
  const DEV = [1000, 128, 600, 1000];
  back += `<g filter="url(#sh)"><rect x="${DEV[0]}" y="${DEV[1]}" width="${DEV[2]}" height="${DEV[3]}" rx="66" fill="${C.ink}"/></g>`;
  const P = panel('pov', { ...PHONE, src: HOME, focus: [0, 199, 390, 645], rect: [1014, 142, 572, 946], clip: true, clipR: 54, z: 2 });
  front += hlRect(capRect(P, R1C), '#8a919c', { dash: true, bw: 5 });
  const sel = decide ? 1 : prog5(lt, BEAT, BEAT + 0.12);
  if (sel > 0) front += hlRect(capRect(P, L2C), C.blue, { bw: 7, a: sel });
  if (!decide && lt > 2 * BEAT && lt < 2 * BEAT + 0.7) {
    const [tx, ty] = toScreen(P, 110, 506), u = (lt - 2 * BEAT) / 0.7;
    front += `<circle cx="${r2(tx)}" cy="${r2(ty)}" r="${r2(18 + u * 44)}" fill="${C.blue}" opacity="${r2((1 - u) * 0.45)}"/><circle cx="${r2(tx)}" cy="${r2(ty)}" r="15" fill="#fff" stroke="${C.blue}" stroke-width="4"/>`;
  }
  const la = decide ? 1 : prog5(lt, 3 * BEAT, 3 * BEAT + 0.24, E5.snap);
  if (la > 0) {
    const [cx, cy] = toScreen(P, L2C[0], L2C[1]);
    front += `<path d="M${r2(cx + L2C[2] * P.k)} ${r2(cy)} L1480 318 L1480 508 L${r2(cx + L2C[2] * P.k)} ${r2(cy + L2C[3] * P.k)}Z" fill="${C.blue}" opacity="${r2(0.12 * la)}"/>`;
    front += lift('lift', HOME, L2C, [1480, 318, 372, 190], C.blue, la);
  }
  if (!decide) front += stat(96, 150, '왼쪽 가운데', '대기 4명', '1–4분', C.blue, prog5(lt, 3 * BEAT, 3 * BEAT + 0.3), 120);
  else front += bubble(96, 96, 600, 150, 560, 340, '그럼, 가운데로 가자!', '가운데 · 대기 4명', E5.back(clamp5(lt / 0.2)));
  front += srcLabel(1004, 104, '실제 FLOWEAT 앱', '프로토타입 · 예시 데이터');
  return { back, front, html };
}
function nSeats(lt) {                           // seats in the same app: scroll → 4인 테이블 13개 · 비어 보여요
  const tq = Q12(lt + 208);
  let back = box(0, 0, 1920, 1080, 0, C.paper) + `<rect x="0" y="0" width="560" height="1080" fill="#d6f3ea"/>`, front = '', html = '';
  let src = HOME, focus = [0, 300, 390, 536];
  if (lt >= 0.12 && lt < 0.96) src = seq('home_scroll1', lt, 0.12, 0.94, 30);
  if (lt >= 0.96) { src = `${CAP}home_seats.png`; focus = keys(lt, [[0.96, [0, 0, 390, 536]], [1.3, [0, 20, 390, 536]]], E5.inOut); }
  const p = povPhone('pov', src, focus, POV);
  back += p.back;
  front += p.front + srcLabel(64, 80, '실제 FLOWEAT 앱', '예시 데이터 · 좌석은 추정치');
  if (lt >= 1.3) {
    const a = prog5(lt, 1.44, 1.64);
    front += hlRect(capRect(p.P, [24, 128, 166, 104]), '#11845b', { a, bw: 7 });
    front += lift('lift', `${CAP}home_seats.png`, [24, 128, 166, 104], [60, 300, 440, 276], '#11845b', prog5(lt, 1.68, 1.92, E5.snap));
    front += stat(60, 680, '여럿이라면', '4인 테이블', '13개 · 비어 보여요 · 추정치', '#11845b', prog5(lt, 1.92, 2.2), 76);
  }
  const fa = E5.back(clamp5((lt - 2.9) / 0.3));   // the friend pops in: "둘이면 충분하지"
  if (fa > 0) front += `<g transform="translate(1560,1120) scale(${r2(fa)})">${kid(FRIEND5, { x: 0, y: 0, s: 1.3, flip: true, turn: -0.5, gaze: [-0.6, -0.4], mouth: 'grin', happy: true, arms: { r: [160, 10] }, blink: blinkAt(tq, 11) })}</g>`;
  return { back, front, html };
}
function nWalk(lt) {                            // "알고 움직이면." — phone away, up the stairs, walking (not running)
  const tq = Q12(lt + 212);
  let back = stairsBG(false), front = '', html = '';
  const u = prog5(lt, 1.2, 3.84, E5.lin);
  const pos = (x0, d) => { const x = lerp5(x0, x0 + 820, u), idx = clamp5(Math.floor((x - d + 40) / 128), 0, 8); return [x, 820 - idx * 84 + 6]; };
  const walking = u > 0 && u < 1;
  const [fx, fy] = pos(150, 0), [hx, hy] = pos(330, 0);
  back += kid(FRIEND5, { x: fx, y: fy, s: 1.15, run: walking ? (tq * 1.4 + 0.5) % 1 : null, turn: 0.5, gaze: [1, -0.2], mouth: 'smile', blink: blinkAt(tq, 11) });
  back += kid(HERO5, { x: hx, y: hy, s: 1.2, run: walking ? (tq * 1.4) % 1 : null, turn: 0.5, gaze: lt < 0.96 ? [0.3, 0.7] : [1, -0.2], mouth: 'grin', prop: lt < 0.96 ? 'phone' : undefined, phoneGlow: lt < 0.96 ? C.blue : undefined, blink: blinkAt(tq, 3) });
  const sk = E5.snap(clamp5(lt / 0.2));
  front += `<g transform="translate(1880,${r2(980 + (1 - sk) * 40)})" opacity="${r2(sk)}">${T5(0, 0, '알고 움직이면.', 118, { anchor: 'end', w: 900, fill: C.blue })}</g>`;   // lower right: clear of the climb
  return { back, front, html };
}
// ------------------------------------------------------------------ act 2 · the same hall, a different reaction (32.64–40.32)
function nQueueDots(lt, t) {                     // T1: the long line he skipped becomes the app's own count
  const tq = Q12(t);
  const read = clamp5(Math.floor((lt - BEAT * 0.5) / (BEAT / 4)) + 1, 0, 11);
  const gone = QR.splice(QR.length - read);
  let back = cafeteria(tq, false, { l: 0, r: 1 });
  QR.push(...gone);
  let front = '', html = '';
  back += kid(HERO5, { x: 520, y: 1230, s: 1.3, back: true, turn: 0.4 });
  const sa = prog5(lt, BEAT / 2, BEAT / 2 + 0.2);
  const swap = prog5(lt, 3 * BEAT, 3 * BEAT + 0.1);
  if (sa > 0) front += `<g opacity="${r2(sa * (1 - swap))}"><rect x="120" y="230" width="1680" height="130" rx="22" fill="#fff" filter="url(#shS)"/>${T5(200, 330, '대기', 84, { w: 900, fill: C.ink2 })}${T5(400, 330, `${read}명`, 104, { w: 900, fill: C.coral })}<circle cx="860" cy="296" r="19" fill="none" stroke="${C.ink}" stroke-width="6"/></g>`;
  for (let i = 1; i <= 11; i++) {
    const gi = 11 - i, ts = BEAT / 2 + gi * BEAT / 4, u = clamp5((lt - ts) / 0.32);
    if (u <= 0 || swap >= 1) continue;
    const p = QR[i], hx = p.x, hy = p.y - 262 * p.s, rx = 860 + i * 72, ry = 296;
    const k = E5.inOut(u), x = lerp5(hx, rx, k), y = lerp5(hy, ry, k) - Math.sin(Math.PI * k) * 150;
    front += `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(lerp5(66 * p.s, 18, E5.out(u)))}" fill="${C.ink}" opacity="${r2(1 - swap)}"/>`;
  }
  if (swap > 0) {
    front += lift('lift', HOME, R1C, [740, 196, 440, 224], C.coral, swap);
    front += srcLabel(740, 168, '앱에서 본 그 칸', '예시 데이터', { a: swap, plate: true });
  }
  front += srcLabel(64, 1040, '일러스트', '앱 수치는 예시', { plate: true });
  return { back, front, html };
}
function lineView(t, lt, hero) {                 // the duo at the end of the left-middle line (zoomed hall)
  const tq = Q12(t), z = 1.9, cx = 560, cy = 640;
  const last = QL[QL.length - 1];
  let g = `<g transform="translate(960,540) scale(${z}) translate(${-cx},${-cy})">${cafeteria(tq, false, { l: 0.7 })}`;
  g += kid(FRIEND5, { x: last.x - 60, y: last.y + 74, s: 0.66, flip: true, turn: -0.4, gaze: hero.fgaze || [-1, 0], mouth: 'smile', blink: blinkAt(tq, 11), arms: hero.farms });
  g += kid(HERO5, { x: last.x - 20, y: last.y + 52, s: 0.68, flip: true, turn: hero.turn ?? -0.3, gaze: hero.gaze || [-1, 0], mouth: hero.mouth || 'grin', happy: hero.happy, prop: hero.phone ? 'phone' : undefined, phoneGlow: hero.phone ? C.blue : undefined, blink: blinkAt(tq, 3) });
  g += '</g>';
  return { g, map: (x, y) => [(x - cx) * z + 960, (y - cy) * z + 540] };
}
function nInLine(lt, t) {                       // "앞에 4명." — the people ahead count off on 8ths
  const V = lineView(t, lt, { mouth: 'grin' });
  let back = V.g, front = '', html = '';
  QL.forEach((p, i) => {
    const [x, y] = V.map(p.x, p.y - 300 * p.s);
    const b = E5.back(clamp5((lt - 0.24 - i * BEAT / 2) / 0.2));
    if (b <= 0) return;
    if (i === 0) front += `<g opacity="${r2(clamp5(b))}">${box(x - 90, y - 40, 180, 44, 22, '#8a919c')}${T5(x, y - 9, '주문 중', 24, { anchor: 'middle', fill: '#fff' })}</g>`;
    else front += `<g transform="translate(${r2(x)},${r2(y - 10)}) scale(${r2(b)})"><circle r="30" fill="${C.blue}"/>${T5(0, 11, String(i), 34, { anchor: 'middle', fill: '#fff', w: 900 })}</g>`;
  });
  front += stat(1340, 300, '왼쪽 가운데 줄', '앞에 4명', '', C.blue, prog5(lt, 2.2 * BEAT, 2.2 * BEAT + 0.3), 130);
  front += srcLabel(64, 1040, '일러스트', '앱 수치는 예시', { plate: true });
  return { back, front, html };
}
function nHow(lt, t) {                          // "근데… 이건 어떻게 알지?" — the hall fades to a sketch, the question
  const V = lineView(t, lt, { phone: true, gaze: [0.4, 0.7], turn: 0.3, mouth: lt > BEAT ? 'o' : 'grin' });
  let back = V.g + `<rect width="1920" height="1080" fill="${C.paper}" opacity="${r2(0.62 * prog5(lt, BEAT, 3 * BEAT, E5.inOut))}"/>`;
  let front = '';
  const k = E5.back(clamp5((lt - 1.5 * BEAT) / 0.24));
  if (k > 0) front += `<g transform="translate(1360,420) scale(${r2(k)})">${T5(0, 0, '어떻게', 120, { anchor: 'middle', w: 900 })}${T5(0, 140, '알았을까?', 120, { anchor: 'middle', w: 900, fill: C.blue })}</g>`;
  return { back, front, html: '' };
}
// ------------------------------------------------------------------ AI part (40.32–53.76): two separate test videos, never one camera
const VR = [86, 196, 1000, 561];
function nConcept(lt) {                          // T4: video · AI · app icons → the video icon becomes the viewfinder
  let back = box(0, 0, 1920, 1080, 0, C.paper), front = '', html = '';
  front += T5(960, 230, 'AI 영상 분석', 84, { anchor: 'middle', w: 900, op: prog5(lt, 0, 0.2) * (1 - prog5(lt, 3 * BEAT - 0.12, 3 * BEAT + 0.1)) });
  const ICON = [[560, 440, 220, 150], [850, 440, 220, 150], [1140, 440, 220, 150]];
  const k = prog5(lt, 3 * BEAT, 3 * BEAT + 0.4, E5.inOut);
  ICON.forEach(([x, y, w, h], i) => {
    const a = E5.back(clamp5((lt - i * BEAT) / 0.18));
    if (a <= 0) return;
    const out = i === 0 ? 0 : k;
    const g0 = `<g transform="translate(${x + w / 2},${y + h / 2 + out * 400}) scale(${r2(a)}) translate(${-w / 2},${-h / 2})" opacity="${r2(1 - out)}">`;
    let body = `<rect width="${w}" height="${h}" rx="26" fill="#fff" filter="url(#shS)"/>`;
    if (i === 0) body = '';
    if (i === 1) body += `<rect x="70" y="35" width="80" height="80" rx="14" fill="${C.blue}"/>${T5(110, 90, 'AI', 40, { anchor: 'middle', fill: '#fff', w: 900 })}`;
    if (i === 2) body += `<rect x="85" y="20" width="50" height="110" rx="12" fill="${C.ink}"/><rect x="92" y="30" width="36" height="86" rx="6" fill="${C.blueSoft}"/>`;
    front += g0 + body + '</g>';
    if (i < 2 && a >= 1 && k < 0.5) front += `<path d="M${x + w + 14} ${y + h / 2} h42" stroke="${C.ink2}" stroke-width="6" stroke-linecap="round" opacity="${r2(1 - k * 2)}"/>`;
  });
  const a0 = E5.back(clamp5(lt / 0.18));
  const R = ICON[0].map((v, i) => lerp5(v, VR[i] - (i < 2 ? 24 : -48), k));
  if (a0 > 0) {
    front += `<rect x="${r2(R[0] + 24 * k)}" y="${r2(R[1] + 24 * k)}" width="${r2(R[2] - 48 * k)}" height="${r2(R[3] - 48 * k)}" rx="18" fill="#2b3245" opacity="${r2(a0)}"/>`;
    front += viewfinder(R, a0, C.blue);
    if (k < 0.3) front += `<path d="M${R[0] + 92} ${R[1] + 52} l46 24 l-46 24z" fill="#fff" opacity="${r2(a0 * (1 - k * 3))}"/>`;
  }
  front += srcLabel(64, 80, '개념 그림', '', {});
  return { back, front, html };
}
function vidFrame(dir, fi, a = 1) {
  return panel('vid', { ...VID, src: `${CAP}${dir}/v${String(Math.max(0, Math.min(120, fi))).padStart(3, '0')}.png`, focus: dir === 'ops_queue' ? [180, 60, 520, 292] : [40, 0, 640, 360], rect: VR, clip: true, clipR: 18, alpha: a, z: 2 });
}
function nTestQueue(lt) {                        // the synthetic queue test video: only people standing in line are counted
  let back = box(0, 0, 1920, 1080, 0, '#eef1f7'), front = '', html = '';
  vidFrame('ops_queue', Math.round(20 + lt * 30));
  front += viewfinder([VR[0] - 24, VR[1] - 24, VR[2] + 48, VR[3] + 48], 1, C.blue);
  front += srcLabel(VR[0] - 24, VR[1] - 52, '테스트 영상 AI 분석', '합성 영상 · 학교 CCTV 아님');
  const sa = prog5(lt, BEAT, BEAT + 0.24, E5.snap);
  if (sa > 0) {
    panel('sig', { ...SIGQ, src: `${CAP}ops_queue/s060.png`, focus: [10, 287, 345, 56], rect: [1180, 300 + (1 - sa) * 30, 660, 123], alpha: sa, clip: true, clipR: 18, z: 3 });
    front += srcLabel(1180, 272, 'AI 추론 결과', '이 영상의 L3 줄', { a: sa });
  }
  front += `<g opacity="${r2(prog5(lt, 2 * BEAT, 2 * BEAT + 0.24))}">${T5(1180, 560, '줄 선 사람만', 76, { w: 900 })}${T5(1180, 650, '센다', 76, { w: 900, fill: C.blue })}${T5(1180, 720, '주문 중인 사람은 따로', 32, { w: 700, fill: C.ink2 })}</g>`;
  return { back, front, html };
}
function nToApp(lt) {                            // T5: the count leaves the video and lands in the app's L3 cell
  let back = box(0, 0, 1920, 1080, 0, '#eef1f7') + box(1160, 0, 760, 1080, 0, C.blueSoft), front = '', html = '';
  const P = vidFrame('ops_queue', Math.round(78 + lt * 20));
  front += viewfinder([VR[0] - 24, VR[1] - 24, VR[2] + 48, VR[3] + 48], 1, C.blue);
  front += srcLabel(VR[0] - 24, VR[1] - 52, '테스트 영상 AI 분석', '합성 영상 · 학교 CCTV 아님');
  const AR = [1240, 330, 600, 345];
  const A = panel('app', { ...PHONE, src: `${CAP}vis_L3.png`, focus: [20, 368, 181, 104], rect: AR, clip: true, clipR: 26, z: 3 });
  front += srcLabel(AR[0], AR[1] + AR[3] + 44, '앱 화면', '테스트 영상 결과 연결 시');
  const [px, py] = toScreen(P, 560, 146), [ex, ey] = toScreen(A, 110, 420);
  const ring = prog5(lt, 0, 0.18, E5.snap);
  front += `<rect x="${r2(px - 86)}" y="${r2(py - 30)}" width="172" height="60" rx="30" fill="none" stroke="${C.blue}" stroke-width="6" opacity="${r2(ring)}"/>`;
  const u = E5.inOut(prog5(lt, BEAT, 2.5 * BEAT, E5.lin));
  const Pq = (v) => { const a = (1 - v) ** 2, b = 2 * v * (1 - v), c = v * v; return [a * (px + 80) + b * 1150 + c * ex, a * py + b * 40 + c * (ey - 40)]; };
  if (u > 0 && u < 1) {
    front += travel(px + 80, py, 1150, 40, ex, ey - 40, C.blue, 0.6);
    for (const d of [0.1, 0.05]) { const [x, y] = Pq(Math.max(0, u - d)); front += pill(x, y, 30, 'L3 대기 3', '#14a38b', 1.25, 0.25); }
    const [mx, my] = Pq(u); front += pill(mx, my, 30, 'L3 대기 3', '#14a38b', 1.35);
  }
  const land = prog5(lt, 2.5 * BEAT, 2.5 * BEAT + 0.2, E5.snap);
  if (land > 0) front += hlRect(capRect(A, [32, 380, 157, 80]), C.blue, { bw: 7, a: land });
  front += `<g opacity="${r2(prog5(lt, 0.3, 0.54))}">${T5(86, 880, '테스트 영상의 안쪽(L3) 줄', 34, { w: 700, fill: C.ink2 })}${T5(86, 970, '대기 3명', 84, { w: 900 })}${T5(470, 970, '→ 1–4분', 84, { w: 900, fill: C.blue })}</g>`;
  return { back, front, html };
}
function nTestTables(lt) {                       // a different public test video: tables judged
  let back = box(0, 0, 1920, 1080, 0, '#f3eee4'), front = '', html = '';
  vidFrame('ops_tables', Math.round(20 + lt * 30));
  front += viewfinder([VR[0] - 24, VR[1] - 24, VR[2] + 48, VR[3] + 48], 1, C.amber);
  front += srcLabel(VR[0] - 24, VR[1] - 52, '다른 테스트 영상 AI 분석', '공개 영상 · 학교 CCTV 아님', { dot: C.amber });
  const items = [['사용 중', C.coral, false], ['판단 어려움', '#7b8494', true], ['비어 보임', '#11845b', false]];
  items.forEach(([s, col, dash], i) => {
    const k = E5.back(clamp5((lt - 0.24 - i * BEAT) / 0.2));
    if (k <= 0) return;
    const y = 300 + i * 150;
    front += `<g transform="translate(1210,${y}) scale(${r2(k)})"><rect x="0" y="-62" width="${s.length * 62 + 80}" height="104" rx="52" fill="${dash ? '#fff' : col}" stroke="${col}" stroke-width="6" ${dash ? 'stroke-dasharray="16 10"' : ''}/>${T5(40, 12, s, 56, { fill: dash ? col : '#fff', w: 900 })}</g>`;
  });
  return { back, front, html };
}
function nRules(lt) {                             // "애매하면, 빈자리로 안 센다" — three rules, the conservative one stressed
  let back = box(0, 0, 1920, 1080, 0, '#f3eee4'), front = '', html = '';
  vidFrame('ops_tables', 78, 0.45);
  front += viewfinder([VR[0] - 24, VR[1] - 24, VR[2] + 48, VR[3] + 48], 0.5, C.amber);
  front += srcLabel(VR[0] - 24, VR[1] - 52, '다른 테스트 영상 AI 분석', '공개 영상 · 학교 CCTV 아님', { dot: C.amber });
  const rows = [['사람 · 가방', '사용 중', C.coral, false], ['식기만 · 가려짐', '판단 어려움', '#7b8494', true], ['아무것도 없음', '비어 보임', '#11845b', false]];
  rows.forEach(([cond, res, col, dash], i) => {
    const k = E5.snap(clamp5((lt - 0.12 - i * BEAT) / 0.2));
    if (k <= 0) return;
    const y = 300 + i * 150, hi = i === 1 ? prog5(lt, 3 * BEAT, 3 * BEAT + 0.2) : 0;
    front += `<g transform="translate(${r2((1 - k) * 80)},0)" opacity="${r2(k)}"><rect x="1150" y="${y - 70}" width="720" height="120" rx="30" fill="${hi > 0 ? '#e9ebf0' : '#fff'}" filter="url(#shS)"/>${T5(1186, y + 6, cond, 38, { w: 800 })}<rect x="1530" y="${y - 44}" width="${res.length * 40 + 60}" height="70" rx="35" fill="${dash ? '#fff' : col}" stroke="${col}" stroke-width="5" ${dash ? 'stroke-dasharray="12 8"' : ''}/>${T5(1560, y + 6, res, 34, { fill: dash ? col : '#fff', w: 900 })}</g>`;
  });
  front += `<g opacity="${r2(prog5(lt, 3 * BEAT, 3 * BEAT + 0.24))}">${T5(86, 900, '애매하면,', 76, { w: 900 })}${T5(470, 900, '빈자리로 안 센다', 76, { w: 900, fill: C.blue })}</g>`;
  return { back, front, html };
}
function nZones(lt) {                             // the app's seat zone: 4 tables from the video; the rest are sample data
  let back = box(0, 0, 1920, 1080, 0, '#fff1cc'), front = '', html = '';
  const R = [140, 250, 1100, 659];
  const P = panel('app', { ...PHONE, src: `${CAP}vis_zones.png`, focus: [-2, 330, 394, 236], rect: R, clip: true, clipR: 30, z: 2, alpha: prog5(lt, 0, 0.2) });
  front += srcLabel(P.tx + (-2) * P.k, P.ty + 330 * P.k - 22, '앱 화면', '영상 기반 테이블 4개 · 나머지는 예시 데이터');
  const u = E5.inOut(prog5(lt, 0.3, 1.1, E5.lin));
  const [ex, ey] = toScreen(P, 333, 404);
  if (u > 0 && u < 1) front += pill(lerp5(1700, ex, u), lerp5(900, ey, u) - Math.sin(Math.PI * u) * 160, 30, '테이블 4개 판정', C.amber, 1.2);
  const land = prog5(lt, 1.1, 1.3, E5.snap);
  if (land > 0) {
    front += hlRect(capRect(P, [290, 398, 86, 25]), C.blue, { bw: 6, a: land, r: 10 });
    const g = capRect(P, [20, 430, 170, 38], 8);
    front += hlRect(g, '#8a919c', { bw: 5, a: land, dash: true, r: 12 }) + srcLabel(1290, 730, '점선 안 초록 4칸', '영상 밖 예시 데이터(시뮬레이션)', { a: land, dot: '#8a919c' });
  }
  front += `<g opacity="${r2(prog5(lt, 1.2, 1.44))}">${T5(1290, 470, '영상 속 테이블 4개', 56, { w: 900 })}${T5(1290, 550, '사용 중 3 · 판단 어려움 1', 40, { w: 800, fill: C.ink2 })}${T5(1290, 640, '→ 앱에 반영', 64, { w: 900, fill: C.blue })}</g>`;
  return { back, front, html };
}
function nBackInLine(lt, t) {                    // back to him: "그 결과가, 앱으로 들어와." — the line moves, it's his turn
  const V = lineView(t, lt, { phone: true, gaze: lt < 2 * BEAT ? [0.4, 0.7] : [-1, -0.2], turn: lt < 2 * BEAT ? 0.3 : -0.3, mouth: 'grin', happy: lt > 2 * BEAT && lt < 3 * BEAT });
  let back = V.g, front = '', html = '';
  const ia = prog5(lt, 0.2, 0.5) * (1 - prog5(lt, 2.4 * BEAT, 2.8 * BEAT));
  if (ia > 0) front += `<g opacity="${r2(ia)}" transform="translate(1300,240)">${box(0, 0, 480, 300, 36, '#fff', 'filter="url(#sh)"')}${pill(130, 90, 26, 'L3 대기 3', '#14a38b', 1)}${pill(330, 90, 26, '테이블 4개', C.amber, 1)}<path d="M140 140 Q240 230 240 250 M330 140 Q240 230 240 250" stroke="${C.ink2}" stroke-width="5" fill="none"/>${T5(240, 270, '→ 앱', 40, { anchor: 'middle', w: 900, fill: C.blue })}</g>`;
  const mc = prog5(lt, BAR - 0.3, BAR, E5.in);   // match cut: the kiosk pillar grows into the kiosk screen
  if (mc > 0) { const [kx, ky] = V.map(650, 500); front += `<rect x="${r2(lerp5(kx - 20, -40, mc))}" y="${r2(lerp5(ky - 40, -40, mc))}" width="${r2(lerp5(40, 2000, mc))}" height="${r2(lerp5(80, 1160, mc))}" rx="${r2(lerp5(10, 0, mc))}" fill="#eef1f7" opacity="${r2(clamp5(mc * 1.5))}"/>`; }
  return { back, front, html };
}
// ------------------------------------------------------------------ act 3 (72.96–86.40): food, lunch, the recap, the brand
function nTray(lt, t) {
  const tq = Q12(t);
  let back = `<g filter="url(#bgBlur)">${cafeteria(tq, true, { l: 0, r: 0 })}</g>` + box(0, 0, 1920, 1080, 0, C.paper, 'opacity=".3"');
  back += box(60, 360, 1180, 120, 26, C.amber) + T5(650, 445, '바비든든 · 받는 곳', 64, { anchor: 'middle', w: 900 });
  back += box(40, 700, 1240, 180, 24, '#c9cfdc') + box(40, 700, 1240, 28, 14, '#e2e5ec');
  const u = prog5(lt, 0.6, BAR, E5.inOut), walking = u > 0 && u < 1;
  back += kid(HERO5, { x: lerp5(760, 1500, u), y: 1080, s: 1.5, run: walking ? (tq * 1.4) % 1 : null, turn: walking ? 0.5 : 0, gaze: walking ? [1, 0] : [0, 0.4], mouth: 'grin', happy: !walking, prop: 'tray', blink: blinkAt(tq, 3) });
  return { back, front: T5(1820, 300, '받아서,', 96, { anchor: 'end', w: 900, op: prog5(lt, 0.3, 0.6) }), html: '' };
}
function nEat(lt, t) {                            // SF3: the opening's hall, the long line still there; he eats with his friend
  const tq = Q12(t), z = 1 + 0.04 * prog5(lt, 0, BAR, E5.inOut);
  let g = `<g transform="translate(960,540) scale(${r2(z)}) translate(-960,-540)"><g filter="url(#bgBlur)">${cafeteria(tq, true, { l: 0, r: 0.45 })}</g>${box(0, 0, 1920, 1080, 0, C.paper, 'opacity=".22"')}`;
  const talk = Math.floor(tq / 0.5) % 2;
  g += kid(HERO5, { x: 470, y: 1060, s: 1.6, turn: 0.5, gaze: [1, -0.1], mouth: talk ? 'grin' : 'open', happy: talk === 1, arms: { l: [30, 40], r: [30, 40] }, blink: blinkAt(tq, 3) });
  g += kid(FRIEND5, { x: 1040, y: 1060, s: 1.6, flip: true, turn: -0.5, gaze: [-1, -0.1], mouth: talk ? 'open' : 'grin', happy: talk === 0, arms: { l: [30, 40], r: [96, -60] }, blink: blinkAt(tq, 11) });
  g += box(180, 860, 1160, 260, 40, '#d8b48c') + box(180, 860, 1160, 16, 8, '#e6c7a2');
  for (const tx of [290, 860]) {
    g += box(tx, 892, 300, 110, 20, '#9aa3b5') + `<ellipse cx="${tx + 90}" cy="932" rx="62" ry="26" fill="#fff"/><ellipse cx="${tx + 90}" cy="924" rx="48" ry="14" fill="#c46a2c"/><ellipse cx="${tx + 215}" cy="942" rx="50" ry="22" fill="#fff"/><ellipse cx="${tx + 215}" cy="936" rx="38" ry="11" fill="#f3e6c4"/>`;
    for (let k = 0; k < 2; k++) { const u = (t * 0.9 + k * 0.5) % 1; g += `<path d="M${tx + 84 + k * 26} ${r2(896 - u * 80)} q-14 -20 0 -40" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" opacity="${r2(0.8 * (1 - u))}"/>`; }
  }
  g += `<g transform="translate(735,1000) rotate(-8)"><rect x="-70" y="-30" width="140" height="60" rx="13" fill="${C.ink}"/><rect x="-61" y="-22" width="122" height="44" rx="8" fill="#13a06f"/><path d="M-14 0 L-4 9 L14 -9" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></g>`;
  const front = T5(1880, 300, '맛있게,', 96, { anchor: 'end', w: 900, op: prog5(lt, 0.2, 0.4) }) + T5(1880, 408, '여유 있게.', 96, { anchor: 'end', w: 900, fill: C.blue, op: prog5(lt, 0.44, 0.64) });
  return { back: g, front, html: '' };
}
function nRecap(lt, t) {                          // the opening's beat words, answered: 줄 보고 / 자리 알고 / 앉아서 / 맛있게.
  const tq = Q12(t);
  const W = [['줄, 미리 보고', C.paper, C.blue], ['자리, 미리 알고', C.blueSoft, C.ink], ['주문 상태는 폰으로', '#d6f3ea', '#11845b'], ['점심은 여유 있게.', '#fff1cc', C.ink]];
  const i = clamp5(Math.floor(lt / BEAT), 0, 3), lb = lt - i * BEAT;
  const [w, bg, col] = W[i];
  let back = box(0, 0, 1920, 1080, 0, bg), front = '';
  const pose = [{ prop: 'phone', phoneGlow: C.blue, gaze: [0.6, 0.6], mouth: 'smile' }, { gaze: [0.6, -0.4], mouth: 'grin', happy: true }, { gaze: [0, 0], mouth: 'smile', arms: { l: [20, 30], r: [20, 30] } }, { gaze: [0, -0.2], mouth: 'open', happy: true, prop: 'tray' }][i];
  back += kid(HERO5, { x: 1500, y: 1130 - 14 * pulse(lt, 0), s: 1.6, turn: -0.3, ...pose, blink: blinkAt(tq, 3) });
  const k = E5.snap(clamp5(lb / 0.12));
  front += `<g transform="translate(120,${r2(600 + (1 - k) * 40)})" opacity="${r2(k)}">${T5(0, 0, w, 140, { w: 900, fill: col })}</g>`;
  return { back, front, html: '' };
}
function nEndCard(lt) {                           // brand + one honest card (facts that the ad does not narrate)
  let back = box(0, 0, 1920, 1080, 0, C.blue), front = '';
  front += `<g transform="translate(960,300)"><rect x="-90" y="-90" width="180" height="180" rx="46" fill="#fff"/><image href="floweat.svg" x="-66" y="-66" width="132" height="132"/></g>`;
  front += T5(960, 500, 'FLOWEAT', 120, { anchor: 'middle', fill: '#fff', w: 900, ls: -2 });
  front += T5(960, 590, '가기 전에, 알 수 있도록.', 54, { anchor: 'middle', fill: '#fff', w: 800 });
  const ga = E5.back(clamp5((lt - 0.2) / 0.3));
  if (ga > 0) front += `<g transform="translate(960,690) scale(${r2(ga)})">${box(-560, -48, 1120, 80, 40, '#fff')}${T5(0, 8, '생성형 AI(Claude) × 바이브코딩으로 만든 실제 작동 웹앱', 36, { anchor: 'middle', fill: C.blue, w: 900 })}</g>`;
  const L = ['FLOWEAT 프로토타입 · 앱의 대기·좌석 수치는 점심 피크 시뮬레이션(예시), 자리는 추정치',
    'AI 분석: 별도 테스트 영상(Intel IoT DevKit 공개 영상, CC BY 4.0) · 학교 CCTV·POS 미연동',
    '음악 “Disco Ain’t Old School” Michael Ramir C. (Mixkit) · 내레이션 AI 합성 음성(Supertonic 3)'];
  L.forEach((s, i) => { front += T5(960, 812 + i * 56, s, 30, { anchor: 'middle', fill: '#dfe6ff', w: 600, op: prog5(lt, 0.1 + i * 0.12, 0.3 + i * 0.12) }); });
  const ring = 0.5 + 0.5 * Math.sin(lt * Math.PI * 0.5);
  back += `<circle cx="960" cy="300" r="${r2(150 + 20 * ring)}" fill="none" stroke="#fff" stroke-opacity="${r2(0.12 + 0.06 * ring)}" stroke-width="4"/>`;
  return { back, front, html: '' };
}


// ------------------------------------------------------------------ camera AI sequence v2 (40.32–53.76): how the camera reads the line and the
// tables, as an in-world motion graphic (restores and upgrades v5 secQueueExplain / secTableExplain). Example numbers only —
// one quiet '작동 원리 예시 · 시뮬레이션' label; no test-video footage, no model names. Source time 250–259.6 (A+B), 260–263.84 (C).
const CAM_ZONE = [384, 448, 690, 760];               // the left-middle line in hall coordinates (as in secQueueExplain)
function camPeople(map) {                             // screen boxes for QL (0 = ordering)
  return QL.map((p) => { const [x0, y0] = map(p.x - 36 * p.s, p.y - 304 * p.s), [x1, y1] = map(p.x + 36 * p.s, p.y + 8); return [x0, y0, x1 - x0, y1 - y0]; });
}
function cornerBox(r, k, col, sw = 6) {                // recognition box: corners draw in, then the frame fills
  const [x, y, w, h] = r, L = Math.min(w, h) * 0.32 * clamp5(k * 1.4) + 2;
  const d = `M${r2(x)} ${r2(y + L)}V${r2(y)}H${r2(x + L)} M${r2(x + w - L)} ${r2(y)}H${r2(x + w)}V${r2(y + L)} M${r2(x + w)} ${r2(y + h - L)}V${r2(y + h)}H${r2(x + w - L)} M${r2(x + L)} ${r2(y + h)}H${r2(x)}V${r2(y + h - L)}`;
  return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>` + (k > 0.7 ? `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="10" fill="${col}" opacity="${r2(0.14 * clamp5((k - 0.7) / 0.3))}" stroke="${col}" stroke-width="2" stroke-opacity=".5"/>` : '');
}
function odometer(x, y, n, size, col, id) {           // spring-rolling digit (n may be fractional while rolling)
  let d = '';
  for (let i = 0; i <= 5; i++) d += T5(0, (i - n) * size * 1.6, String(i), size, { anchor: 'middle', w: 900, fill: col });
  return `<defs><clipPath id="${id}"><rect x="${x - size * 0.5}" y="${y - size * 0.92}" width="${size}" height="${size * 1.12}"/></clipPath></defs><g clip-path="url(#${id})"><g transform="translate(${x},${y})">${d}</g></g>`;
}
const spring = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.exp(-7 * u) * Math.cos(9 * u));   // overshoot then settle
const TS2 = ['busy', 'busy', 'free', 'busy', 'unsure', 'busy', 'bag', 'free', 'busy', 'busy'];   // example: 사용 중 7 (가방 1) · 비어 보임 2 · 판단 어려움 1
const STY = { busy: { col: C.coral, fill: '#ffe6df', label: '사용 중' }, bag: { col: C.coral, fill: '#ffe6df', label: '사용 중' }, free: { col: '#11845b', fill: '#d6f3ea', label: '비어 보임' }, unsure: { col: '#6b7384', fill: '#ffffff', label: '판단 어려움' } };
function stateIcon(st) {
  if (st === 'busy') return `<circle cx="0" cy="-16" r="20" fill="${C.coral}"/><path d="M-34 30 Q0 -6 34 30Z" fill="${C.coral}"/>`;
  if (st === 'bag') return `<rect x="-26" y="-20" width="52" height="44" rx="12" fill="${C.coral}"/><path d="M-12 -20 q12 -20 24 0" stroke="${C.coral}" stroke-width="7" fill="none"/>`;
  if (st === 'free') return `<path d="M-30 2 L-8 24 L32 -20" stroke="#11845b" stroke-width="14" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<circle r="34" fill="none" stroke="#6b7384" stroke-width="7" stroke-dasharray="10 8"/>${T5(0, 16, '?', 48, { anchor: 'middle', w: 900, fill: '#6b7384' })}`;
}
function tileFace(tb, j, st, showState) {           // a top-down table: real face (people / dishes / bag) or its state face
  let g = '';
  if (!showState) {
    g += `<rect x="-150" y="-128" width="300" height="256" rx="34" fill="#fff" opacity=".9"/>` + tableArt({ w: tb.w, h: tb.h }, 1, '#d8b48c');
    if (st === 'busy') tb.seats.forEach((s_, si) => { if ((si + j) % 4 !== 3) g += token(pal(200 + j * 4 + si), s_[0] - tb.x, s_[1] - tb.y, si < 2, 1, 1); });
    if (st === 'bag') g += token(null, tb.seats[0][0] - tb.x, tb.seats[0][1] - tb.y, true, 1.3, 1, true);
    if (st === 'unsure') g += `<circle cx="-40" cy="-6" r="17" fill="#fff"/><circle cx="-40" cy="-6" r="8" fill="#eef0f3"/><circle cx="22" cy="12" r="14" fill="#fff"/><circle cx="62" cy="-14" r="10" fill="#cfe3f5"/>`;
    return g;
  }
  const S = STY[st];
  g += `<rect x="-150" y="-128" width="300" height="256" rx="34" fill="${S.fill}" stroke="${S.col}" stroke-width="7" ${st === 'unsure' ? 'stroke-dasharray="18 12"' : ''}/>`;
  g += `<g opacity=".35">${tableArt({ w: tb.w, h: tb.h }, 1, '#d8b48c')}</g>`;
  if (st === 'unsure') g += `<circle cx="-40" cy="-6" r="17" fill="#fff"/><circle cx="22" cy="12" r="14" fill="#fff"/><circle cx="62" cy="-14" r="10" fill="#cfe3f5"/>`;
  g += `<g transform="translate(0,-6)">${stateIcon(st)}</g>`;
  g += `<g transform="translate(0,100)">${box(-100, -26, 200, 50, 25, S.col === '#6b7384' ? '#6b7384' : S.col)}${T5(0, 10, S.label, 28, { anchor: 'middle', fill: '#fff', w: 800 })}</g>`;
  return g;
}
function nCamAB(lt, t) {
  const tq = Q12(t);
  let back = '', front = '';
  const A_END = 4.80, B0 = 5.28, RTD = 1.92;            // v5: a 1-bar 'real-time' beat after 대기 4명
  let rl = -1;
  if (lt >= A_END && lt < A_END + RTD) { rl = lt - A_END; lt = A_END - 1e-3; } else if (lt >= A_END + RTD) lt -= RTD;
  if (lt < B0) {
    // ---------- A · the line: camera drops in, its view opens onto the left-middle line, people are counted
    const zk = prog5(lt, 0.96, 1.44, E5.inOut);
    const z = lerp5(1.0, 2.05, zk), cx = lerp5(960, 540, zk), cy = lerp5(560, 600, zk);
    const whip = prog5(lt, A_END, B0, E5.in);
    const map = (x, y) => [(x - cx) * z + 960 - whip * 2200, (y - cy) * z + 540];
    back += `<g transform="translate(${r2(960 - whip * 2200)},540) scale(${r2(z)}) translate(${r2(-cx)},${r2(-cy)})">${cafeteria(tq, false, { l: 0.5 * prog5(lt, 0.6, 1.0) })}</g>`;
    back += `<rect width="1920" height="1080" fill="${C.paper}" opacity="${r2(0.62 * (1 - prog5(lt, 0, 0.3)) + 0.5 * prog5(lt, 1.2, 1.5) * (1 - whip))}"/>`;
    const zr = (() => { const [a, b] = map(CAM_ZONE[0], CAM_ZONE[1]), [c, d] = map(CAM_ZONE[2], CAM_ZONE[3]); return [a - 24, b - 24, c - a + 48, d - b + 48]; })();
    // the zoomed line is shown at full strength inside the viewfinder (paper veil outside)
    if (zk > 0) back += `<g clip-path="url(#vfClip)"><g transform="translate(${r2(960 - whip * 2200)},540) scale(${r2(z)}) translate(${r2(-cx)},${r2(-cy)})">${cafeteria(tq, false, { l: 0.5 })}</g></g><defs><clipPath id="vfClip"><rect x="${r2(zr[0])}" y="${r2(zr[1])}" width="${r2(zr[2])}" height="${r2(zr[3])}" rx="14"/></clipPath></defs>`;
    // ceiling camera: drops on beat 1, swings toward the line, then rides to the top-right
    const drop = E5.back(clamp5(lt / 0.36));
    const camX = lerp5(700, 1250, zk) - whip * 600, camY = lerp5(-160, 150, drop), camR = lerp5(-34, -18, zk);
    const lens = [camX - 62 * 1.1 * Math.cos(camR * Math.PI / 180), camY - 62 * 1.1 * Math.sin(camR * Math.PI / 180)];
    const cone = prog5(lt, 0.48, 0.96, E5.out) * (1 - prog5(lt, 1.2, 1.5));
    if (cone > 0) {
      const [a, b] = [zr[0], zr[1] + zr[3]], [c, d] = [zr[0] + zr[2], zr[1] + zr[3]];
      const ax = lerp5(lens[0], a, cone), ay = lerp5(lens[1], b, cone), bx = lerp5(lens[0], c, cone), by = lerp5(lens[1], d, cone);
      front += `<path d="M${r2(lens[0])} ${r2(lens[1])} L${r2(ax)} ${r2(ay)} L${r2(bx)} ${r2(by)}Z" fill="${C.blue}" opacity=".13"/><path d="M${r2(lens[0])} ${r2(lens[1])} L${r2(ax)} ${r2(ay)} M${r2(lens[0])} ${r2(lens[1])} L${r2(bx)} ${r2(by)}" stroke="${C.blue}" stroke-width="4" stroke-dasharray="10 10" opacity=".7"/>`;
    }
    front += `<line x1="${r2(camX + 10)}" y1="0" x2="${r2(camX + 10)}" y2="${r2(camY - 80)}" stroke="#c4cad3" stroke-width="10"/>`;
    front += camGlyph(camX, camY, 1.1, camR, 1, 0.5 + 0.5 * Math.sin(t * 12));
    if (zk > 0) {
      front += brackets(zr, zk, C.blue);
      const sc = prog5(lt, 1.0, 1.44);
      if (sc > 0 && sc < 1) front += `<rect x="${r2(zr[0])}" y="${r2(zr[1] + zr[3] * sc - 3)}" width="${r2(zr[2])}" height="6" fill="${C.blue}" opacity=".8"/><rect x="${r2(zr[0])}" y="${r2(zr[1])}" width="${r2(zr[2])}" height="${r2(zr[3] * sc)}" fill="${C.blue}" opacity=".06"/>`;
      // recognition: the person ordering is excluded, then one box per beat
      const B = camPeople(map);
      const ko = E5.snap(clamp5((lt - 1.44) / 0.18));
      if (ko > 0) {
        const r = B[0];
        front += `<rect x="${r2(r[0])}" y="${r2(r[1])}" width="${r2(r[2])}" height="${r2(r[3])}" rx="10" fill="#8a919c" opacity="${r2(0.28 * ko)}" stroke="#8a919c" stroke-width="5" stroke-dasharray="12 8"/>`;
        front += `<g transform="translate(${r2(r[0] + r[2] / 2)},${r2(r[1] - 34)}) scale(${r2(ko)})">${box(-118, -26, 236, 50, 25, '#8a919c')}<circle cx="-92" cy="-1" r="12" fill="#fff"/><rect x="-99" y="-3" width="14" height="4" fill="#8a919c"/>${T5(10, 9, '주문 중 · 제외', 24, { anchor: 'middle', fill: '#fff', w: 800 })}</g>`;
      }
      let count = 0;
      for (let i = 1; i <= 4; i++) {
        const tb = 1.92 + (i - 1) * BEAT, k = clamp5((lt - tb) / 0.2);
        if (k <= 0) continue;
        count = i - 1 + spring(clamp5((lt - tb) / 0.42));
        front += cornerBox(B[i], E5.out(k), C.blue);
        const bk = E5.back(clamp5((lt - tb - 0.04) / 0.2));
        front += `<g transform="translate(${r2(B[i][0] + B[i][2] / 2)},${r2(B[i][1] - 26)}) scale(${r2(bk)})"><circle r="27" fill="${C.blue}"/>${T5(0, 10, String(i), 30, { anchor: 'middle', fill: '#fff', w: 900 })}</g>`;
      }
      // real-time beat: one more person joins the line → the count and the app card update at once (example)
      let n5 = 0;
      if (rl >= 0) {
        const last = QL[QL.length - 1], wk = E5.out(clamp5(rl / 0.44));
        const px = lerp5(last.x - 300, last.x - 46, wk), py = lerp5(last.y + 170, last.y + 66, wk);
        const [sx, sy] = map(px, py);
        front += kid(pal(77), { x: sx, y: sy, s: 0.66 * z, flip: true, run: wk < 1 ? (tq * 2.2) % 1 : null, turn: -0.4, gaze: [-1, 0], mouth: 'smile' });
        const bk = clamp5((rl - BEAT) / 0.2);
        if (bk > 0) {
          const r = [sx - 36 * 0.66 * z, sy - 304 * 0.66 * z, 72 * 0.66 * z, 312 * 0.66 * z];
          front += cornerBox(r, E5.out(bk), C.coral) + `<g transform="translate(${r2(r[0] + r[2] / 2)},${r2(r[1] - 26)}) scale(${r2(E5.back(bk))})"><circle r="27" fill="${C.coral}"/>${T5(0, 10, '5', 30, { anchor: 'middle', fill: '#fff', w: 900 })}</g>`;
          count = 4 + spring(clamp5((rl - BEAT) / 0.42));
          n5 = 1;
        }
        // the app card (illustrated, example) updates on the next beat
        const ak = E5.back(clamp5((rl - 0.12) / 0.26)), up = clamp5((rl - 2 * BEAT) / 0.18);
        if (ak > 0) {
          let dots = '';
          for (let i = 0; i < 5; i++) dots += `<circle cx="${40 + i * 34}" cy="226" r="11" fill="${i < 4 || up > 0.5 ? C.blue : '#d5d9e2'}" ${i === 4 && up > 0 ? `transform="translate(${40 + i * 34},226) scale(${r2(1 + 0.6 * (1 - up))}) translate(${-(40 + i * 34)},-226)"` : ''}/>`;
          front += `<g transform="translate(90,250) scale(${r2(ak)})"><rect width="460" height="290" rx="34" fill="#fff" filter="url(#sh)"/>${box(0, 0, 460, 64, 0, 'none')}<rect x="28" y="28" width="22" height="22" rx="6" fill="${C.blue}"/>${T5(62, 47, 'FLOWEAT', 24, { w: 900, fill: C.blue })}<circle cx="370" cy="40" r="${r2(8 + 4 * (1 - up))}" fill="${C.mint}" opacity="${r2(up > 0 ? 1 : 0.4)}"/>${T5(388, 48, up > 0 ? '방금 갱신' : '', 20, { w: 700, fill: '#11845b' })}${T5(28, 120, '왼쪽 가운데', 30, { w: 700, fill: C.ink2 })}${T5(28, 192, up > 0.5 ? '대기 5명' : '대기 4명', 62, { w: 900, fill: up > 0.5 ? C.coral : C.ink })}${dots}</g>`;
        }
        const hk = E5.snap(clamp5((rl - 2 * BEAT - 0.1) / 0.2));
        if (hk > 0) front += `<g opacity="${r2(hk)}" transform="translate(90,${r2(720 + (1 - hk) * 30)})">${T5(0, 0, '줄이 바뀌면,', 72, { w: 900 })}${T5(0, 96, '앱도 바로.', 72, { w: 900, fill: C.blue })}</g>`;
      }
      const res = prog5(lt, 3.84, 4.04, E5.snap);
      if (res > 0) B.slice(1).forEach((r) => { front += `<rect x="${r2(r[0] - 6)}" y="${r2(r[1] - 6)}" width="${r2(r[2] + 12)}" height="${r2(r[3] + 12)}" rx="14" fill="none" stroke="${C.blue}" stroke-width="${r2(10 * (1 - res) + 3)}" opacity="${r2(1 - res * 0.6)}"/>`; });
      // counter: a card that springs per count, then becomes the result
      const ca = prog5(lt, 1.6, 1.84, E5.snap) * (1 - whip);
      if (ca > 0) {
        const pulseK = lt > 1.92 && lt < 3.84 ? 1 + 0.06 * Math.exp(-((lt - 1.92) % BEAT) * 10) : 1;
        const cxC = 1590 - whip * 600, cyC = 470;
        front += `<g transform="translate(${r2(cxC)},${r2(cyC)}) scale(${r2(ca * pulseK * (1 + 0.12 * res))})" opacity="${r2(ca)}"><rect x="-230" y="-190" width="460" height="380" rx="44" fill="#fff" filter="url(#sh)"/><rect x="-230" y="-190" width="460" height="14" rx="7" fill="${C.blue}"/>${T5(0, -118, '줄 선 사람', 34, { anchor: 'middle', w: 800, fill: C.ink2 })}${odometer(-36, 96, count, 230, res > 0 ? C.blue : C.ink, 'odoC')}${T5(118, 92, '명', 76, { anchor: 'middle', w: 900, fill: res > 0 ? C.blue : C.ink })}</g>`;
      }
      if (res > 0) {
        const rk = E5.back(clamp5((lt - 3.84) / 0.26)) * (1 - whip);
        front += `<g transform="translate(${r2(1590 - whip * 600)},850) scale(${r2(rk)})">${T5(0, 0, count >= 4.5 ? '대기 5명' : '대기 4명', 132, { anchor: 'middle', w: 900, fill: count >= 4.5 ? C.coral : C.blue })}${T5(0, 62, '주문 중인 1명은 빼고', 32, { anchor: 'middle', w: 700, fill: C.ink2 })}</g>`;
      }
    }
    if (whip > 0) front = `<g opacity="${r2(1 - prog5(lt, A_END, A_END + 0.16))}">${front}</g>`;   // the overlays leave with the whip
    if (whip > 0) for (let i = 0; i < 9; i++) front += `<rect x="${r2(-200 + ((i * 397) % 1900) - whip * 400)}" y="${120 + i * 104}" width="${r2(600 * whip)}" height="6" rx="3" fill="${C.blue}" opacity="${r2(0.25 * Math.sin(Math.PI * whip))}"/>`;
  }
  if (lt >= A_END) {
    // ---------- B · the seats: tables lift out of the hall into a top-down plan, a scan flips each into its state
    const lb = lt - B0;                                   // 0 at 45.60
    const enter = prog5(lt, A_END, B0 + 0.48, E5.inOut);  // morph from perspective (squashed, far right) to top-down
    back += box(0, 0, 1920, 1080, 0, C.paper);
    if (lt < B0) back = `<g opacity="${r2(prog5(lt, A_END, B0))}">${back}</g>`;
    const res = prog5(lb, 2.88, 3.24, E5.inOut);          // 48.48: the plan slides left, the result takes the right
    const PS = lerp5(0.86, 0.6, res), PX = lerp5(960, 610, res), PY = lerp5(620, 600, res);
    const counts = { busy: 0, free: 0, unsure: 0 };
    const focusU = prog5(lb, 1.92, 2.1) * (1 - prog5(lb, 2.7, 2.88));      // 47.52–48.48: spotlight on the unsure table
    let tiles = '';
    TB.forEach((tb, j) => {
      const st = TS2[j], c = j % 5, r = Math.floor(j / 5);
      const ein = E5.out(clamp5((lt - A_END - (c * 0.06 + r * 0.03)) / 0.46));
      const tf = 0.48 + c * 0.288 + r * 0.07, q = clamp5((lb - tf) / 0.3);
      const shown = q >= 0.5;
      if (shown) counts[st === 'bag' ? 'busy' : st]++;
      const sx = q > 0 && q < 1 ? Math.max(0.03, Math.abs(Math.cos(Math.PI * q))) : 1;
      const sk = q > 0 && q < 1 ? Math.sin(Math.PI * q) * (q < 0.5 ? 9 : -9) : 0;
      const lift = q > 0 && q < 1 ? Math.sin(Math.PI * q) * 26 : 0;
      const gx = (tb.x - 960) * PS + PX, gy = (tb.y + 40 - 620) * PS + PY;
      const sx0 = lerp5(1700 + c * 60, gx, ein), sy0 = lerp5(380 + r * 70, gy, ein), ssy = lerp5(0.35, 1, ein), ss = lerp5(0.5, 1, ein);
      const dim = st === 'unsure' ? 1 + 0.12 * focusU : 1 - 0.65 * focusU;
      tiles += `<g opacity="${r2(clamp5(ein * 2) * (st === 'unsure' ? 1 : dim))}" transform="translate(${r2(sx0)},${r2(sy0 - lift)}) scale(${r2(PS * ss * (st === 'unsure' ? dim : 1))},${r2(PS * ss * ssy)})">`;
      if (lift > 0) tiles += `<rect x="-150" y="-110" width="300" height="256" rx="34" fill="#141b2d" opacity="${r2(0.08 + lift / 400)}" transform="translate(0,${r2(lift * 1.2)}) scale(${r2(sx)},1)"/>`;
      tiles += `<g transform="skewY(${r2(sk)}) scale(${r2(sx)},1)">${tileFace(tb, j, st, shown)}</g></g>`;
    });
    back += tiles;
    // the scan bar
    const scanU = prog5(lb, 0.36, 1.92, E5.lin);
    if (scanU > 0 && scanU < 1) { const x = lerp5(100, 1820, scanU); front += `<rect x="${r2(x - 160)}" y="250" width="160" height="760" fill="${C.blue}" opacity=".10"/><rect x="${r2(x - 4)}" y="250" width="8" height="760" rx="4" fill="${C.blue}"/>`; }
    // camera rides along the top
    const cX = lerp5(1250, 1780, enter), cY = 150;
    front += `<line x1="${r2(cX + 10)}" y1="0" x2="${r2(cX + 10)}" y2="${cY - 80}" stroke="#c4cad3" stroke-width="10"/>` + camGlyph(cX, cY, 1.0, lerp5(-18, -8, enter), 1, 0.5 + 0.5 * Math.sin(t * 12));
    // live legend
    const la = prog5(lb, 0.3, 0.5) * (1 - res);
    if (la > 0) {
      let x = 100;
      for (const [nm, n, col] of [['사용 중', counts.busy, C.coral], ['비어 보임', counts.free, '#11845b'], ['판단 어려움', counts.unsure, '#6b7384']]) {
        const s = `${nm} ${n}`, w = s.length * 30 + 66;
        front += `<g opacity="${r2(la)}">${box(x, 150, w, 72, 36, '#fff', 'filter="url(#shS)"')}<circle cx="${x + 32}" cy="186" r="11" fill="${col}"/>${T5(x + 54, 198, s, 34, { fill: col, w: 900 })}</g>`;
        x += w + 18;
      }
    }
    // the unsure table: '비어 보임' tries to stick to it and bounces off — not counted as free
    const U = TB[4], ux = (U.x - 960) * PS + PX, uy = (U.y + 40 - 620) * PS + PY;
    const fly = prog5(lb, 2.0, 2.34, E5.in), bounce = prog5(lb, 2.34, 2.7, E5.out);
    if (fly > 0 && bounce < 1) {
      const x = bounce > 0 ? lerp5(ux, ux - 260, bounce) : lerp5(ux - 520, ux, fly), y = bounce > 0 ? uy - 150 * Math.sin(Math.PI * bounce) - 40 * bounce : lerp5(uy - 260, uy, fly);
      front += `<g transform="translate(${r2(x)},${r2(y)}) rotate(${r2(-28 * bounce)})" opacity="${r2(1 - bounce * 0.8)}">${box(-110, -30, 220, 60, 30, '#11845b')}${T5(0, 11, '비어 보임?', 30, { anchor: 'middle', fill: '#fff', w: 900 })}</g>`;
    }
    const xk = prog5(lb, 2.34, 2.46, E5.snap) * (1 - prog5(lb, 2.82, 2.94));
    if (xk > 0) front += `<g transform="translate(${r2(ux)},${r2(uy - 10)}) scale(${r2(xk * PS * 1.4)})"><path d="M-46 -46 L46 46 M46 -46 L-46 46" stroke="${C.coral}" stroke-width="18" stroke-linecap="round"/></g>`;
    const stamp = E5.back(clamp5((lb - 2.46) / 0.22));
    if (stamp > 0 && res < 1) front += `<g transform="translate(${r2(ux)},${r2(uy - 175 * PS)}) scale(${r2(stamp * (1 - res))})">${box(-170, -36, 340, 66, 33, C.ink)}${T5(0, 10, '빈자리로 안 셈', 32, { anchor: 'middle', fill: '#fff', w: 900 })}</g>`;
    // result
    if (res > 0) {
      const rows = [['사용 중', counts.busy, C.coral], ['비어 보임', counts.free, '#11845b'], ['판단 어려움', counts.unsure, '#6b7384']];
      front += `<g opacity="${r2(res)}" transform="translate(${r2(1180 + (1 - res) * 80)},0)">${T5(0, 330, '빈자리', 60, { w: 800, fill: C.ink2 })}${T5(0, 470, `${counts.free}곳`, 150, { w: 900, fill: '#11845b' })}${T5(0, 540, '애매한 자리는 빼고 셌어요', 34, { w: 700, fill: C.ink2 })}`;
      rows.forEach(([nm, n, col], i) => { front += `<circle cx="14" cy="${640 + i * 64}" r="12" fill="${col}"/>${T5(40, 652 + i * 64, `${nm} ${n}`, 36, { w: 800, fill: col })}`; });
      front += '</g>';
    }
  }
  front += srcLabel(64, 80, '작동 원리 예시', '시뮬레이션', { plate: true });
  return { back, front, html: '' };
}

function nProof(lt) {                              // one bar of the real thing: the AI running on the separate test videos
  let back = box(0, 0, 1920, 1080, 0, '#eef1f7'), front = '';
  const k = E5.snap(clamp5(lt / 0.3));
  const fi = Math.round(30 + lt * 30), pad = (n) => String(Math.max(0, Math.min(120, n))).padStart(3, '0');
  const L = [80, 300 + (1 - k) * 60, 860, 484], R = [980, 300 + (1 - k) * 60, 860, 484];
  panel('vid', { ...VID, src: `${CAP}ops_queue/v${pad(fi)}.png`, focus: [180, 60, 520, 292], rect: L, clip: true, clipR: 18, alpha: k, z: 2 });
  panel('vid2', { ...VID, src: `${CAP}ops_tables/v${pad(fi)}.png`, focus: [40, 0, 640, 360], rect: R, clip: true, clipR: 18, alpha: k, z: 2 });
  front += viewfinder([L[0] - 18, L[1] - 18, L[2] + 36, L[3] + 36], k, C.blue) + viewfinder([R[0] - 18, R[1] - 18, R[2] + 36, R[3] + 36], k, C.amber);
  front += srcLabel(L[0] - 18, L[1] - 40, '줄', '사람 인식', { a: k }) + srcLabel(R[0] - 18, R[1] - 40, '테이블', '상태 판정', { a: k, dot: C.amber });
  const tk = E5.back(clamp5((lt - 0.12) / 0.26));
  front += `<g transform="translate(960,190) scale(${r2(tk)})">${T5(0, 0, '실제로 돌아가는 AI', 84, { anchor: 'middle', w: 900 })}</g>`;
  front += srcLabel(80, 1010, '테스트 영상 분석', '학교 CCTV 아님 · 별도 테스트 영상', { a: k });
  return { back, front, html: '' };
}
function nCamApp(lt, t) {                         // C · the results travel into the real app; he sees both before going
  const tq = Q12(t);
  let back = box(0, 0, 1920, 1080, 0, C.paper) + box(960, 0, 960, 1080, 0, C.blueSoft), front = '';
  const rise = prog5(lt, 0, 0.42, E5.snap);
  const DEV = [1180, lerp5(1180, 90, rise) + drift(t, 6), 560, 1000];
  back += `<g filter="url(#sh)"><rect x="${DEV[0]}" y="${r2(DEV[1])}" width="${DEV[2]}" height="${DEV[3]}" rx="64" fill="${C.ink}"/></g>`;
  const P = panel('app', { ...PHONE, src: HOME, focus: [0, 199, 390, 645], rect: [DEV[0] + 14, DEV[1] + 14, DEV[2] - 28, DEV[3] - 28], clip: true, clipR: 52, z: 2 });
  front += srcLabel(DEV[0], DEV[1] - 22, '실제 FLOWEAT 앱', '예시 데이터', { a: rise });
  // the two results arc into the phone and land on the matching parts of the real screen
  const items = [['대기 4명', C.blue, L2C, 0.30], ['자리 상태', '#11845b', [8, 712, 374, 54], 0.42]];
  items.forEach(([s, col, cell, t0]) => {
    const u = E5.inOut(prog5(lt, t0, t0 + 0.6, E5.lin));
    const [ex, ey] = toScreen(P, cell[0] + cell[2] / 2, cell[1] + cell[3] / 2);
    const sx = 420, sy = s === '대기 4명' ? 380 : 560;
    if (u < 1) front += pill(lerp5(sx, ex, u), lerp5(sy, ey, u) - Math.sin(Math.PI * u) * 220, 34, s, col, lerp5(1.25, 0.7, u), 1);
    const land = prog5(lt, t0 + 0.6, t0 + 0.78, E5.snap);
    if (land > 0) front += hlRect(capRect(P, cell), col, { bw: 7, a: land });
  });
  // him, checking it — then the line of the film
  const hk = prog5(lt, 0.96, 1.3, E5.out);
  if (hk > 0) back += kid(HERO5, { x: 560, y: lerp5(1560, 1330, hk) - 8 * Math.abs(Math.sin(t * Math.PI / BEAT / 2)) * (lt > 1.92 ? 1 : 0), s: 2.3, turn: 0.5, gaze: [0.9, 0.3], mouth: lt > 1.92 ? 'grin' : 'smile', happy: lt > 2.4, arms: { l: [-8, 12], r: [70, 80] }, prop: 'phone', phoneGlow: C.blue, blink: blinkAt(tq, 3) });
  const mk = E5.back(clamp5((lt - 1.92) / 0.26));
  if (mk > 0) front += `<g transform="translate(90,170) scale(${r2(mk * (1 + 0.01 * (lt - 1.92)))})">${T5(0, 0, '그래서,', 72, { w: 900, fill: C.ink2 })}${T5(0, 120, '가기 전에', 112, { w: 900 })}${T5(0, 240, '알 수 있다.', 112, { w: 900, fill: C.blue })}</g>`;
  return { back, front, html: '' };
}

// ------------------------------------------------------------------ source-time router (v5 scenes + contest scenes ≥ 200)
const NEW = [[200, nPhoneOpen], [202, (lt) => nPov11(lt)], [204, (lt) => decisionScene(lt, 'select')], [206, (lt) => decisionScene(lt, 'decide')],
  [208, nSeats], [212, nWalk], [216, nQueueDots], [218, nInLine], [220, nHow], [222, nConcept], [224, nTestQueue], [226, nToApp],
  [228, nTestTables], [230, nRules], [232, nZones], [234, nBackInLine], [236, nTray], [238, nEat], [240, nRecap], [242, nEndCard], [250, nCamAB], [264, nProof], [270, nCamApp]];   // 222–235: earlier AI scenes, kept for the previous candidate
function srcRender(t) {
  if (t >= 200) { let e = NEW[0]; for (const n of NEW) if (t >= n[0] - 1e-6) e = n; return e[1](t - e[0], t); }
  if (t >= 130) return secMonitor(t);
  if (t < T.logo) { opRender(t); return null; }
  if (t < T.qex) return secApp(t);
  if (t < T.arrive) return null;
  if (t < T.kiosk) return secArrive(t);
  if (t < T.qr) return secKiosk(t);
  if (t < T.chat) return secQR(t);
  if (t < T.call) return { back: tableScene(t, 'chat'), front: '', html: '' };
  if (t < T.ready) return secCall(t);
  if (t < T.end) return secReady(t);
  return secEnd(t);
}
// labels for reused v5 scenes (their own chips are dropped; wording per docs/PRODUCT_CLAIMS.md)
const LABELS = [[48.00, 49.92, '일러스트', '앱 수치는 예시', true], [53.76, 61.44, '모의 키오스크', '모의 결제 · 시연용 QR', false],
  [61.44, 65.28, '실제 FLOWEAT 앱', '시연용 QR로 주문 연결', false], [65.28, 67.20, '호출 모니터(모의)', '데모 화면', true],
  [69.12, 74.88, '실제 FLOWEAT 앱', '앱을 열어 둔 동안 화면에 표시 · 푸시 알림 아님', true]];
// big words over reused scenes
function overlay(tf) {
  let g = '';
  if (tf >= 3.84 && tf < 5.76) { const a = prog5(tf, 3.9, 4.1) * (1 - prog5(tf, 5.56, 5.76)); g += `<g opacity="${r2(a)}">${box(48, 980, 760, 64, 32, '#fff', 'opacity=".94"')}<circle cx="80" cy="1012" r="8" fill="${C.blue}"/>${T5(100, 1022, '단국대 죽전캠퍼스 · 혜당관 1층 1947 COMMONS', 28, { w: 800 })}</g>`; }
  if (tf >= 69.12 && tf < 70.08) { const k = E5.back(clamp5((tf - 69.20) / 0.2)); if (k > 0) g += `<g transform="translate(960,200) scale(${r2(k)})">${box(-420, -70, 840, 110, 55, C.ink)}${T5(0, 8, '매장이 154번을 부르면', 56, { anchor: 'middle', fill: '#fff', w: 900 })}</g>`; }
  if (tf >= 9.60 && tf < 13.44) g += T5(960, 330, '모르고 가면,', 46, { anchor: 'middle', fill: '#c9cfdc', w: 800, op: prog5(tf, 9.6, 9.8) });
  if (tf >= 63.36 && tf < 65.28) { const k = E5.back(clamp5((tf - 63.50) / 0.24)); if (k > 0) g += `<g transform="translate(60,1000) scale(${r2(k)})">${box(-10, -66, 980, 92, 46, C.ink)}${T5(30, 0, '주문은 키오스크,', 46, { fill: '#fff', w: 900 })}${T5(450, 0, '확인은 내 폰', 46, { fill: C.amber, w: 900 })}</g>`; }
  if (tf >= 71.04 && tf < 74.88) { const k = E5.back(clamp5((tf - 71.28) / 0.24)); if (k > 0) g += `<g transform="translate(1660,1080) scale(${r2(k)})">${kid(HERO5, { x: 0, y: 40 - 16 * pulse(tf, 71.04), s: 1.1, turn: -0.4, gaze: [-0.5, -0.5], mouth: 'grin', happy: true, arms: { r: [160, 20] } })}</g>`; }
  for (const [a, b, k, d, plate, lx] of LABELS) if (tf >= a && tf < b) g += srcLabel(lx ?? 64, 80, k, d, { plate, a: prog5(tf, a + 0.06, a + 0.26) });
  return g;
}

const imgCache = new Map();
function ensureImages(root) {
  const ps = [];
  root.querySelectorAll('image').forEach((im) => {
    const h = im.getAttribute('href');
    if (!imgCache.has(h)) imgCache.set(h, new Promise((res) => { const i = new Image(); i.onload = res; i.onerror = res; i.src = h; }));
    ps.push(imgCache.get(h));
  });
  return Promise.all(ps);
}
window.renderAt = async (tFilm) => {
  const t = filmToSourceC(tFilm);
  for (const id in panels) panels[id].used = false;
  const tw = Math.floor(tFilm / 1.92);                 // trays only once the food is collected
  window.NO_TRAYS = tFilm >= 65.28 && tFilm < 74.88;
  const r = srcRender(t);
  const s = document.getElementById('s');
  if (r) s.innerHTML = SH + r.back;
  const push = tFilm >= 82.56 ? 1 + 0.012 * (tFilm - 82.56) : 1;   // logo + end card: slow push-in, never a frozen frame
  fgSvg.innerHTML = SH + `<g transform="translate(960,540) scale(${r2(push)}) translate(-960,-540)">${r ? r.front : ''}</g>` + overlay(tFilm);
  ui.innerHTML = '';
  for (const id in panels) if (!panels[id].used) panels[id].el.style.display = 'none';
  await Promise.all(pending.splice(0).map((im) => (im.complete && im.naturalWidth ? Promise.resolve() : im.decode().catch(() => {}))));
  await Promise.all(Object.values(panels).filter((p) => p.used).map((p) => p.img.decode().catch(() => {})));
  await Promise.all([ensureImages(s), ensureImages(fgSvg)]);
  return tw >= 0;
};
