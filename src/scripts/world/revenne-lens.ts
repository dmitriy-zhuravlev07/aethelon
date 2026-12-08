import { reduced, mulberry32, clamp, whenVisible } from '../core';
import { TAU, rgba, newCanvas, loop, type C2, type Loop, type RGB } from './canvas-kit';

/**
 * "Under the edge of sleep": the Will of Revenne is Memory, and its power gathers in sleep, in the Reverie.
 * The stage is a palace bedroom at night. The pointer carries a dream lens: under it the same room shows in the
 * Reverie, where the window opens onto a dawn sea and a marble staircase climbs into clouds under the ceiling.
 *
 * The lens is not a hard circle: its rim breathes and ripples, stretches a little as it moves, and sheds motes
 * of pearl and rose. Press and hold to widen it; let go and it closes again. Until the reader reaches for it, the
 * lens drifts over the room by itself.
 *
 * The two pictures come from the author (waking.webp / reverie.webp, the same frame). Until they exist the room
 * is painted here in code, in both versions.
 */

const PEARL: RGB = [236, 230, 218];
const ROSE: RGB = [232, 186, 182];
const DAWN: RGB = [242, 212, 180];
const GOLD: RGB = [220, 191, 130];
const CANDLE: RGB = [246, 200, 130];
const MOON: RGB = [214, 224, 246];

const approach = (v: number, to: number, rate: number, dt: number) => to + (v - to) * Math.exp(-rate * dt);

