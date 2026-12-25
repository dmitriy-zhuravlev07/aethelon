import { reduced, mulberry32, clamp } from '../core';
import { runeById, type RuneId } from '~/components/world/altessa/runes';
import { TAU, rgba, type C2, type RGB } from './canvas-kit';

/**
 * "Hold": the Will of Altessa is Freedom. The Heart wants everything loose of everything else, and only runes
 * can bind it.
 *
 * In the middle hangs a broken piece of an island: sunlit rock in strata, a wind-bent tree and an old rune-stone
 * on top, roots hanging from the underside and pale violet crystals set in it. Around it runs a ring of runes,
 * a few lines of the old stave that holds the archipelago; three places in the ring are worn away.
 *
 * Left alone, the rock strains, cracks along its seams and the pieces drift upward and apart; the crystals slide
 * out of their sockets and float off, the roots lift like weed in water, dust and grit rise. Press and hold: the
 * runes light one after another round the ring, lines of light run from each rune to the pieces it holds, tighten,
 * and pull every piece back into its place. Let go and it comes apart again.
 *
 * Everything is painted here in code. The rock is painted once into an offscreen canvas and cut into pieces along
 * jagged seams (Voronoi cells with a shared displacement field, so neighbouring pieces fit exactly).
 */

type Pt = [number, number];

/* design space of the stage; everything is drawn in these units and scaled to fit */
const DW = 1000;
const DH = 860;
/* where the island hangs, and the ring of the stave round it */
const O: Pt = [500, 402];
const C: Pt = [500, 430];
const RING = 392; // a true circle: the stave runs round the island evenly
const EDGE = 5; // air kept between the band and the edge of the canvas

const GOLD: RGB = [220, 189, 126];
const GOLD_HI: RGB = [246, 229, 184];
const CRYSTAL: RGB = [194, 180, 234];
const AZURE: RGB = [127, 196, 236];
const BOND: RGB = [255, 238, 204];

const approach = (v: number, to: number, rate: number, dt: number) => to + (v - to) * Math.exp(-rate * dt);
const smooth = (t: number) => t * t * (3 - 2 * t);
/** offset easing for looseness: smooth inside 0..1, linear outside so the spring can overshoot */
const ease = (L: number) => (L <= 0 ? L : L >= 1 ? 1 : smooth(L));
const newCanvas = (w = 1, h = 1) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
};

/* ---------- noise ---------- */
function hash2(i: number, j: number, seed: number) {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return ((h >>> 0) / 4294967295) * 2 - 1;
}
function vn2(x: number, y: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = smooth(x - xi);
  const v = smooth(y - yi);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const vn1 = (x: number, seed: number) => vn2(x, 0.5, seed);

/* ---------- glow sprites ---------- */
/* the hold's glow has its own falloff (a wider hot core than canvas-kit's) and keeps exact colours */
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
    gr.addColorStop(0.12, rgba(c, 1));
    gr.addColorStop(0.32, rgba(c, 0.35));
    gr.addColorStop(0.65, rgba(c, 0.07));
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
   The island, in its own units: (0,0) is its heart, x right, y down.
   ===================================================================== */
const HALF = 214;
const topY = (x: number) =>
  -50 + 6 * Math.sin(x * 0.017 + 1) + 4 * vn1(x * 0.05, 3) + 2 * vn1(x * 0.2, 4) - 12 * Math.exp(-(((x + 60) / 80) ** 2)) + 22 * Math.abs(x / HALF) ** 7;
const bottomY = (x: number) => {
  const u = clamp((x - 10) / 228, -1, 1);
  const body = (1 - Math.abs(u) ** 1.7) ** 0.85;
  return -40 + 220 * body + 10 * vn1(x * 0.045, 5) + 4 * vn1(x * 0.16, 6);
};

const TOP: Pt[] = [];
for (let x = -HALF; x <= HALF; x += 6) TOP.push([x, topY(x)]);
const BOTTOM: Pt[] = [];
for (let x = HALF; x >= -HALF; x -= 5) BOTTOM.push([x, bottomY(x)]);
/* the silhouette: the top left to right, a short broken cliff on the right, the underside back */
const SIL: Pt[] = (() => {
  const a = TOP[TOP.length - 1];
  const b = BOTTOM[0];
  const cliff: Pt[] = [1, 2, 3].map((i) => [a[0] + 2 + vn1(i * 1.7, 8) * 4, a[1] + ((b[1] - a[1]) * i) / 4]);
  return [...TOP, ...cliff, ...BOTTOM];
})();

/* where the rock splits: hand-placed seeds for a good composition */
const SEEDS: Pt[] = [
  [-178, -30],
  [-104, -34],
  [-28, -36],
  [52, -32],
  [128, -30],
  [192, -22],
  [-130, 22],
  [-40, 30],
  [52, 26],
  [140, 18],
  [-62, 86],
  [40, 90],
  [8, 146],
];
const CORE = 7;
/* the painted area: rock, grass, the tree */
const PX0 = -228;
const PY0 = -152;
const PW = 456;
const PH = 350;

function clipHalf(poly: Pt[], m: Pt, n: Pt): Pt[] {
  const out: Pt[] = [];
  const side = (p: Pt) => (p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const sa = side(a);
    const sb = side(b);
    if (sa <= 0) out.push(a);
    if (sa <= 0 !== sb <= 0) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}
/** one shared displacement field: a seam seen from either side gets exactly the same points */
const disp = (p: Pt): Pt => [
  p[0] + 7 * vn2(p[0] * 0.03, p[1] * 0.03, 11) + 2.4 * vn2(p[0] * 0.13, p[1] * 0.13, 12),
  p[1] + 7 * vn2(p[0] * 0.03 + 40, p[1] * 0.03 + 13, 13) + 2.4 * vn2(p[0] * 0.13 + 9, p[1] * 0.13, 14),
];
function jag(poly: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6));
    for (let j = 0; j < k; j++) out.push(disp([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]));
  }
  return out;
}
const CELLS: Pt[][] = SEEDS.map((s, i) => {
  let poly: Pt[] = [
    [PX0 - 30, PY0 - 30],
    [PX0 + PW + 30, PY0 - 30],
    [PX0 + PW + 30, PY0 + PH + 30],
    [PX0 - 30, PY0 + PH + 30],
  ];
  SEEDS.forEach((o, j) => {
    if (j === i) return;
    poly = clipHalf(poly, [(s[0] + o[0]) / 2, (s[1] + o[1]) / 2], [o[0] - s[0], o[1] - s[1]]);
  });
  return jag(poly);
});
const nearestSeed = (p: Pt) => {
  let best = 0;
  let bd = Infinity;
  SEEDS.forEach((s, i) => {
    const d = (s[0] - p[0]) ** 2 + (s[1] - p[1]) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
};

/* crystals set in the underside, pointing out of the rock */
type CrystalDef = { x: number; L: number; w: number; n: number };
const CRYSTAL_DEFS: CrystalDef[] = [
  { x: -150, L: 34, w: 11, n: 2 },
  { x: -104, L: 48, w: 14, n: 3 },
  { x: -60, L: 30, w: 10, n: 1 },
  { x: -14, L: 58, w: 16, n: 3 },
  { x: 32, L: 40, w: 12, n: 2 },
  { x: 76, L: 52, w: 15, n: 2 },
  { x: 120, L: 32, w: 10, n: 1 },
  { x: 164, L: 38, w: 12, n: 2 },
];
const crystalBase = (x: number): { base: Pt; ang: number } => {
  const d = (bottomY(x + 3) - bottomY(x - 3)) / 6;
  const ang = Math.atan2(1, -d);
  return { base: [x, bottomY(x) - 5], ang };
};

/* roots hanging from the underside */
type RootDef = { x: number; len: number; w: number };
const ROOT_DEFS: RootDef[] = [
  { x: -188, len: 46, w: 2.6 },
  { x: -128, len: 84, w: 3.4 },
  { x: -82, len: 118, w: 4 },
  { x: -36, len: 150, w: 4.4 },
  { x: 12, len: 172, w: 5 },
  { x: 56, len: 130, w: 4.2 },
  { x: 98, len: 96, w: 3.6 },
  { x: 144, len: 70, w: 3 },
  { x: 186, len: 40, w: 2.4 },
];

/* the ring: a few lines of the old stave; null is a place worn away */
const SEQ: (RuneId | null)[] = ['aun', 'tal', 'mer', 'dess', null, 'ren', 'tal', 'kor', 'mer', null, 'vey', 'dess', 'aun', 'tal', null, 'ren', 'mer', 'ilu'];
const N = SEQ.length;
const STEP = 0.095; // seconds between runes lighting

/* ---------- painting ---------- */
function polyPath(c: C2, pts: Pt[]) {
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.closePath();
}
function linePath(c: C2, pts: Pt[]) {
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
}
function ellipse(c: C2, x: number, y: number, rx: number, ry: number, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
}

function paintTree(c: C2, bx: number, by: number, rnd: () => number) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const trunk: Pt[] = [
    [bx, by + 3],
    [bx + 2, by - 15],
    [bx + 7, by - 30],
    [bx + 15, by - 44],
    [bx + 25, by - 54],
  ];
  const seg = (a: Pt, b: Pt, w: number, col: string, dx = 0) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(a[0] + dx, a[1]);
    c.lineTo(b[0] + dx, b[1]);
    c.stroke();
  };
  for (let i = 0; i < trunk.length - 1; i++) seg(trunk[i], trunk[i + 1], 6.4 - i * 1.3, '#33241e');
  for (let i = 0; i < trunk.length - 1; i++) seg(trunk[i], trunk[i + 1], (6.4 - i * 1.3) * 0.35, 'rgba(196,146,100,0.55)', -1.2);
  // branches, swept downwind
  const branches: Pt[][] = [
    [trunk[2], [bx - 6, by - 40], [bx - 16, by - 47]],
    [trunk[3], [bx + 28, by - 42], [bx + 40, by - 43]],
    [trunk[3], [bx + 10, by - 58], [bx + 6, by - 70]],
    [trunk[4], [bx + 34, by - 62], [bx + 44, by - 66]],
  ];
  branches.forEach((b) => {
    seg(b[0], b[1], 2.4, '#33241e');
    seg(b[1], b[2], 1.4, '#33241e');
  });
  // the crown: wind-combed clusters, leaning right
  const blobs: [number, number, number][] = [
    [bx - 16, by - 50, 12],
    [bx - 2, by - 64, 15],
    [bx + 18, by - 62, 16],
    [bx + 38, by - 50, 12],
    [bx + 30, by - 72, 11],
    [bx + 6, by - 79, 10],
    [bx + 48, by - 63, 9],
  ];
  // the crown is stamped leaf by leaf, in three passes: shade, body, sunlit upper left
  const pick = (cols: string[]) => cols[(rnd() * cols.length) | 0];
  const stamp = (spread: number, dx: number, dy: number, per: number, cols: string[], size: number, litOnly = false) => {
    blobs.forEach(([x, y, r]) => {
      const n = Math.round(r * per);
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU;
        const d = Math.sqrt(rnd()) * r * spread;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        if (litOnly && ca * 0.6 + sa > -0.15) continue;
        c.fillStyle = pick(cols);
        const s = size * (0.7 + rnd() * 0.7);
        ellipse(c, x + dx + ca * d * 1.1, y + dy + sa * d * 0.78, s * 1.6, s * 0.75, 0.35 + (rnd() - 0.5) * 0.9);
        c.fill();
      }
    });
  };
  stamp(1.05, 2, 3, 9, ['#26301a', '#2f3a1c', '#34401f'], 2.1);
  stamp(0.92, 0, 0, 10, ['#4c5827', '#56622b', '#606c30', '#45501f'], 1.9);
  stamp(0.9, -1, -1, 14, ['#8a9142', '#a3a14e', '#c4b96a', '#7c8a3c'], 1.6, true);
}

