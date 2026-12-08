import { reduced, mulberry32, clamp, lerp, easeOutCubic } from '../core';
import { TAU, rgba, mix, smooth, glow, layer as kitLayer, mount, type C2, type RGB, type Render } from './canvas-kit';
import { RUNES, runeById, type RuneId } from '~/components/world/altessa/runes';

/**
 * Living pictures for the "Binding the wind" bento. Every cell is one canvas on the same high sky: deep azure above,
 * a glow of cloud below, slanting threads of wind. Stones are small floating islands with a crystal in the underside.
 * Gold is the metal of the runes; azure, cloud and crystal violet are tints only.
 */

const GOLD: RGB = [220, 189, 126];
const GOLD_HI: RGB = [246, 229, 184];
const AZURE: RGB = [127, 196, 236];
const CLOUD: RGB = [241, 236, 226];
const CRYSTAL: RGB = [194, 180, 234];
const OCHRE: RGB = [220, 174, 102];
const ICE: RGB = [214, 236, 255];
const ASH: RGB = [130, 140, 152];

/* ---------- light ---------- */
/** Stroke the current path (or a given one) as light: a wide haze, a halo and a fine core. */
function bloom(ctx: C2, c: RGB, a: number, w = 1, path?: Path2D) {
  if (a <= 0.004) return;
  const op = ctx.globalCompositeOperation;
  const st = (p?: Path2D) => (p ? ctx.stroke(p) : ctx.stroke());
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(c, a * 0.07);
  ctx.lineWidth = w * 8;
  st(path);
  ctx.strokeStyle = rgba(c, a * 0.2);
  ctx.lineWidth = w * 3;
  st(path);
  ctx.strokeStyle = rgba(mix(c, [255, 255, 245], 0.45), a);
  ctx.lineWidth = w;
  st(path);
  ctx.globalCompositeOperation = op;
}

/* ---------- the high sky behind every picture ---------- */
function sky(c: C2, W: number, H: number) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#040a18');
  g.addColorStop(0.6, '#0a1628');
  g.addColorStop(1, '#13243a');
  c.fillStyle = g;
  c.fillRect(-40, -40, W + 80, H + 80);
  // the sea of clouds far below, lit by a sun out of frame
  const r = mulberry32(Math.round(W * 7 + H));
  for (let i = 0; i < 9; i++) {
    const x = (i / 8) * W + (r() - 0.5) * W * 0.12;
    const y = H * (1.02 + r() * 0.06);
    const rx = W * (0.16 + r() * 0.12);
    const ry = H * (0.1 + r() * 0.06);
    const gr = c.createRadialGradient(x, y, 0, x, y, rx);
    gr.addColorStop(0, 'rgba(241,236,226,0.1)');
    gr.addColorStop(0.6, 'rgba(200,190,180,0.04)');
    gr.addColorStop(1, 'rgba(200,190,180,0)');
    c.save();
    c.translate(x, y);
    c.scale(1, ry / rx);
    c.translate(-x, -y);
    c.fillStyle = gr;
    c.fillRect(x - rx, y - rx, rx * 2, rx * 2);
    c.restore();
  }
  const v = c.createRadialGradient(W / 2, H * 0.5, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.8);
  v.addColorStop(0, 'rgba(2,6,14,0)');
  v.addColorStop(1, 'rgba(2,6,14,0.55)');
  c.fillStyle = v;
  c.fillRect(-40, -40, W + 80, H + 80);
}
/** the sky behind a picture, painted once per size, with room round it for the parallax */
function layer(M = 12) {
  const l = kitLayer(M);
  return (W: number, H: number, dpr: number, draw: (c: C2, W: number, H: number) => void) => l(W, H, dpr, draw).put;
}

/* ---------- threads of wind ---------- */
type Streak = { x: number; y: number; z: number; ph: number; len: number };
const WA = -0.2; // the wind runs slightly uphill, left to right
const WC = Math.cos(WA);
const WS = Math.sin(WA);
function makeWind(n: number, seed: number): Streak[] {
  const r = mulberry32(seed);
  return Array.from({ length: n }, () => ({ x: r() * 1.3 - 0.15, y: r() * 1.2, z: r(), ph: r() * TAU, len: 0.05 + r() * 0.11 }));
}
/**
 * speed(x, y) scales how fast a thread moves where its head is (0 stops it dead); still(x, y) greys a thread out and
 * dims it, for the calm.
 */
function wind(
  ctx: C2,
  ws: Streak[],
  W: number,
  H: number,
  t: number,
  dt: number,
  a: number,
  speed: (x: number, y: number) => number = () => 1,
  still: (x: number, y: number) => number = () => 0,
) {
  if (a <= 0.004) return;
  ctx.lineWidth = 1;
  for (const s of ws) {
    const px = s.x * W;
    const py = s.y * H;
    const k = speed(px, py);
    if (dt) {
      const v = (36 + 110 * s.z) * k;
      s.x += (v * WC * dt) / W;
      s.y += (v * WS * dt) / H;
      if (s.x > 1.2 || s.y < -0.1) {
        s.x = -0.15 - Math.random() * 0.1;
        s.y = 0.05 + Math.random() * 1.15;
      }
    }
    const q = still(px, py);
    const L = s.len * W * (0.55 + 0.45 * s.z);
    const tw = 0.65 + 0.35 * Math.sin(t * 0.9 + s.ph);
    const al = a * (0.1 + 0.22 * s.z) * tw * (1 - 0.55 * q);
    const g = ctx.createLinearGradient(px - L * WC, py - L * WS, px, py);
    const c = mix(CLOUD, ASH, q);
    g.addColorStop(0, rgba(c, 0));
    g.addColorStop(1, rgba(c, al));
    ctx.strokeStyle = g;
    ctx.beginPath();
    ctx.moveTo(px - L * WC, py - L * WS);
    ctx.lineTo(px, py);
    ctx.stroke();
  }
}

/* ---------- a stone: a small floating island with a crystal in its underside ---------- */
const ROCK = new Path2D('M-1 -0.18 L-0.62 -0.36 L-0.1 -0.42 L0.42 -0.34 L1 -0.14 L0.78 0.16 L0.44 0.46 L0.12 0.86 L-0.18 0.6 L-0.52 0.4 L-0.86 0.12 Z');
const ROCK_TOP = new Path2D('M-1 -0.18 L-0.62 -0.36 L-0.1 -0.42 L0.42 -0.34 L1 -0.14');
const ROCK_FACET = new Path2D('M-0.62 -0.36 L-0.4 0.1 L0.12 0.86 M0.42 -0.34 L0.3 0.1 L0.44 0.46 M-0.4 0.1 L0.3 0.1');
const SHARD = new Path2D('M-0.04 0.46 L0.1 0.62 L0.02 1.04 L-0.13 0.66 Z');
type RockOpts = { rot?: number; lit?: number; a?: number; frost?: number; light?: number };
function rock(ctx: C2, x: number, y: number, s: number, o: RockOpts = {}) {
  const { rot = 0, lit = 1, a = 1, light = 0 } = o;
  if (a <= 0.004) return;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  const g = ctx.createLinearGradient(0, -0.45, 0, 0.9);
  g.addColorStop(0, '#8a7058');
  g.addColorStop(0.3, '#43363a');
  g.addColorStop(1, '#141626');
  ctx.fillStyle = g;
  ctx.fill(ROCK);
  ctx.lineWidth = 1.1 / s;
  ctx.strokeStyle = 'rgba(10,14,24,0.6)';
  ctx.stroke(ROCK_FACET);
  ctx.lineWidth = 1.4 / s;
  ctx.strokeStyle = rgba(mix(OCHRE, CLOUD, light), 0.55 + 0.4 * light);
  ctx.stroke(ROCK_TOP);
  ctx.fillStyle = rgba(mix([120, 104, 170], CRYSTAL, lit), 0.95);
  ctx.fill(SHARD);
  ctx.lineWidth = 1 / s;
  ctx.strokeStyle = rgba(CRYSTAL, 0.4 + 0.5 * lit);
  ctx.stroke(SHARD);
  ctx.restore();
  // the crystal glows from within
  const cx = x - Math.sin(rot) * 0.74 * s;
  const cy = y + Math.cos(rot) * 0.74 * s;
  glow(ctx, cx, cy, s * 0.9, CRYSTAL, a * lit * 0.5, false);
  glow(ctx, cx, cy, s * 0.3, CRYSTAL, a * lit * 0.6);
}

