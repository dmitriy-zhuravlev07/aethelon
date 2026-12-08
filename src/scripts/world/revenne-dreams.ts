import { mulberry32, clamp, lerp } from '../core';
import { TAU, rgba, mix, smooth, newCanvas, glow, makeBloom, vignette as kitVignette, makeMotes, layer, mount, type C2, type Mote, type Par, type Render, type RGB } from './canvas-kit';
import type { ThingId } from '~/i18n/revenne/dreams.en';

/**
 * Living pictures for the "How dreams are worked" bento. Every cell is one canvas, drawn in the same manner as the
 * other worlds' bentos: a deep backdrop with a little parallax, dark figures lit along one edge, and additive light.
 * Revenne's own colours: ultramarine night, pearl and rose of the Reverie, gold as the metal.
 */

const PEARL: RGB = [236, 230, 218];
const ROSE: RGB = [232, 186, 182];
const DAWN: RGB = [242, 212, 180];
const GOLD: RGB = [220, 191, 130];
const CANDLE: RGB = [246, 200, 130];
const MOON: RGB = [196, 210, 246];
const WAX: RGB = [170, 52, 62];

const approach = (v: number, to: number, rate: number, dt: number) => to + (v - to) * Math.exp(-rate * dt);

/* ---------- light ---------- */
/** Stroke the current path as light: a wide haze, a halo and a fine core (Revenne's strengths, thin by default). */
const kitBloom = makeBloom(0.06, 0.18, 0.4);
const bloom = (ctx: C2, c: RGB, a: number, w = 1, core?: RGB) => kitBloom(ctx, c, a, w, core);
/** the edges darkened to night, the clear middle a little high */
const vignette = (ctx: C2, W: number, H: number, a = 0.6, col = '4,5,20') => kitVignette(ctx, W, H, a, col, 0.48, 0.3);
/** Revenne's dust rises a little slower than the shared one, and can be kept to a band of the picture (y0..y1) */
function drawMotes(ctx: C2, ms: Mote[], W: number, H: number, t: number, dt: number, P: Par, alpha = 1, y0 = 0, y1 = 1) {
  for (const m of ms) {
    if (dt) {
      m.y -= (0.01 + 0.025 * m.z) * dt;
      m.x += Math.sin(t * 0.4 + m.ph) * 0.006 * dt;
      if (m.y < -0.05) {
        m.y = 1.05;
        m.x = Math.random();
      }
    }
    const x = m.x * W + P.x * (3 + m.z * 12);
    const y = (y0 + m.y * (y1 - y0)) * H + P.y * (2 + m.z * 6);
    const tw = 0.6 + 0.4 * Math.sin(t * 1.3 + m.ph);
    if (m.z > 0.8) glow(ctx, x, y, 5 + m.z * 7, m.c, alpha * 0.14 * tw, false);
    else glow(ctx, x, y, 1.6 + m.z * 3.6, m.c, alpha * (0.65 - m.z * 0.45) * tw);
  }
}