function paintStone(c: C2, sx: number, sy: number) {
  c.beginPath();
  c.moveTo(sx - 7, sy + 4);
  c.lineTo(sx - 6.5, sy - 22);
  c.lineTo(sx - 2, sy - 29);
  c.lineTo(sx + 5, sy - 27);
  c.lineTo(sx + 7.5, sy - 18);
  c.lineTo(sx + 8, sy + 4);
  c.closePath();
  const g = c.createLinearGradient(sx - 7, 0, sx + 8, 0);
  g.addColorStop(0, '#b0a08a');
  g.addColorStop(0.45, '#857868');
  g.addColorStop(1, '#4e4542');
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = 'rgba(255,238,206,0.45)';
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(sx - 6.6, sy + 2);
  c.lineTo(sx - 6.5, sy - 22);
  c.lineTo(sx - 2, sy - 29);
  c.stroke();
  // Tal, "hold", cut into it long ago, still faintly lit
  const rune = runeById.tal;
  const k = 0.19;
  const rg = c.createRadialGradient(sx + 0.5, sy - 12, 0, sx + 0.5, sy - 12, 12);
  rg.addColorStop(0, 'rgba(246,229,184,0.35)');
  rg.addColorStop(1, 'rgba(246,229,184,0)');
  c.fillStyle = rg;
  c.fillRect(sx - 12, sy - 24, 25, 25);
  c.save();
  c.translate(sx + 0.5, sy - 12);
  c.scale(k, k);
  c.strokeStyle = 'rgba(250,236,196,0.9)';
  c.lineWidth = 0.9 / k;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke(new Path2D(rune.axis));
  c.stroke(new Path2D(rune.marks));
  c.restore();
}

