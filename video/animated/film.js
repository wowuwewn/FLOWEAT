// FLOWEAT animated film — timeline. renderAt(t) draws one frame (1920x1080) as a pure function of t.
/* global campusSVG, hyedangSVG, hallSVG, HALL, scaleAtY, charSVG, blinkAt, HERO, FRIEND, C, TAU, f1, clamp, lerp, E, prog, keys */

const CAP = (window.CAP_DIR || 'file:///tmp/claude-0/cap/'); // real captures of the running app (see capture.js)
const pad3 = (n) => String(n).padStart(3, '0');

// ---------------------------------------------------------------- narration / subtitles (existing male voice clips)
const SUBS = [
  [0.98, 3.76, '수업이 끝나면, 점심시간은 금방입니다.'],  // clip 01
  [5.08, 9.69, '줄을 서고, 빈 테이블을 찾다 보면, 같이 먹을 시간이 줄어듭니다.'],  // clip 03
  [11.71, 13.33, '그래서, 가기 전에 봅니다.'],  // clip 04
  [14.68, 16.84, '오늘은 학식, 어느 줄로 갈까요?'],  // clip 02
  [28.68, 31.96, '좌석 탭에서, 함께 앉을 테이블도 찾아봅니다.'],  // clip 08
  [34.33, 36.42, '카메라가 줄에 선 사람을 세고,'],  // clip 05
  [43.18, 45.03, '비어 보이는 테이블을 살핍니다.'],  // clip 06
  [51.87, 55.14, '도착하면, 평소처럼 키오스크에서 주문합니다.'],  // clip 10
  [59.01, 60.36, 'QR을 찍으면,'],  // clip 11t
  [62.76, 65.91, '친구와 얘기하는 사이, 내 주문에 뜬 새 소식.'],  // clip 13
  [66.57, 68.23, '154번, 준비 완료.'],  // clip 14
  [71.71, 73.80, '단국대의 점심시간, FLOWEAT.'],  // clip 20
];

// ---------------------------------------------------------------- DOM pools
const stage = document.getElementById('stage');
const toon = document.getElementById('toon');
const appLayer = document.getElementById('app');
const ui = document.getElementById('ui');
const fx = document.getElementById('fx');
const bgl = document.getElementById('bgl');
const panels = {};
function getPanel(id) {
  if (panels[id]) return panels[id];
  const el = document.createElement('div');
  el.className = 'panel';
  el.innerHTML = '<div class="bezel"></div><img class="scr" decoding="sync"><div class="ov"></div>';
  appLayer.appendChild(el);
  panels[id] = { el, img: el.querySelector('img'), ov: el.querySelector('.ov'), bezel: el.querySelector('.bezel'), src: null };
  return panels[id];
}
const pending = [];
/**
 * Draw a real screenshot panel. focus = [x,y,w,h] in the capture's CSS pixels; rect = [X,Y,W,H] on screen.
 * The focus is fitted inside rect and centred, so "zooming" = changing the focus.
 */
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
  const rot = o.rot ? ` rotate(${o.rot}deg)` : '';
  el.style.transform = `translate(${tx}px,${ty}px) scale(${k})${rot}`;
  el.style.opacity = o.alpha ?? 1;
  el.style.display = 'block';
  el.style.zIndex = o.z ?? 1;
  const kind = o.frame || 'phone';
  const b = P.bezel;
  if (kind === 'phone') { b.style.cssText = `inset:-12px;border-radius:58px;background:#1c2230;box-shadow:0 30px 80px rgba(20,30,60,.22)`; P.img.style.borderRadius = '46px'; }
  else if (kind === 'kiosk') { b.style.cssText = `inset:-26px;border-radius:34px;background:#fbfbfc;border:3px solid #dfe3e9;box-shadow:0 30px 80px rgba(20,30,60,.18)`; P.img.style.borderRadius = '10px'; }
  else if (kind === 'card') { b.style.cssText = `inset:0;border-radius:${o.radius ?? 18}px;background:#fff;box-shadow:0 24px 70px rgba(20,30,60,.16)`; P.img.style.borderRadius = (o.radius ?? 18) + 'px'; }
  else if (kind === 'tablet') { b.style.cssText = `inset:-18px;border-radius:40px;background:#222833;box-shadow:0 30px 80px rgba(20,30,60,.2)`; P.img.style.borderRadius = '14px'; }
  else { b.style.cssText = 'display:none'; P.img.style.borderRadius = (o.radius ?? 0) + 'px'; }
  el.style.clipPath = o.clip ? `inset(${fy0}px ${o.w - fx0 - fw}px ${o.h - fy0 - fh}px ${fx0}px round ${(o.clipR ?? 16) / k}px)` : 'none';
  el.style.filter = o.clip ? 'drop-shadow(0 18px 40px rgba(20,30,60,.16))' : 'none';
  if (P.src !== o.src) { P.src = o.src; P.img.src = o.src; pending.push(P.img); }
  // overlays in capture CSS px (borders compensated for zoom so they stay ~constant on screen)
  P.ov.innerHTML = (o.ov || []).map((v) => overlayHTML(v, k)).join('');
  return P;
}
function toScreen(P, x, y) { return [P.tx + x * P.k, P.ty + y * P.k]; }
function overlayHTML(v, k) {
  const a = v.a ?? 1;
  if (v.type === 'hl') {
    const bw = (v.bw ?? 5) / k;
    const pad = (v.pad ?? 6) / k;
    const col = v.color || C.blue;
    const dash = v.dash ? `border-style:dashed;` : '';
    return `<div style="position:absolute;left:${v.x - pad}px;top:${v.y - pad}px;width:${v.w + 2 * pad}px;height:${v.h + 2 * pad}px;border:${bw}px solid ${col};${dash}border-radius:${(v.r ?? 14) + pad}px;opacity:${a};box-shadow:0 0 0 ${8 / k}px ${col}22"></div>`;
  }
  if (v.type === 'tap') {
    const p = clamp(v.p);
    const r = (18 + p * 40) / k;
    return `<div style="position:absolute;left:${v.x - r}px;top:${v.y - r}px;width:${2 * r}px;height:${2 * r}px;border-radius:50%;background:${C.blue};opacity:${f1((1 - p) * 0.45)}"></div><div style="position:absolute;left:${v.x - 15 / k}px;top:${v.y - 15 / k}px;width:${30 / k}px;height:${30 / k}px;border-radius:50%;background:#fff;border:${4 / k}px solid ${C.blue};opacity:${f1(clamp(1.6 - p * 1.6))}"></div>`;
  }
  if (v.type === 'scan') {
    return `<div style="position:absolute;left:${v.x}px;top:${v.y + v.h * v.p}px;width:${v.w}px;height:${4 / k}px;background:${C.blue};box-shadow:0 0 ${18 / k}px ${C.blue};opacity:${a}"></div>`;
  }
  return '';
}

