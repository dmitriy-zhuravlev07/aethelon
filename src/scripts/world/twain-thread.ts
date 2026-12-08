import { reduced, mulberry32, clamp, lerp } from '../core';
import { rgba, mix, smooth, newCanvas, glow, makeBloom, vignette as vignetteOf, makeMotes, drawMotes as motes, layer, mount, type RGB, type C2, type Par, type Mote, type MoteLook, type Render } from './canvas-kit';

/**
 * Living pictures for the "How the thread works" bento. Every cell is one canvas drawn in layers: a twilight
 * backdrop with a little parallax, dark figures with a rim of light, Totems made of pale light and mist, and
 * additive glow on top.
 *
 * Totems are drawn as spectral doubles: the silhouette becomes a soft halo, a translucent body mottled by drifting
 * mist, and a brighter core, so they glow from within and dissolve at the edges. People are dark silhouettes, lit
 * along one side by whatever light is near them.
 */

const TAU = Math.PI * 2;
const SPECTRE: RGB = [196, 214, 244];
const CORE: RGB = [236, 244, 255];
const WARM: RGB = [248, 232, 204];
const CANDLE: RGB = [240, 196, 120];
const SILVER: RGB = [200, 210, 228];
const ICE: RGB = [190, 214, 250];
const WOUND: RGB = [214, 70, 48];

const approach = (v: number, to: number, rate: number, dt: number) => to + (v - to) * Math.exp(-rate * dt);
/* ---------- glow, motes and mounting: canvas-kit, in Twain's own measure ---------- */
const bloom = makeBloom(0.06, 0.18, 0.4);
const vignette = (ctx: C2, W: number, H: number, a = 0.7, col = '4,5,10') => vignetteOf(ctx, W, H, a, col, 0.48, 0.3);
/* motes: slow dust at several depths */
const MOTES: MoteLook = { px: 3, pz: 14, py: 2, pyz: 7, far: 0.78, farR: [5, 8], farA: 0.14, nearR: [1.8, 4], nearA: [0.7, 0.5] };
const drawMotes = (ctx: C2, ms: Mote[], W: number, H: number, t: number, dt: number, P: Par, vy = -1, speed = 1, alpha = 1) =>
  motes(ctx, ms, W, H, t, dt, P, MOTES, { vy, speed, alpha });

/* =====================================================================
   Figures and spectres
   ===================================================================== */
type Paint = (c: C2) => void;
const POOL = { m: newCanvas(), e: newCanvas(), t: newCanvas() };
let mistPattern: CanvasPattern | null = null;
/** Soft holes of mist that drift through a spectre's body. */
const MIST = (() => {
  const c = newCanvas(200, 200);
  const g = c.getContext('2d')!;
  const r = mulberry32(5);
  for (let i = 0; i < 80; i++) {
    const x = r() * 200;
    const y = r() * 200;
    const rad = 8 + r() * 26;
    const a = 0.35 + r() * 0.55;
    // each blob is repeated across the edges, so the pattern tiles without seams
    for (const dx of [-200, 0, 200]) {
      for (const dy of [-200, 0, 200]) {
        const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad);
        gr.addColorStop(0, `rgba(0,0,0,${a})`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2);
      }
    }
  }
  return c;
})();

type Box = [number, number, number, number]; // x, y, w, h in css px
/** Paint a silhouette as a white mask into the pool; returns the drawn size in device px. */
function maskOf(dpr: number, b: Box, paint: Paint) {
  const pad = 18;
  const w = Math.ceil((b[2] + pad * 2) * dpr);
  const h = Math.ceil((b[3] + pad * 2) * dpr);
  for (const c of [POOL.m, POOL.e, POOL.t]) {
    if (c.width < w || c.height < h) {
      c.width = Math.max(c.width, w);
      c.height = Math.max(c.height, h);
      if (c === POOL.t) mistPattern = null;
    }
  }
  const m = POOL.m.getContext('2d')!;
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.globalCompositeOperation = 'source-over';
  m.clearRect(0, 0, POOL.m.width, POOL.m.height);
  m.setTransform(dpr, 0, 0, dpr, (pad - b[0]) * dpr, (pad - b[1]) * dpr);
  m.fillStyle = m.strokeStyle = '#fff';
  m.lineCap = 'round';
  m.lineJoin = 'round';
  paint(m);
  return { w, h, X: b[0] - pad, Y: b[1] - pad, CW: w / dpr, CH: h / dpr };
}
const put = (ctx: C2, cv: HTMLCanvasElement, q: ReturnType<typeof maskOf>) => ctx.drawImage(cv, 0, 0, q.w, q.h, q.X, q.Y, q.CW, q.CH);
const OFF = 3000;
/** A soft halo around the mask: its shadow, drawn far off to one side so only the shadow lands. */
function halo(ctx: C2, dpr: number, q: ReturnType<typeof maskOf>, src: HTMLCanvasElement, col: RGB, a: number, blur: number) {
  if (a <= 0.004) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.shadowColor = rgba(col, a);
  ctx.shadowBlur = blur * dpr;
  ctx.shadowOffsetX = OFF * dpr;
  ctx.drawImage(src, 0, 0, q.w, q.h, q.X - OFF, q.Y, q.CW, q.CH);
  ctx.restore();
}

type SpectreOpts = { col?: RGB; core?: RGB; a: number; t: number; mist?: number; coreAt?: [number, number]; coreR?: number; dark?: boolean };
/** A Totem: halo, a translucent body with mist drifting through it, and a brighter core. */
function spectre(ctx: C2, dpr: number, b: Box, paint: Paint, o: SpectreOpts) {
  if (o.a <= 0.004) return;
  const col = o.col ?? SPECTRE;
  const core = o.core ?? CORE;
  const q = maskOf(dpr, b, paint);
  // halo
  halo(ctx, dpr, q, POOL.m, col, 0.36 * o.a, 12);
  halo(ctx, dpr, q, POOL.m, col, 0.22 * o.a, 34);
  // body, mottled by drifting mist
  const t = POOL.t.getContext('2d')!;
  t.setTransform(1, 0, 0, 1, 0, 0);
  t.globalCompositeOperation = 'source-over';
  t.clearRect(0, 0, POOL.t.width, POOL.t.height);
  t.drawImage(POOL.m, 0, 0);
  t.globalCompositeOperation = 'source-in';
  const gr = t.createLinearGradient(0, 0, 0, q.h);
  gr.addColorStop(0, rgba(mix(col, core, 0.3), 1));
  gr.addColorStop(0.55, rgba(col, 0.8));
  gr.addColorStop(1, rgba(col, 0.3));
  t.fillStyle = gr;
  t.fillRect(0, 0, q.w, q.h);
  const mistA = o.mist ?? 0.7;
  if (mistA > 0) {
    if (!mistPattern) mistPattern = t.createPattern(MIST, 'repeat');
    if (mistPattern) {
      t.globalCompositeOperation = 'destination-out';
      t.globalAlpha = mistA;
      const ox = (o.t * 9 * dpr) % (200 * dpr);
      const oy = (-o.t * 22 * dpr) % (200 * dpr);
      t.save();
      t.translate(ox, oy);
      t.scale(dpr, dpr);
      t.fillStyle = mistPattern;
      t.fillRect(-ox / dpr - 200, -oy / dpr - 200, q.CW + 400, q.CH + 400);
      t.restore();
      t.globalAlpha = 1;
    }
  }
  t.globalCompositeOperation = 'source-over';
  ctx.save();
  if (o.dark) {
    ctx.globalAlpha = o.a * 0.9;
    put(ctx, POOL.t, q);
  } else {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = o.a * 0.3;
    put(ctx, POOL.t, q);
  }
  ctx.restore();
  // core: the mask shaved down, brighter
  const e = POOL.e.getContext('2d')!;
  e.setTransform(1, 0, 0, 1, 0, 0);
  e.globalCompositeOperation = 'source-over';
  e.clearRect(0, 0, POOL.e.width, POOL.e.height);
  e.drawImage(POOL.m, 0, 0);
  e.globalCompositeOperation = 'destination-in';
  const r = clamp(b[3] * 0.06, 2.5, 7) * dpr;
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [0.7, 0.7],
    [-0.7, 0.7],
    [0.7, -0.7],
    [-0.7, -0.7],
  ])
    e.drawImage(POOL.m, dx * r, dy * r);
  e.globalCompositeOperation = 'source-in';
  e.fillStyle = rgba(o.dark ? mix(col, [10, 12, 22], 0.85) : core, 1);
  e.fillRect(0, 0, q.w, q.h);
  e.globalCompositeOperation = 'source-over';
  if (o.dark) {
    ctx.save();
    ctx.globalAlpha = o.a * 0.8;
    put(ctx, POOL.e, q);
    ctx.restore();
  } else {
    // a soft inner light rather than a hard inner shape
    halo(ctx, dpr, q, POOL.e, core, 0.42 * o.a, 9);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = o.a * 0.1;
    put(ctx, POOL.e, q);
    ctx.restore();
  }
  if (o.coreAt && !o.dark) glow(ctx, o.coreAt[0], o.coreAt[1], o.coreR ?? 30, core, 0.24 * o.a, false);
}

type Rim = { dx: number; dy: number; col: RGB; a: number };
/** A dark silhouette, lit along the side each light comes from. */
function rimmed(ctx: C2, dpr: number, b: Box, paint: Paint, fill: string, rims: Rim[]) {
  const q = maskOf(dpr, b, paint);
  const t = POOL.t.getContext('2d')!;
  t.setTransform(1, 0, 0, 1, 0, 0);
  t.globalCompositeOperation = 'source-over';
  t.clearRect(0, 0, POOL.t.width, POOL.t.height);
  t.drawImage(POOL.m, 0, 0);
  t.globalCompositeOperation = 'source-in';
  t.fillStyle = fill;
  t.fillRect(0, 0, q.w, q.h);
  t.globalCompositeOperation = 'source-over';
  put(ctx, POOL.t, q);
  for (const rim of rims) {
    if (rim.a <= 0.01) continue;
    const r = 2.2 * dpr;
    t.globalCompositeOperation = 'source-over';
    t.clearRect(0, 0, POOL.t.width, POOL.t.height);
    t.drawImage(POOL.m, 0, 0);
    t.globalCompositeOperation = 'source-in';
    t.fillStyle = rgba(rim.col, 1);
    t.fillRect(0, 0, q.w, q.h);
    // keep only the edge that faces the light
    t.globalCompositeOperation = 'destination-out';
    t.drawImage(POOL.m, -rim.dx * r, -rim.dy * r);
    t.globalCompositeOperation = 'source-over';
    halo(ctx, dpr, q, POOL.t, rim.col, rim.a * 0.8, 6);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, rim.a);
    put(ctx, POOL.t, q);
    ctx.restore();
  }
}

