// FLOWEAT animated film — drawing helpers and the shared character rig.
// Every frame is a pure function of time t (seconds), so rendering is deterministic.

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const E = {
  lin: (x) => x,
  inOut: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  out: (x) => 1 - Math.pow(1 - x, 3),
  in: (x) => x * x * x,
  snap: (x) => 1 - Math.pow(1 - x, 4),
  quick: (x) => (x < 0.3 ? 0.5 * Math.pow(x / 0.3, 2) : 1 - 0.5 * Math.pow(1 - (x - 0.3) / 0.7, 4)),
  // soft overshoot used for "settle" after a stop
  back: (x) => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
};
/** progress of t inside [t0,t1] with easing */
const prog = (t, t0, t1, ease = E.inOut) => ease(clamp((t - t0) / (t1 - t0)));
/** keyframe interpolation: keys = [[t, value], ...], values numbers or arrays */
function keys(t, ks, ease = E.inOut) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i][0]) {
      const [t0, v0] = ks[i - 1];
      const [t1, v1] = ks[i];
      const k = ease(clamp((t - t0) / (t1 - t0)));
      return Array.isArray(v0) ? v0.map((v, j) => lerp(v, v1[j], k)) : lerp(v0, v1, k);
    }
  }
  return ks[ks.length - 1][1];
}
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917)), ((s ^= s >>> 16) >>> 0) / 4294967296);
}
const f1 = (n) => Math.round(n * 10) / 10;
function shade(hex, k = 0.88) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k), g = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
const SW = 3.2; // one stroke width for every facial line

// ---------------------------------------------------------------- palette (FLOWEAT brand + calm crowd tones)
const C = {
  blue: '#2448db', blueInk: '#1d3bb8', blueSoft: '#e8eefc', blueMid: '#9db3f2',
  ink: '#1b2333', ink2: '#4a5263', ink3: '#8a919c', line: '#dfe3ea',
  free: '#11845b', freeSoft: '#e3f4ec', warn: '#e8542f', amber: '#f2b33d',
  skin: ['#f6d2b8', '#eac2a2', '#d9a781', '#f1c9a9', '#e6b893'],
  hair: ['#2a2330', '#3a2c26', '#1f1d24', '#5a3b2b', '#2f2a2a'],
  crowdTop: ['#c6d4ee', '#cfe1c9', '#efdcc2', '#d9dde4', '#e6d3df', '#cfe3e6'],
  crowdBottom: ['#4f5a6b', '#6b7180', '#7d6f62'],
};

// ---------------------------------------------------------------- character rig
// Shape rules (applied to everyone): big rounded head (~1/3 of height), pill torso, thick rounded limbs,
// tiny dot eyes, one-stroke mouth, no outlines, flat fills. Motion rules: anticipation before a move,
// a short settle after a stop, blinks, head leads the body when looking.
function ik2(sx, sy, tx, ty, L1, L2, bendSign) {
  let dx = tx - sx, dy = ty - sy;
  let d = Math.hypot(dx, dy);
  const maxd = L1 + L2 - 0.5;
  if (d > maxd) { dx *= maxd / d; dy *= maxd / d; d = maxd; }
  const a = Math.atan2(dy, dx);
  const cosB = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const b = Math.acos(cosB) * bendSign;
  const ex = sx + L1 * Math.cos(a + b), ey = sy + L1 * Math.sin(a + b);
  return [ex, ey, sx + dx, sy + dy];
}

/**
 * spec: {skin, hair, hairStyle, top, bottom, shoe, bag, accent, height}
 * pose: {x, y, s, walk (phase|null), turn (-1..1), expr, blink (0..1 closed), lean (deg),
 *        arms: {l:[x,y]|mode, r:[x,y]|mode}, seated, prop: 'phone'|'tray'|'trayEmpty'|null, bob, look (eye y offset)}
 */