/* ---------- runes on canvas, from the same paths as the SVG ---------- */
const RP = Object.fromEntries(RUNES.map((r) => [r.id, { axis: new Path2D(r.axis), marks: new Path2D(r.marks) }])) as Record<
  RuneId,
  { axis: Path2D; marks: Path2D }
>;
/** One rune centred at x, y; sc maps rune units (80 tall) to pixels. lit adds a halo. */
function rune(ctx: C2, id: RuneId, x: number, y: number, sc: number, c: RGB, a: number, lit = 0) {
  if (a <= 0.004) return;
  const p = RP[id];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (lit > 0.004) {
    for (const path of [p.axis, p.marks]) bloom(ctx, c, a * lit, 2.4, path);
  } else {
    ctx.strokeStyle = rgba(c, a);
    ctx.lineWidth = 2.4;
    ctx.stroke(p.axis);
    ctx.stroke(p.marks);
  }
  ctx.restore();
}
/** A rune cut into crystal: a dark groove with a thin lit lip. */
function carved(ctx: C2, id: RuneId, x: number, y: number, sc: number, a: number) {
  const p = RP[id];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = `rgba(6,8,20,${(0.55 * a).toFixed(3)})`;
  ctx.stroke(p.axis);
  ctx.stroke(p.marks);
  ctx.translate(0.7, 0.9);
  ctx.lineWidth = 1;
  ctx.strokeStyle = rgba(CRYSTAL, 0.35 * a);
  ctx.stroke(p.axis);
  ctx.stroke(p.marks);
  ctx.restore();
}
/** A stave: runes stacked on one axis, the first on top. Each rune is 80 units tall, so the axes run into one line. */
function stave(ctx: C2, ids: RuneId[], x: number, y: number, sc: number, c: RGB, a: number, lit = 0) {
  ids.forEach((id, i) => rune(ctx, id, x, y + (i - (ids.length - 1) / 2) * 80 * sc, sc, c, a, lit));
}

/* ---------- mounting: dpr ≤ 2, resize, parallax, offscreen pause ---------- */
const FROST = (() => {
  const r = mulberry32(41);
  const segs: { x1: number; y1: number; x2: number; y2: number; d: number }[] = [];
  const grow = (x: number, y: number, ang: number, len: number, d: number, depth: number) => {
    for (let i = 0; i < 4 && len > 0.04; i++) {
      const nx = x + Math.cos(ang) * len;
      const ny = y + Math.sin(ang) * len;
      segs.push({ x1: x, y1: y, x2: nx, y2: ny, d });
      if (depth < 2 && r() < 0.7) grow(nx, ny, ang + (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.4), len * 0.6, d + 1, depth + 1);
      x = nx;
      y = ny;
      ang += (r() - 0.5) * 0.5;
      len *= 0.85;
      d += 1;
    }
  };
  [
    [0.04, 0.72, -1.7],
    [-0.5, 0.3, -2.4],
    [0.6, 0.2, -0.6],
    [-0.1, -0.38, 2.2],
    [0.5, -0.32, 1.4],
  ].forEach(([x, y, a]) => grow(x, y, a, 0.2, 0, 0));
  const max = Math.max(...segs.map((s) => s.d));
  return { segs, max };
})();

type Mote = { x: number; y: number; vx: number; vy: number };

