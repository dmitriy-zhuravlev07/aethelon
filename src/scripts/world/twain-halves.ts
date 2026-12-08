import { reduced, mulberry32 } from '../core';
import { loop } from './canvas-kit';

/**
 * "Two halves": the Will of Twain is Bond. When the Heart fell it cracked a second time, into Light and Shadow.
 * The stage shows the two halves circling each other on a slow orbit, broken faces always turned to each other:
 * a pale half that glows from within, brightest at the break, and a dark half that is lit only along its rim,
 * on the side that faces the light.
 *
 * Physics: each free half is held to its place on the orbit by a soft spring, and the pair is joined by a spring
 * that only pulls (and pushes back hard if they come too close). Grab a half and it follows the pointer; the other
 * leans after it, and the thread between the broken faces shows itself: invisible at rest, then a living strand of
 * light that straightens, brightens and starts to hum as it stretches. Let go and they spiral back together, spinning
 * a little faster for a while, with a flash where the faces meet.
 *
 * The scene is authored in 1000 x 700 units; on narrow screens the view zooms in around the halves.
 */

type RGB = [number, number, number];
type Ctx = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
const CX = 500;
const CY = 300;
const R = 100; // size of the Heart, in units
const R0 = 86; // orbit radius of each half at rest
const L0 = R0 * 2;
const SPAN = 210; // stretch beyond rest at which the thread is fully taut
const DMAX = 330; // how far a half can be pulled from the centre before it resists
const FACE = 0.45; // from a half's centre to its broken face, in R

const WARM: RGB = [248, 236, 212];
const CANDLE: RGB = [240, 196, 120];
const SILVER: RGB = [200, 210, 228];
const COLD: RGB = [138, 168, 222];
const ICE: RGB = [200, 222, 252];

