// FLOWEAT film — motion-graphic explainers for the camera idea (explanatory animation, NOT model output).
// Queue: camera drops in → viewfinder locks on one line zone → people are detected one by one → the count
//        rolls up → the number flies into the real app card → the viewfinder becomes the real input video.
// Tables: the tables seen by the camera lift out of the hall and flatten into a top-down grid → a scan bar
//        flips each tile to its state → the "dishes only" rule is called out → the grid becomes the real video.
/* global C, f1, clamp, lerp, E, prog, keys, HALL, hallSVG */

const MG = { Q0: 33.4, Q1: 37.6, T0: 42.6, T1: 46.2 };
const REAL_RECT = [210, 96, 1500, 844]; // where the real input video first appears (see analysis())

const camMap = (cx, cy, z) => (x, y) => [(x - cx) * z + 960, (y - cy) * z + 540];
const camG = (svg, cx, cy, z) => `<g transform="translate(960,540) scale(${f1(z)}) translate(${f1(-cx)},${f1(-cy)})">${svg}</g>`;
const tw = (s, size) => [...s].reduce((w, ch) => w + (/[가-힣]/.test(ch) ? size * 0.98 : /[0-9]/.test(ch) ? size * 0.6 : ch === ' ' ? size * 0.3 : size * 0.62), 0);
const FONT = `font-family="Pretendard Variable, Pretendard, sans-serif"`;
function pill(x, y, text, bg, size, a = 1, fg = '#fff', anchor = 'middle') {
  const w = tw(text, size) + size * 1.1, h = size * 1.62;
  const x0 = anchor === 'middle' ? x - w / 2 : x;
  return `<g opacity="${f1(a)}"><rect x="${f1(x0)}" y="${f1(y - h / 2)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(h / 2)}" fill="${bg}"/><text x="${f1(x0 + w / 2)}" y="${f1(y + size * 0.36)}" text-anchor="middle" ${FONT} font-weight="800" font-size="${size}" fill="${fg}">${text}</text></g>`;
}
const rectPath = (x, y, w, h, r) => `M${f1(x + r)} ${f1(y)}H${f1(x + w - r)}A${r} ${r} 0 0 1 ${f1(x + w)} ${f1(y + r)}V${f1(y + h - r)}A${r} ${r} 0 0 1 ${f1(x + w - r)} ${f1(y + h)}H${f1(x + r)}A${r} ${r} 0 0 1 ${f1(x)} ${f1(y + h - r)}V${f1(y + r)}A${r} ${r} 0 0 1 ${f1(x + r)} ${f1(y)}Z`;

/** flat camera glyph: body, hood, blue lens, red record light. Lens points along -x after the flip. */
function bigCam(x, y, s, rot, a, glow = 1) {
  return `<g opacity="${f1(a)}" transform="translate(${f1(x)},${f1(y)}) rotate(${f1(rot)}) scale(${f1(-s)},${f1(s)})">
<rect x="-12" y="-86" width="24" height="60" rx="8" fill="#c4cad3"/><rect x="-46" y="-96" width="92" height="20" rx="10" fill="#aab2bf"/>
<rect x="-74" y="-40" width="128" height="80" rx="22" fill="#ffffff"/><path d="M-74 10 H54 V18 A22 22 0 0 1 32 40 H-52 A22 22 0 0 1 -74 18Z" fill="#e3e7ee"/>
<rect x="44" y="-32" width="38" height="64" rx="12" fill="#1b2333"/><circle cx="62" cy="0" r="21" fill="#2448db"/><circle cx="62" cy="0" r="9" fill="#fff" opacity="${f1(0.45 + 0.55 * glow)}"/>
<circle cx="-48" cy="-16" r="7" fill="#e8542f"/></g>`;
}
const lensAt = (x, y, s, rot) => { const r = rot * Math.PI / 180; const lx = -62 * s; return [x + lx * Math.cos(r), y + lx * Math.sin(r)]; };