/* ---------- a person: feet at the origin, facing +x, 100 units tall ---------- */
type Pose = { reach?: number; bow?: number; drop?: number; hem?: number; sword?: number };
const handLocal = (reach: number): [number, number] => [lerp(8.5, 30, reach), lerp(-47, -71, reach)];
function paintPerson(c: C2, x: number, gy: number, h: number, dir: number, p: Pose) {
  const s = h / 100;
  const hem = p.hem ?? 0;
  const drop = p.drop ?? 0;
  c.save();
  c.translate(x, gy);
  c.scale(s * dir, s);
  // long coat below the waist; it folds a little as the body sinks
  c.save();
  c.translate(0, -50 + drop * 0.6);
  c.scale(1, (50 - drop * 0.6) / 50);
  c.translate(0, 50);
  c.beginPath();
  c.moveTo(-6.5, -50);
  c.bezierCurveTo(-9.5, -34, -14 + hem, -15, -17.5 + hem * 1.4, -3.5);
  c.quadraticCurveTo(-1, -0.5 + hem * 0.3, 14.5 + hem * 0.6, -4);
  c.bezierCurveTo(10, -20, 7.6, -36, 6.2, -50);
  c.closePath();
  c.fill();
  c.restore();
  // boots
  c.beginPath();
  c.moveTo(-6, -6);
  c.lineTo(-6.4, 0);
  c.lineTo(-1, 0);
  c.lineTo(-1.4, -6);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(3, -6);
  c.lineTo(3, 0);
  c.lineTo(10.5, 0);
  c.quadraticCurveTo(9.5, -2.2, 7.8, -3);
  c.lineTo(7.8, -6);
  c.closePath();
  c.fill();
  // the upper body bends at the waist
  c.translate(0, -50 + drop);
  c.rotate(p.bow ?? 0);
  c.translate(0, 50);
  c.beginPath();
  c.moveTo(-7.5, -80);
  c.bezierCurveTo(-9.6, -73, -9, -61, -7, -48);
  c.lineTo(6.4, -48);
  c.bezierCurveTo(7.8, -58, 9.6, -66, 8.6, -74);
  c.bezierCurveTo(8, -78.5, 6, -80.6, 2.6, -81.2);
  c.closePath();
  c.fill();
  // a high collar, the head and a knot of hair
  c.beginPath();
  c.moveTo(-3.4, -80);
  c.lineTo(-2, -86.5);
  c.lineTo(5.6, -84.5);
  c.lineTo(5.2, -80);
  c.closePath();
  c.fill();
  c.beginPath();
  c.ellipse(3, -91, 5.1, 6.4, 0.12, 0, TAU);
  c.fill();
  c.beginPath();
  c.arc(-2.3, -94.6, 3.4, 0, TAU);
  c.fill();
  // the near arm
  const r = p.reach ?? 0;
  const [hx, hy] = handLocal(r);
  c.lineWidth = 4.3;
  c.beginPath();
  c.moveTo(3.5, -77);
  c.lineTo(lerp(5.6, 16, r), lerp(-61, -71.5, r));
  c.lineTo(hx, hy);
  c.stroke();
  c.beginPath();
  c.arc(hx, hy, 2.4, 0, TAU);
  c.fill();
  if (p.sword !== undefined) {
    const a = p.sword;
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(hx - Math.cos(a) * 4, hy - Math.sin(a) * 4);
    c.lineTo(hx + Math.cos(a) * 38, hy + Math.sin(a) * 38);
    c.stroke();
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(hx + Math.cos(a) * 2 - Math.sin(a) * 4.5, hy + Math.sin(a) * 2 + Math.cos(a) * 4.5);
    c.lineTo(hx + Math.cos(a) * 2 + Math.sin(a) * 4.5, hy + Math.sin(a) * 2 - Math.cos(a) * 4.5);
    c.stroke();
  }
  c.restore();
}

/* ---------- Totems, local units, standing on y = 0, facing +x ---------- */
/**
 * A grey wolf in profile, about 125 units long: deep chest and a ruff at the throat, a long level muzzle,
 * short upright ears, straight forelegs, angled hocks and a heavy brush carried low.
 * ph: gait phase; amp: 0 standing … 1 trotting; head: 0 level … 1 lowered; tail: sway.
 */
function paintWolf(c: C2, ph: number, amp: number, head: number, tail: number) {
  const bob = -Math.abs(Math.sin(ph)) * 1.8 * amp;
  // forelegs: straight columns with a small pastern
  const fore = (x: number, off: number) => {
    const sw = Math.sin(ph + off) * 0.42 * amp;
    const lift = Math.max(0, Math.cos(ph + off)) * 5 * amp;
    const kx = x + Math.sin(sw) * 11;
    const ky = -11 - lift * 0.6;
    const fx = x + Math.sin(sw) * 20 + lift * 0.5;
    const fy = -lift;
    c.lineWidth = 7.4;
    c.beginPath();
    c.moveTo(x, -27 + bob);
    c.lineTo(kx, ky);
    c.stroke();
    c.lineWidth = 4.8;
    c.beginPath();
    c.moveTo(kx, ky);
    c.lineTo(fx, fy - 1.5);
    c.lineTo(fx + 4.5, fy);
    c.stroke();
  };
  // hind legs: a muscled thigh, then the hock angled back
  const hind = (x: number, off: number) => {
    const sw = Math.sin(ph + off) * 0.42 * amp;
    const lift = Math.max(0, Math.cos(ph + off)) * 5 * amp;
    const hx = x - 7 + Math.sin(sw) * 10;
    const hy = -13 - lift * 0.5;
    const fx = x - 3 + Math.sin(sw) * 20;
    const fy = -lift;
    c.beginPath();
    c.moveTo(x - 9, -36 + bob);
    c.quadraticCurveTo(x + 9, -32 + bob, x + 4, -20 + bob);
    c.lineTo(hx + 3, hy);
    c.lineTo(hx - 3, hy);
    c.closePath();
    c.fill();
    c.lineWidth = 4.8;
    c.beginPath();
    c.moveTo(hx, hy);
    c.lineTo(fx, fy - 1.5);
    c.lineTo(fx + 4.5, fy);
    c.stroke();
  };
  hind(-30, Math.PI * 0.5);
  hind(-38, Math.PI * 1.5);
  fore(24, 0);
  fore(16, Math.PI);
  c.save();
  c.translate(0, bob);
  // body: level back rising a little to the withers, deep chest, belly tucked up
  c.beginPath();
  c.moveTo(-42, -42);
  c.bezierCurveTo(-26, -47, 2, -47, 18, -50);
  c.bezierCurveTo(26, -52, 31, -55, 35, -58);
  c.lineTo(43, -50);
  // the ruff at the throat and chest, in tufts
  c.lineTo(42, -46);
  c.lineTo(44, -43);
  c.lineTo(41, -40);
  c.lineTo(42.5, -36);
  c.lineTo(38.5, -33);
  c.lineTo(38, -28);
  c.bezierCurveTo(34, -22, 28, -20, 22, -20.5);
  c.bezierCurveTo(10, -22, -6, -26, -18, -26);
  c.bezierCurveTo(-28, -26, -36, -26, -42, -30);
  c.bezierCurveTo(-46, -33, -46, -39, -42, -42);
  c.closePath();
  c.fill();
  // the brush: heavy, hanging low, a little away from the hocks
  c.save();
  c.translate(-42, -41);
  c.rotate(tail);
  c.beginPath();
  c.moveTo(0, -2);
  c.bezierCurveTo(-9, 0, -15, 9, -17, 22);
  c.lineTo(-15.5, 27);
  c.lineTo(-12.5, 24);
  c.bezierCurveTo(-9, 14, -5, 8, 3, 5);
  c.closePath();
  c.fill();
  c.restore();
  // head: level with the back, long muzzle, short upright ears
  c.translate(36, -55);
  c.rotate(head * 0.28);
  c.beginPath();
  c.moveTo(-4, -2);
  c.bezierCurveTo(-1, -8, 5, -10, 11, -8.5);
  c.lineTo(24, -4.5);
  c.bezierCurveTo(27, -3.8, 28, -1.2, 26.4, 0.4);
  c.lineTo(22, 1.6);
  c.lineTo(12, 3.2);
  c.bezierCurveTo(8, 6, 2, 7, -2, 6);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(1.5, -7);
  c.lineTo(3.2, -16);
  c.lineTo(8, -8.6);
  c.closePath();
  c.moveTo(-1.5, -5.5);
  c.lineTo(-0.8, -13.5);
  c.lineTo(3.4, -7.5);
  c.closePath();
  c.fill();
  c.restore();
}
const WOLF_WISP: [number, number][] = [
  [-38, -44],
  [-22, -46],
  [-6, -47],
  [10, -48],
  [24, -51],
  [38, -66],
  [46, -64],
  [-56, -30],
  [-58, -18],
];

