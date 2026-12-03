// FLOWEAT V5 — student characters. Flat shapes, no outlines, one shadow plane per form,
// big round head, bean body, thick rounded limbs. Eyes: white + pupil (gaze carries the acting).
/* exported V5C, kid, E5, clamp5, lerp5, prog5, pal */
const clamp5 = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp5 = (a, b, k) => a + (b - a) * k;
const E5 = {
  lin: (x) => x,
  out: (x) => 1 - Math.pow(1 - x, 3),
  in: (x) => x * x * x,
  inOut: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  snap: (x) => 1 - Math.pow(1 - x, 5),
  back: (x) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
  expo: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
};
const prog5 = (t, t0, t1, e = E5.inOut) => e(clamp5((t - t0) / (t1 - t0)));
const f2 = (v) => Math.round(v * 100) / 100;

const V5C = {
  blue: '#2448db', blueDeep: '#1a34a8', blueSoft: '#dfe6ff', ink: '#141b2d', ink2: '#3b4459', paper: '#f6f3ec', paper2: '#ece7dc',
  amber: '#ffb627', coral: '#ff6a4d', mint: '#22c19a', lilac: '#b8a6ff', white: '#ffffff',
  skin: ['#f5cfb0', '#e7b893', '#d49d78', '#f0c4a2', '#c98b66'],
  hair: ['#1c1a24', '#3a2a22', '#5b3a28', '#22202c', '#2d2430'],
};

function shadeHex(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(clamp5(v * k, 0, 255)));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** palettes for the crowd: limited, harmonised with the brand (Headspace: few colours, no repeats side by side) */
const pal = (i) => {
  const tops = ['#7f9cf5', '#ffcf6e', '#ff9a85', '#8fdcc3', '#c9bcff', '#f4efe6', '#5b6b8a', '#ffd9c9'];
  const bottoms = ['#2f3650', '#465071', '#5a4a40', '#30303a'];
  const hairs = ['bob', 'short', 'pony', 'bun', 'buzz', 'long', 'short', 'bob'];
  return { skin: V5C.skin[(i * 7 + 3) % 5], hair: V5C.hair[(i * 3 + 1) % 5], style: hairs[(i * 5 + 2) % hairs.length], top: tops[(i * 3 + i % 2) % tops.length], bottom: bottoms[(i * 5) % bottoms.length], shoe: '#1c1f2b', bag: i % 4 === 1 };
};

/**
 * pose: x,y (feet), s, flip, turn(-1..1 head/face offset), gaze [gx,gy] (-1..1), blink 0..1, mouth: smile|grin|open|o|flat|wow,
 * arms: {l,r}: [shoulderDeg, elbowDeg] (0 = straight down, positive = forward/up), run: phase|null, hop: px, lean: deg,
 * back: show from behind, detail: 0 (far crowd) | 1 (full), prop: phone|tray|null, brow: -1..1
 */