const rgba = (c: RGB, a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const approach = (v: number, to: number, rate: number, dt: number) => to + (v - to) * Math.exp(-rate * dt);
const smooth = (a: number, b: number, v: number) => {
  const x = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

/* ---------- soft light ---------- */
const sprites = new Map<string, HTMLCanvasElement>();
function sprite(c: RGB, hot: boolean) {
  const q: RGB = [Math.round(c[0] / 8) * 8, Math.round(c[1] / 8) * 8, Math.round(c[2] / 8) * 8];
  const key = q.join() + (hot ? 'h' : 's');
  let s = sprites.get(key);
  if (s) return s;
  s = document.createElement('canvas');
  s.width = s.height = 64;
  const g = s.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (hot) {
    gr.addColorStop(0, 'rgba(255,255,250,1)');
    gr.addColorStop(0.1, rgba(q, 1));
    gr.addColorStop(0.3, rgba(q, 0.35));
    gr.addColorStop(0.62, rgba(q, 0.07));
    gr.addColorStop(1, rgba(q, 0));
  } else {
    gr.addColorStop(0, rgba(q, 1));
    gr.addColorStop(0.3, rgba(q, 0.55));
    gr.addColorStop(0.62, rgba(q, 0.16));
    gr.addColorStop(1, rgba(q, 0));
  }
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  sprites.set(key, s);
  return s;
}
function glow(ctx: Ctx, x: number, y: number, r: number, c: RGB, a: number, hot = true) {
  if (a <= 0.004 || r <= 0.2) return;
  const op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(sprite(c, hot), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = op;
}

/* ---------- the Heart and its two halves ----------
   Unit outline (in R) of the whole Heart: a tall cut stone. The crack runs top to bottom with a few jags;
   the Light half is everything left of it, the Shadow half everything right of it. */
const CRACK: [number, number][] = [
  [0, -1.3],
  [0.1, -1.02],
  [-0.07, -0.74],
  [0.12, -0.44],
  [-0.05, -0.14],
  [0.11, 0.18],
  [-0.08, 0.5],
  [0.07, 0.84],
  [-0.05, 1.14],
  [0, 1.42],
];
const SIDE: [number, number][] = [
  [0.5, 1.0],
  [0.86, 0.5],
  [1.0, -0.04],
  [0.88, -0.6],
  [0.5, -1.08],
];

type Tri = { a: [number, number]; b: [number, number]; ang: number };
type Edge = { a: [number, number]; b: [number, number]; n: number; crack: boolean };
type Half = { poly: [number, number][]; F: [number, number]; tris: Tri[]; edges: Edge[] };

function makeHalf(sign: -1 | 1): Half {
  const poly: [number, number][] = [...CRACK, ...SIDE.map(([x, y]) => [x * sign, y] as [number, number])];
  const F: [number, number] = [0.46 * sign, -0.1];
  const tris: Tri[] = [];
  const edges: Edge[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    tris.push({ a, b, ang: Math.atan2(my - F[1], mx - F[0]) });
    let nx = b[1] - a[1];
    let ny = -(b[0] - a[0]);
    if (nx * (mx - F[0]) + ny * (my - F[1]) < 0) {
      nx = -nx;
      ny = -ny;
    }
    edges.push({ a, b, n: Math.atan2(ny, nx), crack: i < CRACK.length - 1 });
  }
  return { poly, F, tris, edges };
}
const LIGHT_HALF = makeHalf(-1);
const SHADOW_HALF = makeHalf(1);

/* ---------- state ---------- */
type Who = 'light' | 'shadow';
type Body = { id: Who; x: number; y: number; vx: number; vy: number; hover: number; trail: { x: number; y: number }[] };
type Drag = { who: Body | null; kind: 'pointer' | 'key' | 'auto'; tx: number; ty: number; ox: number; oy: number; pid: number; until: number };
type Mote = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; c: RGB };
type Spark = { s: number; dir: 1 | -1; v: number; c: RGB };
type Dust = { x: number; y: number; z: number; ph: number; c: RGB };

export function initHalves(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('[data-halves-stage]');
  const canvas = stage?.querySelector('canvas');
  if (!stage || !canvas) return;
  const ctx = canvas.getContext('2d')!;
  const gripEl: Record<Who, HTMLElement | null> = {
    light: stage.querySelector('[data-grip="light"]'),
    shadow: stage.querySelector('[data-grip="shadow"]'),
  };
  const labelEl: Record<Who, HTMLElement | null> = {
    light: stage.querySelector('[data-label="light"]'),
    shadow: stage.querySelector('[data-label="shadow"]'),
  };
  const lineEl = stage.querySelector<HTMLElement>('[data-line]');
  let lines: Record<string, string> = {};
  try {
    lines = JSON.parse(root.dataset.lines || '{}');
  } catch {
    /* the line stays as rendered */
  }

  const rnd = mulberry32(17);
  // the part of the scene in view; zooms in on narrow stages
  const view = { x0: 0, y0: 0, w: 1000, h: 700 };
  let cssW = 0;
  let dpr = 1;
  let k = 1; // device px per unit
  let px = 1; // units per css px

  /* bodies */
  let theta = 0.18;
  let spin = 0;
  const L: Body = { id: 'light', x: CX - R0, y: CY, vx: 0, vy: 0, hover: 0, trail: [] };
  const D: Body = { id: 'shadow', x: CX + R0, y: CY, vx: 0, vy: 0, hover: 0, trail: [] };
  const drag: Drag = { who: null, kind: 'pointer', tx: 0, ty: 0, ox: 0, oy: 0, pid: -1, until: 0 };
  let T = 0;
  let tau = 0; // how taut the thread is, 0..1
  let tauShown = 0;
  let parted = 0; // tension at the moment of release, until the halves meet again
  let backUntil = 0;
  let flashAt = -10;
  let flashAmp = 0;
  let touched = false;
  let autoAt = 2.4;
  let motes: Mote[] = [];
  let sparks: Spark[] = [];
  // a slow vortex of light and shadow motes round the pair
  type Swirl = { a: number; r: number; v: number; s: number; ph: number };
  const swirl: Swirl[] = Array.from({ length: 110 }, () => ({ a: rnd() * TAU, r: 0.75 + rnd() * 2.6, v: 0.12 + rnd() * 0.22, s: 0.6 + rnd() * 1.2, ph: rnd() * TAU }));
  // rings of resonance that leave the thread while it is stretched
  let ripples: { x: number; y: number; t0: number; a: number; rot: number }[] = [];
  let rippleClock = 0;
  let trailClock = 0;
  const dust: Dust[] = Array.from({ length: 46 }, () => ({
    x: rnd() * 1000,
    y: rnd() * 700,
    z: rnd(),
    ph: rnd() * TAU,
    c: rnd() < 0.7 ? SILVER : CANDLE,
  }));
  const place = (r: number) => {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    return { lx: CX + c * r, ly: CY + s * r, dx: CX - c * r, dy: CY - s * r };
  };
  {
    const p = place(R0);
    L.x = p.lx;
    L.y = p.ly;
    D.x = p.dx;
    D.y = p.dy;
  }

  /** Where a pulled half may go: inside the stage, and only so far from the centre before it resists. */
  const limit = (x: number, y: number) => {
    let dx = x - CX;
    let dy = y - CY;
    const d = Math.hypot(dx, dy);
    if (d > DMAX) {
      const e = DMAX + (d - DMAX) * 0.28;
      dx *= e / d;
      dy *= e / d;
    }
    const m = Math.max(R * 1.1, view.w * 0.12 + R * 0.5);
    return [Math.max(view.x0 + m, Math.min(view.x0 + view.w - m, CX + dx)), Math.max(view.y0 + m, Math.min(view.y0 + view.h - m * 1.6, CY + dy))];
  };

  /* ---------- physics ---------- */
  const KH = 12; // each half to its place on the orbit
  const CH = 3.6;
  const KP = 8; // the bond: pulls only
  const KC = 46; // and pushes back if they come too close
  const step = (dt: number) => {
    T += dt;
    const n = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      if (drag.who) {
        const b = drag.who;
        const a = Math.atan2(b.y - CY, b.x - CX);
        theta = b === L ? a : a + Math.PI;
      } else {
        spin *= Math.exp(-0.45 * h);
        theta += (0.24 + spin) * h;
      }
      const r = R0 + Math.sin(T * 1.05) * 4;
      const p = place(r);
      const dx = D.x - L.x;
      const dy = D.y - L.y;
      const sep = Math.max(1, Math.hypot(dx, dy));
      const ux = dx / sep;
      const uy = dy / sep;
      const f = KP * Math.max(0, sep - L0) + KC * Math.min(0, sep - L0 * 0.8);
      for (const b of [L, D]) {
        const sg = b === L ? 1 : -1;
        let ax: number;
        let ay: number;
        if (drag.who === b) {
          const kd = drag.kind === 'pointer' ? 110 : drag.kind === 'key' ? 42 : 15;
          const cd = 2 * Math.sqrt(kd) * 0.85;
          ax = kd * (drag.tx - b.x) - cd * b.vx + 0.3 * sg * f * ux;
          ay = kd * (drag.ty - b.y) - cd * b.vy + 0.3 * sg * f * uy;
        } else {
          const hx = b === L ? p.lx : p.dx;
          const hy = b === L ? p.ly : p.dy;
          ax = KH * (hx - b.x) - CH * b.vx + sg * f * ux;
          ay = KH * (hy - b.y) - CH * b.vy + sg * f * uy;
        }
        b.vx += ax * h;
        b.vy += ay * h;
        b.x += b.vx * h;
        b.y += b.vy * h;
      }
    }
    const sep = Math.hypot(D.x - L.x, D.y - L.y);
    tau = Math.max(0, Math.min(1.15, (sep - L0) / SPAN));
    tauShown = approach(tauShown, tau, tau > tauShown ? 14 : 5, dt);
    // they meet again
    if (parted && !drag.who && sep < L0 * 1.12) {
      flashAt = T;
      flashAmp = 0.5 + parted;
      spin = 0.25 + parted * 1.5;
      backUntil = T + 1.6;
      parted = 0;
      if (!reduced) {
        const mx = (L.x + D.x) / 2;
        const my = (L.y + D.y) / 2;
        for (let j = 0; j < 22; j++) {
          const a = rnd() * TAU;
          const v = 30 + rnd() * 70;
          motes.push({ x: mx, y: my, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.2 + rnd(), max: 2.2, r: 3 + rnd() * 4, c: rnd() < 0.5 ? WARM : ICE });
        }
      }
    }
    // an automatic tug or a key hold runs out
    if (drag.who && drag.kind !== 'pointer' && T > drag.until) release();
    // until the reader touches it, the light half tugs by itself now and then, to show what happens
    if (!touched && !drag.who && T > autoAt && !reduced) {
      const a = theta + 0.25;
      const [tx, ty] = limit(CX + Math.cos(a) * 270, CY + Math.sin(a) * 270);
      drag.who = L;
      drag.kind = 'auto';
      drag.tx = tx;
      drag.ty = ty;
      drag.until = T + 2.1;
      autoAt = T + 9;
    }
    if (reduced) return;
    // trails
    trailClock += dt;
    if (trailClock > 1 / 40) {
      trailClock = 0;
      for (const b of [L, D]) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 34) b.trail.shift();
      }
    }
    // the light half sheds warm motes that rise; the shadow half cold ones that sink
    if (rnd() < dt * 3.2) motes.push({ x: L.x + (rnd() - 0.5) * R, y: L.y + (rnd() - 0.5) * R, vx: (rnd() - 0.5) * 10, vy: -10 - rnd() * 14, life: 2.6, max: 2.6, r: 2 + rnd() * 3, c: rnd() < 0.5 ? WARM : CANDLE });
    if (rnd() < dt * 2.4) motes.push({ x: D.x + (rnd() - 0.5) * R, y: D.y + (rnd() - 0.5) * R, vx: (rnd() - 0.5) * 8, vy: 8 + rnd() * 10, life: 2.8, max: 2.8, r: 1.6 + rnd() * 2.4, c: COLD });
    for (const m of motes) {
      m.life -= dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.vx *= 1 - dt * 1.4;
      m.vy *= 1 - dt * 0.6;
    }
    motes = motes.filter((m) => m.life > 0);
    // aether running along the thread from both broken faces, faster the tighter it is
    if (tauShown > 0.12 && rnd() < dt * (2 + tauShown * 9)) {
      const fromLight = rnd() < 0.5;
      sparks.push({ s: fromLight ? 0 : 1, dir: fromLight ? 1 : -1, v: 0.35 + tauShown * 0.9 + rnd() * 0.3, c: fromLight ? WARM : ICE });
    }
    for (const s of sparks) s.s += s.dir * s.v * dt;
    sparks = sparks.filter((s) => s.s >= 0 && s.s <= 1 && (s.dir > 0 ? s.s < 0.55 : s.s > 0.45));
    for (const w of swirl) {
      w.a += w.v * dt * (1 + spin * 2.2) / Math.sqrt(w.r);
    }
    rippleClock += dt;
    if (tauShown > 0.18 && rippleClock > 1.25 - tauShown * 0.75) {
      rippleClock = 0;
      const mx = (L.x + D.x) / 2;
      const my = (L.y + D.y) / 2;
      ripples.push({ x: mx, y: my, t0: T, a: Math.min(1, tauShown), rot: Math.atan2(D.y - L.y, D.x - L.x) });
    }
    ripples = ripples.filter((r) => T - r.t0 < 2.4);
    for (const d of dust) {
      d.y -= (2 + d.z * 5) * dt;
      d.x += Math.sin(T * 0.3 + d.ph) * 2 * dt;
      if (d.y < -10) {
        d.y = 710;
        d.x = rnd() * 1000;
      }
    }
  };
  const settle = (sec: number) => {
    for (let t = 0; t < sec; t += 1 / 60) step(1 / 60);
  };

  /* ---------- the thread ---------- */
  const NPT = 44;
  const pts = new Float32Array((NPT + 1) * 2);
  /** The strand between the two broken faces: a slack swing at rest, a fine hum when taut, and a twist of three filaments. */
  const strand = (ax: number, ay: number, bx: number, by: number, strandK: number, tw: number) => {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    const t = tauShown;
    const slack = (1 - Math.min(1, t)) ** 2;
    const swing = slack * Math.min(34, len * 0.2) * Math.sin(T * 0.8);
    const hum = Math.min(1, t) ** 1.5 * 2.4;
    const twist = (1 - Math.min(1, t) * 0.8) * 3.4 * tw;
    for (let i = 0; i <= NPT; i++) {
      const s = i / NPT;
      const env = Math.sin(Math.PI * s);
      let off = swing * env + hum * env * Math.sin(s * Math.PI * 9 - T * 40);
      if (strandK >= 0) off += twist * env * Math.sin(s * TAU * 2.4 + T * 2.2 + (strandK * TAU) / 3);
      pts[i * 2] = ax + dx * s + nx * off;
      pts[i * 2 + 1] = ay + dy * s + ny * off;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 1; i <= NPT; i++) ctx.lineTo(pts[i * 2], pts[i * 2 + 1]);
  };
  const strokeLight = (grad: CanvasGradient, a: number, w: number) => {
    if (a <= 0.004) return;
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = grad;
    ctx.globalAlpha = Math.min(1, a * 0.07);
    ctx.lineWidth = w * 10 * px;
    ctx.stroke();
    ctx.globalAlpha = Math.min(1, a * 0.2);
    ctx.lineWidth = w * 3.6 * px;
    ctx.stroke();
    ctx.globalAlpha = Math.min(1, a);
    ctx.lineWidth = w * px;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  /* ---------- a half of the Heart ---------- */
  const tracePoly = (poly: [number, number][]) => {
    ctx.beginPath();
    poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  const drawLightHalf = (ox: number, oy: number, rot: number, s: number, env: number) => {
    const H = LIGHT_HALF;
    const u = 1 / (R * s); // units per R-unit, for line widths
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(rot);
    ctx.scale(R * s, R * s);
    // facets: glints travel over them as the pair turns
    H.tris.forEach((t, i) => {
      const b = 0.5 + 0.5 * Math.cos(t.ang + rot + 2.3) + 0.08 * Math.sin(T * 1.6 + i * 2.1);
      ctx.beginPath();
      ctx.moveTo(H.F[0], H.F[1]);
      ctx.lineTo(t.a[0], t.a[1]);
      ctx.lineTo(t.b[0], t.b[1]);
      ctx.closePath();
      ctx.fillStyle = rgba(mix([70, 76, 92], [244, 236, 220], 0.22 + 0.6 * Math.max(0, Math.min(1, b))), 0.94);
      ctx.fill();
    });
    // light from within, brightest at the broken face
    ctx.save();
    tracePoly(H.poly);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0.05, 0.05, 0, 0, 0.05, 1.5);
    g.addColorStop(0, rgba(WARM, 0.75 + env * 0.25));
    g.addColorStop(0.35, rgba(CANDLE, 0.32 + env * 0.2));
    g.addColorStop(1, rgba(CANDLE, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-1.2, -1.5, 1.4, 3);
    ctx.restore();
    // facet lines
    ctx.strokeStyle = 'rgba(255,250,236,0.22)';
    ctx.lineWidth = 0.7 * px * u;
    ctx.beginPath();
    for (const t of H.tris) {
      ctx.moveTo(H.F[0], H.F[1]);
      ctx.lineTo(t.a[0], t.a[1]);
    }
    ctx.stroke();
    // a warm rim all round, and the broken face burning white
    tracePoly(H.poly);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(WARM, 0.5);
    ctx.lineWidth = 1.1 * px * u;
    ctx.stroke();
    ctx.beginPath();
    CRACK.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = rgba(WARM, 0.12 + env * 0.1);
    ctx.lineWidth = 7 * px * u;
    ctx.stroke();
    ctx.strokeStyle = rgba([255, 252, 242], 0.85);
    ctx.lineWidth = 1.4 * px * u;
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  };
  const drawShadowHalf = (ox: number, oy: number, rot: number, s: number, env: number, lit: number) => {
    const H = SHADOW_HALF;
    const u = 1 / (R * s);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(rot);
    ctx.scale(R * s, R * s);
    H.tris.forEach((t, i) => {
      const b = 0.5 + 0.5 * Math.cos(t.ang + rot + 2.3) + 0.06 * Math.sin(T * 1.3 + i * 1.7);
      ctx.beginPath();
      ctx.moveTo(H.F[0], H.F[1]);
      ctx.lineTo(t.a[0], t.a[1]);
      ctx.lineTo(t.b[0], t.b[1]);
      ctx.closePath();
      ctx.fillStyle = rgba(mix([7, 9, 15], [30, 38, 56], Math.max(0, Math.min(1, b)) * 0.7), 1);
      ctx.fill();
    });
    // the light half's glow reaches into the broken face
    ctx.save();
    tracePoly(H.poly);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(-0.25, 0, 0, -0.25, 0, 1.2);
    g.addColorStop(0, rgba(COLD, 0.16 + lit * 0.2 + env * 0.15));
    g.addColorStop(1, rgba(COLD, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-0.2, -1.5, 1.4, 3);
    ctx.restore();
    ctx.strokeStyle = 'rgba(150,180,230,0.08)';
    ctx.lineWidth = 0.7 * px * u;
    ctx.beginPath();
    for (const t of H.tris) {
      ctx.moveTo(H.F[0], H.F[1]);
      ctx.lineTo(t.a[0], t.a[1]);
    }
    ctx.stroke();
    // the rim: each edge as bright as it faces the light half (always at local -x), plus a little sky from above
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const e of H.edges) {
      const toLight = Math.max(0, Math.cos(e.n - Math.PI)) ** 1.3;
      const sky = Math.max(0, Math.cos(e.n + rot + Math.PI / 2)) * 0.35;
      const a = 0.14 + (toLight * (0.75 + lit * 0.6) + sky) * (1 + env * 0.5);
      ctx.beginPath();
      ctx.moveTo(e.a[0], e.a[1]);
      ctx.lineTo(e.b[0], e.b[1]);
      ctx.strokeStyle = rgba(COLD, a * 0.18);
      ctx.lineWidth = 5 * px * u;
      ctx.stroke();
      ctx.strokeStyle = rgba(ICE, Math.min(1, a));
      ctx.lineWidth = (e.crack ? 1.3 : 1) * px * u;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  };

  /* ---------- drawing ---------- */
  const draw = () => {
    const Wd = canvas.width;
    const Hd = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, Wd, Hd);
    ctx.setTransform(k, 0, 0, k, -view.x0 * k, -view.y0 * k);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const fl = T - flashAt;
    const env = fl >= 0 && fl < 3 ? flashAmp * (Math.exp(-((fl / 0.18) ** 2)) + 0.4 * Math.exp(-fl * 1.6)) : 0;
    const t = tauShown;
    const dx = D.x - L.x;
    const dy = D.y - L.y;
    const sep = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / sep;
    const uy = dy / sep;
    const rot = Math.atan2(uy, ux);
    const sL = 1 + 0.02 * Math.sin(T * 1.05) + L.hover * 0.04;
    const sD = 1 + 0.02 * Math.sin(T * 1.05 + 1) + D.hover * 0.04;
    const oLx = L.x + ux * FACE * R * sL;
    const oLy = L.y + uy * FACE * R * sL;
    const oDx = D.x - ux * FACE * R * sD;
    const oDy = D.y - uy * FACE * R * sD;
    // how much of the light reaches the shadow half: more when they are close
    const lit = Math.max(0, 1 - (sep - L0) / 300);

    // twilight air: mist and slow dust
    glow(ctx, CX - 180 + Math.sin(T * 0.05) * 60, CY + 150, 360, SILVER, 0.05, false);
    glow(ctx, CX + 220 + Math.sin(T * 0.04 + 2) * 70, CY - 40, 300, [120, 140, 190], 0.05, false);
    for (const d of dust) {
      const tw = 0.55 + 0.45 * Math.sin(T * 1.2 + d.ph);
      if (d.z > 0.8) glow(ctx, d.x, d.y, 6 + d.z * 8, d.c, 0.1 * tw, false);
      else glow(ctx, d.x, d.y, 2 + d.z * 4, d.c, (0.5 - d.z * 0.35) * tw);
    }

    const mx = (L.x + D.x) / 2;
    const my = (L.y + D.y) / 2;
    const stretch = 1 + Math.min(1.2, t) * 0.9;

    // the whole stage leans to one side or the other: warm air beyond the light half, deeper dark beyond the shadow
    glow(ctx, mx - ux * 260, my - uy * 260, 520, [240, 200, 140], 0.08 + env * 0.05, false);
    {
      const cx2 = mx + ux * 300;
      const cy2 = my + uy * 300;
      const dg = ctx.createRadialGradient(cx2, cy2, 0, cx2, cy2, 480);
      dg.addColorStop(0, 'rgba(3,4,9,0.5)');
      dg.addColorStop(0.55, 'rgba(3,4,9,0.22)');
      dg.addColorStop(1, 'rgba(3,4,9,0)');
      ctx.fillStyle = dg;
      ctx.fillRect(cx2 - 480, cy2 - 480, 960, 960);
      glow(ctx, cx2, cy2, 300, COLD, 0.04, false);
    }

    // a still floor of light far below, with the Heart's glow lying on it
    const floorY = CY + R * (cssW < 520 ? 2.15 : 2.75);
    {
      const fg = ctx.createLinearGradient(CX - 420, 0, CX + 420, 0);
      fg.addColorStop(0, 'rgba(217,182,117,0)');
      fg.addColorStop(0.5, 'rgba(217,182,117,0.42)');
      fg.addColorStop(1, 'rgba(217,182,117,0)');
      ctx.strokeStyle = fg;
      ctx.lineWidth = 1 * px;
      ctx.beginPath();
      ctx.moveTo(CX - 420, floorY);
      ctx.lineTo(CX + 420, floorY);
      ctx.stroke();
      ctx.save();
      ctx.translate(0, floorY);
      ctx.scale(1, 0.16);
      glow(ctx, L.x, 0, R * 3.2, mix(WARM, CANDLE, 0.4), 0.2 + env * 0.15, false);
      glow(ctx, D.x, 0, R * 2.4, COLD, 0.06, false);
      ctx.restore();
      // the light half's reflection: a shimmering column of short strokes
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const yy = floorY + 5 + i * 6;
        const w = R * (0.5 - i * 0.05) * (0.8 + 0.2 * Math.sin(T * 2 + i * 1.7));
        const xx = L.x + Math.sin(T * 1.3 + i) * 3;
        ctx.strokeStyle = rgba(WARM, 0.16 * (1 - i / 6));
        ctx.lineWidth = 1.4 * px;
        ctx.beginPath();
        ctx.moveTo(xx - w / 2, yy);
        ctx.lineTo(xx + w / 2, yy);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // orbit traces: fine rings of points round the pair, stretched along it as it is pulled
    for (let ri = 0; ri < 3; ri++) {
      const rr = R0 * [1.55, 2.5, 3.5][ri];
      const n = [64, 96, 128][ri];
      const turn = T * [0.06, -0.04, 0.025][ri];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + turn;
        const ex = Math.cos(a) * rr * stretch;
        const ey = Math.sin(a) * rr * 0.92;
        const x = mx + ex * ux - ey * uy;
        const y = my + ex * uy + ey * ux;
        const side = Math.cos(a); // +1 towards the shadow half, -1 towards the light
        const gap = 0.5 + 0.5 * Math.sin(a * 3 - T * 0.4 + ri);
        const al = (0.16 + 0.26 * gap) * (1 - ri * 0.2);
        glow(ctx, x, y, 2 + gap * 1.8, side < 0 ? mix(SILVER, CANDLE, -side * 0.7) : mix(SILVER, COLD, side * 0.6), al);
      }
    }

    // resonance: rings that leave the stretched thread and spread across the stage
    for (const r of ripples) {
      const age = T - r.t0;
      const k2 = age / 2.4;
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rot);
      ctx.scale(1.25, 1);
      ctx.beginPath();
      ctx.arc(0, 0, 30 + age * 170, 0, TAU);
      ctx.restore();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(mix(WARM, ICE, 0.5), (1 - k2) ** 2 * 0.28 * r.a);
      ctx.lineWidth = 1.1 * px;
      ctx.stroke();
      ctx.strokeStyle = rgba(mix(WARM, ICE, 0.5), (1 - k2) ** 2 * 0.06 * r.a);
      ctx.lineWidth = 6 * px;
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }

    // the light half lights the air around it; the shadow half swallows some of it
    glow(ctx, L.x, L.y, R * 4.2, WARM, 0.16 + env * 0.12, false);
    glow(ctx, L.x, L.y, R * 2.1, mix(WARM, CANDLE, 0.5), 0.3 + env * 0.2 + L.hover * 0.1, false);
    const pall = ctx.createRadialGradient(D.x, D.y, 0, D.x, D.y, R * 2.4);
    pall.addColorStop(0, 'rgba(4,5,10,0.62)');
    pall.addColorStop(0.5, 'rgba(4,5,10,0.3)');
    pall.addColorStop(1, 'rgba(4,5,10,0)');
    ctx.fillStyle = pall;
    ctx.fillRect(D.x - R * 2.4, D.y - R * 2.4, R * 4.8, R * 4.8);
    glow(ctx, D.x, D.y, R * 1.9, COLD, 0.07 + D.hover * 0.05, false);

    // trails: a wake of warm light behind one, cold glints behind the other
    const nL = L.trail.length;
    for (let i = 0; i < nL; i++) {
      const p = L.trail[i];
      const f = i / nL;
      glow(ctx, p.x, p.y, R * (0.25 + 0.5 * f), WARM, 0.05 * f * f, false);
    }
    const nD = D.trail.length;
    for (let i = 0; i < nD; i += 2) {
      const p = D.trail[i];
      const f = i / nD;
      glow(ctx, p.x + Math.sin(i * 7.3) * R * 0.3, p.y + Math.cos(i * 5.1) * R * 0.3, 2.2 + f * 2, ICE, 0.35 * f);
    }

    // the light spilling through the gap between the broken faces
    const gx = (oLx + oDx) / 2;
    const gy = (oLy + oDy) / 2;
    glow(ctx, gx, gy, R * 1.2, WARM, 0.12 * lit + env * 0.4, false);

    // the thread: invisible at rest (almost), then a living strand that tightens and brightens
    const vis = 0.05 + 0.95 * smooth(0.02, 0.4, t);
    const grad = ctx.createLinearGradient(oLx, oLy, oDx, oDy);
    grad.addColorStop(0, rgba(WARM, 1));
    grad.addColorStop(0.5, rgba(mix(WARM, ICE, 0.5), 1));
    grad.addColorStop(1, rgba(ICE, 1));
    for (let s = 0; s < 3; s++) {
      strand(oLx, oLy, oDx, oDy, s, 1);
      strokeLight(grad, vis * (0.35 + 0.25 * Math.min(1, t)), 0.8);
    }
    if (t > 0.02) {
      strand(oLx, oLy, oDx, oDy, -1, 0);
      strokeLight(grad, smooth(0.05, 0.6, t) * (0.55 + 0.45 * Math.min(1, t)) * (0.92 + 0.08 * Math.sin(T * 31)), 1.1 + 0.6 * Math.min(1, t));
    }
    // aether running along it
    if (sparks.length) {
      strand(oLx, oLy, oDx, oDy, -1, 0);
      for (const sp of sparks) {
        const i = Math.round(sp.s * NPT);
        const near = 1 - Math.abs(sp.s - 0.5) * 2;
        glow(ctx, pts[i * 2], pts[i * 2 + 1], 4 + near * 3, sp.c, (0.35 + 0.5 * t) * (0.4 + 0.6 * (1 - near)));
      }
    }
    // the broken faces glow at the ends of the thread
    glow(ctx, oLx, oLy, 10 + t * 14, WARM, 0.15 + t * 0.4 + env * 0.4);
    glow(ctx, oDx, oDy, 8 + t * 12, ICE, 0.1 + t * 0.35 + env * 0.4);

    // the vortex of motes: warm on the light side, cold and dim on the shadow side; the far half goes behind
    const swirlAt = (w: Swirl) => {
      const rr = R0 * w.r;
      const ex = Math.cos(w.a) * rr * stretch;
      const ey = Math.sin(w.a) * rr * 0.42;
      return [mx + ex * ux - ey * uy, my + ex * uy + ey * ux + Math.sin(T * 0.7 + w.ph) * 6] as const;
    };
    const drawSwirl = (front: boolean) => {
      for (const w of swirl) {
        if (Math.sin(w.a) > 0 !== front) continue;
        const [x, y] = swirlAt(w);
        const side = Math.cos(w.a);
        const tw = 0.6 + 0.4 * Math.sin(T * 1.7 + w.ph);
        const fade = 1 - Math.min(1, (w.r - 0.75) / 2.8) * 0.6;
        if (side < 0) glow(ctx, x, y, 2.6 * w.s + 1.4, mix(WARM, CANDLE, 0.4), (0.55 + 0.3 * -side) * tw * fade);
        else glow(ctx, x, y, 2.2 * w.s + 1.2, ICE, (0.12 + 0.4 * side) * tw * fade);
      }
    };
    drawSwirl(false);

    // the halves themselves
    drawShadowHalf(D.x - ux * FACE * R * sD, D.y - uy * FACE * R * sD, rot, sD, env, lit);
    drawLightHalf(oLx, oLy, rot, sL, env);

    drawSwirl(true);

    // the moment they meet again
    if (env > 0.01) {
      glow(ctx, gx, gy, R * 2.4, WARM, env * 0.35, false);
      const ring = fl * 320;
      if (fl < 1.4) {
        ctx.beginPath();
        ctx.arc(gx, gy, ring, 0, TAU);
        ctx.strokeStyle = rgba(WARM, (1 - fl / 1.4) * 0.3 * flashAmp);
        ctx.lineWidth = 1.2 * px;
        ctx.globalCompositeOperation = 'lighter';
        ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    for (const m of motes) {
      const a = Math.min(1, (m.life / m.max) * 2) * Math.min(1, (m.max - m.life) * 5);
      glow(ctx, m.x, m.y, m.r, m.c, a * 0.7);
    }
    ctx.globalAlpha = 1;
    // the stage has no edges: everything thins out towards the sides
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = edgeX;
    ctx.fillRect(0, 0, Wd, Hd);
    ctx.fillStyle = edgeY;
    ctx.fillRect(0, 0, Wd, Hd);
    ctx.globalCompositeOperation = 'source-over';
    place2dom();
  };
  let edgeX: CanvasGradient | string = 'transparent';
  let edgeY: CanvasGradient | string = 'transparent';
  const edges = (Wd: number, Hd: number) => {
    const gx = ctx.createLinearGradient(0, 0, Wd, 0);
    gx.addColorStop(0, 'rgba(0,0,0,1)');
    gx.addColorStop(0.14, 'rgba(0,0,0,0)');
    gx.addColorStop(0.86, 'rgba(0,0,0,0)');
    gx.addColorStop(1, 'rgba(0,0,0,1)');
    edgeX = gx;
    const gy = ctx.createLinearGradient(0, 0, 0, Hd);
    gy.addColorStop(0, 'rgba(0,0,0,1)');
    gy.addColorStop(0.15, 'rgba(0,0,0,0)');
    gy.addColorStop(0.85, 'rgba(0,0,0,0)');
    gy.addColorStop(1, 'rgba(0,0,0,1)');
    edgeY = gy;
  };

  /* ---------- labels, grips and the line on the stage ---------- */
  const pct = (x: number, y: number) => [((x - view.x0) / view.w) * 100, ((y - view.y0) / view.h) * 100];
  const place2dom = () => {
    for (const b of [L, D]) {
      // the label rides on the far side, away from the other half, and stays inside the stage
      const o = b === L ? D : L;
      let ox = b.x - o.x;
      let oy = b.y - o.y;
      const d = Math.hypot(ox, oy) || 1;
      ox /= d;
      oy /= d;
      const off = R * 1.72;
      const [lx, ly] = pct(
        Math.max(view.x0 + 40 * px, Math.min(view.x0 + view.w - 40 * px, b.x + ox * off)),
        Math.max(view.y0 + 14 * px, Math.min(view.y0 + view.h - 50 * px, b.y + oy * off)),
      );
      const lab = labelEl[b.id];
      if (lab) {
        lab.style.left = `${lx}%`;
        lab.style.top = `${ly}%`;
      }
      const [gx, gy] = pct(b.x, b.y);
      const g = gripEl[b.id];
      if (g) {
        g.style.left = `${gx}%`;
        g.style.top = `${gy}%`;
      }
    }
    // the line written on the stage
    let want = 'idle';
    if (drag.who) want = tau > 0.8 ? 'taut' : 'pull';
    else if (parted || T < backUntil) want = 'back';
    swapLine(want);
  };
  let lineShown = 'idle';
  let lineAt = -10;
  let lineTimer = 0;
  const swapLine = (want: string) => {
    if (!lineEl || want === lineShown || T - lineAt < 0.8) return;
    lineShown = want;
    lineAt = T;
    window.clearTimeout(lineTimer);
    if (reduced) {
      lineEl.textContent = lines[want] ?? '';
      return;
    }
    lineEl.classList.remove('is-on');
    lineTimer = window.setTimeout(() => {
      lineEl.textContent = lines[want] ?? '';
      lineEl.classList.add('is-on');
    }, 280);
  };

  /* ---------- input ---------- */
  const toScene = (e: PointerEvent): [number, number] => {
    const r = stage.getBoundingClientRect();
    return [view.x0 + ((e.clientX - r.left) / r.width) * view.w, view.y0 + ((e.clientY - r.top) / r.height) * view.h];
  };
  const release = () => {
    if (!drag.who) return;
    drag.who.vx *= 0.6;
    drag.who.vy *= 0.6;
    if (tau > 0.22) parted = Math.min(1, tau);
    drag.who = null;
    drag.pid = -1;
    stage.classList.remove('is-dragging');
    if (reduced || !running) {
      settle(3.2);
      draw();
    }
  };
  const grab = (b: Body, kind: Drag['kind']) => {
    touched = true;
    if (drag.who && drag.who !== b) release();
    drag.who = b;
    drag.kind = kind;
  };
  const bodyOf = (w: Who) => (w === 'light' ? L : D);

  (Object.keys(gripEl) as Who[]).forEach((w) => {
    const g = gripEl[w];
    if (!g) return;
    const b = bodyOf(w);
    g.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      try {
        g.setPointerCapture(e.pointerId);
      } catch {
        /* the pointer is already gone */
      }
      grab(b, 'pointer');
      const [sx, sy] = toScene(e);
      drag.ox = sx - b.x;
      drag.oy = sy - b.y;
      drag.tx = b.x;
      drag.ty = b.y;
      drag.pid = e.pointerId;
      stage.classList.add('is-dragging');
    });
    g.addEventListener('pointermove', (e) => {
      if (drag.who !== b || drag.pid !== e.pointerId) return;
      const [sx, sy] = toScene(e);
      [drag.tx, drag.ty] = limit(sx - drag.ox, sy - drag.oy);
      if (reduced || !running) {
        settle(0.9);
        draw();
      }
    });
    const up = (e: PointerEvent) => {
      if (drag.pid === e.pointerId) release();
    };
    g.addEventListener('pointerup', up);
    g.addEventListener('pointercancel', up);
    g.addEventListener('lostpointercapture', up);
    g.addEventListener('pointerenter', () => (b.hover = 1));
    g.addEventListener('pointerleave', () => (b.hover = 0));
    g.addEventListener('focus', () => (b.hover = 1));
    g.addEventListener('blur', () => {
      b.hover = 0;
      if (drag.who === b && drag.kind === 'key') release();
    });
    // keyboard: the arrows pull the half that way and hold it a moment; Enter or Space gives one tug; Escape lets go
    g.addEventListener('keydown', (e) => {
      const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const d = dirs[e.key];
      if (d) {
        e.preventDefault();
        if (drag.who !== b || drag.kind !== 'key') {
          grab(b, 'key');
          drag.tx = b.x;
          drag.ty = b.y;
        }
        [drag.tx, drag.ty] = limit(drag.tx + d[0] * 60, drag.ty + d[1] * 60);
        drag.until = T + 1.6;
        if (reduced || !running) {
          settle(0.9);
          draw();
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        grab(b, 'key');
        const a = Math.atan2(b.y - CY, b.x - CX);
        [drag.tx, drag.ty] = limit(CX + Math.cos(a) * 290, CY + Math.sin(a) * 290);
        drag.until = T + 1.5;
        if (reduced || !running) {
          settle(0.9);
          draw();
        }
      } else if (e.key === 'Escape') release();
    });
  });

  /* ---------- size ---------- */
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    if (!cssW || !cssH) return;
    // narrow stages look closer at the halves
    view.w = cssW < 520 ? 880 : 1000;
    view.h = view.w * (cssH / cssW);
    view.x0 = CX - view.w / 2;
    view.y0 = cssW < 520 ? CY - view.h * 0.46 : 0;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    k = canvas.width / view.w;
    px = view.w / cssW;
    edges(canvas.width, canvas.height);
    draw();
  };

  let running = false;
  if (reduced) {
    settle(1);
    size();
    new ResizeObserver(size).observe(canvas);
    return;
  }
  size();
  new ResizeObserver(size).observe(canvas);
  loop(
    stage,
    (dt) => {
      step(dt);
      draw();
    },
    {
      onChange: (on) => {
        running = on;
        if (!on && drag.who && drag.kind !== 'pointer') release();
      },
    },
  );
}