/* the lens keeps its own glow: a slightly wider hot core than canvas-kit's, and exact colours */
const sprites = new Map<string, HTMLCanvasElement>();
function sprite(c: RGB, hot: boolean) {
  const key = c.join() + (hot ? 'h' : 's');
  let s = sprites.get(key);
  if (s) return s;
  s = newCanvas(64, 64);
  const g = s.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (hot) {
    gr.addColorStop(0, 'rgba(255,255,250,1)');
    gr.addColorStop(0.1, rgba(c, 1));
    gr.addColorStop(0.3, rgba(c, 0.35));
    gr.addColorStop(0.62, rgba(c, 0.07));
    gr.addColorStop(1, rgba(c, 0));
  } else {
    gr.addColorStop(0, rgba(c, 1));
    gr.addColorStop(0.3, rgba(c, 0.55));
    gr.addColorStop(0.62, rgba(c, 0.16));
    gr.addColorStop(1, rgba(c, 0));
  }
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  sprites.set(key, s);
  return s;
}
function glow(ctx: C2, x: number, y: number, r: number, c: RGB, a: number, hot = true) {
  if (a <= 0.004 || r <= 0.2) return;
  const op = ctx.globalCompositeOperation;
  const g0 = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = g0 * Math.min(1, a);
  ctx.drawImage(sprite(c, hot), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = g0;
  ctx.globalCompositeOperation = op;
}

/* =====================================================================
   The room, painted in code until the author's pair exists. W × H, 3:2.
   ===================================================================== */
type Room = { W: number; H: number; wx: number; wy: number; ww: number; wh: number; floor: number };
const roomOf = (W: number, H: number): Room => ({ W, H, wx: W * 0.5, wy: H * 0.13, ww: W * 0.2, wh: H * 0.6, floor: H * 0.8 });

function windowPath(c: C2, r: Room, inset = 0) {
  const x0 = r.wx - r.ww / 2 + inset;
  const x1 = r.wx + r.ww / 2 - inset;
  const top = r.wy + inset;
  const bot = r.wy + r.wh - inset;
  const arch = (x1 - x0) / 2;
  c.beginPath();
  c.moveTo(x0, bot);
  c.lineTo(x0, top + arch);
  c.arc(r.wx, top + arch, arch, Math.PI, 0);
  c.lineTo(x1, bot);
  c.closePath();
}

/** Outside the window: the moonlit park, or the dawn sea. */
function paintView(c: C2, r: Room, dream: boolean) {
  const top = r.wy;
  const bot = r.wy + r.wh;
  c.save();
  windowPath(c, r);
  c.clip();
  if (!dream) {
    const sky = c.createLinearGradient(0, top, 0, bot);
    sky.addColorStop(0, '#0c1440');
    sky.addColorStop(0.6, '#1a2560');
    sky.addColorStop(1, '#0d1334');
    c.fillStyle = sky;
    c.fillRect(r.wx - r.ww, top, r.ww * 2, r.wh);
    const rnd = mulberry32(4);
    for (let i = 0; i < 30; i++) {
      c.fillStyle = `rgba(230,236,255,${0.2 + rnd() * 0.6})`;
      c.fillRect(r.wx - r.ww / 2 + rnd() * r.ww, top + rnd() * r.wh * 0.45, 1.2, 1.2);
    }
    // the moon and its halo
    glow(c, r.wx + r.ww * 0.18, top + r.wh * 0.24, r.ww * 0.5, MOON, 0.3, false);
    c.fillStyle = '#eef1fb';
    c.beginPath();
    c.arc(r.wx + r.ww * 0.18, top + r.wh * 0.24, r.ww * 0.07, 0, TAU);
    c.fill();
    // the park: clipped hedges in rows, a fountain, a path to it
    const hz = top + r.wh * 0.58;
    c.fillStyle = '#0a0f2a';
    c.fillRect(r.wx - r.ww, hz, r.ww * 2, bot - hz);
    const trees = mulberry32(9);
    for (let i = 0; i < 14; i++) {
      const x = r.wx - r.ww * 0.7 + i * r.ww * 0.1 + trees() * 4;
      const h = r.wh * (0.08 + trees() * 0.06);
      c.fillStyle = '#080c22';
      c.beginPath();
      c.ellipse(x, hz - h * 0.4, r.ww * 0.05, h * 0.6, 0, 0, TAU);
      c.fill();
    }
    for (let row = 0; row < 3; row++) {
      const y = hz + (bot - hz) * (0.25 + row * 0.25);
      const hh = 4 + row * 3;
      for (const side of [-1, 1]) {
        c.fillStyle = '#0c1330';
        c.fillRect(side < 0 ? r.wx - r.ww : r.wx + r.ww * 0.06, y - hh, r.ww * 0.94, hh);
        c.fillStyle = 'rgba(200,214,250,0.18)';
        c.fillRect(side < 0 ? r.wx - r.ww : r.wx + r.ww * 0.06, y - hh, r.ww * 0.94, 1);
      }
    }
    c.fillStyle = 'rgba(190,204,240,0.12)';
    c.beginPath();
    c.moveTo(r.wx - r.ww * 0.03, hz);
    c.lineTo(r.wx + r.ww * 0.03, hz);
    c.lineTo(r.wx + r.ww * 0.18, bot);
    c.lineTo(r.wx - r.ww * 0.18, bot);
    c.fill();
    c.fillStyle = 'rgba(214,224,246,0.5)';
    c.beginPath();
    c.ellipse(r.wx, hz + (bot - hz) * 0.32, r.ww * 0.08, 3, 0, 0, TAU);
    c.fill();
    glow(c, r.wx, hz + (bot - hz) * 0.25, r.ww * 0.06, MOON, 0.4);
  } else {
    // a calm pastel sea at dawn, level with the sill
    const sky = c.createLinearGradient(0, top, 0, bot);
    sky.addColorStop(0, '#7f93c8');
    sky.addColorStop(0.45, '#e8c3c4');
    sky.addColorStop(0.6, '#f6dcc0');
    sky.addColorStop(1, '#f6dcc0');
    c.fillStyle = sky;
    c.fillRect(r.wx - r.ww, top, r.ww * 2, r.wh);
    const hz = top + r.wh * 0.62;
    glow(c, r.wx - r.ww * 0.1, hz, r.ww * 0.6, DAWN, 0.8, false);
    glow(c, r.wx - r.ww * 0.1, hz, r.ww * 0.12, [255, 246, 228], 0.9);
    const sea = c.createLinearGradient(0, hz, 0, bot);
    sea.addColorStop(0, '#c7c9e0');
    sea.addColorStop(1, '#8b9fcf');
    c.fillStyle = sea;
    c.fillRect(r.wx - r.ww, hz, r.ww * 2, bot - hz);
    c.strokeStyle = 'rgba(255,240,226,0.55)';
    c.lineWidth = 1;
    const rnd = mulberry32(12);
    for (let i = 0; i < 26; i++) {
      const y = hz + 3 + rnd() * (bot - hz - 4);
      const w = (4 + rnd() * 18) * (1 + (y - hz) / (bot - hz));
      const x = r.wx - r.ww * 0.1 + (rnd() - 0.5) * r.ww * (0.3 + (y - hz) / (bot - hz));
      c.beginPath();
      c.moveTo(x - w / 2, y);
      c.lineTo(x + w / 2, y);
      c.stroke();
    }
  }
  c.restore();
}

/** The whole room. dream: the same room in the Reverie. */
function paintRoom(c: C2, r: Room, dream: boolean) {
  const { W, H } = r;
  // walls
  const wall = c.createLinearGradient(0, 0, 0, r.floor);
  if (dream) {
    wall.addColorStop(0, '#3f538f');
    wall.addColorStop(1, '#b89fa6');
  } else {
    wall.addColorStop(0, '#060a24');
    wall.addColorStop(1, '#101842');
  }
  c.fillStyle = wall;
  c.fillRect(0, 0, W, r.floor);
  // panelling
  c.strokeStyle = dream ? 'rgba(255,240,226,0.22)' : 'rgba(220,191,130,0.12)';
  c.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const x = W * (0.03 + i * 0.163);
    if (Math.abs(x + W * 0.06 - r.wx) < r.ww * 0.7) continue;
    c.strokeRect(x, r.floor - H * 0.2, W * 0.13, H * 0.15);
    c.strokeRect(x, H * 0.12, W * 0.13, H * 0.42);
  }
  c.beginPath();
  c.moveTo(0, r.floor - H * 0.23);
  c.lineTo(W, r.floor - H * 0.23);
  c.stroke();
  // cornice
  c.fillStyle = dream ? 'rgba(255,244,232,0.25)' : 'rgba(220,191,130,0.1)';
  c.fillRect(0, H * 0.06, W, 2);
  // the floor
  const fl = c.createLinearGradient(0, r.floor, 0, H);
  fl.addColorStop(0, dream ? '#cdb3a8' : '#0c112e');
  fl.addColorStop(1, dream ? '#8a92b8' : '#05071a');
  c.fillStyle = fl;
  c.fillRect(0, r.floor, W, H - r.floor);
  c.strokeStyle = dream ? 'rgba(255,240,226,0.18)' : 'rgba(150,170,230,0.08)';
  for (let i = -12; i < 24; i++) {
    c.beginPath();
    c.moveTo(r.wx + i * W * 0.06, r.floor);
    c.lineTo(r.wx + i * W * 0.11, H);
    c.stroke();
  }
  // the window and what lies beyond it
  paintView(c, r, dream);
  windowPath(c, r);
  c.strokeStyle = dream ? '#f4e6d2' : '#26305e';
  c.lineWidth = 5;
  c.stroke();
  windowPath(c, r, 2.5);
  c.strokeStyle = rgba(GOLD, dream ? 0.6 : 0.35);
  c.lineWidth = 1;
  c.stroke();
  c.save();
  windowPath(c, r);
  c.clip();
  c.strokeStyle = dream ? 'rgba(244,230,210,0.9)' : '#1d2652';
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(r.wx, r.wy);
  c.lineTo(r.wx, r.wy + r.wh);
  for (let k = 1; k < 4; k++) {
    const y = r.wy + r.ww / 2 + (r.wh - r.ww / 2) * (k / 4);
    c.moveTo(r.wx - r.ww, y);
    c.lineTo(r.wx + r.ww, y);
  }
  c.stroke();
  c.restore();
  // light falling from the window onto the floor
  const lx0 = r.wx - r.ww / 2;
  const lx1 = r.wx + r.ww / 2;
  const pool = c.createLinearGradient(0, r.floor, 0, H);
  const lc = dream ? DAWN : MOON;
  pool.addColorStop(0, rgba(lc, dream ? 0.45 : 0.22));
  pool.addColorStop(1, rgba(lc, 0));
  c.fillStyle = pool;
  c.beginPath();
  c.moveTo(lx0, r.floor);
  c.lineTo(lx1, r.floor);
  c.lineTo(lx1 + W * 0.12, H);
  c.lineTo(lx0 - W * 0.12, H);
  c.closePath();
  c.fill();
  // curtains
  for (const side of [-1, 1]) {
    const x = r.wx + side * (r.ww / 2 + W * 0.02);
    c.fillStyle = dream ? '#d8bdb6' : '#0b1236';
    c.beginPath();
    c.moveTo(x - W * 0.035, H * 0.07);
    c.lineTo(x + W * 0.035, H * 0.07);
    c.bezierCurveTo(x + W * 0.03, H * 0.4, x + W * 0.05 * side, H * 0.6, x + W * 0.03, r.floor);
    c.lineTo(x - W * 0.03, r.floor);
    c.bezierCurveTo(x - W * 0.04, H * 0.6, x - W * 0.025, H * 0.4, x - W * 0.035, H * 0.07);
    c.closePath();
    c.fill();
    c.strokeStyle = dream ? 'rgba(255,240,230,0.35)' : 'rgba(170,190,240,0.12)';
    c.lineWidth = 1;
    for (let k = -1; k <= 1; k++) {
      c.beginPath();
      c.moveTo(x + k * W * 0.014, H * 0.08);
      c.quadraticCurveTo(x + k * W * 0.02, H * 0.5, x + k * W * 0.012, r.floor);
      c.stroke();
    }
    glow(c, x, H * 0.47, 4, GOLD, 0.5);
  }
  // the canopied bed on the left, with a sleeper
  const bx0 = W * 0.04;
  const bx1 = W * 0.3;
  const by = r.floor - H * 0.13;
  c.fillStyle = dream ? '#d9c3c6' : '#0d1338';
  c.fillRect(bx0, H * 0.1, bx1 - bx0, H * 0.05);
  c.fillStyle = dream ? '#d0b8b2' : '#0a0f2e';
  c.beginPath();
  c.moveTo(bx0, H * 0.15);
  c.quadraticCurveTo(bx0 + W * 0.02, H * 0.45, bx0 + W * 0.005, r.floor);
  c.lineTo(bx0 + W * 0.04, r.floor);
  c.quadraticCurveTo(bx0 + W * 0.05, H * 0.4, bx0 + W * 0.06, H * 0.15);
  c.fill();
  c.fillStyle = dream ? '#a9adc6' : '#090d28';
  c.fillRect(bx1 - W * 0.008, H * 0.1, W * 0.008, r.floor - H * 0.1);
  c.fillStyle = dream ? '#efe2da' : '#141c4c';
  c.beginPath();
  c.moveTo(bx0 + W * 0.03, by);
  c.lineTo(bx1, by);
  c.lineTo(bx1, r.floor);
  c.lineTo(bx0 + W * 0.03, r.floor);
  c.fill();
  // the cover over the sleeper, and the head on the pillow
  c.fillStyle = dream ? '#f6ece6' : '#1b2560';
  c.beginPath();
  c.moveTo(bx0 + W * 0.09, by);
  c.bezierCurveTo(bx0 + W * 0.12, by - H * 0.06, bx1 - W * 0.04, by - H * 0.05, bx1, by - H * 0.01);
  c.lineTo(bx1, by + H * 0.02);
  c.lineTo(bx0 + W * 0.09, by + H * 0.02);
  c.fill();
  c.fillStyle = dream ? '#fff8f2' : '#20296a';
  c.beginPath();
  c.ellipse(bx0 + W * 0.065, by - H * 0.015, W * 0.03, H * 0.022, 0, 0, TAU);
  c.fill();
  c.fillStyle = dream ? '#6f6a86' : '#060920';
  c.beginPath();
  c.arc(bx0 + W * 0.075, by - H * 0.035, H * 0.022, 0, TAU);
  c.fill();
  // moonlight along the edge of the cover
  c.strokeStyle = rgba(dream ? DAWN : MOON, dream ? 0.6 : 0.35);
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(bx0 + W * 0.1, by - H * 0.01);
  c.bezierCurveTo(bx0 + W * 0.12, by - H * 0.06, bx1 - W * 0.04, by - H * 0.05, bx1, by - H * 0.01);
  c.stroke();
  // the desk on the right, with a candle, and a mirror above it
  const dx0 = W * 0.72;
  const dx1 = W * 0.92;
  const dy = r.floor - H * 0.16;
  c.fillStyle = dream ? '#cdb3b0' : '#0b1032';
  c.fillRect(dx0, dy, dx1 - dx0, H * 0.02);
  c.fillRect(dx0 + W * 0.01, dy, W * 0.008, r.floor - dy);
  c.fillRect(dx1 - W * 0.018, dy, W * 0.008, r.floor - dy);
  c.fillStyle = dream ? '#f2e8de' : '#c9c2b0';
  c.fillRect(dx0 + W * 0.05, dy - H * 0.05, W * 0.006, H * 0.05);
  c.save();
  c.translate((dx0 + dx1) / 2, H * 0.33);
  c.beginPath();
  c.ellipse(0, 0, W * 0.05, H * 0.1, 0, 0, TAU);
  c.fillStyle = dream ? '#e9d7d4' : '#111a48';
  c.fill();
  c.strokeStyle = rgba(GOLD, dream ? 0.8 : 0.5);
  c.lineWidth = 3;
  c.stroke();
  c.restore();
  // the stair and the clouds that have drifted in under the ceiling
  if (dream) {
    const sx = W * 0.32;
    const steps = 9;
    // the side of the flight, one piece of marble from the floor up into the cloud
    const side = c.createLinearGradient(sx, r.floor, sx + steps * W * 0.018, r.floor - steps * H * 0.055);
    side.addColorStop(0, 'rgba(214,204,214,0.95)');
    side.addColorStop(1, 'rgba(214,204,214,0)');
    c.fillStyle = side;
    c.beginPath();
    c.moveTo(sx, r.floor);
    for (let i = 0; i < steps; i++) {
      c.lineTo(sx + i * W * 0.018, r.floor - (i + 1) * H * 0.055);
      c.lineTo(sx + (i + 1) * W * 0.018, r.floor - (i + 1) * H * 0.055);
    }
    c.lineTo(sx + steps * W * 0.018 + W * 0.05, r.floor - steps * H * 0.055 + H * 0.06);
    c.lineTo(sx + W * 0.05, r.floor);
    c.closePath();
    c.fill();
    for (let i = 0; i < steps; i++) {
      const x = sx + i * W * 0.018;
      const y = r.floor - (i + 1) * H * 0.055;
      const fade = 1 - Math.max(0, (i - 5) / 4);
      c.fillStyle = `rgba(250,246,240,${0.95 * fade})`;
      c.fillRect(x, y, W * 0.05, H * 0.022);
      c.fillStyle = `rgba(200,190,210,${0.7 * fade})`;
      c.fillRect(x, y + H * 0.022, W * 0.05, H * 0.033);
    }
    const rnd = mulberry32(31);
    for (let i = 0; i < 16; i++) {
      const x = W * (0.25 + rnd() * 0.6);
      const y = H * (0.02 + rnd() * 0.16);
      glow(c, x, y, W * (0.05 + rnd() * 0.06), [255, 246, 240], 0.55, false);
    }
    glow(c, W * 0.46, H * 0.12, W * 0.12, [255, 240, 236], 0.5, false);
  }
  // shadows deepen towards the corners
  const v = c.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.7);
  v.addColorStop(0, 'rgba(4,5,20,0)');
  v.addColorStop(1, dream ? 'rgba(60,70,120,0.35)' : 'rgba(3,4,16,0.65)');
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
}