/** A fox sitting upright, facing +x, about 50 units tall. */
function paintFox(c: C2, breath: number) {
  const b = breath * 0.8;
  c.beginPath();
  c.moveTo(-17, 0);
  c.bezierCurveTo(-23, -12, -17, -28 - b, -5, -32 - b);
  c.bezierCurveTo(1, -34 - b, 5, -38 - b, 7, -42 - b);
  c.lineTo(14, -40 - b);
  c.bezierCurveTo(12.5, -30, 12.5, -16, 14.5, -4);
  c.lineTo(17, 0);
  c.closePath();
  c.fill();
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(11, -22);
  c.lineTo(12, 0);
  c.moveTo(14.5, -20);
  c.lineTo(16.5, 0);
  c.stroke();
  // head
  c.beginPath();
  c.moveTo(4, -42 - b);
  c.lineTo(5.5, -54 - b);
  c.lineTo(9.5, -46.5 - b);
  c.lineTo(13, -55 - b);
  c.lineTo(14.5, -46 - b);
  c.bezierCurveTo(18, -45 - b, 22.5, -43 - b, 26, -41 - b);
  c.lineTo(22.5, -39 - b);
  c.bezierCurveTo(16, -37 - b, 10, -37 - b, 5.5, -38.5 - b);
  c.closePath();
  c.fill();
  // the brush curled round the front
  c.beginPath();
  c.moveTo(-15, -3);
  c.bezierCurveTo(-28, -6, -33, 3, -20, 5);
  c.bezierCurveTo(-6, 7.5, 10, 6, 20, 2.5);
  c.bezierCurveTo(10, 1.5, -2, 1.5, -12, 0);
  c.closePath();
  c.fill();
}

/* ---------- shared scenery ---------- */
function hills(c: C2, W: number, base: number, amp: number, seed: number, col: string) {
  const r = mulberry32(seed);
  const ph = [r() * TAU, r() * TAU, r() * TAU];
  c.beginPath();
  c.moveTo(-60, base + 400);
  for (let x = -60; x <= W + 60; x += 6) {
    const u = x / Math.max(1, W);
    const y = base - amp * (0.5 + 0.3 * Math.sin(u * 3.1 + ph[0]) + 0.15 * Math.sin(u * 7.3 + ph[1]) + 0.05 * Math.sin(u * 17 + ph[2]));
    c.lineTo(x, y);
  }
  c.lineTo(W + 60, base + 400);
  c.closePath();
  c.fillStyle = col;
  c.fill();
}
function twilight(c: C2, W: number, H: number, horizon: number, warmX: number) {
  const g = c.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, '#080a12');
  g.addColorStop(0.55, '#141a2a');
  g.addColorStop(1, '#2a3044');
  c.fillStyle = g;
  c.fillRect(-60, -60, W + 120, horizon + 60);
  // the last light behind the hills
  const w = c.createRadialGradient(warmX, horizon, 0, warmX, horizon, W * 0.7);
  w.addColorStop(0, 'rgba(240,190,120,0.34)');
  w.addColorStop(0.35, 'rgba(200,150,110,0.1)');
  w.addColorStop(1, 'rgba(200,150,110,0)');
  c.fillStyle = w;
  c.fillRect(-60, -60, W + 120, horizon + 60);
  c.fillStyle = '#07080d';
  c.fillRect(-60, horizon, W + 120, H - horizon + 60);
  // a few early stars
  const r = mulberry32(Math.round(W) + 3);
  for (let i = 0; i < 40; i++) {
    const x = r() * W;
    const y = r() * horizon * 0.7;
    c.fillStyle = `rgba(220,228,245,${0.15 + r() * 0.5})`;
    c.fillRect(x, y, 1, 1);
  }
}
/** A walled town on a far hill: roofs, a cathedral with two spires, and candles in the windows. */
function town(c: C2, cx: number, base: number, s: number, seed: number) {
  const r = mulberry32(seed);
  c.fillStyle = '#0d0f18';
  for (let i = 0; i < 22; i++) {
    const x = cx + (r() - 0.5) * 120 * s;
    const w = (6 + r() * 9) * s;
    const h = (6 + r() * 12) * s * (1 - Math.abs(x - cx) / (80 * s)) + 4 * s;
    c.beginPath();
    c.moveTo(x - w / 2, base);
    c.lineTo(x - w / 2, base - h);
    c.lineTo(x, base - h - w * 0.6);
    c.lineTo(x + w / 2, base - h);
    c.lineTo(x + w / 2, base);
    c.closePath();
    c.fill();
  }
  // cathedral
  const bx = cx + 6 * s;
  c.fillRect(bx - 18 * s, base - 26 * s, 36 * s, 26 * s);
  for (const sx of [-14, 14]) {
    c.fillRect(bx + sx * s - 4 * s, base - 44 * s, 8 * s, 44 * s);
    c.beginPath();
    c.moveTo(bx + sx * s - 4.5 * s, base - 44 * s);
    c.lineTo(bx + sx * s, base - 66 * s);
    c.lineTo(bx + sx * s + 4.5 * s, base - 44 * s);
    c.fill();
  }
  c.beginPath();
  c.moveTo(bx - 18 * s, base - 26 * s);
  c.lineTo(bx, base - 38 * s);
  c.lineTo(bx + 18 * s, base - 26 * s);
  c.fill();
  // candles
  for (let i = 0; i < 26; i++) {
    const x = cx + (r() - 0.5) * 110 * s;
    const y = base - r() * 14 * s - 2 * s;
    const a = 0.35 + r() * 0.6;
    glow(c, x, y, 3.2 * s + 1.5, CANDLE, a * 0.6);
  }
  glow(c, bx, base - 18 * s, 7 * s, CANDLE, 0.8);
}
function grassLine(c: C2, W: number, gy: number, seed: number, rim: RGB, n = 220) {
  const r = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const x = -20 + r() * (W + 40);
    const h = 2 + r() * r() * 12;
    const y = gy + r() * 3;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + (r() - 0.5) * 3, y - h * 0.6, x + (r() - 0.5) * 5, y - h);
    c.strokeStyle = rgba(mix([22, 26, 36], rim, r() * 0.35), 0.5 + r() * 0.4);
    c.lineWidth = 0.7 + r() * 0.6;
    c.stroke();
  }
}

/* =====================================================================
   1. The thread — the reader leads the Totem away
   ===================================================================== */