function kid(sp, p) {
  const s = p.s ?? 1, turn = p.turn ?? 0, run = p.run;
  const running = run !== null && run !== undefined;
  const ph = running ? run * Math.PI * 2 : 0;
  const bob = running ? -Math.abs(Math.sin(ph)) * 10 : 0;
  const hop = -(p.hop ?? 0);
  const out = [];
  out.push(`<g transform="translate(${f2(p.x)},${f2(p.y)}) scale(${p.flip ? -s : s},${s})">`);
  if (!p.noShadow) out.push(`<ellipse cx="0" cy="2" rx="${54 - (p.hop ?? 0) * 0.15}" ry="10" fill="#0b1020" opacity="${0.12}"/>`);
  out.push(`<g transform="translate(0,${f2(bob + hop)}) rotate(${f2(p.lean ?? 0)} 0 -70)">`);
  // legs
  const legSwing = running ? Math.sin(ph) * 34 : (p.legs ?? 0);
  for (const [side, a] of [[-1, legSwing], [1, -legSwing]]) {
    const hx = side * 17, hy = -64;
    const r = (a * Math.PI) / 180;
    const kx = hx + Math.sin(r) * 34, ky = hy + Math.cos(r) * 34;
    const lift = running ? Math.max(0, Math.sin(ph + (side > 0 ? Math.PI : 0))) * 16 : 0;
    const fx = kx + Math.sin(r * 0.5) * 30, fy = Math.min(-6, ky + 30 - lift);
    out.push(`<path d="M${hx} ${hy} L${f2(kx)} ${f2(ky)} L${f2(fx)} ${f2(fy)}" stroke="${sp.bottom}" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`);
    out.push(`<ellipse cx="${f2(fx + 6)}" cy="${f2(fy + 4)}" rx="18" ry="10" fill="${sp.shoe}"/>`);
  }
  // bag behind
  if (sp.bag) out.push(`<rect x="${-62 - turn * 8}" y="-170" width="44" height="84" rx="18" fill="${shadeHex(sp.top, 0.62)}"/>`);
  // body: bean
  const top = sp.top, topSh = shadeHex(sp.top, 0.84);
  out.push(`<path d="M-56 -150 Q-60 -205 0 -208 Q60 -205 56 -150 L52 -84 Q50 -56 0 -56 Q-50 -56 -52 -84 Z" fill="${top}"/>`);
  out.push(`<path d="M${f2(14 - turn * 10)} -206 Q60 -205 56 -150 L52 -84 Q50 -56 0 -56 Q${f2(30 - turn * 10)} -90 ${f2(14 - turn * 10)} -206Z" fill="${topSh}"/>`);
  if (sp.hood) out.push(`<path d="M-40 -206 Q0 -184 40 -206 Q22 -176 0 -174 Q-22 -176 -40 -206Z" fill="${shadeHex(sp.top, 1.22)}"/><path d="M-12 -178 L-14 -146 M12 -178 L14 -146" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/><rect x="-30" y="-118" width="60" height="26" rx="10" fill="${shadeHex(sp.top, 0.9)}"/>`);
  else if (!p.back && (p.detail ?? 1) >= 0.5) out.push(`<path d="M-26 -206 L0 -186 L26 -206" stroke="${shadeHex(sp.top, 0.78)}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`);
  // arms (two segments, round caps)
  const arm = (side, def) => {
    const v = (p.arms && p.arms[side < 0 ? 'l' : 'r']) || def;
    const sx = side * 50, sy = -186;
    const a1 = ((v[0] ?? 10) * Math.PI) / 180, a2 = (((v[0] ?? 10) + (v[1] ?? 20)) * Math.PI) / 180;
    const ex = sx + side * Math.sin(a1) * 8 + Math.sin(a1) * 0 + side * 6, ey = sy + Math.cos(a1) * 46;
    const ex2 = sx + side * 10 + (side < 0 ? -1 : 1) * 0 - Math.sin(a1) * 46 * (side < 0 ? 1 : 1) * 0;
    void ex; void ex2;
    // forward = toward +x when not flipped; simple planar arm
    const X1 = sx + Math.sin(a1) * 46, Y1 = sy + Math.cos(a1) * 46;
    const X2 = X1 + Math.sin(a2) * 42, Y2 = Y1 + Math.cos(a2) * 42;
    out.push(`<path d="M${sx} ${sy} L${f2(X1)} ${f2(Y1)} L${f2(X2)} ${f2(Y2)}" stroke="${side > 0 ? topSh : top}" stroke-width="24" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`);
    out.push(`<circle cx="${f2(X2)}" cy="${f2(Y2)}" r="13" fill="${sp.skin}"/>`);
    return [X2, Y2];
  };
  const runArm = running ? Math.sin(ph) * 50 : 0;
  const hl = arm(-1, [-12 + runArm, 30]);
  const hr = arm(1, [12 - runArm, 30]);
  if (p.prop === 'phone') {
    out.push(`<g transform="translate(${f2(hr[0] - 4)},${f2(hr[1] - 26)}) rotate(-6)"><rect x="-17" y="-28" width="34" height="58" rx="8" fill="${V5C.ink}"/><rect x="-13" y="-23" width="26" height="46" rx="5" fill="${p.phoneGlow || '#cfe0ff'}"/></g>`);
  }
  if (p.prop === 'tray') {
    out.push(`<g transform="translate(${f2((hl[0] + hr[0]) / 2)},${f2(Math.min(hl[1], hr[1]) - 6)})"><rect x="-74" y="-12" width="148" height="20" rx="8" fill="#9aa3b5"/><ellipse cx="-34" cy="-16" rx="24" ry="9" fill="#fff"/><ellipse cx="-34" cy="-19" rx="15" ry="5" fill="${V5C.coral}"/><ellipse cx="30" cy="-16" rx="22" ry="9" fill="#fff"/><ellipse cx="30" cy="-19" rx="13" ry="5" fill="${V5C.amber}"/></g>`);
  }
  // neck + head
  const hx = turn * 10, hy = -262;
  out.push(`<rect x="-14" y="-216" width="28" height="22" rx="8" fill="${shadeHex(sp.skin, 0.9)}"/>`);
  // back hair
  if (sp.style === 'long') out.push(`<rect x="${f2(hx - 58)}" y="${hy - 30}" width="116" height="104" rx="44" fill="${sp.hair}"/>`);
  if (sp.style === 'pony') out.push(`<ellipse cx="${f2(hx - 60 - turn * 10)}" cy="${hy + 8}" rx="18" ry="34" fill="${sp.hair}" transform="rotate(${f2(-18 - turn * 20)} ${f2(hx - 60)} ${hy})"/>`);
  if (sp.style === 'bun') out.push(`<circle cx="${f2(hx - turn * 6)}" cy="${hy - 66}" r="22" fill="${sp.hair}"/>`);
  out.push(`<circle cx="${f2(hx)}" cy="${hy}" r="60" fill="${sp.skin}"/>`);
  if (!p.back) {
    const a0 = -1.25, a1 = 1.25, R = 60;
    const x0 = hx + R * Math.cos(a0), y0 = hy + R * Math.sin(a0), x1 = hx + R * Math.cos(a1), y1 = hy + R * Math.sin(a1);
    const inner = clamp5(26 - turn * 16, 6, 40);
    out.push(`<path d="M${f2(x0)} ${f2(y0)} A${R} ${R} 0 0 1 ${f2(x1)} ${f2(y1)} A${f2(inner)} ${f2((y1 - y0) / 2)} 0 0 0 ${f2(x0)} ${f2(y0)}Z" fill="${shadeHex(sp.skin, 0.92)}"/>`);
  }
  // hair cap
  if (p.back) out.push(`<circle cx="${f2(hx)}" cy="${hy}" r="61" fill="${sp.hair}"/>`);
  else {
    const fr = {
      bob: 'M-64 12 Q-70 -72 0 -70 Q70 -72 64 12 Q60 -14 50 -24 Q30 -10 6 -26 Q-20 -10 -44 -24 Q-58 -12 -64 12Z',
      short: 'M-62 -6 Q-64 -74 4 -70 Q66 -70 62 -10 Q54 -30 40 -34 Q22 -18 4 -34 Q-16 -20 -36 -34 Q-52 -26 -62 -6Z',
      pony: 'M-62 0 Q-64 -72 0 -70 Q64 -72 62 0 Q52 -26 30 -30 Q8 -18 -10 -32 Q-36 -22 -62 0Z',
      bun: 'M-62 0 Q-64 -70 0 -68 Q64 -70 62 0 Q46 -30 0 -32 Q-46 -30 -62 0Z',
      buzz: 'M-60 -18 Q-54 -68 0 -68 Q54 -68 60 -18 Q30 -40 0 -40 Q-30 -40 -60 -18Z',
      long: 'M-64 20 Q-70 -74 0 -70 Q70 -74 64 20 Q60 -12 44 -26 Q20 -14 0 -30 Q-24 -14 -48 -26 Q-60 -10 -64 20Z',
    }[sp.style] || '';
    out.push(`<path d="${fr}" transform="translate(${f2(hx + turn * 6)},${hy})" fill="${sp.hair}"/>`);
  }
  if (!p.back) {
    // face
    const fx = hx + turn * 26, fy = hy + 10;
    const det = p.detail ?? 1;
    const bl = clamp5(p.blink ?? 0);
    const [gx, gy] = p.gaze || [turn, 0];
    for (const side of [-1, 1]) {
      const ex = fx + side * 23, ey = fy - 6;
      if (det < 0.5) {
        out.push(`<ellipse cx="${f2(ex + gx * 3)}" cy="${f2(ey + gy * 2)}" rx="5.5" ry="${f2(7 * (1 - bl) + 1)}" fill="${V5C.ink}"/>`);
      } else if (p.happy) {
        out.push(`<path d="M${f2(ex - 11)} ${f2(ey + 2)} Q${f2(ex)} ${f2(ey - 12)} ${f2(ex + 11)} ${f2(ey + 2)}" stroke="${V5C.ink}" stroke-width="5.5" stroke-linecap="round" fill="none"/>`);
      } else {
        const ry = 15 * (1 - bl) + 1.2;
        out.push(`<ellipse cx="${f2(ex)}" cy="${f2(ey)}" rx="13" ry="${f2(ry)}" fill="#fff"/>`);
        if (bl < 0.7) out.push(`<circle cx="${f2(ex + gx * 5.5)}" cy="${f2(ey + gy * 6)}" r="${f2(7.5 * (1 - bl * 0.4))}" fill="${V5C.ink}"/><circle cx="${f2(ex + gx * 5.5 + 2.5)}" cy="${f2(ey + gy * 6 - 3)}" r="2.2" fill="#fff"/>`);
      }
      if (p.brow !== undefined) out.push(`<path d="M${f2(ex - 10)} ${f2(ey - 22 - p.brow * 3 * side)} L${f2(ex + 10)} ${f2(ey - 22 + p.brow * 3 * side)}" stroke="${sp.hair}" stroke-width="5" stroke-linecap="round"/>`);
    }
    out.push(`<ellipse cx="${f2(fx - 36)}" cy="${f2(fy + 14)}" rx="10" ry="6" fill="#ff8f8f" opacity=".35"/><ellipse cx="${f2(fx + 36)}" cy="${f2(fy + 14)}" rx="10" ry="6" fill="#ff8f8f" opacity=".35"/>`);
    const m = p.mouth || 'smile', my = fy + 24, mx = fx;
    const M = {
      smile: `<path d="M${f2(mx - 10)} ${f2(my - 2)} Q${f2(mx)} ${f2(my + 8)} ${f2(mx + 10)} ${f2(my - 2)}" stroke="${V5C.ink}" stroke-width="5" stroke-linecap="round" fill="none"/>`,
      grin: `<path d="M${f2(mx - 14)} ${f2(my - 4)} Q${f2(mx)} ${f2(my - 6)} ${f2(mx + 14)} ${f2(my - 4)} Q${f2(mx)} ${f2(my + 16)} ${f2(mx - 14)} ${f2(my - 4)}Z" fill="${V5C.ink}"/><path d="M${f2(mx - 7)} ${f2(my + 5)} Q${f2(mx)} ${f2(my + 11)} ${f2(mx + 7)} ${f2(my + 5)}" fill="#ff7a7a"/>`,
      open: `<ellipse cx="${f2(mx)}" cy="${f2(my + 2)}" rx="9" ry="11" fill="${V5C.ink}"/>`,
      o: `<ellipse cx="${f2(mx)}" cy="${f2(my + 1)}" rx="6" ry="7" fill="${V5C.ink}"/>`,
      flat: `<path d="M${f2(mx - 8)} ${f2(my)} L${f2(mx + 8)} ${f2(my)}" stroke="${V5C.ink}" stroke-width="5" stroke-linecap="round"/>`,
      hmm: `<path d="M${f2(mx - 9)} ${f2(my + 2)} Q${f2(mx - 2)} ${f2(my - 4)} ${f2(mx + 9)} ${f2(my)}" stroke="${V5C.ink}" stroke-width="5" stroke-linecap="round" fill="none"/>`,
    };
    out.push(M[m] || M.smile);
  }
  out.push('</g></g>');
  return out.join('');
}

const HERO5 = { skin: '#f3c9a6', hair: '#1c1a24', style: 'short', top: '#2448db', bottom: '#1d2440', shoe: '#ffffff', hood: true };
const FRIEND5 = { skin: '#e9b892', hair: '#3a2a22', style: 'pony', top: '#ffb627', bottom: '#33303d', shoe: '#ffffff' };
if (typeof module !== 'undefined') module.exports = { kid, V5C, HERO5, FRIEND5, pal, E5 };