function initRunes(root: HTMLElement) {
  const box = root.querySelector<HTMLElement>('[data-binding-pic="runes"]');
  if (!box) return;
  const svg = box.querySelector<SVGSVGElement>('[data-glyph]')!;
  const cap = box.querySelector<HTMLElement>('[data-sense]')!;
  const nameEl = box.querySelector<HTMLElement>('[data-sense-name]')!;
  const wordEl = box.querySelector<HTMLElement>('[data-sense-word]')!;
  const lineEl = box.querySelector<HTMLElement>('[data-sense-line]')!;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-rune]')];
  const ws = makeWind(30, 11);
  const bg = layer();
  const rnd = mulberry32(5);
  let cur: RuneId = 'aun';
  let s = 0;
  let motes: Mote[] = [];
  let anims: Animation[] = [];

  /** what each scene looks like when nothing moves */
  const STILL: Record<RuneId, number> = {
    aun: 1.9, dess: 2.2, vey: 2.4, kor: 1.2, tal: 2, lis: 2.2, mer: 2.6, ren: 2, ilu: 2, sev: 3, bra: 0.97, hesh: 3,
  };

  const resetMotes = () => {
    motes = Array.from({ length: 7 }, () => {
      const a = rnd() * TAU;
      const v = 0.25 + rnd() * 0.35;
      return { x: (rnd() - 0.5) * 0.8, y: (rnd() - 0.5) * 0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v };
    });
  };
  resetMotes();

  const render: Render = (ctx, W, H, t, dt, P, dpr) => {
    s += dt;
    bg(W, H, dpr, sky)(ctx, -P.x * 5, -P.y * 3);
    const capH = cap.offsetHeight + 18;
    const glyphW = W * (W < 560 ? 0.34 : 0.38);
    const cx = glyphW + (W - glyphW) * 0.5;
    const cy = (H - capH) * 0.5 + 6;
    const u = Math.min((W - glyphW) * 0.36, (H - capH) * 0.42);
    const sc = u * 0.38;
    const id = cur;
    const fade = smooth(0.25, 0.8, s);

    // how the wind behaves in each scene
    let speed: (x: number, y: number) => number = () => 1;
    let still: (x: number, y: number) => number = () => 0;
    let wa = 1;
    if (id === 'vey') speed = () => 2.6;
    else if (id === 'tal') speed = () => 2;
    else if (id === 'kor' || id === 'sev' || id === 'ilu') speed = () => 0.5;
    else if (id === 'hesh') {
      const k = 1 - smooth(0.2, 2.4, s);
      speed = () => k;
      still = () => 1 - k;
      wa = 0.5 + 0.5 * k;
    } else if (id === 'ren') {
      const R = u * 0.85;
      const inside = (x: number, y: number) => (Math.hypot(x - cx, y - cy) < R ? 1 : 0);
      speed = (x, y) => 1 - inside(x, y) * 0.85;
      still = (x, y) => inside(x, y);
    }
    wind(ctx, ws, W, H, t, dt, wa, speed, still);

    ctx.save();
    ctx.globalAlpha = fade;
    switch (id) {
      case 'aun': {
        const f = (s * 0.24) % 1;
        const y = cy + u * 0.9 - f * u * 1.9;
        const a = smooth(0, 0.14, f) * (1 - smooth(0.8, 1, f));
        for (let i = 1; i < 7; i++) {
          const yy = y + sc + i * u * 0.13;
          glow(ctx, cx + Math.sin(i * 2.3 + s * 2) * sc * 0.4, yy, 2.4, GOLD, a * (1 - i / 7) * 0.7);
        }
        rock(ctx, cx, y, sc, { rot: Math.sin(s * 0.9) * 0.05, a });
        break;
      }
      case 'dess': {
        const f = (s * 0.3) % 1;
        const y = cy - u * 0.75 + Math.pow(f, 2.2) * u * 1.9;
        const a = smooth(0, 0.12, f) * (1 - smooth(0.86, 1, f));
        // pressure lines above it, getting longer as it falls
        ctx.lineWidth = 1;
        for (let i = -1; i <= 1; i++) {
          const L = u * (0.15 + f * 0.5);
          ctx.strokeStyle = rgba(GOLD, a * 0.35);
          ctx.beginPath();
          ctx.moveTo(cx + i * sc * 0.5, y - sc * 0.5 - L);
          ctx.lineTo(cx + i * sc * 0.5, y - sc * 0.5);
          ctx.stroke();
        }
        rock(ctx, cx, y, sc, { a });
        // it sinks into the cloud below, which closes over it
        const yc = cy + u * 0.95;
        for (let i = -3; i <= 3; i++) {
          const x = cx + i * u * 0.32;
          const r = u * (0.36 - Math.abs(i) * 0.035);
          const gr = ctx.createRadialGradient(x, yc, 0, x, yc, r);
          gr.addColorStop(0, 'rgba(70,84,106,0.95)');
          gr.addColorStop(0.55, 'rgba(46,58,80,0.6)');
          gr.addColorStop(1, 'rgba(30,40,60,0)');
          ctx.fillStyle = gr;
          ctx.fillRect(x - r, yc - r, r * 2, r * 2);
        }
        const hit = smooth(0.62, 0.7, f) * (1 - smooth(0.7, 0.95, f));
        if (hit > 0) {
          for (let i = 0; i < 6; i++) {
            const side = i % 2 ? 1 : -1;
            const k = smooth(0.62, 0.95, f);
            glow(ctx, cx + side * (0.2 + i * 0.12) * u * k * 1.6, yc - u * 0.28 - Math.sin(k * Math.PI) * u * 0.18 * (1 - i / 8), 7, CLOUD, hit * 0.35, false);
          }
        }
        break;
      }
      case 'vey': {
        const f = (s * 0.21) % 1;
        const x = cx - u * 1.25 + f * u * 2.5;
        const y = cy + u * 0.35 - f * u * 0.7 + Math.sin(f * TAU * 1.5) * u * 0.1;
        const a = smooth(0, 0.12, f) * (1 - smooth(0.85, 1, f));
        ctx.lineWidth = 1.2;
        for (let i = -1; i <= 1; i++) {
          const yy = y + i * sc * 0.45;
          const L = u * (0.45 + 0.15 * Math.abs(i));
          const g = ctx.createLinearGradient(x - L, yy, x - sc, yy);
          g.addColorStop(0, rgba(CLOUD, 0));
          g.addColorStop(1, rgba(CLOUD, a * 0.45));
          ctx.strokeStyle = g;
          ctx.beginPath();
          ctx.moveTo(x - L, yy + L * 0.2);
          ctx.quadraticCurveTo(x - L * 0.5, yy + L * 0.08, x - sc, yy);
          ctx.stroke();
        }
        rock(ctx, x, y, sc * 0.9, { rot: 0.25 + Math.sin(s * 1.6) * 0.12 + f * 0.6, a });
        break;
      }
      case 'kor': {
        // the line of the wind, and a stone turning round it
        ctx.setLineDash([2, 5]);
        ctx.strokeStyle = rgba(GOLD, 0.3);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy - u * 0.95);
        ctx.lineTo(cx, cy + u * 0.95);
        ctx.stroke();
        ctx.setLineDash([]);
        const rx = u * 0.85;
        const ry = u * 0.24;
        const th = s * 1.5;
        ctx.strokeStyle = rgba(GOLD, 0.16);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
        ctx.stroke();
        for (let i = 1; i < 14; i++) {
          const a = th - i * 0.09;
          glow(ctx, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, 2.2, GOLD, (1 - i / 14) * 0.6);
        }
        const d = Math.sin(th);
        rock(ctx, cx + Math.cos(th) * rx, cy + Math.sin(th) * ry, sc * (0.82 + 0.22 * d), { rot: th * 0.6, a: 0.7 + 0.3 * d });
        break;
      }
      case 'tal': {
        const jit = Math.sin(s * 37) * 0.6;
        rock(ctx, cx + jit, cy, sc);
        // the clamps of Tal close on it from above and below
        const k = smooth(0.4, 1, s);
        const p = RP.tal.marks;
        ctx.save();
        ctx.translate(cx, cy + sc * 0.3);
        ctx.scale((sc * 1.45) / 14, ((sc * 1.0) / 22) * (1.5 - 0.5 * k));
        ctx.lineCap = 'round';
        bloom(ctx, GOLD, k * (0.65 + 0.2 * Math.sin(s * 3)), (2.4 * 14) / (sc * 1.45), p);
        ctx.restore();
        // grit torn past by the wind, none of it moving the stone
        for (let i = 0; i < 8; i++) {
          const f = (s * (0.9 + (i % 3) * 0.3) + i * 0.137) % 1;
          const yy = cy + (((i * 0.37) % 1) - 0.5) * u * 1.4;
          glow(ctx, cx - u * 1.3 + f * u * 2.6, yy - f * u * 0.4, 1.8, CLOUD, 0.5 * Math.sin(f * Math.PI));
        }
        break;
      }
      case 'lis': {
        const T = 4.6;
        const f = s % T;
        const peg = { x: cx, y: cy + u * 0.92 };
        const a = smooth(0, 0.4, f) * (1 - smooth(4.1, 4.6, f));
        const snap = 1.5;
        const fl = Math.max(0, f - snap);
        const y = cy + u * 0.1 - (f < snap ? smooth(0, snap, f) * u * 0.08 : u * 0.08 + fl * fl * u * 0.9);
        // the mooring post on a ledge
        ctx.fillStyle = rgba([40, 36, 44], a);
        ctx.fillRect(peg.x - u * 0.45, peg.y, u * 0.9, 4);
        ctx.strokeStyle = rgba(OCHRE, 0.5 * a);
        ctx.beginPath();
        ctx.moveTo(peg.x - u * 0.45, peg.y);
        ctx.lineTo(peg.x + u * 0.45, peg.y);
        ctx.stroke();
        ctx.fillStyle = rgba([60, 50, 50], a);
        ctx.fillRect(peg.x - 3, peg.y - 10, 6, 10);
        const top = { x: cx, y: y + sc * 0.95 };
        if (f < snap) {
          const tr = Math.sin(f * 50) * smooth(0.5, snap, f) * 1.6;
          ctx.strokeStyle = rgba(GOLD, 0.8 * a);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(peg.x, peg.y - 8);
          ctx.quadraticCurveTo(cx + tr, (top.y + peg.y) / 2, top.x, top.y);
          ctx.stroke();
        } else {
          // the two ends of the cut rope recoil and fall slack
          const k = smooth(0, 0.5, fl);
          const mid = (top.y + peg.y) / 2 + 4;
          const ra = a * (1 - smooth(0.8, 2, fl));
          ctx.strokeStyle = rgba(GOLD, 0.8 * ra);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(peg.x, peg.y - 8);
          ctx.quadraticCurveTo(cx - 10 * k, lerp(mid, peg.y - 4, k), cx - 14 * k, lerp(mid, peg.y + 6, k));
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(top.x, top.y);
          ctx.quadraticCurveTo(cx + 6 * k, top.y + u * 0.2 * (1 - k * 0.5), cx + 10 * k, top.y + u * 0.3 * (1 - k * 0.6));
          ctx.stroke();
          glow(ctx, cx, mid, 26, GOLD_HI, a * (1 - smooth(0, 0.35, fl)));
        }
        rock(ctx, cx, y, sc, { a: a * (1 - smooth(2.2, 2.9, f)) });
        break;
      }
      case 'mer': {
        const T = 5.5;
        const f = s % T;
        const a = smooth(0, 0.4, f) * (1 - smooth(5, 5.5, f));
        const tie = smooth(0.6, 1.1, f);
        const pull = smooth(1.1, 2.4, f);
        const turn = smooth(1.8, 5.5, f) * 1.4;
        const d = lerp(u * 0.9, u * 0.36, pull);
        const p1 = { x: cx - Math.cos(turn) * d, y: cy - Math.sin(turn) * d * 0.35 };
        const p2 = { x: cx + Math.cos(turn) * d, y: cy + Math.sin(turn) * d * 0.35 };
        rock(ctx, p1.x, p1.y, sc * 0.78, { rot: -0.2 + turn * 0.3, a });
        rock(ctx, p2.x, p2.y, sc * 0.78, { rot: 0.2 + turn * 0.3, a });
        if (tie > 0) {
          const e1 = { x: p1.x + sc * 0.5, y: p1.y };
          const e2 = { x: p2.x - sc * 0.5, y: p2.y };
          const m = { x: lerp(e1.x, e2.x, tie), y: lerp(e1.y, e2.y, tie) };
          ctx.beginPath();
          ctx.moveTo(e1.x, e1.y);
          ctx.lineTo(m.x, m.y);
          bloom(ctx, GOLD, a * 0.9, 1.3);
          for (const e of [e1, tie > 0.99 ? e2 : null]) {
            if (!e) continue;
            ctx.beginPath();
            ctx.arc(e.x, e.y, 3.2, 0, TAU);
            bloom(ctx, GOLD, a * 0.8, 1);
          }
        }
        break;
      }
      case 'ren': {
        const R = u * 0.85;
        const draw = smooth(0.15, 1.1, s);
        ctx.beginPath();
        ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + TAU * draw);
        bloom(ctx, GOLD, 0.5, 1);
        rock(ctx, cx, cy - sc * 0.2, sc * 0.85, { rot: Math.sin(s * 0.8) * 0.06 });
        for (const m of motes) {
          if (dt) {
            m.x += m.vx * dt * 0.6;
            m.y += m.vy * dt * 0.6;
            const r = Math.hypot(m.x, m.y);
            if (r > 0.92) {
              const nx = m.x / r;
              const ny = m.y / r;
              const dot = m.vx * nx + m.vy * ny;
              if (dot > 0) {
                m.vx -= 2 * dot * nx;
                m.vy -= 2 * dot * ny;
                glow(ctx, cx + nx * R, cy + ny * R, 12, GOLD_HI, 0.6 * draw);
              }
              m.x = nx * 0.92;
              m.y = ny * 0.92;
            }
          }
          glow(ctx, cx + m.x * R, cy + m.y * R, 3, CLOUD, 0.8);
        }
        break;
      }
      case 'ilu': {
        const k = smooth(0.3, 1.4, s);
        const pulse = 0.85 + 0.15 * Math.sin(s * 2.2);
        const lx = cx;
        const ly = cy + sc * 0.74;
        glow(ctx, lx, ly, u * 1.4 * k, [255, 236, 196], 0.3 * k * pulse, false);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU + s * 0.12;
          const L = u * (0.6 + 0.35 * ((i * 7) % 3) / 2) * k;
          const g = ctx.createLinearGradient(lx, ly, lx + Math.cos(a) * L, ly + Math.sin(a) * L);
          g.addColorStop(0, rgba(GOLD_HI, 0.35 * k * pulse));
          g.addColorStop(1, rgba(GOLD_HI, 0));
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx + Math.cos(a) * L, ly + Math.sin(a) * L);
          ctx.stroke();
        }
        ctx.restore();
        rock(ctx, cx, cy, sc, { light: k, lit: 0.6 + 0.4 * k, rot: Math.sin(s * 0.7) * 0.04 });
        glow(ctx, lx, ly, sc * 0.7, [255, 246, 220], k * pulse);
        break;
      }
      case 'sev': {
        const k = smooth(0.2, 2.8, s);
        glow(ctx, cx, cy, u * 1.1, AZURE, 0.12 * k, false);
        rock(ctx, cx, cy, sc, { lit: 1 - 0.5 * k });
        // frost grows over the stone, branch by branch
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sc, sc);
        ctx.clip(ROCK);
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.1 / sc;
        const reach = k * (FROST.max + 1);
        for (const g of FROST.segs) {
          const p = clamp(reach - g.d);
          if (p <= 0) continue;
          ctx.strokeStyle = rgba(ICE, 0.75);
          ctx.beginPath();
          ctx.moveTo(g.x1, g.y1);
          ctx.lineTo(lerp(g.x1, g.x2, p), lerp(g.y1, g.y2, p));
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rgba(ICE, 0.12 * k);
        ctx.fill(ROCK);
        ctx.restore();
        // breath of cold: slow flakes
        for (let i = 0; i < 12; i++) {
          const f = (s * 0.08 + i * 0.0833) % 1;
          const x = cx + Math.sin(i * 1.9 + s * 0.6) * u * 0.9;
          const y = cy - u * 0.9 + f * u * 1.9;
          glow(ctx, x, y, 2.2, ICE, k * 0.8 * Math.sin(f * Math.PI));
        }
        break;
      }
      case 'bra': {
        const T = 2.6;
        const n = Math.floor(s / T);
        const f = s % T;
        const strike = 0.9;
        const e = f - strike;
        const flash = e >= 0 ? Math.exp(-e * 7) : 0;
        const jolt = e >= 0 ? Math.sin(e * 40) * Math.exp(-e * 8) * 3 : 0;
        const crackle = smooth(0, strike, f) * (e < 0 ? 1 : 0);
        const tx = cx;
        const ty = cy + sc * 0.8;
        // charging: a few sparks gather above
        for (let i = 0; i < 4; i++) {
          glow(ctx, cx + Math.sin(s * 9 + i * 2) * u * 0.3, cy - u * 1 + Math.cos(s * 7 + i) * 6, 2, AZURE, crackle * 0.7);
        }
        if (flash > 0.01) {
          ctx.fillStyle = rgba([200, 226, 255], flash * 0.12);
          ctx.fillRect(0, 0, W, H);
          const r = mulberry32(n * 31 + 7);
          ctx.beginPath();
          let x = cx + (r() - 0.5) * u * 0.6;
          let y = -4;
          ctx.moveTo(x, y);
          const steps = 9;
          for (let i = 1; i <= steps; i++) {
            const q = i / steps;
            x = lerp(x, tx, 0.35) + (r() - 0.5) * u * 0.35 * (1 - q);
            y = lerp(-4, ty, q);
            ctx.lineTo(i === steps ? tx : x, y);
          }
          bloom(ctx, AZURE, flash, 1.6);
          for (let i = 0; i < 2; i++) {
            const rr = u * (0.25 + e * 2.2 + i * 0.25);
            ctx.beginPath();
            ctx.arc(tx, ty, rr, 0, TAU);
            ctx.strokeStyle = rgba(AZURE, flash * 0.35);
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
        rock(ctx, cx + jolt, cy, sc, { lit: 1 + flash, light: flash });
        glow(ctx, tx, ty, u * 0.5, AZURE, flash * 0.9);
        break;
      }
      case 'hesh': {
        const k = 1 - smooth(0.2, 2.4, s);
        rock(ctx, cx, cy + Math.sin(s * 1.4) * 4 * k, sc, { rot: Math.sin(s * 1.1) * 0.08 * k, lit: 0.5 + 0.5 * k });
        // three lines of still air below it, as on the rune
        const q = 1 - k;
        for (let i = 0; i < 3; i++) {
          const w = u * (0.6 - i * 0.18);
          ctx.strokeStyle = rgba(CLOUD, 0.25 * q);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx - w, cy + u * (0.55 + i * 0.12));
          ctx.lineTo(cx + w, cy + u * (0.55 + i * 0.12));
          ctx.stroke();
        }
        break;
      }
    }
    ctx.restore();
  };

  const m = mount(box, render, 0);

  /** Draw the rune on the big glyph: the axis first, then each mark in turn. */
  const drawGlyph = (id: RuneId, animate: boolean) => {
    anims.forEach((a) => a.cancel());
    anims = [];
    svg.querySelectorAll('.glyph__stroke').forEach((p) => p.remove());
    const r = runeById[id];
    const split = (d: string) => d.split(/(?=M)/).map((x) => x.trim()).filter(Boolean);
    const strokes = [...split(r.axis), ...split(r.marks)];
    let delay = 0;
    strokes.forEach((d, i) => {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', d);
      p.setAttribute('class', 'glyph__stroke');
      svg.appendChild(p);
      if (!animate) return;
      const len = p.getTotalLength();
      p.style.strokeDasharray = `${len + 1}px`;
      const dur = 140 + len * 6;
      anims.push(
        p.animate([{ strokeDashoffset: `${len + 1}px` }, { strokeDashoffset: '0px' }], {
          duration: dur,
          delay,
          fill: 'both',
          easing: i === 0 ? 'cubic-bezier(.55,0,.25,1)' : 'cubic-bezier(.3,0,.2,1)',
        }),
      );
      delay += dur * (i === 0 ? 0.85 : 0.75) + 40;
    });
  };

  const select = (id: RuneId, animate = !reduced) => {
    cur = id;
    s = reduced ? STILL[id] : 0;
    if (id === 'ren') resetMotes();
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rune === id)));
    const b = buttons.find((x) => x.dataset.rune === id)!;
    nameEl.textContent = b.dataset.name ?? '';
    wordEl.textContent = b.dataset.word ?? '';
    lineEl.textContent = b.dataset.line ?? '';
    drawGlyph(id, animate);
    m.repaint();
  };

  buttons.forEach((b, i) => {
    b.addEventListener('click', () => select(b.dataset.rune as RuneId));
    // arrows move along the twelve runes, as along one row
    b.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      let j = -1;
      if (step) j = (i + step + buttons.length) % buttons.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = buttons.length - 1;
      if (j < 0) return;
      e.preventDefault();
      buttons[j].focus();
      select(buttons[j].dataset.rune as RuneId);
    });
  });

  // fill in the first rune at once, and draw it when the cell comes into view
  select('aun', false);
  if (!reduced) {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        select(cur);
      },
      { threshold: 0.35 },
    );
    io.observe(box);
  }
}