/** The whole island, painted once at scale k (pixels per island unit). */
function paintIsland(k: number) {
  const cv = newCanvas(PW * k, PH * k);
  const c = cv.getContext('2d')!;
  c.setTransform(k, 0, 0, k, -PX0 * k, -PY0 * k);
  const rnd = mulberry32(31);

  c.save();
  polyPath(c, SIL);
  c.clip();
  // the body: sunlit terracotta on top, cooling to deep shadow at the tip
  const g = c.createLinearGradient(0, -62, 0, 186);
  g.addColorStop(0, '#d29a68');
  g.addColorStop(0.1, '#b77a52');
  g.addColorStop(0.3, '#7d4c3a');
  g.addColorStop(0.55, '#4c3132');
  g.addColorStop(0.8, '#272329');
  g.addColorStop(1, '#171a24');
  c.fillStyle = g;
  c.fillRect(PX0, PY0, PW, PH);
  // the sun from the upper left, the open sky behind on the right
  const side = c.createLinearGradient(-HALF, 0, HALF, 0);
  side.addColorStop(0, 'rgba(255,214,168,0.14)');
  side.addColorStop(0.45, 'rgba(255,214,168,0)');
  side.addColorStop(1, 'rgba(8,16,40,0.34)');
  c.fillStyle = side;
  c.fillRect(PX0, PY0, PW, PH);

  // strata, tilting gently
  for (let s = 0; s < 12; s++) {
    const y0 = -40 + s * 18;
    const line = (dy: number): Pt[] => {
      const pts: Pt[] = [];
      for (let x = -HALF - 4; x <= HALF + 4; x += 8) pts.push([x, y0 + dy + 0.05 * x + 5 * vn1(x * 0.02 + s * 3, 21) + 1.5 * vn1(x * 0.11, 22 + s)]);
      return pts;
    };
    const a = line(0);
    const b = line(7 + (s % 3) * 2);
    c.beginPath();
    a.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    for (let i = b.length - 1; i >= 0; i--) c.lineTo(b[i][0], b[i][1]);
    c.closePath();
    c.fillStyle = s % 2 ? 'rgba(255,205,160,0.06)' : 'rgba(18,8,20,0.09)';
    c.fill();
    linePath(c, a);
    c.strokeStyle = 'rgba(26,14,22,0.26)';
    c.lineWidth = 1.1;
    c.stroke();
    c.save();
    c.translate(0, 1.5);
    linePath(c, a);
    c.strokeStyle = 'rgba(255,215,175,0.1)';
    c.lineWidth = 0.8;
    c.stroke();
    c.restore();
  }
  // the lit faces just under the lip
  for (let x = -HALF; x < HALF; x += 11) {
    const t0 = topY(x);
    const t1 = topY(x + 11);
    c.beginPath();
    c.moveTo(x, t0 + 1);
    c.lineTo(x + 11, t1 + 1);
    c.lineTo(x + 8 + rnd() * 5, t1 + 9 + rnd() * 12);
    c.lineTo(x + 1 + rnd() * 3, t0 + 7 + rnd() * 9);
    c.closePath();
    c.fillStyle = `rgba(255,214,170,${(0.05 + rnd() * 0.09).toFixed(3)})`;
    c.fill();
  }
  // shadow under the lip
  const lip = c.createLinearGradient(0, -36, 0, -8);
  lip.addColorStop(0, 'rgba(20,10,18,0)');
  lip.addColorStop(0.6, 'rgba(20,10,18,0.16)');
  lip.addColorStop(1, 'rgba(20,10,18,0)');
  c.fillStyle = lip;
  c.fillRect(PX0, -36, PW, 28);
  // erosion: streaks running down the underside
  for (let i = 0; i < 170; i++) {
    const x = -HALF + rnd() * HALF * 2;
    const t = topY(x) + 14;
    const b = bottomY(x) - 4;
    if (b <= t) continue;
    const y0 = t + rnd() * (b - t);
    const len = 8 + rnd() * 30;
    c.beginPath();
    c.moveTo(x, y0);
    c.quadraticCurveTo(x + (rnd() - 0.5) * 4, y0 + len * 0.5, x + (rnd() - 0.5) * 3, y0 + len);
    const dark = rnd() < 0.78;
    c.strokeStyle = dark ? `rgba(22,12,22,${(0.14 + rnd() * 0.18).toFixed(3)})` : `rgba(255,210,170,${(0.04 + rnd() * 0.05).toFixed(3)})`;
    c.lineWidth = 0.6 + rnd() * 1.3;
    c.stroke();
  }
  // grain
  for (let i = 0; i < 3200; i++) {
    const x = PX0 + rnd() * PW;
    const y = -64 + rnd() * 252;
    const light = rnd() < 0.45;
    c.fillStyle = light ? `rgba(255,224,190,${(0.04 + rnd() * 0.1).toFixed(3)})` : `rgba(10,6,14,${(0.06 + rnd() * 0.14).toFixed(3)})`;
    const r = 0.35 + rnd() * 0.8;
    c.fillRect(x, y, r, r);
  }
  // pale violet light from the crystals on the rock round them, and their sockets
  c.globalCompositeOperation = 'lighter';
  CRYSTAL_DEFS.forEach((d) => {
    const { base } = crystalBase(d.x);
    const rg = c.createRadialGradient(base[0], base[1], 0, base[0], base[1], d.L * 1.2);
    rg.addColorStop(0, 'rgba(194,180,234,0.2)');
    rg.addColorStop(1, 'rgba(194,180,234,0)');
    c.fillStyle = rg;
    c.fillRect(base[0] - d.L * 1.2, base[1] - d.L * 1.2, d.L * 2.4, d.L * 2.4);
  });
  c.globalCompositeOperation = 'source-over';
  CRYSTAL_DEFS.forEach((d) => {
    const { base, ang } = crystalBase(d.x);
    c.fillStyle = 'rgba(16,9,24,0.85)';
    ellipse(c, base[0] + Math.cos(ang) * 4, base[1] + Math.sin(ang) * 4, 4.5, d.w * 0.62, ang);
    c.fill();
  });
  // rim light: the sun on the top edge, the sky round the underside
  linePath(c, TOP);
  c.strokeStyle = 'rgba(255,232,192,0.6)';
  c.lineWidth = 2.6;
  c.stroke();
  linePath(c, BOTTOM);
  c.strokeStyle = 'rgba(127,196,236,0.2)';
  c.lineWidth = 3;
  c.stroke();
  c.restore();

  // turf along the top, then blades combed by the wind
  c.save();
  c.translate(0, 2.2);
  linePath(c, TOP);
  c.strokeStyle = '#55602f';
  c.lineWidth = 6;
  c.lineCap = 'round';
  c.stroke();
  c.restore();
  const blades = ['#7d8a43', '#a3a257', '#c9b86c', '#5f6d36', '#8f9a4a', '#b2aa5c'];
  c.lineCap = 'round';
  for (let x = -HALF + 8; x <= HALF - 8; x += 1.4) {
    const tuft = 0.55 + 0.45 * vn1(x * 0.04, 30);
    const h = 2 + rnd() * 7 * tuft;
    const lean = 0.3 + rnd() * 0.35;
    const y = topY(x) + 1.5;
    c.strokeStyle = blades[(rnd() * blades.length) | 0];
    c.lineWidth = 0.7 + rnd() * 0.5;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + h * lean * 0.3, y - h * 0.6, x + h * lean, y - h);
    c.stroke();
  }
  // a few boulders and low shrubs
  for (const bx of [-182, 26, 172]) {
    const by = topY(bx) - 2;
    const rg = c.createLinearGradient(bx - 6, by - 6, bx + 6, by + 4);
    rg.addColorStop(0, '#b89a7c');
    rg.addColorStop(1, '#5a4440');
    c.fillStyle = rg;
    ellipse(c, bx, by, 7, 4.6, -0.1);
    c.fill();
  }
  for (const [sx, r] of [
    [-160, 6],
    [-24, 5],
    [70, 7],
    [190, 5],
  ] as Pt[]) {
    const sy = topY(sx) - r * 0.4;
    c.fillStyle = '#3b4722';
    ellipse(c, sx + 1, sy + 1, r * 1.3, r * 0.7);
    c.fill();
    c.fillStyle = '#76803a';
    ellipse(c, sx - r * 0.2, sy - r * 0.2, r, r * 0.55);
    c.fill();
    c.fillStyle = '#b5ad5e';
    ellipse(c, sx - r * 0.45, sy - r * 0.38, r * 0.45, r * 0.25);
    c.fill();
  }
  paintStone(c, 128, topY(128) + 1);
  paintTree(c, -104, topY(-104) + 1, rnd);
  return cv;
}