// ---------------------------------------------------------------- UI helpers (FLOWEAT brand type system)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function chip(text, sub, a = 1, x = 56, y = 44) {
  return `<div class="chip" style="left:${x}px;top:${y}px;opacity:${a}"><img src="floweat.svg"><span>${esc(text)}</span>${sub ? `<em>${esc(sub)}</em>` : ''}</div>`;
}
function placeChip(text, a = 1) { return `<div class="place" style="opacity:${a}">${esc(text)}</div>`; }
function label(x, y, title, sub, a = 1, tone = 'blue', align = 'left') {
  return `<div class="label ${tone} ${align}" style="left:${x}px;top:${y}px;opacity:${a};transform:translateY(${(1 - a) * 12}px)"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
}
function line(x1, y1, x2, y2, a = 1, col = C.blue, dash = false) {
  return `<svg class="ln" style="opacity:${a}" width="1920" height="1080"><path d="M${f1(x1)} ${f1(y1)} L${f1(x2)} ${f1(y2)}" stroke="${col}" stroke-width="3" ${dash ? 'stroke-dasharray="8 7"' : ''} fill="none"/><circle cx="${f1(x2)}" cy="${f1(y2)}" r="6" fill="${col}"/></svg>`;
}
function stepTag(x, y, n, text, a = 1) { return `<div class="step" style="left:${x}px;top:${y}px;opacity:${a}"><i>${n}</i>${esc(text)}</div>`; }
function arrow(x1, y1, x2, y2, p, a = 1) {
  const xm = lerp(x1, x2, p), ym = lerp(y1, y2, p);
  const ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
  return `<svg class="ln" style="opacity:${a}" width="1920" height="1080"><path d="M${f1(x1)} ${f1(y1)} L${f1(xm)} ${f1(ym)}" stroke="${C.blue}" stroke-width="5" stroke-linecap="round" fill="none"/>${p > 0.95 ? `<path d="M0 -11 L18 0 L0 11Z" fill="${C.blue}" transform="translate(${f1(x2)},${f1(y2)}) rotate(${f1(ang)})"/>` : ''}<circle cx="${f1(x1)}" cy="${f1(y1)}" r="7" fill="${C.blue}"/></svg>`;
}
/** right-angle arrow that draws on along its path (keeps clear of titles and other numbers) */
function elbow(pts, p, a = 1) {
  const segs = [];
  let L = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); L += l; }
  const d = 'M' + pts.map((q) => `${f1(q[0])} ${f1(q[1])}`).join(' L');
  const [x1, y1] = pts[pts.length - 2], [x2, y2] = pts[pts.length - 1];
  const ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
  return `<svg class="ln" style="opacity:${a}" width="1920" height="1080"><path d="${d}" stroke="${C.blue}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" fill="none" stroke-dasharray="${f1(L)} ${f1(L)}" stroke-dashoffset="${f1(L * (1 - p))}"/>${p > 0.97 ? `<path d="M0 -11 L18 0 L0 11Z" fill="${C.blue}" transform="translate(${f1(x2)},${f1(y2)}) rotate(${f1(ang)})"/>` : ''}<circle cx="${f1(pts[0][0])}" cy="${f1(pts[0][1])}" r="7" fill="${C.blue}"/></svg>`;
}
function subtitle(t) {
  for (const [t0, t1, s] of SUBS) if (t >= t0 - 0.05 && t <= t1 + 0.25) {
    const a = clamp(Math.min((t - t0 + 0.05) / 0.15, (t1 + 0.25 - t) / 0.2));
    return `<div class="sub" style="opacity:${f1(a)}"><span>${esc(s)}</span></div>`;
  }
  return '';
}

// ---------------------------------------------------------------- cartoon camera
function camWrap(svg, cx, cy, z, filter = '') {
  return `<g transform="translate(960,540) scale(${z}) translate(${-cx},${-cy})" ${filter}>${svg}</g>`;
}

// ---------------------------------------------------------------- scenes
// Character animation steps at 12 fps (Headspace guide: narrative character animation at 12 fps);
// app captures, labels and subtitles stay at 30 fps.
const TQ = (t) => Math.floor(t * 12 + 1e-6) / 12;
const walkPh = (t, rate = 1.7) => (t * rate) % 1;

function sceneCampus(t, mode) {
  let actors = [];
  let cam = [960, 540, 1];
  if (mode === 'go') {
    const k = prog(t, 0, 3.4, E.lin);
    const hx = lerp(330, 1180, k), fx2 = hx - 120;
    // the hero glances at the friend, then ahead (head leads, quick turn, hold)
    const turn = keys(t, [[1.35, -0.55], [1.5, 0.6]], E.snap);
    actors.push(charSVG(FRIEND, { x: fx2, y: 975, s: 1.25, walk: walkPh(t + 0.3), turn: 0.65, expr: 'smile', blink: blinkAt(t, 11) }));
    actors.push(charSVG(HERO, { x: hx, y: 985, s: 1.3, walk: walkPh(t), turn, gaze: turn, expr: t < 1.5 ? 'happy' : 'smile', blink: blinkAt(t, 3) }));
    cam = [lerp(940, 1010, k), 540, lerp(1, 1.04, k)];
  } else {
    // 'check' (local time 0..2.6): anticipation dip → hand to pocket → phone up → eyes down → small smile
    const lt = t;
    const hx = 900, fx2 = 760;
    const dip = keys(lt, [[0.15, 0], [0.35, 5], [0.52, -2], [0.66, 0]], E.snap);
    const phoneUp = lt > 0.66;
    const look = keys(lt, [[0.62, 0], [0.78, 6]], E.snap);
    const exprH = lt < 0.4 ? 'think' : lt < 1.1 ? 'neutral' : 'smile';
    actors.push(charSVG(FRIEND, { x: lerp(fx2, 790, prog(lt, 0.95, 1.25, E.snap)), y: 975, s: 1.25, turn: lt > 0.95 ? 0.7 : 0.4, gaze: lt > 0.95 ? 0.6 : 0.4, lean: lt > 0.95 ? 6 * prog(lt, 0.95, 1.25, E.snap) : 0, look: lt > 1.05 ? 4 : 0, expr: lt > 1.15 ? 'happy' : 'smile', blink: blinkAt(lt, 11) }));
    const handR = lt < 0.4 ? 'down' : lt < 0.66 ? [26, -96] : 'phone';
    actors.push(charSVG(HERO, { x: hx, y: 985, s: 1.3, bob: dip, turn: 0.1, gaze: 0, look, expr: exprH, arms: { r: handR, l: phoneUp ? 'phone' : 'down' }, prop: phoneUp ? 'phone' : null, blink: blinkAt(lt + 1, 3) }));
    // FLOWEAT transition: the camera centres on the phone, then pushes in; the real app grows out of it
    const phx = hx + 6 * 1.3, phy = 985 - 130 * 1.3;
    const pc = prog(lt, 1.05, 1.9, E.quick);
    const pz = prog(lt, 1.85, 2.6, E.in);
    const z = keys(lt, [[0, 1.0], [1.05, 1.1], [1.9, 2.3]], E.quick) * (1 + pz * 5);
    cam = [lerp(lerp(940, 900, prog(lt, 0, 1.05)), phx, pc), lerp(540, phy, pc), z];
    window.__phone = { x: (phx - cam[0]) * z + 960, y: (phy - cam[1]) * z + 540, h: 29 * 1.3 * z };
  }
  return camWrap(campusSVG(t) + actors.join(''), ...cam);
}

function sceneHyedang(t) {
  const lt = t - 3.4;
  const k = prog(lt, 0, 1.6, E.lin);
  const a = [];
  a.push(charSVG(FRIEND, { x: lerp(1380, 1010, k), y: lerp(1040, 900, k), s: lerp(1.0, 0.78, k), walk: walkPh(t + 0.3), turn: -0.6, flip: true, expr: 'smile', blink: blinkAt(t, 11) }));
  a.push(charSVG(HERO, { x: lerp(1500, 1120, k), y: lerp(1050, 910, k), s: lerp(1.05, 0.8, k), walk: walkPh(t), turn: -0.6, flip: true, expr: 'smile', blink: blinkAt(t, 3) }));
  return camWrap(hyedangSVG(t) + a.join(''), 960, lerp(540, 520, k), lerp(1.0, 1.06, k));
}

// "before": no information. A student with a tray cuts in front of them (the trigger), they look at the lines,
// stand in the nearest (door-side right) line, and later wander with trays.
function sceneBefore(t) {
  const lt = t - 5.0;
  const actors = [];
  let cam;
  let clock = 0;
  let screen = '';
  if (lt < 1.5) {
    const k = prog(lt, 0, 0.75, E.snap);
    const hy = lerp(1520, 1335, k), fy = lerp(1545, 1350, k);
    const walking = lt < 0.75;
    const settle = walking ? 0 : Math.sin(clamp((lt - 0.75) / 0.25) * Math.PI) * 4;
    // react to the tray passing in front (0.55–0.95), then look left, then right — head first, quick turns
    const look = keys(lt, [[0.7, 0], [0.82, 0.6], [1.0, -0.85], [1.2, -0.85], [1.3, 0.85]], E.snap);
    const ex = lt < 0.8 ? 'neutral' : lt < 1.05 ? 'surprise' : 'worry';
    actors.push({ spec: FRIEND, pose: { x: 1380, y: fy, s: scaleAtY(fy), walk: walking ? walkPh(t + 0.3) : null, back: walking, turn: look * 0.8, gaze: look, expr: lt < 1.05 ? 'neutral' : 'worry', blink: blinkAt(t, 11), bob: settle } });
    actors.push({ spec: HERO, pose: { x: 1230, y: hy, s: scaleAtY(hy), walk: walking ? walkPh(t) : null, back: walking, turn: look, gaze: look, expr: ex, blink: blinkAt(t, 3), bob: settle, lean: walking ? 0 : -3 } });
    cam = [1280, keys(lt, [[0, 800], [0.6, 820], [1.5, 1010]], E.quick), keys(lt, [[0, 0.78], [0.6, 0.8], [1.5, 1.0]], E.quick)];
    screen = fgFrame(t, 'both', 1) + (lt > 0.45 && lt < 1.05 ? fgPasser(prog(lt, 0.45, 1.05, E.lin), 1, false) : '');
  } else if (lt < 2.8) {
    const R1 = HALL.kiosks.find((k) => k.id === 'R1');
    const last = R1.people[R1.people.length - 1];
    const lq = queuePos(R1, R1.people.length - 1, t); // the line steps forward; the duo follows a beat later
    const hq = queuePos(R1, R1.people.length - 1, t - 0.25);
    const hx = hq.x + 70 * R1.s, fxx = hx + 64 * R1.s;
    const w = lt - 1.5;
    clock = prog(w, 0.5, 1.2) * 0.15;
    const watch = w > 0.35 && w < 1.15;
    actors.push({ spec: HERO, pose: { x: hx, y: last.y + 13 * R1.s, s: last.s * 1.01, walk: hq.walk, turn: watch ? -0.2 : -0.6, gaze: watch ? 0 : -1, look: watch ? 6 : 0, arms: watch ? { l: 'watch' } : {}, expr: 'worry', blink: blinkAt(t, 3) } });
    actors.push({ spec: FRIEND, pose: { x: fxx, y: last.y + 24 * R1.s, s: last.s * 1.02, walk: queuePos(R1, R1.people.length - 1, t - 0.4).walk, turn: -0.5, gaze: -1, expr: w > 0.8 ? 'worry' : 'neutral', arms: { l: 'hip' }, blink: blinkAt(t, 11) } });
    cam = [keys(w, [[0, last.x - 60], [1.3, last.x - 50]]), keys(w, [[0, last.y - 230], [1.3, last.y - 210]]), keys(w, [[0, 1.45], [1.3, 1.55]])];
    void lq;
    // cut on action: a tray carrier wipes across the lens into the next shot
    if (lt > 2.5) screen = fgPasser(prog(lt, 2.5, 3.05, E.lin), -1, true);
  } else {
    const w = lt - 2.8;
    clock = 0.15 + prog(w, 0, 2.2) * 0.1;
    const k = prog(w, 0, 1.3, E.quick);
    const walking = w < 1.3;
    const hx = lerp(1250, 900, k), fxx = hx + 150;
    const y = 1345;
    const look = walking ? (Math.floor(w * 2.5) % 2 ? -0.8 : 0.2) : keys(w, [[1.3, -0.8], [1.45, 0.8], [1.75, 0]], E.snap);
    actors.push({ spec: FRIEND, pose: { x: fxx, y: y + 8, s: scaleAtY(y), walk: walking ? walkPh(t + 0.3) : null, flip: true, turn: -0.6, gaze: -1, arms: { l: 'tray', r: 'tray' }, prop: 'tray', expr: 'worry', blink: blinkAt(t, 11) } });
    const shrug = w > 1.75;
    actors.push({ spec: HERO, pose: { x: hx, y, s: scaleAtY(y), walk: walking ? walkPh(t) : null, flip: true, turn: look, gaze: look, arms: { l: 'tray', r: 'tray' }, prop: 'tray', expr: 'worry', blink: blinkAt(t, 3), bob: shrug ? -3 : 0 } });
    cam = [keys(w, [[0, 1080], [2.2, 960]]), keys(w, [[0, 1060], [2.2, 1080]]), keys(w, [[0, 1.12], [2.2, 1.2]])];
    if (lt < 3.05) screen = fgPasser(prog(lt, 2.5, 3.05, E.lin), -1, true);
  }
  return camWrap(hallSVG(t, { actors, clock, focus: 'R1' }), ...cam) + screen;
}

// "after": the same crowd — straight to the left-middle kiosk (fastest in the app)
const T_ARR = 51.2;
function sceneAfterArrive(t) {
  const lt = t - T_ARR;
  const L2 = HALL.kiosks.find((k) => k.id === 'L2');
  const last = L2.people[L2.people.length - 1];
  const lq = queuePos(L2, L2.people.length - 1, t);
  const tx = lq.x - 72 * L2.s, ty = last.y;
  const actors = [];
  let cam;
  if (lt < 1.8) {
    const k = prog(lt, 0, 1.4, E.quick);
    const walking = lt < 1.4;
    const hx = lerp(1250, tx, k), hy = lerp(1500, ty, k);
    const settle = walking ? 0 : Math.sin(clamp((lt - 1.4) / 0.25) * Math.PI) * 4;
    actors.push({ spec: FRIEND, pose: { x: hx - 62 * L2.s + lerp(120, 0, k), y: hy + 10, s: scaleAtY(hy + 10), walk: walking ? walkPh(t + 0.3) : null, flip: true, turn: -0.6, gaze: -1, expr: 'happy', blink: blinkAt(t, 11), bob: settle } });
    actors.push({ spec: HERO, pose: { x: hx, y: hy, s: scaleAtY(hy), walk: walking ? walkPh(t) : null, flip: true, turn: walking ? -0.6 : 0.3, gaze: walking ? -1 : 0.3, expr: 'smile', blink: blinkAt(t, 3), bob: settle } });
    cam = [keys(lt, [[0, 1250], [1.8, 880]], E.quick), keys(lt, [[0, 960], [1.8, 1000]]), keys(lt, [[0, 0.86], [1.8, 1.3]], E.quick)];
    return camWrap(hallSVG(t, { actors, noAisleWalkers: true, focus: 'L2', sil: (k) => k.id === 'L1' }), ...cam) + fgFrame(t, 'right', 1 - prog(lt, 1.0, 1.6));
  }
  const w = lt - 1.8;
  actors.push({ spec: HERO, pose: { x: L2.ux, y: L2.ky, s: L2.s, flip: false, turn: 0.6, gaze: 1, arms: { r: [52, holdStep(t, 3, 0.4)[0] % 2 ? -166 : -154] }, expr: 'smile', blink: blinkAt(t, 3) } });
  actors.push({ spec: FRIEND, pose: { x: L2.ux - 70 * L2.s, y: L2.ky + 6, s: L2.s, turn: 0.5, gaze: 1, expr: 'smile', blink: blinkAt(t, 11) } });
  const skip = (k, i) => k.id === 'L2' && i === 0;
  cam = [lerp(880, L2.kx, prog(w, 0, 0.6)), lerp(1000, L2.ky - 170 * L2.s, prog(w, 0, 0.6)), lerp(1.3, 3.2, prog(w, 0, 0.6, E.in))];
  return camWrap(hallSVG(t, { actors, skipQueue: skip, noAisleWalkers: true, focus: 'L2', sil: (k) => k.id === 'L1' }), ...cam);
}

// table medium shot: chat (before the call) / buzz after the store calls / end
const S_TB = 1.35, TY_TB = 1005;
function sceneSeated(t, phase) {
  const actors = [];
  if (phase === 'chat' || phase === 'buzz') {
    const buzz = phase === 'buzz';
    const lb = t - T_BUZZ;
    const pick = buzz && lb > 0.35;
    const talk = holdStep(t, 11, 0.5)[0] % 2;
    actors.push({ behind: true, spec: FRIEND, pose: { x: 780, y: TY_TB, s: S_TB, seated: true, turn: 0.55, gaze: 0.8, expr: buzz ? 'smile' : talk ? 'happy' : 'smile', blink: blinkAt(t, 11), arms: { r: [34, talk && !buzz ? -124 : -110], l: [-26, -104] } } });
    const heroExpr = pick ? 'happy' : buzz ? 'surprise' : 'happy';
    actors.push({ behind: true, spec: HERO, pose: { x: 1020, y: TY_TB, s: S_TB, seated: true, turn: pick ? 0.05 : buzz ? 0.3 : -0.55, gaze: buzz ? 0.6 : -1, look: pick ? 6 : buzz ? 4 : 0, expr: heroExpr, blink: blinkAt(t, 3), arms: pick ? { r: 'phone', l: 'phone' } : { r: [24, -100], l: [-24, -100] }, prop: pick ? 'phone' : null, phoneGlow: '#7fd3a8' } });
    const svg = tableShotSVG(t, { actors, dishes: [700, 860], tablePhone: pick ? null : { x: 1130, glow: buzz } });
    const z = buzz ? keys(lb, [[0, 1.12], [0.9, 1.28]], E.quick) : keys(t - T_CHAT, [[0, 1.0], [1.8, 1.08]]);
    return camWrap(svg, buzz ? 1060 : 960, buzz ? 640 : 580, z);
  }
  const lt = t - 70.0;
  const k = prog(lt, 0, 1.1, E.quick);
  const seated = lt > 1.25;
  const eat = (seed) => lerp(-104, -150, biteCycle(t, seed));
  actors.push({ behind: true, spec: FRIEND, pose: { x: 780, y: TY_TB, s: S_TB, seated: true, turn: seated ? 0.3 : 0.7, gaze: 0.8, expr: seated ? 'happy' : 'smile', blink: blinkAt(t, 11), arms: { r: [16, eat(5)], l: [-24, -100] } } });
  if (seated) actors.push({ behind: true, spec: HERO, pose: { x: 1020, y: TY_TB, s: S_TB, seated: true, turn: -0.3, gaze: -0.6, expr: 'happy', blink: blinkAt(t, 3), arms: { r: [16, eat(8)], l: [-24, -100] } } });
  else actors.push({ spec: HERO, pose: { x: lerp(1700, 1080, k), y: TY_TB + 20, s: S_TB, walk: lt < 1.1 ? walkPh(t) : null, flip: true, turn: -0.6, gaze: -1, arms: { l: 'tray', r: 'tray' }, prop: 'tray', expr: 'happy', blink: blinkAt(t, 3) } });
  const svg = tableShotSVG(t, { actors, dishes: seated ? [700, 860, 1100] : [700, 860] });
  return camWrap(svg, keys(lt, [[0, 1000], [5, 960]]), keys(lt, [[0, 600], [5, 540]]), keys(lt, [[0, 1.12], [5, 1.0]])) + fgFrame(t, 'both', 0.95);
}

// ---------------------------------------------------------------- timeline
const T_APP = 13.6;          // real app starts (after the phone push-in)
const T_QEX = 33.4;          // camera counting explainer
const T_QREAL = 37.6;        // real queue analysis (mg.js MG.Q1)
const T_TEX = 42.6;          // table explainer
const T_TREAL = 46.2;        // real table analysis (mg.js MG.T1)
const T_KIOSK = 53.6;
const T_LINK = 58.8;
const T_CHAT = 62.0;
const T_STAFF = 63.8;
const T_BUZZ = 65.0;
const T_READY = 65.9;

const PHONE = { w: 390, h: 844, frame: 'phone' };
const KIOSK = { w: 900, h: 1300, frame: 'kiosk' };
const STAFF = { w: 1180, h: 820, frame: 'tablet' };
const VID = { w: 784, h: 441, frame: 'card', radius: 6 };
const SIGQ = { w: 360, h: 343, frame: 'card', radius: 8 };
const SIGT = { w: 360, h: 298, frame: 'card', radius: 8 };
const FULL = [-26, -26, 442, 896];
const PH_RECT = [140, 60, 1240, 880]; // main app area (centre x 760)

function seqFrame(dir, t, t0, t1, n) { return `${CAP}${dir}/${pad3(Math.round(clamp((t - t0) / (t1 - t0)) * (n - 1)))}.png`; }

async function renderAt(t) {
  for (const id in panels) panels[id].used = false;
  let svg = '';
  let html = '';
  let bg = '#ffffff';
  let fxHTML = '';
  let toonFilter = '';
  const tq = TQ(t); // cartoon time (12 fps)

  // ============ 0–13.6: cartoon story ============
  if (t < 3.4) {
    svg = sceneCampus(tq, 'go');
    html += `<div class="place" style="opacity:${f1(clamp(t / 0.4) * clamp((3.3 - t) / 0.3))}"><img class="dku" src="dku_signature.png" alt="단국대학교"><span>죽전캠퍼스 · 점심시간</span></div>`;
  } else if (t < 5.0) {
    svg = sceneHyedang(tq);
    html += `<div class="place" style="opacity:${f1(clamp((t - 3.5) / 0.3) * clamp((4.95 - t) / 0.25))}"><span>혜당관 1층 · 1947 COMMONS</span><em>학생·교직원 식당 600석</em></div>`;
  } else if (t < 10.0) {
    svg = sceneBefore(tq);
    html += chip('정보 없이 갔을 때', '점심 피크', clamp((t - 5.15) / 0.3));
    if (t > 6.6 && t < 7.9) html += label(1290, 150, '정문 쪽 오른쪽 줄', '가장 가까워서 선 줄', clamp((t - 6.7) / 0.3) * clamp((7.75 - t) / 0.2), 'gray');
  } else if (t < 11.0) {
    const tb = TQ(10.0 - (t - 10.0) * 7.0);
    svg = tb >= 5.0 ? sceneBefore(tb) : tb >= 3.4 ? sceneHyedang(tb) : sceneCampus(Math.max(0, tb), 'go');
    toonFilter = 'filter:saturate(.35) brightness(1.05) contrast(.9);';
    fxHTML = `<div class="rew"><div class="rewicon">◀◀</div></div>`;
  } else if (t < T_APP) {
    const lt = TQ(t - 11.0);
    svg = sceneCampus(lt, 'check');
    html += chip('다시, 출발 전', '같은 날 같은 시각', clamp((t - 11.1) / 0.3) * clamp((12.9 - t) / 0.3));
  }

  // ============ 12.7–33.4: the real app (Notion-style: whole screen first, then the one card that matters) ============
  if (t >= 12.7 && t < T_QEX) {
    const bga = t < T_APP ? prog(t, 12.85, 13.5) : 1;
    html += `<div class="appbg" style="opacity:${f1(bga)}"></div>`;
    let src = `${CAP}home_top.png`;
    const ov = [];
    let labels = '';
    if (t >= 18.05 && t < 21.6) src = `${CAP}home_L2.png`;
    if (t >= 21.6 && t < 22.5) src = seqFrame('home_scroll1', t, 21.6, 22.4, 30);
    if (t >= 22.5 && t < 27.35) src = `${CAP}home_seats.png`;
    if (t >= 27.35 && t < 28.3) src = seqFrame('home_scroll2', t, 27.35, 28.2, 36);
    if (t >= 28.3) src = `${CAP}home_afterzones.png`;
    const KCARD = [14, 282, 362, 482];
    const SCARD = [14, 62, 362, 284];
    const ZONES = [-6, 380, 402, 470];
    const focus = keys(t, [[13.6, FULL], [15.4, FULL], [16.0, KCARD], [21.2, KCARD], [21.6, FULL], [22.45, FULL], [22.9, SCARD], [27.15, SCARD], [27.4, FULL], [28.3, FULL], [28.8, ZONES], [T_QEX, ZONES]], E.quick);
    let rect = PH_RECT;
    let rot = 0;
    if (t < T_APP) {
      const ph = window.__phone || { x: 960, y: 540, h: 200 };
      const fw = ph.h * 442 / 896 * 1.12, fh = ph.h * 1.12;
      const from = [ph.x - fw / 2, ph.y - fh / 2, fw, fh];
      const zz = prog(t, 12.95, T_APP, E.quick);
      rect = from.map((v, i) => lerp(v, PH_RECT[i], zz));
      rot = lerp(-8, 0, prog(t, 12.95, T_APP));
    }
    if (t > 14.0 && t < 15.45) ov.push({ type: 'hl', x: 20, y: 143, w: 182, h: 36, r: 18, a: clamp((t - 14.1) / 0.3) * clamp((15.4 - t) / 0.2) });
    if (t > 16.0 && t < 21.25) {
      ov.push({ type: 'hl', x: 32, y: 466, w: 157, h: 80, a: clamp((t - 16.2) / 0.3) * clamp((21.2 - t) / 0.2) });
      ov.push({ type: 'hl', x: 201, y: 552, w: 157, h: 80, color: '#8a919c', dash: true, a: clamp((t - 16.8) / 0.3) * clamp((21.2 - t) / 0.2) });
    }
    if (t > 17.85 && t < 18.55) ov.push({ type: 'tap', x: 110, y: 506, p: (t - 17.85) / 0.7 });
    if (t > 22.9 && t < 27.2) ov.push({ type: 'hl', x: 24, y: 128, w: 166, h: 104, a: clamp((t - 23.0) / 0.3) * clamp((27.15 - t) / 0.15) });
    if (t > 26.95 && t < 27.65) ov.push({ type: 'tap', x: 318, y: 292, p: (t - 26.95) / 0.7 });
    if (t > 28.8) ov.push({ type: 'hl', x: 12, y: 572, w: 366, h: 196, a: clamp((t - 28.9) / 0.3) });
    // whole phone at first; once zoomed, only the card is shown (cropped to the focus)
    const P = panel('phone', { ...PHONE, src, focus, rect, rot, alpha: t < 12.75 ? 0 : clamp((t - 12.75) / 0.25), z: 2, ov, clip: t >= T_APP, clipR: 24 });
    if (t > 16.2 && t < 21.25) {
      const a = clamp((t - 16.3) / 0.3) * clamp((21.2 - t) / 0.2);
      const [x1, y1] = toScreen(P, 189, 506);
      labels += line(1250, 420, x1 + 8, y1, a) + label(1250, 372, '가장 빠른 줄 · 왼쪽 가운데', '대기 4명 · 1–4분', a, 'blue');
      const b = clamp((t - 16.9) / 0.3) * clamp((21.2 - t) / 0.2);
      const [x2, y2] = toScreen(P, 358, 592);
      labels += line(1250, 690, x2 + 8, y2, b, '#8a919c', true) + label(1250, 642, '아까 선 줄 · 오른쪽 정문 쪽', '대기 11명 · 5–9분', b, 'gray');
    }
    if (t > 23.0 && t < 27.2) labels += label(1440, 300, '여럿이 앉을 4인 테이블', '13개가 비어 보여요 · 추정치', clamp((t - 23.1) / 0.3) * clamp((27.15 - t) / 0.15), 'green');
    if (t > 28.9) {
      const a = clamp((t - 29.0) / 0.3) * clamp((T_QEX - 0.1 - t) / 0.2);
      const [x1, y1] = toScreen(P, 378, 600);
      labels += line(1250, 560, x1 + 10, y1, a, C.free) + label(1250, 510, '구역별 빈 4인 테이블', '중앙 칸막이석 5 / 24개', a, 'green');
    }
    if (t > 13.7) html += chip('실제 FLOWEAT 앱 화면', '점심 피크 시뮬레이션 데이터 · 12:18 고정', clamp((t - 13.7) / 0.3) * clamp((T_QEX - 0.1 - t) / 0.2));
    html += labels;
    if (t > 31.9) html += decisionBubble(t, 31.9, T_QEX - 0.05);
    bg = '#eef2f9';
    if (t >= T_APP) svg = '';
  }

  // ============ where the information comes from ============
  if (t >= T_QEX && t < T_QREAL) {
    // motion-graphic explainer (mg.js): camera → viewfinder → detections → count → same number in the app
    const lt = t - T_QEX;
    const r = mgQueue(t, tq);
    svg = r.svg;
    const ta = clamp((lt - 0.02) / 0.2) * clamp((0.95 - lt) / 0.2);
    html += `<div class="title" style="opacity:${f1(ta)};transform:translateY(${f1((1 - E.snap(clamp(lt / 0.35))) * 34)}px)">이 정보는 어떻게 알까요?</div>`;
    html += chip('설명용 애니메이션', '앱 시뮬레이션 값으로 그린 그림 · 실제 카메라 아님', clamp((lt - 0.75) / 0.3) * (1 - r.out));
    if (r.card) panel('mgcard', { ...PHONE, src: `${CAP}home_top.png`, focus: r.card.focus, rect: r.card.rect, alpha: r.card.alpha, z: 2, clip: true, clipR: 20, ov: [{ type: 'hl', x: 32, y: 467, w: 157, h: 80, a: r.card.hl }] });
    html += r.html;
  }
  if (t >= T_QREAL && t < T_TEX) html += analysis(t, 'queue');
  if (t >= T_TEX && t < T_TREAL) {
    // motion-graphic explainer (mg.js): tables lift into a top-down grid and flip to their state
    const lt = t - T_TEX;
    const r = mgTables(t, tq);
    svg = r.svg;
    if (t < T_TEX + 0.15) fxHTML = `<div class="flash" style="opacity:${f1(1 - prog(t, T_TEX, T_TEX + 0.15))}"></div>`;
    html += chip('설명용 애니메이션', '그림으로 설명한 테이블 10개 · 실제 카메라 아님', clamp((lt - 0.1) / 0.3) * (1 - r.out));
  }
  if (t >= T_TREAL && t < T_ARR) html += analysis(t, 'tables');

  // ============ order → QR → store call → phone ============
  if (t >= T_ARR && t < T_KIOSK) {
    svg = sceneAfterArrive(tq);
    html += chip('FLOWEAT로 확인하고 갔을 때', '같은 점심 피크', clamp((t - T_ARR - 0.1) / 0.3) * clamp((T_ARR + 1.75 - t) / 0.2));
    if (t > T_ARR + 0.4 && t < T_ARR + 1.8) html += label(150, 150, '왼쪽 가운데 줄', '앱에서 본 가장 빠른 줄', clamp((t - T_ARR - 0.5) / 0.3) * clamp((T_ARR + 1.75 - t) / 0.2), 'blue');
  }
  if (t >= T_KIOSK - 0.4 && t < 70.0) html += orderFlow(t);
  if (t >= T_CHAT && t < T_STAFF) svg = sceneSeated(tq, 'chat');
  if (t >= T_BUZZ && t < T_READY) svg = sceneSeated(tq, 'buzz');

  // ============ 70–75: result + end card ============
  if (t >= 70.0) {
    svg = sceneSeated(tq, 'end');
    const a = prog(t, 71.0, 71.7, E.snap);
    html += `<div class="end" style="opacity:${f1(a)};transform:translate(-50%,${f1((1 - a) * 24)}px)"><div class="brand"><img src="floweat.svg"><b>FLOWEAT</b></div><p>올라가기 전에, 알 수 있도록.</p></div>`;
    html += chip('점심 피크는 그대로', '줄과 자리를 알고 움직였어요', clamp((t - 70.2) / 0.3) * clamp((71.0 - t) / 0.2));
  }

  // ----- commit
  toon.style.cssText = toonFilter;
  toon.innerHTML = svg ? SIL_DEFS + svg : '';
  stage.style.background = bg;
  for (const id in panels) if (!panels[id].used) panels[id].el.style.display = 'none';
  const bgm = html.match(/<div class="appbg"[^>]*><\/div>/);
  html = html.replace(/<div class="appbg"[^>]*><\/div>/g, '');
  bgl.innerHTML = bgm ? bgm[0] : '';
  ui.innerHTML = html + subtitle(t);
  fx.innerHTML = fxHTML;
  const waits = pending.splice(0).map((im) => (im.complete && im.naturalWidth ? Promise.resolve() : im.decode().catch(() => {})));
  await Promise.all(waits);
  await Promise.all(Object.values(panels).filter((p) => p.used).map((p) => p.img.decode().catch(() => {})));
  await Promise.all([...ui.querySelectorAll('img')].map((im) => im.decode().catch(() => {})));
  return true;
}

function decisionBubble(t, t0, t1) {
  const a = prog(t, t0, t0 + 0.35, E.back) * clamp((t1 - t) / 0.2);
  const face = `<svg width="150" height="150" viewBox="-75 -230 150 150">${charSVG(HERO, { x: 0, y: -10, s: 0.62, expr: 'happy', blink: blinkAt(t, 3), turn: -0.3 })}</svg>`;
  return `<div class="decide" style="opacity:${f1(clamp(a))};transform:scale(${f1(0.9 + 0.1 * clamp(a))})">${face}<div class="bub"><b>왼쪽 가운데 줄로 가자</b><span>자리도 남아 있어</span></div></div>`;
}

// ---- analysis segments: input video → real inference result → app value
function analysis(t, kind) {
  const Q = kind === 'queue';
  const t0 = Q ? T_QREAL : T_TREAL;
  const tEnd = Q ? T_TEX : T_ARR;
  const lt = t - t0;
  const dir = Q ? 'ops_queue' : 'ops_tables';
  const fi = Math.min(120, Math.max(0, Math.round(lt * 30)));
  const vsrc = `${CAP}${dir}/v${pad3(fi)}.png`;
  const ssrc = `${CAP}${dir}/s${pad3(Math.min(120, Math.floor(fi / 6) * 6))}.png`;
  const A = [210, 96, 1500, 844];
  const B = [56, 150, 980, 552];
  const tB = 1.5;
  const kB = prog(lt, tB, tB + 0.6, E.quick);
  const vrect = A.map((v, i) => lerp(v, B[i], kB));
  const enterA = clamp(lt / 0.2);
  let html = `<div class="appbg" style="opacity:1"></div>`;
  // a clear break from the explanatory drawing: this is a different, recorded test video
  if (lt < tB + 0.1) {
    const ba = E.snap(clamp((lt - 0.1) / 0.25)) * clamp((tB + 0.1 - lt) / 0.2);
    html += `<div class="sep" style="opacity:${f1(ba)};transform:translate(-50%,${f1((1 - ba) * 16)}px)"><small>여기부터 별도 자료</small><b>${Q ? '테스트 영상 · 실제 추론' : '테스트 영상 · 실제 추론'}</b><span>${Q ? '왼쪽 안쪽(L3) 줄 · 앞의 설명 그림(L2 4명)과 다른 영상' : '테이블 4개 · 앞의 설명 그림(테이블 10개)과 다른 영상'}</span></div>`;
  }
  panel('vid', { ...VID, src: vsrc, focus: [0, 0, 784, 441], rect: vrect, alpha: enterA, z: 2 });
  html += chip(Q ? '별도 테스트 영상 · 실제 추론 (합성 영상)' : '별도 테스트 영상 · 실제 추론 (공개 영상)', '학교 CCTV 아님 · 미리 계산한 추론 결과 재생 (YOLOX-Nano)', clamp((lt - 0.1) / 0.3) * clamp((tEnd - 0.05 - t) / 0.2));
  const sigFocus = Q ? [0, 118, 360, 225] : [0, 118, 360, 180];
  const sigRect = Q ? [56, 742, 560, 300] : [56, 742, 600, 300];
  const sA = clamp((lt - tB - 0.1) / 0.3);
  const appA = clamp((lt - tB - 0.3) / 0.3);
  if (lt > tB + 0.05) panel('sig', { ...(Q ? SIGQ : SIGT), src: ssrc, focus: sigFocus, rect: sigRect, alpha: sA, z: 3, clip: true });
  let P;
  if (lt > tB + 0.25) {
    const ov = [];
    if (Q) ov.push({ type: 'hl', x: 32, y: 380, w: 157, h: 80, a: clamp((lt - tB - 0.9) / 0.3) });
    else {
      ov.push({ type: 'hl', x: 290, y: 398, w: 86, h: 25, r: 8, color: C.blue, a: clamp((lt - tB - 0.9) / 0.3) });
      ov.push({ type: 'hl', x: 20, y: 430, w: 170, h: 38, r: 8, color: '#8a919c', dash: true, a: clamp((lt - tB - 1.45) / 0.3) });
      ov.push({ type: 'hl', x: 241, y: 398, w: 48, h: 25, r: 8, color: '#8a919c', dash: true, a: clamp((lt - tB - 1.45) / 0.3) });
    }
    P = panel('phone2', { ...PHONE, src: Q ? `${CAP}vis_L3.png` : `${CAP}vis_zones.png`, focus: Q ? [14, 282, 362, 482] : [-2, 330, 394, 236], rect: Q ? [1120, 110, 740, 860] : [1100, 170, 780, 520], alpha: appA, z: 2, ov, clip: true, clipR: 22 });
  }
  html += stepTag(vrect[0], vrect[1] - 46, '1', '입력 영상 · 별도 테스트 영상', clamp((kB - 0.85) / 0.15));
  if (lt > tB + 0.1) html += stepTag(sigRect[0] + (Q ? 580 : 620), sigRect[1] + 6, '2', Q ? '실제 추론 · L3 대기 3명' : '실제 추론 · 4개 판정', sA);
  if (P) {
    html += stepTag(Q ? 1150 : 1100, Q ? 60 : 118, '3', Q ? '이 결과가 들어간 앱 화면 · L3 줄' : '앱의 중앙 칸막이석 · 24개 중 4개만 이 영상', appA);
    const p = prog(lt, tB + 0.55, tB + 1.0, E.quick);
    if (Q) {
      const [bx, by] = toScreen(P, 30, 420);
      html += elbow([[616, 1000], [1078, 1000], [1078, by], [bx - 14, by]], p, appA);
      html += label(1150, 978, '키오스크 3대(L1–L3)만 영상 기반', '나머지 3대는 시뮬레이션', clamp((lt - tB - 1.2) / 0.3), 'gray');
    } else {
      const [bx, by] = toScreen(P, 4, 408);
      html += elbow([[656, 892], [1060, 892], [1060, by], [bx - 14, by]], p, appA);
      html += label(700, 960, '영상 판정 4개 → “4개 영상 기반”', '사용 중 3 · 판단 어려움 1 · 영상 속 빈자리 0', clamp((lt - tB - 1.2) / 0.3), 'blue');
      // the free count is NOT from the camera: it comes from the 20 simulated tables
      const [gx, gy] = toScreen(P, 20, 474);
      html += label(1100, 712, '빈 4개는 시뮬레이션 추정', '영상에 없는 나머지 20개에서 나온 값', clamp((lt - tB - 1.45) / 0.3), 'gray');
      html += line(1180, 712, gx + 60, gy + 4, clamp((lt - tB - 1.45) / 0.3), '#8a919c', true);
    }
  }
  return html;
}

// ---- order: kiosk → ticket QR → phone (cooking) → [chat] → store pager → [phone buzz] → phone (ready)
function orderFlow(t) {
  let html = '';
  const K = T_KIOSK;
  if (t < K) {
    const a = prog(t, K - 0.4, K, E.quick);
    html += `<div class="appbg" style="opacity:${f1(a)}"></div>`;
    panel('kiosk', { ...KIOSK, src: `${CAP}k1_menu.png`, focus: [20, 0, 860, 540], rect: [260, 80, 1400, 870].map((v, i) => lerp([900, 520, 120, 80][i], v, a)), alpha: a, z: 2, clip: true, clipR: 22 });
    return html;
  }
  // ticket framing: the number card and the QR image only (the capture also shows a localhost URL, a dev
  // warning banner and the ticket's own wording, none of which belong in the film)
  const NUMC = [240, 481, 420, 186], QRC = [258, 698, 112, 112];
  if (t < T_LINK) {
    html += `<div class="appbg"></div>`;
    // card crops all the way (Notion-style): menu → cart bar → payment, never the empty kiosk body
    let src = `${CAP}k1_menu.png`;
    if (t >= K + 0.45) src = `${CAP}k2_babi.png`;
    if (t >= K + 1.05) src = `${CAP}k3_cart.png`;
    if (t >= K + 1.8) src = `${CAP}k4_pay.png`;
    const ticket = t >= K + 2.4;
    const MENU = [20, 0, 860, 540], CART = [20, 1092, 860, 176], PAY = [150, 70, 600, 450];
    const RM = [260, 80, 1400, 870], RC = [160, 330, 1600, 360], RP = [460, 90, 1000, 800];
    const ks = [[K, MENU], [K + 1.15, MENU], [K + 1.4, CART], [K + 1.75, CART], [K + 1.95, PAY]];
    const rs = [[K, RM], [K + 1.15, RM], [K + 1.4, RC], [K + 1.75, RC], [K + 1.95, RP]];
    const ov = [];
    if (t > K + 0.2 && t < K + 0.9) ov.push({ type: 'tap', x: 125, y: 102, p: (t - K - 0.2) / 0.7 });
    if (t > K + 0.85 && t < K + 1.55) ov.push({ type: 'tap', x: 748, y: 344, p: (t - K - 0.85) / 0.7 });
    if (t > K + 1.6 && t < K + 2.3) ov.push({ type: 'tap', x: 495, y: 1217, p: (t - K - 1.6) / 0.7 });
    if (t > K + 2.05 && t < K + 2.4) ov.push({ type: 'tap', x: 450, y: 475, p: (t - K - 2.05) / 0.7 });
    if (!ticket) {
      panel('kiosk', { ...KIOSK, src, focus: keys(t, ks, E.quick), rect: keys(t, rs, E.quick), z: 2, ov, clip: true, clipR: 22 });
    } else {
      // cut to the result (number), then the QR card joins
      const pin = prog(t, K + 2.4, K + 2.75, E.snap);
      panel('kiosk', { ...KIOSK, src: `${CAP}k5_ticket.png`, focus: NUMC, rect: [160 + (1 - pin) * 40, 190 + (1 - pin) * 20, 1000 - (1 - pin) * 80, 470 - (1 - pin) * 40], z: 2, clip: true, clipR: 22, ov: [{ type: 'hl', x: 330, y: 560, w: 240, h: 92, a: clamp((t - K - 2.95) / 0.3) }] });
      const qa = prog(t, K + 2.85, K + 3.2, E.snap);
      if (qa > 0) panel('kqr', { ...KIOSK, src: `${CAP}k5_ticket.png`, focus: QRC, rect: [1250, 210 + (1 - qa) * 30, 420, 420], alpha: qa, z: 2, clip: true, clipR: 18 });
      if (t > K + 3.0) html += label(160, 700, '번호표 154번', '종이 번호표에 시연용 QR이 같이 나와요', clamp((t - K - 3.05) / 0.3), 'blue');
      if (t > K + 3.3) html += label(1250, 670, '시연용 QR', '찍으면 앱에서 주문 상태 확인', clamp((t - K - 3.35) / 0.3), 'blue');
    }
    html += chip('모의 키오스크 · 실제 동작', '바비든든 제육덮밥 1개', clamp((t - K - 0.1) / 0.3) * clamp((T_LINK - 0.1 - t) / 0.2));
    return html;
  }
  if (t < T_CHAT) {
    html += `<div class="appbg"></div>`;
    const L = T_LINK;
    const k = prog(t, L, L + 0.5, E.quick);
    panel('kiosk', { ...KIOSK, src: `${CAP}k5_ticket.png`, focus: NUMC, rect: [160, 190, 1000, 470].map((v, i) => lerp(v, [60, 170, 760, 340][i], k)), z: 2, clip: true, clipR: 22, ov: [{ type: 'hl', x: 330, y: 560, w: 240, h: 92, a: 1 }] });
    panel('kqr', { ...KIOSK, src: `${CAP}k5_ticket.png`, focus: QRC, rect: [1250, 210, 420, 420].map((v, i) => lerp(v, [250, 560, 380, 380][i], k)), z: 2, clip: true, clipR: 18, ov: [{ type: 'scan', x: 258, y: 698, w: 112, h: 112, p: (t * 1.6) % 1, a: t < L + 0.8 ? 1 : 0 }] });
    const pa = prog(t, L + 0.2, L + 0.7, E.quick);
    const pf = keys(t, [[L + 0.2, FULL], [L + 1.0, FULL], [L + 1.6, [0, 46, 390, 198]]], E.quick);
    panel('phone', { ...PHONE, src: `${CAP}p1_linked.png`, focus: pf, rect: [960, 60, 900, 880].map((v, i) => lerp([1400, 500, 300, 400][i], v, pa)), alpha: pa, z: 3, clip: true, clipR: 24 });
    html += chip('실제 FLOWEAT 앱 · 시연용 QR로 연결', '같은 기기 체험 서버 · 앱에서 주문 상태 확인', clamp((t - L - 0.3) / 0.3) * clamp((T_CHAT - 0.05 - t) / 0.15));
    if (t > L + 1.7) html += label(1000, 800, '조리 중 · 보통 2–4분', '번호표와 같은 154번 주문', clamp((t - L - 1.75) / 0.3), 'blue');
    return html;
  }
  if (t < T_STAFF) return html; // cartoon: chatting at the table
  if (t < T_BUZZ) {
    // the store calls the number first …
    html += `<div class="appbg"></div>`;
    const S = T_STAFF;
    const src = t < S + 0.5 ? `${CAP}s1_digit2.png` : `${CAP}s2_called.png`;
    const ov = [];
    if (t > S + 0.3 && t < S + 1.0) ov.push({ type: 'tap', x: 590, y: 542, p: (t - S - 0.3) / 0.7 });
    const a = prog(t, S, S + 0.2, E.quick);
    panel('staff', { ...STAFF, src, focus: [360, 10, 460, 580], rect: [500, 70, 920, 880], alpha: a, z: 2, ov });
    html += chip('매장 호출기 (모의) · 직원이 154 입력 → 호출', '평소처럼 번호를 부르면', clamp((t - S - 0.1) / 0.2) * clamp((T_BUZZ - 0.05 - t) / 0.15));
    return html;
  }
  if (t < T_READY) return html; // cartoon: … then the phone on the table buzzes
  html += `<div class="appbg"></div>`;
  const R = T_READY;
  const a = prog(t, R, R + 0.25, E.quick);
  panel('phone', { ...PHONE, src: `${CAP}p3_ready.png`, focus: keys(t, [[R, FULL], [R + 0.5, FULL], [R + 1.1, [0, 0, 390, 346]]], E.quick), rect: [240, 70, 1320, 880], alpha: a, z: 2, clip: true, clipR: 26, ov: [{ type: 'hl', x: 6, y: 6, w: 378, h: 64, color: C.free, a: clamp((t - R - 1.2) / 0.3), r: 18 }] });
  html += chip('실제 FLOWEAT 앱 화면', '앱을 열어 두면 매장 호출이 화면에 표시', clamp((t - R - 0.1) / 0.3) * clamp((69.95 - t) / 0.15));
  if (t > R + 1.4) html += label(1440, 820, '호출 모니터 앞에서', '계속 서 있지 않아도 돼요', clamp((t - R - 1.5) / 0.3) * clamp((69.95 - t) / 0.15), 'green');
  return html;
}

window.renderAt = renderAt;
window.FILM_READY = document.fonts.ready.then(() => true);