/* ---------- dark silhouettes lit along one edge ---------- */
type Paint = (c: C2) => void;
type Box = [number, number, number, number];
const POOL = { m: newCanvas(), t: newCanvas() };
function maskOf(dpr: number, b: Box, paint: Paint) {
  const pad = 16;
  const w = Math.ceil((b[2] + pad * 2) * dpr);
  const h = Math.ceil((b[3] + pad * 2) * dpr);
  for (const c of [POOL.m, POOL.t]) {
    if (c.width < w || c.height < h) {
      c.width = Math.max(c.width, w);
      c.height = Math.max(c.height, h);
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
type Rim = { dx: number; dy: number; col: RGB; a: number };
function rimmed(ctx: C2, dpr: number, b: Box, paint: Paint, fill: string, rims: Rim[], alpha = 1) {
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
  ctx.save();
  ctx.globalAlpha = alpha;
  put(ctx, POOL.t, q);
  ctx.restore();
  for (const rim of rims) {
    if (rim.a * alpha <= 0.01) continue;
    const r = 2 * dpr;
    t.clearRect(0, 0, POOL.t.width, POOL.t.height);
    t.drawImage(POOL.m, 0, 0);
    t.globalCompositeOperation = 'source-in';
    t.fillStyle = rgba(rim.col, 1);
    t.fillRect(0, 0, q.w, q.h);
    t.globalCompositeOperation = 'destination-out';
    t.drawImage(POOL.m, -rim.dx * r, -rim.dy * r);
    t.globalCompositeOperation = 'source-over';
    halo(ctx, dpr, q, POOL.t, rim.col, rim.a * alpha * 0.7, 6);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, rim.a * alpha);
    put(ctx, POOL.t, q);
    ctx.restore();
  }
}

/* ---------- a person of the eighteenth century: feet at the origin, facing +x, 100 units tall ---------- */
type Pose = { lunge?: number; arm?: number; sword?: number; blade?: number; lean?: number; drop?: number; back?: number };
function paintFigure(c: C2, x: number, gy: number, h: number, dir: number, p: Pose) {
  const s = h / 100;
  const st = p.lunge ?? 0;
  const lean = p.lean ?? 0;
  const drop = (p.drop ?? 0) + st * 8;
  c.save();
  c.translate(x, gy);
  c.scale(s * dir, s);
  // legs: breeches to the knee, stockings, buckled shoes
  const hip: [number, number] = [0, -46 + drop];
  const fF: [number, number] = [6 + st * 24, 0];
  const fB: [number, number] = [-4 - st * 16, 0];
  const kF: [number, number] = [(hip[0] + fF[0]) / 2 + 4 + st * 4, -23 + drop * 0.5];
  const kB: [number, number] = [(hip[0] + fB[0]) / 2 - 1, -23 + drop * 0.3];
  for (const [k, f] of [
    [kB, fB],
    [kF, fF],
  ] as [[number, number], [number, number]][]) {
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(hip[0], hip[1]);
    c.lineTo(k[0], k[1]);
    c.stroke();
    c.lineWidth = 4.6;
    c.beginPath();
    c.moveTo(k[0], k[1]);
    c.lineTo(f[0], f[1] - 2);
    c.stroke();
    c.beginPath();
    c.moveTo(f[0] - 2.5, f[1]);
    c.lineTo(f[0] + 6, f[1]);
    c.lineTo(f[0] + 4.5, f[1] - 3);
    c.lineTo(f[0] - 2, f[1] - 3.2);
    c.closePath();
    c.fill();
  }
  // the upper body leans at the hip
  c.translate(hip[0], hip[1]);
  c.rotate(lean);
  c.translate(-hip[0], 46);
  // frock coat: fitted to the waist, skirts flaring to the knee
  c.beginPath();
  c.moveTo(-7, -50);
  c.bezierCurveTo(-11, -42, -16, -34, -17, -27);
  c.quadraticCurveTo(-4, -24, 13, -28);
  c.bezierCurveTo(10, -36, 8, -44, 7, -50);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(-7.5, -79);
  c.bezierCurveTo(-9.4, -72, -8.8, -60, -7, -49);
  c.lineTo(7, -49);
  c.bezierCurveTo(8.4, -58, 9.6, -67, 8.4, -74);
  c.bezierCurveTo(7.6, -78.5, 5.6, -80.5, 2.4, -81);
  c.closePath();
  c.fill();
  // jabot, head, a queue tied with a ribbon
  c.beginPath();
  c.moveTo(4, -80);
  c.lineTo(9.5, -76);
  c.lineTo(5, -72);
  c.closePath();
  c.fill();
  c.beginPath();
  c.ellipse(3, -89.5, 5, 6.2, 0.1, 0, TAU);
  c.fill();
  c.beginPath();
  c.moveTo(-1.5, -91);
  c.quadraticCurveTo(-6, -90, -7, -84);
  c.lineTo(-5, -84);
  c.quadraticCurveTo(-4, -88, -1, -88.5);
  c.fill();
  // the off arm: raised behind for balance when fencing, at the side otherwise
  const back = p.back ?? 0;
  c.lineWidth = 4.2;
  c.beginPath();
  c.moveTo(-3, -76);
  c.lineTo(lerp(-4, -13, back), lerp(-62, -84, back));
  c.lineTo(lerp(-3, -10, back), lerp(-50, -96, back));
  c.stroke();
  // the sword arm and, if there is one, the blade
  const a = p.arm ?? 1.25;
  const ex = 3 + Math.cos(a) * 13;
  const ey = -76 + Math.sin(a) * 13;
  const hx = ex + Math.cos(a - 0.15) * 14;
  const hy = ey + Math.sin(a - 0.15) * 14;
  c.lineWidth = 4.2;
  c.beginPath();
  c.moveTo(3, -76);
  c.lineTo(ex, ey);
  c.lineTo(hx, hy);
  c.stroke();
  c.beginPath();
  c.arc(hx, hy, 2.2, 0, TAU);
  c.fill();
  if (p.sword !== undefined && (p.blade ?? 1) > 0.01) {
    const sa = p.sword;
    const L = 42 * (p.blade ?? 1);
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(hx, hy);
    c.lineTo(hx + Math.cos(sa) * L, hy + Math.sin(sa) * L);
    c.stroke();
    c.lineWidth = 2;
    c.beginPath();
    c.arc(hx + Math.cos(sa) * 2, hy + Math.sin(sa) * 2, 3, sa + 1.2, sa + 5.1);
    c.stroke();
  }
  c.restore();
}
/** Where a point along the sword lies in the picture: len 0 is the hand, 1 the tip. */
function tipOf(x: number, gy: number, h: number, dir: number, p: Pose, len = 1): [number, number] {
  const s = h / 100;
  const drop = (p.drop ?? 0) + (p.lunge ?? 0) * 8;
  const a = p.arm ?? 1.25;
  const ex = 3 + Math.cos(a) * 13;
  const ey = -76 + Math.sin(a) * 13;
  const L = 42 * (p.blade ?? 1) * len;
  const qx = ex + Math.cos(a - 0.15) * 14 + Math.cos(p.sword ?? 0) * L;
  const qy = ey + Math.sin(a - 0.15) * 14 + Math.sin(p.sword ?? 0) * L;
  // the upper body turns about the hip and sinks with it
  const lean = p.lean ?? 0;
  const ry = qy + 46;
  const lx = qx * Math.cos(lean) - ry * Math.sin(lean);
  const ly = qx * Math.sin(lean) + ry * Math.cos(lean) - 46 + drop;
  return [x + lx * s * dir, gy + ly * s];
}

/* =====================================================================
   1. Brought out — the reader carries a thing down out of the Reverie
   ===================================================================== */
const THINGS: ThingId[] = ['lantern', 'key', 'mirror'];
/** Each thing, standing on y = 0, about 50 units tall. */
function thingPath(c: C2, id: ThingId) {
  c.beginPath();
  if (id === 'lantern') {
    c.moveTo(-3, -48);
    c.arc(0, -50, 3, Math.PI * 0.7, Math.PI * 2.3);
    c.moveTo(-11, -38);
    c.lineTo(0, -46);
    c.lineTo(11, -38);
    c.closePath();
    c.moveTo(-9, -37);
    c.lineTo(9, -37);
    c.lineTo(7, -10);
    c.lineTo(-7, -10);
    c.closePath();
    c.moveTo(-8, -10);
    c.lineTo(8, -10);
    c.lineTo(3, -3);
    c.lineTo(0, 0);
    c.lineTo(-3, -3);
    c.closePath();
  } else if (id === 'key') {
    c.arc(0, -40, 10, 0, TAU);
    c.moveTo(-2, -30);
    c.lineTo(2, -30);
    c.lineTo(2, 0);
    c.lineTo(-2, 0);
    c.closePath();
    c.moveTo(2, -10);
    c.lineTo(10, -10);
    c.lineTo(10, -6);
    c.lineTo(7, -6);
    c.lineTo(7, -3);
    c.lineTo(10, -3);
    c.lineTo(10, 0);
    c.lineTo(2, 0);
    c.closePath();
  } else {
    c.ellipse(0, -28, 14, 19, 0, 0, TAU);
    c.moveTo(-9, -9);
    c.lineTo(-12, 0);
    c.lineTo(-8, 0);
    c.lineTo(-5, -9);
    c.closePath();
    c.moveTo(9, -9);
    c.lineTo(12, 0);
    c.lineTo(8, 0);
    c.lineTo(5, -9);
    c.closePath();
  }
}
/** The real thing: gilded edges and its own details. */
function paintReal(c: C2, id: ThingId, t: number) {
  c.lineJoin = 'round';
  if (id === 'lantern') {
    thingPath(c, id);
    c.fillStyle = '#1a1c30';
    c.fill('evenodd');
    // the glass, lit
    const g = c.createLinearGradient(0, -37, 0, -10);
    g.addColorStop(0, 'rgba(255,224,170,0.95)');
    g.addColorStop(1, 'rgba(240,170,90,0.9)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-7, -35);
    c.lineTo(7, -35);
    c.lineTo(5.6, -12);
    c.lineTo(-5.6, -12);
    c.closePath();
    c.fill();
    c.strokeStyle = '#2a2230';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(0, -35);
    c.lineTo(0, -12);
    c.stroke();
    glow(c, 0, -23, 30 * (1 + 0.04 * Math.sin(t * 9)), CANDLE, 0.55, false);
  } else if (id === 'key') {
    const g = c.createLinearGradient(-10, -50, 10, 0);
    g.addColorStop(0, '#f6e6bd');
    g.addColorStop(0.5, '#c9a565');
    g.addColorStop(1, '#8b6f3e');
    thingPath(c, id);
    c.fillStyle = g;
    c.fill();
    c.fillStyle = '#0e1028';
    c.beginPath();
    c.arc(0, -40, 5.5, 0, TAU);
    c.fill();
  } else {
    thingPath(c, id);
    const g = c.createLinearGradient(-14, -47, 14, 0);
    g.addColorStop(0, '#f6e6bd');
    g.addColorStop(1, '#8b6f3e');
    c.fillStyle = g;
    c.fill();
    const gl = c.createLinearGradient(-10, -44, 10, -12);
    gl.addColorStop(0, '#3a4a9a');
    gl.addColorStop(0.5, '#151d52');
    gl.addColorStop(1, '#0b1034');
    c.fillStyle = gl;
    c.beginPath();
    c.ellipse(0, -28, 11, 16, 0, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(236,230,218,0.6)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-6, -36);
    c.lineTo(2, -42);
    c.stroke();
  }
  thingPath(c, id);
  c.strokeStyle = 'rgba(246,230,189,0.85)';
  c.lineWidth = 0.9;
  c.stroke();
}

type Thing = { id: ThingId; x: number; y: number; vx: number; vy: number; h: number; real: boolean; drag: boolean; home: [number, number]; ph: number; slot: number; window: number; flowAt: number; landAt: number };
function brought(box: HTMLElement) {
  const priceEl = box.querySelector<HTMLElement>('[data-price]');
  const btns = [...box.querySelectorAll<HTMLElement>('[data-thing]')];
  const dreamBg = layer(12);
  const wakeBg = layer(12);
  const dmotes = makeMotes(34, 7, [PEARL, ROSE, DAWN]);
  const rnd = mulberry32(3);
  let geo = { W: 1, H: 1, b: 0.5, ground: 1, s: 1 };
  const things: Thing[] = THINGS.map((id, i) => ({ id, x: 0, y: 0, vx: 0, vy: 0, h: 0, real: false, drag: false, home: [0.22 + i * 0.28, 0.27], ph: i * 2.1, slot: -1, window: -1, flowAt: -10, landAt: -10 }));
  // windows of the palace across the yard; some go dark as the price
  const NW = 14;
  const lit: number[] = Array.from({ length: NW }, () => 1);
  const litT: number[] = Array.from({ length: NW }, () => 1);
  const SLOTS = [0.22, 0.5, 0.78];
  let priceTimer = 0;
  let sparks: { x: number; y: number; vx: number; vy: number; life: number; max: number; c: RGB }[] = [];
  let touched = false;
  let demoAt = 2.2;
  let demoBack = 0;
  let T = 0;

  const winAt = (i: number): [number, number, number, number] => {
    const { W, H, b } = geo;
    const cols = 7;
    const ww = Math.min(W * 0.03, H * 0.04);
    const wh = ww * 2.1;
    return [W * (0.08 + (i % cols) * (0.84 / (cols - 1))), b + H * 0.05 + wh * 1.1 + Math.floor(i / cols) * wh * 1.7, ww, wh];
  };
  const slotX = (k: number) => SLOTS[k] * geo.W;
  const plinthTop = () => geo.ground - geo.H * 0.075;
  const freeSlot = (x: number, self: Thing) => {
    let best = -1;
    let d = Infinity;
    SLOTS.forEach((_, k) => {
      if (things.some((o) => o !== self && o.real && o.slot === k)) return;
      const dd = Math.abs(slotX(k) - x);
      if (dd < d) {
        d = dd;
        best = k;
      }
    });
    return best;
  };
  const showPrice = () => {
    if (!priceEl) return;
    priceEl.classList.add('is-on');
    window.clearTimeout(priceTimer);
    priceTimer = window.setTimeout(() => priceEl.classList.remove('is-on'), 4200);
  };
  const makeReal = (th: Thing) => {
    if (th.real) return;
    const k = freeSlot(th.x, th);
    if (k < 0) return;
    th.real = true;
    th.slot = k;
    th.flowAt = T;
    // the price: the light of a window somewhere is drawn off into the new thing
    const free = litT.map((v, i) => (v > 0.5 ? i : -1)).filter((i) => i >= 0);
    if (free.length) {
      const w = free[Math.floor(rnd() * free.length)];
      litT[w] = 0;
      th.window = w;
    }
    showPrice();
  };
  const unmake = (th: Thing) => {
    if (!th.real) return;
    th.real = false;
    th.slot = -1;
    if (th.window >= 0) litT[th.window] = 1;
    th.window = -1;
  };

  const render: Render = (ctx, W, H, t, dt, P, dpr) => {
    T = t;
    const b = H * 0.46;
    const ground = H * 0.9;
    const s = Math.min(W, H) / 300;
    geo = { W, H, b, ground, s };
    const sc = s * 1.35;

    /* the Reverie above: a dawn sky of painted cloud, soft-edged */
    dreamBg(W, H, dpr, (c) => {
      const g = c.createLinearGradient(0, -12, 0, b + 20);
      g.addColorStop(0, '#2f4285');
      g.addColorStop(0.55, '#8f9cc4');
      g.addColorStop(0.85, '#d9b4ab');
      g.addColorStop(1, '#ecd0ba');
      c.fillStyle = g;
      c.fillRect(-12, -12, W + 24, b + 40);
      const r = mulberry32(17);
      for (let i = 0; i < 10; i++) {
        const x = r() * W;
        const y = b * (0.3 + r() * 0.65);
        const rr = W * (0.06 + r() * 0.06);
        for (let k = 0; k < 5; k++) glow(c, x + (k - 2) * rr * 0.55, y + Math.sin(k * 2.1) * rr * 0.14, rr * (0.7 + (k % 2) * 0.35), PEARL, 0.09, false);
      }
      glow(c, W * 0.7, b, W * 0.3, DAWN, 0.14, false);
    }).put(ctx, P.x * 5, P.y * 3);
    drawMotes(ctx, dmotes, W, H, t, dt, P, 0.8, 0, 0.46);

    /* the waking world below: a palace front at night, a paved yard with three plinths */
    ctx.save();
    ctx.beginPath();
    ctx.rect(-20, b, W + 40, H);
    ctx.clip();
    wakeBg(W, H, dpr, (c) => {
      const g = c.createLinearGradient(0, b, 0, H);
      g.addColorStop(0, '#0c1238');
      g.addColorStop(1, '#05061a');
      c.fillStyle = g;
      c.fillRect(-12, b - 12, W + 24, H - b + 24);
      const fy = b + H * 0.05;
      const fh = H * 0.25;
      c.fillStyle = '#080b26';
      c.fillRect(-12, fy, W + 24, fh);
      // balustrade along the roof
      c.strokeStyle = 'rgba(220,191,130,0.28)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-12, fy);
      c.lineTo(W + 12, fy);
      c.moveTo(-12, fy - H * 0.018);
      c.lineTo(W + 12, fy - H * 0.018);
      c.stroke();
      c.strokeStyle = 'rgba(220,191,130,0.14)';
      c.beginPath();
      for (let x = 0; x < W; x += Math.max(5, W * 0.014)) {
        c.moveTo(x, fy);
        c.lineTo(x, fy - H * 0.018);
      }
      c.stroke();
      // pilasters between the bays
      c.strokeStyle = 'rgba(150,170,230,0.1)';
      for (let i = 0; i < 8; i++) {
        const x = W * (0.08 + (i - 0.5) * (0.84 / 6));
        c.beginPath();
        c.moveTo(x, fy);
        c.lineTo(x, fy + fh);
        c.stroke();
      }
      // the yard: flagstones in perspective
      const hz = fy + fh;
      c.strokeStyle = 'rgba(220,191,130,0.3)';
      c.beginPath();
      c.moveTo(-12, hz);
      c.lineTo(W + 12, hz);
      c.stroke();
      c.strokeStyle = 'rgba(150,170,230,0.06)';
      for (let i = -6; i <= 6; i++) {
        c.beginPath();
        c.moveTo(W / 2 + i * W * 0.05, hz);
        c.lineTo(W / 2 + i * W * 0.16, H + 12);
        c.stroke();
      }
      for (let k = 1; k < 5; k++) {
        const y = hz + (H - hz) * (k / 5) ** 1.4;
        c.beginPath();
        c.moveTo(-12, y);
        c.lineTo(W + 12, y);
        c.stroke();
      }
    }).put(ctx, P.x * 2, P.y * 1);
    for (let i = 0; i < NW; i++) {
      lit[i] = dt ? approach(lit[i], litT[i], litT[i] < lit[i] ? 1.1 : 2, dt) : litT[i];
      const [cx, cy, ww, wh] = winAt(i);
      ctx.fillStyle = rgba(mix([12, 16, 44], [236, 180, 112], lit[i]), 0.95);
      ctx.beginPath();
      ctx.moveTo(cx - ww / 2, cy + wh / 2);
      ctx.lineTo(cx - ww / 2, cy - wh / 2 + ww / 2);
      ctx.arc(cx, cy - wh / 2 + ww / 2, ww / 2, Math.PI, 0);
      ctx.lineTo(cx + ww / 2, cy + wh / 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,10,34,0.9)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy - wh / 2);
      ctx.lineTo(cx, cy + wh / 2);
      ctx.moveTo(cx - ww / 2, cy + wh * 0.05);
      ctx.lineTo(cx + ww / 2, cy + wh * 0.05);
      ctx.stroke();
      glow(ctx, cx, cy, ww * 2.2, CANDLE, 0.3 * lit[i], false);
    }
    // the plinths; the nearest free one lights up while a thing is carried over the yard
    const carried = things.find((q) => q.drag && q.y > b + H * 0.04);
    const target = carried ? freeSlot(carried.x, carried) : -1;
    SLOTS.forEach((_, k) => {
      const x = slotX(k);
      const top = plinthTop();
      const pw = 34 * s;
      ctx.fillStyle = '#0d1236';
      ctx.fillRect(x - pw / 2, top, pw, ground - top);
      ctx.fillRect(x - pw * 0.62, top - 3 * s, pw * 1.24, 3 * s);
      ctx.fillRect(x - pw * 0.62, ground - 3 * s, pw * 1.24, 3 * s);
      ctx.beginPath();
      ctx.moveTo(x - pw * 0.62, top - 3 * s);
      ctx.lineTo(x + pw * 0.62, top - 3 * s);
      bloom(ctx, GOLD, k === target ? 0.8 : 0.3, 0.8);
      if (k === target) glow(ctx, x, top - 20 * s, 50 * s, DAWN, 0.25, false);
    });
    ctx.restore();

    /* the edge of sleep between them: a soft, breathing seam */
    const seam = ctx.createLinearGradient(0, b - H * 0.06, 0, b + H * 0.05);
    seam.addColorStop(0, 'rgba(243,217,196,0)');
    seam.addColorStop(0.55, 'rgba(243,217,196,0.35)');
    seam.addColorStop(1, 'rgba(12,18,56,0)');
    ctx.fillStyle = seam;
    ctx.fillRect(0, b - H * 0.06, W, H * 0.11);
    ctx.beginPath();
    for (let x = 0; x <= W; x += 6) {
      const y = b + Math.sin(x * 0.03 + t * 1.2) * 2 + Math.sin(x * 0.011 - t * 0.7) * 2.5;
      if (x) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    bloom(ctx, PEARL, 0.4, 0.9);

    // the demo: until the reader touches it, the lantern comes down by itself, and later goes back
    if (!touched && dt) {
      const L = things[0];
      if (t > demoAt && !demoBack && !L.real) {
        demoBack = t + 6;
        autoBring(L);
      } else if (demoBack && t > demoBack) {
        demoBack = 0;
        demoAt = t + 5;
        autoReturn(L);
      }
    }

    /* the things */
    for (const th of things) {
      const hx = th.home[0] * W;
      const hy = th.home[1] * H + 25 * sc;
      if (!th.x && !th.y) {
        th.x = hx;
        th.y = hy;
      }
      // where it is going: its plinth if it is real, home in the dream if not
      if (!th.drag) {
        const tx = th.real ? slotX(th.slot) : hx;
        const ty = th.real ? plinthTop() - 3 * s : hy;
        if (dt) {
          th.vx += (34 * (tx - th.x) - 10 * th.vx) * dt;
          th.vy += (34 * (ty - th.y) - 10 * th.vy) * dt;
          th.x += th.vx * dt;
          th.y += th.vy * dt;
        } else {
          th.x = tx;
          th.y = ty;
        }
      }
      const posH = smooth(b - H * 0.04, b + H * 0.18, th.y);
      const hT = th.real ? 1 : th.drag ? posH * 0.7 : 0;
      th.h = dt ? approach(th.h, hT, th.real ? 1.4 : 4, dt) : hT;
      const bob = Math.sin(t * 1.1 + th.ph) * 4 * (1 - th.h);
      const x = th.x;
      const y = th.y + bob;

      // the dream version: translucent pearl and rose, lit from within, its edges blurred
      const soft = 1 - th.h;
      if (soft > 0.01) {
        glow(ctx, x, y - 25 * sc, 46 * sc, mix(ROSE, DAWN, 0.5), 0.3 * soft, false);
        for (const [ox, oy, a] of [
          [0, 0, 0.55],
          [2.5, 1, 0.22],
          [-2.5, -1, 0.22],
          [0, 3, 0.16],
          [0, -3, 0.16],
        ] as [number, number, number][]) {
          ctx.save();
          ctx.translate(x + ox * sc, y + oy * sc);
          ctx.scale(sc, sc);
          thingPath(ctx, th.id);
          ctx.restore();
          ctx.fillStyle = rgba(mix(PEARL, ROSE, 0.3 + 0.2 * Math.sin(t + th.ph)), a * soft);
          ctx.fill('evenodd');
        }
        glow(ctx, x, y - 26 * sc, 9 * sc, [255, 246, 240], 0.5 * soft);
      }
      // the real one, coming through as it sets, with a gold line drawn round it
      if (th.h > 0.01) {
        if (th.real) {
          ctx.fillStyle = `rgba(2,3,12,${0.45 * th.h})`;
          ctx.beginPath();
          ctx.ellipse(x, plinthTop() - 2 * s, 14 * sc, 2.4 * sc, 0, 0, TAU);
          ctx.fill();
        }
        ctx.save();
        ctx.globalAlpha = th.h;
        ctx.translate(x, y);
        ctx.scale(sc, sc);
        paintReal(ctx, th.id, t);
        ctx.restore();
        const setting = th.real ? smooth(0, 1.4, t - th.flowAt) : 0;
        if (setting > 0 && setting < 1) {
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(sc, sc);
          thingPath(ctx, th.id);
          ctx.restore();
          bloom(ctx, DAWN, Math.sin(Math.PI * setting) * 0.8, 1);
        }
      }
      // the price, made visible: a stream of light leaves the window and pours into the new thing
      const fl = t - th.flowAt;
      if (th.real && th.window >= 0 && fl >= 0 && fl < 1.8) {
        const [wx, wy] = winAt(th.window);
        const ex = x;
        const ey = y - 25 * sc;
        const mx = (wx + ex) / 2;
        const my = Math.min(wy, ey) - H * 0.12;
        for (let k = 0; k < 16; k++) {
          const u = clamp(fl * 1.3 - k * 0.035);
          if (u <= 0 || u >= 1) continue;
          const px = (1 - u) * (1 - u) * wx + 2 * (1 - u) * u * mx + u * u * ex;
          const py = (1 - u) * (1 - u) * wy + 2 * (1 - u) * u * my + u * u * ey;
          glow(ctx, px, py, 3.2, CANDLE, 0.9 * Math.sin(Math.PI * u));
        }
      }
      // motes shed as it crosses the seam
      if (dt && th.drag && Math.abs(th.y - b) < H * 0.08 && rnd() < dt * 40) {
        sparks.push({ x: x + (rnd() - 0.5) * 30 * sc, y: y - rnd() * 40 * sc, vx: (rnd() - 0.5) * 20, vy: -20 - rnd() * 20, life: 0.9, max: 0.9, c: rnd() < 0.5 ? PEARL : ROSE });
      }
    }
    if (dt) {
      for (const sp of sparks) {
        sp.life -= dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
      }
      sparks = sparks.filter((sp) => sp.life > 0);
    }
    for (const sp of sparks) glow(ctx, sp.x, sp.y, 4, sp.c, sp.life / sp.max);
    vignette(ctx, W, H, 0.45);

    // the buttons sit on the things
    btns.forEach((el) => {
      const th = things.find((q) => q.id === el.dataset.thing);
      if (!th) return;
      el.style.left = `${(th.x / W) * 100}%`;
      el.style.top = `${((th.y - 25 * sc) / H) * 100}%`;
      el.style.width = `${((44 * sc) / W) * 100}%`;
      el.style.height = `${((62 * sc) / H) * 100}%`;
      el.setAttribute('aria-pressed', String(th.real));
    });
  };
  const m = mount(box, render, 3);

  /* carrying a thing down by itself (keyboard, demo) and back */
  const autoBring = (th: Thing) => {
    th.drag = false;
    makeReal(th);
  };
  const autoReturn = (th: Thing) => {
    unmake(th);
    th.vy = -200;
  };

  /* input */
  let pid = -1;
  let cur: Thing | null = null;
  let off: [number, number] = [0, 0];
  const at = (e: PointerEvent): [number, number] => {
    const r = box.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * geo.W, ((e.clientY - r.top) / r.height) * geo.H];
  };
  const touch = () => {
    touched = true;
    demoBack = 0;
  };
  btns.forEach((el) => {
    const th = things.find((q) => q.id === el.dataset.thing)!;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      touch();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* the pointer is already gone */
      }
      pid = e.pointerId;
      cur = th;
      th.drag = true;
      th.vx = th.vy = 0;
      const [x, y] = at(e);
      off = [x - th.x, y - th.y];
      box.classList.add('is-dragging');
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pid || cur !== th) return;
      const [x, y] = at(e);
      th.x = clamp(x - off[0], geo.W * 0.06, geo.W * 0.94);
      th.y = clamp(y - off[1], geo.H * 0.14, geo.ground - geo.H * 0.06);
      if (th.real && th.y < geo.b) unmake(th);
      m.repaint();
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pid || cur !== th) return;
      pid = -1;
      cur = null;
      th.drag = false;
      box.classList.remove('is-dragging');
      // across the seam it is set on a plinth and becomes real; above it, it floats home
      if (th.y > geo.b + geo.H * 0.05) makeReal(th);
      else unmake(th);
      th.vx = th.vy = 0;
      m.repaint();
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      touch();
      if (th.real) autoReturn(th);
      else autoBring(th);
      m.repaint();
    });
  });
}