/** A crystal cluster pointing along +x from its base at (0,0). */
function paintCrystal(d: CrystalDef, k: number, seed: number) {
  const rnd = mulberry32(seed);
  const pad = d.w + d.L * 0.45;
  const box = { x: -6, y: -pad, w: d.L + 12, h: pad * 2 };
  const cv = newCanvas(box.w * k, box.h * k);
  const c = cv.getContext('2d')!;
  c.setTransform(k, 0, 0, k, -box.x * k, -box.y * k);
  const prisms = Array.from({ length: d.n }, (_, i) => {
    const main = i === Math.floor((d.n - 1) / 2);
    return {
      a: (i - (d.n - 1) / 2) * 0.36 + (rnd() - 0.5) * 0.12,
      L: main ? d.L : d.L * (0.5 + rnd() * 0.25),
      w: main ? d.w : d.w * (0.6 + rnd() * 0.25),
      o: (i - (d.n - 1) / 2) * d.w * 0.35,
      main,
    };
  });
  // smaller ones first, the main crystal over them
  prisms.sort((p, q) => Number(p.main) - Number(q.main));
  for (const p of prisms) {
    c.save();
    c.translate(0, p.o);
    c.rotate(p.a);
    const L = p.L;
    const w = p.w / 2;
    const sh = L * 0.74;
    // three faces of a six-sided prism, the tip cut in facets
    const face = (pts: Pt[], c0: string, c1: string) => {
      const g = c.createLinearGradient(0, 0, L, 0);
      g.addColorStop(0, c0);
      g.addColorStop(1, c1);
      c.fillStyle = g;
      polyPath(c, pts);
      c.fill();
    };
    face(
      [
        [0, -w],
        [sh, -w],
        [L, 0],
        [sh * 1.02, -w * 0.2],
        [0, -w * 0.2],
      ],
      '#8a7cc4',
      '#e4dcff',
    );
    face(
      [
        [0, -w * 0.2],
        [sh * 1.02, -w * 0.2],
        [L, 0],
        [sh * 1.02, w * 0.3],
        [0, w * 0.3],
      ],
      '#b9acec',
      '#fbf8ff',
    );
    face(
      [
        [0, w * 0.3],
        [sh * 1.02, w * 0.3],
        [L, 0],
        [sh, w],
        [0, w],
      ],
      '#4f4290',
      '#9c8fd8',
    );
    // inner light and a fracture or two
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(L * 0.12, w * 0.05);
    c.lineTo(L * 0.86, w * 0.02);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.lineWidth = 0.5;
    c.beginPath();
    c.moveTo(L * (0.3 + rnd() * 0.2), -w * 0.9);
    c.lineTo(L * (0.45 + rnd() * 0.2), w * 0.2);
    c.stroke();
    // edges
    polyPath(c, [
      [0, -w],
      [sh, -w],
      [L, 0],
      [sh, w],
      [0, w],
    ]);
    c.strokeStyle = 'rgba(244,240,255,0.6)';
    c.lineWidth = 0.7;
    c.stroke();
    c.restore();
  }
  return { cv, box };
}

/* =====================================================================
   The block
   ===================================================================== */