/** viewfinder: four corner brackets + optional header */
function brackets(r, a, col = C.blue, len = 46, sw = 7) {
  const [x, y, w, h] = r;
  const L = Math.min(len, w / 3, h / 3);
  const d = `M${f1(x)} ${f1(y + L)}V${f1(y)}H${f1(x + L)} M${f1(x + w - L)} ${f1(y)}H${f1(x + w)}V${f1(y + L)} M${f1(x + w)} ${f1(y + h - L)}V${f1(y + h)}H${f1(x + w - L)} M${f1(x + L)} ${f1(y + h)}H${f1(x)}V${f1(y + h - L)}`;
  return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity="${f1(a)}"/>`;
}
const lerpR = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

// ============================================================== queue
function mgQueue(t, tq) {
  const lt = t - MG.Q0;
  const D = MG.Q1 - MG.Q0;
  const [cx, cy, z] = keys(lt, [[0, [1150, 860, 0.85]], [0.6, [930, 1000, 1.6]]], E.quick);
  const map = camMap(cx, cy, z);
  const k = HALL.kiosks.find((x) => x.id === 'L2');
  const s = k.s;
  const ppl = k.people;
  const last = ppl[ppl.length - 1];
  const ys = ppl.map((p) => p.y);
  const zone = [last.x - 50 * s, Math.min(...ys) - 240 * s, k.ux + 44 * s, Math.max(...ys) + 18 * s];
  const [zx0, zy0] = map(zone[0], zone[1]);
  const [zx1, zy1] = map(zone[2], zone[3]);
  const zoneR = [zx0, zy0, zx1 - zx0, zy1 - zy0];
  const out = prog(lt, D - 0.35, D, E.inOut); // fade out — the real test video is separate material, no morph

  // --- detections (hall space, drawn inside the camera group)
  const ts = [];
  let det = '';
  let badges = '';
  const sw = 4.5 / z;
  ppl.forEach((p, i) => {
    const ti = p.ordering ? 0.98 : 1.12 + (i - 1) * 0.18;
    ts.push(ti);
    const hx = p.x, hy = p.y - 186 * s;
    const ping = clamp((lt - ti + 0.08) / 0.3);
    if (ping > 0 && ping < 1) det += `<circle cx="${f1(hx)}" cy="${f1(hy)}" r="${f1(8 + 46 * ping)}" fill="none" stroke="${p.ordering ? C.blue : '#e89b1c'}" stroke-width="${f1(3 / z * 1.4)}" opacity="${f1(1 - ping)}"/>`;
    const d = clamp((lt - ti) / 0.16);
    if (d <= 0) return;
    const col = p.ordering ? C.blue : '#e89b1c';
    const bx = p.x - 29 * s, by = p.y - 214 * s, bw = 58 * s, bh = 218 * s;
    const P = 2 * (bw + bh);
    det += `<path d="${rectPath(bx, by, bw, bh, 7 * s)}" fill="${p.ordering ? 'none' : '#e89b1c14'}" stroke="${col}" stroke-width="${f1(sw)}" stroke-dasharray="${f1(P)} ${f1(P)}" stroke-dashoffset="${f1(P * (1 - E.snap(d)))}" ${p.ordering ? '' : ''}/>`;
    const b = E.back(clamp((lt - ti - 0.08) / 0.22));
    if (b > 0) {
      const r = 17 / z * 1.25;
      if (p.ordering) badges += `<g transform="translate(${f1(p.x)},${f1(by - 18 / z)}) scale(${f1(b)})">${pill(0, 0, '주문 중 · 세지 않음', C.blue, 15 / z * 1.3, 1)}</g>`;
      else badges += `<g transform="translate(${f1(p.x)},${f1(by - 4 / z)}) scale(${f1(b)})"><circle r="${f1(r)}" fill="#e89b1c"/><text y="${f1(r * 0.38)}" text-anchor="middle" ${FONT} font-weight="900" font-size="${f1(r * 1.1)}" fill="#fff">${i}</text></g>`;
    }
  });
  const gk = prog(lt, 0.55, 0.95);
  det += badges;
  const hall = hallSVG(tq, { overlay: det, noAisleWalkers: true, ghost: (kk) => (kk.id === 'L2' ? 1 : lerp(1, 0.16, gk)) });
  let svg = camG(hall, cx, cy, z);

  // --- screen-space HUD
  const vfK = prog(lt, 0.5, 0.92, E.snap);
  const pad = 26;
  const vfZone = [zoneR[0] - pad, zoneR[1] - pad - 10, zoneR[2] + pad * 2, zoneR[3] + pad * 2 + 10];
  let vf = lerpR([60, 150, 1800, 880], vfZone, vfK);
  const m = clamp((lt - 0.55) / 0.3) * (1 - out);
  // dim everything outside the viewfinder (bright, not dark)
  svg += `<path d="M0 0H1920V1080H0Z ${rectPath(vf[0], vf[1], vf[2], vf[3], 14)}" fill="#f4f6fb" fill-rule="evenodd" opacity="${f1(0.72 * m)}"/>`;
  // whole frame washes out during the outro
  if (out > 0) svg += `<rect width="1920" height="1080" fill="#eef2f9" opacity="${f1(out)}"/>`;
  // scan bar
  const sc = prog(lt, 0.82, 1.22, E.inOut);
  if (sc > 0 && sc < 1) {
    const yy = lerp(vf[1], vf[1] + vf[3], sc);
    svg += `<defs><linearGradient id="scg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2448db" stop-opacity="0"/><stop offset="1" stop-color="#2448db" stop-opacity=".28"/></linearGradient></defs><rect x="${f1(vf[0])}" y="${f1(yy - 70)}" width="${f1(vf[2])}" height="70" fill="url(#scg)"/><rect x="${f1(vf[0])}" y="${f1(yy - 2)}" width="${f1(vf[2])}" height="4" fill="#2448db"/>`;
  }
  // camera glyph drops in, then shoots its view cone at the zone
  const drop = E.back(clamp((lt - 0.05) / 0.42));
  const camA = clamp((lt - 0.05) / 0.12) * (1 - out);
  const gx = 1730, gy = lerp(-160, 160, drop), gs = lerp(1.7, 1.2, drop), grot = -26;
  if (camA > 0) {
    const cone = prog(lt, 0.42, 0.8, E.snap) * (1 - out);
    if (cone > 0) {
      const [lx, ly] = lensAt(gx, gy, gs, grot);
      const c1 = [vf[0], vf[1]], c2 = [vf[0] + vf[2], vf[1] + vf[3]];
      const p1 = [lerp(lx, c1[0], cone), lerp(ly, c1[1], cone)], p2 = [lerp(lx, c2[0], cone), lerp(ly, c2[1], cone)];
      svg += `<path d="M${f1(lx)} ${f1(ly)} L${f1(p1[0])} ${f1(p1[1])} L${f1(p2[0])} ${f1(p2[1])}Z" fill="#2448db" opacity="${f1(0.1 * cone)}"/>`;
    }
    svg += bigCam(gx, gy, gs, grot, camA, 0.5 + 0.5 * Math.sin(lt * 9));
  }
  // viewfinder + header
  const vfa = clamp((lt - 0.45) / 0.15);
  if (vfa > 0) {
    svg += brackets(vf, vfa * (1 - out));
    const ha = clamp((lt - 0.9) / 0.2) * (1 - out);
    const rec = Math.floor(lt * 2) % 2 ? 0.35 : 1;
    svg += `<g opacity="${f1(ha)}"><circle cx="${f1(vf[0] + 22)}" cy="${f1(vf[1] - 26)}" r="9" fill="#e8542f" opacity="${rec}"/>` +
      `<text x="${f1(vf[0] + 40)}" y="${f1(vf[1] - 17)}" ${FONT} font-weight="800" font-size="26" fill="#1d3bb8">설명용 그림 · 왼쪽 가운데(L2) 줄</text>` +
      `<text x="${f1(vf[0] + vf[2])}" y="${f1(vf[1] + vf[3] + 36)}" text-anchor="end" ${FONT} font-weight="700" font-size="22" fill="#4a5263">구역 밖 사람은 세지 않음</text></g>`;
  }

  // --- counter card with rolling digits
  const cnt = ts.slice(1).reduce((acc, ti) => acc + E.snap(clamp((lt - ti - 0.04) / 0.14)), 0);
  const ca = E.snap(clamp((lt - 0.92) / 0.25)) * (1 - out);
  const cX = 1370 + (1 - ca) * 90, cY = 270;
  if (ca > 0) {
    const DH = 132;
    let digits = '';
    for (let d = 0; d <= 4; d++) digits += `<text x="0" y="${f1(d * DH - cnt * DH)}" text-anchor="middle" ${FONT} font-weight="900" font-size="150" fill="#1b2333">${d}</text>`;
    svg += `<g opacity="${f1(clamp(ca * 1.4))}"><rect x="${f1(cX + 6)}" y="${f1(cY + 10)}" width="450" height="292" rx="30" fill="#1b2333" opacity=".08"/><rect x="${f1(cX)}" y="${f1(cY)}" width="450" height="292" rx="30" fill="#fff"/><rect x="${f1(cX)}" y="${f1(cY)}" width="450" height="12" rx="6" fill="#e89b1c"/>` +
      `<text x="${f1(cX + 34)}" y="${f1(cY + 62)}" ${FONT} font-weight="800" font-size="28" fill="#4a5263">줄에 선 사람 · 설명용</text>` +
      `<defs><clipPath id="odo"><rect x="${f1(cX + 30)}" y="${f1(cY + 80)}" width="200" height="${DH + 6}"/></clipPath></defs>` +
      `<g clip-path="url(#odo)"><g transform="translate(${f1(cX + 120)},${f1(cY + 200)})">${digits}</g></g>` +
      `<text x="${f1(cX + 200)}" y="${f1(cY + 200)}" ${FONT} font-weight="900" font-size="64" fill="#1b2333">명</text>` +
      `<text x="${f1(cX + 34)}" y="${f1(cY + 258)}" ${FONT} font-weight="700" font-size="24" fill="#4a5263" opacity="${f1(clamp((lt - 1.9) / 0.25))}">주문 중인 1명은 따로 봐요</text></g>`;
  }
  // --- the number flies into the real app card (same value the app showed)
  const fly = prog(lt, 2.0, 2.5, E.quick);
  const appA = clamp((lt - 1.9) / 0.25) * (1 - out);
  const card = { rect: [1424, 676, 400, 222], focus: [24, 459, 173, 96] };
  const kk = card.rect[2] / card.focus[2];
  const tgt = [card.rect[0] + (60 - card.focus[0]) * kk, card.rect[1] + (510 - card.focus[1]) * kk];
  let html = '';
  if (fly > 0 && fly < 1) {
    const p0 = [cX + 150, cY + 160], p2 = tgt, p1 = [cX - 140, (p0[1] + p2[1]) / 2 + 40];
    const q = fly;
    const bx = (1 - q) * (1 - q) * p0[0] + 2 * (1 - q) * q * p1[0] + q * q * p2[0];
    const by = (1 - q) * (1 - q) * p0[1] + 2 * (1 - q) * q * p1[1] + q * q * p2[1];
    svg += `<g transform="translate(${f1(bx)},${f1(by)}) scale(${f1(lerp(1.2, 0.7, q))})">${pill(0, 0, '4명', '#e89b1c', 44, 1)}</g>`;
  }
  const land = clamp((lt - 2.5) / 0.45);
  if (appA > 0) {
    html += `<div style="position:absolute;left:${card.rect[0]}px;top:${card.rect[1] - 50}px;font-size:26px;font-weight:800;color:#1d3bb8;opacity:${f1(appA)};white-space:nowrap">앱의 같은 줄 · 왼쪽 가운데</div>`;
    html += `<div style="position:absolute;left:${card.rect[0]}px;top:${card.rect[1] + card.rect[3] + 14}px;font-size:22px;font-weight:600;color:#4a5263;opacity:${f1(appA)};white-space:nowrap">앞에서 본 앱 화면의 값 · 시뮬레이션</div>`;
  }
  if (land > 0 && land < 1) svg += `<rect x="${f1(card.rect[0] - 14 * land)}" y="${f1(card.rect[1] - 14 * land)}" width="${f1(card.rect[2] + 28 * land)}" height="${f1(card.rect[3] + 28 * land)}" rx="24" fill="none" stroke="#2448db" stroke-width="5" opacity="${f1(1 - land)}"/>`;
  return { svg, html, card: appA > 0 ? { ...card, alpha: appA, hl: clamp((lt - 2.48) / 0.2) } : null, vf, out };
}

// ============================================================== tables
function tileSVG(tb, st, flipK, a) {
  // top-down table: chairs, people (head + shoulders), plates; state colours once flipped
  const seats = [[-38, -60], [38, -60], [-38, 60], [38, 60]];
  const col = { busy: '#a8533a', free: '#11845b', unsure: '#7b8494' }[st];
  const tint = { busy: '#f8eee9', free: '#e3f4ec', unsure: '#f1f3f6' }[st];
  const shown = flipK >= 0.5;
  let g = `<rect x="-125" y="-80" width="250" height="172" rx="24" fill="#1b2333" opacity=".07" transform="translate(4,8)"/>`;
  g += `<rect x="-125" y="-86" width="250" height="172" rx="24" fill="${shown ? tint : '#fff'}" ${shown ? `stroke="${col}" stroke-width="6" ${st === 'unsure' ? 'stroke-dasharray="16 10"' : ''}` : ''}/>`;
  for (const [x, y] of seats) g += `<rect x="${x - 22}" y="${y - (y < 0 ? 4 : 10)}" width="44" height="14" rx="7" fill="#cdd2db"/>`;
  g += `<rect x="-78" y="-36" width="156" height="72" rx="12" fill="#d8b48c"/><rect x="-78" y="24" width="156" height="12" rx="6" fill="#c49b72"/>`;
  tb.people.forEach((pp, i) => {
    const [x, y] = seats[i % 4];
    const yy = y < 0 ? y - 4 : y + 4;
    g += `<ellipse cx="${x}" cy="${yy + (y < 0 ? -6 : 6)}" rx="26" ry="13" fill="${pp.spec.top}"/><circle cx="${x}" cy="${yy}" r="16" fill="${pp.spec.hair}"/>`;
    g += `<circle cx="${x}" cy="${y < 0 ? -16 : 16}" r="12" fill="#fff"/><circle cx="${x}" cy="${y < 0 ? -16 : 16}" r="6.5" fill="#e7a55a"/>`;
  });
  if (tb.dishesOnly) g += `<circle cx="-30" cy="-8" r="13" fill="#fff"/><circle cx="-30" cy="-8" r="6" fill="#eef0f3"/><circle cx="22" cy="10" r="11" fill="#fff"/><circle cx="50" cy="-12" r="8" fill="#cfe3f5"/>`;
  if (shown) {
    const txt = { busy: '사용 중', free: '비어 보임', unsure: '판단 어려움' }[st];
    g += pill(0, 86, txt, col, 24, 1);
  }
  return `<g opacity="${f1(a)}">${g}</g>`;
}

function mgTables(t, tq) {
  const lt = t - MG.T0;
  const D = MG.T1 - MG.T0;
  const [cx, cy, z] = keys(lt, [[0, [1300, 880, 1.1]], [0.45, [1560, 830, 1.5]]], E.quick);
  const map = camMap(cx, cy, z);
  const out = prog(lt, D - 0.35, D, E.inOut);
  let svg = camG(hallSVG(tq, {}), cx, cy, z);
  const pick = HALL.tables.filter((tb) => tb.x > 1080).sort((a, b) => (a.row === b.row ? a.x - b.x : a.row < b.row ? -1 : 1));
  // quick outline ping on every table the camera sees (before lifting)
  const ping = clamp((lt - 0.3) / 0.35);
  if (ping > 0 && lt < 0.8) {
    pick.forEach((tb, i) => {
      const a = clamp((lt - 0.3 - (4 - (i % 5)) * 0.05) / 0.12) * clamp((0.8 - lt) / 0.12);
      const [x0, y0] = map(tb.x - 160 * tb.s, tb.y - 70 * tb.s);
      const [x1, y1] = map(tb.x + 160 * tb.s, tb.y + 4);
      svg += `<rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(x1 - x0)}" height="${f1(y1 - y0)}" rx="10" fill="#2448db" fill-opacity=".08" stroke="#2448db" stroke-width="4" stroke-dasharray="12 8" opacity="${f1(a)}"/>`;
    });
  }
  // hall washes out while the tiles lift
  const wash = prog(lt, 0.6, 1.05) * 0.9;
  svg += `<rect width="1920" height="1080" fill="#eef2f9" opacity="${f1(Math.max(wash, out))}"/>`;
  // camera glyph + cone toward the grid
  const camA = clamp((lt - 0.08) / 0.15) * (1 - out);
  const drop = E.back(clamp((lt - 0.08) / 0.4));
  const gx = 1800, gy = lerp(-140, 400, drop), gs = lerp(1.4, 0.95, drop), grot = -12;
  const GW = 250, GH = 172, GAP = 36;
  const gx0 = (1920 - (GW * 5 + GAP * 4)) / 2 - 40, gyRows = [440, 440 + GH + GAP];
  const gridR = [gx0 - 30, gyRows[0] - GH / 2 - 30, GW * 5 + GAP * 4 + 60, GH * 2 + GAP + 60];
  if (camA > 0) {
    const cone = prog(lt, 0.25, 0.6, E.snap) * (1 - out);
    const [lx, ly] = lensAt(gx, gy, gs, grot);
    if (cone > 0) svg += `<path d="M${f1(lx)} ${f1(ly)} L${f1(lerp(lx, 560, cone))} ${f1(lerp(ly, 470, cone))} L${f1(lerp(lx, 1240, cone))} ${f1(lerp(ly, 980, cone))}Z" fill="#2448db" opacity="${f1(0.09 * cone * (1 - wash))}"/>`;
    svg += bigCam(gx, gy, gs, grot, camA, 0.5 + 0.5 * Math.sin(lt * 9));
  }
  // lift + flatten into a top-down grid, then flip to the state as the scan bar passes
  const stats = { busy: 0, free: 0, unsure: 0 };
  const scan0 = 1.3, scan1 = 2.0;
  let tiles = '';
  const flips = [];
  pick.forEach((tb, i) => {
    const row = tb.row === 'A' ? 0 : 1, col = row ? i - 5 : i;
    const st = tb.people.length ? 'busy' : tb.dishesOnly ? 'unsure' : 'free';
    const ex = gx0 + GW / 2 + col * (GW + GAP), ey = gyRows[row];
    const [sx, sy] = map(tb.x, tb.y - 40 * tb.s);
    const w0 = 300 * tb.s * z;
    const p = E.quick(clamp((lt - 0.55 - (row * 5 + col) * 0.035) / 0.5));
    if (p <= 0) return;
    const X = lerp(sx, ex, p), Y = lerp(sy, ey, p);
    const kx = lerp(w0 / GW, 1, p), ky = lerp((w0 * 0.32) / GH, 1, p);
    const tf = scan0 + ((ex - gx0) / (GW * 5 + GAP * 4)) * (scan1 - scan0);
    flips.push([tf, st]);
    const q = clamp((lt - tf) / 0.2);
    if (q >= 0.5) stats[st]++;
    const fx = q > 0 && q < 1 ? Math.max(0.04, Math.abs(Math.cos(Math.PI * q))) : 1;
    const pop = q >= 1 ? 1 + 0.06 * Math.sin(Math.PI * clamp((lt - tf - 0.2) / 0.2)) : 1;
    tiles += `<g transform="translate(${f1(X)},${f1(Y)}) scale(${f1(kx * fx * pop)},${f1(ky * pop)})">${tileSVG(tb, st, q, clamp(p * 3) * (1 - out))}</g>`;
  });
  svg += tiles;
  const sc = prog(lt, scan0 - 0.12, scan1 + 0.1, E.inOut);
  if (sc > 0 && sc < 1) {
    const xx = lerp(gridR[0], gridR[0] + gridR[2], sc);
    svg += `<defs><linearGradient id="tsg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2448db" stop-opacity="0"/><stop offset="1" stop-color="#2448db" stop-opacity=".22"/></linearGradient></defs><rect x="${f1(xx - 90)}" y="${f1(gridR[1])}" width="90" height="${f1(gridR[3])}" fill="url(#tsg)"/><rect x="${f1(xx - 2)}" y="${f1(gridR[1])}" width="5" height="${f1(gridR[3])}" fill="#2448db"/>`;
  }
  // viewfinder around the grid; in the outro it becomes the real video frame
  const ba = clamp((lt - 1.0) / 0.25);
  const vf = gridR;
  if (ba > 0) svg += brackets(vf, ba * (1 - out));
  // legend with live counts
  const la = clamp((lt - 1.3) / 0.25) * (1 - out);
  if (la > 0) {
    let x = gx0 - 30;
    const items = [['사용 중', stats.busy, '#a8533a'], ['비어 보임', stats.free, '#11845b'], ['판단 어려움', stats.unsure, '#7b8494']];
    let lg = '';
    for (const [name, n, colr] of items) {
      const text = `${name} ${n}`;
      const w = tw(text, 30) + 56;
      lg += `<rect x="${f1(x)}" y="226" width="${f1(w)}" height="60" rx="18" fill="#fff"/><rect x="${f1(x)}" y="226" width="10" height="60" rx="5" fill="${colr}"/><text x="${f1(x + 30)}" y="267" ${FONT} font-weight="800" font-size="30" fill="${colr === '#7b8494' ? '#4a5263' : colr}">${text}</text>`;
      x += w + 16;
    }
    svg += `<g opacity="${f1(la)}">${lg}</g>`;
  }
  // rule callout on the dishes-only table
  const ra = clamp((lt - 2.08) / 0.25) * (1 - out);
  const uIdx = pick.findIndex((tb) => tb.dishesOnly);
  if (ra > 0 && uIdx >= 0) {
    const col = uIdx < 5 ? uIdx : uIdx - 5, row = uIdx < 5 ? 0 : 1;
    const ux = gx0 + GW / 2 + col * (GW + GAP), uy = gyRows[row];
    const ring = clamp((lt - 2.08) / 0.5);
    if (ring < 1) svg += `<rect x="${f1(ux - 125 - 22 * ring)}" y="${f1(uy - 86 - 22 * ring)}" width="${f1(250 + 44 * ring)}" height="${f1(172 + 44 * ring)}" rx="30" fill="none" stroke="#7b8494" stroke-width="5" opacity="${f1(1 - ring)}"/>`;
    const bx = 1180, by = 214;
    svg += `<g opacity="${f1(ra)}" transform="translate(0,${f1((1 - ra) * 10)})"><path d="M${f1(ux)} ${f1(uy - 92)} V${by + 92}" stroke="#7b8494" stroke-width="4" stroke-dasharray="8 7"/><rect x="${bx}" y="${by}" width="560" height="92" rx="18" fill="#fff"/><rect x="${bx}" y="${by}" width="10" height="92" rx="5" fill="#7b8494"/>` +
      `<text x="${bx + 30}" y="${by + 40}" ${FONT} font-weight="800" font-size="30" fill="#1b2333">그릇·컵만 남은 자리</text><text x="${bx + 30}" y="${by + 76}" ${FONT} font-weight="700" font-size="24" fill="#4a5263">빈자리로 세지 않아요</text></g>`;
  }
  return { svg, flips, vf, out };
}

if (typeof module !== 'undefined') module.exports = { MG, mgQueue, mgTables, REAL_RECT };