/* =====================================================================================================
 * 2. Order matters: Aun + Tal hangs a stone in the air; Tal + Aun holds it down, pulls it up and tears it loose.
 * ===================================================================================================== */
function orderScene(): Render {
  const bg = layer();
  const ws = makeWind(22, 23);
  const T = 8.6;
  return (ctx, W, H, t, dt, P, dpr) => {
    bg(W, H, dpr, sky)(ctx, -P.x * 4, -P.y * 3);
    wind(ctx, ws, W, H, t, dt, 0.8);
    const f = t % T;
    const A = smooth(0, 0.5, f) * (1 - smooth(7.9, 8.6, f));
    const hw = W / 2;
    // the seam between the two halves
    const sg = ctx.createLinearGradient(0, H * 0.1, 0, H * 0.9);
    sg.addColorStop(0, rgba(GOLD, 0));
    sg.addColorStop(0.5, rgba(GOLD, 0.3));
    sg.addColorStop(1, rgba(GOLD, 0));
    ctx.fillStyle = sg;
    ctx.fillRect(hw - 0.5, H * 0.1, 1, H * 0.8);

    const halves: { x0: number; ids: [RuneId, RuneId]; snaps: boolean }[] = [
      { x0: 0, ids: ['aun', 'tal'], snaps: false },
      { x0: hw, ids: ['tal', 'aun'], snaps: true },
    ];
    for (const h of halves) {
      const sx = h.x0 + hw * 0.22;
      const sc = Math.min((H * 0.56) / 160, (hw * 0.24) / 48);
      const scy = H * 0.56;
      // the two runes come together and fuse on one axis
      const fuse = smooth(0.4, 1.5, f);
      const y1 = scy - 40 * sc;
      const y2 = scy + 40 * sc;
      const x2 = sx + (1 - fuse) * hw * 0.2;
      const y2b = y2 + (1 - fuse) * 14 * sc;
      const lit = smooth(1.5, 1.9, f) * (1 - smooth(7.2, 8.2, f));
      const col = mix(GOLD, GOLD_HI, lit * 0.5);
      rune(ctx, h.ids[0], sx, y1, sc, col, A * (0.55 + 0.45 * lit), lit);
      rune(ctx, h.ids[1], x2, y2b, sc, col, A * (0.55 + 0.45 * lit), lit);
      if (f > 1.45) glow(ctx, sx, scy, 22, GOLD_HI, A * (1 - smooth(1.45, 2.1, f)));

      // what the stave does
      const ex = h.x0 + hw * 0.64;
      const yG = H * 0.86;
      const rs = Math.min(hw, H) * 0.12;
      ctx.fillStyle = rgba([34, 32, 42], A);
      ctx.fillRect(ex - hw * 0.2, yG, hw * 0.4, 3);
      ctx.strokeStyle = rgba(OCHRE, 0.45 * A);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ex - hw * 0.2, yG);
      ctx.lineTo(ex + hw * 0.2, yG);
      ctx.stroke();
      const rest = yG - rs * 1.04;
      if (!h.snaps) {
        // rises, then hangs exactly where it is while the wind goes past
        const up = smooth(2.0, 3.1, f);
        const y = rest - up * H * 0.36;
        rock(ctx, ex, y, rs, { a: A });
        const k = up * lit;
        ctx.save();
        ctx.translate(ex, y + rs * 0.3);
        ctx.scale((rs * 1.5) / 14, (rs * 1.05) / 22);
        bloom(ctx, GOLD, A * k * 0.5, (2 * 14) / (rs * 1.5), RP.tal.marks);
        ctx.restore();
      } else {
        // held to the ledge and pulled up, harder and harder, until the bond gives
        const snapT = 4.7;
        const pullK = smooth(2.0, snapT, f);
        const fl = Math.max(0, f - snapT);
        const jit = f < snapT ? Math.sin(f * 60) * pullK * pullK * 2.2 : 0;
        const y = f < snapT ? rest - pullK * H * 0.12 + jit : rest - H * 0.12 - fl * fl * H * 1.4;
        const anchors = [ex - hw * 0.12, ex + hw * 0.12];
        const bottom = { x: ex, y: y + rs * 0.6 };
        if (f < snapT) {
          const hot = mix(GOLD, [255, 250, 235], pullK);
          for (const ax of anchors) {
            ctx.beginPath();
            ctx.moveTo(ax, yG);
            ctx.lineTo(bottom.x + (ax - ex) * 0.25 + jit * 0.5, bottom.y);
            bloom(ctx, hot, A * lit * (0.55 + 0.45 * pullK), 1 + pullK * 0.4);
          }
        } else {
          const k = smooth(0, 0.45, fl);
          const ra = A * (1 - smooth(0.2, 1.1, fl));
          for (const ax of anchors) {
            const side = Math.sign(ax - ex);
            ctx.beginPath();
            ctx.moveTo(ax, yG);
            ctx.quadraticCurveTo(ax + side * 6 * k, yG - 18 * (1 - k), ax + side * 12 * k, yG - 10 * (1 - k) + 2);
            bloom(ctx, GOLD, ra * 0.8, 1);
          }
          glow(ctx, ex, rest - H * 0.06, 34, GOLD_HI, A * (1 - smooth(0, 0.4, fl)));
        }
        rock(ctx, ex, y, rs, { a: A * (1 - smooth(0.5, 0.9, fl)) });
      }
    }
  };
}