type Wisp = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number };
function thread(box: HTMLElement) {
  const cell = box.closest<HTMLElement>('[data-thread-cell]');
  const grip = box.querySelector<HTMLElement>('[data-grip]');
  const limitEl = box.querySelector<HTMLElement>('[data-limit]');
  const bars = [...(cell?.querySelectorAll<HTMLElement>('[data-gift]') ?? [])];
  const sky = layer(14);
  const far = layer(14);
  const motes = makeMotes(34, 61, [SILVER, SILVER, CANDLE]);
  const rnd = mulberry32(19);

  // u: how far the wolf has been led, 0 beside her … 1 as far as the thread allows (a little more under strain)
  let target = 0;
  let u = 0;
  let uv = 0;
  let face = 1;
  let faceT = 1;
  let restFor = 0;
  let gait = 0;
  let ampS = 0;
  let sagV = 0;
  let sag = 0;
  let touched = false;
  let demoAt = 2;
  let demoBack = 0;
  const shown = { merging: 1, strike: 1, eyes: 1 } as Record<string, number>;
  let wisps: Wisp[] = [];
  let runs: { s: number; v: number }[] = [];
  let geo = { x0: 0, x1: 1, W: 1, H: 1 };

  const gifts = (v: number) => ({
    merging: 1 - smooth(0.04, 0.36, v),
    strike: 1 - smooth(0.12, 0.86, v),
    eyes: 1 - 0.88 * smooth(0.6, 1.02, v),
  });
  const setBars = () => {
    for (const b of bars) {
      const id = b.dataset.gift!;
      const v = shown[id];
      b.style.setProperty('--v', v.toFixed(3));
      b.classList.toggle('is-low', v < 0.2);
      const pct = String(Math.round(v * 100));
      if (b.getAttribute('aria-valuenow') !== pct) b.setAttribute('aria-valuenow', pct);
    }
  };

  const render: Render = (ctx, W, H, t, dt, P, dpr) => {
    const gy = H * 0.8;
    const ph = Math.min(H * 0.5, W * 0.4);
    const px = W * 0.2;
    const ws = (ph / 100) * 0.92; // wolf scale
    const x0 = px + ph * 0.32 + 40 * ws;
    const x1 = W - 66 * ws - W * 0.04;
    geo = { x0, x1, W, H };

    // the demo: until the reader touches it, the wolf wanders off now and then and comes back
    if (!touched && dt) {
      if (t > demoAt && !demoBack) {
        target = 0.62;
        demoBack = t + 2.6;
      } else if (demoBack && t > demoBack) {
        target = 0;
        demoBack = 0;
        demoAt = t + 7;
      }
    }
    // the wolf follows on a soft spring; past the end of the thread it barely moves
    const tgt = target > 1 ? 1 + (target - 1) * 0.12 : target;
    if (dt) {
      const k = 26;
      uv += (k * (tgt - u) - 2 * Math.sqrt(k) * 0.9 * uv) * dt;
      u += uv * dt;
      sagV += (-sag * 30 - sagV * 3 - uv * 40) * dt;
      sag += sagV * dt;
    } else {
      u = tgt;
      uv = 0;
    }
    const uu = Math.max(0, u);
    const speed = Math.abs(uv) * (x1 - x0);
    gait += speed * dt * 0.09;
    ampS = dt ? approach(ampS, clamp(speed / 60), 6, dt) : 0;
    const amp = ampS;
    // facing: away while it walks out, back to her when it stands far off
    if (uv > 0.05) faceT = 1;
    else if (uv < -0.05) faceT = -1;
    restFor = Math.abs(uv) < 0.03 ? restFor + dt : 0;
    if (restFor > 0.5) faceT = uu > 0.14 ? -1 : 1;
    face = dt ? approach(face, faceT, 6, dt) : faceT;

    const wx = lerp(x0, x1, uu);
    const strain = smooth(0.9, 1.06, u);
    const reach = smooth(0.25, 0.95, uu);
    const vis = smooth(0.05, 0.26, uu);

    // backdrop: dusk sky, far hills with a town, a nearer ridge
    sky(W, H, dpr, (c) => {
      twilight(c, W, H, H * 0.58, W * 0.78);
      hills(c, W, H * 0.6, H * 0.1, 3, '#101420');
      town(c, W * 0.7, H * 0.55, Math.max(0.55, H / 520), 9);
    }).put(ctx, P.x * 3, P.y * 2);
    far(W, H, dpr, (c) => {
      hills(c, W, H * 0.72, H * 0.12, 8, '#0b0d16');
      // mist in the valley
      const m = c.createLinearGradient(0, H * 0.58, 0, H * 0.74);
      m.addColorStop(0, 'rgba(160,176,206,0)');
      m.addColorStop(0.6, 'rgba(160,176,206,0.07)');
      m.addColorStop(1, 'rgba(160,176,206,0)');
      c.fillStyle = m;
      c.fillRect(-20, H * 0.56, W + 40, H * 0.2);
      // the near ground
      c.beginPath();
      c.moveTo(-20, H + 20);
      for (let x = -20; x <= W + 20; x += 8) c.lineTo(x, gy - Math.sin(x / W * 2.4 + 0.6) * H * 0.025);
      c.lineTo(W + 20, H + 20);
      c.closePath();
      const g = c.createLinearGradient(0, gy - H * 0.04, 0, H);
      g.addColorStop(0, '#0c0f18');
      g.addColorStop(1, '#05060a');
      c.fillStyle = g;
      c.fill();
      grassLine(c, W, gy - 2, 4, [120, 140, 180]);
    }).put(ctx, P.x * 6, P.y * 3);
    drawMotes(ctx, motes, W, H, t, dt, P, -1, 1, 0.8);

    // the wolf's light on the ground, and on her
    const wcx = wx + face * 6 * ws;
    const wcy = gy - 34 * ws;
    glow(ctx, wcx, gy, 90 * ws, SPECTRE, 0.16, false);
    glow(ctx, wcx, wcy, 120 * ws, SPECTRE, 0.1, false);

    // her: a dark silhouette lit on the wolf's side, and a little by the sky
    const near = 1 - smooth(0, 0.8, uu);
    const hem = Math.sin(t * 1.3) * 1.2;
    const pose: Pose = { reach, hem };
    rimmed(ctx, dpr, [px - ph * 0.3, gy - ph * 1.02, ph * 0.66, ph * 1.04], (c) => paintPerson(c, px, gy, ph, 1, pose), '#07080f', [
      { dx: 1, dy: -0.2, col: SPECTRE, a: 0.35 + near * 0.55 },
      { dx: 0.4, dy: -1, col: CANDLE, a: 0.18 },
    ]);
    const [hlx, hly] = handLocal(reach);
    const hx = px + hlx * (ph / 100);
    const hy = gy + hly * (ph / 100);

    // the thread: unseen beside her; drawn out, it shows, thins and starts to flicker at the end
    // it ends in the wolf's chest, wherever the wolf is facing
    const tx = wx + face * 14 * ws;
    const ty = gy - 34 * ws;
    if (vis > 0.01) {
      const len = Math.hypot(tx - hx, ty - hy);
      const dip = (0.05 + 0.08 * (1 - uu)) * len + sag * 30 * (1 - strain);
      const n = 48;
      const flick = smooth(0.82, 1, uu);
      const w = lerp(1.7, 0.6, clamp(uu));
      // one smooth curve: a sag that eases out as it tightens, and a fine hum at the very end
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const sp = i / n;
        const env = Math.sin(Math.PI * sp);
        const x = lerp(hx, tx, sp);
        const y = lerp(hy, ty, sp) + env * dip * (1 - strain * 0.8) + strain * Math.sin(sp * 26 - t * 30) * 1.2 * env;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      const grad = ctx.createLinearGradient(hx, hy, tx, ty);
      grad.addColorStop(0, rgba(WARM, 1));
      grad.addColorStop(1, rgba(SPECTRE, 1));
      // near the limit it breaks into drifting dashes and flickers
      if (flick > 0.01) {
        const dl = lerp(len, 10, flick);
        ctx.setLineDash([dl, lerp(0, 9, flick)]);
        ctx.lineDashOffset = -t * 40;
      }
      const a0 = vis * (1 - 0.35 * uu) * (1 - flick * (0.35 + 0.25 * Math.sin(t * 9)));
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = grad;
      ctx.globalAlpha = a0 * 0.07;
      ctx.lineWidth = w * 9;
      ctx.stroke();
      ctx.globalAlpha = a0 * 0.2;
      ctx.lineWidth = w * 3.2;
      ctx.stroke();
      ctx.globalAlpha = a0;
      ctx.lineWidth = w;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.setLineDash([]);
      // aether running out along it, fewer and fainter as it thins
      if (dt && rnd() < dt * (5 * (1 - uu * 0.7))) runs.push({ s: 0, v: 0.5 + rnd() * 0.4 });
      for (const r of runs) {
        r.s += r.v * dt;
        const x = lerp(hx, tx, r.s);
        const y = lerp(hy, ty, r.s) + Math.sin(Math.PI * r.s) * dip * (1 - strain * 0.8);
        glow(ctx, x, y, 3.5 + (1 - uu) * 2, CORE, vis * (0.7 - uu * 0.4) * Math.sin(Math.PI * r.s));
      }
      runs = runs.filter((r) => r.s < 1);
      glow(ctx, hx, hy, 9, WARM, vis * 0.45 * (1 - uu * 0.5));
    } else runs = [];

    // the wolf: pale light and mist
    const breathe = Math.sin(t * 1.6) * 0.5;
    const headDown = clamp(0.35 + Math.sin(t * 0.5) * 0.25 - amp * 0.4 + strain * 0.5, 0, 1);
    const tail = Math.sin(t * 2.2) * 0.06 + amp * 0.12 - strain * 0.2;
    const fs = face * ws;
    spectre(
      ctx,
      dpr,
      [wx - 70 * ws, gy - 78 * ws, 140 * ws, 82 * ws],
      (c) => {
        c.translate(wx, gy + breathe);
        c.scale(fs === 0 ? 0.001 : fs, ws);
        paintWolf(c, gait, amp, headDown, tail);
      },
      { a: 0.95 - strain * 0.15, t, coreAt: [wx + face * 10 * ws, gy - 36 * ws], coreR: 46 * ws },
    );
    // it smokes at the edges, the wisps trailing away from where it goes
    if (dt) {
      const rate = 10 + amp * 18;
      if (rnd() < dt * rate) {
        const a = WOLF_WISP[Math.floor(rnd() * WOLF_WISP.length)];
        wisps.push({ x: wx + a[0] * fs, y: gy + a[1] * ws, vx: -uv * 60 + (rnd() - 0.5) * 6, vy: -8 - rnd() * 10, life: 1.8, max: 1.8, r: 2 + rnd() * 3 });
      }
      for (const w of wisps) {
        w.life -= dt;
        w.x += w.vx * dt;
        w.y += w.vy * dt;
        w.vx *= 1 - dt;
        w.r += dt * 4;
      }
      wisps = wisps.filter((w) => w.life > 0);
    }
    for (const w of wisps) glow(ctx, w.x, w.y, w.r * ws * 1.4, SPECTRE, 0.22 * (w.life / w.max), false);

    vignette(ctx, W, H, 0.55);

    // the readouts below the picture follow the distance
    const g = gifts(uu);
    for (const id of Object.keys(g) as (keyof typeof g)[]) shown[id] = dt ? approach(shown[id], g[id], 8, dt) : g[id];
    setBars();
    // the grip sits on the wolf; the limit line shows at the end of the thread
    if (grip) {
      grip.style.left = `${((wx + face * 4 * ws) / W) * 100}%`;
      grip.style.top = `${((gy - 34 * ws) / H) * 100}%`;
      grip.style.width = `${(120 * ws) / W * 100}%`;
      grip.style.height = `${(84 * ws) / H * 100}%`;
      const pct = String(Math.round(clamp(target) * 100));
      if (grip.getAttribute('aria-valuenow') !== pct) grip.setAttribute('aria-valuenow', pct);
    }
    limitEl?.classList.toggle('is-on', u > 0.96);
  };
  const m = mount(box, render, 0.46);
  if (reduced) {
    target = 0.46;
    m.repaint();
  }

  /* input: drag the wolf, or use the arrow keys on it */
  if (!grip) return;
  let pid = -1;
  let off = 0;
  const toU = (clientX: number) => {
    const r = box.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * geo.W - off;
    return Math.max(0, (x - geo.x0) / (geo.x1 - geo.x0));
  };
  const touch = () => {
    touched = true;
    demoBack = 0;
  };
  grip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    touch();
    try {
      grip.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer is already gone */
    }
    pid = e.pointerId;
    const r = box.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * geo.W;
    off = x - lerp(geo.x0, geo.x1, Math.max(0, u));
    box.classList.add('is-dragging');
  });
  grip.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid) return;
    target = Math.min(1.6, toU(e.clientX));
    m.repaint();
  });
  const up = (e: PointerEvent) => {
    if (e.pointerId !== pid) return;
    pid = -1;
    if (target > 1) target = 1;
    box.classList.remove('is-dragging');
    m.repaint();
  };
  grip.addEventListener('pointerup', up);
  grip.addEventListener('pointercancel', up);
  grip.addEventListener('lostpointercapture', up);
  grip.addEventListener('keydown', (e) => {
    const step: Record<string, number> = { ArrowRight: 0.1, ArrowUp: 0.1, ArrowLeft: -0.1, ArrowDown: -0.1, PageUp: 0.25, PageDown: -0.25 };
    if (e.key in step) target = clamp(target + step[e.key]);
    else if (e.key === 'Home') target = 0;
    else if (e.key === 'End') target = 1;
    else return;
    e.preventDefault();
    touch();
    m.repaint();
  });
}

/* =====================================================================
   2. Merging — a lynx walks into her, and with its gift she clears a wall in one leap
   ===================================================================== */