/* =====================================================================
   2. A skill that fades — a power won in the Reverie, used awake, running out like sand
   ===================================================================== */
type Power = 'blade' | 'wall' | 'fire';
const POWERS: Power[] = ['blade', 'wall', 'fire'];
function skill(box: HTMLElement) {
  const dreamBg = layer(10);
  const wakeBg = layer(10);
  const rnd = mulberry32(51);
  const P_ = 10;
  type Bit = { x: number; y: number; vx: number; vy: number; life: number; max: number; c: RGB; r: number; g: number };
  let bits: Bit[] = [];
  let trail: { x: number; y: number }[] = [];
  const render: Render = (ctx, W, H, t, dt, P, dpr) => {
    const tt = t % P_;
    const power: Power = POWERS[Math.floor(t / P_) % 3] ?? 'blade';
    const gy = H * 0.86;
    const ph = H * 0.56;
    // the Reverie, then the guarded bedroom he wakes in, then back to sleep for more
    const woke = smooth(2.4, 3.0, tt) * (1 - smooth(8.4, 9.4, tt));
    if (woke < 1) {
      dreamBg(W, H, dpr, (c) => {
        const g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#34478a');
        g.addColorStop(0.6, '#a9aac2');
        g.addColorStop(1, '#e6c6b4');
        c.fillStyle = g;
        c.fillRect(-10, -10, W + 20, H + 20);
        const r = mulberry32(5);
        for (let i = 0; i < 8; i++) glow(c, r() * W, H * (0.3 + r() * 0.6), W * 0.12, PEARL, 0.14, false);
        c.strokeStyle = 'rgba(255,240,230,0.3)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-10, gy);
        c.lineTo(W + 10, gy);
        c.stroke();
      }).put(ctx, P.x * 3, P.y * 2);
    }
    if (woke > 0) {
      ctx.save();
      ctx.globalAlpha = woke;
      wakeBg(W, H, dpr, (c) => {
        const g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#05071c');
        g.addColorStop(1, '#10173e');
        c.fillStyle = g;
        c.fillRect(-10, -10, W + 20, H + 20);
        // the guarded bedroom: a row of curtained beds along the wall
        for (let i = 0; i < 4; i++) {
          const bx = W * (0.04 + i * 0.25);
          c.fillStyle = '#0b1036';
          c.fillRect(bx, gy - H * 0.34, W * 0.15, H * 0.34);
          c.strokeStyle = 'rgba(220,191,130,0.16)';
          c.lineWidth = 1;
          c.strokeRect(bx, gy - H * 0.34, W * 0.15, H * 0.34);
          c.beginPath();
          c.moveTo(bx + W * 0.075, gy - H * 0.34);
          c.lineTo(bx + W * 0.075, gy);
          c.stroke();
        }
        c.fillStyle = '#05061a';
        c.fillRect(-10, gy, W + 20, H);
        c.strokeStyle = 'rgba(220,191,130,0.25)';
        c.beginPath();
        c.moveTo(-10, gy);
        c.lineTo(W + 10, gy);
        c.stroke();
        glow(c, W * 0.92, H * 0.25, H * 0.4, MOON, 0.12, false);
      }).put(ctx, P.x * 3, P.y * 2);
      ctx.restore();
    }

    // four goes: once in the dream, twice awake (strong, then weaker), and a last try when it has run out
    const acts: [number, number, number][] = [
      [0.3, 2.2, 1],
      [3.1, 4.8, 1],
      [5.1, 6.8, 0.45],
      [7.0, 8.2, 0],
    ];
    let ai = -1;
    let k = 0;
    acts.forEach(([a, z], i) => {
      if (tt >= a && tt < z) {
        ai = i;
        k = (tt - a) / (z - a);
      }
    });
    const strength = ai >= 0 ? acts[ai][2] * (ai === 2 ? 0.75 + 0.25 * Math.sin(t * 23) : 1) : 0;
    const inDream = woke < 0.5;
    const col: RGB = inDream ? [255, 244, 236] : DAWN;
    let x = W * 0.34;
    let dir = 1;
    let pose: Pose = { arm: 1.3, back: 0 };

    if (power === 'wall') {
      // a wall across the room; he walks through it while the power lasts, and into it when it has gone
      const wx = W * 0.56;
      const ww = W * 0.06;
      const wTop = gy - H * 0.62;
      dir = ai % 2 === 0 ? 1 : -1;
      const from = dir > 0 ? W * 0.28 : W * 0.84;
      const to = dir > 0 ? W * 0.84 : W * 0.28;
      if (ai >= 0) {
        const stopAt = dir > 0 ? wx - ww / 2 - ph * 0.12 : wx + ww / 2 + ph * 0.12;
        x = lerp(from, to, k);
        if (strength <= 0.01) {
          x = dir > 0 ? Math.min(x, stopAt) : Math.max(x, stopAt);
          if (Math.abs(x - stopAt) < 1) x -= dir * Math.sin(Math.min(1, (k - 0.5) * 4) * Math.PI) * 6;
        }
      } else x = tt < 3 ? W * 0.84 : tt < 5 ? W * 0.28 : W * 0.84;
      pose = { lunge: ai >= 0 ? 0.25 + 0.2 * Math.abs(Math.sin(k * 14)) : 0, arm: 1.2, back: 0.2 };
      const inside = clamp(1 - Math.abs(x - wx) / (ww / 2 + ph * 0.18));
      rimmed(ctx, dpr, [x - ph * 0.45, gy - ph * 1.02, ph * 0.9, ph * 1.04], (c) => paintFigure(c, x, gy, ph, dir, pose), inDream ? '#2a2d55' : '#060820', [
        { dx: -dir, dy: -0.4, col: inDream ? ROSE : MOON, a: 0.4 },
        { dx: dir, dy: -0.3, col, a: inside * strength },
      ]);
      // the wall: solid, but thin as mist where he goes through it
      const wallA = 1 - inside * strength * 0.75;
      ctx.fillStyle = inDream ? `rgba(240,226,222,${0.75 * wallA})` : `rgba(26,32,80,${wallA})`;
      ctx.fillRect(wx - ww / 2, wTop, ww, gy - wTop);
      ctx.strokeStyle = inDream ? 'rgba(255,250,246,0.25)' : 'rgba(150,170,230,0.12)';
      ctx.lineWidth = 0.8;
      for (let y = wTop + 8; y < gy; y += 10) {
        ctx.beginPath();
        ctx.moveTo(wx - ww / 2, y);
        ctx.lineTo(wx + ww / 2, y);
        ctx.stroke();
      }
      if (inside > 0.01 && strength > 0.01) {
        for (let r = 0; r < 3; r++) {
          const rr = ((t * 1.6 + r / 3) % 1) * ph * 0.5;
          ctx.save();
          ctx.translate(wx, gy - ph * 0.55);
          ctx.scale(0.35, 1);
          ctx.beginPath();
          ctx.arc(0, 0, rr, 0, TAU);
          ctx.restore();
          bloom(ctx, col, inside * strength * (1 - rr / (ph * 0.5)) * 0.7, 1);
        }
      }
      if (strength <= 0.01 && ai === 3 && k > 0.45 && k < 0.6) glow(ctx, x + dir * ph * 0.1, gy - ph * 0.8, 18, ROSE, 0.6, false);
    } else {
      // blade or fire: he stands and uses it
      if (power === 'blade') {
        const cut = ai >= 0 ? smooth(0.35, 0.55, k) * (1 - smooth(0.7, 1, k)) : 0;
        pose = { lunge: cut * 0.8, arm: lerp(-0.25, 0.15, cut), sword: lerp(-0.55, 0.05, cut), blade: 0, back: 0.7, lean: cut * 0.15 };
      } else {
        pose = { lunge: 0.35, arm: -0.05, back: 0.6, lean: 0.06 };
      }
      if (ai < 0) pose = { arm: 1.3, back: 0 };
      rimmed(ctx, dpr, [x - ph * 0.3, gy - ph * 1.02, ph * 0.9, ph * 1.04], (c) => paintFigure(c, x, gy, ph, 1, pose), inDream ? '#2a2d55' : '#060820', [
        { dx: 1, dy: -0.4, col: inDream ? ROSE : MOON, a: 0.35 },
        { dx: 0.6, dy: -0.8, col, a: 0.6 * strength },
      ]);
      const [hx, hy] = tipOf(x, gy, ph, 1, { ...pose, blade: 0 }, 0);
      if (power === 'blade') {
        const bl = ai >= 0 ? strength * smooth(0, 0.25, k) : 0;
        if (bl > 0.01) {
          const [tx, ty] = tipOf(x, gy, ph, 1, { ...pose, blade: bl * 1.1 }, 1);
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(tx, ty);
          bloom(ctx, col, 0.9, 1.6, [255, 248, 230]);
          glow(ctx, tx, ty, 6, col, 0.8);
          if (dt && (pose.lunge ?? 0) > 0.4) trail.push({ x: tx, y: ty });
          // as it weakens, grains run off the tip
          if (dt && ai === 2) for (let i = 0; i < 2; i++) bits.push({ x: tx, y: ty, vx: (rnd() - 0.5) * 10, vy: rnd() * 10, life: 1.6, max: 1.6, c: GOLD, r: 1.6, g: 300 });
        } else if (ai === 3 && k > 0.3 && k < 0.5 && dt && rnd() < 0.5) {
          bits.push({ x: hx, y: hy, vx: (rnd() - 0.2) * 40, vy: -rnd() * 30, life: 0.5, max: 0.5, c: ROSE, r: 2, g: 120 });
        }
      } else if (ai >= 0) {
        // fire from the open hand: a jet when strong, a cough of sparks when it has gone
        const rate = strength > 0.01 ? 60 * strength : k > 0.3 && k < 0.45 ? 30 : 0;
        if (dt) {
          for (let i = 0; i < rate * dt * 3; i++) {
            const sp = (strength > 0.01 ? 220 : 60) * (0.6 + rnd() * 0.6);
            const a = (rnd() - 0.5) * (strength > 0.01 ? 0.25 : 0.9);
            bits.push({ x: hx, y: hy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 10, life: 0.7, max: 0.7, c: rnd() < 0.5 ? CANDLE : ROSE, r: 3 + rnd() * 3, g: -40 });
          }
        }
        if (strength > 0.01) glow(ctx, hx, hy, 14 * strength + 4, col, 0.8, false);
      }
    }
    if (dt && (power !== 'blade' || ai < 1 || (pose.lunge ?? 0) < 0.1)) trail = trail.slice(-12);
    if (trail.length > 1 && power === 'blade') {
      ctx.beginPath();
      trail.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      bloom(ctx, col, 0.4, 1.1);
    }
    if (dt) {
      if (tt < 0.2) trail = [];
      for (const b of bits) {
        b.life -= dt;
        b.vy += b.g * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.g > 200 && b.y > gy) {
          b.y = gy;
          b.vy = 0;
          b.vx = 0;
        }
      }
      bits = bits.filter((b) => b.life > 0);
    }
    for (const b of bits) glow(ctx, b.x, b.y, b.r * (b.g < 0 ? 1 + (1 - b.life / b.max) : 1), b.c, (b.life / b.max) * 0.9, b.g >= 0);

    // the hourglass: how much of the power is left
    if (woke > 0.01) {
      const left = 1 - smooth(3.1, 8.0, tt);
      const gx = W * 0.9;
      const gy0 = H * 0.12;
      const gh = Math.min(H * 0.22, 46);
      const gw = gh * 0.55;
      ctx.save();
      ctx.globalAlpha = woke;
      ctx.beginPath();
      ctx.moveTo(gx - gw / 2, gy0);
      ctx.lineTo(gx + gw / 2, gy0);
      ctx.lineTo(gx + 1.5, gy0 + gh / 2);
      ctx.lineTo(gx + gw / 2, gy0 + gh);
      ctx.lineTo(gx - gw / 2, gy0 + gh);
      ctx.lineTo(gx - 1.5, gy0 + gh / 2);
      ctx.closePath();
      bloom(ctx, GOLD, 0.7, 0.9);
      // sand above, shrinking; sand below, growing
      const top = (gh / 2) * left * 0.85;
      ctx.fillStyle = rgba(DAWN, 0.85);
      ctx.beginPath();
      ctx.moveTo(gx - (gw / 2) * (top / (gh / 2)) + 1, gy0 + gh / 2 - top);
      ctx.lineTo(gx + (gw / 2) * (top / (gh / 2)) - 1, gy0 + gh / 2 - top);
      ctx.lineTo(gx, gy0 + gh / 2 - 1);
      ctx.closePath();
      ctx.fill();
      const bot = (gh / 2) * (1 - left) * 0.85;
      ctx.beginPath();
      ctx.moveTo(gx - gw / 2 + 2, gy0 + gh - 1);
      ctx.lineTo(gx + gw / 2 - 2, gy0 + gh - 1);
      ctx.lineTo(gx + (gw / 2) * (1 - bot / (gh / 2)) - 2, gy0 + gh - bot);
      ctx.lineTo(gx - (gw / 2) * (1 - bot / (gh / 2)) + 2, gy0 + gh - bot);
      ctx.closePath();
      ctx.fill();
      if (left > 0.02 && left < 0.99) {
        ctx.strokeStyle = rgba(DAWN, 0.8);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gx, gy0 + gh / 2);
        ctx.lineTo(gx, gy0 + gh - bot);
        ctx.stroke();
      }
      ctx.restore();
    }
    vignette(ctx, W, H, 0.55);
    const fade = smooth(0, 0.3, tt) * (1 - smooth(9.7, 10, tt));
    if (fade < 1) {
      ctx.fillStyle = `rgba(5,6,26,${1 - fade})`;
      ctx.fillRect(0, 0, W, H);
    }
  };
  mount(box, render, 3.6);
}