/* =====================================================================================================
 * 3. Carved, not drawn: runes cut into a crystal bracer; one stroke of a stylus closes them, a wall of wind stops arrows.
 * ===================================================================================================== */
function carvedScene(): Render {
  const bg = layer();
  const ws = makeWind(18, 37);
  const T = 7.6;
  const IDS: RuneId[] = ['ren', 'tal', 'vey'];
  const ARROWS = [
    { at: 2.5, y: 0.34 },
    { at: 2.95, y: 0.62 },
    { at: 3.35, y: 0.47 },
  ];
  const wall = makeWind(14, 53);
  return (ctx, W, H, t, dt, P, dpr) => {
    bg(W, H, dpr, sky)(ctx, -P.x * 4, -P.y * 3);
    wind(ctx, ws, W, H, t, dt, 0.7);
    const f = t % T;
    const cx = W * 0.36;
    const cy = H * 0.52;
    const pw = Math.min(W * 0.56, H * 1.5);
    const ph = Math.min(H * 0.5, pw * 0.4);
    const sc = (ph * 0.74) / 80;
    const xs = IDS.map((_, i) => cx + (i - 1) * pw * 0.27);
    const lineY = cy + 36 * sc;
    const x0 = xs[0] - pw * 0.06;
    const x1 = xs[2] + pw * 0.08;
    const sweep = smooth(0.9, 1.9, f);
    const tipX = lerp(x0, x1, sweep);
    const off = 1 - smooth(6.3, 7.2, f);
    const fire = smooth(1.9, 2.2, f) * off;

    // the straps of the bracer, then the crystal plate
    ctx.fillStyle = '#2a1f1c';
    for (const sx of [-0.43, 0.43]) ctx.fillRect(cx + sx * pw - pw * 0.035, cy - ph * 0.78, pw * 0.07, ph * 1.56);
    ctx.strokeStyle = 'rgba(200,118,78,0.35)';
    ctx.lineWidth = 1;
    for (const sx of [-0.43, 0.43]) ctx.strokeRect(cx + sx * pw - pw * 0.035, cy - ph * 0.78, pw * 0.07, ph * 1.56);
    const k = ph * 0.32;
    const plate = new Path2D();
    plate.moveTo(cx - pw / 2 + k, cy - ph / 2);
    plate.lineTo(cx + pw / 2 - k, cy - ph / 2);
    plate.lineTo(cx + pw / 2, cy);
    plate.lineTo(cx + pw / 2 - k, cy + ph / 2);
    plate.lineTo(cx - pw / 2 + k, cy + ph / 2);
    plate.lineTo(cx - pw / 2, cy);
    plate.closePath();
    const pg = ctx.createLinearGradient(0, cy - ph / 2, 0, cy + ph / 2);
    pg.addColorStop(0, 'rgba(120,108,170,0.55)');
    pg.addColorStop(0.5, 'rgba(58,52,98,0.7)');
    pg.addColorStop(1, 'rgba(30,28,60,0.8)');
    ctx.fillStyle = pg;
    ctx.fill(plate);
    ctx.strokeStyle = rgba(CRYSTAL, 0.55);
    ctx.lineWidth = 1;
    ctx.stroke(plate);
    ctx.strokeStyle = rgba(CRYSTAL, 0.14);
    ctx.beginPath();
    ctx.moveTo(cx - pw / 2 + k, cy - ph / 2);
    ctx.lineTo(cx - pw / 2 + k * 1.6, cy);
    ctx.lineTo(cx + pw / 2 - k * 1.6, cy);
    ctx.lineTo(cx + pw / 2 - k, cy - ph / 2);
    ctx.stroke();
    glow(ctx, cx, cy, pw * 0.5, CRYSTAL, 0.08 + 0.18 * fire, false);

    // the runes, cut in; each lights as the stroke passes it
    IDS.forEach((id, i) => {
      carved(ctx, id, xs[i], cy - 2 * sc, sc, 1);
      const l = smooth(xs[i] - 8, xs[i] + 8, tipX) * off;
      if (l > 0) rune(ctx, id, xs[i], cy - 2 * sc, sc, mix(GOLD, GOLD_HI, fire), l, 0.4 + 0.6 * fire);
    });
    // the closing stroke
    if (sweep > 0 && off > 0) {
      ctx.beginPath();
      ctx.moveTo(x0, lineY);
      ctx.lineTo(tipX, lineY);
      bloom(ctx, GOLD, off * (0.75 + 0.25 * fire), 1.3);
    }
    // the stylus: a thin crystal rod in a brass ferrule, coming in, sweeping once and leaving
    const inK = smooth(0.2, 0.9, f);
    const outK = smooth(1.9, 2.6, f);
    if (inK > 0 && outK < 1) {
      const ang = -1.05;
      const sx = tipX + (1 - inK) * W * 0.25 + outK * W * 0.2;
      const sy = lineY - (1 - inK) * H * 0.4 - outK * H * 0.5;
      const L = H * 0.62;
      const ex = sx + Math.cos(ang) * L;
      const ey = sy + Math.sin(ang) * L;
      const a = inK * (1 - outK);
      ctx.strokeStyle = rgba(CRYSTAL, 0.85 * a);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(lerp(sx, ex, 0.55), lerp(sy, ey, 0.55));
      ctx.stroke();
      ctx.strokeStyle = rgba(OCHRE, 0.9 * a);
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(lerp(sx, ex, 0.55), lerp(sy, ey, 0.55));
      ctx.lineTo(ex, ey);
      ctx.stroke();
      glow(ctx, sx, sy, 10, GOLD_HI, a * (sweep > 0 && sweep < 1 ? 1 : 0.4));
    }

    // the wall of wind, standing up off the bracer's side
    const wx = W * 0.84;
    if (fire > 0.01) {
      const wg = ctx.createLinearGradient(wx - W * 0.06, 0, wx + W * 0.06, 0);
      wg.addColorStop(0, rgba(CLOUD, 0));
      wg.addColorStop(0.5, rgba(CLOUD, 0.08 * fire));
      wg.addColorStop(1, rgba(CLOUD, 0));
      ctx.fillStyle = wg;
      ctx.fillRect(wx - W * 0.06, 0, W * 0.12, H);
      ctx.lineWidth = 1;
      for (const s of wall) {
        const yy = (((s.y - t * (0.5 + s.z * 0.6)) % 1) + 1) % 1;
        const xx = wx + (s.x - 0.65) * W * 0.07;
        const L = H * (0.08 + s.len);
        const g = ctx.createLinearGradient(xx, yy * H + L, xx, yy * H);
        g.addColorStop(0, rgba(CLOUD, 0));
        g.addColorStop(1, rgba(CLOUD, fire * (0.25 + 0.4 * s.z)));
        ctx.strokeStyle = g;
        ctx.beginPath();
        ctx.moveTo(xx, yy * H + L);
        ctx.lineTo(xx, yy * H);
        ctx.stroke();
      }
    }
    // arrows fly in from the right and stop in the wall; when it drops, so do they
    for (const a of ARROWS) {
      const e = f - a.at;
      if (e < 0 || (fire <= 0 && f < 6)) continue;
      const stopX = wx + 6;
      const x = Math.max(stopX, W + 30 - e * W * 2.2);
      const stopped = x <= stopX;
      const drop = Math.max(0, f - 6.3);
      const y = a.y * H + drop * drop * H * 1.6;
      const quiver = stopped && drop === 0 ? Math.sin(e * 50) * Math.exp(-(e - 0.1) * 6) * 0.08 : 0;
      const ang = Math.PI + quiver + drop * 1.2;
      const L = Math.min(W, H) * 0.2;
      const al = 1 - smooth(6.6, 7.3, f);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.strokeStyle = `rgba(196,180,150,${al.toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-L, 0);
      ctx.stroke();
      ctx.fillStyle = `rgba(210,212,220,${al.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(-2, -3);
      ctx.lineTo(-2, 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(200,118,78,${(al * 0.9).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-L, 0);
      ctx.lineTo(-L - 5, -4);
      ctx.moveTo(-L + 4, 0);
      ctx.lineTo(-L - 1, -4);
      ctx.moveTo(-L, 0);
      ctx.lineTo(-L - 5, 4);
      ctx.moveTo(-L + 4, 0);
      ctx.lineTo(-L - 1, 4);
      ctx.stroke();
      ctx.restore();
      if (stopped && e < 1) glow(ctx, stopX, y, 14, CLOUD, (1 - e) * 0.5);
    }
  };
}

/* =====================================================================================================
 * 4. The crystal cracks: staves of one, two and three runes on one crystal; the strongest breaks it.
 * ===================================================================================================== */
const CRACKS = (() => {
  const r = mulberry32(77);
  const lines: { pts: [number, number][]; at: number }[] = [];
  const crack = (x: number, y: number, ang: number, n: number, at: number) => {
    const pts: [number, number][] = [[x, y]];
    for (let i = 0; i < n; i++) {
      ang += (r() - 0.5) * 0.9;
      x += Math.cos(ang) * 0.09;
      y += Math.sin(ang) * 0.11;
      pts.push([x, y]);
      if (r() < 0.3) crack(x, y, ang + (r() < 0.5 ? 1 : -1), 2, at + 0.15);
    }
    lines.push({ pts, at });
  };
  crack(0.1, -0.05, -1.4, 5, 0); // the first hairline, after the middle stave
  crack(-0.05, 0.1, 2.2, 5, 0.1);
  crack(0.12, 0.05, 0.6, 4, 0.15);
  crack(-0.1, -0.2, -2.3, 4, 0.2);
  crack(0.05, 0.25, 1.4, 3, 0.25);
  return lines;
})();
const SHARDS = (() => {
  const r = mulberry32(91);
  return Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * TAU + r() * 0.4;
    return { x: Math.cos(a) * 0.25, y: Math.sin(a) * 0.35, vx: Math.cos(a) * (0.3 + r() * 0.4), vy: -0.6 - r() * 0.9, rot: (r() - 0.5) * 6, s: 0.12 + r() * 0.12 };
  });
})();
function cracksScene(): Render {
  const bg = layer();
  const ws = makeWind(18, 61);
  const STAVES: RuneId[][] = [['bra'], ['bra', 'vey'], ['kor', 'dess', 'aun']];
  const CHARGE = [0.6, 1.4, 2.5];
  const ADD = 0.32;
  // the timeline: for each stave, runes appear, it charges, it fires, a pause; then the crystal breaks and grows back
  const segs: { n: number; start: number; charge0: number; fire0: number; end: number }[] = [];
  let tt = 0.4;
  STAVES.forEach((ids, i) => {
    const start = tt;
    const charge0 = start + ids.length * ADD;
    const fire0 = charge0 + CHARGE[i];
    const end = fire0 + 1.0;
    segs.push({ n: i, start, charge0, fire0, end });
    tt = end + 0.3;
  });
  const crack0 = segs[2].fire0 + 0.05;
  const break0 = segs[2].end + 0.3;
  const grow0 = break0 + 1.6;
  const T = grow0 + 1.1;
  const crystal = new Path2D('M0 -0.5 L0.5 -0.3 L0.5 0.32 L0 0.5 L-0.5 0.32 L-0.5 -0.3 Z');
  const facets = new Path2D('M0 -0.5 L0 0.5 M-0.5 -0.3 L0 -0.12 L0.5 -0.3 M0 -0.12 L0 0.5');
  return (ctx, W, H, t, dt, P, dpr) => {
    bg(W, H, dpr, sky)(ctx, -P.x * 4, -P.y * 3);
    wind(ctx, ws, W, H, t, dt, 0.6);
    const f = t % T;
    const cx = W * 0.3;
    const cy = H * 0.5;
    const ch = H * 0.74;
    const cw = Math.min(ch * 0.46, W * 0.26);

    const seg = segs.find((g) => f >= g.start - 0.3 && f < g.end + 0.3) ?? null;
    const broken = f >= break0 && f < grow0;
    const grow = f >= grow0 ? smooth(grow0, T, f) : 1;
    const dark = smooth(break0 - 0.4, break0, f) * (1 - smooth(grow0, T, f));
    const crackK = f >= crack0 && f < grow0 ? smooth(crack0, crack0 + 0.9, f) : 0;
    const hair = f >= segs[1].fire0 && f < grow0 ? smooth(segs[1].fire0, segs[1].fire0 + 0.4, f) : 0;

    // release: a burst to the right, as large as the stave is long
    if (seg && f >= seg.fire0) {
      const e = f - seg.fire0;
      const n = seg.n + 1;
      const a = Math.exp(-e * 3.2);
      for (let i = 0; i < 2; i++) {
        const R = cw * 0.6 + e * W * (0.18 + 0.22 * n) * (1 - i * 0.25);
        ctx.beginPath();
        ctx.arc(cx, cy, R, -0.9, 0.9);
        bloom(ctx, n === 3 ? GOLD_HI : GOLD, a * (0.35 + 0.2 * n) * (1 - i * 0.4), 1 + n * 0.3);
      }
      const r = mulberry32(seg.n * 13 + 3);
      ctx.lineWidth = 1;
      for (let i = 0; i < 5 * n; i++) {
        const ang = (r() - 0.5) * 1.5;
        const d0 = cw * 0.6 + e * W * (0.3 + r() * 0.5) * n * 0.5;
        const L = W * 0.05 * n;
        ctx.strokeStyle = rgba(CLOUD, a * 0.5);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * d0, cy + Math.sin(ang) * d0);
        ctx.lineTo(cx + Math.cos(ang) * (d0 + L), cy + Math.sin(ang) * (d0 + L));
        ctx.stroke();
      }
    }

    if (!broken) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(cw * grow, ch * grow);
      const g = ctx.createLinearGradient(-0.5, -0.5, 0.5, 0.5);
      g.addColorStop(0, rgba(mix([150, 136, 210], [70, 66, 90], dark), 0.75));
      g.addColorStop(1, rgba(mix([60, 50, 110], [30, 30, 40], dark), 0.85));
      ctx.fillStyle = g;
      ctx.fill(crystal);
      ctx.lineWidth = 1 / cw;
      ctx.strokeStyle = rgba(CRYSTAL, 0.25);
      ctx.stroke(facets);
      ctx.lineWidth = 1.2 / cw;
      ctx.strokeStyle = rgba(CRYSTAL, 0.7 * (1 - dark * 0.6));
      ctx.stroke(crystal);
      ctx.restore();
      glow(ctx, cx, cy, cw * 1.3, CRYSTAL, (0.22 + (seg && f >= seg.charge0 && f < seg.fire0 ? 0.25 : 0)) * (1 - dark) * grow, false);

      // cracks: a hairline after the second stave, then they run through it after the third
      for (const c of CRACKS) {
        const k = c.at === 0 ? Math.max(hair * 0.55, clamp(crackK / 0.6)) : clamp((crackK - c.at) / 0.6);
        if (k <= 0) continue;
        const n = Math.max(1, Math.round(k * (c.pts.length - 1)));
        ctx.beginPath();
        ctx.moveTo(cx + c.pts[0][0] * cw, cy + c.pts[0][1] * ch);
        for (let i = 1; i <= n; i++) ctx.lineTo(cx + c.pts[i][0] * cw, cy + c.pts[i][1] * ch);
        bloom(ctx, [240, 236, 255], 0.75 * (1 - dark * 0.5), 0.9);
      }
    } else {
      // the crystal comes apart, and every piece goes up
      const e = f - break0;
      for (const sh of SHARDS) {
        const x = cx + (sh.x + sh.vx * e) * cw * 1.4;
        const y = cy + (sh.y * ch * 0.6 + sh.vy * e * e * ch * 0.5);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(sh.rot * e);
        ctx.scale(cw * sh.s * 2, ch * sh.s);
        ctx.globalAlpha = 1 - smooth(0.6, 1.6, e);
        ctx.fillStyle = 'rgba(110,100,160,0.8)';
        ctx.fill(crystal);
        ctx.lineWidth = 1 / (cw * sh.s * 2);
        ctx.strokeStyle = rgba(CRYSTAL, 0.7);
        ctx.stroke(crystal);
        ctx.restore();
      }
      glow(ctx, cx, cy, cw * 1.6, GOLD_HI, Math.exp(-e * 5) * 0.8);
    }

    // the stave on the crystal's face: runes appear one under another and fuse
    if (seg && !broken) {
      const ids = STAVES[seg.n];
      const sc = Math.min((ch * 0.68) / (ids.length * 80), (cw * 0.7) / 48);
      const charging = smooth(seg.charge0, seg.fire0, f);
      const out = 1 - smooth(seg.fire0 + 0.2, seg.end + 0.2, f);
      ids.forEach((id, i) => {
        const ap = smooth(seg.start + i * ADD, seg.start + (i + 1) * ADD, f);
        const y = cy + (i - (ids.length - 1) / 2) * 80 * sc;
        rune(ctx, id, cx, y + (1 - ap) * 8, sc, mix(GOLD, GOLD_HI, charging), ap * out * (0.6 + 0.4 * charging), charging);
      });
      // the charge: a ring that fills slowly, slower the longer the stave
      if (f >= seg.charge0 && f < seg.fire0 + 0.15) {
        const R = Math.max(cw, ch) * 0.62;
        ctx.beginPath();
        ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + TAU * charging);
        bloom(ctx, GOLD, 0.55, 1);
      }
      if (f >= seg.fire0) glow(ctx, cx, cy, cw * (0.8 + seg.n * 0.4), GOLD_HI, Math.exp(-(f - seg.fire0) * 6));
    }
  };
}