export function initHold(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('[data-hold-stage]');
  const canvas = stage?.querySelector('canvas');
  if (!stage || !canvas) return;
  const ctx = canvas.getContext('2d')!;
  const motion = !reduced;

  let W = 0;
  let S = 1; // css px per design unit
  let dpr = 1;
  let bakedK = 0;
  let T = 0;

  /* ---------- the ring ---------- */
  type Slot = { id: RuneId | null; a: number; x: number; y: number; nx: number; ny: number; phi: number; on: number; lit: number };
  let R = RING;
  const slots: Slot[] = SEQ.map((id, k) => {
    const a = -Math.PI / 2 + (k * TAU) / N;
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    return { id, a, x: C[0] + R * nx, y: C[1] + R * ny, nx, ny, phi: Math.atan2(ny, nx) + Math.PI / 2, on: k * STEP, lit: 0 };
  });
  const realSlots = slots.map((s, i) => (s.id ? i : -1)).filter((i) => i >= 0);
  const paths = new Map<RuneId, { axis: Path2D; marks: Path2D }>();
  for (const s of slots) if (s.id && !paths.has(s.id)) paths.set(s.id, { axis: new Path2D(runeById[s.id].axis), marks: new Path2D(runeById[s.id].marks) });
  let sc = 0.42; // rune scale in the ring
  const bandHalf = () => 44 * sc + 7;
  const paramAngle = (x: number, y: number) => Math.atan2(y - C[1], x - C[0]);
  const angDiff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const nearestSlot = (x: number, y: number) => {
    const a = paramAngle(x, y);
    let best = realSlots[0];
    for (const i of realSlots) if (angDiff(slots[i].a, a) < angDiff(slots[best].a, a)) best = i;
    return best;
  };

  /* ---------- pieces, crystals, roots ---------- */
  const rnd = mulberry32(77);
  type Item = { L: number; v: number; delay: number; dur: number; slot: number; peak: number; broke: boolean };
  const mkItem = (delay: number, dur: number, x: number, y: number): Item => ({ L: 0, v: 0, delay, dur, slot: nearestSlot(x, y), peak: 0, broke: false });

  type Piece = {
    seed: Pt;
    poly: Pt[];
    bx: number;
    by: number;
    bw: number;
    bh: number;
    spr: HTMLCanvasElement | null;
    shadow: HTMLCanvasElement | null;
    tx: number;
    ty: number;
    tr: number;
    w: number;
    ph: number;
    it: Item;
    // live transform
    x: number;
    y: number;
    r: number;
    e: number;
  };
  const pieces: Piece[] = SEEDS.map((seed, i) => {
    const poly = CELLS[i];
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const p of poly) {
      x0 = Math.min(x0, p[0]);
      y0 = Math.min(y0, p[1]);
      x1 = Math.max(x1, p[0]);
      y1 = Math.max(y1, p[1]);
    }
    x0 = Math.max(x0, PX0);
    y0 = Math.max(y0, PY0);
    x1 = Math.min(x1, PX0 + PW);
    y1 = Math.min(y1, PY0 + PH);
    const core = i === CORE;
    const dx = seed[0] - 10;
    const dy = seed[1] - 50;
    const dl = Math.hypot(dx, dy) || 1;
    const out = core ? 0 : 28 + rnd() * 90;
    const up = core ? 42 : 55 + rnd() * 85 + Math.max(0, -seed[1]) * 0.4;
    const sign = Math.sign(dx) || 1;
    return {
      seed,
      poly,
      bx: x0,
      by: y0,
      bw: x1 - x0,
      bh: y1 - y0,
      spr: null,
      shadow: null,
      tx: (dx / dl) * out,
      ty: (dy / dl) * out - up,
      tr: core ? 0.03 : sign * (0.08 + rnd() * 0.42) * (rnd() < 0.2 ? -1 : 1),
      w: 0.5 + rnd() * 0.5,
      ph: rnd() * TAU,
      it: mkItem(core ? 2.4 : 0.5 + rnd() * 1.8, 5 + rnd() * 3.5, O[0] + seed[0], O[1] + seed[1]),
      x: O[0] + seed[0],
      y: O[1] + seed[1],
      r: 0,
      e: 0,
    };
  });
  // lower pieces first, so pieces that rise are drawn over them
  const order = pieces.map((_, i) => i).sort((a, b) => pieces[b].seed[1] - pieces[a].seed[1]);

  const pieceWorld = (p: Piece, q: Pt): Pt => {
    const qx = q[0] - p.seed[0];
    const qy = q[1] - p.seed[1];
    const cs = Math.cos(p.r);
    const sn = Math.sin(p.r);
    return [p.x + qx * cs - qy * sn, p.y + qx * sn + qy * cs];
  };

  type Crystal = {
    d: CrystalDef;
    base: Pt;
    ang: number;
    piece: number;
    spr: { cv: HTMLCanvasElement; box: { x: number; y: number; w: number; h: number } } | null;
    out: number;
    up: number;
    side: number;
    spin: number;
    ph: number;
    it: Item;
    x: number;
    y: number;
    r: number;
    e: number;
  };
  const crystals: Crystal[] = CRYSTAL_DEFS.map((d) => {
    const { base, ang } = crystalBase(d.x);
    const sign = Math.sign(d.x - 10) || 1;
    return {
      d,
      base,
      ang,
      piece: nearestSeed([base[0], base[1] - 8]),
      spr: null,
      out: 26 + rnd() * 20,
      up: 150 + rnd() * 110,
      side: sign * (50 + rnd() * 90) + (rnd() - 0.5) * 30,
      spin: (rnd() - 0.5) * 1.6 + sign * 0.4,
      ph: rnd() * TAU,
      it: mkItem(0.1 + rnd() * 1.1, 4.5 + rnd() * 3, O[0] + base[0], O[1] + base[1] + d.L * 0.5),
      x: 0,
      y: 0,
      r: ang,
      e: 0,
    };
  });

  type Root = { d: RootDef; base: Pt; piece: number; lean: number; bend: number; side: number; ph: number; F: number; lets: { s: number; a: number; l: number }[] };
  const roots: Root[] = ROOT_DEFS.map((d) => {
    const base: Pt = [d.x, bottomY(d.x) - 5];
    const side = Math.sign(d.x - 10) || (rnd() < 0.5 ? -1 : 1);
    return {
      d,
      base,
      piece: nearestSeed([base[0], base[1] - 10]),
      lean: side * 0.32 * Math.min(1, Math.abs(d.x - 10) / 180),
      bend: (rnd() - 0.5) * 0.5,
      side,
      ph: rnd() * TAU,
      F: 0,
      lets: [
        { s: 0.3 + rnd() * 0.1, a: (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.4), l: 0.16 + rnd() * 0.1 },
        { s: 0.55 + rnd() * 0.15, a: (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.4), l: 0.12 + rnd() * 0.08 },
      ],
    };
  });

  const items: Item[] = [...pieces.map((p) => p.it), ...crystals.map((c) => c.it)];

  /* ---------- bonds: lines of light from a rune to what it holds ---------- */
  type Bond = { slot: number; kind: 'p' | 'c'; idx: number; tau: number; pull: number; sgn: number; ph: number };
  const bonds: Bond[] = [];
  const addBond = (slot: number, kind: 'p' | 'c', idx: number) => {
    if (bonds.some((b) => b.slot === slot && b.kind === kind && b.idx === idx)) return;
    bonds.push({ slot, kind, idx, tau: 0, pull: 1, sgn: rnd() < 0.5 ? -1 : 1, ph: rnd() });
  };
  pieces.forEach((p, i) => addBond(p.it.slot, 'p', i));
  crystals.forEach((c, i) => addBond(c.it.slot, 'c', i));
  const homes: { kind: 'p' | 'c'; idx: number; a: number }[] = [
    ...pieces.map((p, i) => ({ kind: 'p' as const, idx: i, a: paramAngle(O[0] + p.seed[0], O[1] + p.seed[1]) })),
    ...crystals.map((c, i) => ({ kind: 'c' as const, idx: i, a: paramAngle(O[0] + c.base[0], O[1] + c.base[1] + c.d.L * 0.5) })),
  ];
  for (const si of realSlots) {
    const near = [...homes].sort((h, g) => angDiff(h.a, slots[si].a) - angDiff(g.a, slots[si].a));
    addBond(si, near[0].kind, near[0].idx);
  }

  /* ---------- dust, grit, motes, flashes ---------- */
  type Mote = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; kind: 0 | 1 | 2; rot: number; vr: number };
  const motes: Mote[] = [];
  type Flash = { x: number; y: number; t: number; c: RGB; r: number };
  const flashes: Flash[] = [];
  const emit = (x: number, y: number, kind: 0 | 1 | 2, burst = false) => {
    if (motes.length > 180) return;
    motes.push({
      x,
      y,
      vx: 3 + Math.random() * 10 + (burst ? (Math.random() - 0.5) * 30 : 0),
      vy: -(8 + Math.random() * 20) - (burst ? Math.random() * 16 : 0),
      life: 0,
      max: 3 + Math.random() * 3.5,
      r: kind === 1 ? 1.6 + Math.random() * 2.6 : kind === 2 ? 1 + Math.random() * 1.4 : 0.6 + Math.random() * 1.3,
      kind,
      rot: Math.random() * TAU,
      vr: (Math.random() - 0.5) * 2,
    });
  };

  /* ---------- state ---------- */
  let holding = false;
  let heldT = 0;
  let freeT = -0.9; // a moment whole before it starts to give
  let touched = false;
  let looseAvg = 0;
  let affordance = 0;

  /* ---------- baking ---------- */
  let ringCv: HTMLCanvasElement | null = null;
  const bake = () => {
    const k = S * dpr;
    bakedK = k;
    const paint = paintIsland(k);
    for (const p of pieces) {
      const spr = newCanvas(p.bw * k + 2, p.bh * k + 2);
      const c = spr.getContext('2d')!;
      c.setTransform(k, 0, 0, k, -p.bx * k, -p.by * k);
      polyPath(c, p.poly);
      c.clip();
      c.drawImage(paint, PX0, PY0, PW, PH);
      // the seam: a lit broken edge and a dark crack, only where there is rock
      c.globalCompositeOperation = 'source-atop';
      polyPath(c, p.poly);
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(255,214,170,0.07)';
      c.lineWidth = 4.5;
      c.stroke();
      c.strokeStyle = 'rgba(20,11,18,0.38)';
      c.lineWidth = 1.7;
      c.stroke();
      p.spr = spr;
      const sh = newCanvas(spr.width, spr.height);
      const s2 = sh.getContext('2d')!;
      s2.drawImage(spr, 0, 0);
      s2.globalCompositeOperation = 'source-in';
      s2.fillStyle = '#140d18';
      s2.fillRect(0, 0, sh.width, sh.height);
      p.shadow = sh;
    }
    crystals.forEach((c, i) => (c.spr = paintCrystal(c.d, k, 100 + i)));
    bakeRing(k);
  };

  const drawRune = (c: C2, s: Slot, stroke: string, lw: number) => {
    const ps = paths.get(s.id!)!;
    c.save();
    c.translate(s.x, s.y);
    c.rotate(s.phi);
    c.scale(sc, sc);
    c.strokeStyle = stroke;
    c.lineWidth = lw / sc;
    c.stroke(ps.axis);
    c.stroke(ps.marks);
    c.restore();
  };
  const bakeRing = (k: number) => {
    ringCv = newCanvas(DW * k, DH * k);
    const c = ringCv.getContext('2d')!;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const px = 1 / S;
    const h = Math.PI / N;
    const bh = bandHalf();
    // the band: two thin lines, broken where the stave has worn away
    c.strokeStyle = rgba(GOLD, 0.3);
    c.lineWidth = px;
    slots.forEach((s) => {
      const arcs: [number, number][] = s.id
        ? [[s.a - h, s.a + h]]
        : [
            [s.a - h, s.a - h * 0.62],
            [s.a + h * 0.74, s.a + h],
          ];
      for (const [a0, a1] of arcs)
        for (const d of [-bh, bh]) {
          c.beginPath();
          c.ellipse(C[0], C[1], R + d, R + d, 0, a0, a1);
          c.stroke();
        }
      // a small lozenge between places
      const am = s.a + h;
      const x = C[0] + R * Math.cos(am);
      const y = C[1] + R * Math.sin(am);
      c.save();
      c.translate(x, y);
      c.rotate(s.phi + h);
      c.beginPath();
      c.moveTo(0, -4);
      c.lineTo(2.2, 0);
      c.lineTo(0, 4);
      c.lineTo(-2.2, 0);
      c.closePath();
      c.fillStyle = rgba(GOLD, 0.4);
      c.fill();
      c.restore();
    });
    // the runes, unlit
    slots.forEach((s) => {
      if (s.id) drawRune(c, s, rgba(GOLD, 0.45), 1.5 * px);
    });
    // worn places: a stub of the axis and a few scratches, nothing to read
    const wr = mulberry32(5);
    slots.forEach((s) => {
      if (s.id) return;
      c.save();
      c.translate(s.x, s.y);
      c.rotate(s.phi);
      c.scale(sc, sc);
      c.strokeStyle = rgba(GOLD, 0.2);
      c.lineWidth = (1.3 * px) / sc;
      c.beginPath();
      c.moveTo(0, -40);
      c.lineTo(0, -14 - wr() * 8);
      c.moveTo(0, 20 + wr() * 6);
      c.lineTo(0, 34);
      for (let i = 0; i < 4; i++) {
        const y = -10 + wr() * 30;
        const x = -14 + wr() * 18;
        c.moveTo(x, y);
        c.lineTo(x + 6 + wr() * 8, y + (wr() - 0.5) * 6);
      }
      c.stroke();
      c.restore();
    });
  };

  /* ---------- simulation ---------- */
  const step = (dt: number) => {
    if (motion) T += dt;
    if (holding) {
      heldT += dt;
      freeT = 0;
    } else {
      freeT += dt;
      heldT = 0;
    }
    // runes light one by one round the ring, and all go out together
    for (const s of slots) {
      if (!s.id) continue;
      const on = holding && (!motion || heldT >= s.on);
      const was = s.lit;
      s.lit = on ? Math.min(1, s.lit + dt * 7) : Math.max(0, s.lit - dt * 2.2);
      if (motion && was < 0.3 && s.lit >= 0.3) flashes.push({ x: s.x, y: s.y, t: 0, c: GOLD_HI, r: 46 * sc + 10 });
    }
    // pieces and crystals: bound ones spring home, free ones drift off
    let sum = 0;
    for (const it of items) {
      if (!motion) {
        it.L = 0;
        continue;
      }
      const bound = holding && slots[it.slot].lit > 0.45;
      if (bound) {
        it.v += (-38 * it.L - 9.5 * it.v) * dt;
        it.L += it.v * dt;
      } else {
        it.v = 0;
        if (freeT > it.delay) it.L = Math.min(1, it.L + dt / it.dur);
      }
      it.peak = Math.max(it.peak, it.L);
      sum += Math.max(0, it.L);
    }
    looseAvg = sum / items.length;
    // where everything is now
    const bobY = motion ? 3 * Math.sin(T * 0.55) : 0;
    pieces.forEach((p) => {
      const L = p.it.L;
      const e = ease(L);
      let ox = p.tx * e;
      let oy = p.ty * e;
      let r = p.tr * e;
      if (motion && e > 0) {
        ox += Math.sin(T * p.w + p.ph) * 3 * e;
        oy += Math.cos(T * p.w * 0.8 + p.ph) * 4 * e;
        r += Math.sin(T * p.w * 0.7 + p.ph) * 0.04 * e;
      }
      // straining before it gives
      if (motion && !holding && L > 0 && L < 0.05) {
        const k = 1 - L / 0.05;
        ox += (Math.random() - 0.5) * 1.4 * k;
        oy += (Math.random() - 0.5) * 1.4 * k;
      }
      p.x = O[0] + p.seed[0] + ox;
      p.y = O[1] + bobY + p.seed[1] + oy;
      p.r = r;
      p.e = e;
      // it breaks off: a puff of dust and grit
      if (!holding && !p.it.broke && L > 0.03) {
        p.it.broke = true;
        for (let i = 0; i < 7; i++) emit(p.x + (Math.random() - 0.5) * 50, p.y + (Math.random() - 0.5) * 30, i < 2 ? 1 : 0, true);
      }
      // it seats: a small flash of gold where it locks
      if (holding && p.it.broke && L < 0.03 && Math.abs(p.it.v) < 1) {
        p.it.broke = false;
        if (p.it.peak > 0.15) flashes.push({ x: p.x, y: p.y, t: 0, c: GOLD_HI, r: 26 });
        p.it.peak = 0;
      }
    });
    crystals.forEach((c) => {
      const p = pieces[c.piece];
      const home = pieceWorld(p, c.base);
      const L = c.it.L;
      const e = ease(L);
      const slide = smooth(clamp(L / 0.3));
      const a0 = c.ang + p.r;
      let x = home[0] + Math.cos(a0) * c.out * slide + c.side * e;
      let y = home[1] + Math.sin(a0) * c.out * slide - c.up * e;
      if (motion && e > 0) {
        x += Math.sin(T * 0.6 + c.ph) * 5 * e;
        y += Math.cos(T * 0.5 + c.ph) * 6 * e;
      }
      c.x = x;
      c.y = y;
      c.r = a0 + c.spin * e + (motion ? Math.sin(T * 0.7 + c.ph) * 0.08 * e : 0);
      c.e = e;
      if (!holding && !c.it.broke && L > 0.03) {
        c.it.broke = true;
        for (let i = 0; i < 4; i++) emit(x, y, 2, true);
      }
      if (holding && c.it.broke && L < 0.03 && Math.abs(c.it.v) < 1) {
        c.it.broke = false;
        if (c.it.peak > 0.15) flashes.push({ x: home[0], y: home[1], t: 0, c: CRYSTAL, r: 30 });
        c.it.peak = 0;
      }
    });
    roots.forEach((r) => (r.F = motion ? approach(r.F, ease(pieces[r.piece].it.L), holding ? 4 : 1.2, dt) : 0));
    // bonds tighten once their rune is lit
    // bonds tighten once their rune is lit, burn bright while they pull, and settle to a quiet line once it holds
    for (const b of bonds) {
      b.tau = approach(b.tau, holding && slots[b.slot].lit > 0.6 ? 1 : 0, holding ? 5 : 8, dt);
      const it = b.kind === 'p' ? pieces[b.idx].it : crystals[b.idx].it;
      b.pull = motion ? approach(b.pull, Math.abs(it.L) > 0.04 || !holding ? 1 : 0.42, 2.5, dt) : 0.7;
    }
    if (!motion) return;
    // shed dust while it is loose; draw it back in while held
    if (!holding) {
      let n = dt * 30 * looseAvg;
      while (n > 0) {
        if (Math.random() < n) {
          if (Math.random() < 0.18) {
            const c = crystals[(Math.random() * crystals.length) | 0];
            if (c.e > 0.05) emit(c.x, c.y, 2);
          } else {
            const p = pieces[(Math.random() * pieces.length) | 0];
            if (p.e > 0.05) emit(p.x + (Math.random() - 0.5) * 60, p.y + (Math.random() - 0.5) * 40, Math.random() < 0.22 ? 1 : 0);
          }
        }
        n -= 1;
      }
    }
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      m.life += dt * (holding ? 2.2 : 1);
      if (holding) {
        m.vx += (O[0] - m.x) * dt * 0.9;
        m.vy += (O[1] - m.y) * dt * 0.9;
      } else {
        m.vy -= dt * 4;
      }
      m.vx *= Math.exp(-dt * (holding ? 2 : 0.4));
      m.vy *= Math.exp(-dt * (holding ? 2 : 0.4));
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.rot += m.vr * dt;
      if (m.life > m.max) motes.splice(i, 1);
    }
    for (let i = flashes.length - 1; i >= 0; i--) {
      flashes[i].t += dt;
      if (flashes[i].t > 0.7) flashes.splice(i, 1);
    }
    affordance = approach(affordance, !touched && looseAvg > 0.25 ? 1 : 0, 2, dt);
  };

  /* ---------- drawing ---------- */
  const drawRoot = (c: C2, r: Root) => {
    const p = pieces[r.piece];
    const b = pieceWorld(p, r.base);
    const NSEG = 14;
    const seg = r.d.len / NSEG;
    const pts: Pt[] = [b];
    const angs: number[] = [];
    let x = b[0];
    let y = b[1];
    for (let j = 1; j <= NSEG; j++) {
      const s = j / NSEG;
      const th = Math.PI / 2 - r.lean * (1 - 0.5 * s) + r.bend * s;
      const tf = Math.PI / 2 - r.side * Math.PI * 0.92 * smooth(s);
      const sway = motion ? Math.sin(T * 0.9 + r.ph + s * 3.2) * (0.05 + 0.16 * r.F) * s : 0;
      const a = th + (tf - th) * r.F + sway + p.r;
      angs.push(a);
      x += Math.cos(a) * seg;
      y += Math.sin(a) * seg;
      pts.push([x, y]);
    }
    c.lineCap = 'round';
    const stroke = (col: string, wk: number, dx: number, dy: number) => {
      c.strokeStyle = col;
      for (let j = 0; j < NSEG; j++) {
        c.lineWidth = Math.max(0.35, r.d.w * 1.5 * (1 - (j / NSEG) * 0.85) * wk);
        c.beginPath();
        c.moveTo(pts[j][0] + dx, pts[j][1] + dy);
        c.lineTo(pts[j + 1][0] + dx, pts[j + 1][1] + dy);
        c.stroke();
      }
    };
    stroke('#3a2924', 1, 0, 0);
    stroke('rgba(196,142,104,0.6)', 0.36, -0.5, -0.3);
    // rootlets
    c.strokeStyle = '#3a2924';
    for (const l of r.lets) {
      const j = Math.round(l.s * NSEG);
      let lx = pts[j][0];
      let ly = pts[j][1];
      const len = r.d.len * l.l;
      c.beginPath();
      c.moveTo(lx, ly);
      for (let i = 1; i <= 4; i++) {
        const a = angs[Math.min(NSEG - 1, j)] + l.a * (1 - i * 0.12);
        lx += (Math.cos(a) * len) / 4;
        ly += (Math.sin(a) * len) / 4;
        c.lineTo(lx, ly);
      }
      c.lineWidth = Math.max(0.35, r.d.w * 0.45);
      c.stroke();
    }
  };

  const bondPoint = (b: Bond): Pt => {
    if (b.kind === 'p') {
      const p = pieces[b.idx];
      return [p.x, p.y];
    }
    const c = crystals[b.idx];
    return [c.x + Math.cos(c.r) * c.d.L * 0.45, c.y + Math.sin(c.r) * c.d.L * 0.45];
  };

  const draw = () => {
    if (!W || !ringCv) return;
    const c = ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    const k = S * dpr;
    c.setTransform(k, 0, 0, k, 0, 0);
    const px = 1 / S;

    // the air round the island: open sky behind it, crystal light under it
    glow(c, O[0], O[1] + 10, 360, AZURE, 0.11, false);
    glow(c, O[0], O[1] + 130, 210, CRYSTAL, 0.05 + 0.05 * (1 - looseAvg), false);
    glow(c, O[0] + 20, O[1] + 250, 260, [241, 236, 226], 0.035, false);

    // the ring, and the runes that are lit
    c.drawImage(ringCv, 0, 0, DW, DH);
    const h = Math.PI / N;
    const bh = bandHalf();
    const allLit = realSlots.every((i) => slots[i].lit > 0.95);
    const wave = holding && allLit && motion ? ((heldT - 1.9) * 7) % (N + 8) : -99;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (let i = 0; i < N; i++) {
      const s = slots[i];
      if (!s.id || s.lit <= 0.01) continue;
      const pulse = wave > -50 ? Math.max(0, 1 - Math.abs(wave - i) / 1.6) * 0.5 : 0;
      const a = Math.min(1, s.lit + pulse * s.lit);
      c.strokeStyle = rgba(GOLD_HI, a * 0.7);
      c.lineWidth = 1.3 * px;
      for (const d of [-bh, bh]) {
        c.beginPath();
        c.ellipse(C[0], C[1], R + d, R + d, 0, s.a - h, s.a + h);
        c.stroke();
      }
      glow(c, s.x, s.y, 44 * sc + 14, GOLD, a * 0.45, false);
      drawRune(c, s, rgba(GOLD_HI, a * 0.28), 5 * px);
      drawRune(c, s, rgba(GOLD_HI, a), 1.8 * px);
    }
    c.restore();

    // grit behind the island
    for (const m of motes) {
      if (m.kind !== 1) continue;
      const a = Math.min(1, m.life * 3, (m.max - m.life) * 1.5);
      if (a <= 0) continue;
      c.save();
      c.translate(m.x, m.y);
      c.rotate(m.rot);
      c.globalAlpha = a;
      c.fillStyle = '#6a4636';
      c.beginPath();
      c.moveTo(-m.r, -m.r * 0.4);
      c.lineTo(m.r * 0.5, -m.r * 0.8);
      c.lineTo(m.r, m.r * 0.5);
      c.lineTo(-m.r * 0.3, m.r * 0.7);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(255,214,170,0.5)';
      c.fillRect(-m.r * 0.6, -m.r * 0.5, m.r * 0.9, m.r * 0.25);
      c.restore();
    }
    c.globalAlpha = 1;

    // roots, then crystals, both behind the rock they grow from
    roots.forEach((r) => drawRoot(c, r));
    for (const cr of crystals) {
      if (!cr.spr) continue;
      c.save();
      c.translate(cr.x, cr.y);
      c.rotate(cr.r);
      const { cv, box } = cr.spr;
      c.drawImage(cv, box.x, box.y, box.w, box.h);
      c.restore();
    }
    for (const cr of crystals) {
      const mx = cr.x + Math.cos(cr.r) * cr.d.L * 0.55;
      const my = cr.y + Math.sin(cr.r) * cr.d.L * 0.55;
      const breathe = motion ? 0.06 * Math.sin(T * 1.3 + cr.ph) : 0;
      glow(c, mx, my, cr.d.L * 1.15, CRYSTAL, 0.26 + 0.22 * cr.e + breathe, false);
    }

    // the rock
    for (const i of order) {
      const p = pieces[i];
      if (!p.spr || !p.shadow) continue;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.r);
      const ox = p.bx - p.seed[0];
      const oy = p.by - p.seed[1];
      const bw = p.spr.width / bakedK;
      const bhh = p.spr.height / bakedK;
      if (p.e > 0.005) {
        c.globalAlpha = Math.min(1, p.e * 6) * 0.85;
        c.drawImage(p.shadow, ox + 2, oy + 6, bw, bhh);
        c.globalAlpha = 1;
      }
      c.drawImage(p.spr, ox, oy, bw, bhh);
      c.restore();
    }

    // bonds: from the inner edge of the band to what each rune holds
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    const knots = new Map<string, number>();
    for (const b of bonds) {
      const s = slots[b.slot];
      const lit = s.lit;
      if (lit <= 0.02) continue;
      const a = lit * (0.3 + 0.7 * b.tau) * b.pull;
      const sx = s.x - s.nx * bh;
      const sy = s.y - s.ny * bh;
      const [ex, ey] = bondPoint(b);
      const dx = ex - sx;
      const dy = ey - sy;
      const len = Math.hypot(dx, dy) || 1;
      // slack and wavering until it tightens
      const slack = (1 - b.tau) * len * 0.2 * b.sgn * (motion ? 0.8 + 0.2 * Math.sin(T * 3 + b.ph * 6) : 1);
      const cx = (sx + ex) / 2 + (-dy / len) * slack;
      const cy = (sy + ey) / 2 + (dx / len) * slack;
      // it draws itself in from the rune as the rune lights
      const reach = clamp(lit * 1.25);
      const qx = (t: number) => (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * cx + t * t * ex;
      const qy = (t: number) => (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * cy + t * t * ey;
      c.beginPath();
      c.moveTo(sx, sy);
      const segs = 14;
      for (let j = 1; j <= segs; j++) {
        const t = (j / segs) * reach;
        c.lineTo(qx(t), qy(t));
      }
      c.strokeStyle = rgba(BOND, a * 0.14);
      c.lineWidth = 4 * px;
      c.stroke();
      c.strokeStyle = rgba(BOND, a * 0.75);
      c.lineWidth = 1 * px;
      c.stroke();
      // light running inward along a taut bond
      if (motion && b.tau > 0.7) {
        const t = (T * 0.45 + b.ph) % 1;
        glow(c, qx(t), qy(t), 7, BOND, (b.tau - 0.7) * 2 * lit * Math.sin(t * Math.PI));
      }
      if (reach >= 1) {
        const key = b.kind + b.idx;
        knots.set(key, Math.max(knots.get(key) ?? 0, a));
      }
    }
    for (const [key, a] of knots) {
      const b = bonds.find((x) => x.kind + x.idx === key)!;
      const [x, y] = bondPoint(b);
      glow(c, x, y, 9, BOND, a * 0.9);
    }
    c.restore();

    // dust and crystal motes in front
    c.save();
    for (const m of motes) {
      if (m.kind === 1) continue;
      const a = Math.min(1, m.life * 3, (m.max - m.life) * 1.5);
      if (a <= 0) continue;
      if (m.kind === 2) glow(c, m.x, m.y, m.r * 4, CRYSTAL, a * 0.7);
      else {
        c.globalAlpha = a * 0.75;
        c.fillStyle = '#ffe9cc';
        c.beginPath();
        c.arc(m.x, m.y, m.r, 0, TAU);
        c.fill();
      }
    }
    c.restore();
    c.globalAlpha = 1;

    for (const f of flashes) {
      const t = f.t / 0.7;
      glow(c, f.x, f.y, f.r * (0.6 + t * 0.8), f.c, (1 - t) * 0.8);
    }

    // until the reader reaches for it: a slow pulse where to press
    if (affordance > 0.01 && motion) {
      c.save();
      c.strokeStyle = rgba(GOLD_HI, 1);
      for (let i = 0; i < 3; i++) {
        const t = (T * 0.5 + i / 3) % 1;
        c.globalAlpha = affordance * (1 - t) * 0.5;
        c.lineWidth = 1.2 * px;
        c.beginPath();
        c.arc(O[0], O[1] + 20, 14 + t * 60, 0, TAU);
        c.stroke();
      }
      c.globalAlpha = affordance * 0.9;
      glow(c, O[0], O[1] + 20, 10, GOLD_HI, affordance * 0.8);
      c.restore();
    }
  };

  /* ---------- the loop: only while on screen; with reduced motion, only while a fade is under way ---------- */
  let visible = false;
  let raf = 0;
  let last = 0;
  const settling = () => slots.some((s) => s.id && s.lit > 0 && s.lit < 1) || bonds.some((b) => Math.abs(b.tau - (holding ? 1 : 0)) > 0.01) || (!holding && slots.some((s) => s.lit > 0));
  const shouldRun = () => visible && W > 0 && (motion || settling());
  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    step(dt);
    draw();
    if (shouldRun()) raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    if (raf || !shouldRun()) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  /* ---------- input: press and hold anywhere on the stage, or hold Space / Enter ---------- */
  const press = () => {
    if (holding) return;
    holding = true;
    touched = true;
    stage.setAttribute('aria-pressed', 'true');
    kick();
  };
  const release = () => {
    clearTimeout(touchTimer);
    if (!holding) return;
    holding = false;
    stage.setAttribute('aria-pressed', 'false');
    kick();
  };
  let touchTimer = 0;
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer is already gone */
    }
    // a finger may be starting a scroll: wait a moment before taking hold
    if (e.pointerType === 'touch') touchTimer = window.setTimeout(press, 90);
    else press();
  });
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('lostpointercapture', release);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  stage.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (!e.repeat) press();
  });
  stage.addEventListener('keyup', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    release();
  });
  stage.addEventListener('blur', release);

  /* ---------- size ---------- */
  let bakeT = 0;
  const size = () => {
    const w = canvas.clientWidth;
    if (!w) return;
    W = w;
    S = W / DW;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(W * (DH / DW) * dpr);
    // runes stay legible on a phone
    sc = Math.max(0.42, 22 / (88 * S));
    // larger runes make a wider band: the ring draws in a little, so its outer line stays inside the canvas
    R = Math.min(RING, DH / 2 - EDGE - bandHalf());
    for (const s of slots) {
      s.x = C[0] + R * s.nx;
      s.y = C[1] + R * s.ny;
    }
    // the painted pieces are drawn in design units, so the old ones serve while a window is being dragged;
    // they are painted again once the size has settled
    clearTimeout(bakeT);
    if (!bakedK) bake();
    else if (Math.abs(S * dpr - bakedK) > 0.001)
      bakeT = window.setTimeout(() => {
        bake();
        draw();
      }, 140);
    step(0);
    draw();
    kick();
  };
  size();
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver((en) => {
    // a quick pass may bring several entries at once: the last one is the present state
    const e = en[en.length - 1];
    visible = e.isIntersecting;
    if (visible) kick();
  }).observe(stage);
}