/* =====================================================================
   3. The cut — one thread of memory taken out of a tangle
   ===================================================================== */
type Strand = { pts: [number, number][]; c: RGB; ph: number };
function cut(box: HTMLElement) {
  const bg = layer(10);
  const P_ = 9;
  let geo = '';
  let strands: Strand[] = [];
  const build = (W: number, H: number) => {
    const r = mulberry32(61);
    const ox = W * 0.24;
    const oy = H * 0.66;
    const kx = W * 0.62;
    const ky = H * 0.42;
    strands = Array.from({ length: 26 }, (_, i) => {
      // each thread leaves the temple, loops through the knot and trails off
      const a1 = r() * TAU;
      const a2 = r() * TAU;
      const p1: [number, number] = [kx + Math.cos(a1) * W * 0.3, ky + Math.sin(a1) * H * 0.45];
      const p2: [number, number] = [kx + Math.cos(a2) * W * 0.32, ky + Math.sin(a2) * H * 0.5];
      const a3 = r() * TAU;
      const end: [number, number] = [kx + Math.cos(a3) * W * 0.2, ky + Math.sin(a3) * H * 0.32];
      const pts: [number, number][] = [];
      for (let k = 0; k <= 48; k++) {
        const t = k / 48;
        // a cubic through the knot
        const u = 1 - t;
        const x = u * u * u * ox + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * end[0];
        const y = u * u * u * oy + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * end[1];
        pts.push([x, y]);
      }
      return { pts, c: i === 7 ? ROSE : r() < 0.25 ? DAWN : PEARL, ph: r() * TAU };
    });
  };
  const TARGET = 7;
  const render: Render = (ctx, W, H, t, _dt, P, dpr) => {
    const tt = t % P_;
    if (geo !== `${W}x${H}`) {
      geo = `${W}x${H}`;
      build(W, H);
    }
    bg(W, H, dpr, (c) => {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#060820');
      g.addColorStop(1, '#121a46');
      c.fillStyle = g;
      c.fillRect(-10, -10, W + 20, H + 20);
      // a sleeper's head on a pillow, in profile, lower left
      c.fillStyle = '#1d2560';
      c.beginPath();
      c.ellipse(W * 0.2, H * 0.84, W * 0.2, H * 0.07, -0.05, 0, TAU);
      c.fill();
      c.fillStyle = '#04061a';
      c.beginPath();
      const hx = W * 0.2;
      const hy = H * 0.7;
      const s = H / 220;
      c.moveTo(hx - 30 * s, hy + 20 * s);
      c.bezierCurveTo(hx - 34 * s, hy - 10 * s, hx - 10 * s, hy - 24 * s, hx + 12 * s, hy - 16 * s);
      c.lineTo(hx + 20 * s, hy - 4 * s);
      c.lineTo(hx + 26 * s, hy + 2 * s);
      c.lineTo(hx + 22 * s, hy + 6 * s);
      c.lineTo(hx + 24 * s, hy + 11 * s);
      c.lineTo(hx + 18 * s, hy + 16 * s);
      c.bezierCurveTo(hx + 8 * s, hy + 24 * s, hx - 14 * s, hy + 28 * s, hx - 30 * s, hy + 20 * s);
      c.fill();
      c.strokeStyle = 'rgba(196,210,246,0.35)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(hx + 12 * s, hy - 16 * s);
      c.lineTo(hx + 20 * s, hy - 4 * s);
      c.lineTo(hx + 26 * s, hy + 2 * s);
      c.stroke();
    }).put(ctx, P.x * 2, P.y * 1.5);

    const mark = smooth(0.6, 1.4, tt); // the healer finds the thread
    const trace = smooth(1.4, 3.0, tt); // a fine needle of light follows it
    const snip = Math.exp(-(((tt - 3.15) / 0.07) ** 2));
    const lift = smooth(3.2, 5.6, tt);
    const gone = smooth(5.6, 6.6, tt);
    const back = smooth(8.4, 9, tt);
    const pearl: [number, number] = [W * 0.8, H * 0.18];
    strands.forEach((st, i) => {
      const isT = i === TARGET;
      ctx.beginPath();
      st.pts.forEach(([px, py], k) => {
        let x = px + Math.sin(t * 0.6 + st.ph + k * 0.2) * 1.5;
        let y = py + Math.cos(t * 0.5 + st.ph + k * 0.15) * 1.5;
        if (isT && lift > 0) {
          // the cut thread draws together and coils into a pearl
          const e = lift;
          const ang = k * 0.5 + e * 6;
          const rr = (1 - e) * (W * 0.12) * (k / 48);
          x = lerp(x, pearl[0] + Math.cos(ang) * rr, e);
          y = lerp(y, pearl[1] + Math.sin(ang) * rr * 0.6, e);
        }
        if (k) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      if (isT) {
        const a = (0.35 + 0.65 * mark) * (1 - gone) * (1 - back * 0) + back * 0;
        bloom(ctx, ROSE, a, 1.1);
      } else bloom(ctx, st.c, 0.22 + 0.06 * Math.sin(t + st.ph), 0.7);
    });
    // the needle: a fine line of gold riding along the marked thread
    if (trace > 0 && trace < 1) {
      const pts = strands[TARGET].pts;
      const k = Math.min(47, Math.floor(trace * 47));
      const [x, y] = pts[k];
      const [x2, y2] = pts[Math.min(48, k + 2)];
      const a = Math.atan2(y2 - y, x2 - x);
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(a) * 14, y - Math.sin(a) * 14);
      ctx.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
      bloom(ctx, GOLD, 0.9, 1.1);
      glow(ctx, x, y, 8, DAWN, 0.7);
    }
    // the snip, at the temple
    if (snip > 0.01) {
      const [x, y] = strands[TARGET].pts[3];
      glow(ctx, x, y, 22, [255, 240, 230], snip * 0.9, false);
      for (const a of [0.6, 2.2, 3.8, 5.3]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * 12 * snip, y + Math.sin(a) * 12 * snip);
        bloom(ctx, PEARL, snip * 0.8, 0.8);
      }
    }
    // the pearl it becomes, then fades
    const pa = smooth(4.8, 5.6, tt) * (1 - gone);
    if (pa > 0.01) {
      glow(ctx, pearl[0], pearl[1], 20, ROSE, pa * 0.5, false);
      glow(ctx, pearl[0], pearl[1], 7, [255, 240, 236], pa);
    }
    vignette(ctx, W, H, 0.55);
    const fade = smooth(0, 0.4, tt) * (1 - smooth(8.6, 9, tt));
    if (fade < 1) {
      ctx.fillStyle = `rgba(5,6,26,${1 - fade})`;
      ctx.fillRect(0, 0, W, H);
    }
  };
  mount(box, render, 4.2);
}