/** A lynx in profile, about 90 units long: long legs, big paws, a stub of tail, tufted ears. crouch: 0 … 1. */
function paintLynx(c: C2, ph: number, amp: number, crouch: number) {
  const lo = crouch * 9;
  const leg = (x: number, off: number, fore: boolean) => {
    const sw = Math.sin(ph + off) * 0.45 * amp;
    const lift = Math.max(0, Math.cos(ph + off)) * 5 * amp;
    const top = (fore ? -25 : -29) + lo;
    const fx = x + Math.sin(sw) * 18;
    const fy = -lift;
    const kx = (x + fx) / 2 + (fore ? 1.5 : -4) - crouch * (fore ? 3 : -3);
    const ky = (top + fy) / 2 + crouch * 2;
    c.lineWidth = fore ? 6.2 : 7.4;
    c.beginPath();
    c.moveTo(x, top);
    c.lineTo(kx, ky);
    c.stroke();
    c.lineWidth = 4.4;
    c.beginPath();
    c.moveTo(kx, ky);
    c.lineTo(fx, fy - 2);
    c.stroke();
    c.beginPath();
    c.ellipse(fx + 2, fy - 1.8, 3.6, 2.2, 0, 0, TAU);
    c.fill();
  };
  leg(-26, Math.PI * 0.5, false);
  leg(-33, Math.PI * 1.5, false);
  leg(19, 0, true);
  leg(12, Math.PI, true);
  c.save();
  c.translate(0, lo);
  c.beginPath();
  c.moveTo(-35, -41);
  c.bezierCurveTo(-20, -43, 5, -40, 19, -38);
  c.bezierCurveTo(24, -39, 27, -42, 29, -45);
  c.lineTo(37, -38);
  c.bezierCurveTo(34, -31, 28, -25, 22, -23.5);
  c.bezierCurveTo(8, -24, -14, -25, -26, -26);
  c.bezierCurveTo(-34, -27, -39, -33, -35, -41);
  c.closePath();
  c.fill();
  // stub of tail
  c.beginPath();
  c.moveTo(-34, -41);
  c.lineTo(-42.5, -39.5);
  c.quadraticCurveTo(-44, -36, -41.5, -34.5);
  c.lineTo(-34, -36);
  c.closePath();
  c.fill();
  // round head, cheek ruff, tufted ears
  c.translate(0, -crouch * 1.5);
  c.beginPath();
  c.moveTo(27, -46);
  c.bezierCurveTo(29, -53, 37, -55.5, 42.5, -51.5);
  c.lineTo(47.5, -47.5);
  c.bezierCurveTo(48.6, -45.4, 47, -42.4, 44, -41.6);
  c.bezierCurveTo(40, -39.4, 33, -40, 29.5, -42);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(30, -43);
  c.lineTo(32, -35.5);
  c.lineTo(35.5, -40.5);
  c.closePath();
  c.moveTo(31.5, -51);
  c.lineTo(32.6, -59);
  c.lineTo(33.2, -64);
  c.lineTo(34.2, -59);
  c.lineTo(36.8, -53.5);
  c.closePath();
  c.moveTo(36, -53.5);
  c.lineTo(38.2, -60.5);
  c.lineTo(38.8, -65);
  c.lineTo(39.8, -60.5);
  c.lineTo(41.2, -52.5);
  c.closePath();
  c.fill();
  c.restore();
}

function merging(box: HTMLElement) {
  const bg = layer(12);
  const rnd = mulberry32(23);
  const P_ = 9.6;
  let trail: { x: number; y: number }[] = [];
  let motes: Wisp[] = [];
  const dust = makeMotes(22, 71, [SILVER, CANDLE]);
  const render: Render = (ctx, W, H, t, dt, P, dpr) => {
    const tt = t % P_;
    const gy = H * 0.86;
    const ph = Math.min(H * 0.3, W * 0.17);
    const s = ph / 100;
    const x0 = W * 0.26;
    // a rampart on the right, well above her head
    const wx0 = W * 0.64;
    const wTop = gy - ph * 1.4;
    const xw = W * 0.73;
    const apexY = Math.max(H * 0.07 + ph, wTop - ph * 0.6);
    bg(W, H, dpr, (c) => {
      twilight(c, W, H, H * 0.72, W * 0.85);
      hills(c, W, H * 0.76, H * 0.08, 21, '#0d1019');
      c.fillStyle = '#06070b';
      c.fillRect(-20, gy, W + 40, H);
      grassLine(c, W, gy, 13, [140, 150, 180], 110);
    }).put(ctx, P.x * 4, P.y * 2);
    drawMotes(ctx, dust, W, H, t, dt, P, -1, 0.6, 0.7);
    // the rampart, with a lit edge and one window
    ctx.fillStyle = '#090b12';
    ctx.beginPath();
    ctx.moveTo(wx0, gy + 1);
    ctx.lineTo(wx0, wTop);
    for (let x = wx0; x < W + 20; x += 14 * s + 6) {
      ctx.lineTo(x, wTop - 8 * s);
      ctx.lineTo(x + 8 * s + 3, wTop - 8 * s);
      ctx.lineTo(x + 8 * s + 3, wTop);
      ctx.lineTo(x + 14 * s + 6, wTop);
    }
    ctx.lineTo(W + 20, gy + 1);
    ctx.closePath();
    ctx.fill();
    // courses of stone
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(200,210,228,0.06)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    const course = Math.max(5, 9 * s);
    for (let yy = wTop + course, row = 0; yy < gy; yy += course, row++) {
      ctx.moveTo(wx0, yy);
      ctx.lineTo(W + 20, yy);
      for (let xx = wx0 + (row % 2 ? course : course * 2); xx < W + 20; xx += course * 3) {
        ctx.moveTo(xx, yy - course);
        ctx.lineTo(xx, yy);
      }
    }
    ctx.stroke();
    ctx.restore();
    // its edge catches the last light
    ctx.beginPath();
    ctx.moveTo(wx0, gy);
    ctx.lineTo(wx0, wTop - 8 * s);
    ctx.lineTo(wx0 + 8 * s + 3, wTop - 8 * s);
    bloom(ctx, CANDLE, 0.4, 0.9);
    glow(ctx, W * 0.9, gy - ph * 0.7, 3.5, CANDLE, 0.8);

    // timeline
    const walkIn = smooth(0, 1.8, tt);
    const spring = smooth(1.8, 2.45, tt);
    const merged = smooth(2.35, 2.6, tt) * (1 - smooth(5.7, 6.5, tt));
    const gather = smooth(2.6, 3.4, tt) * (1 - smooth(3.4, 3.55, tt));
    const leap = smooth(3.45, 4.5, tt);
    const land = Math.exp(-(((tt - 4.6) / 0.14) ** 2));
    const apart = smooth(6.0, 6.9, tt);

    // her position: on the ground, then a high arc onto the rampart
    const k = clamp((tt - 3.45) / 1.05);
    const e = k * k * (3 - 2 * k);
    let x = x0;
    let y = gy;
    let bow = gather * 0.42;
    const drop = gather * 16 + land * 10;
    let tilt = 0;
    if (tt > 3.45) {
      x = lerp(x0, xw, e);
      const rise = (gy + wTop) / 2 - apexY;
      y = lerp(gy, wTop, e) - Math.sin(Math.PI * e) * rise;
      tilt = Math.sin(Math.PI * e) * 0.18;
      bow = (1 - Math.sin(Math.PI * e)) * bow - Math.sin(Math.PI * e) * 0.1;
      if (tt > 4.5) {
        x = xw;
        y = wTop;
      }
    }
    if (tt > 4.5) bow = land * 0.3;
    // a trail of light behind the leap
    if (dt) {
      if (leap > 0 && leap < 1) trail.push({ x, y: y - ph * 0.55 });
      if (tt < 3 || tt > 6) trail = [];
    }
    if (trail.length > 1) {
      ctx.beginPath();
      trail.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      bloom(ctx, SPECTRE, 0.6 * (1 - smooth(4.6, 5.8, tt)), 1.4);
    }

    // the lynx: walks in, springs into her; later steps out beside her on the wall
    if (tt < 2.45) {
      const start = x0 + ph * 0.55;
      const lx = lerp(W + 50 * s, start, walkIn) - (start - x0) * spring;
      const ly = gy - Math.sin(Math.PI * spring) * ph * 0.35;
      const sc = s * 1.05 * (1 - spring * 0.55);
      const crouch = spring > 0 ? 0.6 * (1 - spring) : smooth(1.5, 1.8, tt) * 0.6;
      spectre(
        ctx,
        dpr,
        [lx - 52 * sc, ly - 70 * sc, 104 * sc, 74 * sc],
        (c) => {
          c.translate(lx, ly);
          c.scale(-sc, sc);
          paintLynx(c, t * 7.5, walkIn < 1 ? 1 : 0, crouch);
        },
        { a: 1 - smooth(2.2, 2.45, tt), t, mist: 0.5, coreAt: [lx, ly - 30 * sc], coreR: 26 * sc },
      );
      if (dt && spring > 0 && rnd() < dt * 30) motes.push({ x: lx + (rnd() - 0.5) * 30 * sc, y: ly - 30 * sc, vx: (x0 - lx) * 2, vy: (gy - ph * 0.55 - ly) * 2, life: 0.4, max: 0.4, r: 2 + rnd() * 2 });
    }
    if (apart > 0.01) {
      const lx = xw + ph * 0.5;
      spectre(
        ctx,
        dpr,
        [lx - 52 * s, wTop - 70 * s, 104 * s, 74 * s],
        (c) => {
          c.translate(lx, wTop);
          c.scale(-s, s);
          paintLynx(c, 0, 0, 0.15 + Math.sin(t * 1.4) * 0.03);
        },
        { a: apart * (1 - smooth(9.0, 9.5, tt)), t, mist: 0.5, coreAt: [lx, wTop - 30 * s], coreR: 26 * s },
      );
    }

    // her: dark, until the lynx is in her; then lit from within by its light
    const pose: Pose = { reach: 0.12 + merged * 0.2, bow, drop, hem: Math.sin(t * 1.3) * 1.2 };
    const fig: Box = [x - ph * 0.4, y - ph * 1.05, ph * 0.8, ph * 1.08];
    const paintHer = (c: C2) => {
      c.translate(x, y);
      c.rotate(tilt);
      c.translate(-x, -y);
      paintPerson(c, x, y, ph, 1, pose);
    };
    rimmed(ctx, dpr, fig, paintHer, '#07080f', [
      { dx: 0.6, dy: -0.8, col: CANDLE, a: 0.3 },
      { dx: -1, dy: -0.2, col: SPECTRE, a: 0.3 + merged * 0.6 },
    ]);
    if (merged > 0.01) {
      spectre(ctx, dpr, fig, paintHer, { a: merged * (0.75 + gather * 0.4), t, mist: 0.4, coreAt: [x, y - ph * 0.6], coreR: ph * 0.4 });
      // the lynx's shape round her, faintly, while they are one
      const ls = s * 1.15;
      spectre(
        ctx,
        dpr,
        [x - 50 * ls, y - 72 * ls, 100 * ls, 76 * ls],
        (c) => {
          c.translate(x, y - ph * 0.08);
          c.rotate(tilt);
          c.scale(ls, ls);
          paintLynx(c, 0, 0, gather);
        },
        { a: merged * 0.28, t, mist: 0.9 },
      );
      glow(ctx, x, y, ph * 0.6, SPECTRE, merged * 0.18, false);
    }
    // the moment they become one, and the moment she lands
    const flash = Math.exp(-(((tt - 2.45) / 0.1) ** 2));
    if (flash > 0.01) {
      glow(ctx, x0, gy - ph * 0.55, ph * 0.9, CORE, flash * 0.6, false);
      ctx.beginPath();
      ctx.arc(x0, gy - ph * 0.55, ph * Math.max(0.05, 0.2 + (tt - 2.35) * 3), 0, TAU);
      bloom(ctx, SPECTRE, flash * 0.5, 1);
    }
    if (land > 0.01) {
      ctx.save();
      ctx.translate(xw, wTop);
      ctx.scale(1, 0.25);
      ctx.beginPath();
      ctx.arc(0, 0, ph * Math.max(0.05, 0.3 + (tt - 4.45) * 2.4), 0, TAU);
      ctx.restore();
      bloom(ctx, SPECTRE, land * 0.5, 1);
    }
    if (dt) {
      for (const m of motes) {
        m.life -= dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
      }
      motes = motes.filter((m) => m.life > 0);
    }
    for (const m of motes) glow(ctx, m.x, m.y, m.r * 2, SPECTRE, 0.5 * (m.life / m.max));

    vignette(ctx, W, H, 0.6);
    const fade = smooth(0, 0.4, tt) * (1 - smooth(9.2, P_, tt));
    if (fade < 1) {
      ctx.fillStyle = `rgba(6,7,12,${1 - fade})`;
      ctx.fillRect(0, 0, W, H);
    }
  };
  mount(box, render, 3.2);
}

