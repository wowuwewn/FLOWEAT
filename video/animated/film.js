// FLOWEAT animated film — timeline. renderAt(t) draws one frame (1920x1080) as a pure function of t.
/* global campusSVG, hyedangSVG, hallSVG, HALL, scaleAtY, charSVG, blinkAt, HERO, FRIEND, C, TAU, f1, clamp, lerp, E, prog, keys */

const CAP = (window.CAP_DIR || 'file:///tmp/claude-0/cap/'); // real captures of the running app (see capture.js)
const pad3 = (n) => String(n).padStart(3, '0');

// ---------------------------------------------------------------- narration / subtitles (existing male voice clips)
const SUBS = [
  [0.98, 3.76, '수업이 끝나면, 점심시간은 금방입니다.'],  // clip 01
  [5.08, 9.69, '줄을 서고, 빈 테이블을 찾다 보면, 같이 먹을 시간이 줄어듭니다.'],  // clip 03
  [11.91, 13.53, '그래서, 가기 전에 봅니다.'],  // clip 04
  [15.48, 17.64, '오늘은 학식, 어느 줄로 갈까요?'],  // clip 02
  [27.18, 30.46, '좌석 탭에서, 함께 앉을 테이블도 찾아봅니다.'],  // clip 08
  [33.43, 35.52, '카메라가 줄에 선 사람을 세고,'],  // clip 05
  [42.08, 43.93, '비어 보이는 테이블을 살핍니다.'],  // clip 06
  [50.77, 54.04, '도착하면, 평소처럼 키오스크에서 주문합니다.'],  // clip 10
  [58.81, 60.16, 'QR을 찍으면,'],  // clip 11t
  [62.86, 66.01, '친구와 얘기하는 사이, 내 주문에 뜬 새 소식.'],  // clip 13
  [66.67, 68.33, '154번, 준비 완료.'],  // clip 14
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
// Hero/friend helpers
const walkPh = (t, rate = 1.7) => (t * rate) % 1;
function heroPose(o) { return { blink: blinkAt(o.t ?? 0, 3), ...o }; }

function sceneCampus(t, mode) {
  // mode 'go' (0–3.4) or 'check' (11.0–14.0, local time lt)
  let actors = [];
  let cam = [960, 540, 1];
  if (mode === 'go') {
    const k = prog(t, 0, 3.4, E.lin);
    const hx = lerp(330, 1180, k), fx2 = hx - 120;
    actors.push(charSVG(FRIEND, { x: fx2, y: 975, s: 1.25, walk: walkPh(t + 0.3), turn: 0.65, expr: 'smile', blink: blinkAt(t, 11) }));
    actors.push(charSVG(HERO, { x: hx, y: 985, s: 1.3, walk: walkPh(t), turn: t < 1.6 ? -0.5 : 0.6, expr: 'smile', blink: blinkAt(t, 3) }));
    cam = [lerp(940, 1010, k), 540, lerp(1, 1.04, k)];
  } else {
    const lt = t;
    const hx = 900, fx2 = 760;
    // anticipation: small dip, hand to pocket, phone up, look down, small smile
    const dip = keys(lt, [[0.2, 0], [0.45, 5], [0.7, -2], [0.9, 0]]);
    const phoneUp = lt > 0.85;
    const look = keys(lt, [[0.8, 0], [1.1, 6]]);
    const exprH = lt < 0.5 ? 'think' : lt < 1.4 ? 'neutral' : 'smile';
    actors.push(charSVG(FRIEND, { x: lerp(fx2, 790, prog(lt, 1.2, 1.8)), y: 975, s: 1.25, turn: lt > 1.2 ? 0.7 : 0.4, lean: lt > 1.2 ? 6 * prog(lt, 1.2, 1.8) : 0, look: lt > 1.3 ? 4 : 0, expr: lt > 1.4 ? 'happy' : 'smile', blink: blinkAt(lt, 11) }));
    const handR = lt < 0.5 ? 'down' : lt < 0.85 ? [26, -96] : 'phone';
    actors.push(charSVG(HERO, { x: hx, y: 985, s: 1.3, bob: dip, turn: 0.1, look, expr: exprH, arms: { r: handR, l: phoneUp ? 'phone' : 'down' }, prop: phoneUp ? 'phone' : null, blink: blinkAt(lt + 1, 3) }));
    // push-in toward the phone (FLOWEAT's own transition: the phone screen becomes the app frame)
    const phx = hx + 6 * 1.3, phy = 985 - 130 * 1.3;
    const pc = prog(lt, 1.3, 2.3, E.inOut);
    const pz = prog(lt, 2.2, 3.0, E.in);
    const z = keys(lt, [[0, 1.0], [1.3, 1.1], [2.3, 2.3]], E.inOut) * (1 + pz * 5);
    cam = [lerp(lerp(940, 900, prog(lt, 0, 1.3)), phx, pc), lerp(540, phy, pc), z];
    // where the cartoon phone's screen is on screen (the real app grows out of exactly this spot)
    const zz = cam[2];
    window.__phone = { x: (phx - cam[0]) * zz + 960, y: (phy - cam[1]) * zz + 540, h: 29 * 1.3 * zz };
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

// "before": no information — enter, see lines, stand in the nearest (door-side right) line, then wander with trays
function sceneBefore(t) {
  const lt = t - 5.0;
  const actors = [];
  let cam;
  let clock = 0;
  if (lt < 1.5) {
    const k = prog(lt, 0, 0.95, E.out);
    const hy = lerp(1520, 1335, k), fy = lerp(1545, 1350, k);
    const walking = lt < 0.95;
    const settle = walking ? 0 : Math.sin(clamp((lt - 0.95) / 0.3) * Math.PI) * 4;
    const look = lt < 1.0 ? 0 : lt < 1.25 ? -0.85 : 0.85;
    const ex = lt < 1.05 ? 'neutral' : 'worry';
    actors.push({ spec: FRIEND, pose: { x: 1380, y: fy, s: scaleAtY(fy), walk: walking ? walkPh(t + 0.3) : null, back: walking, turn: look * 0.8, expr: ex, blink: blinkAt(t, 11), bob: settle } });
    actors.push({ spec: HERO, pose: { x: 1230, y: hy, s: scaleAtY(hy), walk: walking ? walkPh(t) : null, back: walking, turn: look, expr: lt > 1.1 ? 'surprise' : ex, blink: blinkAt(t, 3), bob: settle, lean: walking ? 0 : -3 } });
    cam = [1280, keys(lt, [[0, 800], [0.6, 820], [1.5, 1010]]), keys(lt, [[0, 0.78], [0.6, 0.8], [1.5, 1.0]])];
  } else if (lt < 2.8) {
    // cut: standing at the end of the door-side right line (11 waiting in the app's simulation)
    const R1 = HALL.kiosks.find((k) => k.id === 'R1');
    const last = R1.people[R1.people.length - 1];
    const hx = last.x + 70 * R1.s, fxx = hx + 64 * R1.s;
    const w = lt - 1.5;
    clock = prog(w, 0.5, 1.2) * 0.15;
    const watch = w > 0.35 && w < 1.15;
    actors.push({ spec: HERO, pose: { x: hx, y: last.y, s: R1.s, turn: watch ? -0.2 : -0.6, look: watch ? 6 : 0, arms: watch ? { l: 'watch' } : {}, expr: 'worry', blink: blinkAt(t, 3), lean: Math.sin(t * 2) * 1.5 } });
    actors.push({ spec: FRIEND, pose: { x: fxx, y: last.y + 6, s: R1.s, turn: -0.5, expr: w > 0.8 ? 'worry' : 'neutral', arms: { l: 'hip' }, blink: blinkAt(t, 11) } });
    cam = [keys(w, [[0, hx - 130], [1.3, hx - 110]]), keys(w, [[0, last.y - 230], [1.3, last.y - 210]]), keys(w, [[0, 1.45], [1.3, 1.55]])];
  } else {
    // later: trays in hand, looking for a table on the left (partition seats are full)
    const w = lt - 2.8;
    clock = 0.15 + prog(w, 0, 2.2) * 0.1;
    const k = prog(w, 0, 1.3, E.inOut);
    const walking = w < 1.3;
    const hx = lerp(1250, 900, k), fxx = hx + 150;
    const y = 1345;
    const look = walking ? (Math.sin(w * 4) > 0 ? -0.8 : 0.2) : keys(w, [[1.3, -0.8], [1.7, 0.8], [2.0, 0]]);
    actors.push({ spec: FRIEND, pose: { x: fxx, y: y + 8, s: scaleAtY(y), walk: walking ? walkPh(t + 0.3) : null, flip: true, turn: -0.6, arms: { l: 'tray', r: 'tray' }, prop: 'tray', expr: 'worry', blink: blinkAt(t, 11) } });
    const shrug = w > 1.75;
    actors.push({ spec: HERO, pose: { x: hx, y, s: scaleAtY(y), walk: walking ? walkPh(t) : null, flip: true, turn: look, arms: shrug ? { l: 'tray', r: 'tray' } : { l: 'tray', r: 'tray' }, prop: 'tray', expr: 'worry', blink: blinkAt(t, 3), lean: shrug ? Math.sin((w - 1.75) * 6) * 3 : 0, bob: shrug ? -3 : 0 } });
    cam = [keys(w, [[0, 1080], [2.2, 960]]), keys(w, [[0, 1060], [2.2, 1080]]), keys(w, [[0, 1.12], [2.2, 1.2]])];
  }
  return camWrap(hallSVG(t, { actors, clock }), ...cam);
}

// "after": the same crowd — go straight to the left-middle kiosk (fastest in the app), later sit at a free table
function sceneAfterArrive(t) {
  const lt = t - 50.0;
  const L2 = HALL.kiosks.find((k) => k.id === 'L2');
  const last = L2.people[L2.people.length - 1];
  const tx = last.x - 72 * L2.s, ty = last.y;
  const actors = [];
  let cam;
  if (lt < 2.3) {
    const k = prog(lt, 0, 1.7, E.inOut);
    const walking = lt < 1.7;
    const hx = lerp(1250, tx, k), hy = lerp(1500, ty, k);
    const settle = walking ? 0 : Math.sin(clamp((lt - 1.7) / 0.3) * Math.PI) * 4;
    actors.push({ spec: FRIEND, pose: { x: hx - 62 * L2.s + lerp(120, 0, k), y: hy + 10, s: scaleAtY(hy + 10), walk: walking ? walkPh(t + 0.3) : null, flip: true, turn: -0.6, expr: 'happy', blink: blinkAt(t, 11), bob: settle } });
    actors.push({ spec: HERO, pose: { x: hx, y: hy, s: scaleAtY(hy), walk: walking ? walkPh(t) : null, flip: true, turn: walking ? -0.6 : 0.3, expr: 'smile', blink: blinkAt(t, 3), bob: settle } });
    cam = [keys(lt, [[0, 1250], [2.3, 1000]]), keys(lt, [[0, 960], [2.3, 980]]), keys(lt, [[0, 0.86], [2.3, 1.05]])];
    return camWrap(hallSVG(t, { actors, noAisleWalkers: true }), ...cam);
  }
  // their turn: the hero at the left-middle kiosk
  const w = lt - 2.3;
  actors.push({ spec: HERO, pose: { x: L2.ux, y: L2.ky, s: L2.s, flip: false, turn: 0.6, arms: { r: [52, -160 + Math.sin(t * 6) * 6] }, expr: 'smile', blink: blinkAt(t, 3) } });
  actors.push({ spec: FRIEND, pose: { x: L2.ux - 70 * L2.s, y: L2.ky + 6, s: L2.s, turn: 0.5, expr: 'smile', blink: blinkAt(t, 11) } });
  const skip = (k, i) => k.id === 'L2' && i === 0;
  cam = [lerp(1060, L2.kx, prog(w, 0, 0.7)), lerp(1000, L2.ky - 170 * L2.s, prog(w, 0, 0.7)), lerp(1.3, 3.2, prog(w, 0, 0.7, E.in))];
  return camWrap(hallSVG(t, { actors, skipQueue: skip, noAisleWalkers: true }), ...cam);
}

function sceneSeated(t, phase) {
  const S = 1.35, TY = 1005;
  const actors = [];
  if (phase === 'wait') {
    const lt = t - 62.4;
    const buzz = lt > 1.55;
    const pick = lt > 1.85;
    actors.push({ behind: true, spec: FRIEND, pose: { x: 780, y: TY, s: S, seated: true, turn: 0.55, expr: lt < 1.2 ? 'happy' : 'smile', blink: blinkAt(t, 11), arms: { r: [34, -116 + Math.sin(t * 5) * 8], l: [-26, -104] } } });
    actors.push({ behind: true, spec: HERO, pose: { x: 1020, y: TY, s: S, seated: true, turn: pick ? 0.05 : -0.55, look: pick ? 6 : buzz ? 3 : 0, expr: pick ? 'happy' : buzz ? 'surprise' : 'smile', blink: blinkAt(t, 3), arms: pick ? { r: 'phone', l: 'phone' } : { r: [24, -100], l: [-24, -100] }, prop: pick ? 'phone' : null, phoneGlow: '#7fd3a8' } });
    const svg = tableShotSVG(t, { actors, dishes: [700, 860], tablePhone: pick ? null : { x: 1130, glow: buzz } });
    return camWrap(svg, keys(lt, [[0, 960], [2.2, 990]]), keys(lt, [[0, 560], [2.2, 600]]), keys(lt, [[0, 1.0], [2.2, 1.12]]));
  }
  const lt = t - 70.0;
  const k = prog(lt, 0, 1.2, E.inOut);
  const seated = lt > 1.35;
  const eat = (ph) => lerp(-104, -150, Math.max(0, Math.sin(t * 2.4 + ph)));
  actors.push({ behind: true, spec: FRIEND, pose: { x: 780, y: TY, s: S, seated: true, turn: seated ? 0.3 : 0.7, expr: seated ? 'happy' : 'smile', blink: blinkAt(t, 11), arms: { r: [16, eat(0)], l: [-24, -100] } } });
  if (seated) actors.push({ behind: true, spec: HERO, pose: { x: 1020, y: TY, s: S, seated: true, turn: -0.3, expr: 'happy', blink: blinkAt(t, 3), arms: { r: [16, eat(1.3)], l: [-24, -100] } } });
  else actors.push({ spec: HERO, pose: { x: lerp(1700, 1080, k), y: TY + 20, s: S, walk: lt < 1.2 ? walkPh(t) : null, flip: true, turn: -0.6, arms: { l: 'tray', r: 'tray' }, prop: 'tray', expr: 'happy', blink: blinkAt(t, 3) } });
  const svg = tableShotSVG(t, { actors, dishes: seated ? [700, 860, 1100] : [700, 860] });
  return camWrap(svg, keys(lt, [[0, 1000], [5, 960]]), keys(lt, [[0, 600], [5, 540]]), keys(lt, [[0, 1.12], [5, 1.0]]));
}

function sceneBridge(t, which) {
  // inside the same hall: the assumed camera above a kiosk line / the seating; push into its lens
  const lt = which === 'queue' ? t - 31.0 : t - 40.5;
  const dur = which === 'queue' ? 1.6 : 0.8;
  const glow = clamp(lt / 0.4) * 0.14;
  const target = which === 'queue' ? [560, 700] : [1950, 620];
  const z0 = which === 'queue' ? 0.8 : 1.05;
  const k = prog(lt, which === 'queue' ? 0.5 : 0.1, dur, E.in);
  const cam = [lerp(which === 'queue' ? 1100 : 1700, target[0], k), lerp(which === 'queue' ? 820 : 760, target[1], k), z0 * (1 + k * 6)];
  return camWrap(hallSVG(t + 40, { cams: which === 'queue' ? { queue: glow } : { tables: glow } }), ...cam);
}

// ---------------------------------------------------------------- frame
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

  // ============ 0–14: cartoon story ============
  if (t < 3.4) {
    svg = sceneCampus(t, 'go');
    html += placeChip('단국대학교 죽전캠퍼스 · 점심시간', clamp(t / 0.4) * clamp((3.3 - t) / 0.3));
  } else if (t < 5.0) {
    svg = sceneHyedang(t);
    html += placeChip('혜당관 1층 · 1947 COMMONS', clamp((t - 3.5) / 0.3) * clamp((4.95 - t) / 0.25));
  } else if (t < 10.0) {
    svg = sceneBefore(t);
    html += chip('정보 없이 갔을 때', '점심 피크', clamp((t - 5.15) / 0.3));
    if (t > 6.5 && t < 7.8) html += label(1290, 150, '정문 쪽 오른쪽 줄', '가장 가까워서 선 줄', clamp((t - 6.7) / 0.3) * clamp((7.75 - t) / 0.2), 'gray');
  } else if (t < 11.0) {
    // rewind: replay the story backwards, fast
    const tb = 10.0 - (t - 10.0) * 7.0;
    svg = tb >= 5.0 ? sceneBefore(tb) : tb >= 3.4 ? sceneHyedang(tb) : sceneCampus(Math.max(0, tb), 'go');
    toonFilter = 'filter:saturate(.35) brightness(1.05) contrast(.9);';
    fxHTML = `<div class="rew"><div class="rewicon">◀◀</div></div>`;
  } else if (t < 14.0) {
    const lt = t - 11.0;
    svg = sceneCampusCheck(lt);
    html += chip('다시, 출발 전', '같은 날 같은 시각', clamp((lt - 0.1) / 0.3) * clamp((2.3 - lt) / 0.3));
  }

  // ============ 13.0–31.0: the real app ============
  if (t >= 13.0 && t < 31.0) {
    const z = t < 14.0 ? prog(t, 13.0, 14.0, E.inOut) : 1;
    // background fades in over the cartoon's push-in
    const bga = t < 14 ? prog(t, 13.2, 13.9) : 1;
    html += `<div class="appbg" style="opacity:${f1(bga)}"></div>`;
    let src = `${CAP}home_top.png`;
    let focus = FULL;
    const ov = [];
    let labels = '';
    if (t >= 19.15 && t < 22.6) src = `${CAP}home_L2.png`;
    if (t >= 22.6 && t < 24.0) src = seqFrame('home_scroll1', t, 22.75, 23.65, 30);
    if (t >= 24.0 && t < 26.8) src = `${CAP}home_seats.png`;
    if (t >= 26.8 && t < 27.95) src = seqFrame('home_scroll2', t, 26.85, 27.85, 36);
    if (t >= 27.95) src = `${CAP}home_afterzones.png`;
    const KCARD = [14, 282, 362, 482];
    const SCARD = [14, 62, 362, 284];
    const ZONES = [-6, 380, 402, 470];
    focus = keys(t, [[14.0, FULL], [16.3, FULL], [17.1, KCARD], [22.3, KCARD], [22.75, FULL], [23.65, FULL], [24.15, SCARD], [26.5, SCARD], [26.95, FULL], [27.85, FULL], [28.35, ZONES], [31, ZONES]]);
    let rect = PH_RECT;
    let rot = 0;
    if (t < 14.0) {
      // inherit the cartoon phone's on-screen position and tilt, then grow into the app frame
      const ph = window.__phone || { x: 960, y: 540, h: 200 };
      const fw = ph.h * 442 / 896 * 1.12, fh = ph.h * 1.12;
      const from = [ph.x - fw / 2, ph.y - fh / 2, fw, fh];
      const zz = prog(t, 13.35, 14.0, E.inOut);
      rect = from.map((v, i) => lerp(v, PH_RECT[i], zz));
      rot = lerp(-8, 0, prog(t, 13.35, 14.0));
    }
    // highlights
    if (t > 14.6 && t < 16.4) ov.push({ type: 'hl', x: 20, y: 143, w: 182, h: 36, r: 18, a: clamp((t - 14.7) / 0.3) * clamp((16.35 - t) / 0.2) });
    if (t > 17.2 && t < 22.4) {
      const aL2 = clamp((t - 17.4) / 0.3), aR1 = clamp((t - 18.1) / 0.3);
      ov.push({ type: 'hl', x: 32, y: 466, w: 157, h: 80, a: aL2 * clamp((22.35 - t) / 0.2) });
      ov.push({ type: 'hl', x: 201, y: 552, w: 157, h: 80, color: '#8a919c', dash: true, a: aR1 * clamp((22.35 - t) / 0.2) });
    }
    if (t > 18.95 && t < 19.7) ov.push({ type: 'tap', x: 110, y: 506, p: (t - 18.95) / 0.7 });
    if (t > 24.2 && t < 26.7) ov.push({ type: 'hl', x: 24, y: 128, w: 166, h: 104, a: clamp((t - 24.3) / 0.3) * clamp((26.65 - t) / 0.2) });
    if (t > 26.4 && t < 27.1) ov.push({ type: 'tap', x: 318, y: 292, p: (t - 26.4) / 0.7 });
    if (t > 28.4) {
      ov.push({ type: 'hl', x: 12, y: 572, w: 366, h: 196, a: clamp((t - 28.5) / 0.3) });
    }
    const P = panel('phone', { ...PHONE, src, focus, rect, rot, alpha: t < 13.1 ? 0 : clamp((t - 13.1) / 0.25), z: 2, ov });
    // side labels (right column), connected to highlights
    if (t > 17.4 && t < 22.4) {
      const a = clamp((t - 17.5) / 0.3) * clamp((22.35 - t) / 0.2);
      const [x1, y1] = toScreen(P, 189, 506);
      labels += line(1250, 420, x1 + 8, y1, a) + label(1250, 372, '가장 빠른 줄 · 왼쪽 가운데', '대기 4명 · 1–4분', a, 'blue');
      const b = clamp((t - 18.2) / 0.3) * clamp((22.35 - t) / 0.2);
      const [x2, y2] = toScreen(P, 358, 592);
      labels += line(1250, 690, x2 + 8, y2, b, '#8a919c', true) + label(1250, 642, '아까 선 줄 · 오른쪽 정문 쪽', '대기 11명 · 5–9분', b, 'gray');
    }
    if (t > 24.3 && t < 26.7) {
      const a = clamp((t - 24.4) / 0.3) * clamp((26.65 - t) / 0.2);
      labels += label(1440, 300, '여럿이 앉을 4인 테이블', '13개가 비어 보여요 · 추정치', a, 'green');
    }
    if (t > 28.5) {
      const a = clamp((t - 28.6) / 0.3) * clamp((30.9 - t) / 0.2);
      const [x1, y1] = toScreen(P, 378, 600);
      labels += line(1250, 560, x1 + 10, y1, a, C.free) + label(1250, 510, '구역별 빈 4인 테이블', '중앙 칸막이석 5 / 24개', a, 'green');
    }
    if (t > 14.3) html += chip('실제 FLOWEAT 앱 화면', '점심 피크 시뮬레이션 데이터 · 12:18 고정', clamp((t - 14.3) / 0.3) * clamp((30.9 - t) / 0.2));
    html += labels;
    if (t > 29.6 && t < 31.0) html += decisionBubble(t);
    bg = '#eef2f9';
    if (t >= 14.0) svg = '';
  }

  // ============ 31–50: where the information comes from ============
  if (t >= 31.0 && t < 35.0) {
    // explainer (illustration): the camera counts people inside one kiosk's line zone
    const lt = t - 31.0;
    const ex = queueExplainSVG(t, 31.85);
    svg = camWrap(hallSVG(t, { overlay: ex.svg, noAisleWalkers: true }), keys(lt, [[0, 1150], [0.85, 900]]), keys(lt, [[0, 820], [0.85, 990]]), keys(lt, [[0, 0.8], [0.85, 1.35]]));
    html += `<div class="title" style="opacity:${f1(clamp((t - 31.05) / 0.25) * clamp((31.95 - t) / 0.25))}">이 정보는 어떻게 알까요?</div>`;
    html += chip('설명용 애니메이션', '실제 분석 화면은 바로 다음에', clamp((t - 31.9) / 0.3) * clamp((34.95 - t) / 0.15));
    const ca = clamp((t - 32.3) / 0.25) * clamp((34.95 - t) / 0.15);
    html += `<div class="count" style="opacity:${f1(ca)}"><small>카메라가 센 대기 인원</small><b>${ex.counted}<em>명</em></b><span>주문 중인 1명은 따로</span></div>`;
    if (t > 33.95) html += label(1330, 560, '앱에는 “왼쪽 가운데 · 대기 4명”', '앞에서 본 앱 화면의 숫자', clamp((t - 34.0) / 0.25) * clamp((34.95 - t) / 0.15), 'blue');
    if (t > 34.7) fxHTML = `<div class="flash" style="opacity:${f1(prog(t, 34.7, 35.0))}"></div>`;
  }
  if (t >= 35.0 && t < 40.6) html += analysis(t, 'queue');
  if (t >= 40.6 && t < 43.6) {
    // explainer (illustration): each table gets a state from what the camera sees on it
    const lt = t - 40.6;
    const ex = tableExplainSVG(t, 41.0);
    svg = camWrap(hallSVG(t, { overlay: ex.svg }), keys(lt, [[0, 1300], [0.5, 1560]]), keys(lt, [[0, 880], [0.5, 830]]), keys(lt, [[0, 1.1], [0.5, 1.5]]));
    if (t < 40.75) fxHTML = `<div class="flash" style="opacity:${f1(1 - prog(t, 40.6, 40.75))}"></div>`;
    html += chip('설명용 애니메이션', '테이블마다 사람·물건을 보고 상태를 나눠요', clamp((t - 40.7) / 0.3) * clamp((43.55 - t) / 0.15));
    const st = ex.stats;
    const ca = clamp((t - 41.6) / 0.25) * clamp((43.55 - t) / 0.15);
    html += `<div class="legend" style="opacity:${f1(ca)}"><span class="b">사용 중 <b>${st.busy}</b></span><span class="f">비어 보임 <b>${st.free}</b></span><span class="u">판단 어려움 <b>${st.unsure}</b></span></div>`;
    if (t > 42.9) html += label(60, 440, '판단 어려운 자리는', '빈자리로 세지 않아요', clamp((t - 42.95) / 0.25) * clamp((43.55 - t) / 0.15), 'gray');
    if (t > 43.3) fxHTML = `<div class="flash" style="opacity:${f1(prog(t, 43.3, 43.6))}"></div>`;
  }
  if (t >= 43.6 && t < 50.0) html += analysis(t, 'tables');

  // ============ 50–70: order → QR → ready ============
  if (t >= 50.0 && t < 53.2) {
    svg = sceneAfterArrive(t);
    html += chip('FLOWEAT로 확인하고 갔을 때', '같은 점심 피크', clamp((t - 50.1) / 0.3) * clamp((52.4 - t) / 0.2));
    if (t > 50.6 && t < 52.3) html += label(150, 150, '왼쪽 가운데 줄', '앱에서 본 가장 빠른 줄', clamp((t - 50.7) / 0.3) * clamp((52.25 - t) / 0.2), 'blue');
  }
  if (t >= 52.8 && t < 70.0) html += orderFlow(t);
  if (t >= 62.4 && t < 64.6) svg = sceneSeated(t, 'wait');

  // ============ 70–75: result + end card ============
  if (t >= 70.0) {
    svg = sceneSeated(t, 'end');
    const a = prog(t, 71.0, 71.7, E.out);
    html += `<div class="end" style="opacity:${f1(a)};transform:translate(-50%,${f1((1 - a) * 24)}px)"><div class="brand"><img src="floweat.svg"><b>FLOWEAT</b></div><p>올라가기 전에, 알 수 있도록.</p></div>`;
    html += chip('점심 피크는 그대로', '줄과 자리를 알고 움직였어요', clamp((t - 70.2) / 0.3) * clamp((71.0 - t) / 0.2) );
    if (t > 74.4) fxHTML = `<div class="fade" style="opacity:${f1(prog(t, 74.4, 75.0) * 0.0)}"></div>`;
  }

  // ----- commit
  toon.style.cssText = toonFilter;
  toon.innerHTML = svg ? svg : '';
  stage.style.background = bg;
  for (const id in panels) if (!panels[id].used) panels[id].el.style.display = 'none';
  const bgm = html.match(/<div class="appbg"[^>]*><\/div>/);
  html = html.replace(/<div class="appbg"[^>]*><\/div>/g, '');
  bgl.innerHTML = bgm ? bgm[0] : '';
  ui.innerHTML = html + subtitle(t);
  fx.innerHTML = fxHTML;
  const waits = pending.splice(0).map((im) => (im.complete && im.naturalWidth ? Promise.resolve() : im.decode().catch(() => {})));
  await Promise.all(waits);
  // make sure every visible panel image is decoded
  await Promise.all(Object.values(panels).filter((p) => p.used).map((p) => p.img.decode().catch(() => {})));
  return true;
}

function sceneCampusCheck(lt) { return sceneCampus(lt, 'check'); }

function decisionBubble(t) {
  const a = prog(t, 29.6, 30.0, E.back) * clamp((30.95 - t) / 0.2);
  const face = `<svg width="150" height="150" viewBox="-75 -230 150 150">${charSVG(HERO, { x: 0, y: -10, s: 0.62, expr: 'smile', blink: blinkAt(t, 3), turn: -0.3 })}</svg>`;
  return `<div class="decide" style="opacity:${f1(clamp(a))};transform:scale(${f1(0.9 + 0.1 * clamp(a))})">${face}<div class="bub"><b>왼쪽 가운데 줄로 가자</b><span>자리도 남아 있어</span></div></div>`;
}

// ---- analysis segments: input video → real inference result → app value
function analysis(t, kind) {
  const Q = kind === 'queue';
  const t0 = Q ? 35.0 : 43.6;
  const lt = t - t0;
  const dir = Q ? 'ops_queue' : 'ops_tables';
  const fi = Math.min(120, Math.max(0, Math.round(lt * 30)));
  const vsrc = `${CAP}${dir}/v${pad3(fi)}.png`;
  const ssrc = `${CAP}${dir}/s${pad3(Math.min(120, Math.floor(fi / 6) * 6))}.png`;
  const A = [210, 96, 1500, 844];
  const B = [56, 150, 980, 552];
  const tB = 1.6; // when the layout splits (video keeps playing on the left)
  const kB = prog(lt, tB, tB + 0.8);
  const vrect = A.map((v, i) => lerp(v, B[i], kB));
  const enterA = clamp(lt / 0.25);
  let html = `<div class="appbg" style="opacity:1"></div>`;
  panel('vid', { ...VID, src: vsrc, focus: [0, 0, 784, 441], rect: vrect, alpha: enterA, z: 2 });
  html += chip(Q ? '실제 분석 화면 · 합성 테스트 영상' : '실제 분석 화면 · 공개 테스트 영상', '학교 CCTV 아님 · 미리 계산한 추론 결과 재생 (YOLOX-Nano)', clamp((lt - 0.1) / 0.3) * clamp(((Q ? 5.55 : 6.35) - lt) / 0.2));
  const sigFocus = Q ? [0, 118, 360, 225] : [0, 118, 360, 180];
  const sigRect = Q ? [56, 742, 560, 300] : [56, 742, 600, 300];
  const sA = clamp((lt - tB - 0.15) / 0.35);
  const appA = clamp((lt - tB - 0.35) / 0.35);
  if (lt > tB + 0.1) panel('sig', { ...(Q ? SIGQ : SIGT), src: ssrc, focus: sigFocus, rect: sigRect, alpha: sA, z: 3, clip: true });
  let P;
  if (lt > tB + 0.3) {
    const ov = [];
    if (Q) ov.push({ type: 'hl', x: 32, y: 380, w: 157, h: 80, a: clamp((lt - tB - 1.0) / 0.3) });
    else ov.push({ type: 'hl', x: 12, y: 392, w: 366, h: 158, color: C.blue, a: clamp((lt - tB - 1.0) / 0.3) });
    P = panel('phone2', { ...PHONE, src: Q ? `${CAP}vis_L3.png` : `${CAP}vis_zones.png`, focus: Q ? [14, 282, 362, 482] : [-2, 330, 394, 236], rect: Q ? [1120, 110, 740, 860] : [1100, 170, 780, 520], alpha: appA, z: 2, ov, clip: true, clipR: 22 });
  }
  // step tags + arrow from the result to the app value
  html += stepTag(vrect[0], vrect[1] - 46, '1', '입력 영상', enterA * clamp((lt - 0.2) / 0.3));
  if (lt > tB + 0.15) html += stepTag(sigRect[0] + (Q ? 580 : 620), sigRect[1] + 6, '2', '실제 분석 결과', sA);
  if (P) {
    html += stepTag(Q ? 1290 : 1100, Q ? 60 : 118, '3', '같은 구역의 앱 정보', appA);
    const p = prog(lt, tB + 0.7, tB + 1.2);
    if (Q) {
      // L3 tile in the result → L3 cell in the app
      const [ax, ay] = [56 + 560 * 0.93, 742 + 300 * 0.86];
      const [bx, by] = toScreen(P, 30, 420);
      html += arrow(ax, ay, bx - 14, by, p, appA);
      html += label(660, 945, '키오스크 3대(L1–L3)만 영상 기반', '나머지 3대는 시뮬레이션', clamp((lt - tB - 1.4) / 0.3), 'gray');
    } else {
      const [ax, ay] = [56 + 600 * 0.98, 742 + 300 * 0.5];
      const [bx, by] = toScreen(P, 8, 470);
      html += arrow(ax, ay, bx - 14, by, p, appA);
      html += label(700, 960, '판단 어려움은 빈자리로 세지 않음', '테이블 4개만 영상 기반 · 나머지는 추정치', clamp((lt - tB - 1.4) / 0.3), 'gray');
    }
  }
  if (Q && lt < tB) {
    const a = clamp((lt - 0.35) / 0.25);
    html += label(1460, 140, 'L3 대기 3명', '실제 추론 결과', a * clamp((tB - lt) / 0.2), 'blue');
  }
  if (!Q && lt < tB) {
    html += label(1380, 140, '앞 오른쪽 · 판단 어려움', '실제 추론 결과 · 그릇·컵만 남음', clamp((lt - 0.35) / 0.25) * clamp((tB - lt) / 0.2), 'gray');
  }
  return html;
}

// ---- order: kiosk → ticket QR → phone (cooking) → store pager → phone (ready)
function orderFlow(t) {
  let html = '';
  if (t < 53.2) {
    // the kiosk screen grows out of the cartoon kiosk
    const a = prog(t, 52.8, 53.2);
    html += `<div class="appbg" style="opacity:${f1(a)}"></div>`;
    panel('kiosk', { ...KIOSK, src: `${CAP}k1_menu.png`, focus: [0, 0, 900, 560], rect: [260, 80, 1400, 870].map((v, i) => lerp([900, 520, 120, 80][i], v, a)), alpha: a, z: 2 });
    return html;
  }
  if (t < 58.7) {
    html += `<div class="appbg"></div>`;
    let src = `${CAP}k1_menu.png`;
    if (t >= 53.65) src = `${CAP}k2_babi.png`;
    if (t >= 54.45) src = `${CAP}k3_cart.png`;
    if (t >= 55.45) src = `${CAP}k4_pay.png`;
    if (t >= 56.15) src = `${CAP}k5_ticket.png`;
    const TOP = [0, 0, 900, 560], BOT = [0, 1000, 900, 300], PAY = [120, 40, 660, 500], TICK = [226, 448, 448, 470];
    const focus = keys(t, [[53.0, TOP], [54.6, TOP], [55.0, BOT], [55.4, BOT], [55.6, PAY], [56.0, PAY], [56.5, TICK]]);
    const ov = [];
    if (t > 53.3 && t < 54.0) ov.push({ type: 'tap', x: 125, y: 102, p: (t - 53.3) / 0.7 });
    if (t > 54.1 && t < 54.8) ov.push({ type: 'tap', x: 748, y: 344, p: (t - 54.1) / 0.7 });
    if (t > 55.1 && t < 55.8) ov.push({ type: 'tap', x: 495, y: 1217, p: (t - 55.1) / 0.7 });
    if (t > 55.8 && t < 56.5) ov.push({ type: 'tap', x: 450, y: 475, p: (t - 55.8) / 0.7 });
    if (t > 56.7) {
      ov.push({ type: 'hl', x: 330, y: 560, w: 240, h: 92, a: clamp((t - 56.8) / 0.3) });
      ov.push({ type: 'hl', x: 262, y: 712, w: 104, h: 104, a: clamp((t - 57.3) / 0.3), r: 8 });
    }
    const P = panel('kiosk', { ...KIOSK, src, focus, rect: [260, 80, 1400, 870], z: 2, ov, clip: t > 56.4, clipR: 20 });
    html += chip('모의 키오스크 · 실제 동작', '바비든든 제육덮밥 1개', clamp((t - 53.3) / 0.3) * clamp((58.6 - t) / 0.2));
    if (t > 56.8) {
      const [x1, y1] = toScreen(P, 570, 606);
      html += line(1330, 360, x1 + 12, y1, clamp((t - 56.9) / 0.3)) + label(1330, 312, '번호표 154번', '종이 번호표에 QR이 같이 나와요', clamp((t - 56.9) / 0.3), 'blue');
    }
    return html;
  }
  if (t < 62.5) {
    // the phone comes over the ticket QR, links the order, and shows it cooking
    html += `<div class="appbg"></div>`;
    const k = prog(t, 58.7, 59.3);
    const kioskRect = [260, 80, 1400, 870].map((v, i) => lerp(v, [40, 150, 860, 780][i], k));
    const Pk = panel('kiosk', { ...KIOSK, src: `${CAP}k5_ticket.png`, focus: [226, 448, 448, 470], rect: kioskRect, z: 2, clip: true, clipR: 20, ov: [{ type: 'scan', x: 262, y: 712, w: 104, h: 104, p: (t * 1.6) % 1, a: t < 59.6 ? 1 : 0 }, { type: 'hl', x: 330, y: 560, w: 240, h: 92, a: 1 }] });
    const pa = prog(t, 59.0, 59.5);
    const pf = keys(t, [[59.0, FULL], [59.9, FULL], [60.6, [0, 46, 390, 198]]]);
    const P = panel('phone', { ...PHONE, src: `${CAP}p1_linked.png`, focus: pf, rect: [960, 60, 900, 880].map((v, i) => lerp([1400, 500, 300, 400][i], v, pa)), alpha: pa, z: 3, clip: t > 60.0, clipR: 24 });
    html += chip('실제 FLOWEAT 앱 · 번호표 QR로 연결', '같은 기기 체험 서버', clamp((t - 59.1) / 0.3) * clamp((62.45 - t) / 0.15));
    if (t > 60.9) html += label(1000, 800, '조리 중 · 보통 2–4분', '번호표와 같은 154번 주문', clamp((t - 61.0) / 0.3), 'blue');
    return html;
  }
  if (t >= 62.5 && t < 64.6) return html; // cartoon (seated)
  if (t < 65.7) {
    html += `<div class="appbg"></div>`;
    const src = t < 65.05 ? `${CAP}s1_digit2.png` : `${CAP}s2_called.png`;
    const ov = [];
    if (t > 64.75 && t < 65.45) ov.push({ type: 'tap', x: 590, y: 542, p: (t - 64.75) / 0.7 });
    const a = prog(t, 64.6, 64.85);
    panel('staff', { ...STAFF, src, focus: [360, 10, 460, 580], rect: [500, 70, 920, 880], alpha: a, z: 2, ov });
    html += chip('매장 호출기 (모의) · 번호 154 입력 → 호출', '직원이 평소처럼 번호를 부르면', clamp((t - 64.7) / 0.2) * clamp((65.65 - t) / 0.15));
    return html;
  }
  // ready on the phone
  html += `<div class="appbg"></div>`;
  const a = prog(t, 65.7, 66.0);
  const P = panel('phone', { ...PHONE, src: `${CAP}p3_ready.png`, focus: keys(t, [[65.7, FULL], [66.3, FULL], [67.0, [0, 0, 390, 346]]]), rect: [240, 70, 1320, 880], alpha: a, z: 2, clip: t > 66.4, clipR: 26, ov: [{ type: 'hl', x: 6, y: 6, w: 378, h: 64, color: C.free, a: clamp((t - 67.1) / 0.3), r: 18 }] });
  html += chip('실제 FLOWEAT 앱 화면', '호출과 동시에 휴대폰에 표시', clamp((t - 65.8) / 0.3) * clamp((69.95 - t) / 0.15));
  if (t > 67.3) html += label(1440, 820, '호출 모니터 앞에서', '계속 서 있지 않아도 돼요', clamp((t - 67.4) / 0.3) * clamp((69.95 - t) / 0.15), 'green');
  return html;
}

window.renderAt = renderAt;
window.FILM_READY = document.fonts.ready.then(() => true);
