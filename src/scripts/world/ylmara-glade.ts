import { reduced, mulberry32 } from '../core';
import { loop } from './canvas-kit';
import type { BeingId } from '~/i18n/ylmara/glade.en';

/**
 * "One body, one rhythm": the Will of Ylmara is Harmony. The scene is authored in 1000 units across.
 * Five living things stand on the ground line as dark silhouettes with a rim of light, mirrored
 * in still water. Above them hangs the Heart: not an object but a presence, a soft core of light.
 *
 * Nothing physical joins them. Everything breathes on the Heart's slow rhythm; with every breath
 * a ring of light leaves the Heart and passes through each living thing in turn, and between
 * neighbours the shared rhythm shows as a standing wave of light.
 *
 * Choosing one plays a short story: its state goes out as a ring of its own, and when that ring
 * reaches the Heart, the Heart answers through everyone at once with a ring in the same colour.
 * Each of the others reacts in its own way. When the healer asks, the others give a little of
 * their light, it gathers in the Heart and goes to her.
 */

type RGB = [number, number, number];

const TAU = Math.PI * 2;
const GROUND = 562;
const HX = 500;
const HY = 236;
// the visible part of the scene: from the sky above the castle-tree to the water below the ground
const VY0 = 20;
const VH = 700;

const C: Record<string, RGB> = {
  teal: [111, 214, 196],
  moss: [143, 207, 124],
  amber: [240, 178, 92],
  fuchsia: [224, 112, 184],
  pale: [205, 238, 228],
  gold: [244, 206, 128],
  ember: [242, 136, 80],
  ice: [188, 226, 250],
};
const rgba = (c: RGB, a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const approach = (v: number, to: number, rate: number, dt: number) => to + (v - to) * Math.exp(-rate * dt);

/* ------------------------------------------------------------------ the living things */

const STAG_DX = -18;
const STAG_P: [number, number] = [450, 476]; // withers: the neck turns here
const STAG_J: [number, number] = [466, 412]; // poll: the head turns here
const GRAZE: [number, number] = [2.02, -0.63];

const BEINGS: { id: BeingId; base: number; col: RGB; box: [number, number, number, number] }[] = [
  { id: 'tree', base: 166, col: C.moss, box: [40, 96, 300, 568] },
  { id: 'stag', base: 398, col: C.teal, box: [300, 324, 540, 568] },
  { id: 'healer', base: 600, col: C.pale, box: [536, 400, 650, 568] },
  { id: 'barley', base: 746, col: C.gold, box: [660, 440, 836, 568] },
  { id: 'glowcap', base: 906, col: C.fuchsia, box: [846, 456, 970, 568] },
];

type Ctx = CanvasRenderingContext2D;

function tower(c: Ctx, x: number, base: number, room: number, tip: number, hw: number, rw: number) {
  c.beginPath();
  c.moveTo(x - hw, base);
  c.bezierCurveTo(x - hw - 1, (base + room) / 2, x - hw - 2, room + 34, x - hw, room + 22);
  c.bezierCurveTo(x - rw, room + 14, x - rw, room - 14, x - hw + 1, room - 24);
  c.bezierCurveTo(x - hw * 0.55, room - 52, x - 2.5, tip + 34, x, tip);
  c.bezierCurveTo(x + 2.5, tip + 34, x + hw * 0.55, room - 52, x + hw - 1, room - 24);
  c.bezierCurveTo(x + rw, room - 14, x + rw, room + 14, x + hw, room + 22);
  c.bezierCurveTo(x + hw + 2, room + 34, x + hw + 1, (base + room) / 2, x + hw, base);
  c.closePath();
  c.fill();
}

function leaf(c: Ctx, x: number, y: number, a: number, l: number) {
  const w = l * 0.36;
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(l * 0.45, -w, l, 0);
  c.quadraticCurveTo(l * 0.45, w, 0, 0);
  c.fill();
  c.restore();
}

function sprig(c: Ctx, x: number, y: number, a: number, len: number, n: number) {
  const ex = x + Math.cos(a) * len;
  const ey = y + Math.sin(a) * len;
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo((x + ex) / 2 + Math.sin(a) * 4, (y + ey) / 2 - Math.cos(a) * 4, ex, ey);
  c.stroke();
  for (let i = 0; i < n; i++) {
    const t = 0.35 + (i / Math.max(1, n - 1)) * 0.65;
    const px = x + (ex - x) * t;
    const py = y + (ey - y) * t;
    const side = i % 2 ? 1 : -1;
    leaf(c, px, py, a + side * 0.75, 9 + t * 3);
  }
  leaf(c, ex, ey, a, 11);
}

/** The castle-tree of Ardwyn: a trunk that splits into three grown towers, each with a room and a bud spire. */
function paintTree(c: Ctx, pod: number) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // trunk with buttress roots
  c.beginPath();
  c.moveTo(70, GROUND + 1);
  c.bezierCurveTo(108, GROUND - 4, 132, GROUND - 24, 140, GROUND - 56);
  c.bezierCurveTo(146, 470, 138, 432, 146, 392);
  c.bezierCurveTo(149, 374, 150, 362, 150, 350);
  c.lineTo(181, 350);
  c.bezierCurveTo(181, 362, 182, 374, 186, 392);
  c.bezierCurveTo(194, 432, 186, 470, 192, GROUND - 56);
  c.bezierCurveTo(200, GROUND - 24, 226, GROUND - 4, 266, GROUND + 1);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(98, GROUND + 1);
  c.quadraticCurveTo(126, GROUND - 14, 141, GROUND - 40);
  c.lineTo(150, GROUND + 1);
  c.fill();
  c.beginPath();
  c.moveTo(240, GROUND + 1);
  c.quadraticCurveTo(204, GROUND - 14, 191, GROUND - 40);
  c.lineTo(182, GROUND + 1);
  c.fill();
  // branches out to the side towers
  c.lineWidth = 15;
  c.beginPath();
  c.moveTo(152, 440);
  c.bezierCurveTo(124, 428, 100, 404, 97, 352);
  c.stroke();
  c.lineWidth = 15;
  c.beginPath();
  c.moveTo(181, 420);
  c.bezierCurveTo(208, 410, 234, 392, 238, 344);
  c.stroke();
  // three towers, each with a grown room and a bud spire
  tower(c, 165, 362, 238, 112, 16, 29);
  tower(c, 97, 368, 288, 204, 11, 20);
  tower(c, 238, 352, 262, 166, 12, 22);
  // living bridges between the rooms
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(106, 300);
  c.quadraticCurveTo(126, 318, 148, 296);
  c.stroke();
  c.lineWidth = 3.4;
  c.beginPath();
  c.moveTo(183, 270);
  c.quadraticCurveTo(206, 292, 228, 276);
  c.stroke();
  // leaf sprigs
  sprig(c, 186, 330, -0.35, 30, 3);
  sprig(c, 146, 344, Math.PI + 0.45, 28, 3);
  sprig(c, 249, 300, -0.15, 26, 3);
  sprig(c, 88, 330, Math.PI + 0.25, 26, 3);
  sprig(c, 174, 176, -0.75, 22, 2);
  sprig(c, 102, 240, -0.9, 18, 2);
  sprig(c, 230, 210, Math.PI + 0.85, 18, 2);
  sprig(c, 120, 452, Math.PI + 0.55, 22, 2);
  // a new room, grown on demand
  if (pod > 0.01) {
    const s = pod;
    c.lineWidth = 3.4 * s + 0.5;
    c.beginPath();
    c.moveTo(248, 238);
    c.quadraticCurveTo(264, 238, 272, 228 - 6 * s);
    c.stroke();
    c.save();
    c.translate(274, 216 - 8 * s);
    c.scale(s * 1.45, s * 1.45);
    c.beginPath();
    c.moveTo(0, -24);
    c.bezierCurveTo(4, -14, 12, -8, 12, 2);
    c.bezierCurveTo(12, 10, 6, 14, 0, 14);
    c.bezierCurveTo(-6, 14, -12, 10, -12, 2);
    c.bezierCurveTo(-12, -8, -4, -14, 0, -24);
    c.fill();
    c.restore();
  }
}