/* =====================================================================
   3. Through its eyes — a kingdom at dusk, seen from a hawk circling miles up.
      Drawn the way the rest of the bento is: fine lines of light on the dark, candles as glows.
   ===================================================================== */
const MAP = 1400;
type Light = { x: number; y: number; a: number };
type Kingdom = { N: number; lat: Float32Array; tint: number[]; river: [number, number][]; roads: [number, number][][]; walls: [number, number][][]; lights: Light[] };
let kingdom: Kingdom | null = null;
function buildKingdom(): Kingdom {
  if (kingdom) return kingdom;
  const r = mulberry32(77);
  // field boundaries: a jittered lattice
  const N = 24;
  const cell = MAP / N;
  const lat = new Float32Array((N + 1) * (N + 1) * 2);
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const o = (j * (N + 1) + i) * 2;
      lat[o] = i * cell + (r() - 0.5) * cell * 0.5;
      lat[o + 1] = j * cell + (r() - 0.5) * cell * 0.5;
    }
  // a few fields still catch the last light, a few lie in shadow
  const tint = Array.from({ length: N * N }, () => {
    const v = r();
    return v < 0.16 ? 1 : v < 0.3 ? 2 : 0;
  });
  const river: [number, number][] = [];
  let x = -60;
  let y = MAP * 0.3;
  let a = 0.35;
  while (x < MAP + 60 && river.length < 400) {
    river.push([x, y]);
    a += (r() - 0.5) * 0.5 - (y - MAP * 0.55) * 0.0006;
    a = clamp(a, -0.9, 1.1);
    x += Math.cos(a) * 18;
    y += Math.sin(a) * 18;
  }
  const towns: [number, number, number][] = [
    [MAP * 0.5, MAP * 0.48, 1.4],
    [MAP * 0.28, MAP * 0.7, 0.9],
    [MAP * 0.74, MAP * 0.26, 0.9],
    [MAP * 0.76, MAP * 0.72, 0.8],
    [MAP * 0.22, MAP * 0.24, 0.7],
  ];
  const roads: [number, number][][] = [];
  for (let i = 1; i < towns.length; i++) {
    const [ax, ay] = towns[0];
    const [bx, by] = towns[i];
    const cx = (ax + bx) / 2 + (r() - 0.5) * 220;
    const cy = (ay + by) / 2 + (r() - 0.5) * 220;
    const pts: [number, number][] = [];
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      pts.push([(1 - t) ** 2 * ax + 2 * (1 - t) * t * cx + t * t * bx, (1 - t) ** 2 * ay + 2 * (1 - t) * t * cy + t * t * by]);
    }
    roads.push(pts);
  }
  const walls: [number, number][][] = [];
  const lights: Light[] = [];
  for (const [tx, ty, s] of towns) {
    const w: [number, number][] = [];
    for (let k = 0; k <= 28; k++) w.push([tx + Math.cos((k / 28) * TAU) * 46 * s, ty + Math.sin((k / 28) * TAU) * 46 * s]);
    walls.push(w);
    for (let i = 0; i < 26 * s; i++) {
      const ang = r() * TAU;
      const d = Math.sqrt(r()) * 40 * s;
      lights.push({ x: tx + Math.cos(ang) * d, y: ty + Math.sin(ang) * d, a: 0.35 + r() * 0.5 });
    }
    lights.push({ x: tx, y: ty, a: 1.5 });
  }
  // farms and fires out in the country
  for (let i = 0; i < 70; i++) lights.push({ x: r() * MAP, y: r() * MAP, a: 0.25 + r() * 0.45 });
  kingdom = { N, lat, tint, river, roads, walls, lights };
  return kingdom;
}
type Pt = { x: number; y: number; z: number };
function eyes(box: HTMLElement) {
  const skyL = layer(0);
  const rnd = mulberry32(41);
  type Cloud = { x: number; z: number; s: number };
  const clouds: Cloud[] = Array.from({ length: 6 }, () => ({ x: (rnd() - 0.5) * 2, z: 0.1 + rnd() * 0.5, s: 0.7 + rnd() * 0.6 }));
  const render: Render = (ctx, W, H, t, dt, P, dpr) => {
    const k = buildKingdom();
    const hy = H * 0.3;
    // the hawk circles the valley, always looking in towards the middle of it
    const ang = t * 0.05;
    const camX = MAP / 2 + Math.cos(ang) * 560;
    const camY = MAP / 2 + Math.sin(ang) * 560;
    const fx = -Math.cos(ang);
    const fy = -Math.sin(ang);
    const zNear = 70;
    const zFar = 1500;
    const Kz = zNear * (H - hy) * 0.95;
    const fov = 0.75;
    // a point of the land on the picture; z is how far ahead of the hawk it lies
    const proj = (px: number, py: number): Pt => {
      const dx = px - camX;
      const dy = py - camY;
      const z = dx * fx + dy * fy;
      const rx = dx * -fy + dy * fx;
      return { x: W / 2 + (rx / (Math.max(1, z) * fov)) * (W / 2), y: hy + Kz / Math.max(1, z), z };
    };
    const seen = (p: Pt) => p.z >= zNear && p.z <= zFar;
    const fadeZ = (z: number) => clamp(1 - (z - zNear) / (zFar - zNear)) ** 1.4;
    // the sky, as in the other pictures
    skyL(W, H, dpr, (c) => {
      twilight(c, W, H, hy, W * 0.7);
      const g = c.createLinearGradient(0, hy, 0, H);
      g.addColorStop(0, '#141a2a');
      g.addColorStop(1, '#07080d');
      c.fillStyle = g;
      c.fillRect(0, hy, W, H - hy);
    }).put(ctx);
    // fields: a few tinted plots, then all the boundaries as fine silver lines
    const N = k.N;
    const pts: Pt[] = [];
    for (let n = 0; n < (N + 1) * (N + 1); n++) pts.push(proj(k.lat[n * 2], k.lat[n * 2 + 1]));
    const at = (i: number, j: number) => pts[j * (N + 1) + i];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const tn = k.tint[j * N + i];
        if (!tn) continue;
        const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        if (!q.every(seen)) continue;
        const f = fadeZ((q[0].z + q[2].z) / 2);
        ctx.beginPath();
        q.forEach((p, n) => (n ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
        ctx.fillStyle = tn === 1 ? `rgba(217,182,117,${(0.08 * f).toFixed(3)})` : `rgba(120,140,190,${(0.07 * f).toFixed(3)})`;
        ctx.fill();
      }
    // haze where the land meets the sky, under the lines and the candles
    const hz = ctx.createLinearGradient(0, hy, 0, hy + (H - hy) * 0.3);
    hz.addColorStop(0, 'rgba(42,48,68,0.75)');
    hz.addColorStop(1, 'rgba(42,48,68,0)');
    ctx.fillStyle = hz;
    ctx.fillRect(0, hy, W, H - hy);
    const buckets = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
    const seg = (a: Pt, b: Pt) => {
      if (!seen(a) || !seen(b)) return;
      const bi = Math.min(3, Math.floor((((a.z + b.z) / 2 - zNear) / (zFar - zNear)) * 4));
      buckets[bi].moveTo(a.x, a.y);
      buckets[bi].lineTo(b.x, b.y);
    };
    for (let j = 0; j <= N; j++)
      for (let i = 0; i <= N; i++) {
        if (i < N) seg(at(i, j), at(i + 1, j));
        if (j < N) seg(at(i, j), at(i, j + 1));
      }
    ctx.lineWidth = 0.7;
    buckets.forEach((p, i) => {
      ctx.strokeStyle = rgba(SILVER, [0.22, 0.14, 0.08, 0.04][i]);
      ctx.stroke(p);
    });
    // a line over the land, broken where it runs out of sight
    const line = (poly: [number, number][], col: RGB, a: number, w: number) => {
      let open = false;
      let zSum = 0;
      let n = 0;
      ctx.beginPath();
      for (const [px, py] of poly) {
        const p = proj(px, py);
        if (!seen(p)) {
          open = false;
          continue;
        }
        if (open) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
        open = true;
        zSum += p.z;
        n++;
      }
      if (n) bloom(ctx, col, a * (0.4 + 0.6 * fadeZ(zSum / n)), w);
    };
    line(k.river, ICE, 0.7, 1.4);
    for (const r of k.roads) line(r, CANDLE, 0.35, 0.8);
    for (const w of k.walls) line(w, CANDLE, 0.3, 0.8);
    // candles in the towns and fires in the country
    for (const l of k.lights) {
      const p = proj(l.x, l.y);
      if (!seen(p) || p.x < -10 || p.x > W + 10) continue;
      const f = fadeZ(p.z);
      const tw = 0.75 + 0.25 * Math.sin(t * 3 + l.x);
      glow(ctx, p.x, p.y, (1.6 + f * 4) * Math.min(1.6, l.a + 0.4), CANDLE, (0.35 + f * 0.6) * l.a * tw);
    }
    glow(ctx, W * 0.7, hy, W * 0.35, CANDLE, 0.14, false);
    // thin cloud far below the hawk, sliding past
    for (const cl of clouds) {
      if (dt) {
        cl.z -= dt * 0.045;
        if (cl.z < 0.06) {
          cl.z = 0.6;
          cl.x = (rnd() - 0.5) * 2;
        }
      }
      const sy = hy + (H - hy) * (0.07 / cl.z);
      const sx = W / 2 + cl.x * W * 0.5 * (0.3 / cl.z);
      const rr = (W * 0.12 * cl.s) / (cl.z * 2 + 0.3);
      const a = smooth(0.6, 0.4, cl.z) * smooth(0.06, 0.16, cl.z) * 0.14;
      glow(ctx, sx, sy, rr, SILVER, a, false);
      glow(ctx, sx + rr * 0.45, sy + rr * 0.08, rr * 0.7, SILVER, a * 0.8, false);
    }
    vignette(ctx, W, H, 0.6);
    void P;
  };
  mount(box, render, 12);
}

/* =====================================================================
   4. The price — while the Merging lasts she feels nothing; when it ends, every wound arrives at once
   ===================================================================== */
type Held = { hx: number; hy: number; a: number; r: number; t0: number };
function price(box: HTMLElement) {
  const bg = layer(12);
  const rnd = mulberry32(29);
  const P_ = 10.5;
  const HITS = [0.9, 1.6, 2.3, 3.1, 3.8, 4.6];
  // where each blow lands, relative to her (x right, y up, in units of her height)
  const SPOTS: [number, number][] = [
    [0.08, 0.7],
    [0.02, 0.48],
    [0.1, 0.6],
    [-0.02, 0.36],
    [0.07, 0.78],
    [0.04, 0.55],
  ];
  let sparks: Wisp[] = [];
  const render: Render = (ctx, W, H, t, dt, P, dpr) => {
    const tt = t % P_;
    const gy = H * 0.88;
    const ph = H * 0.6;
    const x = W * 0.42;
    bg(W, H, dpr, (c) => {
      const g = c.createLinearGradient(0, 0, 0, gy);
      g.addColorStop(0, '#07080e');
      g.addColorStop(1, '#1d1c26');
      c.fillStyle = g;
      c.fillRect(-20, -20, W + 40, gy + 20);
      // far fires and smoke over the field
      for (const [fx, a] of [
        [0.12, 0.5],
        [0.83, 0.7],
        [0.66, 0.35],
      ] as [number, number][]) {
        glow(c, W * fx, gy - H * 0.06, H * 0.16, [230, 120, 70], a * 0.35, false);
        glow(c, W * fx, gy - H * 0.05, H * 0.03, [255, 190, 120], a * 0.6);
      }
      hills(c, W, gy - H * 0.04, H * 0.06, 33, '#0b0b12');
      c.fillStyle = '#060609';
      c.fillRect(-20, gy, W + 40, H);
      grassLine(c, W, gy, 31, [160, 120, 100], 110);
    }).put(ctx, P.x * 4, P.y * 2);

    const merged = 1 - smooth(5.6, 6.3, tt);
    const strike = smooth(6.35, 6.6, tt);
    const kneel = smooth(6.5, 6.9, tt) * (1 - smooth(9.6, 10.3, tt));
    const pain = Math.exp(-Math.max(0, tt - 6.6) * 0.7) * (tt > 6.55 ? 1 : 0);
    const held: Held[] = [];
    HITS.forEach((h, i) => {
      if (tt < h + 0.12) return;
      held.push({ hx: x + SPOTS[i][0] * ph, hy: gy - SPOTS[i][1] * ph, a: (i / HITS.length) * TAU + 0.3, r: ph * (0.42 + (i % 3) * 0.06), t0: h });
    });

    // the Merging's power: she glows from within while the fight lasts, brighter with every blow
    const flare = HITS.reduce((m, h) => Math.max(m, Math.exp(-(((tt - h - 0.12) / 0.12) ** 2))), 0);
    glow(ctx, x, gy, ph * 0.7, SPECTRE, merged * 0.14, false);
    // her, braced, then bent double
    const herBox: Box = [x - ph * 0.32, gy - ph * 1.02, ph * 0.8, ph * 1.04];
    const paintHer = (c: C2) => paintPerson(c, x, gy, ph, 1, { reach: 0.5 - kneel * 0.4, sword: lerp(-0.25, 1.25, kneel), bow: kneel * 0.55, drop: kneel * 16, hem: Math.sin(t * 2) * 1.2 });
    rimmed(ctx, dpr, herBox, paintHer, '#08070c', [
      { dx: 1, dy: -0.3, col: SPECTRE, a: merged * (0.55 + flare * 0.5) },
      { dx: -1, dy: -0.4, col: [230, 130, 80], a: 0.15 },
      { dx: 0.6, dy: -0.8, col: WOUND, a: pain * 0.9 },
    ]);
    if (merged > 0.01) spectre(ctx, dpr, herBox, paintHer, { a: merged * (0.7 + flare * 0.45), t, mist: 0.4, coreAt: [x, gy - ph * 0.6], coreR: ph * 0.4 });
    // the blows: bright arcs from off to the right
    HITS.forEach((h, i) => {
      const d = tt - h;
      if (d < 0 || d > 0.3) return;
      const ex = x + SPOTS[i][0] * ph;
      const ey = gy - SPOTS[i][1] * ph;
      const k = smooth(0, 0.12, d);
      ctx.beginPath();
      ctx.arc(ex + ph * 0.32, ey - ph * 0.05 * (i % 2 ? 1 : -1), ph * 0.32, Math.PI * (0.85 - 0.25 * k), Math.PI * (1.15 + 0.1 * k));
      bloom(ctx, WARM, (1 - d / 0.3) * 0.8, 1.1);
      if (dt && d < dt * 1.5) {
        for (let j = 0; j < 10; j++) {
          const a = Math.PI + (rnd() - 0.5) * 1.6;
          const v = 40 + rnd() * 90;
          sparks.push({ x: ex, y: ey, vx: Math.cos(a) * v * -1, vy: Math.sin(a) * v - 20, life: 0.5, max: 0.5, r: 1.6 + rnd() * 1.6 });
        }
      }
    });
    // what she does not feel yet: each wound held off, circling her as an ember
    const cx = x;
    const cy = gy - ph * 0.55;
    for (const w of held) {
      const age = tt - w.t0;
      const out = smooth(0, 0.5, age);
      const orbit = w.a + age * 0.9 * merged;
      const ox = cx + Math.cos(orbit) * w.r * 0.7;
      const oy = cy + Math.sin(orbit) * w.r * 0.42;
      const tremble = (1 - merged) * Math.sin(t * 40 + w.a * 3) * 2;
      let ex = lerp(w.hx, ox, out) + tremble;
      let ey = lerp(w.hy, oy, out);
      // when the fight is over, they all come home at once
      ex = lerp(ex, w.hx, strike);
      ey = lerp(ey, w.hy - kneel * 0.1 * ph, strike);
      const a = (1 - smooth(6.6, 6.75, tt)) * (0.55 + 0.2 * Math.sin(t * 5 + w.a));
      glow(ctx, ex, ey, 9, WOUND, a);
      glow(ctx, ex, ey, 22, WOUND, a * 0.35, false);
      if (strike > 0 && strike < 1) {
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(lerp(ex, ox, 0.3), lerp(ey, oy, 0.3));
        bloom(ctx, WOUND, 0.5 * (1 - strike), 1);
      }
      // and stay on her as wounds
      if (tt > 6.6) glow(ctx, w.hx + Math.sin(w.a) * 2, w.hy + kneel * 0.12 * ph, 5, WOUND, pain * 0.8);
    }
    // the moment it all arrives
    const hit = Math.exp(-(((tt - 6.62) / 0.1) ** 2));
    if (hit > 0.01) {
      glow(ctx, cx, cy + ph * 0.1, ph * 0.9, WOUND, hit * 0.6, false);
      ctx.beginPath();
      ctx.arc(cx, cy + ph * 0.1, ph * (0.3 + (tt - 6.5) * 2.5), 0, TAU);
      bloom(ctx, WOUND, hit * 0.5, 1);
    }
    if (dt) {
      for (const sp of sparks) {
        sp.life -= dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 160 * dt;
      }
      sparks = sparks.filter((sp) => sp.life > 0);
    }
    for (const sp of sparks) glow(ctx, sp.x, sp.y, sp.r * 2, WARM, sp.life / sp.max);
    // the red of it lingers at the edges
    if (pain > 0.01) vignette(ctx, W, H, 0.45 * pain, '90,14,10');
    vignette(ctx, W, H, 0.6);
    const fade = smooth(0, 0.4, tt) * (1 - smooth(10.1, 10.5, tt));
    if (fade < 1) {
      ctx.fillStyle = `rgba(6,6,10,${1 - fade})`;
      ctx.fillRect(0, 0, W, H);
    }
  };
  mount(box, render, 6.9);
}

/* =====================================================================
   5. Light and Shadow — one Totem, seen by the two branches of the church
   ===================================================================== */
const SEAM: [number, number][] = [
  [0, 0],
  [0.05, 0.12],
  [-0.04, 0.24],
  [0.06, 0.38],
  [-0.03, 0.52],
  [0.05, 0.66],
  [-0.05, 0.8],
  [0.03, 0.92],
  [0, 1],
];
function faith(box: HTMLElement) {
  const A = newCanvas();
  const B = newCanvas();
  const bgA = layer(10);
  const bgB = layer(10);
  const dustA = makeMotes(26, 88, [WARM, CANDLE]);
  const dustB = makeMotes(22, 89, [ICE, SILVER]);
  const render: Render = (ctx, W, H, t, dt, P, dpr) => {
    const gy = H * 0.8;
    const ph = H * 0.56;
    const px = W * 0.38;
    const fx = W * 0.6;
    const fs = (ph / 100) * 1.05;
    for (const cv of [A, B]) {
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
    }
    const breath = Math.sin(t * 1.4);
    const foxPaint = (c: C2) => {
      c.translate(fx, gy);
      c.scale(-fs, fs);
      paintFox(c, breath);
    };
    const foxBox: Box = [fx - 30 * fs, gy - 58 * fs, 60 * fs, 62 * fs];
    const personBox: Box = [px - ph * 0.3, gy - ph * 1.02, ph * 0.66, ph * 1.04];
    const personPaint = (c: C2) => paintPerson(c, px, gy, ph, 1, { reach: 0.1, hem: Math.sin(t * 1.1) * 1 });

    /* Light: warm air, a high window, shafts of light; the Totem bright and haloed */
    const a = A.getContext('2d')!;
    a.setTransform(dpr, 0, 0, dpr, 0, 0);
    a.globalCompositeOperation = 'source-over';
    a.globalAlpha = 1;
    a.clearRect(0, 0, W, H);
    bgA(W, H, dpr, (c) => {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#16110c');
      g.addColorStop(0.7, '#2c2217');
      g.addColorStop(1, '#130f0b');
      c.fillStyle = g;
      c.fillRect(-10, -10, W + 20, H + 20);
      // a tall pointed window high on the left
      const wx = W * 0.14;
      const wy = H * 0.1;
      const ww = W * 0.07;
      const wh = H * 0.36;
      c.beginPath();
      c.moveTo(wx, wy + wh);
      c.lineTo(wx, wy + ww * 0.9);
      c.quadraticCurveTo(wx, wy, wx + ww / 2, wy - ww * 0.2);
      c.quadraticCurveTo(wx + ww, wy, wx + ww, wy + ww * 0.9);
      c.lineTo(wx + ww, wy + wh);
      c.closePath();
      c.fillStyle = 'rgba(255,236,200,0.85)';
      c.fill();
      c.strokeStyle = '#140f0a';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(wx + ww / 2, wy);
      c.lineTo(wx + ww / 2, wy + wh);
      c.moveTo(wx, wy + wh * 0.5);
      c.lineTo(wx + ww, wy + wh * 0.5);
      c.stroke();
      glow(c, wx + ww / 2, wy + wh / 2, wh * 0.9, CANDLE, 0.35, false);
      // the floor, lit where the light falls
      c.fillStyle = '#100c08';
      c.fillRect(-10, gy, W + 20, H);
      const fl = c.createRadialGradient(W * 0.48, gy + 6, 0, W * 0.48, gy + 6, W * 0.4);
      fl.addColorStop(0, 'rgba(240,196,120,0.3)');
      fl.addColorStop(1, 'rgba(240,196,120,0)');
      c.fillStyle = fl;
      c.fillRect(-10, gy, W + 20, H);
    }).put(a, P.x * 3, P.y * 2);
    // shafts of light from the window down across them
    a.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const sh = 0.5 + 0.5 * Math.sin(t * 0.7 + i * 1.7);
      const x0 = W * (0.15 + i * 0.016);
      const g = a.createLinearGradient(x0, H * 0.12, W * 0.6, gy);
      g.addColorStop(0, `rgba(250,220,160,${0.1 + sh * 0.06})`);
      g.addColorStop(1, 'rgba(250,220,160,0)');
      a.fillStyle = g;
      a.beginPath();
      a.moveTo(x0, H * 0.14 + i * 6);
      a.lineTo(x0 + W * 0.03, H * 0.14 + i * 6);
      a.lineTo(W * (0.62 + i * 0.06), gy + 4);
      a.lineTo(W * (0.42 + i * 0.05), gy + 4);
      a.closePath();
      a.fill();
    }
    a.globalCompositeOperation = 'source-over';
    drawMotes(a, dustA, W, H, t, dt, P, -1, 0.5, 0.9);
    glow(a, fx, gy - 30 * fs, 70 * fs, CANDLE, 0.25, false);
    rimmed(a, dpr, personBox, personPaint, '#120d09', [
      { dx: -0.7, dy: -0.7, col: CANDLE, a: 0.9 },
      { dx: 1, dy: -0.2, col: WARM, a: 0.35 },
    ]);
    spectre(a, dpr, foxBox, foxPaint, { a: 1, t, col: [246, 226, 190], core: [255, 248, 232], coreAt: [fx, gy - 26 * fs], coreR: 34 * fs });
    vignette(a, W, H, 0.55, '10,7,4');

    /* Shadow: cold dark; the same pair, the Totem a dark shape with a cold edge and two lit eyes; long shadows */
    const b = B.getContext('2d')!;
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    b.globalCompositeOperation = 'source-over';
    b.globalAlpha = 1;
    b.clearRect(0, 0, W, H);
    bgB(W, H, dpr, (c) => {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#05060b');
      g.addColorStop(0.7, '#121726');
      g.addColorStop(1, '#07080d');
      c.fillStyle = g;
      c.fillRect(-10, -10, W + 20, H + 20);
      // a thin cold light from low on the right
      glow(c, W * 1.02, gy - H * 0.1, H * 0.7, [120, 150, 210], 0.26, false);
      // the floor catches that light: pale slate on the right, fading to the left
      const fl = c.createLinearGradient(W, 0, 0, 0);
      fl.addColorStop(0, '#2a3550');
      fl.addColorStop(0.55, '#161d2e');
      fl.addColorStop(1, '#0a0d16');
      c.fillStyle = fl;
      c.fillRect(-10, gy, W + 20, H);
      const fv = c.createLinearGradient(0, gy, 0, H);
      fv.addColorStop(0, 'rgba(5,6,10,0)');
      fv.addColorStop(1, 'rgba(5,6,10,0.6)');
      c.fillStyle = fv;
      c.fillRect(-10, gy, W + 20, H);
      c.strokeStyle = 'rgba(190,214,250,0.22)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, gy + 0.5);
      c.lineTo(W, gy + 0.5);
      c.stroke();
    }).put(b, P.x * 3, P.y * 2);
    // long shadows thrown across the floor, away from the low light
    b.save();
    b.translate(0, gy);
    b.transform(1, 0, 1.6, -0.26, 0, 0);
    b.translate(0, -gy);
    b.globalAlpha = 0.9;
    b.fillStyle = '#020306';
    paintPerson(b, px, gy, ph, 1, { reach: 0.1 });
    b.translate(fx, gy);
    b.scale(-fs, fs);
    paintFox(b, breath);
    b.restore();
    b.globalAlpha = 1;
    drawMotes(b, dustB, W, H, t, dt, P, 1, 0.6, 0.8);
    rimmed(b, dpr, personBox, personPaint, '#06070c', [{ dx: 1, dy: -0.4, col: ICE, a: 0.4 }]);
    spectre(b, dpr, foxBox, foxPaint, { a: 1, t, col: [60, 72, 104], dark: true, mist: 0.6 });
    rimmed(b, dpr, foxBox, foxPaint, 'rgba(0,0,0,0)', [{ dx: 1, dy: -0.5, col: ICE, a: 0.9 }]);
    const eyeX = fx - 18 * fs;
    const eyeY = gy - 46 * fs + breath * 0.8 * fs;
    glow(b, eyeX, eyeY, 3.5, ICE, 0.9 + 0.1 * Math.sin(t * 3));
    vignette(b, W, H, 0.6);

    /* the two views meet along a crack that wanders across the picture */
    const sx = W * (0.5 + 0.27 * Math.sin(t * 0.32));
    const seam = (c: C2) => {
      c.beginPath();
      SEAM.forEach(([dx, dy], i) => {
        const x = sx + dx * W * 0.35;
        const y = -6 + dy * (H + 12);
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      });
    };
    ctx.drawImage(B, 0, 0, W, H);
    ctx.save();
    seam(ctx);
    ctx.lineTo(-10, H + 10);
    ctx.lineTo(-10, -10);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(A, 0, 0, W, H);
    ctx.restore();
    seam(ctx);
    bloom(ctx, WARM, 0.6, 1);
    glow(ctx, sx, H * 0.5, H * 0.5, WARM, 0.06, false);
  };
  mount(box, render, 1.6);
}

const builders: Record<string, (box: HTMLElement) => void> = { thread, merging, eyes, price, faith };

export function initThread(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('[data-thread-pic]').forEach((box) => builders[box.dataset.threadPic!]?.(box));
}