/* =====================================================================================================
 * 5. Dead calm: Hesh + Ren spreads a ring where nothing works: the wind stops, stones fall, the caster's stave dies.
 * ===================================================================================================== */
function calmScene(): Render {
  const bg = layer();
  const ws = makeWind(34, 83);
  const T = 9.4;
  const STONES = [
    { x: 0.2, y: 0.38, s: 0.075, ph: 0.3 },
    { x: 0.92, y: 0.24, s: 0.06, ph: 1.7 },
    { x: 0.7, y: 0.66, s: 0.06, ph: 2.9 },
    { x: 0.3, y: 0.7, s: 0.055, ph: 4.1 },
  ];
  const START = 1.9;
  const SPREAD = 1.4;
  return (ctx, W, H, t, dt, P, dpr) => {
    bg(W, H, dpr, sky)(ctx, -P.x * 4, -P.y * 3);
    const f = t % T;
    const cx = W * 0.5;
    const cy = H * 0.5;
    const Rmax = Math.hypot(W, H) * 0.36;
    const R = Rmax * easeOutCubic(clamp((f - START) / SPREAD));
    const lift = 1 - smooth(6.2, 7.2, f);
    const zone = (x: number, y: number) => (Math.hypot(x - cx, y - cy) < R ? lift : 0);
    wind(
      ctx,
      ws,
      W,
      H,
      t,
      dt,
      1,
      (x, y) => 1 - zone(x, y),
      (x, y) => zone(x, y),
    );

    // the ring itself, and a faint grey stillness inside
    if (R > 1 && lift > 0) {
      ctx.fillStyle = `rgba(150,160,172,${(0.05 * lift).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      bloom(ctx, mix(GOLD, ASH, 0.5), 0.45 * lift, 1);
    }

    // stones held up by staves of their own; inside the ring the staves die and the stones drop
    for (const st of STONES) {
      const bx = st.x * W;
      const by = st.y * H;
      const s = Math.min(W, H) * st.s * 1.6;
      const d = Math.hypot(bx - cx, by - cy) / Rmax;
      const tin = d < 1 ? START + SPREAD * (1 - Math.cbrt(1 - d)) : Infinity;
      const fallFor = (x: number) => Math.min(1, Math.pow(Math.max(0, x - tin) / 1.1, 2));
      let drop = f < 6.3 ? fallFor(f) : fallFor(6.3) * (1 - smooth(6.3, 8.6, f));
      drop *= H - by + s * 2;
      const lit = tin === Infinity || f < tin ? 1 : f < 7 ? 1 - smooth(tin, tin + 0.2, f) : smooth(7, 7.8, f);
      const bob = Math.sin(t * 1.2 + st.ph) * 3 * lit;
      const y = by + bob + drop;
      rune(ctx, 'aun', bx, y + s * 1.6, s * 0.012, GOLD, 0.8 * lit, lit);
      rock(ctx, bx, y, s, { lit: 0.3 + 0.7 * lit, rot: Math.sin(t * 0.8 + st.ph) * 0.06 * lit });
    }

    // the caster's stave: it lights, sends out the ring, and goes out with everything else
    const sc = (H * 0.3) / 160;
    const on = smooth(0.8, 1.5, f);
    const dead = smooth(START + 0.1, START + 0.5, f) * lift;
    const lit = on * (1 - dead);
    stave(ctx, ['hesh', 'ren'], cx, cy, sc, mix(mix(GOLD, GOLD_HI, lit), ASH, dead), 0.35 + 0.6 * on * (1 - dead * 0.5), lit);
    if (f > START && f < START + 0.6) glow(ctx, cx, cy, Math.min(W, H) * 0.35, CLOUD, 0.5 * (1 - smooth(START, START + 0.6, f)));
  };
}

/* ---------- entry ---------- */
export function initBinding(root: HTMLElement) {
  initRunes(root);
  const scenes: Record<string, [() => Render, number]> = {
    order: [orderScene, 4.2],
    carved: [carvedScene, 3.6],
    cracks: [cracksScene, 9.8],
    calm: [calmScene, 3.1],
  };
  for (const [id, [make, stillT]] of Object.entries(scenes)) {
    const box = root.querySelector<HTMLElement>(`[data-binding-pic="${id}"]`);
    if (box) mount(box, make(), stillT);
  }
}