/** The crown of the castle-tree, behind its towers: lobes of foliage with a fringe of leaves. */
const CROWN: [number, number, number][] = [
  [122, 262, 30],
  [165, 232, 34],
  [210, 250, 32],
  [94, 312, 24],
  [140, 300, 30],
  [192, 296, 30],
  [240, 304, 24],
  [166, 190, 22],
];
function paintCrown(c: Ctx) {
  const r = mulberry32(11);
  for (const [x, y, rad] of CROWN) {
    c.beginPath();
    c.arc(x, y, rad, 0, TAU);
    c.fill();
  }
  const inside = (px: number, py: number, skip: number) => CROWN.some(([x, y, rad], i) => i !== skip && Math.hypot(px - x, py - y) < rad - 1);
  CROWN.forEach(([x, y, rad], i) => {
    const n = Math.round(rad * 1.3);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU + r() * 0.2;
      const px = x + Math.cos(a) * (rad - 2);
      const py = y + Math.sin(a) * (rad - 2);
      if (inside(px, py, i)) continue;
      // leaves droop a little: lean the outward direction downwards
      const la = Math.atan2(Math.sin(a) + 0.35, Math.cos(a)) + (r() - 0.5) * 0.5;
      leaf(c, px, py, la, 10 + r() * 7);
    }
  });
}

/** The stag. Two joints: the neck turns at the withers, the head at the poll. */
function paintStag(c: Ctx, a1: number, a2: number) {
  c.save();
  c.translate(STAG_DX, 0);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // body
  c.beginPath();
  c.moveTo(344, 474);
  c.bezierCurveTo(352, 462, 378, 458, 404, 460);
  c.bezierCurveTo(424, 461, 440, 455, 452, 461);
  c.bezierCurveTo(463, 467, 467, 486, 461, 498);
  c.bezierCurveTo(453, 508, 440, 508, 430, 506);
  c.bezierCurveTo(410, 503, 386, 504, 368, 506);
  c.bezierCurveTo(352, 508, 342, 500, 340, 490);
  c.bezierCurveTo(338, 484, 340, 478, 344, 474);
  c.closePath();
  c.fill();
  // tail
  c.beginPath();
  c.moveTo(345, 472);
  c.quadraticCurveTo(335, 474, 334, 486);
  c.quadraticCurveTo(340, 481, 346, 482);
  c.fill();
  // hind legs: thigh, hock, cannon
  const hind = (x: number) => {
    c.beginPath();
    c.moveTo(x, 480);
    c.bezierCurveTo(x - 6, 498, x - 3, 516, x + 1, 527);
    c.lineTo(x + 3.5, GROUND - 2);
    c.lineTo(x + 9, GROUND);
    c.lineTo(x + 8.5, 531);
    c.bezierCurveTo(x + 12, 518, x + 22, 508, x + 30, 494);
    c.closePath();
    c.fill();
  };
  // forelegs
  const fore = (x: number) => {
    c.beginPath();
    c.moveTo(x, 494);
    c.bezierCurveTo(x - 1, 508, x + 1, 521, x + 2, 531);
    c.lineTo(x + 2, GROUND - 2);
    c.lineTo(x + 7.5, GROUND);
    c.lineTo(x + 7, 531);
    c.bezierCurveTo(x + 8, 519, x + 12, 507, x + 15, 494);
    c.closePath();
    c.fill();
  };
  hind(345);
  hind(357);
  fore(430);
  fore(442);

  // neck
  c.translate(STAG_P[0], STAG_P[1]);
  c.rotate(a1);
  c.translate(-STAG_P[0], -STAG_P[1]);
  c.beginPath();
  c.moveTo(434, 474);
  c.bezierCurveTo(444, 452, 452, 432, 458, 414);
  c.lineTo(474, 420);
  c.bezierCurveTo(472, 438, 469, 458, 466, 472);
  c.bezierCurveTo(464, 482, 462, 490, 458, 498);
  c.lineTo(438, 494);
  c.closePath();
  c.fill();
  c.beginPath();
  c.arc(STAG_J[0], STAG_J[1] + 2, 9.5, 0, TAU);
  c.fill();

  // head, ears and antlers
  c.translate(STAG_J[0], STAG_J[1]);
  c.rotate(a2);
  c.translate(-STAG_J[0], -STAG_J[1]);
  c.beginPath();
  c.moveTo(458, 413);
  c.bezierCurveTo(462, 403, 470, 399, 478, 400);
  c.bezierCurveTo(488, 403, 497, 410, 504, 417);
  c.bezierCurveTo(507.5, 420.5, 505.5, 426, 500, 426);
  c.bezierCurveTo(492, 427, 485, 425, 478, 425);
  c.bezierCurveTo(471, 426, 464, 424, 460, 420);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(466, 405);
  c.quadraticCurveTo(455, 393, 447, 395);
  c.quadraticCurveTo(455, 406, 467, 410);
  c.fill();
  c.lineWidth = 2.5;
  c.beginPath();
  // near antler
  c.moveTo(471, 401);
  c.bezierCurveTo(467, 389, 459, 377, 452, 364);
  c.moveTo(468, 392);
  c.quadraticCurveTo(476, 390, 481, 383);
  c.moveTo(461, 380);
  c.quadraticCurveTo(468, 376, 471, 367);
  c.moveTo(452, 364);
  c.quadraticCurveTo(447, 358, 446, 350);
  c.moveTo(452, 364);
  c.quadraticCurveTo(458, 359, 459, 350);
  // far antler
  c.moveTo(475, 400);
  c.bezierCurveTo(474, 389, 470, 379, 467, 369);
  c.moveTo(473, 391);
  c.quadraticCurveTo(480, 390, 485, 385);
  c.moveTo(469, 377);
  c.quadraticCurveTo(476, 373, 478, 365);
  c.stroke();
  c.restore();
}

/** A healer of the Fens in a hooded robe, reaching out, a living staff in the other hand. */
function paintHealer(c: Ctx) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.save();
  c.translate(8, 0);
  // staff, behind
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(628, GROUND);
  c.bezierCurveTo(626, 500, 622, 450, 621, 414);
  c.bezierCurveTo(620, 404, 627, 400, 631, 405);
  c.bezierCurveTo(634, 410, 629, 414, 626, 411);
  c.stroke();
  leaf(c, 621, 420, -2.3, 12);
  leaf(c, 622, 428, -0.6, 10);
  // robe and hood
  c.beginPath();
  c.moveTo(593, 428);
  c.bezierCurveTo(603, 431, 609, 443, 607, 457);
  c.bezierCurveTo(606, 467, 604, 474, 605, 480);
  c.bezierCurveTo(612, 506, 620, 536, 634, GROUND + 1);
  c.lineTo(564, GROUND + 1);
  c.bezierCurveTo(569, 534, 574, 508, 578, 488);
  c.bezierCurveTo(577, 481, 576, 474, 578, 468);
  c.bezierCurveTo(576, 462, 577, 451, 580, 443);
  c.bezierCurveTo(583, 435, 587, 429, 593, 428);
  c.closePath();
  c.fill();
  // reaching arm
  c.beginPath();
  c.moveTo(588, 477);
  c.bezierCurveTo(576, 482, 564, 481, 554, 475);
  c.lineTo(549, 469);
  c.lineTo(546, 470);
  c.lineTo(548, 475);
  c.lineTo(552, 481);
  c.bezierCurveTo(563, 490, 577, 494, 592, 493);
  c.closePath();
  c.fill();
  c.restore();
}

/** Glowcaps: three tall mushrooms and two small ones. */
const CAPS = [
  { x: 902, h: 66, w: 56, ch: 22, lean: -0.08 },
  { x: 935, h: 42, w: 32, ch: 13, lean: 0.14 },
  { x: 872, h: 26, w: 20, ch: 8, lean: -0.22 },
  { x: 952, h: 15, w: 10, ch: 5, lean: 0.3 },
  { x: 884, h: 12, w: 9, ch: 4.5, lean: -0.1 },
];
const capTop = (m: (typeof CAPS)[number]): [number, number] => [m.x + m.lean * m.h, GROUND - m.h];
function paintCaps(c: Ctx) {
  for (const m of CAPS) {
    const [tx, ty] = capTop(m);
    const bw = m.w * 0.13 + 1.6;
    const tw = m.w * 0.09 + 1.2;
    c.beginPath();
    c.moveTo(m.x - bw * 1.3, GROUND + 1);
    c.quadraticCurveTo(m.x - bw, GROUND - 4, m.x - bw * 0.9, GROUND - 8);
    c.quadraticCurveTo((m.x + tx) / 2 - tw - m.lean * 6, (GROUND + ty) / 2, tx - tw, ty + 2);
    c.lineTo(tx + tw, ty + 2);
    c.quadraticCurveTo((m.x + tx) / 2 + tw - m.lean * 6, (GROUND + ty) / 2, m.x + bw * 0.9, GROUND - 8);
    c.quadraticCurveTo(m.x + bw, GROUND - 4, m.x + bw * 1.3, GROUND + 1);
    c.closePath();
    c.fill();
    const hw = m.w / 2;
    c.beginPath();
    c.moveTo(tx - hw, ty + 2);
    c.bezierCurveTo(tx - hw * 0.95, ty - m.ch * 1.35, tx + hw * 0.95, ty - m.ch * 1.35, tx + hw, ty + 2);
    c.quadraticCurveTo(tx, ty - m.ch * 0.12, tx - hw, ty + 2);
    c.fill();
  }
}