function charSVG(spec, p) {
  const s = p.s ?? 1;
  const turn = p.turn ?? 0;
  const ph = p.walk;
  const walking = ph !== null && ph !== undefined;
  const sw = walking ? Math.sin(ph * TAU) : 0;
  const bob = (walking ? -Math.abs(Math.cos(ph * TAU)) * 4 : 0) + (p.bob ?? 0);
  const hipY = (p.seated ? -60 : -80) + bob;
  const out = [];
  out.push(`<g transform="translate(${f1(p.x)},${f1(p.y)}) scale(${(p.flip ? -1 : 1) * s},${s})">`);
  // soft ground shadow
  if (!p.seated && !p.noShadow) out.push(`<ellipse cx="0" cy="2" rx="${30}" ry="6" fill="#000" opacity="0.08"/>`);
  out.push(`<g transform="rotate(${f1(p.lean ?? 0)} 0 ${hipY})">`);
  // legs
  if (!p.seated && !p.noLegs) {
    const la = walking ? sw * 22 : 0;
    for (const [side, ang] of [[-1, la], [1, -la]]) {
      const hx = side * 11;
      const r = (ang * Math.PI) / 180;
      const kx = hx + Math.sin(r) * 40, ky = hipY + Math.cos(r) * 40;
      const lift = walking ? Math.max(0, Math.sin((ph + (side > 0 ? 0.5 : 0)) * TAU)) * 8 : 0;
      const fx = kx + Math.sin(r * 0.6) * 36, fy = Math.min(-4, ky + 36) - lift;
      out.push(`<path d="M${f1(hx)} ${f1(hipY)} L${f1(kx)} ${f1(ky)} L${f1(fx)} ${f1(fy)}" stroke="${spec.bottom}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`);
      out.push(`<ellipse cx="${f1(fx + 4 * (p.flip ? -1 : 1))}" cy="${f1(fy + 3)}" rx="11" ry="6.5" fill="${spec.shoe}"/>`);
    }
  }
  // back hair (ponytail/long)
  const hy = hipY - 105; // head centre
  const hx = turn * 3;
  if (spec.hairStyle === 'pony') out.push(`<ellipse cx="${f1(hx - turn * 34 - 2)}" cy="${f1(hy - 4)}" rx="14" ry="22" fill="${spec.hair}" transform="rotate(${f1(-20 - turn * 30)} ${f1(hx - turn * 34)} ${f1(hy)})"/>`);
  if (spec.hairStyle === 'long') out.push(`<rect x="${f1(hx - 37)}" y="${f1(hy - 20)}" width="74" height="62" rx="26" fill="${spec.hair}"/>`);
  // bag behind body
  if (spec.bag) out.push(`<rect x="${f1(-34 - turn * 6)}" y="${f1(hipY - 62)}" width="68" height="58" rx="18" fill="${spec.bag}"/>`);
  // torso (pill)
  const tTop = hipY - 72;
  out.push(`<rect x="-29" y="${f1(tTop)}" width="58" height="80" rx="26" fill="${spec.top}"/>`);
  out.push(`<path d="M${f1(9 + turn * 4)} ${f1(tTop + 2)} a26 26 0 0 1 20 25 v29 a26 26 0 0 1 -20 25Z" fill="${shade(spec.top)}"/>`);
  if (spec.accent) out.push(`<path d="M-29 ${f1(tTop + 56)} h58 v6 a26 26 0 0 1 -6 14 h-46 a26 26 0 0 1 -6 -14z" fill="${spec.accent}"/>`);
  if (spec.strap) out.push(`<path d="M${f1(-18 + turn * 4)} ${f1(tTop + 4)} L${f1(16 + turn * 4)} ${f1(hipY - 6)}" stroke="${spec.strap}" stroke-width="5" stroke-linecap="round"/>`);
  // head
  out.push(`<rect x="${f1(hx - 7)}" y="${f1(hy + 22)}" width="14" height="16" rx="6" fill="${spec.skin}"/>`);
  out.push(`<ellipse cx="${f1(hx)}" cy="${f1(hy)}" rx="35" ry="37" fill="${spec.skin}"/>`);
  if (!p.back) out.push(`<path d="M${f1(hx)} ${f1(hy - 37)} A35 37 0 0 1 ${f1(hx)} ${f1(hy + 37)} A${f1(clamp(24 - turn * 10, 8, 34))} 37 0 0 0 ${f1(hx)} ${f1(hy - 37)}Z" fill="${shade(spec.skin, 0.93)}"/>`);
  // hair cap
  const hs = spec.hairStyle;
  if (hs === 'short' || hs === 'pony' || hs === 'bun') {
    out.push(`<path d="M${f1(hx - 36)} ${f1(hy + 2)} C${f1(hx - 40)} ${f1(hy - 56)} ${f1(hx + 40)} ${f1(hy - 56)} ${f1(hx + 36)} ${f1(hy + 2)} C${f1(hx + 26)} ${f1(hy - 16)} ${f1(hx - 2 + turn * 14)} ${f1(hy - 22)} ${f1(hx - 36)} ${f1(hy + 2)}Z" fill="${spec.hair}"/>`);
    if (hs === 'bun') out.push(`<circle cx="${f1(hx - turn * 6)}" cy="${f1(hy - 40)}" r="13" fill="${spec.hair}"/>`);
  } else if (hs === 'bob' || hs === 'long') {
    out.push(`<path d="M${f1(hx - 38)} ${f1(hy + 16)} C${f1(hx - 46)} ${f1(hy - 60)} ${f1(hx + 46)} ${f1(hy - 60)} ${f1(hx + 38)} ${f1(hy + 16)} L${f1(hx + 28)} ${f1(hy + 16)} C${f1(hx + 26)} ${f1(hy - 10)} ${f1(hx + turn * 12)} ${f1(hy - 20)} ${f1(hx - 28)} ${f1(hy - 4)} L${f1(hx - 28)} ${f1(hy + 16)}Z" fill="${spec.hair}"/>`);
  } else if (hs === 'cap') {
    out.push(`<path d="M${f1(hx - 36)} ${f1(hy - 4)} C${f1(hx - 36)} ${f1(hy - 54)} ${f1(hx + 36)} ${f1(hy - 54)} ${f1(hx + 36)} ${f1(hy - 4)}Z" fill="${spec.capColor || '#fff'}"/>`);
  } else if (hs === 'buzz') {
    out.push(`<path d="M${f1(hx - 35)} ${f1(hy - 2)} C${f1(hx - 36)} ${f1(hy - 52)} ${f1(hx + 36)} ${f1(hy - 52)} ${f1(hx + 35)} ${f1(hy - 2)} C${f1(hx + 20)} ${f1(hy - 20)} ${f1(hx - 20)} ${f1(hy - 20)} ${f1(hx - 35)} ${f1(hy - 2)}Z" fill="${spec.hair}"/>`);
  }
  // face
  if (!p.back) {
    const fx = hx + turn * 11;
    const ey = hy + 2 + (p.look ?? 0);
    const bl = clamp(1 - (p.blink ?? 0), 0.08, 1);
    const ex = 12;
    const ex0 = p.expr || 'neutral';
    if (ex0 === 'smile' || ex0 === 'happy' || ex0 === 'eat') {
      for (const sx of [-1, 1]) out.push(`<path d="M${f1(fx + sx * ex - 5.5)} ${f1(ey - 1)} Q${f1(fx + sx * ex)} ${f1(ey + 5)} ${f1(fx + sx * ex + 5.5)} ${f1(ey - 1)}" stroke="#1e1b22" stroke-width="${SW}" fill="none" stroke-linecap="round"/>`);
    } else {
      const gx = clamp(p.gaze ?? turn, -1, 1) * 2.6, gy = (p.look ?? 0) > 2 ? 2.4 : 0;
      const pr = ex0 === 'surprise' ? 2.8 : 3.4;
      for (const sx of [-1, 1]) out.push(`<ellipse cx="${f1(fx + sx * ex)}" cy="${f1(ey)}" rx="6.4" ry="${f1(7 * bl)}" fill="#fff"/>` + (bl > 0.3 ? `<circle cx="${f1(fx + sx * ex + gx)}" cy="${f1(ey + gy)}" r="${pr}" fill="#1e1b22"/>` : `<path d="M${f1(fx + sx * ex - 5)} ${f1(ey)} H${f1(fx + sx * ex + 5)}" stroke="#1e1b22" stroke-width="${SW}" stroke-linecap="round"/>`));
    }
    out.push(`<circle cx="${f1(fx - 21)}" cy="${f1(hy + 14)}" r="5.5" fill="#f19a8f" opacity="0.35"/><circle cx="${f1(fx + 21)}" cy="${f1(hy + 14)}" r="5.5" fill="#f19a8f" opacity="0.35"/>`);
    const ex2 = p.expr || 'neutral';
    const by = hy - 11 + (p.look ?? 0) * 0.5;
    if (!p.noBrows) {
      if (ex2 === 'worry') out.push(`<path d="M${f1(fx - 18)} ${f1(by + 1)} L${f1(fx - 7)} ${f1(by - 3)} M${f1(fx + 18)} ${f1(by + 1)} L${f1(fx + 7)} ${f1(by - 3)}" stroke="#2a2330" stroke-width="${SW}" stroke-linecap="round"/>`);
      else if (ex2 === 'surprise' || ex2 === 'happy') out.push(`<path d="M${f1(fx - 18)} ${f1(by - 2)} Q${f1(fx - 12)} ${f1(by - 7)} ${f1(fx - 6)} ${f1(by - 2)} M${f1(fx + 6)} ${f1(by - 2)} Q${f1(fx + 12)} ${f1(by - 7)} ${f1(fx + 18)} ${f1(by - 2)}" stroke="#2a2330" stroke-width="${SW}" fill="none" stroke-linecap="round"/>`);
      else if (ex2 === 'think') out.push(`<path d="M${f1(fx - 18)} ${f1(by - 1)} L${f1(fx - 6)} ${f1(by - 1)} M${f1(fx + 6)} ${f1(by - 4)} L${f1(fx + 18)} ${f1(by - 1)}" stroke="#2a2330" stroke-width="${SW}" stroke-linecap="round"/>`);
    }
    const mx = fx, my = hy + 18;
    const m = {
      smile: `<path d="M${f1(mx - 7)} ${f1(my)} Q${f1(mx)} ${f1(my + 6)} ${f1(mx + 7)} ${f1(my)}" stroke="#7a3b35" stroke-width="${SW}" fill="none" stroke-linecap="round"/>`,
      happy: `<path d="M${f1(mx - 9)} ${f1(my - 1)} Q${f1(mx)} ${f1(my + 11)} ${f1(mx + 9)} ${f1(my - 1)}Z" fill="#7a3b35"/>`,
      neutral: `<path d="M${f1(mx - 5)} ${f1(my + 1)} L${f1(mx + 5)} ${f1(my + 1)}" stroke="#7a3b35" stroke-width="${SW}" stroke-linecap="round"/>`,
      worry: `<path d="M${f1(mx - 7)} ${f1(my + 3)} Q${f1(mx)} ${f1(my - 3)} ${f1(mx + 7)} ${f1(my + 3)}" stroke="#7a3b35" stroke-width="${SW}" fill="none" stroke-linecap="round"/>`,
      think: `<path d="M${f1(mx - 6)} ${f1(my + 2)} Q${f1(mx + 2)} ${f1(my - 1)} ${f1(mx + 7)} ${f1(my + 1)}" stroke="#7a3b35" stroke-width="${SW}" fill="none" stroke-linecap="round"/>`,
      surprise: `<ellipse cx="${f1(mx)}" cy="${f1(my + 1)}" rx="3.6" ry="4.6" fill="#7a3b35"/>`,
      eat: `<ellipse cx="${f1(mx)}" cy="${f1(my + 1)}" rx="5" ry="${f1(2 + 2 * Math.abs(Math.sin((p.chew ?? 0) * TAU)))}" fill="#7a3b35"/>`,
    }[ex2] || '';
    out.push(m);
  }
  // arms (two-bone IK; hand targets in body space)
  const shY = tTop + 14;
  const armTarget = (side, a) => {
    if (Array.isArray(a)) return a;
    const swing = walking ? -side * 0 + sw * 14 * (side > 0 ? 1 : -1) : 0;
    switch (a) {
      case 'phone': return side > 0 ? [8, tTop + 36] : [-6, tTop + 44];
      case 'phoneLow': return side > 0 ? [10, tTop + 30] : [side * 32, hipY - 8];
      case 'tray': return [side * 22, tTop + 40];
      case 'watch': return side < 0 ? [-2, tTop + 10] : [side * 32, hipY - 8];
      case 'shrug': return [side * 46, tTop + 4];
      case 'hip': return [side * 36, hipY - 18];
      case 'point': return side > 0 ? [64, tTop - 6] : [side * 32, hipY - 8];
      default: return [side * 32 + swing, hipY - 8 + Math.abs(swing) * 0.1];
    }
  };
  const drawArm = (side) => {
    const a = (p.arms && p.arms[side < 0 ? 'l' : 'r']) || 'down';
    const [tx, ty] = armTarget(side, a);
    const sx = side * 23;
    const [ex, ey, hx2, hy2] = ik2(sx, shY, tx, ty, 32, 31, side > 0 ? -1 : 1);
    out.push(`<path d="M${f1(sx)} ${f1(shY)} L${f1(ex)} ${f1(ey)} L${f1(hx2)} ${f1(hy2)}" stroke="${spec.sleeve || spec.top}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`);
    out.push(`<circle cx="${f1(hx2)}" cy="${f1(hy2)}" r="8" fill="${spec.skin}"/>`);
    return [hx2, hy2];
  };
  // tray drawn between arms so hands sit on it
  if (p.prop === 'tray' || p.prop === 'trayEmpty') {
    const ty = tTop + 36;
    out.push(`<rect x="-46" y="${f1(ty)}" width="92" height="10" rx="4" fill="#9aa4b2"/>`);
    if (p.prop === 'tray') out.push(`<ellipse cx="-18" cy="${f1(ty - 4)}" rx="16" ry="9" fill="#fff"/><ellipse cx="-18" cy="${f1(ty - 7)}" rx="11" ry="5" fill="#e9a35b"/><ellipse cx="19" cy="${f1(ty - 3)}" rx="13" ry="7" fill="#fff"/><ellipse cx="19" cy="${f1(ty - 5)}" rx="8" ry="3.5" fill="#d9583f"/>`);
  }
  drawArm(-1);
  const [rx, ry] = drawArm(1);
  if (p.prop === 'phone') {
    out.push(`<g transform="translate(${f1(rx - 2)},${f1(ry - 14)}) rotate(${f1(p.phoneRot ?? -8)})"><rect x="-10" y="-17" width="20" height="34" rx="5" fill="#1e2433"/><rect x="-8" y="-14.5" width="16" height="29" rx="3" fill="${p.phoneGlow || '#cfe0ff'}"/></g>`);
  }
  out.push('</g></g>');
  return out.join('');
}