/* =====================================================================
   The lens
   ===================================================================== */
export function initLens(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('[data-lens-stage]');
  const canvas = stage?.querySelector('canvas');
  if (!stage || !canvas) return;
  const ctx = canvas.getContext('2d')!;
  const labelEl = stage.querySelector<HTMLElement>('[data-lens-label]');

  const wake = newCanvas();
  const dream = newCanvas();
  const mask = newCanvas();
  const tmp = newCanvas();
  let imgWake: HTMLImageElement | null = null;
  let imgDream: HTMLImageElement | null = null;
  const load = (src: string | undefined) =>
    new Promise<HTMLImageElement | null>((res) => {
      if (!src) return res(null);
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = src;
    });

  let W = 0;
  let H = 0;
  let dpr = 1;
  let room = roomOf(1, 1);
  const lensP = { x: 0, y: 0, vx: 0, vy: 0, r: 0 };
  const target = { x: 0, y: 0 };
  let pointerIn = false;
  let pressed = false;
  let keyWide = false;
  let T = 0;
  type Mote = { x: number; y: number; vx: number; vy: number; life: number; max: number; c: RGB; r: number };
  let motes: Mote[] = [];

  /* the two pictures, at the stage's size */
  const cover = (c: C2, im: HTMLImageElement) => {
    const s = Math.max(W / im.naturalWidth, H / im.naturalHeight);
    const w = im.naturalWidth * s;
    const h = im.naturalHeight * s;
    c.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
  };
  const bake = () => {
    for (const [cv, im, isDream] of [
      [wake, imgWake, false],
      [dream, imgDream, true],
    ] as [HTMLCanvasElement, HTMLImageElement | null, boolean][]) {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      const c = cv.getContext('2d')!;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      if (im && imgWake && imgDream) cover(c, im);
      else paintRoom(c, room, isDream);
    }
    tmp.width = wake.width;
    tmp.height = wake.height;
    mask.width = Math.max(1, Math.round((W * dpr) / 2));
    mask.height = Math.max(1, Math.round((H * dpr) / 2));
  };

  /** Where the lens drifts by itself: slowly round the window and the bed. */
  const idleAt = (t: number) => [W * (0.5 + 0.2 * Math.sin(t * 0.23) + 0.08 * Math.sin(t * 0.61)), H * (0.42 + 0.14 * Math.sin(t * 0.37 + 1))];
  const baseR = () => Math.min(W, H) * 0.2;

  /** The rim of the lens: it breathes, ripples and stretches a little along its motion. */
  const rim = (c: C2, cx: number, cy: number, R: number, k: number) => {
    const n = 72;
    const sp = Math.hypot(lensP.vx, lensP.vy);
    const ma = Math.atan2(lensP.vy, lensP.vx);
    const st = Math.min(0.18, sp / (W * 2.5));
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU;
      const w = 1 + 0.05 * Math.sin(3 * a + T * 1.1) + 0.035 * Math.sin(5 * a - T * 1.7) + 0.02 * Math.sin(9 * a + T * 2.3);
      const along = Math.cos(a - ma);
      const rr = R * w * (1 + st * along * along);
      const x = (cx + Math.cos(a) * rr) * k;
      const y = (cy + Math.sin(a) * rr) * k;
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.closePath();
  };

  const step = (dt: number) => {
    T += dt;
    if (!pointerIn && !keyHeld()) {
      const [ix, iy] = idleAt(T);
      target.x = ix;
      target.y = iy;
    }
    // the lens follows on a soft spring
    const k = pointerIn ? 90 : 14;
    const c = 2 * Math.sqrt(k) * 0.9;
    lensP.vx += (k * (target.x - lensP.x) - c * lensP.vx) * dt;
    lensP.vy += (k * (target.y - lensP.y) - c * lensP.vy) * dt;
    lensP.x += lensP.vx * dt;
    lensP.y += lensP.vy * dt;
    const wide = pressed || keyWide;
    const rT = baseR() * (wide ? 2.5 : 1) * (1 + 0.03 * Math.sin(T * 1.3));
    lensP.r = approach(lensP.r, rT, wide ? 3.2 : 4.5, dt);
    // motes shed from the rim, drifting up and inwards
    if (!reduced && Math.random() < dt * 22) {
      const a = Math.random() * TAU;
      const R = lensP.r;
      motes.push({ x: lensP.x + Math.cos(a) * R, y: lensP.y + Math.sin(a) * R, vx: -Math.cos(a) * 6 + (Math.random() - 0.5) * 8, vy: -8 - Math.random() * 10, life: 1.6, max: 1.6, c: Math.random() < 0.5 ? PEARL : Math.random() < 0.6 ? ROSE : GOLD, r: 1.5 + Math.random() * 2 });
    }
    for (const m of motes) {
      m.life -= dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
    }
    motes = motes.filter((m) => m.life > 0);
  };

  const draw = () => {
    if (!W) return;
    const Wd = canvas.width;
    const Hd = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, Wd, Hd);
    ctx.drawImage(wake, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // the candle breathes in the waking room
    if (!imgWake) glow(ctx, W * 0.773, room.floor - H * 0.225, W * 0.06 * (1 + 0.05 * Math.sin(T * 9) + 0.04 * Math.sin(T * 13)), CANDLE, 0.55);

    // the mask: the living rim, feathered with a blurred shadow
    const R = lensP.r;
    const m = mask.getContext('2d')!;
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.clearRect(0, 0, mask.width, mask.height);
    const ks = mask.width / W;
    const OFF = 4000;
    m.save();
    m.shadowColor = '#fff';
    m.shadowBlur = R * 0.28 * ks;
    m.shadowOffsetX = OFF * ks;
    m.translate(-OFF * ks, 0);
    rim(m, lensP.x, lensP.y, R * 0.92, ks);
    m.fillStyle = '#fff';
    m.fill();
    m.restore();

    // the Reverie under it, a touch magnified, with its own life
    const t = tmp.getContext('2d')!;
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.globalCompositeOperation = 'source-over';
    t.globalAlpha = 1;
    t.clearRect(0, 0, tmp.width, tmp.height);
    const mag = 1.04 + 0.01 * Math.sin(T * 0.9);
    t.setTransform(mag, 0, 0, mag, lensP.x * dpr * (1 - mag), lensP.y * dpr * (1 - mag));
    t.drawImage(dream, 0, 0);
    t.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!imgDream) {
      // clouds drifting under the ceiling, the sun moving on the sea
      for (let i = 0; i < 5; i++) {
        const x = ((T * (6 + i * 2) + i * W * 0.23) % (W * 1.3)) - W * 0.15;
        glow(t, x, H * (0.06 + (i % 3) * 0.05), W * 0.09, [255, 246, 242], 0.35, false);
      }
      for (let i = 0; i < 6; i++) {
        const y = room.wy + room.wh * (0.66 + i * 0.055);
        glow(t, room.wx - room.ww * 0.1 + Math.sin(T * 1.5 + i * 2) * room.ww * 0.12, y, 3, [255, 248, 236], 0.6 + 0.3 * Math.sin(T * 3 + i));
      }
    }
    // a pastel bloom over the dream side
    glow(t, lensP.x, lensP.y, R * 1.2, DAWN, 0.06, false);
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.globalCompositeOperation = 'destination-in';
    t.drawImage(mask, 0, 0, tmp.width, tmp.height);
    t.globalCompositeOperation = 'source-over';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(tmp, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // the rim itself: a soft shimmer in pearl with a rose fringe, never a hard line
    ctx.globalCompositeOperation = 'lighter';
    for (const [col, off, a, w] of [
      [ROSE, 2, 0.06 + 0.03 * Math.sin(T * 1.7), 12],
      [PEARL, 0, 0.05, 5],
      [PEARL, -1, 0.06 + 0.04 * Math.sin(T * 2.3), 1.2],
    ] as [RGB, number, number, number][]) {
      rim(ctx, lensP.x + off, lensP.y + off * 0.5, R * 0.9, 1);
      ctx.strokeStyle = rgba(col, a);
      ctx.lineWidth = w;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const mo of motes) {
      const a = Math.min(1, mo.life / mo.max) * Math.min(1, (mo.max - mo.life) * 4);
      glow(ctx, mo.x, mo.y, mo.r * 2, mo.c, a * 0.7);
    }
    if (labelEl) {
      labelEl.style.left = `${(lensP.x / W) * 100}%`;
      labelEl.style.top = `${(Math.max(14, lensP.y - R * 0.98) / H) * 100}%`;
    }
  };

  /* input */
  const local = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };
  let l: Loop | null = null;
  const nudge = () => {
    if (l?.running) return;
    // not animating (reduced motion or offscreen): settle and draw once
    for (let i = 0; i < 40; i++) step(1 / 30);
    draw();
  };
  stage.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') pointerIn = true;
  });
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' && !pressed) return;
    pointerIn = true;
    [target.x, target.y] = local(e);
    nudge();
  });
  stage.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') {
      pointerIn = false;
      pressed = false;
    }
  });
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    pressed = true;
    pointerIn = true;
    [target.x, target.y] = local(e);
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer is already gone */
    }
    nudge();
  });
  const up = (e: PointerEvent) => {
    pressed = false;
    if (e.pointerType !== 'mouse') pointerIn = false;
    nudge();
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  // keyboard: the arrows move the lens, Enter or Space widens it, Escape closes it
  let keyUntil = 0;
  const keyHeld = () => T < keyUntil;
  stage.addEventListener('keydown', (e) => {
    const d: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (e.key in d) {
      e.preventDefault();
      if (!keyHeld()) {
        target.x = lensP.x;
        target.y = lensP.y;
      }
      target.x = clamp(target.x + d[e.key][0] * W * 0.06, 0, W);
      target.y = clamp(target.y + d[e.key][1] * H * 0.06, 0, H);
      keyUntil = T + 6;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      keyWide = !keyWide;
      keyUntil = T + 6;
    } else if (e.key === 'Escape') {
      keyWide = false;
      keyUntil = 0;
    } else return;
    nudge();
  });
  stage.addEventListener('blur', () => {
    keyWide = false;
    keyUntil = 0;
  });

  /* size */
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    room = roomOf(W, H);
    bake();
    if (!lensP.r) {
      const [ix, iy] = reduced ? [room.wx, room.wy + room.wh * 0.55] : idleAt(0);
      lensP.x = target.x = ix;
      lensP.y = target.y = iy;
      lensP.r = baseR();
    }
    draw();
  };
  // the two pictures are fetched only as the room comes near (well before it is seen), not with the page
  let fetched = false;
  const stopFetch = whenVisible(
    root,
    (v) => {
      if (!v || fetched) return;
      fetched = true;
      stopFetch();
      Promise.all([load(root.dataset.waking), load(root.dataset.reverie)]).then(([a, b]) => {
        if (a && b) {
          imgWake = a;
          imgDream = b;
          if (W) {
            bake();
            draw();
          }
        }
      });
    },
    '2500px',
  );
  size();
  new ResizeObserver(size).observe(canvas);
  if (reduced) return;
  l = loop(stage, (dt) => {
    step(dt);
    draw();
  });
}