/* ------------------------------------------------------------------ sprites with a rim of light */

type Sprite = {
  box: [number, number, number, number];
  col: RGB;
  fill: string;
  w: number;
  h: number;
  pad: number;
  m: HTMLCanvasElement;
  e: HTMLCanvasElement;
  body: HTMLCanvasElement;
  rim: HTMLCanvasElement;
  glow: HTMLCanvasElement;
};
const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7, 0.7],
  [-0.7, 0.7],
  [0.7, -0.7],
  [-0.7, -0.7],
];
const newCanvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

export function initGlade(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('[data-glade-stage]');
  const canvas = stage?.querySelector('canvas');
  if (!stage || !canvas) return;
  const out = canvas.getContext('2d')!;
  // everything is drawn into the scene first, so it can be mirrored in the water
  const scene = newCanvas(1, 1);
  const ctx = scene.getContext('2d')!;
  const btns = [...root.querySelectorAll<HTMLButtonElement>('[data-being]')];
  const spots = [...root.querySelectorAll<HTMLElement>('[data-spot]')];
  const answerEl = root.querySelector<HTMLElement>('[data-answer]');
  const liveEl = root.querySelector<HTMLElement>('[data-live]');
  let lines: Record<string, { cause: string; effect: string }> = {};
  try {
    lines = JSON.parse(root.dataset.lines || '{}');
  } catch {
    /* captions stay as they are */
  }

  const rnd = mulberry32(31);
  let W = 0;
  let dpr = 1;
  let k = 1; // device px per unit

  /* ---------- sprites ---------- */
  const sprite = (box: Sprite['box'], col: RGB, fill = '#060a08'): Sprite => ({ box, col, fill, w: 0, h: 0, pad: 0, m: newCanvas(1, 1), e: newCanvas(1, 1), body: newCanvas(1, 1), rim: newCanvas(1, 1), glow: newCanvas(1, 1) });
  const fit = (s: Sprite) => {
    s.pad = Math.ceil(40 * dpr);
    s.w = Math.ceil((s.box[2] - s.box[0]) * k) + s.pad * 2;
    s.h = Math.ceil((s.box[3] - s.box[1]) * k) + s.pad * 2;
    for (const cv of [s.m, s.e, s.body, s.rim, s.glow]) {
      cv.width = s.w;
      cv.height = s.h;
    }
  };
  /** Paint the silhouette as a mask, then cut it into a dark body, a rim of light and a soft halo. */
  const bake = (s: Sprite, paint: (c: Ctx) => void) => {
    const { w, h, pad, col } = s;
    const m = s.m.getContext('2d')!;
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.clearRect(0, 0, w, h);
    m.setTransform(k, 0, 0, k, pad - s.box[0] * k, pad - s.box[1] * k);
    m.fillStyle = m.strokeStyle = '#fff';
    paint(m);
    // eroded copy: what is left after shaving the edge off
    const e = s.e.getContext('2d')!;
    e.globalCompositeOperation = 'source-over';
    e.clearRect(0, 0, w, h);
    e.drawImage(s.m, 0, 0);
    e.globalCompositeOperation = 'destination-in';
    const r = 1.5 * dpr;
    for (const [dx, dy] of DIRS) e.drawImage(s.m, dx * r, dy * r);
    e.globalCompositeOperation = 'source-over';
    // body: near black, lit faintly from the roots below
    const b = s.body.getContext('2d')!;
    b.globalCompositeOperation = 'source-over';
    b.clearRect(0, 0, w, h);
    b.drawImage(s.m, 0, 0);
    b.globalCompositeOperation = 'source-in';
    b.fillStyle = s.fill;
    b.fillRect(0, 0, w, h);
    b.globalCompositeOperation = 'source-atop';
    const bg = b.createLinearGradient(0, h - pad, 0, pad + (h - 2 * pad) * 0.35);
    bg.addColorStop(0, rgba(col, 0.14));
    bg.addColorStop(1, rgba(col, 0));
    b.fillStyle = bg;
    b.fillRect(0, 0, w, h);
    b.globalCompositeOperation = 'source-over';
    // rim: the edge only, brighter towards the ground
    const rm = s.rim.getContext('2d')!;
    rm.globalCompositeOperation = 'source-over';
    rm.clearRect(0, 0, w, h);
    rm.drawImage(s.m, 0, 0);
    rm.globalCompositeOperation = 'destination-out';
    rm.drawImage(s.e, 0, 0);
    rm.globalCompositeOperation = 'source-in';
    const rg = rm.createLinearGradient(0, h - pad, 0, pad);
    rg.addColorStop(0, rgba(mix(col, [255, 255, 255], 0.35), 1));
    rg.addColorStop(0.5, rgba(col, 0.85));
    rg.addColorStop(1, rgba(col, 0.6));
    rm.fillStyle = rg;
    rm.fillRect(0, 0, w, h);
    rm.globalCompositeOperation = 'source-over';
    // halo: the mask blurred twice, drawn only as its shadow
    const g = s.glow.getContext('2d')!;
    g.clearRect(0, 0, w, h);
    g.shadowColor = rgba(col, 1);
    g.shadowOffsetX = w + 40;
    g.shadowBlur = 7 * dpr;
    g.drawImage(s.m, -(w + 40), 0);
    g.shadowColor = rgba(col, 0.8);
    g.shadowBlur = 26 * dpr;
    g.drawImage(s.m, -(w + 40), 0);
    g.shadowColor = 'transparent';
    g.shadowBlur = 0;
    g.shadowOffsetX = 0;
  };
  const put = (cv: HTMLCanvasElement, s: Sprite, a: number) => {
    if (a <= 0.003) return;
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(cv, s.box[0] - s.pad / k, s.box[1] - s.pad / k, s.w / k, s.h / k);
  };

  const crown = sprite([50, 150, 286, 344], [120, 180, 108], '#0b150f');
  const spr: Record<BeingId, Sprite> = {
    tree: sprite(BEINGS[0].box, C.moss),
    stag: sprite(BEINGS[1].box, C.teal),
    healer: sprite(BEINGS[2].box, C.pale),
    barley: sprite(BEINGS[3].box, C.gold),
    glowcap: sprite(BEINGS[4].box, C.fuchsia),
  };

  /* ---------- glow dots ---------- */
  const dots = new Map<string, HTMLCanvasElement>();
  const dot = (col: RGB) => {
    const key = col.map((v) => v | 0).join(',');
    let s = dots.get(key);
    if (!s) {
      s = newCanvas(64, 64);
      const c = s.getContext('2d')!;
      const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,250,1)');
      gr.addColorStop(0.12, rgba(col, 1));
      gr.addColorStop(0.32, rgba(col, 0.35));
      gr.addColorStop(0.62, rgba(col, 0.08));
      gr.addColorStop(1, rgba(col, 0));
      c.fillStyle = gr;
      c.fillRect(0, 0, 64, 64);
      dots.set(key, s);
    }
    return s;
  };
  const glowAt = (col: RGB, x: number, y: number, r: number, a: number) => {
    if (a <= 0.003) return;
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(dot(col), x - r, y - r, r * 2, r * 2);
  };


  /* ---------- barley ---------- */
  type Stalk = { x: number; h: number; lean: number; ph: number; ear: number };
  const stalks: Stalk[] = [];
  for (let i = 0; i < 17; i++) {
    const x = 676 + (i / 16) * 144 + (rnd() - 0.5) * 6;
    const edge = 1 - Math.abs((x - 748) / 80) * 0.35;
    stalks.push({ x, h: (70 + rnd() * 26) * edge, lean: (rnd() - 0.5) * 0.12, ph: rnd() * TAU, ear: 15 + rnd() * 5 });
  }

  /* ---------- grass along the ground ---------- */
  type Tuft = { x: number; blades: { a: number; h: number }[] };
  const tufts: Tuft[] = [];
  for (let x = 20; x < 990; x += 9 + rnd() * 22) {
    if (x > 664 && x < 830) continue; // the barley stands here
    const n = 2 + Math.floor(rnd() * 4);
    const blades = [...Array(n)].map(() => ({ a: (rnd() - 0.5) * 0.9, h: 5 + rnd() * rnd() * 16 }));
    tufts.push({ x, blades });
  }


  /* ---------- static layers ---------- */
  const back = newCanvas(1, 1);
  const front = newCanvas(1, 1);
  const refl = newCanvas(1, 1);

  const drawBack = () => {
    const c = back.getContext('2d')!;
    c.setTransform(k, 0, 0, k, 0, -VY0 * k);
    c.clearRect(0, VY0, 1000, VH);
    // low mist along the ground
    const fog = c.createLinearGradient(0, 400, 0, GROUND);
    fog.addColorStop(0, 'rgba(111,214,196,0)');
    fog.addColorStop(1, 'rgba(111,214,196,0.06)');
    c.fillStyle = fog;
    c.fillRect(0, 400, 1000, GROUND - 400);
    // still water below it, darker than the night
    const water = c.createLinearGradient(0, GROUND, 0, VY0 + VH);
    water.addColorStop(0, 'rgba(14,24,20,0.9)');
    water.addColorStop(1, 'rgba(8,13,11,0)');
    c.fillStyle = water;
    c.fillRect(0, GROUND, 1000, VY0 + VH - GROUND);
    // mist and water thin out towards the sides, so the stage has no edges
    c.globalCompositeOperation = 'destination-in';
    const side = c.createLinearGradient(0, 0, 1000, 0);
    side.addColorStop(0, 'rgba(0,0,0,0)');
    side.addColorStop(0.2, 'rgba(0,0,0,1)');
    side.addColorStop(0.8, 'rgba(0,0,0,1)');
    side.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = side;
    c.fillRect(0, VY0, 1000, VH);
    c.globalCompositeOperation = 'source-over';
    // the ground line
    const gl = c.createLinearGradient(0, 0, 1000, 0);
    gl.addColorStop(0, 'rgba(211,187,122,0)');
    gl.addColorStop(0.15, 'rgba(211,187,122,0.3)');
    gl.addColorStop(0.5, 'rgba(211,187,122,0.45)');
    gl.addColorStop(0.85, 'rgba(211,187,122,0.3)');
    gl.addColorStop(1, 'rgba(211,187,122,0)');
    c.strokeStyle = gl;
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(0, GROUND);
    c.lineTo(1000, GROUND);
    c.stroke();

    // grass in front of everything
    const f = front.getContext('2d')!;
    f.setTransform(k, 0, 0, k, 0, -VY0 * k);
    f.clearRect(0, VY0, 1000, VH);
    for (const t of tufts) {
      const edge = Math.min(1, Math.min(t.x, 1000 - t.x) / 120);
      for (const b of t.blades) {
        const tx = t.x + Math.sin(b.a) * b.h;
        const ty = GROUND - Math.cos(b.a) * b.h;
        f.beginPath();
        f.moveTo(t.x - 1.6, GROUND + 1);
        f.quadraticCurveTo(t.x + Math.sin(b.a) * b.h * 0.3, GROUND - b.h * 0.6, tx, ty);
        f.quadraticCurveTo(t.x + Math.sin(b.a) * b.h * 0.3 + 1, GROUND - b.h * 0.5, t.x + 1.6, GROUND + 1);
        f.closePath();
        f.fillStyle = '#060a08';
        f.fill();
        f.strokeStyle = `rgba(143,207,124,${0.3 * edge})`;
        f.lineWidth = 0.7;
        f.stroke();
      }
    }
  };

  /* ---------- state ---------- */
  type Being = { id: BeingId; col: RGB; g: number; hover: number; wave: number; cx: number; cy: number; ax: number; ay: number };
  // where the wave is measured, and where the resonance arcs touch each one
  const CENTRES: Record<BeingId, [number, number, number, number]> = {
    tree: [166, 330, 236, 392],
    stag: [392, 470, 418, 452],
    healer: [596, 492, 584, 470],
    barley: [748, 520, 745, 488],
    glowcap: [906, 528, 896, 490],
  };
  const ORDER: BeingId[] = ['tree', 'stag', 'healer', 'barley', 'glowcap'];
  const beings = Object.fromEntries(
    BEINGS.map((b) => {
      const [cx, cy, ax, ay] = CENTRES[b.id];
      return [b.id, { id: b.id, col: b.col, g: 0.2, hover: 0, wave: 0, cx, cy, ax, ay }];
    }),
  ) as Record<BeingId, Being>;
  const dist = (b: Being, x = HX, y = HY) => Math.hypot(b.cx - x, b.cy - y);

  let T = 0; // simulation time, in seconds
  let period = 3.4;
  let slowUntil = 0;
  let restLevel = 0.18;
  let restUntil = 0;
  let still = 0; // 1 = everything holds its breath
  let stillUntil = 0;
  let ph = Math.PI * 0.6; // phase of the shared breath
  let busyUntil = 0;
  let breath = 0;
  const heart = { hits: [] as { t: number; a: number }[], col: C.teal as RGB, colT: C.teal as RGB, colUntil: 0 };

  type Ring = { x: number; y: number; t0: number; v: number; col: RGB; amp: number; max: number };
  let rings: Ring[] = [];
  const ring = (x: number, y: number, delay: number, v: number, col: RGB, amp: number, max = 640) => rings.push({ x, y, t0: T + delay, v, col, amp, max });

  // motes of light that travel from one living thing to another
  type Mote = { x0: number; y0: number; x1: number; y1: number; bx: number; by: number; t0: number; dur: number; col: RGB; r: number };
  let motes: Mote[] = [];
  const flow = (x0: number, y0: number, x1: number, y1: number, n: number, col: RGB, delay: number, dur: number) => {
    for (let i = 0; i < n; i++) {
      const mx = (x0 + x1) / 2 + (rnd() - 0.5) * 120;
      const my = Math.min(y0, y1) - 40 - rnd() * 90;
      motes.push({ x0: x0 + (rnd() - 0.5) * 16, y0: y0 + (rnd() - 0.5) * 16, x1, y1, bx: mx, by: my, t0: T + delay + i * (0.5 / n), dur: dur * (0.85 + rnd() * 0.3), col, r: 5 + rnd() * 4 });
    }
  };

  let timers: { t: number; fn: () => void }[] = [];
  const later = (dt: number, fn: () => void) => timers.push({ t: T + dt, fn });

  type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; col: RGB; r: number; kind: 0 | 1 };
  let parts: Particle[] = [];
  const emit = (n: number, x: number, y: number, col: RGB, o: { sx?: number; sy?: number; vx?: number; vy?: number; life?: number; r?: number; kind?: 0 | 1 } = {}) => {
    for (let i = 0; i < n; i++) {
      const life = (o.life ?? 2.4) * (0.6 + rnd() * 0.8);
      parts.push({
        x: x + (rnd() - 0.5) * (o.sx ?? 10),
        y: y + (rnd() - 0.5) * (o.sy ?? 6),
        vx: (o.vx ?? 0) + (rnd() - 0.5) * 14,
        vy: (o.vy ?? -14) * (0.6 + rnd() * 0.8),
        life,
        max: life,
        col,
        r: (o.r ?? 7) * (0.6 + rnd() * 0.7),
        kind: o.kind ?? 0,
      });
    }
  };

  // per-being animation
  const stag = { a1: GRAZE[0], a2: GRAZE[1], t1: GRAZE[0], t2: GRAZE[1], rate: 2.2, until: 0, baked: [NaN, NaN] };
  const tree = { sway: 0, swayV: 0, warm: 0, warmT: 0, pod: 0, baked: -1, limb: { fall: false, x: 0, y: 0, vy: 0, rot: 0, a: 1 } };
  const healer = { orb: 0.15, orbT: 0.15 };
  const barley = { amp: 1, ampT: 1, push: 0, pushV: 0, bloom: 0, bloomT: 0, trem: 0 };
  const caps = { lum: 1, lumT: 1 };
  // new growth that appears somewhere else
  const SPROUTS = [
    { x: 284, h: 30, a: -0.1 },
    { x: 512, h: 24, a: 0.12 },
    { x: 676, h: 27, a: -0.05 },
  ];
  const sprout = { grow: 0, growT: 0 };

  const flare = (amp: number, col?: RGB) => {
    heart.hits.push({ t: T, a: amp });
    if (col) {
      heart.colT = col;
      heart.colUntil = T + 4;
    }
  };
  const glowOf = (b: Being) => b.g + b.hover * 0.25 + b.wave * 0.85 + breath * 0.14 * (1 - still);

  /* ---------- reactions ---------- */
  const stagLook = (fast: boolean, hold: number) => {
    stag.t1 = 0.12;
    stag.t2 = 0.05;
    stag.rate = fast ? 9 : 3.2;
    stag.until = T + hold;
  };
  const healerFlicker = (v: number, hold: number) => {
    healer.orbT = v;
    later(hold, () => (healer.orbT = 0.15));
  };

  type Story = { col: RGB; draw?: boolean; start: () => void; answer?: () => void; react: Partial<Record<BeingId, () => void>> };
  const STORIES: Record<BeingId, Story> = {
    // a tree is wounded; the whole forest feels the cut
    tree: {
      col: C.ember,
      start: () => {
        const l = tree.limb;
        l.fall = true;
        l.x = l.y = l.vy = l.rot = 0;
        emit(10, 250, 322, C.ember, { sx: 4, sy: 4, vy: -6, life: 1.2, r: 5 });
        tree.swayV -= 0.012;
      },
      react: {
        stag: () => stagLook(false, 4.2),
        barley: () => (barley.trem = 1),
        glowcap: () => {
          caps.lumT = 0.35;
          later(1.2, () => (caps.lumT = 1));
        },
        healer: () => healerFlicker(0.5, 1.5),
      },
    },
    // a beast is afraid; everything alive goes still for a moment
    stag: {
      col: C.ice,
      start: () => stagLook(true, 4.4),
      answer: () => {
        still = 1;
        stillUntil = T + 2.6;
        restLevel = 0.06;
        restUntil = T + 2.6;
      },
      react: {
        barley: () => {
          barley.ampT = 0;
          later(2.6, () => (barley.ampT = 1));
        },
        glowcap: () => {
          caps.lumT = 0.15;
          later(2.6, () => (caps.lumT = 1));
        },
        tree: () => (tree.swayV *= 0.2),
        healer: () => healerFlicker(0.05, 2.6),
      },
    },
    // a healer asks for help; the whole gives a little of its strength
    healer: {
      col: C.pale,
      draw: true,
      start: () => (healer.orbT = 0.7),
      react: {
        barley: () => {
          barley.ampT = 0.25;
          later(3.4, () => (barley.ampT = 1));
        },
      },
    },
    // a field comes into flower; the world breathes easier
    barley: {
      col: C.gold,
      start: () => {
        barley.bloomT = 1;
        emit(16, 748, 486, C.gold, { sx: 150, sy: 20, vy: -8, life: 3.6, r: 4 });
        later(8, () => (barley.bloomT = 0));
      },
      answer: () => {
        slowUntil = T + 11;
        restLevel = 0.42;
        restUntil = T + 9;
      },
      react: {
        tree: () => {
          tree.warmT = 1;
          later(8, () => (tree.warmT = 0));
        },
        healer: () => healerFlicker(0.35, 6),
        glowcap: () => emit(5, 902, 480, C.fuchsia, { sx: 40, life: 4, vy: -8, r: 5 }),
      },
    },
    // spores fall on dead wood; something new begins to grow elsewhere
    glowcap: {
      col: C.fuchsia,
      start: () => emit(14, 902, 486, C.fuchsia, { sx: 60, sy: 20, life: 3.6, vy: -12, r: 6 }),
      answer: () => {
        sprout.growT = 1;
      },
      react: {
        tree: () => (tree.warmT = 0.5),
        barley: () => (barley.trem = 0.4),
        healer: () => healerFlicker(0.4, 1.6),
      },
    },
  };

  /* ---------- captions and buttons ---------- */
  // the answer rises over the water when the Heart's ring has gone through everyone, and fades after
  // a while; screen readers hear what happened and the answer together, once
  let fadeTimer = 0;
  const setOn = (el: HTMLElement | null, on: boolean) => {
    el?.classList.toggle('is-on', on);
    el?.classList.toggle('is-off', !on);
  };
  const showCause = (id: BeingId) => {
    const l = lines[id];
    if (!l || !answerEl) return;
    window.clearTimeout(fadeTimer);
    setOn(answerEl, false);
    answerEl.textContent = l.effect;
    if (liveEl) liveEl.textContent = `${l.cause} ${l.effect}`;
    const btn = btns.find((b) => b.dataset.being === id);
    answerEl.style.setProperty('--c', btn?.style.getPropertyValue('--c') ?? '');
  };
  const showEffect = () => {
    setOn(answerEl, true);
    if (reduced) return;
    window.clearTimeout(fadeTimer);
    fadeTimer = window.setTimeout(() => setOn(answerEl, false), 6000);
  };

  // one answer at a time: while it runs, the other choices wait and say so
  let locked = false;
  const lock = (sec: number) => {
    locked = true;
    root.style.setProperty('--wait', `${sec.toFixed(2)}s`);
    root.classList.add('is-waiting');
    btns.forEach((b) => b.setAttribute('aria-disabled', 'true'));
    window.setTimeout(() => {
      locked = false;
      root.classList.remove('is-waiting');
      btns.forEach((b) => b.removeAttribute('aria-disabled'));
    }, sec * 1000);
  };

  const resetFor = (id: BeingId) => {
    timers = [];
    motes = [];
    if (tree.limb.fall) {
      tree.limb.fall = false;
      tree.limb.a = 0;
    }
    if (id === 'glowcap') sprout.grow = 0;
    sprout.growT = 0;
    tree.warmT = 0;
    barley.ampT = 1;
    barley.bloomT = 0;
    if (reduced) barley.push = barley.pushV = 0;
    caps.lumT = 1;
    healer.orbT = 0.15;
    stag.t1 = GRAZE[0];
    stag.t2 = GRAZE[1];
    stag.rate = 2.2;
    stag.until = 0;
    restLevel = 0.18;
    restUntil = 0;
    slowUntil = 0;
    still = 0;
    stillUntil = 0;
  };

  /** How long the chosen story takes until everyone has answered. */
  const settle = (id: BeingId) => {
    const src = beings[id];
    const th = dist(src) / SRC_V;
    if (STORIES[id].draw) return th + 0.3 + 1.6 + 1.2;
    return th + Math.max(...ORDER.filter((o) => o !== id).map((o) => dist(beings[o]) / ANSWER_V)) + 0.15;
  };
  const SRC_V = 320;
  const ANSWER_V = 420;

  const play = (id: BeingId) => {
    const st = STORIES[id];
    const src = beings[id];
    resetFor(id);
    showCause(id);
    // the one that feels it first
    st.start();
    src.g = Math.max(src.g, 1.15);
    // its state goes out as a wave of its own; the Heart answers when the wave reaches it
    for (let i = 0; i < 3; i++) ring(src.cx, src.cy, i * 0.3, SRC_V, st.col, 0.9 - i * 0.22, 760);
    const th = dist(src) / SRC_V;
    if (!st.draw) {
      later(th, () => {
        flare(1.5, st.col);
        ring(HX, HY, 0, ANSWER_V, st.col, 1.35, 760);
        ring(HX, HY, 0.28, ANSWER_V, st.col, 0.6, 760);
        st.answer?.();
        for (const o of ORDER) {
          if (o === id) continue;
          const b = beings[o];
          later(dist(b) / ANSWER_V, () => {
            b.g = Math.max(b.g, 1);
            st.react[o]?.();
          });
        }
        later(0.45, showEffect);
      });
      busyUntil = T + th + 3.6;
    } else {
      // everyone else gives a little of their light; it gathers in the Heart and goes to her
      later(th, () => {
        flare(0.8, st.col);
        for (const o of ORDER) {
          if (o === id) continue;
          const b = beings[o];
          flow(b.ax, b.ay - 10, HX, HY, 6, b.col, 0.1, 1.4);
          later(0.3, () => {
            b.g = 0.02;
            restLevel = 0.04;
            restUntil = T + 2.6;
          });
          st.react[o]?.();
        }
        later(0.3, showEffect);
        later(1.7, () => {
          flare(1.8, C.pale);
          ring(HX, HY, 0, ANSWER_V, C.pale, 0.5, 760);
          flow(HX, HY, 552, 464, 14, C.pale, 0, 1.1);
          later(1.2, () => {
            src.g = 1.7;
            healer.orbT = 1.5;
            emit(14, 553, 466, C.pale, { sx: 10, sy: 10, vy: -16, life: 2.4, r: 5 });
            later(2.6, () => (healer.orbT = 0.15));
          });
        });
      });
      busyUntil = T + th + 5.2;
    }
  };

  let running = false;
  const pick = (id: BeingId) => {
    if (locked) return;
    btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.being === id)));
    play(id);
    if (running && !reduced) lock(settle(id) + 1.4);
    else {
      // no motion: jump to the moment everyone has felt it, and settle every pose
      fastForward(settle(id));
      stag.a1 = stag.t1;
      stag.a2 = stag.t2;
      tree.warm = tree.warmT;
      tree.limb.a = tree.limb.fall ? 0 : 1;
      barley.amp = barley.ampT;
      barley.bloom = barley.bloomT;
      caps.lum = caps.lumT;
      healer.orb = healer.orbT;
      sprout.grow = sprout.growT;
      showEffect();
      draw();
    }
  };
  btns.forEach((b) => b.addEventListener('click', () => pick(b.dataset.being as BeingId)));
  const hover = (id: BeingId, v: number) => {
    beings[id].hover = v;
    if (!running) draw();
  };
  spots.forEach((s) => {
    const id = s.dataset.spot as BeingId;
    s.addEventListener('click', () => pick(id));
    s.addEventListener('pointerenter', () => hover(id, 1));
    s.addEventListener('pointerleave', () => hover(id, 0));
  });
  btns.forEach((b) => {
    const id = b.dataset.being as BeingId;
    b.addEventListener('pointerenter', () => hover(id, 1));
    b.addEventListener('pointerleave', () => hover(id, 0));
    b.addEventListener('focus', () => hover(id, 1));
    b.addEventListener('blur', () => hover(id, 0));
  });

  /* ---------- simulation ---------- */
  const step = (dt: number) => {
    T += dt;
    if (timers.length) {
      const due = timers.filter((t) => t.t <= T);
      timers = timers.filter((t) => t.t > T);
      due.forEach((t) => t.fn());
    }

    // the shared breath; every full breath the Heart sends out one ring
    if (T > stillUntil) still = Math.max(0, still - dt * 1.2);
    period = approach(period, T < slowUntil ? 5.4 : 3.4, 0.7, dt);
    const before = ph;
    ph += (dt * TAU) / period * (1 - still);
    breath = 0.5 - 0.5 * Math.cos(ph);
    if (Math.floor((before - Math.PI) / TAU) !== Math.floor((ph - Math.PI) / TAU) && T >= busyUntil && still < 0.3) {
      ring(HX, HY, 0, 230, heart.col, T < slowUntil ? 0.75 : 0.6);
    }
    if (T > restUntil) restLevel = 0.18;
    if (T > heart.colUntil) heart.colT = T < slowUntil ? C.gold : C.teal;
    heart.col = mix(heart.col, heart.colT, 1 - Math.exp(-dt * 3));
    heart.hits = heart.hits.filter((h) => T - h.t < 2);
    rings = rings.filter((r) => (T - r.t0) * r.v < r.max);
    motes = motes.filter((m) => T - m.t0 < m.dur);

    // the wave each living thing is feeling right now
    for (const id of ORDER) {
      const b = beings[id];
      let w = 0;
      for (const r of rings) {
        const rad = (T - r.t0) * r.v;
        if (rad < 0) continue;
        const d = Math.hypot(b.cx - r.x, b.cy - r.y);
        if (d < 4) continue; // a wave does not light its own source
        w += r.amp * (1 - rad / r.max) * Math.exp(-(((rad - d) / 50) ** 2));
      }
      b.wave = w * (1 - still * 0.8);
      b.g = approach(b.g, restLevel, 1.5, dt);
    }

    // stag
    if (stag.until && T > stag.until) {
      stag.until = 0;
      stag.t1 = GRAZE[0];
      stag.t2 = GRAZE[1];
      stag.rate = 1.6;
    }
    stag.a1 = approach(stag.a1, stag.t1, stag.rate, dt);
    stag.a2 = approach(stag.a2, stag.t2, stag.rate * 0.85, dt);
    // tree: a damped sway and a warm glow in the windows
    tree.swayV += (-tree.sway * 26 - tree.swayV * 3.2) * dt;
    tree.sway += tree.swayV * dt;
    tree.warm = approach(tree.warm, tree.warmT, 1.6, dt);
    const l = tree.limb;
    if (l.fall) {
      l.vy += 260 * dt;
      l.y += l.vy * dt;
      l.x += 14 * dt;
      l.rot += 1.6 * dt;
      if (l.y > GROUND - 322 - 6) {
        l.y = GROUND - 322 - 6;
        l.vy = 0;
        l.rot = Math.min(l.rot, 1.2);
        l.a = approach(l.a, 0, 1.2, dt);
      }
    } else l.a = approach(l.a, 1, 1.4, dt);
    healer.orb = approach(healer.orb, healer.orbT, 3, dt);
    barley.amp = approach(barley.amp, barley.ampT * (1 - still), barley.ampT < barley.amp ? 5 : 1, dt);
    barley.pushV += (-barley.push * 9 - barley.pushV * 2.6) * dt;
    barley.push += barley.pushV * dt;
    barley.bloom = approach(barley.bloom, barley.bloomT, 1.4, dt);
    barley.trem = approach(barley.trem, 0, 1.6, dt);
    caps.lum = approach(caps.lum, caps.lumT, caps.lumT < caps.lum ? 6 : 1.2, dt);
    sprout.grow = approach(sprout.grow, sprout.growT, 0.9, dt);

    // particles
    for (const p of parts) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 1) {
        p.vx = Math.sin(T * 2 + p.max * 9) * 18;
        p.vy = Math.min(p.vy + 4 * dt, 18);
      } else p.vx *= 1 - dt * 0.8;
    }
    parts = parts.filter((p) => p.life > 0 && p.y < GROUND + 2);
  };
  const fastForward = (sec: number) => {
    for (let t = 0; t < sec; t += 1 / 30) step(1 / 30);
  };

  /* ---------- drawing ---------- */
  const heartEnv = () => {
    let e = 0;
    for (const h of heart.hits) {
      const d = T - h.t;
      if (d < 0) continue;
      e = Math.max(e, h.a * Math.exp(-((d / 0.2) ** 2)) + h.a * 0.35 * Math.exp(-d * 1.8));
    }
    return e;
  };

  const drawHeart = (env: number) => {
    const col = heart.col;
    const b = breath * (1 - still * 0.7);
    ctx.globalCompositeOperation = 'lighter';
    // a wide, faint presence over the whole valley
    glowAt(col, HX, HY, 158, 0.2 + b * 0.1 + env * 0.2);
    glowAt(col, HX, HY, 120 + b * 18 + env * 24, 0.45 + b * 0.2 + env * 0.3);
    // a fine halo that breathes
    ctx.globalAlpha = 1;
    ctx.strokeStyle = rgba(mix(col, [255, 255, 255], 0.3), 0.18 + b * 0.18 + env * 0.2);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(HX, HY, 34 + b * 5 + env * 6, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba(col, 0.08 + b * 0.08);
    ctx.beginPath();
    ctx.arc(HX, HY, 52 + b * 7, 0, TAU);
    ctx.stroke();
    // the core
    const r = 20 + b * 3 + env * 4;
    const g = ctx.createRadialGradient(HX, HY, 0, HX, HY, r);
    g.addColorStop(0, 'rgba(255,255,248,1)');
    g.addColorStop(0.35, rgba(mix(col, [255, 255, 255], 0.55), 0.95));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(HX, HY, r, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  };

  const drawRings = () => {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1;
    for (const r of rings) {
      const rad = (T - r.t0) * r.v;
      if (rad <= 0) continue;
      const f = 1 - rad / r.max;
      const a = r.amp * f * f * Math.min(1, rad / 30);
      ctx.strokeStyle = rgba(r.col, a * 0.13);
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = rgba(mix(r.col, [255, 255, 255], 0.3), a * 0.6);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  /** Between neighbours the shared rhythm shows as a standing wave of light: nodes dark, bellies bright. */
  const drawArcs = (now: number) => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < ORDER.length - 1; i++) {
      const a = beings[ORDER[i]];
      const b = beings[ORDER[i + 1]];
      const len = Math.hypot(b.ax - a.ax, b.ay - a.ay);
      const mx = (a.ax + b.ax) / 2;
      const my = (a.ay + b.ay) / 2 - len * 0.32;
      const lvl = Math.min(1.4, 0.06 + (glowOf(a) + glowOf(b)) * 0.22 + breath * 0.06);
      const n = Math.round(len / 7);
      const osc = Math.sin(now * 2.4 + i) * (1 - still);
      for (let j = 1; j < n; j++) {
        const s = j / n;
        const u = 1 - s;
        const x = u * u * a.ax + 2 * u * s * mx + s * s * b.ax;
        const y = u * u * a.ay + 2 * u * s * my + s * s * b.ay;
        // normal to the arc
        const dx = 2 * u * (mx - a.ax) + 2 * s * (b.ax - mx);
        const dy = 2 * u * (my - a.ay) + 2 * s * (b.ay - my);
        const dl = Math.hypot(dx, dy) || 1;
        const belly = Math.sin(Math.PI * 3 * s);
        const off = belly * osc * 7;
        const fadeEnds = Math.sin(Math.PI * s);
        glowAt(mix(a.col, b.col, s), x - (dy / dl) * off, y + (dx / dl) * off, 4.5, lvl * (0.25 + 0.75 * Math.abs(belly)) * fadeEnds * 0.55);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  const drawMotes = () => {
    ctx.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      const f = (T - m.t0) / m.dur;
      if (f <= 0 || f >= 1) continue;
      const e = f * f * (3 - 2 * f);
      const u = 1 - e;
      const x = u * u * m.x0 + 2 * u * e * m.bx + e * e * m.x1;
      const y = u * u * m.y0 + 2 * u * e * m.by + e * e * m.y1;
      glowAt(m.col, x, y, m.r, Math.sin(Math.PI * f) * 0.9);
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  const drawSprouts = () => {
    if (sprout.grow < 0.01) return;
    ctx.lineCap = 'round';
    SPROUTS.forEach((s, i) => {
      const g = Math.max(0, Math.min(1, sprout.grow * 1.6 - i * 0.25));
      if (g <= 0) return;
      const h = s.h * g;
      const tx = s.x + Math.sin(s.a) * h;
      const ty = GROUND - h;
      ctx.globalCompositeOperation = 'lighter';
      glowAt(C.moss, tx, ty, 18 * g, 0.45 * g);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.strokeStyle = rgba(C.moss, 0.85);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(s.x, GROUND);
      ctx.quadraticCurveTo(s.x, GROUND - h * 0.6, tx, ty);
      ctx.stroke();
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(-Math.PI / 2 + side * 0.9);
        ctx.scale(g, g);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(7, -4.6, 14, 0);
        ctx.quadraticCurveTo(7, 4.6, 0, 0);
        ctx.fillStyle = '#070c09';
        ctx.fill();
        ctx.lineWidth = 0.9 / g;
        ctx.stroke();
        ctx.restore();
      }
    });
  };

  const drawTree = (b: Being, now: number) => {
    const s = spr.tree;
    ctx.save();
    ctx.translate(166, GROUND);
    ctx.rotate(tree.sway);
    ctx.translate(-166, -GROUND);
    const g = glowOf(b);
    // the crown sits behind the towers, quieter
    ctx.globalCompositeOperation = 'lighter';
    put(crown.glow, crown, 0.1 + g * 0.35);
    ctx.globalCompositeOperation = 'source-over';
    put(crown.body, crown, 1);
    ctx.globalCompositeOperation = 'lighter';
    put(crown.rim, crown, 0.5 + g * 0.4);
    ctx.globalCompositeOperation = 'lighter';
    put(s.glow, s, 0.08 + g * 0.6);
    ctx.globalCompositeOperation = 'source-over';
    put(s.body, s, 1);
    ctx.globalCompositeOperation = 'lighter';
    put(s.rim, s, 0.4 + g * 0.6);
    // the windows
    const wa = 0.4 + g * 0.5 + tree.warm * 0.5;
    const wins: [number, number, number, number][] = [
      [165, 240, 8, 14],
      [97, 289, 6, 10],
      [238, 263, 7, 11],
      [166, 316, 4, 6],
      [166, GROUND - 12, 11, 22],
    ];
    for (const [x, y, w, h] of wins) {
      glowAt(C.amber, x, y, w * 3.2, wa * 0.5);
      ctx.globalAlpha = Math.min(1, wa);
      ctx.fillStyle = rgba(mix(C.amber, [255, 240, 200], 0.4), 1);
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y + h / 2);
      ctx.lineTo(x - w / 2, y - h / 2 + w / 2);
      ctx.arc(x, y - h / 2 + w / 2, w / 2, Math.PI, 0);
      ctx.lineTo(x + w / 2, y + h / 2);
      ctx.closePath();
      ctx.fill();
    }
    // vines with small lights hanging from the bridges
    ctx.globalCompositeOperation = 'source-over';
    for (const [x, y, len, ph] of [
      [118, 308, 34, 0],
      [134, 306, 22, 1.7],
      [200, 283, 40, 0.8],
      [214, 284, 24, 2.4],
    ] as const) {
      const sw = Math.sin(now * 0.9 + ph) * 2.2;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = rgba(C.moss, 0.35 + g * 0.3);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + sw * 0.5, y + len * 0.5, x + sw, y + len);
      ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 3; i++) {
        const t = i / 3;
        glowAt(C.teal, x + sw * t * t, y + len * t, 4.5, (0.25 + g * 0.6) * (0.6 + 0.4 * Math.sin(now * 1.3 + i + ph)));
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // the dead limb (only while it is still on the tree)
    const l = tree.limb;
    if (!l.fall && l.a > 0.01) drawLimb(0, 0, 0, l.a, g);
    ctx.restore();
    if (l.fall && l.a > 0.01) drawLimb(l.x, l.y, l.rot, l.a, 0.3);
  };
  const drawLimb = (dx: number, dy: number, rot: number, a: number, g: number) => {
    ctx.save();
    ctx.translate(250 + dx, 322 + dy);
    ctx.rotate(rot);
    ctx.lineCap = 'round';
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(16, 4, 34, 16);
      ctx.moveTo(20, 7);
      ctx.quadraticCurveTo(25, 0, 26, -8);
      ctx.moveTo(30, 13);
      ctx.lineTo(41, 12);
    };
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = a;
    path();
    ctx.strokeStyle = rgba(C.moss, 0.4 + g * 0.5);
    ctx.lineWidth = 4.4;
    ctx.stroke();
    path();
    ctx.strokeStyle = '#060a08';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  };

  const drawSprite = (id: BeingId) => {
    const b = beings[id];
    const s = spr[id];
    const g = glowOf(b);
    ctx.globalCompositeOperation = 'lighter';
    put(s.glow, s, 0.08 + g * 0.6);
    ctx.globalCompositeOperation = 'source-over';
    put(s.body, s, 1);
    ctx.globalCompositeOperation = 'lighter';
    put(s.rim, s, 0.4 + g * 0.6);
    ctx.globalCompositeOperation = 'source-over';
  };

  const drawHealer = (now: number) => {
    drawSprite('healer');
    const b = beings.healer;
    // the light she holds out
    const o = healer.orb + b.g * 0.25;
    ctx.globalCompositeOperation = 'lighter';
    const flick = 0.9 + 0.1 * Math.sin(now * 5.3);
    glowAt(C.pale, 552, 464, 14 + o * 26, o * 0.9 * flick);
    glowAt(C.moss, 552, 464, 30 + o * 30, o * 0.35);
    ctx.globalCompositeOperation = 'source-over';
  };

  const drawBarley = (now: number) => {
    const b = beings.barley;
    const g = glowOf(b);
    ctx.lineCap = 'round';
    for (const s of stalks) {
      const sway = Math.sin(now * 1.1 + s.x * 0.04) * 0.07 * barley.amp + Math.sin(now * 2.3 + s.ph) * 0.025 * barley.amp;
      const trem = Math.sin(now * 28 + s.ph) * 0.05 * barley.trem;
      const a = s.lean + sway + trem + barley.push * 0.55 * (0.8 + 0.2 * Math.sin(s.ph));
      const tx = s.x + Math.sin(a) * s.h;
      const ty = GROUND - Math.cos(a) * s.h;
      const mx = s.x + Math.sin(a * 0.4) * s.h * 0.5;
      const my = GROUND - s.h * 0.55;
      // stalk
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.strokeStyle = rgba(mix(C.gold, C.moss, 0.4), 0.28 + g * 0.45);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s.x, GROUND);
      ctx.quadraticCurveTo(mx, my, tx, ty);
      ctx.stroke();
      // a leaf
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      const lx = s.x + Math.sin(a * 0.3) * s.h * 0.35;
      const ly = GROUND - s.h * 0.35;
      ctx.moveTo(lx, ly);
      ctx.quadraticCurveTo(lx + (s.ph > Math.PI ? 10 : -10), ly - 6, lx + (s.ph > Math.PI ? 16 : -16), ly + 2);
      ctx.stroke();
      // the ear nods over, kernels on it, long awns
      const ea = a * 1.3 + 0.18 + Math.sin(s.ph) * 0.1;
      const ex = Math.sin(ea);
      const ey = -Math.cos(ea);
      // the ear as one slim shape: a braid of kernels, drawn as a single outline
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#070b08';
      ctx.strokeStyle = rgba(C.gold, 0.45 + g * 0.5);
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      const L = s.ear;
      const px = -ey;
      const py = ex;
      ctx.moveTo(tx, ty);
      for (let i = 0; i <= 5; i++) {
        const t = (i / 5) * L;
        const wv = (i % 2 ? 2.6 : 2.1) * (1 - (i / 5) * 0.55);
        ctx.lineTo(tx + ex * t + px * wv, ty + ey * t + py * wv);
      }
      ctx.lineTo(tx + ex * (L + 3), ty + ey * (L + 3));
      for (let i = 5; i >= 0; i--) {
        const t = (i / 5) * L;
        const wv = (i % 2 ? 2.1 : 2.6) * (1 - (i / 5) * 0.55);
        ctx.lineTo(tx + ex * t - px * wv, ty + ey * t - py * wv);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // long awns sweeping back along the ear
      ctx.strokeStyle = rgba(C.gold, 0.16 + g * 0.22 + barley.bloom * 0.25);
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      for (let i = 1; i <= 5; i++) {
        const t = (i / 5) * L;
        const side = i % 2 ? 1 : -1;
        const bx = tx + ex * t + px * side * 2;
        const by = ty + ey * t + py * side * 2;
        const aa = ea + side * 0.16;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.sin(aa) * 15, by - Math.cos(aa) * 15);
      }
      ctx.stroke();
      if (barley.bloom > 0.02 || g > 0.3) {
        ctx.globalCompositeOperation = 'lighter';
        glowAt(C.gold, tx + ex * s.ear * 0.5, ty + ey * s.ear * 0.5, 10, barley.bloom * 0.5 + Math.max(0, g - 0.3) * 0.35);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  const drawCaps = (now: number) => {
    const b = beings.glowcap;
    const g = glowOf(b) * (0.15 + 0.85 * caps.lum);
    ctx.globalCompositeOperation = 'lighter';
    put(spr.glowcap.glow, spr.glowcap, (0.08 + g * 0.6) * (0.3 + 0.7 * caps.lum));
    ctx.globalCompositeOperation = 'source-over';
    put(spr.glowcap.body, spr.glowcap, 1);
    ctx.globalCompositeOperation = 'lighter';
    put(spr.glowcap.rim, spr.glowcap, (0.25 + g * 0.6) * (0.3 + 0.7 * caps.lum));
    // gills glowing under the caps, and spots on top
    const L = caps.lum * (0.45 + g * 0.7);
    for (const m of CAPS) {
      const [tx, ty] = capTop(m);
      const hw = m.w / 2;
      ctx.strokeStyle = rgba(C.fuchsia, 0.55 * L);
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      const n = Math.max(3, Math.round(m.w / 4));
      for (let i = 0; i <= n; i++) {
        const u = i / n - 0.5;
        ctx.moveTo(tx + u * 4, ty + 2.5);
        ctx.lineTo(tx + u * hw * 1.9, ty + 2 - Math.abs(u) * m.ch * 0.15);
      }
      ctx.stroke();
      glowAt(C.fuchsia, tx, ty + 4, m.w * 0.9, 0.35 * L);
      if (m.w > 15) {
        for (let i = 0; i < 4; i++) {
          const u = (i / 3 - 0.5) * 0.9;
          glowAt(C.teal, tx + u * hw, ty - m.ch * (0.75 - u * u * 1.1), 2.6, (0.5 + 0.5 * Math.sin(now * 1.7 + i + m.x)) * L * 0.8);
        }
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  function draw() {
    if (!W) return;
    const now = T;
    // rebake what changed shape
    if (Math.abs(stag.a1 - stag.baked[0]) > 0.002 || Math.abs(stag.a2 - stag.baked[1]) > 0.002) {
      bake(spr.stag, (c) => paintStag(c, stag.a1, stag.a2));
      stag.baked = [stag.a1, stag.a2];
    }
    if (tree.baked !== 0) {
      bake(spr.tree, (c) => paintTree(c, 0));
      tree.baked = 0;
    }

    // the scene
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, scene.width, scene.height);
    ctx.drawImage(back, 0, 0);
    ctx.setTransform(k, 0, 0, k, 0, -VY0 * k);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    drawHeart(heartEnv());
    drawRings();
    drawArcs(now);
    drawTree(beings.tree, now);
    ctx.globalAlpha = 1;
    drawSprite('stag');
    drawHealer(now);
    drawBarley(now);
    drawCaps(now);
    drawSprouts();
    drawMotes();

    // particles: spores, pollen, falling leaves
    ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      const a = Math.min(1, (p.life / p.max) * 2) * Math.min(1, (p.max - p.life) * 4);
      if (p.kind === 1) {
        ctx.globalAlpha = a * 0.8;
        ctx.fillStyle = rgba(p.col, 0.8);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(T * 2 + p.max * 5);
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.2, 1.4, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      } else glowAt(p.col, p.x, p.y, p.r, a * 0.8);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(front, 0, 0);

    // onto the page, with the scene mirrored in the still water below the ground line
    const Wd = canvas!.width;
    const Hd = canvas!.height;
    const gy = Math.round((GROUND - VY0) * k);
    const rc = refl.getContext('2d')!;
    rc.setTransform(1, 0, 0, 1, 0, 0);
    rc.globalCompositeOperation = 'source-over';
    rc.clearRect(0, 0, Wd, Hd);
    const strip = Math.max(2, Math.round(2 * dpr));
    for (let y = gy; y < Hd; y += strip) {
      const src = 2 * gy - y - strip;
      if (src < 0) break;
      const dx = Math.sin(y * 0.09 / dpr + now * 1.4) * 1.6 * dpr * Math.min(1, (y - gy) / (40 * dpr));
      rc.drawImage(scene, 0, src, Wd, strip, dx, y, Wd, strip);
    }
    rc.globalCompositeOperation = 'destination-in';
    const wf = rc.createLinearGradient(0, gy, 0, Hd);
    wf.addColorStop(0, 'rgba(0,0,0,0.42)');
    wf.addColorStop(0.6, 'rgba(0,0,0,0.12)');
    wf.addColorStop(1, 'rgba(0,0,0,0)');
    rc.fillStyle = wf;
    rc.fillRect(0, gy, Wd, Hd - gy);
    rc.globalCompositeOperation = 'source-over';

    out.setTransform(1, 0, 0, 1, 0, 0);
    out.globalCompositeOperation = 'source-over';
    out.globalAlpha = 1;
    out.clearRect(0, 0, Wd, Hd);
    out.drawImage(scene, 0, 0);
    out.drawImage(refl, 0, 0);
    // the water dissolves into the page at the sides and the bottom
    out.globalCompositeOperation = 'destination-out';
    out.fillStyle = fadeDown;
    out.fillRect(0, gy, Wd, Hd - gy);
    out.fillStyle = fadeSide;
    out.fillRect(0, gy + 1, Wd, Hd - gy);
    out.globalCompositeOperation = 'source-over';
  }
  let fadeDown: CanvasGradient | string = 'transparent';
  let fadeSide: CanvasGradient | string = 'transparent';

  /* ---------- size ---------- */
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    if (!W) return;
    k = (W / 1000) * dpr;
    const Wd = Math.round(W * dpr);
    const Hd = Math.round(((W * VH) / 1000) * dpr);
    for (const cv of [canvas, scene, back, front, refl]) {
      cv.width = Wd;
      cv.height = Hd;
    }
    const gy = (GROUND - VY0) * k;
    const fd = out.createLinearGradient(0, gy, 0, Hd);
    fd.addColorStop(0, 'rgba(0,0,0,0)');
    fd.addColorStop(0.5, 'rgba(0,0,0,0.2)');
    fd.addColorStop(1, 'rgba(0,0,0,1)');
    fadeDown = fd;
    const fs = out.createLinearGradient(0, 0, Wd, 0);
    fs.addColorStop(0, 'rgba(0,0,0,1)');
    fs.addColorStop(0.1, 'rgba(0,0,0,0)');
    fs.addColorStop(0.9, 'rgba(0,0,0,0)');
    fs.addColorStop(1, 'rgba(0,0,0,1)');
    fadeSide = fs;
    for (const id of Object.keys(spr) as BeingId[]) fit(spr[id]);
    fit(crown);
    bake(crown, paintCrown);
    bake(spr.tree, (c) => paintTree(c, 0));
    tree.baked = 0;
    bake(spr.stag, (c) => paintStag(c, stag.a1, stag.a2));
    stag.baked = [stag.a1, stag.a2];
    bake(spr.healer, paintHealer);
    bake(spr.glowcap, paintCaps);
    drawBack();
    if (!running) draw();
  };

  if (reduced) {
    // still and lit: a moment when a ring is passing through everyone
    fastForward(2.6);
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
    { onChange: (on) => (running = on) },
  );
}