function blinkAt(t, seed) {
  const period = 3.1 + (seed % 7) * 0.37;
  const ph = (t + seed * 0.71) % period;
  return ph < 0.13 ? Math.sin((ph / 0.13) * Math.PI) : 0;
}

function makeCrowdSpec(r, i) {
  const pick = (a) => a[Math.floor(r() * a.length)];
  const styles = ['short', 'bob', 'pony', 'buzz', 'long', 'bun', 'short', 'bob'];
  return {
    skin: pick(C.skin), hair: pick(C.hair), hairStyle: pick(styles), top: pick(C.crowdTop), bottom: pick(C.crowdBottom),
    shoe: '#3b3f4a', bag: r() < 0.25 ? '#8c93a0' : null, seed: i * 13 + 7,
  };
}

// protagonist and friend — same shape rules, brand colours so they read inside a crowd
const HERO = { skin: '#f3cfb3', hair: '#1f1d24', hairStyle: 'short', top: '#2448db', sleeve: '#2448db', accent: '#1d3bb8', bottom: '#2c3550', shoe: '#f4f4f6', strap: '#14205a', seed: 3 };
const FRIEND = { skin: '#eec3a3', hair: '#3a2c26', hairStyle: 'bob', top: '#f2b33d', sleeve: '#f2b33d', bottom: '#4b5568', shoe: '#2f3340', seed: 11 };

if (typeof module !== 'undefined') module.exports = { shade, SW, clamp, lerp, E, prog, keys, rng, charSVG, blinkAt, makeCrowdSpec, HERO, FRIEND, C, TAU, f1 };