/* =====================================================================
   4. Licensed — the College's seal
   ===================================================================== */
function licensed(box: HTMLElement) {
  const bg = layer(10);
  const P_ = 8;
  const render: Render = (ctx, W, H, t, _dt, P, dpr) => {
    const tt = t % P_;
    bg(W, H, dpr, (c) => {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#05071c');
      g.addColorStop(1, '#0e1438');
      c.fillStyle = g;
      c.fillRect(-10, -10, W + 20, H + 20);
      // the desk
      c.fillStyle = '#0a0e2c';
      c.fillRect(-10, H * 0.78, W + 20, H);
      c.strokeStyle = 'rgba(220,191,130,0.25)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-10, H * 0.78);
      c.lineTo(W + 10, H * 0.78);
      c.stroke();
    }).put(ctx, P.x * 2, P.y * 1.5);
    // the candle that lights the desk
    const cx = W * 0.86;
    const cy = H * 0.52;
    ctx.fillStyle = '#d8d0c0';
    ctx.fillRect(cx - 3, cy, 6, H * 0.26);
    glow(ctx, cx, cy - 6, H * 0.5, CANDLE, 0.22 + 0.03 * Math.sin(t * 9), false);
    glow(ctx, cx, cy - 6, 7, [255, 226, 170], 0.95);

    // the licence: a sheet with lines of writing and three clauses, two allowed and one forbidden
    const dw = Math.min(W * 0.6, H * 1.05);
    const dh = dw * 0.72;
    const dx = W * 0.44;
    const dy = H * 0.47;
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(-0.06);
    const paper = ctx.createLinearGradient(-dw / 2, -dh / 2, dw / 2, dh / 2);
    paper.addColorStop(0, '#efe4cf');
    paper.addColorStop(1, '#c2b6a3');
    ctx.fillStyle = paper;
    ctx.fillRect(-dw / 2, -dh / 2, dw, dh);
    ctx.strokeStyle = 'rgba(139,111,62,0.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-dw / 2 + 5, -dh / 2 + 5, dw - 10, dh - 10);
    ctx.fillStyle = 'rgba(40,36,60,0.55)';
    ctx.fillRect(-dw * 0.3, -dh * 0.36, dw * 0.6, 3);
    for (let i = 0; i < 3; i++) {
      const y = -dh * 0.2 + i * dh * 0.15;
      ctx.fillStyle = 'rgba(40,36,60,0.35)';
      ctx.fillRect(-dw * 0.36, y, dw * (0.5 - i * 0.06), 1.6);
      ctx.fillRect(-dw * 0.36, y + 6, dw * (0.42 + i * 0.04), 1.6);
      // the mark beside each clause
      const mx = dw * 0.3;
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (i < 2) {
        ctx.moveTo(mx - 5, y + 2);
        ctx.lineTo(mx - 1, y + 6);
        ctx.lineTo(mx + 6, y - 3);
        ctx.strokeStyle = 'rgba(139,111,62,0.95)';
      } else {
        ctx.moveTo(mx - 5, y - 3);
        ctx.lineTo(mx + 5, y + 7);
        ctx.moveTo(mx + 5, y - 3);
        ctx.lineTo(mx - 5, y + 7);
        ctx.strokeStyle = 'rgba(150,40,50,0.9)';
      }
      ctx.stroke();
    }
    // the lamp of whoever reads it, passing over the clauses
    const sweep = smooth(4.2, 6.8, tt);
    if (sweep > 0 && sweep < 1) {
      const sx = lerp(-dw * 0.6, dw * 0.6, sweep);
      const g = ctx.createLinearGradient(sx - dw * 0.15, 0, sx + dw * 0.15, 0);
      g.addColorStop(0, 'rgba(196,210,246,0)');
      g.addColorStop(0.5, 'rgba(196,210,246,0.3)');
      g.addColorStop(1, 'rgba(196,210,246,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(-dw / 2, -dh / 2, dw, dh);
      ctx.globalCompositeOperation = 'source-over';
    }
    // the seal: it comes down, presses, lifts; the wax spreads and keeps its mark
    const press = smooth(1.0, 1.35, tt);
    const lift = smooth(1.6, 2.4, tt);
    const sx = dw * 0.22;
    const sy = dh * 0.3;
    const sr = dh * 0.15;
    if (press > 0) {
      const spread = sr * (0.6 + 0.45 * press);
      ctx.fillStyle = rgba(WAX, 1);
      ctx.beginPath();
      for (let i = 0; i <= 18; i++) {
        const a = (i / 18) * TAU;
        const rr = spread * (1 + 0.08 * Math.sin(a * 5 + 1));
        if (i) ctx.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
        else ctx.moveTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      // the imprint: a crown over a crescent
      if (lift > 0) {
        ctx.strokeStyle = `rgba(250,200,190,${0.55 * lift})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(sx, sy, sr * 0.62, 0, TAU);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sx, sy + sr * 0.08, sr * 0.3, 0.4, Math.PI - 0.4);
        ctx.moveTo(sx - sr * 0.22, sy - sr * 0.08);
        ctx.lineTo(sx - sr * 0.22, sy - sr * 0.32);
        ctx.lineTo(sx - sr * 0.1, sy - sr * 0.18);
        ctx.lineTo(sx, sy - sr * 0.36);
        ctx.lineTo(sx + sr * 0.1, sy - sr * 0.18);
        ctx.lineTo(sx + sr * 0.22, sy - sr * 0.32);
        ctx.lineTo(sx + sr * 0.22, sy - sr * 0.08);
        ctx.closePath();
        ctx.stroke();
        // a gleam crossing the fresh wax
        const gl = smooth(2.4, 3.4, tt);
        if (gl > 0 && gl < 1) glow(ctx, sx - sr + gl * sr * 2, sy - sr * 0.3, sr * 0.5, [255, 230, 220], 0.5 * Math.sin(Math.PI * gl), false);
      }
    }
    ctx.restore();
    // the seal itself, a gilt die on a turned handle, above the sheet until it presses
    const hover = 1 - smooth(0.2, 1.0, tt) * (1 - lift);
    const sealY = dy + sy - hover * H * 0.3 - sr * 0.2;
    const sealX = dx + sx;
    const sealA = (1 - smooth(2.6, 3.4, tt)) * smooth(0, 0.5, tt);
    if (sealA > 0.01) {
      ctx.save();
      ctx.globalAlpha = sealA;
      const g = ctx.createLinearGradient(sealX - sr, 0, sealX + sr, 0);
      g.addColorStop(0, '#8b6f3e');
      g.addColorStop(0.5, '#f6e6bd');
      g.addColorStop(1, '#8b6f3e');
      ctx.fillStyle = g;
      ctx.fillRect(sealX - sr * 0.7, sealY - sr * 0.3, sr * 1.4, sr * 0.3);
      ctx.fillRect(sealX - sr * 0.22, sealY - sr * 1.5, sr * 0.44, sr * 1.2);
      ctx.beginPath();
      ctx.arc(sealX, sealY - sr * 1.6, sr * 0.36, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    const thud = Math.exp(-(((tt - 1.3) / 0.08) ** 2));
    if (thud > 0.01) glow(ctx, dx + sx, dy + sy, sr * 2.2, DAWN, thud * 0.5, false);
    vignette(ctx, W, H, 0.55);
    const fade = smooth(0, 0.3, tt) * (1 - smooth(7.6, 8, tt));
    if (fade < 1) {
      ctx.fillStyle = `rgba(5,6,26,${1 - fade})`;
      ctx.fillRect(0, 0, W, H);
    }
  };
  mount(box, render, 3.6);
}

/* =====================================================================
   5. Duels without marks — fought in the Reverie for memory; the loser wakes without part of his
   ===================================================================== */
function duel(box: HTMLElement) {
  const dreamBg = layer(10);
  const roomBg = layer(10);
  const rnd = mulberry32(71);
  const P_ = 11;
  // each touch knocks one memory out of the loser
  const HITS = [1.3, 2.4, 3.5];
  const LOST = [5, 2, 4];
  const NM = 7;
  let motes: { x: number; y: number; vx: number; vy: number; life: number; max: number; c: RGB }[] = [];
  /** A woman's head and shoulders in profile, for the portrait. */
  const bust = (c: C2, x: number, y: number, s: number) => {
    c.beginPath();
    c.moveTo(x - 14 * s, y + 18 * s);
    c.quadraticCurveTo(x - 12 * s, y + 6 * s, x - 3 * s, y + 4 * s);
    c.lineTo(x - 2 * s, y - 2 * s);
    c.bezierCurveTo(x - 8 * s, y - 4 * s, x - 9 * s, y - 16 * s, x - 1 * s, y - 18 * s);
    c.bezierCurveTo(x + 6 * s, y - 19 * s, x + 8 * s, y - 12 * s, x + 7 * s, y - 8 * s);
    c.lineTo(x + 9 * s, y - 5 * s);
    c.lineTo(x + 6 * s, y - 4 * s);
    c.quadraticCurveTo(x + 5 * s, y + 2 * s, x + 2 * s, y + 4 * s);
    c.quadraticCurveTo(x + 12 * s, y + 6 * s, x + 14 * s, y + 18 * s);
    c.closePath();
    c.moveTo(x - 4 * s, y - 15 * s);
    c.arc(x - 6 * s, y - 15 * s, 4 * s, 0, TAU);
  };
  /** His memories: a small arc of pearls over the head; the lost ones leave empty rings. */
  const pearls = (ctx: C2, cx: number, cy: number, rr: number, lost: number[], t: number, a: number) => {
    for (let i = 0; i < NM; i++) {
      const ang = Math.PI + (i / (NM - 1)) * Math.PI;
      const x = cx + Math.cos(ang) * rr;
      const y = cy + Math.sin(ang) * rr * 0.45 + Math.sin(t * 1.3 + i) * 1.2;
      if (lost.includes(i)) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, TAU);
        ctx.strokeStyle = `rgba(236,230,218,${0.35 * a})`;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      } else {
        glow(ctx, x, y, 9, ROSE, 0.35 * a, false);
        glow(ctx, x, y, 3.4, PEARL, 0.95 * a);
      }
    }
  };
  const render: Render = (ctx, W, H, t, dt, P, dpr) => {
    const tt = t % P_;
    const gy = H * 0.86;
    const ph = H * 0.52;
    const morning = smooth(5.0, 5.8, tt);
    const lostNow = LOST.filter((_, i) => tt > HITS[i] + 0.08);
    const ax = W * 0.3;
    const bx = W * 0.66;
    // the duel, in a ballroom of the Reverie
    if (morning < 1) {
      dreamBg(W, H, dpr, (c) => {
        const g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#34478a');
        g.addColorStop(0.65, '#a9aac2');
        g.addColorStop(1, '#e6c6b4');
        c.fillStyle = g;
        c.fillRect(-10, -10, W + 20, H + 20);
        // pale columns fading into cloud
        for (let i = 0; i < 6; i++) {
          const x = W * (0.06 + i * 0.18);
          const cg = c.createLinearGradient(0, H * 0.1, 0, gy);
          cg.addColorStop(0, 'rgba(255,248,240,0)');
          cg.addColorStop(1, 'rgba(255,248,240,0.32)');
          c.fillStyle = cg;
          c.fillRect(x - W * 0.018, H * 0.1, W * 0.036, gy - H * 0.1);
        }
        const r = mulberry32(8);
        for (let i = 0; i < 8; i++) glow(c, r() * W, H * (0.2 + r() * 0.5), W * 0.12, PEARL, 0.14, false);
        glow(c, W * 0.5, H * 0.08, W * 0.12, [255, 240, 220], 0.3, false);
        c.strokeStyle = 'rgba(255,240,230,0.35)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-10, gy);
        c.lineTo(W + 10, gy);
        c.stroke();
      }).put(ctx, P.x * 3, P.y * 2);
      // he attacks on each hit; she answers in between
      const near = (v: number[]) => v.reduce((m, h) => Math.max(m, Math.exp(-(((tt - h) / 0.22) ** 2))), 0);
      const aL = near(HITS);
      const bL = near([0.75, 1.85, 2.95]);
      const settle = smooth(3.8, 4.4, tt);
      const poseA: Pose = { lunge: aL * 0.9, arm: -0.05, sword: -0.02 - aL * 0.05, back: 0.8, lean: aL * 0.12 };
      const poseB: Pose = { lunge: bL * 0.8, arm: lerp(-0.05, 1.2, settle), sword: lerp(-0.02, 1.4, settle), back: 0.8 * (1 - settle), lean: bL * 0.1 - aL * 0.08 };
      const fade = 1 - morning;
      rimmed(ctx, dpr, [ax - ph * 0.7, gy - ph * 1.02, ph * 1.4, ph * 1.04], (c) => paintFigure(c, ax, gy, ph, 1, poseA), '#1c2150', [{ dx: 1, dy: -0.4, col: [255, 240, 230], a: 0.5 }], fade);
      rimmed(ctx, dpr, [bx - ph * 0.7, gy - ph * 1.02, ph * 1.4, ph * 1.04], (c) => paintFigure(c, bx, gy, ph, -1, poseB), '#1c2150', [{ dx: -1, dy: -0.4, col: [255, 240, 230], a: 0.5 }], fade);
      // blades: fine lines of light
      for (const [x, d, p] of [
        [ax, 1, poseA],
        [bx, -1, poseB],
      ] as [number, number, Pose][]) {
        const [hx, hy] = tipOf(x, gy, ph, d, p, 0);
        const [tx, ty] = tipOf(x, gy, ph, d, p, 1);
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(tx, ty);
        bloom(ctx, [255, 248, 236], 0.6 * fade, 0.8);
      }
      // the memories at stake over his head
      pearls(ctx, bx, gy - ph * 1.12, ph * 0.26, lostNow, t, fade);
      // each touch: a flash on his chest, and one pearl breaks loose and comes apart
      HITS.forEach((h, i) => {
        const d = tt - h;
        if (d < 0 || d > 1.6) return;
        const flash = Math.exp(-((d / 0.08) ** 2));
        glow(ctx, bx - ph * 0.08, gy - ph * 0.68, 26, [255, 246, 240], flash * 0.9 * fade, false);
        const ang = Math.PI + (LOST[i] / (NM - 1)) * Math.PI;
        const sx = bx + Math.cos(ang) * ph * 0.26;
        const sy = gy - ph * 1.12 + Math.sin(ang) * ph * 0.26 * 0.45;
        const k = smooth(0, 1.4, d);
        const px = sx + (sx - bx) * 0.6 * k;
        const py = sy - H * 0.12 * k;
        glow(ctx, px, py, 10, ROSE, 0.5 * (1 - k) * fade, false);
        glow(ctx, px, py, 3.4, PEARL, (1 - k) * fade);
        if (dt && rnd() < dt * 26) motes.push({ x: px, y: py, vx: (rnd() - 0.5) * 30, vy: -8 - rnd() * 18, life: 0.9, max: 0.9, c: rnd() < 0.5 ? ROSE : PEARL });
      });
    }
    // the morning: awake and unhurt, under a portrait whose face is going
    if (morning > 0) {
      ctx.save();
      ctx.globalAlpha = morning;
      roomBg(W, H, dpr, (c) => {
        const g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#1a2458');
        g.addColorStop(1, '#3a3f72');
        c.fillStyle = g;
        c.fillRect(-10, -10, W + 20, H + 20);
        const wx = W * 0.78;
        const w = c.createLinearGradient(0, H * 0.1, 0, H * 0.7);
        w.addColorStop(0, '#9eb0dc');
        w.addColorStop(1, '#f2d6c2');
        c.fillStyle = w;
        c.fillRect(wx, H * 0.1, W * 0.12, H * 0.6);
        c.strokeStyle = '#2a3168';
        c.lineWidth = 2;
        c.strokeRect(wx, H * 0.1, W * 0.12, H * 0.6);
        c.beginPath();
        c.moveTo(wx + W * 0.06, H * 0.1);
        c.lineTo(wx + W * 0.06, H * 0.7);
        c.stroke();
        glow(c, wx + W * 0.06, H * 0.5, H * 0.5, DAWN, 0.2, false);
        c.fillStyle = '#0e1338';
        c.fillRect(-10, gy, W + 20, H);
        c.strokeStyle = 'rgba(220,191,130,0.25)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-10, gy);
        c.lineTo(W + 10, gy);
        c.stroke();
      }).put(ctx, P.x * 3, P.y * 2);
      const px = W * 0.36;
      const py = H * 0.36;
      const s = H / 130;
      const forget = smooth(6.6, 8.8, tt);
      ctx.fillStyle = '#efe6d6';
      ctx.beginPath();
      ctx.ellipse(px, py, 15 * s, 20 * s, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba(GOLD, 0.95);
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.strokeStyle = rgba(GOLD, 0.4);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(px, py, 17.5 * s, 22.5 * s, 0, 0, TAU);
      ctx.stroke();
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(px, py, 15 * s, 20 * s, 0, 0, TAU);
      ctx.clip();
      ctx.fillStyle = `rgba(60,54,96,${0.85 * (1 - forget)})`;
      bust(ctx, px, py + 4 * s, s * 0.9);
      ctx.fill('evenodd');
      ctx.restore();
      ctx.restore();
      // him, turned to the portrait, his memories over his head with gaps in them
      const x = W * 0.6;
      rimmed(ctx, dpr, [x - ph * 0.3, gy - ph * 1.02, ph * 0.6, ph * 1.04], (c) => paintFigure(c, x, gy, ph, -1, { arm: 1.3, back: 0 }), '#0a0e30', [{ dx: 1, dy: -0.3, col: DAWN, a: 0.6 }], morning);
      pearls(ctx, x, gy - ph * 1.12, ph * 0.26, LOST, t, morning * (1 - smooth(9.6, 10.4, tt)) * 0.9);
      // a thread of the forgetting: the last of the face drifts off the portrait
      if (forget > 0 && forget < 1 && dt && rnd() < dt * 10) motes.push({ x: px + (rnd() - 0.5) * 16 * s, y: py + (rnd() - 0.3) * 20 * s, vx: (rnd() - 0.5) * 6, vy: -6 - rnd() * 8, life: 1.2, max: 1.2, c: ROSE });
    }
    if (dt) {
      for (const m of motes) {
        m.life -= dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
      }
      motes = motes.filter((m) => m.life > 0);
    }
    for (const m of motes) glow(ctx, m.x, m.y, 2.6, m.c, m.life / m.max);
    vignette(ctx, W, H, 0.5);
    const fade = smooth(0, 0.4, tt) * (1 - smooth(10.6, 11, tt));
    if (fade < 1) {
      ctx.fillStyle = `rgba(5,6,26,${1 - fade})`;
      ctx.fillRect(0, 0, W, H);
    }
  };
  mount(box, render, 7.6);
}

const builders: Record<string, (box: HTMLElement) => void> = { brought, skill, cut, licensed, duel };

export function initDreams(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('[data-dreams-pic]').forEach((box) => builders[box.dataset.dreamsPic!]?.(box));
}
