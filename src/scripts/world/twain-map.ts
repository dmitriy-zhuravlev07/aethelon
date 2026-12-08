import { gsap, reduced, whenVisible, getLenis } from '../core';
import { mulberry32 } from '../rand';
import { FEATURE_SPOTS, ISLES, LAKE, MAP_H, MAP_W, MARSH, PLACE_SPOTS, REGION_ORDER, REGION_SPOTS, RIVERS, ROADS, type CardDir, type PlaceKind } from '~/components/world/twain/kingdom-places';
import type { PlaceId, RegionId } from '~/i18n/twain/map.en';

/**
 * The map of Calvere, a great chart laid across the page. Terrain comes from seeded noise shaped by hand
 * (the coast, the moor of the Hush, the hills of the Vos March, the two rivers, the marsh at the Mere's mouth),
 * so it is the same on every visit. Regions are a warped Voronoi; their borders are dotted.
 * The camera flies from the whole kingdom into one region: the overview is baked once per size, each region
 * gets its own sharper bake on arrival, and the two crossfade during the flight. Everything outside the
 * chosen region sinks into the dusk. Names and cartouches are HTML, projected through the same camera.
 */

type Rgb = [number, number, number];
interface Cam {
  x: number;
  y: number;
  z: number;
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgba = (c: Rgb, a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hex = (h: string): Rgb => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const ramp = (stops: [number, Rgb][], t: number): Rgb => {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
  return stops[stops.length - 1][1];
};

/* ---------- palette: dusk, slate and candle ---------- */

const SEA_SHORE = hex('#1c2b3e');
/** open sea is the page itself (--void-0 of the Twain theme): only the shallows near the shore are lit */
const SEA_DEEP = hex('#07080d');
const LAND: [number, Rgb][] = (
  [
    [0, '#1e2530'],
    [0.08, '#232a34'],
    [0.18, '#29303a'],
    [0.3, '#30363f'],
    [0.45, '#3b3f46'],
    [0.7, '#4e5055'],
  ] as [number, string][]
).map(([p, c]) => [p, hex(c)]);
const FOREST = hex('#1a2329');
const MARSH_C = hex('#1f2a2e');
const LAKE_C = hex('#0b1220');
const INK: Rgb = [200, 210, 228];
const WATER: Rgb = [138, 168, 210];
const CANDLE: Rgb = [240, 196, 120];
const GOLD: Rgb = [217, 182, 117];
const SILVER: Rgb = [214, 222, 236];
const GLYPH_FILL = '#131823';

/* ---------- noise ---------- */

function makeNoise(seed: number) {
  const r = mulberry32(seed);
  const perm = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  const p = new Uint8Array(512);
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const g = (h: number, x: number, y: number) => {
    switch (h & 7) {
      case 0:
        return x + y;
      case 1:
        return -x + y;
      case 2:
        return x - y;
      case 3:
        return -x - y;
      case 4:
        return x;
      case 5:
        return -x;
      case 6:
        return y;
      default:
        return -y;
    }
  };
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const n2 = (x: number, y: number) => {
    const X = Math.floor(x);
    const Y = Math.floor(y);
    const xf = x - X;
    const yf = y - Y;
    const xi = X & 255;
    const yi = Y & 255;
    const u = fade(xf);
    const v = fade(yf);
    const aa = p[p[xi] + yi];
    const ab = p[p[xi] + yi + 1];
    const ba = p[p[xi + 1] + yi];
    const bb = p[p[xi + 1] + yi + 1];
    const x1 = g(aa, xf, yf) + (g(ba, xf - 1, yf) - g(aa, xf, yf)) * u;
    const x2 = g(ab, xf, yf - 1) + (g(bb, xf - 1, yf - 1) - g(ab, xf, yf - 1)) * u;
    return (x1 + (x2 - x1) * v) * 0.7;
  };
  const fbm = (x: number, y: number, oct = 4) => {
    let a = 1;
    let f = 1;
    let sum = 0;
    let norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += n2(x * f + i * 17.3, y * f - i * 9.1) * a;
      norm += a;
      a *= 0.5;
      f *= 2.03;
    }
    return sum / norm;
  };
  return { n2, fbm };
}

/* ---------- terrain ---------- */

const GS = 5;
const GW = MAP_W / GS + 1;
const GH = MAP_H / GS + 1;
const NR = REGION_ORDER.length;

interface River {
  pts: [number, number][];
  w: number[];
}
interface Terrain {
  E: Float32Array;
  /** 0 land, 1 sea, 2 lake or marsh pool */
  water: Uint8Array;
  /** index into REGION_ORDER */
  region: Uint8Array;
  /** per region: positive inside, zero on the border */
  G: Float32Array[];
  rivers: River[];
  forest: [number, number, number][];
  tufts: [number, number][];
  vines: [number, number, number][];
  reeds: [number, number][];
  hills: [number, number, number][];
  villages: { x: number; y: number; big: boolean }[];
  roads: [number, number][][];
  tracks: [number, number][][];
  fields: { x: number; y: number; a: number; w: number; h: number; n: number }[];
  borderDots: [number, number][];
  /** map-space paths, stroked under any camera */
  contours: { path: Path2D; strong: boolean }[];
  soundings: Path2D[];
  coast: Path2D;
  coastOuter: Path2D;
  lakeEdge: Path2D;
  outline: Path2D[];
  /** every border between regions, on land */
  borders: Path2D;
  at: (x: number, y: number) => number;
  waterAt: (x: number, y: number) => number;
  regionAt: (x: number, y: number) => number;
}

type Seg = (ax: number, ay: number, bx: number, by: number) => void;

/** marching squares over a grid field: calls back with each segment where it crosses `level` */
function isoSegs(field: Float32Array, level: number, seg: Seg) {
  for (let j = 0; j < GH - 1; j++)
    for (let i = 0; i < GW - 1; i++) {
      const a = field[j * GW + i] - level;
      const b = field[j * GW + i + 1] - level;
      const c = field[(j + 1) * GW + i + 1] - level;
      const d = field[(j + 1) * GW + i] - level;
      const code = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c > 0 ? 2 : 0) | (d > 0 ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const x = i * GS;
      const y = j * GS;
      const tx = x + (a / (a - b)) * GS;
      const ry = y + (b / (b - c)) * GS;
      const bx = x + (d / (d - c)) * GS;
      const ly = y + (a / (a - d)) * GS;
      switch (code) {
        case 1:
        case 14:
          seg(x, ly, bx, y + GS);
          break;
        case 2:
        case 13:
          seg(bx, y + GS, x + GS, ry);
          break;
        case 3:
        case 12:
          seg(x, ly, x + GS, ry);
          break;
        case 4:
        case 11:
          seg(tx, y, x + GS, ry);
          break;
        case 5:
          seg(x, ly, tx, y);
          seg(bx, y + GS, x + GS, ry);
          break;
        case 6:
        case 9:
          seg(tx, y, bx, y + GS);
          break;
        case 7:
        case 8:
          seg(x, ly, tx, y);
          break;
        case 10:
          seg(tx, y, x + GS, ry);
          seg(x, ly, bx, y + GS);
          break;
      }
    }
}
const isoPath = (field: Float32Array, level: number) => {
  const p = new Path2D();
  isoSegs(field, level, (ax, ay, bx, by) => {
    p.moveTo(ax, ay);
    p.lineTo(bx, by);
  });
  return p;
};

/** a smooth line through control points (Catmull-Rom), sampled about every `step` units */
function spline(cp: [number, number][], step = 4): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < cp.length - 1; i++) {
    const p0 = cp[Math.max(0, i - 1)];
    const p1 = cp[i];
    const p2 = cp[i + 1];
    const p3 = cp[Math.min(cp.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(cp[cp.length - 1]);
  return out;
}

function buildTerrain(): Terrain {
  const { n2, fbm } = makeNoise(5303);
  const rnd = mulberry32(911);
  const N = GW * GH;
  const E = new Float32Array(N);

  // the rivers first: the valleys are carved along them, and they meander a little
  const rivers: River[] = RIVERS.map((r) => {
    let P = spline(r.pts, 4);
    P = P.map((p, k) => {
      if (k < 3 || k > P.length - 4) return p;
      const a = P[k - 1];
      const b = P[k + 1];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const off = n2(p[0] / 32, p[1] / 32) * 7 * Math.min(1, k / 10, (P.length - 1 - k) / 10);
      return [p[0] - ((b[1] - a[1]) / l) * off, p[1] + ((b[0] - a[0]) / l) * off];
    });
    const w = P.map((_, k) => r.w * (0.35 + 0.65 * (k / (P.length - 1))));
    return { pts: P, w };
  });
  // distance to the nearest river, stamped around each river point
  const dRiver = new Float32Array(N).fill(1e9);
  const dMere = new Float32Array(N).fill(1e9);
  rivers.forEach((rv, ri) => {
    const main = RIVERS[ri].id === 'mere';
    for (let k = 0; k < rv.pts.length; k += 2) {
      const [px, py] = rv.pts[k];
      const R = main ? 240 : 90;
      const i0 = Math.max(0, Math.floor((px - R) / GS));
      const i1 = Math.min(GW - 1, Math.ceil((px + R) / GS));
      const j0 = Math.max(0, Math.floor((py - R) / GS));
      const j1 = Math.min(GH - 1, Math.ceil((py + R) / GS));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const d = Math.hypot(i * GS - px, j * GS - py);
          const q = j * GW + i;
          if (d < dRiver[q]) dRiver[q] = d;
          if (main && d < dMere[q]) dMere[q] = d;
        }
    }
  });

  const placeList = Object.values(PLACE_SPOTS);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const x = i * GS;
      const y = j * GS;
      const q = j * GW + i;
      // the coast: open sea to the west (further east towards the north), a narrow strip of sea in the south
      const westX = 650 + 70 * fbm(y / 260 + 3, 1.7, 3) + 34 * fbm(y / 70 + 9, 4.1, 2) + Math.max(0, 300 - y) * 0.45;
      // the kingdom is a land of its own: a shore to the north and east as well, not the edge of the sheet
      // the north and east shores are bent by a slow warp, so they wander like a real coast
      const wx = x + 120 * fbm(x / 330 + 2, y / 330 + 5, 3);
      const wy = y + 120 * fbm(x / 330 - 3, y / 330 + 1, 3);
      const northY = 85 + 90 * fbm(wx / 300 + 4, 7.7, 3) + 26 * fbm(wx / 70, 2.2, 2);
      const eastX = 1675 + 130 * fbm(wy / 260 + 6, 3.3, 3) + 30 * fbm(wy / 70, 8.1, 2);
      const southY = 1040 + 60 * fbm(wx / 240, 5.3, 3) + 18 * fbm(wx / 60, 1.1, 2);
      const sides = [(x - westX) / 200, (southY - wy) / 150, (wy - northY) / 170, (eastX - wx) / 170, (1690 - wx + wy) / 260];
      // a soft minimum, so the corners of the land are rounded headlands rather than right angles
      let c = -0.07 * Math.log(sides.reduce((acc, v) => acc + Math.exp(-v / 0.07), 0));
      c += fbm(x / 230, y / 230, 4) * 0.34 + fbm(x / 70, y / 70, 3) * 0.08;
      // a deep bay on the eastern shore and a long point to the north-east
      c -= 0.42 * Math.exp(-(((x - 1735) / 85) ** 2 + ((y - 790) / 60) ** 2));
      c += 0.32 * Math.exp(-(((x - 1700) / 70) ** 2 + ((y - 300) / 46) ** 2));
      // Gannet Head, the last headland
      c += 0.55 * Math.exp(-(((x - 632) / 64) ** 2 + ((y - 560) / 34) ** 2));
      // the harbour bay at the Aube's mouth
      c -= 0.22 * Math.exp(-(((x - 648) / 34) ** 2 + ((y - 716) / 26) ** 2));
      for (const [ix, iy, ir] of ISLES) c += 0.75 * Math.exp(-((Math.hypot(x - ix, y - iy) / ir) ** 2)) * (1 + 0.4 * fbm(x / 22, y / 22, 2));
      // every place stands on land
      for (const p of placeList) {
        if (p.kind === 'isles' || p.kind === 'lake') continue;
        const dp = Math.hypot(x - p.x, y - p.y);
        c += Math.max(0, 0.22 - c) * Math.exp(-((dp / 60) ** 2));
      }
      if (c <= 0) {
        E[q] = c * 0.6;
        continue;
      }
      let e = 0.03 + 0.1 * smooth(0, 0.5, c) + fbm(x / 200 + 3, y / 200, 3) * 0.04 + fbm(x / 55, y / 55, 2) * 0.01;
      // the Hush: a high, rolling moor
      const moor = 1 - smooth(230, 420, y);
      e += moor * (0.15 + 0.08 * fbm(x / 140 + 9, y / 140, 3)) * smooth(0, 0.25, c);
      // the Vos March: ridged hills
      const hv = smooth(1250, 1450, x) * (1 - smooth(780, 960, y));
      e += hv * (0.06 + 0.3 * (1 - Math.abs(n2(x / 110, y / 110))) * (0.55 + 0.45 * fbm(x / 260, y / 260)));
      // Corvel: bluffs along the shore
      e += 0.09 * smooth(0, 0.07, c) * (1 - smooth(0.07, 0.35, c)) * (1 - smooth(820, 980, x));
      // Merenne: slopes for vines either side of the Mere
      const dm = dMere[q];
      e += 0.07 * smooth(20, 70, dm) * (1 - smooth(110, 220, dm)) * smooth(700, 820, y);
      // the valleys
      e -= 0.06 * Math.exp(-((dRiver[q] / 42) ** 2));
      // the marsh at the mouth of the Mere: flat, barely above the sea
      const fm = Math.exp(-((Math.hypot(x - MARSH.x, y - MARSH.y) / MARSH.r) ** 2) * 1.5);
      e = e * (1 - fm) + (0.016 + fbm(x / 50, y / 50, 2) * 0.01) * fm;
      E[q] = Math.max(0.008, e);
    }

  // only water joined to the open sea is sea; hollows inland are filled
  const water = new Uint8Array(N);
  const stack: number[] = [];
  for (let i = 0; i < GW; i++) {
    stack.push(i, (GH - 1) * GW + i);
  }
  for (let j = 0; j < GH; j++) stack.push(j * GW, j * GW + GW - 1);
  while (stack.length) {
    const q = stack.pop()!;
    if (water[q] || E[q] >= 0) continue;
    water[q] = 1;
    const i = q % GW;
    const j = (q / GW) | 0;
    if (i > 0) stack.push(q - 1);
    if (i < GW - 1) stack.push(q + 1);
    if (j > 0) stack.push(q - GW);
    if (j < GH - 1) stack.push(q + GW);
  }
  for (let q = 0; q < N; q++) if (E[q] < 0 && !water[q]) E[q] = 0.01;

  // the Still Lake, and pools among the reeds
  const { fbm: fbm2 } = makeNoise(77);
  const marshW = new Float32Array(N);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const q = j * GW + i;
      if (water[q]) continue;
      const x = i * GS;
      const y = j * GS;
      // a long lake of three basins, lying a little askew
      const lx = x - LAKE.x;
      const ly = y - LAKE.y;
      let l = Infinity;
      for (const [bx, by, br] of [
        [-44, -14, 24],
        [0, 0, 30],
        [40, 16, 22],
        [66, 34, 13],
      ])
        l = Math.min(l, ((lx - bx) ** 2 + (ly - by) ** 2) / (br * br));
      if (l < 1 + 0.5 * fbm2(x / 22, y / 22, 3)) water[q] = 2;
      const fm = Math.exp(-((Math.hypot(x - MARSH.x, y - MARSH.y) / MARSH.r) ** 2) * 1.5);
      marshW[q] = fm;
      if (fm > 0.4 && fbm2(x / 34, y / 34, 3) > 0.16 - (fm - 0.4) * 0.2) water[q] = 2;
    }

  // regions: nearest seed in warped space; G[r] is the margin to the nearest other region
  const seeds = REGION_ORDER.map((id) => REGION_SPOTS[id].seeds);
  const region = new Uint8Array(N);
  const G = REGION_ORDER.map(() => new Float32Array(N));
  const dr = new Float32Array(NR);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const x = i * GS;
      const y = j * GS;
      const q = j * GW + i;
      const wx = x + fbm(x / 240 + 1, y / 240 + 4, 3) * 120 + fbm(x / 70, y / 70, 2) * 14;
      const wy = y + fbm(x / 240 + 8, y / 240 - 2, 3) * 120 + fbm(x / 70 + 5, y / 70, 2) * 14;
      let best = 0;
      for (let r = 0; r < NR; r++) {
        let m = Infinity;
        for (const [sx, sy] of seeds[r]) m = Math.min(m, Math.hypot(wx - sx, wy - sy));
        dr[r] = m;
        if (m < dr[best]) best = r;
      }
      region[q] = best;
      for (let r = 0; r < NR; r++) {
        let other = Infinity;
        for (let o = 0; o < NR; o++) if (o !== r) other = Math.min(other, dr[o]);
        G[r][q] = other - dr[r];
      }
    }

  const at = (x: number, y: number) => {
    const fx = clamp01(x / MAP_W) * (GW - 1);
    const fy = clamp01(y / MAP_H) * (GH - 1);
    const i = Math.min(GW - 2, Math.floor(fx));
    const j = Math.min(GH - 2, Math.floor(fy));
    const u = fx - i;
    const v = fy - j;
    const a = E[j * GW + i];
    const b = E[j * GW + i + 1];
    const c = E[(j + 1) * GW + i];
    const d = E[(j + 1) * GW + i + 1];
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  };
  const cell = (x: number, y: number) => Math.round(clamp01(y / MAP_H) * (GH - 1)) * GW + Math.round(clamp01(x / MAP_W) * (GW - 1));
  const waterAt = (x: number, y: number) => water[cell(x, y)];
  const regionAt = (x: number, y: number) => region[cell(x, y)];
  const forestAt = (x: number, y: number) => {
    const e = at(x, y);
    if (e <= 0.012 || waterAt(x, y)) return 0;
    const ri = REGION_ORDER[regionAt(x, y)];
    let f = smooth(-0.04, 0.16, fbm2(x / 190 + 11, y / 190 - 4, 3)) * smooth(0.02, 0.05, e) * (1 - smooth(0.3, 0.42, e));
    // the beechwoods round Esterlay
    f = Math.max(f, Math.exp(-((Math.hypot(x - 860, y - 380) / 85) ** 2)));
    if (ri === 'hush') f *= 0.25;
    if (ri === 'merenne') f *= 0.45;
    f *= 1 - smooth(0.2, 0.5, marshW[cell(x, y)]);
    // clear ground round every place
    for (const p of placeList) if (Math.hypot(x - p.x, y - p.y) < (p.kind === 'lodge' ? 16 : 34)) return 0;
    return f;
  };

  // forest as small crowns, moor as tufts, vines as rows, reeds in the marsh
  const forest: Terrain['forest'] = [];
  const fr = mulberry32(55);
  for (let y = 4; y < MAP_H; y += 8)
    for (let x = 4 + ((y / 8) % 2) * 4; x < MAP_W; x += 8) {
      const jx = x + (fr() - 0.5) * 6;
      const jy = y + (fr() - 0.5) * 6;
      const f = forestAt(jx, jy);
      if (fr() > f * 1.1) continue;
      forest.push([jx, jy, 1.6 + fr() * 1.2]);
    }
  const tufts: Terrain['tufts'] = [];
  const vines: Terrain['vines'] = [];
  const reeds: Terrain['reeds'] = [];
  for (let n = 0; n < 9000; n++) {
    const x = rnd() * MAP_W;
    const y = rnd() * MAP_H;
    const q = cell(x, y);
    if (water[q] || E[q] <= 0.012) continue;
    const ri = REGION_ORDER[region[q]];
    if (ri === 'hush' && rnd() < 0.55 && forestAt(x, y) < 0.3) tufts.push([x, y]);
    if (marshW[q] > 0.35 && rnd() < marshW[q]) reeds.push([x, y]);
  }
  for (let y = 6; y < MAP_H; y += 13)
    for (let x = 6; x < MAP_W; x += 13) {
      const q = cell(x, y);
      if (water[q] || REGION_ORDER[region[q]] !== 'merenne') continue;
      const dm = dMere[q];
      const v = smooth(22, 50, dm) * (1 - smooth(90, 150, dm)) * (1 - marshW[q] * 2) * smooth(-0.1, 0.25, fbm2(x / 90 + 3, y / 90, 2));
      if (v < 0.3 || rnd() > v * 0.8) continue;
      const gx = at(x + 4, y) - at(x - 4, y);
      const gy = at(x, y + 4) - at(x, y - 4);
      vines.push([x + (rnd() - 0.5) * 4, y + (rnd() - 0.5) * 4, Math.atan2(gy, gx) + Math.PI / 2]);
    }

  // hills drawn as little hachured mounds
  const hills: Terrain['hills'] = [];
  for (let n = 0; n < 5000 && hills.length < 150; n++) {
    const x = 40 + rnd() * (MAP_W - 80);
    const y = 20 + rnd() * (MAP_H - 60);
    const e = at(x, y);
    if (waterAt(x, y) || e < 0.2) continue;
    const hr = REGION_ORDER[regionAt(x, y)];
    if (hr === 'merenne' || hr === 'crown' || hr === 'corvel') continue;
    if (placeList.some((p) => Math.hypot(p.x - x, p.y - y) < 42)) continue;
    if (hills.some((h) => Math.hypot(h[0] - x, h[1] - y) < 34)) continue;
    hills.push([x, y, 0.7 + smooth(0.2, 0.45, e) * 0.8]);
  }
  hills.sort((a, b) => a[1] - b[1]);

  // villages on the dry land, joined to their neighbours by tracks
  const villages: Terrain['villages'] = [];
  for (let n = 0; n < 6000 && villages.length < 58; n++) {
    const x = 40 + rnd() * (MAP_W - 80);
    const y = 30 + rnd() * (MAP_H - 60);
    const e = at(x, y);
    if (waterAt(x, y) || e < 0.02 || e > 0.36) continue;
    if (marshW[cell(x, y)] > 0.3) continue;
    if (Math.hypot(x - LAKE.x, y - LAKE.y) < 90) continue;
    if (placeList.some((p) => Math.hypot(p.x - x, p.y - y) < 52)) continue;
    if (villages.some((v) => Math.hypot(v.x - x, v.y - y) < 60)) continue;
    villages.push({ x, y, big: rnd() < 0.22 });
  }
  const curve = (a: { x: number; y: number }, b: { x: number; y: number }, bend: number): [number, number][] => {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const off = n2(mx / 90, my / 90) * len * bend;
    const cx = mx - ((b.y - a.y) / len) * off;
    const cy = my + ((b.x - a.x) / len) * off;
    const pts: [number, number][] = [];
    const n = Math.max(8, Math.round(len / 10));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      pts.push([(1 - t) ** 2 * a.x + 2 * (1 - t) * t * cx + t * t * b.x, (1 - t) ** 2 * a.y + 2 * (1 - t) * t * cy + t * t * b.y]);
    }
    return pts;
  };
  const roads = ROADS.map(([a, b]) => curve(PLACE_SPOTS[a], PLACE_SPOTS[b], 0.16));
  const tracks: Terrain['tracks'] = [];
  const nodes = [...placeList.filter((p) => p.kind !== 'isles' && p.kind !== 'lake'), ...villages];
  for (const v of villages) {
    let best: { x: number; y: number } | null = null;
    let bd = 170;
    for (const o of nodes) {
      if (o === v) continue;
      const d = Math.hypot(o.x - v.x, o.y - v.y);
      if (d >= bd) continue;
      let ok = true;
      for (let k = 1; k < 10; k++) {
        const x = v.x + ((o.x - v.x) * k) / 10;
        const y = v.y + ((o.y - v.y) * k) / 10;
        if (waterAt(x, y) === 1) ok = false;
      }
      if (ok) {
        bd = d;
        best = o;
      }
    }
    if (best) tracks.push(curve(v, best, 0.2));
  }

  // fields and hedgerows round the towns: only drawn close up
  const fields: Terrain['fields'] = [];
  for (const t of [...placeList.filter((p) => p.kind !== 'isles' && p.kind !== 'lake' && p.kind !== 'gate' && p.kind !== 'stone' && p.kind !== 'ruin'), ...villages.filter((v) => v.big)]) {
    for (let k = 0; k < 9; k++) {
      const a = rnd() * Math.PI * 2;
      const d = 22 + rnd() * 42;
      const x = t.x + Math.cos(a) * d;
      const y = t.y + Math.sin(a) * d;
      if (waterAt(x, y) || forestAt(x, y) > 0.4 || at(x, y) > 0.3) continue;
      fields.push({ x, y, a: rnd() * Math.PI, w: 14 + rnd() * 14, h: 9 + rnd() * 9, n: 2 + Math.floor(rnd() * 3) });
    }
  }

  // borders between regions, as evenly spaced dots, on land only
  const raw: [number, number][] = [];
  for (let r = 0; r < NR; r++)
    isoSegs(G[r], 0, (ax, ay, bx, by) => {
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2;
      if (at(mx, my) > 0.004 && waterAt(mx, my) !== 1) raw.push([mx, my]);
    });
  const borderDots: [number, number][] = [];
  const hash = new Map<number, [number, number][]>();
  const SP = 7.5;
  for (const p of raw) {
    const cx = Math.floor(p[0] / SP);
    const cy = Math.floor(p[1] / SP);
    let near = false;
    for (let j = cy - 1; j <= cy + 1 && !near; j++)
      for (let i = cx - 1; i <= cx + 1; i++) {
        const l = hash.get(j * 1000 + i);
        if (l && l.some((o) => (o[0] - p[0]) ** 2 + (o[1] - p[1]) ** 2 < SP * SP)) {
          near = true;
          break;
        }
      }
    if (near) continue;
    const k = cy * 1000 + cx;
    (hash.get(k) ?? hash.set(k, []).get(k)!).push(p);
    borderDots.push(p);
  }

  // the outline of each region on land: its borders and its own stretch of coast
  const borders = new Path2D();
  const outline = REGION_ORDER.map(() => new Path2D());
  for (let r = 0; r < NR; r++)
    isoSegs(G[r], 0, (ax, ay, bx, by) => {
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2;
      if (at(mx, my) <= 0.004 || waterAt(mx, my) === 1) return;
      outline[r].moveTo(ax, ay);
      outline[r].lineTo(bx, by);
      borders.moveTo(ax, ay);
      borders.lineTo(bx, by);
    });
  const coast = new Path2D();
  isoSegs(E, 0, (ax, ay, bx, by) => {
    coast.moveTo(ax, ay);
    coast.lineTo(bx, by);
    const r = regionAt((ax + bx) / 2, (ay + by) / 2);
    outline[r].moveTo(ax, ay);
    outline[r].lineTo(bx, by);
  });

  const contours: Terrain['contours'] = [];
  let n = 1;
  for (let lv = 0.04; lv < 0.7; lv += 0.022, n++) contours.push({ path: isoPath(E, lv), strong: n % 5 === 0 });
  const soundings = [-0.03, -0.08, -0.15, -0.24].map((lv) => isoPath(E, lv));
  const lakeField = new Float32Array(N);
  for (let q = 0; q < N; q++) lakeField[q] = water[q] === 2 ? 1 : 0;

  return {
    E,
    water,
    region,
    G,
    rivers,
    forest,
    tufts,
    vines,
    reeds,
    hills,
    villages,
    roads,
    tracks,
    fields,
    borderDots,
    contours,
    soundings,
    coast,
    coastOuter: isoPath(E, -0.012),
    lakeEdge: isoPath(lakeField, 0.5),
    outline,
    borders,
    at,
    waterAt,
    regionAt,
  };
}

/* ---------- glyphs: drawn in screen space, u = one unit in device px ---------- */

function glyph(g: CanvasRenderingContext2D, kind: PlaceKind, x: number, y: number, u: number) {
  g.save();
  g.translate(x, y);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.lineWidth = 1.05 * Math.max(1, u * 0.9);
  g.strokeStyle = rgba(SILVER, 0.92);
  g.fillStyle = GLYPH_FILL;
  const glow = (r: number, a: number) => {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r * u);
    gr.addColorStop(0, rgba([255, 224, 168], a));
    gr.addColorStop(0.3, rgba(CANDLE, a * 0.45));
    gr.addColorStop(1, rgba(CANDLE, 0));
    g.fillStyle = gr;
    g.fillRect(-r * u, -r * u, r * u * 2, r * u * 2);
    g.fillStyle = GLYPH_FILL;
  };
  const poly = (pts: number[], close = true) => {
    g.beginPath();
    for (let i = 0; i < pts.length; i += 2) (i ? g.lineTo : g.moveTo).call(g, pts[i] * u, pts[i + 1] * u);
    if (close) g.closePath();
    g.fill();
    g.stroke();
  };
  // a house with a pitched roof, standing on (cx, base)
  const house = (cx: number, base: number, w: number, h: number) => poly([cx - w / 2, base, cx - w / 2, base - h, cx, base - h - w * 0.55, cx + w / 2, base - h, cx + w / 2, base]);
  const spire = (cx: number, base: number, h: number) => poly([cx - 2.2, base, cx - 2.2, base - h * 0.55, cx, base - h, cx + 2.2, base - h * 0.55, cx + 2.2, base]);
  const lights = (pts: number[]) => {
    g.fillStyle = rgba([255, 214, 150], 0.95);
    for (let i = 0; i < pts.length; i += 2) g.fillRect(pts[i] * u - 0.6 * u, pts[i + 1] * u - 0.6 * u, 1.2 * u, 1.2 * u);
    g.fillStyle = GLYPH_FILL;
  };
  switch (kind) {
    case 'capital': {
      glow(26, 0.5);
      g.beginPath();
      g.ellipse(0, 1 * u, 13 * u, 9 * u, 0, 0, Math.PI * 2);
      g.fillStyle = rgba([19, 24, 35], 0.85);
      g.fill();
      g.stroke();
      g.fillStyle = GLYPH_FILL;
      house(-7, 5, 5, 4);
      house(7, 5, 5, 4);
      house(-3, 7, 4, 3);
      house(4, 8, 4, 3);
      poly([-4, 5, -4, -3, 4, -3, 4, 5]);
      spire(0, -3, 13);
      spire(-4.5, -3, 7);
      spire(4.5, -3, 7);
      lights([-7, 3, 7, 3, 0, 2, -3, 6, 4, 7]);
      break;
    }
    case 'town':
    case 'harbour': {
      glow(17, 0.42);
      house(-5, 4, 5, 4);
      house(5, 4, 5, 4);
      house(0, 6, 5, 3.5);
      spire(1, 1, 11);
      lights([-5, 2, 5, 2, 0, 4.5]);
      if (kind === 'harbour') {
        g.beginPath();
        g.moveTo(-9 * u, 8 * u);
        g.quadraticCurveTo(-13 * u, 13 * u, -8 * u, 16 * u);
        g.moveTo(-3 * u, 9 * u);
        g.lineTo(-6 * u, 15 * u);
        g.stroke();
      }
      break;
    }
    case 'lodge':
      glow(10, 0.35);
      house(0, 4, 8, 5);
      lights([0, 2]);
      break;
    case 'lists': {
      g.beginPath();
      g.ellipse(0, 2 * u, 11 * u, 5 * u, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(-8 * u, 2 * u);
      g.lineTo(8 * u, 2 * u);
      g.stroke();
      for (const px of [-11, 11]) {
        g.beginPath();
        g.moveTo(px * u, 2 * u);
        g.lineTo(px * u, -8 * u);
        g.stroke();
        g.fillStyle = rgba(GOLD, 0.95);
        g.beginPath();
        g.moveTo(px * u, -8 * u);
        g.lineTo((px + (px < 0 ? 6 : -6)) * u, -6.5 * u);
        g.lineTo(px * u, -5 * u);
        g.fill();
        g.fillStyle = GLYPH_FILL;
      }
      break;
    }
    case 'light': {
      glow(18, 0.55);
      g.strokeStyle = rgba([255, 226, 170], 0.35);
      g.beginPath();
      g.moveTo(0, -10 * u);
      g.lineTo(-22 * u, -15 * u);
      g.moveTo(0, -10 * u);
      g.lineTo(-22 * u, -5 * u);
      g.stroke();
      g.strokeStyle = rgba(SILVER, 0.92);
      poly([-3, 5, -2, -8, 2, -8, 3, 5]);
      g.fillStyle = rgba([255, 226, 170], 1);
      g.fillRect(-1.6 * u, -11.5 * u, 3.2 * u, 3.2 * u);
      g.fillStyle = GLYPH_FILL;
      break;
    }
    case 'isles': {
      // a small cog under sail
      g.beginPath();
      g.moveTo(-6 * u, 2 * u);
      g.quadraticCurveTo(0, 6 * u, 6 * u, 2 * u);
      g.closePath();
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(0, 3 * u);
      g.lineTo(0, -9 * u);
      g.stroke();
      poly([0.8, -8, 6, -2, 0.8, -1.5]);
      break;
    }
    case 'keep': {
      glow(14, 0.38);
      poly([-9, 5, -9, -1, 9, -1, 9, 5]);
      poly([-4, 5, -4, -10, -3, -10, -3, -12, -1, -12, -1, -10, 1, -10, 1, -12, 3, -12, 3, -10, 4, -10, 4, 5]);
      lights([0, -5]);
      break;
    }
    case 'fair': {
      for (const [cx, h] of [
        [-6, 7],
        [0, 9],
        [6, 7],
      ] as [number, number][])
        poly([cx - 4, 4, cx, 4 - h, cx + 4, 4]);
      g.beginPath();
      g.moveTo(0, -5 * u);
      g.lineTo(0, -11 * u);
      g.stroke();
      g.fillStyle = rgba(GOLD, 0.95);
      g.beginPath();
      g.moveTo(0, -11 * u);
      g.lineTo(5 * u, -9.5 * u);
      g.lineTo(0, -8 * u);
      g.fill();
      break;
    }
    case 'ruin': {
      g.strokeStyle = rgba(SILVER, 0.7);
      poly([-4, 5, -4, -7, -2, -9, 0, -6, 2, -10, 4, -8, 4, 5]);
      poly([5, 5, 5, 0, 10, 2, 10, 5]);
      break;
    }
    case 'abbey': {
      glow(12, 0.3);
      poly([-9, 5, -9, -1, 4, -1, 4, 5]);
      g.beginPath();
      g.moveTo(-9 * u, -1 * u);
      g.lineTo(-2.5 * u, -5 * u);
      g.lineTo(4 * u, -1 * u);
      g.stroke();
      spire(6.5, 5, 16);
      lights([-6, 2, -2, 2]);
      break;
    }
    case 'gate': {
      g.strokeStyle = rgba([196, 222, 200], 0.85);
      g.beginPath();
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI * 0.95 + (k / 6) * Math.PI * 0.9;
        const r0 = 3 * u;
        const r1 = (8 + (k % 2) * 3) * u;
        g.moveTo(Math.cos(a) * r0, 4 * u + Math.sin(a) * r0);
        g.quadraticCurveTo(Math.cos(a + 0.4) * r1, 4 * u + Math.sin(a + 0.4) * r1, Math.cos(a + 0.1) * (r1 + 2 * u), 4 * u + Math.sin(a + 0.1) * (r1 + 2 * u));
      }
      g.stroke();
      break;
    }
    case 'stone': {
      glow(12, 0.6);
      g.beginPath();
      g.moveTo(-2.5 * u, 5 * u);
      g.lineTo(-2.5 * u, -5 * u);
      g.quadraticCurveTo(0, -9 * u, 2.5 * u, -5 * u);
      g.lineTo(2.5 * u, 5 * u);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = rgba([255, 226, 170], 1);
      g.beginPath();
      g.arc(5.5 * u, -6 * u, 1.4 * u, 0, Math.PI * 2);
      g.fill();
      break;
    }
    case 'lake':
      break;
  }
  g.restore();
}

/* ---------- the map ---------- */

interface Layer {
  c: HTMLCanvasElement;
  cam: Cam;
  key: string;
}

export function initKingdomMap(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('[data-kmap-stage]')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-kmap-canvas]')!;
  const ctx = canvas.getContext('2d')!;
  const side = root.querySelector<HTMLElement>('[data-kmap-side]');
  const legendBtns = [...root.querySelectorAll<HTMLButtonElement>('[data-region-btn]')];
  const banners = [...root.querySelectorAll<HTMLElement>('[data-banner]')];
  const places = [...root.querySelectorAll<HTMLElement>('[data-place]')];
  const anchored = [...root.querySelectorAll<HTMLElement>('[data-at]')];
  const listItems = [...root.querySelectorAll<HTMLElement>('[data-place-item]')];
  const rlabels = [...root.querySelectorAll<HTMLElement>('[data-rlabel]')];
  const tlabels = [...root.querySelectorAll<HTMLElement>('[data-tlabel]')];
  const flabels = [...root.querySelectorAll<HTMLElement>('[data-flabel]')];
  const mq = window.matchMedia('(max-width: 899px)');
  const canFilter = 'filter' in ctx;

  let T: ReturnType<typeof buildTerrain> | null = null;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let sizeKey = '';
  let visible = false;
  let started = false;
  let raf = 0;
  let last = performance.now();
  const t0 = performance.now();

  const cam: Cam = { x: MAP_W / 2, y: MAP_H / 2, z: 1 };
  let camKey = '';
  let current: RegionId | null = null;
  let hover: number = -1;
  let selPlace: PlaceId | null = null;
  const st = { reveal: 0, ring: 0 };
  const fade: Record<RegionId, number> = { crown: 0, corvel: 0, vos: 0, merenne: 0, hush: 0 };
  const focusW = new Float32Array(NR);
  const hoverW = new Float32Array(NR);
  let flight: gsap.core.Tween | null = null;

  let overview: Layer | null = null;
  let regionBox: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const details = new Map<RegionId, Layer>();
  const insides: HTMLCanvasElement[] = [];
  const dimC = document.createElement('canvas');
  let dimKey = '';

  /* ----- masks: each region's land, used to light it or to sink everything else ----- */
  const buildMasks = (t: Terrain) => {
    dimC.width = GW;
    dimC.height = GH;
    for (let r = 0; r < NR; r++) {
      const c = document.createElement('canvas');
      c.width = GW;
      c.height = GH;
      const img = new ImageData(GW, GH);
      const tint = hex(REGION_SPOTS[REGION_ORDER[r]].tint);
      for (let q = 0; q < GW * GH; q++) {
        const on = t.region[q] === r && t.water[q] !== 1 && t.E[q] > 0;
        img.data[q * 4] = tint[0];
        img.data[q * 4 + 1] = tint[1];
        img.data[q * 4 + 2] = tint[2];
        img.data[q * 4 + 3] = on ? 255 : 0;
      }
      c.getContext('2d')!.putImageData(img, 0, 0);
      insides.push(c);
    }
  };

  /* ----- the colour of the land, once ----- */
  let colour: HTMLCanvasElement | null = null;
  const buildColour = (t: Terrain) => {
    const img = new ImageData(GW, GH);
    const { E, water, region } = t;
    const tints = REGION_ORDER.map((id) => hex(REGION_SPOTS[id].tint));
    for (let j = 0; j < GH; j++)
      for (let i = 0; i < GW; i++) {
        const q = j * GW + i;
        const e = E[q];
        let col: Rgb;
        let alpha = 255;
        if (water[q] === 1) {
          // the shallows glow faintly; open sea is no paint at all, only the page behind
          col = mix(SEA_SHORE, SEA_DEEP, Math.pow(clamp01(-e / 0.2), 0.6));
          alpha = 255 * (1 - smooth(0.02, 0.2, -e));
        } else if (water[q] === 2) col = LAKE_C;
        else {
          col = ramp(LAND, clamp01(e / 0.7));
          const x = i * GS;
          const y = j * GS;
          const fm = Math.exp(-((Math.hypot(x - MARSH.x, y - MARSH.y) / MARSH.r) ** 2) * 1.5);
          col = mix(col, MARSH_C, clamp01(fm * 1.3) * 0.6);
          // each region washed with its own tincture: the hue of the arms, kept low
          const tc = tints[region[q]];
          const tm = (tc[0] + tc[1] + tc[2]) / 3;
          const lift = (tm - 110) * 0.03;
          col = [col[0] + (tc[0] - tm) * 0.13 + lift, col[1] + (tc[1] - tm) * 0.13 + lift, col[2] + (tc[2] - tm) * 0.13 + lift];
          const ex = E[j * GW + Math.min(GW - 1, i + 1)] - E[j * GW + Math.max(0, i - 1)];
          const ey = E[Math.min(GH - 1, j + 1) * GW + i] - E[Math.max(0, j - 1) * GW + i];
          const nx = -ex * 60;
          const ny = -ey * 60;
          const shade = (nx * -0.6 + ny * -0.6 + 0.55) / Math.hypot(nx, ny, 1);
          const f = 0.7 + shade * 0.62;
          col = [col[0] * f, col[1] * f, col[2] * f];
        }
        const o = q * 4;
        img.data[o] = col[0];
        img.data[o + 1] = col[1];
        img.data[o + 2] = col[2];
        img.data[o + 3] = alpha;
      }
    colour = document.createElement('canvas');
    colour.width = GW;
    colour.height = GH;
    colour.getContext('2d')!.putImageData(img, 0, 0);
  };

  /* ----- one bake of the chart under a camera ----- */
  const bake = (c: Cam, detail: boolean): Layer => {
    const t = T!;
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const g = out.getContext('2d')!;
    const k = c.z * dpr;
    const ox = (W / 2 - c.x * c.z) * dpr;
    const oy = (H / 2 - c.y * c.z) * dpr;
    const css = dpr / k; // one css pixel in map units
    g.setTransform(k, 0, 0, k, ox, oy);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(colour!, 0, 0, GW, GH, -GS / 2, -GS / 2, GW * GS, GH * GS);
    g.lineCap = 'round';
    g.lineJoin = 'round';


    // soundings
    t.soundings.forEach((p, i) => {
      g.strokeStyle = rgba([120, 150, 190], 0.16 - i * 0.025);
      g.lineWidth = 0.8 * css;
      g.stroke(p);
    });

    // fields close to the towns, only when we are close
    if (detail) {
      g.strokeStyle = rgba(INK, 0.1);
      g.lineWidth = 0.7 * css;
      for (const f of t.fields) {
        g.save();
        g.translate(f.x, f.y);
        g.rotate(f.a);
        g.strokeRect(-f.w / 2, -f.h / 2, f.w, f.h);
        g.beginPath();
        for (let s = 1; s < f.n; s++) {
          const xx = -f.w / 2 + (f.w * s) / f.n;
          g.moveTo(xx, -f.h / 2);
          g.lineTo(xx, f.h / 2);
        }
        g.stroke();
        g.restore();
      }
    }

    // contours: every line faint, every fifth firmer
    for (const ct of t.contours) {
      g.strokeStyle = rgba(INK, ct.strong ? 0.17 : 0.085);
      g.lineWidth = (ct.strong ? 0.95 : 0.7) * css;
      g.stroke(ct.path);
    }

    // the moor: tufts of heather
    g.strokeStyle = rgba([176, 186, 206], 0.32);
    g.lineWidth = 0.75 * css;
    g.beginPath();
    for (const [x, y] of t.tufts) {
      for (const dx of [-1.5, 0, 1.5]) {
        g.moveTo(x + dx, y);
        g.lineTo(x + dx * 1.7, y - 3.2);
      }
    }
    g.stroke();

    // vineyards: short rows along the slopes
    g.strokeStyle = rgba([196, 170, 110], 0.26);
    g.lineWidth = 0.9 * css;
    g.beginPath();
    for (const [x, y, a] of t.vines) {
      const cx = Math.cos(a);
      const sy = Math.sin(a);
      for (const o of [-2.6, 0, 2.6]) {
        const bx = x - sy * o;
        const by = y + cx * o;
        g.moveTo(bx - cx * 3.6, by - sy * 3.6);
        g.lineTo(bx + cx * 3.6, by + sy * 3.6);
      }
    }
    g.stroke();

    // forest: small round crowns, dark inside, a silver rim on the lit side
    const tk = Math.min(1, 1.5 / c.z);
    for (const [x, y, r0] of t.forest) {
      const r = r0 * tk;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fillStyle = rgba(FOREST, 0.8);
      g.fill();
    }
    g.strokeStyle = rgba([170, 190, 200], 0.36);
    g.lineWidth = 0.7 * css;
    g.beginPath();
    for (const [x, y, r0] of t.forest) {
      const r = r0 * tk;
      g.moveTo(x + Math.cos(Math.PI * 1.05) * r, y + Math.sin(Math.PI * 1.05) * r);
      g.arc(x, y, r, Math.PI * 1.05, Math.PI * 1.75);
    }
    g.stroke();

    // hills: mounds with hachures on the shadow side
    for (const [x, y, s] of t.hills) {
      const w = 9 * s;
      const h = 6.5 * s;
      g.beginPath();
      g.moveTo(x - w, y);
      g.quadraticCurveTo(x - w * 0.25, y - h * 1.9, x + w, y);
      g.fillStyle = 'rgba(24,28,38,0.85)';
      g.fill();
      g.strokeStyle = rgba(INK, 0.5);
      g.lineWidth = 0.85 * css;
      g.stroke();
      g.strokeStyle = rgba(INK, 0.22);
      g.beginPath();
      for (let k2 = 1; k2 <= 4; k2++) {
        const tt = 0.45 + k2 * 0.11;
        const hx = (1 - tt) ** 2 * (x - w) + 2 * (1 - tt) * tt * (x - w * 0.25) + tt * tt * (x + w);
        const hy = (1 - tt) ** 2 * y + 2 * (1 - tt) * tt * (y - h * 1.9) + tt * tt * y;
        g.moveTo(hx, hy + 0.8);
        g.lineTo(hx - 0.6, y - 0.6);
      }
      g.stroke();
    }

    // the marsh: reeds, then the pools hatched
    g.strokeStyle = rgba([150, 176, 170], 0.38);
    g.lineWidth = 0.7 * css;
    g.beginPath();
    for (const [x, y] of t.reeds) {
      for (const dx of [-1.3, 0, 1.3]) {
        g.moveTo(x + dx, y);
        g.lineTo(x + dx * 1.5, y - 3.4);
      }
    }
    g.stroke();
    // still water: fine level hatching, cut to the soft shape of the lake and the pools
    {
      const h = document.createElement('canvas');
      h.width = out.width;
      h.height = out.height;
      const hg = h.getContext('2d')!;
      hg.setTransform(k, 0, 0, k, ox, oy);
      hg.strokeStyle = rgba(WATER, 0.2);
      hg.lineWidth = 0.6 * css;
      hg.beginPath();
      for (let y = -10; y < MAP_H + 10; y += Math.max(3.2, 3 * css)) {
        hg.moveTo(0, y);
        hg.lineTo(MAP_W, y);
      }
      hg.stroke();
      hg.globalCompositeOperation = 'destination-in';
      hg.imageSmoothingEnabled = true;
      hg.drawImage(lakeMask(), 0, 0, GW, GH, -GS / 2, -GS / 2, GW * GS, GH * GS);
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(h, 0, 0);
      g.restore();
    }
    g.strokeStyle = rgba(WATER, 0.55);
    g.lineWidth = 0.8 * css;
    g.stroke(t.lakeEdge);

    // rivers
    g.strokeStyle = rgba(WATER, 0.78);
    for (const rv of t.rivers) {
      for (let n = 1; n < rv.pts.length; n++) {
        if (t.waterAt(rv.pts[n][0], rv.pts[n][1]) === 2) continue;
        g.lineWidth = Math.max(rv.w[n] * 0.55, 0.9 * css);
        g.beginPath();
        g.moveTo(rv.pts[n - 1][0], rv.pts[n - 1][1]);
        g.lineTo(rv.pts[n][0], rv.pts[n][1]);
        g.stroke();
      }
    }

    // the coast: a soft glow on the water, an engraved double line
    const glow = document.createElement('canvas');
    glow.width = out.width;
    glow.height = out.height;
    const gl = glow.getContext('2d')!;
    gl.setTransform(k, 0, 0, k, ox, oy);
    gl.lineCap = 'round';
    gl.strokeStyle = 'rgba(170,195,235,0.9)';
    gl.lineWidth = 3.4 * css;
    gl.stroke(t.coast);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'lighter';
    if (canFilter) g.filter = `blur(${Math.max(2, 4.5 * dpr * Math.min(1.6, c.z))}px)`;
    g.globalAlpha = 0.5;
    g.drawImage(glow, 0, 0);
    g.filter = 'none';
    g.globalAlpha = 1;
    g.restore();
    g.strokeStyle = rgba([180, 200, 230], 0.32);
    g.lineWidth = 0.7 * css;
    g.stroke(t.coastOuter);
    g.strokeStyle = rgba([206, 220, 240], 0.85);
    g.lineWidth = 1.1 * css;
    g.stroke(t.coast);

    // tracks and roads, dotted
    g.save();
    g.setLineDash([0.01, 5.5 * css]);
    g.lineWidth = 1.3 * css;
    g.strokeStyle = rgba(CANDLE, 0.22);
    for (const tr of t.tracks) {
      g.beginPath();
      tr.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
    g.setLineDash([0.01, 6.5 * css]);
    g.lineWidth = 2 * css;
    g.strokeStyle = rgba(CANDLE, 0.5);
    for (const rd of t.roads) {
      g.beginPath();
      rd.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
    g.restore();

    // borders between the regions: a soft glow, then dotted gold
    {
      const bc = document.createElement('canvas');
      bc.width = out.width;
      bc.height = out.height;
      const bg = bc.getContext('2d')!;
      bg.setTransform(k, 0, 0, k, ox, oy);
      bg.lineCap = 'round';
      bg.strokeStyle = rgba(GOLD, 0.9);
      bg.lineWidth = 3 * css;
      bg.stroke(t.borders);
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'lighter';
      if (canFilter) g.filter = `blur(${Math.max(2, 3.5 * dpr * Math.min(1.6, c.z))}px)`;
      g.globalAlpha = 0.38;
      g.drawImage(bc, 0, 0);
      g.filter = 'none';
      g.globalAlpha = 1;
      g.restore();
    }
    g.fillStyle = rgba(GOLD, 0.7);
    const br = Math.max(0.9, 1.25 * Math.min(1.5, c.z)) * css;
    g.beginPath();
    for (const [x, y] of t.borderDots) {
      g.moveTo(x + br, y);
      g.arc(x, y, br, 0, Math.PI * 2);
    }
    g.fill();

    // villages: warm points of light
    for (const v of t.villages) {
      const rad = (v.big ? 9 : 6) * css * (detail ? 1.4 : 1);
      const gr = g.createRadialGradient(v.x, v.y, 0, v.x, v.y, rad);
      gr.addColorStop(0, rgba([255, 226, 170], 0.85));
      gr.addColorStop(0.25, rgba(CANDLE, 0.35));
      gr.addColorStop(1, rgba(CANDLE, 0));
      g.fillStyle = gr;
      g.fillRect(v.x - rad, v.y - rad, rad * 2, rad * 2);
      g.fillStyle = '#ffe9c4';
      g.beginPath();
      g.arc(v.x, v.y, (v.big ? 1.5 : 1.1) * css * (detail ? 1.25 : 1), 0, Math.PI * 2);
      g.fill();
    }

    // the places, in screen space so they stay crisp
    g.setTransform(1, 0, 0, 1, 0, 0);
    const u = dpr * (detail ? 1.15 : 0.62) * Math.min(1.15, Math.max(0.8, W / 1300));
    for (const p of Object.values(PLACE_SPOTS)) {
      const sx = (p.x - c.x) * c.z * dpr + (W / 2) * dpr;
      const sy = (p.y - c.y) * c.z * dpr + (H / 2) * dpr;
      if (sx < -60 || sy < -60 || sx > out.width + 60 || sy > out.height + 60) continue;
      glyph(g, p.kind, sx, sy, p.kind === 'capital' && !detail ? u * 1.25 : u);
    }
    return { c: out, cam: { ...c }, key: sizeKey };
  };

  let lakeM: HTMLCanvasElement | null = null;
  /** the lake and the marsh pools as a small alpha mask, smoothed when it is scaled up */
  const lakeMask = () => {
    if (lakeM) return lakeM;
    const t = T!;
    lakeM = document.createElement('canvas');
    lakeM.width = GW;
    lakeM.height = GH;
    const img = new ImageData(GW, GH);
    for (let q = 0; q < GW * GH; q++) img.data[q * 4 + 3] = t.water[q] === 2 ? 255 : 0;
    lakeM.getContext('2d')!.putImageData(img, 0, 0);
    return lakeM;
  };

  /* ----- cameras ----- */
  const sideRight = () => {
    if (!side || mq.matches) return 0;
    const sr = side.getBoundingClientRect();
    const r = stage.getBoundingClientRect();
    return sr.right - r.left;
  };
  /** the whole kingdom, with room to breathe, in the part of the chart the title and the list leave free */
  const LAND_BOX = { x0: 585, y0: 20, x1: 1790, y1: 1085 };
  const freeArea = () => {
    const mobile = mq.matches;
    return {
      x0: mobile ? 10 : sideRight() + Math.max(28, W * 0.025),
      x1: W - (mobile ? 10 : Math.max(28, W * 0.03)),
      y0: mobile ? 10 : Math.max(84, H * 0.1),
      y1: H - (mobile ? 10 : Math.max(36, H * 0.06)),
    };
  };
  const overviewCam = (): Cam => {
    const f = freeArea();
    const b = LAND_BOX;
    // a little smaller than a tight fit, so the chart sits in the page with air round it
    const z = Math.min((f.x1 - f.x0) / (b.x1 - b.x0), (f.y1 - f.y0) / (b.y1 - b.y0)) * (mq.matches ? 0.96 : 0.88);
    return { x: (b.x0 + b.x1) / 2 - ((f.x0 + f.x1) / 2 - W / 2) / z, y: (b.y0 + b.y1) / 2 - ((f.y0 + f.y1) / 2 - H / 2) / z, z };
  };
  /** where a cartouche sits for each side of its mark, in px from the mark (matches the CSS) */
  const DIRS: CardDir[] = ['e', 'w', 'ne', 'se', 'nw', 'sw', 'n', 's'];
  const ANGLE: Record<CardDir, number> = { e: 0, se: 45, s: 90, sw: 135, w: 180, nw: -135, n: -90, ne: -45 };
  const cardRect = (d: CardDir, w: number, h: number, g: number) => {
    const o = g * 0.8;
    switch (d) {
      case 'e':
        return { l: g, r: g + w, t: -h / 2, b: h / 2 };
      case 'w':
        return { l: -g - w, r: -g, t: -h / 2, b: h / 2 };
      case 'n':
        return { l: -w / 2, r: w / 2, t: -g - h, b: -g };
      case 's':
        return { l: -w / 2, r: w / 2, t: g, b: g + h };
      case 'ne':
        return { l: o, r: o + w, t: -o - h, b: -o };
      case 'nw':
        return { l: -o - w, r: -o, t: -o - h, b: -o };
      case 'se':
        return { l: o, r: o + w, t: o, b: o + h };
      default:
        return { l: -o - w, r: -o, t: o, b: o + h };
    }
  };
  type Box = { x0: number; y0: number; x1: number; y1: number };
  const overlap = (a: Box, b: Box, pad: number) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + pad) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + pad);

  /**
   * The closest view in which the whole region, every place and every cartouche fit beside the banner.
   * Cartouches are laid out so none covers another or another place's mark; the chosen sides are applied.
   */
  const regionCam = (r: RegionId): Cam => {
    const items = places
      .filter((el) => el.dataset.region === r)
      .map((el) => {
        const p = PLACE_SPOTS[el.dataset.place as PlaceId];
        const c = el.querySelector<HTMLElement>('[data-card]')!;
        return { el, p, w: c.offsetWidth, h: c.offsetHeight, pref: p.dir };
      });
    const gap = parseFloat(getComputedStyle(items[0]?.el ?? root).getPropertyValue('--gap')) || 24;
    const MK = 16; // half the size of a mark with its glyph
    const layout = (z: number) => {
      const marks: Box[] = items.map((it) => ({ x0: it.p.x * z - MK, y0: it.p.y * z - MK, x1: it.p.x * z + MK, y1: it.p.y * z + MK }));
      const cards: Box[] = [];
      const dirs: CardDir[] = [];
      let clash = 0;
      items.forEach((it, i) => {
        const px = it.p.x * z;
        const py = it.p.y * z;
        let best: { d: CardDir; box: Box; cost: number } | null = null;
        for (const d of [it.pref, ...DIRS.filter((d) => d !== it.pref)]) {
          const cr = cardRect(d, it.w, it.h, gap);
          const box = { x0: px + cr.l, y0: py + cr.t, x1: px + cr.r, y1: py + cr.b };
          let cost = 0;
          for (const o of cards) cost += overlap(box, o, 10);
          marks.forEach((m, j) => {
            if (j !== i) cost += overlap(box, m, 6) * 4;
          });
          if (!best || cost < best.cost) best = { d, box, cost };
          if (cost === 0) break;
        }
        cards.push(best!.box);
        dirs.push(best!.d);
        clash += best!.cost;
      });
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      for (const b of [...cards, ...marks]) {
        x0 = Math.min(x0, b.x0);
        x1 = Math.max(x1, b.x1);
        y0 = Math.min(y0, b.y0);
        y1 = Math.max(y1, b.y1);
      }
      const rb = regionBox[REGION_ORDER.indexOf(r)];
      if (rb) {
        x0 = Math.min(x0, rb.x0 * z - 10);
        x1 = Math.max(x1, rb.x1 * z + 10);
        y0 = Math.min(y0, rb.y0 * z - 10);
        y1 = Math.max(y1, rb.y1 * z + 10);
      }
      return { dirs, clash, x0, x1, y0, y1 };
    };
    const f = freeArea();
    const zo = overviewCam().z;
    let z = zo * (mq.matches ? 2.8 : 2.4);
    let L = layout(z);
    for (; z > zo * 1.05; z *= 0.97) {
      L = layout(z);
      if (L.x1 - L.x0 <= f.x1 - f.x0 && L.y1 - L.y0 <= f.y1 - f.y0 && L.clash === 0) break;
    }
    // if the notes still touch at this scale, step back until they do not (or the region is as small as the overview)
    for (let k = 0; L.clash > 0 && k < 12 && z > zo; k++) {
      z *= 0.95;
      L = layout(z);
    }
    items.forEach((it, i) => {
      const d = L.dirs[i];
      for (const dd of DIRS) it.el.classList.toggle(`kpl--${dd}`, dd === d);
      it.el.style.setProperty('--a', `${ANGLE[d]}deg`);
    });
    return { x: ((L.x0 + L.x1) / 2 - (f.x0 + f.x1) / 2 + W / 2) / z, y: ((L.y0 + L.y1) / 2 - (f.y0 + f.y1) / 2 + H / 2) / z, z };
  };

  /* ----- names on the overview: lettered by hand, so each one fits its own ground ----- */

  /**
   * Town names go under their mark unless that covers another mark or name; river names run along a
   * straight reach of their river, beside the water and within one region; region names are fitted into
   * their region: the largest size, widest spacing and straightest angle at which the whole name, with a margin,
   * stays clear of borders, the coast, the lake, every mark and every other name. Long names may break into two
   * lines. Everything is measured in the overview's pixels, since the names are only shown there.
   */
  const layoutLabels = () => {
    if (!T || !W || !H) return;
    const t = T;
    const oc = overviewCam();
    const z = oc.z;
    const mobile = mq.matches;
    const N = GW * GH;
    const sx = (x: number) => (x - oc.x) * z + W / 2;
    const sy = (y: number) => (y - oc.y) * z + H / 2;
    // the part of the chart that is neither under the margin nor in the faded top and bottom
    const vis = { x0: mobile ? 6 : sideRight() + 12, x1: W - 8, y0: H * 0.1 + 6, y1: H * 0.88 - 6 };
    const shown = (el: HTMLElement) => getComputedStyle(el).display !== 'none';

    /** a box in map units, turned by a (radians) about its centre */
    type R = { cx: number; cy: number; hw: number; hh: number; a: number };
    const inR = (x: number, y: number, r: R, pad: number) => {
      const dx = x - r.cx;
      const dy = y - r.cy;
      const c = Math.cos(r.a);
      const s = Math.sin(r.a);
      return Math.abs(dx * c + dy * s) <= r.hw + pad && Math.abs(-dx * s + dy * c) <= r.hh + pad;
    };
    /** points spread over a box, for testing what lies under it */
    const samples = (r: R, nx: number, ny: number) => {
      const out: [number, number][] = [];
      const c = Math.cos(r.a);
      const s = Math.sin(r.a);
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < ny; j++) {
          const u = -r.hw + (2 * r.hw * i) / (nx - 1);
          const v = ny > 1 ? -r.hh + (2 * r.hh * j) / (ny - 1) : 0;
          out.push([r.cx + u * c - v * s, r.cy + u * s + v * c]);
        }
      return out;
    };
    const cellOf = (x: number, y: number) => Math.round(clamp01(y / MAP_H) * (GH - 1)) * GW + Math.round(clamp01(x / MAP_W) * (GW - 1));
    const landOf = (x: number, y: number) => {
      const q = cellOf(x, y);
      return t.water[q] === 1 || t.E[q] <= 0 ? -1 : t.region[q];
    };
    const onScreen = (x: number, y: number) => sx(x) >= vis.x0 && sx(x) <= vis.x1 && sy(y) >= vis.y0 && sy(y) <= vis.y1;

    // the marks, as drawn on the overview (see bake): extents in glyph units, left, right, top, bottom
    const GB: Record<PlaceKind, [number, number, number, number]> = {
      capital: [14, 14, 17, 10],
      town: [10, 10, 12, 7],
      harbour: [14, 10, 12, 16],
      lodge: [5, 5, 8, 5],
      lists: [12, 12, 9, 8],
      light: [22, 4, 15, 6],
      isles: [7, 7, 10, 5],
      keep: [10, 10, 13, 6],
      fair: [11, 11, 12, 5],
      ruin: [5, 11, 11, 6],
      abbey: [10, 9, 17, 6],
      gate: [13, 13, 9, 10],
      stone: [4, 8, 10, 6],
      lake: [0, 0, 0, 0],
    };
    const gu = 0.62 * Math.min(1.15, Math.max(0.8, W / 1300));
    // the lake, as it is drawn, in map units
    const lk = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (let q = 0; q < N; q++) {
      if (t.water[q] !== 2) continue;
      const x = (q % GW) * GS;
      const y = ((q / GW) | 0) * GS;
      if (Math.hypot(x - LAKE.x, y - LAKE.y) > 140) continue;
      lk.x0 = Math.min(lk.x0, x - GS);
      lk.x1 = Math.max(lk.x1, x + GS);
      lk.y0 = Math.min(lk.y0, y - GS);
      lk.y1 = Math.max(lk.y1, y + GS);
    }
    /** a mark's extent around its point, in px: left, right, top, bottom */
    const markPx = (id: PlaceId) => {
      const p = PLACE_SPOTS[id];
      if (p.kind === 'lake') return [(p.x - lk.x0) * z, (lk.x1 - p.x) * z, (p.y - lk.y0) * z, (lk.y1 - p.y) * z];
      const k = gu * (p.kind === 'capital' ? 1.25 : 1);
      return GB[p.kind].map((v) => v * k);
    };
    const boxR = (x: number, y: number, l: number, r: number, tp: number, b: number): R => ({ cx: x + (r - l) / 2 / z, cy: y + (b - tp) / 2 / z, hw: (l + r) / 2 / z, hh: (tp + b) / 2 / z, a: 0 });
    const marks: { id: PlaceId; r: R }[] = (Object.keys(PLACE_SPOTS) as PlaceId[]).map((id) => {
      const p = PLACE_SPOTS[id];
      const [l, r, tp, b] = markPx(id);
      return { id, r: boxR(p.x, p.y, l, r, tp, b) };
    });
    const names: R[] = [];
    const clear = (pts: [number, number][], pad: number, skip?: PlaceId) =>
      pts.every(([x, y]) => marks.every((m) => m.id === skip || !inR(x, y, m.r, pad)) && names.every((n) => !inR(x, y, n, pad)));

    /* towns: under the mark, or another side if that is taken */
    for (const el of tlabels) {
      const sp = el.firstElementChild as HTMLElement | null;
      if (!sp || !shown(el)) continue;
      const id = el.dataset.tlabel as PlaceId;
      const p = PLACE_SPOTS[id];
      const w = sp.offsetWidth;
      const h = sp.offsetHeight * 0.8;
      if (!w) continue;
      const [l, r, tp, b] = markPx(id);
      const g = 4;
      const opts: [number, number, number][] = [
        [-w / 2, b + g, 0],
        [-w / 2, -tp - g - h, 0.5],
        [r + g + 2, -h / 2, 0.7],
        [-l - g - 2 - w, -h / 2, 0.7],
        [r * 0.4, b + g, 1],
        [-l * 0.4 - w, b + g, 1],
      ];
      const own = landOf(p.x, p.y);
      let best: { dx: number; dy: number; cost: number; r: R } | null = null;
      for (const [dx, dy, pref] of opts) {
        const rr = boxR(p.x, p.y, -dx, dx + w, -dy, dy + h);
        const pts = samples(rr, 7, 3);
        let cost = pref;
        if (!clear(pts, 3 / z, id)) cost += 20;
        for (const [x, y] of pts) {
          if (!onScreen(x, y)) cost += 3;
          const lr = landOf(x, y);
          // over another region: it would read as a name of that region; over the sea is only a little worse
          if (lr >= 0 && own >= 0 && lr !== own) cost += 0.6;
          else if (lr < 0 && p.kind !== 'lake') cost += 0.1;
        }
        if (!best || cost < best.cost) best = { dx, dy, cost, r: rr };
      }
      if (!best) continue;
      sp.style.transform = `translate(${best.dx.toFixed(1)}px,${best.dy.toFixed(1)}px)`;
      names.push(best.r);
    }

    /* rivers: along a straight reach, beside the water, inside one region */
    for (const el of flabels) {
      const id = el.dataset.flabel;
      const sp = el.firstElementChild as HTMLElement | null;
      const ri = RIVERS.findIndex((rv) => rv.id === id);
      if (!sp || ri < 0 || !shown(el)) continue;
      const fs = parseFloat(getComputedStyle(sp).fontSize);
      const ls = parseFloat(getComputedStyle(sp).letterSpacing) || 0;
      const w = sp.offsetWidth - 2 * ls;
      if (w <= 0) continue;
      const hw = w / 2 / z;
      const hh = (fs * 0.4) / z;
      const pts = t.rivers[ri].pts;
      const acc = [0];
      for (let k = 1; k < pts.length; k++) acc.push(acc[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
      const pref = FEATURE_SPOTS[id as 'aube' | 'mere'];
      let best: { r: R; cost: number } | null = null;
      for (let i = 4; i < pts.length; i += 2) {
        let j = i;
        while (j < pts.length - 1 && acc[j] - acc[i] < hw * 2.3) j++;
        if (acc[j] - acc[i] < hw * 2.3) break;
        let ax = pts[i][0];
        let ay = pts[i][1];
        let bx = pts[j][0];
        let by = pts[j][1];
        if (bx < ax) [ax, ay, bx, by] = [bx, by, ax, ay];
        const len = Math.hypot(bx - ax, by - ay) || 1;
        const ux = (bx - ax) / len;
        const uy = (by - ay) / len;
        const a = Math.atan2(uy, ux);
        if (Math.abs(a) > 0.75) continue;
        // how far the water strays from the chord, to either side
        let lo = 0;
        let hi = 0;
        for (let k = i; k <= j; k++) {
          const d = -(pts[k][0] - ax) * uy + (pts[k][1] - ay) * ux;
          lo = Math.min(lo, d);
          hi = Math.max(hi, d);
        }
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2;
        for (const side of [1, -1]) {
          const off = (side > 0 ? hi : -lo) + hh + 4 / z;
          const r: R = { cx: mx - uy * off * side, cy: my + ux * off * side, hw, hh, a };
          const sm = samples(r, 9, 3);
          const own = landOf(r.cx, r.cy);
          // one region only, with a little room before its border or the coast
          const roomy = samples({ ...r, hw: r.hw + 7 / z, hh: r.hh + 6 / z }, 11, 3);
          if (own < 0 || !roomy.every(([x, y]) => landOf(x, y) === own && onScreen(x, y) && t.water[cellOf(x, y)] === 0)) continue;
          if (!clear(sm, 4 / z)) continue;
          // a straight reach, near the spot it was meant for, the name level rather than steep
          const cost = (hi - lo) * z * 0.15 + Math.hypot(r.cx - pref.x, r.cy - pref.y) * z * 0.01 + Math.abs(a) * 3 + (side < 0 ? 0.3 : 0);
          if (!best || cost < best.cost) best = { r, cost };
        }
      }
      if (!best) continue;
      el.dataset.x = best.r.cx.toFixed(1);
      el.dataset.y = best.r.cy.toFixed(1);
      el.style.setProperty('--rot', `${((best.r.a * 180) / Math.PI).toFixed(1)}deg`);
      names.push(best.r);
    }

    /* regions: fitted into the ground each one has left */
    const D = new Float32Array(N);
    const block = new Uint8Array(N);
    for (let q = 0; q < N; q++) {
      const x = (q % GW) * GS;
      const y = ((q / GW) | 0) * GS;
      if (!onScreen(x, y) || (x >= lk.x0 && x <= lk.x1 && y >= lk.y0 && y <= lk.y1)) block[q] = 1;
    }
    const pad = GS * 0.5 + 3 / z;
    for (const r of [...marks.map((m) => m.r), ...names]) {
      const ext = Math.hypot(r.hw, r.hh) + pad + GS;
      const i0 = Math.max(0, Math.floor((r.cx - ext) / GS));
      const i1 = Math.min(GW - 1, Math.ceil((r.cx + ext) / GS));
      const j0 = Math.max(0, Math.floor((r.cy - ext) / GS));
      const j1 = Math.min(GH - 1, Math.ceil((r.cy + ext) / GS));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (inR(i * GS, j * GS, r, pad)) block[j * GW + i] = 1;
    }
    const DG = GS * Math.SQRT2;
    /** distance from each cell of region r to the nearest ground it may not letter over (chamfer) */
    const distance = (ri: number) => {
      for (let q = 0; q < N; q++) {
        const i = q % GW;
        const j = (q / GW) | 0;
        const ok = t.region[q] === ri && t.water[q] !== 1 && t.E[q] > 0 && !block[q] && i > 0 && j > 0 && i < GW - 1 && j < GH - 1;
        D[q] = ok ? 1e9 : 0;
      }
      for (let j = 1; j < GH - 1; j++)
        for (let i = 1; i < GW - 1; i++) {
          const q = j * GW + i;
          if (!D[q]) continue;
          D[q] = Math.min(D[q], D[q - 1] + GS, D[q - GW] + GS, D[q - GW - 1] + DG, D[q - GW + 1] + DG);
        }
      for (let j = GH - 2; j > 0; j--)
        for (let i = GW - 2; i > 0; i--) {
          const q = j * GW + i;
          if (!D[q]) continue;
          D[q] = Math.min(D[q], D[q + 1] + GS, D[q + GW] + GS, D[q + GW + 1] + DG, D[q + GW - 1] + DG);
        }
    };
    const dAt = (x: number, y: number) => (x < 0 || y < 0 || x > MAP_W || y > MAP_H ? 0 : D[cellOf(x, y)]);

    const ROTS = [0, -4, 4, -8, 8, -12, 12, -16, 16, -22, 22, -30, 30, -40, -55, -70, -80, -90];
    const LH = 1.45;
    for (const el of rlabels) {
      const sp = el.firstElementChild as HTMLElement | null;
      const ri = REGION_ORDER.indexOf(el.dataset.rlabel as RegionId);
      if (!sp || ri < 0) continue;
      const name = el.dataset.name ?? sp.textContent ?? '';
      // the size and spacing set in the stylesheet are the most a name gets
      sp.style.fontSize = '';
      sp.style.letterSpacing = '';
      sp.style.paddingLeft = '';
      const cs = getComputedStyle(sp);
      const fs0 = parseFloat(cs.fontSize);
      const ls0 = (parseFloat(cs.letterSpacing) || 0) / fs0;
      // ways to set the name: one line, or broken where the two lines come out most even
      const words = name.split(/\s+/);
      const sets: string[][] = [[name]];
      if (words.length > 1) {
        let bestSplit: string[] | null = null;
        for (let k = 1; k < words.length; k++) {
          const s = [words.slice(0, k).join(' '), words.slice(k).join(' ')];
          if (!bestSplit || Math.max(...s.map((v) => v.length)) < Math.max(...bestSplit.map((v) => v.length))) bestSplit = s;
        }
        sets.push(bestSplit!);
      }
      // advance of each line at 1px, without spacing
      sp.style.fontSize = '100px';
      sp.style.letterSpacing = '0';
      sp.style.paddingLeft = '0';
      const metric = sets.map((lines) =>
        lines.map((ln) => {
          sp.textContent = ln;
          return { a: sp.offsetWidth / 100, n: [...ln].length };
        }),
      );
      sp.textContent = name;
      sp.style.fontSize = '';
      sp.style.letterSpacing = '';
      sp.style.paddingLeft = '';
      if (!metric[0][0].a) continue;

      distance(ri);
      // the middle of the ground the name may use: a name off to one side reads as a note, not a title
      let gx = 0;
      let gy = 0;
      let gn = 0;
      for (let q = 0; q < N; q++)
        if (D[q] > 0) {
          gx += q % GW;
          gy += (q / GW) | 0;
          gn++;
        }
      gx = (gx / (gn || 1)) * GS;
      gy = (gy / (gn || 1)) * GS;
      const reach = Math.sqrt((gn * GS * GS) / Math.PI) || 1;
      const minFs = mobile ? 7 : 9;
      type Style = { fs: number; ls: number; set: number; hw: number; hh: number; m: number; base: number };
      const styles: Style[] = [];
      for (const f of [1, 0.9, 0.8, 0.72])
        for (const kl of [1, 0.75, 0.5])
          sets.forEach((_, si) => {
            const fs = Math.max(fs0 * f, Math.min(fs0, minFs));
            if (f < 1 && fs0 * f < minFs && fs0 * (f + 0.1) <= minFs) return;
            const ls = ls0 * kl;
            const wpx = fs * Math.max(...metric[si].map((m) => m.a + (m.n - 1) * ls));
            const hpx = fs * (0.74 + LH * (metric[si].length - 1));
            // a small chart (the phone) has less room for margins than a large one
            const m = (mobile ? fs * 0.35 + 2 : fs * 0.55 + 5) / z;
            styles.push({ fs, ls, set: si, hw: wpx / 2 / z, hh: hpx / 2 / z, m, base: 10 * (fs / fs0) + 3 * kl - (si ? 2.2 : 0) });
          });
      styles.sort((a, b) => b.base - a.base);

      let best: { s: Style; x: number; y: number; deg: number; score: number } | null = null;
      for (const s of styles) {
        if (best && s.base + 0.8 <= best.score) continue;
        const step = Math.max(GS, Math.min(s.hh, 12));
        const n = Math.max(1, Math.ceil((2 * s.hw) / step));
        const need = Math.hypot(s.hh, s.hw / n) + s.m;
        for (let j = 1; j < GH - 1; j += 2)
          for (let i = 1; i < GW - 1; i += 2) {
            const q = j * GW + i;
            if (D[q] < need) continue;
            const cx = i * GS;
            const cy = j * GS;
            const off = Math.min(1.5, Math.hypot(cx - gx, cy - gy) / reach);
            for (const deg of ROTS) {
              const pen = Math.pow(Math.abs(deg) / 18, 1.3) + off;
              if (best && s.base - pen + 0.8 <= best.score) continue;
              const c = Math.cos((deg * Math.PI) / 180);
              const sn = Math.sin((deg * Math.PI) / 180);
              let room = Infinity;
              for (let k = 0; k <= n && room >= 0; k++) {
                const u = -s.hw + (2 * s.hw * k) / n;
                room = Math.min(room, dAt(cx + u * c, cy + u * sn) - need);
              }
              if (room < 0) continue;
              const score = s.base - pen + 0.8 * Math.min(1, room / (s.m * 2));
              if (!best || score > best.score) best = { s, x: cx, y: cy, deg, score };
            }
          }
      }
      if (!best) {
        // nothing fits with a margin: the smallest setting, level, where the region is widest
        let q0 = 0;
        for (let q = 0; q < N; q++) if (D[q] > D[q0]) q0 = q;
        const s = styles[styles.length - 1];
        best = { s, x: (q0 % GW) * GS, y: ((q0 / GW) | 0) * GS, deg: 0, score: 0 };
      }
      const s = best.s;
      sp.textContent = sets[s.set].join('\n');
      sp.style.fontSize = `${s.fs.toFixed(2)}px`;
      sp.style.letterSpacing = `${s.ls.toFixed(3)}em`;
      sp.style.paddingLeft = `${s.ls.toFixed(3)}em`;
      el.style.setProperty('--rot', `${best.deg}deg`);
      el.dataset.x = best.x.toFixed(1);
      el.dataset.y = best.y.toFixed(1);
    }
    camKey = '';
  };

  /* ----- sizing ----- */
  const resize = () => {
    const r = stage.getBoundingClientRect();
    if (!r.width || !T) return;
    W = r.width;
    H = r.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    sizeKey = `${W}|${H}|${dpr}|${mq.matches}`;
    layoutLabels();
    overview = null;
    details.clear();
    flight?.kill();
    flight = null;
    Object.assign(cam, current ? regionCam(current) : overviewCam());
    if (current) {
      details.set(current, bake(cam, true));
      for (const id of REGION_ORDER) fade[id] = id === current ? 1 : 0;
    }
    camKey = '';
    kick();
  };

  /* ----- project HTML onto the chart ----- */
  const project = () => {
    const key = `${cam.x.toFixed(2)}|${cam.y.toFixed(2)}|${cam.z.toFixed(4)}|${W}|${H}`;
    if (key === camKey) return;
    camKey = key;
    for (const el of anchored) {
      const x = Number(el.dataset.x);
      const y = Number(el.dataset.y);
      el.style.transform = `translate3d(${((x - cam.x) * cam.z + W / 2).toFixed(1)}px,${((y - cam.y) * cam.z + H / 2).toFixed(1)}px,0)`;
    }
  };

  /* ----- one frame ----- */
  let mistT = 0;
  const frame = (now: number) => {
    if (!T || !W) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = reduced ? 0 : (now - t0) / 1000;
    mistT += reduced ? 0 : dt;
    if (!overview || overview.key !== sizeKey) overview = bake(overviewCam(), false);

    // hover and focus weights ease towards their targets
    let moving = false;
    for (let r = 0; r < NR; r++) {
      const id = REGION_ORDER[r];
      const hT = !current && hover === r ? 1 : 0;
      const fT = current === id ? 1 : 0;
      const kH = reduced ? 1 : 1 - Math.exp(-dt * 9);
      const kF = reduced ? 1 : 1 - Math.exp(-dt * 3.2);
      hoverW[r] += (hT - hoverW[r]) * kH;
      focusW[r] += (fT - focusW[r]) * kF;
      if (Math.abs(hT - hoverW[r]) > 0.002 || Math.abs(fT - focusW[r]) > 0.002) moving = true;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const drawLayer = (L: Layer, a: number) => {
      const s = cam.z / L.cam.z;
      const dx = (W / 2 - (W / 2) * s + (L.cam.x - cam.x) * cam.z) * dpr;
      const dy = (H / 2 - (H / 2) * s + (L.cam.y - cam.y) * cam.z) * dpr;
      ctx.globalAlpha = a;
      ctx.drawImage(L.c, dx, dy, L.c.width * s, L.c.height * s);
      ctx.globalAlpha = 1;
    };
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    drawLayer(overview, 1);
    for (const id of REGION_ORDER) {
      const L = details.get(id);
      if (L && fade[id] > 0.003) drawLayer(L, fade[id]);
    }

    const k = cam.z * dpr;
    const ox = (W / 2 - cam.x * cam.z) * dpr;
    const oy = (H / 2 - cam.y * cam.z) * dpr;
    const css = 1 / cam.z;
    ctx.setTransform(k, 0, 0, k, ox, oy);

    // a region under the pointer warms with its own tincture
    for (let r = 0; r < NR; r++) {
      if (hoverW[r] < 0.003) continue;
      ctx.globalAlpha = 0.1 * hoverW[r];
      ctx.drawImage(insides[r], 0, 0, GW, GH, -GS / 2, -GS / 2, GW * GS, GH * GS);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = rgba(GOLD, 0.5 * hoverW[r]);
      ctx.lineWidth = 1.2 * css;
      ctx.stroke(T.outline[r]);
    }

    // everything outside the chosen region sinks into the dusk
    let maxF = 0;
    for (let r = 0; r < NR; r++) maxF = Math.max(maxF, focusW[r]);
    if (maxF > 0.003) {
      const key = Array.from(focusW, (v) => v.toFixed(3)).join(',');
      if (key !== dimKey) {
        dimKey = key;
        const d = dimC.getContext('2d')!;
        d.globalCompositeOperation = 'source-over';
        d.clearRect(0, 0, GW, GH);
        d.fillStyle = '#04060b';
        d.fillRect(0, 0, GW, GH);
        d.globalCompositeOperation = 'destination-out';
        for (let r = 0; r < NR; r++) {
          if (focusW[r] < 0.003) continue;
          d.globalAlpha = focusW[r] / maxF;
          d.drawImage(insides[r], 0, 0);
        }
        d.globalAlpha = 1;
        d.globalCompositeOperation = 'source-over';
      }
      // dim only what is painted: the open sea is the page itself and stays as it is
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = 0.64 * maxF;
      ctx.drawImage(dimC, 0, 0, GW, GH, -GS / 2, -GS / 2, GW * GS, GH * GS);
      // beyond the chart's edge too
      ctx.fillStyle = '#04060b';
      ctx.beginPath();
      ctx.rect(-6000, -6000, MAP_W + 12000, MAP_H + 12000);
      ctx.rect(-GS / 2, -GS / 2, GW * GS, GH * GS);
      ctx.fill('evenodd');
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      for (let r = 0; r < NR; r++) {
        if (focusW[r] < 0.003) continue;
        ctx.strokeStyle = rgba(GOLD, 0.16 * focusW[r]);
        ctx.lineWidth = 6 * css;
        ctx.stroke(T.outline[r]);
        ctx.strokeStyle = rgba([244, 226, 180], 0.75 * focusW[r]);
        ctx.lineWidth = 1.2 * css;
        ctx.stroke(T.outline[r]);
      }
    }

    // mist drifting low over the country, thicker over the Hush
    ctx.setTransform(k, 0, 0, k, ox, oy);
    for (let i = 0; i < 5; i++) {
      // the mist stays over the land, so it never spills onto the open sea behind the title
      const mx = 820 + ((mistT * (6 + i * 2.5) + i * 260) % 860);
      const my = [170, 270, 520, 760, 930][i] + Math.sin(mistT * 0.08 + i) * 24;
      const r = [300, 280, 300, 260, 280][i];
      const edge = Math.min(1, (mx - 820) / 160, (1680 - mx) / 160);
      ctx.save();
      ctx.translate(mx, my);
      ctx.scale(1, 0.32);
      const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, rgba([190, 202, 226], (i < 2 ? 0.09 : 0.05) * Math.max(0, edge)));
      gr.addColorStop(1, rgba([190, 202, 226], 0));
      ctx.fillStyle = gr;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }

    // the Still Lake at dusk: the water does not move, but the reflection does
    {
      const L = LAKE;
      const near = 0.5 + 0.5 * focusW[REGION_ORDER.indexOf('hush')];
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(L.x, L.y, L.rx * 0.92, L.ry * 0.9, 0, 0, Math.PI * 2);
      ctx.clip();
      const door = 0.5 + 0.5 * Math.sin(t * 0.45);
      const gr = ctx.createLinearGradient(L.x, L.y - L.ry, L.x, L.y + L.ry);
      gr.addColorStop(0, rgba([239, 200, 196], 0));
      gr.addColorStop(0.5, rgba([239, 214, 206], (0.18 + 0.22 * door) * near));
      gr.addColorStop(1, rgba([239, 200, 196], 0));
      ctx.fillStyle = gr;
      ctx.fillRect(L.x - 4.5 - door * 1.5, L.y - L.ry, 9 + door * 3, L.ry * 2);
      ctx.strokeStyle = rgba(SILVER, 0.22 * near);
      ctx.lineWidth = 0.7 * css;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const yy = L.y - L.ry * 0.7 + i * ((L.ry * 1.4) / 6);
        const w = 10 + ((i * 37) % 13);
        const xx = L.x - L.rx * 0.6 + ((i * 53) % (L.rx * 1.2)) + Math.sin(t * 0.3 + i) * 4;
        ctx.moveTo(xx, yy);
        ctx.lineTo(xx + w, yy);
      }
      ctx.stroke();
      ctx.restore();
    }

    // the Briar Gate: a faint green that does not belong to this world
    {
      const b = PLACE_SPOTS.briar;
      const pulse = 0.6 + 0.4 * Math.sin(t * 0.7);
      const near = 0.45 + 0.55 * focusW[REGION_ORDER.indexOf('merenne')];
      const gr = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 34);
      gr.addColorStop(0, rgba([143, 207, 124], 0.28 * pulse * near));
      gr.addColorStop(1, rgba([143, 207, 124], 0));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = gr;
      ctx.fillRect(b.x - 34, b.y - 34, 68, 68);
      ctx.globalCompositeOperation = 'source-over';
    }

    // the chosen place: a gold ring
    if (selPlace && st.ring > 0) {
      const p = PLACE_SPOTS[selPlace];
      ctx.beginPath();
      ctx.arc(p.x, p.y, (22 + (reduced ? 0 : Math.sin(t * 1.4) * 1.5)) * css, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * st.ring);
      ctx.strokeStyle = rgba([244, 226, 180], 0.9);
      ctx.lineWidth = 1.2 * css;
      ctx.stroke();
    }

    // first view: the chart comes out of the dusk from the middle of the kingdom
    if (st.reveal < 1) {
      const R = 80 + st.reveal * 1500;
      ctx.globalCompositeOperation = 'destination-in';
      const gr = ctx.createRadialGradient(1150, 560, Math.max(0, R - 360), 1150, 560, R);
      gr.addColorStop(0, 'rgba(0,0,0,1)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(-2000, -2000, MAP_W + 4000, MAP_H + 4000);
      ctx.globalCompositeOperation = 'source-over';
    }

    project();
    root.classList.toggle('is-drawn', st.reveal > 0.55);
    return moving;
  };

  const loop = (now: number) => {
    raf = 0;
    const moving = frame(now);
    if (visible && (!reduced || moving || flight)) raf = requestAnimationFrame(loop);
  };
  function kick() {
    if (!raf && visible) raf = requestAnimationFrame(loop);
  }

  /* ----- flights ----- */
  const fly = (to: Cam, dip: number, duration: number, onDone?: () => void) => {
    flight?.kill();
    const from = { ...cam };
    const lz0 = Math.log(from.z);
    const lz1 = Math.log(to.z);
    if (reduced || duration === 0) {
      Object.assign(cam, to);
      flight = null;
      onDone?.();
      kick();
      return;
    }
    const tw = { p: 0 };
    flight = gsap.to(tw, {
      p: 1,
      duration,
      ease: 'power3.inOut',
      onUpdate: () => {
        const p = tw.p;
        const z = Math.exp(lz0 + (lz1 - lz0) * p - dip * Math.sin(Math.PI * p));
        // move in screen space so the point we fly to slides in at an even pace
        const a = (1 / from.z - 1 / z) / (1 / from.z - 1 / to.z || 1);
        const w = Math.abs(lz1 - lz0) > 0.05 && !dip ? clamp01(a) : p;
        cam.x = from.x + (to.x - from.x) * w;
        cam.y = from.y + (to.y - from.y) * w;
        cam.z = z;
        kick();
      },
      onComplete: () => {
        flight = null;
        onDone?.();
        kick();
      },
    });
    kick();
  };

  /* ----- banners ----- */
  const bannerOf = (id: RegionId) => banners.find((b) => b.dataset.banner === id)!;
  /** every change of region counts up: a banner waiting for the old one to roll up opens only if it is still the latest */
  let bannerSeq = 0;
  const rollUp = (b: HTMLElement, done?: () => void) => {
    gsap.killTweensOf(b);
    if (reduced) {
      b.style.setProperty('--u', '0');
      b.hidden = true;
      done?.();
      return;
    }
    gsap.to(b, {
      '--u': 0,
      duration: 0.45,
      ease: 'power2.in',
      onComplete: () => {
        b.hidden = true;
        done?.();
      },
    });
  };
  const unroll = (b: HTMLElement, delay: number, focus: boolean) => {
    b.hidden = false;
    const hang = b.querySelector<HTMLElement>('[data-hang]');
    const parts = b.querySelectorAll<HTMLElement>('[data-ban-part]');
    gsap.killTweensOf(b);
    if (reduced) {
      b.style.setProperty('--u', '1');
      gsap.set(parts, { opacity: 1, y: 0 });
    } else {
      b.style.setProperty('--u', '0');
      gsap.set(parts, { opacity: 0, y: 10 });
      gsap.to(b, { '--u': 1, duration: 1.05, delay, ease: 'power2.out' });
      gsap.to(parts, { opacity: 1, y: 0, duration: 0.7, delay: delay + 0.35, stagger: 0.07, ease: 'power2.out' });
      if (hang) gsap.fromTo(hang, { rotate: 1.6 }, { rotate: 0, duration: 2.6, delay: delay + 0.2, ease: 'elastic.out(1, 0.35)' });
    }
    if (focus) {
      const h = b.querySelector<HTMLElement>('[data-ban-title]');
      window.setTimeout(() => h?.focus({ preventScroll: true }), reduced ? 0 : (delay + 0.4) * 1000);
    }
  };

  /* ----- choosing ----- */
  const showPlaces = (id: RegionId | null, delay: number) => {
    let n = 0;
    for (const el of places) {
      const on = el.dataset.region === id;
      if (on) {
        el.style.setProperty('--delay', `${(delay + n++ * 0.12).toFixed(2)}s`);
        el.classList.add('is-shown');
      } else {
        el.style.setProperty('--delay', '0s');
        el.classList.remove('is-shown');
      }
    }
  };
  const setPlace = (id: PlaceId | null) => {
    selPlace = id;
    for (const el of places) {
      const on = el.dataset.place === id;
      el.classList.toggle('is-on', on);
      el.querySelector('button')?.setAttribute('aria-pressed', String(on));
    }
    for (const li of listItems) li.classList.toggle('is-on', li.dataset.placeItem === id);
    gsap.killTweensOf(st, 'ring');
    if (!id || reduced) st.ring = id ? 1 : 0;
    else {
      st.ring = 0;
      gsap.to(st, { ring: 1, duration: 0.8, ease: 'power2.out', onUpdate: kick });
    }
    kick();
  };

  const ensureDetail = (id: RegionId, c: Cam) => {
    const L = details.get(id);
    if (L && L.key === sizeKey && Math.abs(L.cam.z - c.z) < 1e-3 && Math.abs(L.cam.x - c.x) < 0.5 && Math.abs(L.cam.y - c.y) < 0.5) return;
    details.set(id, bake(c, true));
    // keep two at most
    for (const k of [...details.keys()]) if (details.size > 2 && k !== id && k !== current) details.delete(k);
  };

  const revealStage = () => {
    const r = stage.getBoundingClientRect();
    if (r.top > -40 && r.bottom < window.innerHeight + 40) return;
    const lenis = getLenis();
    const y = window.scrollY + r.top - Math.max(0, (window.innerHeight - r.height) / 2);
    if (lenis) lenis.scrollTo(y, { duration: 1 });
    else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  };

  const select = (id: RegionId, opts: { focus?: boolean } = {}) => {
    if (!T) return;
    if (id === current) return;
    const prev = current;
    current = id;
    hover = -1;
    root.classList.add('is-zoomed');
    root.dataset.region = id;
    legendBtns.forEach((b) => b.setAttribute('aria-expanded', String(b.dataset.regionBtn === id)));
    setPlace(null);
    showPlaces(null, 0);
    revealStage();
    const to = regionCam(id);
    ensureDetail(id, to);
    const dur = prev ? 1.5 : 1.35;
    // the sharper chart fades in as we arrive; the old one fades out as we leave
    for (const r of REGION_ORDER) {
      gsap.killTweensOf(fade, r);
      if (r === id) gsap.to(fade, { [r]: 1, duration: reduced ? 0 : dur * 0.45, delay: reduced ? 0 : dur * 0.55, ease: 'sine.inOut', onUpdate: kick });
      else if (fade[r] > 0) gsap.to(fade, { [r]: 0, duration: reduced ? 0 : dur * 0.35, ease: 'sine.in', onUpdate: kick });
    }
    fly(to, prev ? 0.35 : 0, dur, () => showPlaces(id, 0.05));
    const b = bannerOf(id);
    const seq = ++bannerSeq;
    if (prev) rollUp(bannerOf(prev), () => seq === bannerSeq && unroll(b, 0.05, !!opts.focus));
    else unroll(b, reduced ? 0 : 0.45, !!opts.focus);
  };

  const back = () => {
    if (!current) return;
    const prev = current;
    current = null;
    bannerSeq++;
    root.classList.remove('is-zoomed');
    delete root.dataset.region;
    legendBtns.forEach((b) => b.setAttribute('aria-expanded', 'false'));
    setPlace(null);
    showPlaces(null, 0);
    const hadFocus = root.contains(document.activeElement) && document.activeElement !== document.body;
    rollUp(bannerOf(prev));
    for (const r of REGION_ORDER) {
      gsap.killTweensOf(fade, r);
      gsap.to(fade, { [r]: 0, duration: reduced ? 0 : 0.6, ease: 'sine.in', onUpdate: kick });
    }
    fly(overviewCam(), 0, 1.2);
    if (hadFocus) legendBtns.find((b) => b.dataset.regionBtn === prev)?.focus({ preventScroll: true });
  };

  /* ----- input ----- */
  legendBtns.forEach((b) => {
    const id = b.dataset.regionBtn as RegionId;
    b.addEventListener('click', () => select(id, { focus: true }));
    b.addEventListener('pointerenter', () => {
      hover = REGION_ORDER.indexOf(id);
      kick();
    });
    b.addEventListener('pointerleave', () => {
      hover = -1;
      kick();
    });
    b.addEventListener('focus', () => {
      hover = REGION_ORDER.indexOf(id);
      kick();
    });
    b.addEventListener('blur', () => {
      hover = -1;
      kick();
    });
  });
  /** on a phone the banner lies under the chart: going back to the kingdom brings the chart up again */
  const scrollToStage = () => {
    const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76;
    const y = Math.max(0, window.scrollY + stage.getBoundingClientRect().top - head - 8);
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(y, { duration: reduced ? 0 : 1, immediate: reduced });
    else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  };
  root.querySelectorAll<HTMLButtonElement>('[data-back]').forEach((b) =>
    b.addEventListener('click', () => {
      back();
      if (mq.matches) scrollToStage();
    }),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) =>
    b.addEventListener('click', () => {
      select(b.dataset.go as RegionId);
      // keep the keyboard where it was: on the same control of the new banner
      const which = b.dataset.step;
      window.setTimeout(() => current && bannerOf(current).querySelector<HTMLElement>(`[data-step="${which}"]`)?.focus({ preventScroll: true }), reduced ? 0 : 600);
    }),
  );
  places.forEach((el) => {
    const id = el.dataset.place as PlaceId;
    const fn = () => setPlace(selPlace === id ? null : id);
    el.querySelector('button')?.addEventListener('click', fn);
    el.querySelector('[data-mark]')?.addEventListener('click', fn);
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && current) {
      e.preventDefault();
      back();
    }
  });

  const toMap = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    return { x: (e.clientX - r.left - W / 2) / cam.z + cam.x, y: (e.clientY - r.top - H / 2) / cam.z + cam.y };
  };
  const landRegion = (x: number, y: number) => {
    if (!T || x < 0 || y < 0 || x > MAP_W || y > MAP_H) return -1;
    if (T.at(x, y) < 0.002 && !ISLES.some(([ix, iy, ir]) => Math.hypot(x - ix, y - iy) < ir * 1.6)) return -1;
    return T.regionAt(x, y);
  };
  const onOverlay = (e: Event) => !!(e.target as HTMLElement).closest('button, [data-card], [data-mark]');
  stage.addEventListener('pointermove', (e) => {
    if (!T || flight) return;
    const { x, y } = toMap(e);
    const r = onOverlay(e) ? -1 : landRegion(x, y);
    const target = r >= 0 && REGION_ORDER[r] !== current ? r : -1;
    stage.classList.toggle('is-pointing', target >= 0);
    if (!current && target !== hover) {
      hover = target;
      legendBtns.forEach((b) => b.classList.toggle('is-hover', REGION_ORDER.indexOf(b.dataset.regionBtn as RegionId) === hover));
      rlabels.forEach((l) => l.classList.toggle('is-hover', REGION_ORDER.indexOf(l.dataset.rlabel as RegionId) === hover));
      kick();
    }
  });
  stage.addEventListener('pointerleave', () => {
    stage.classList.remove('is-pointing');
    if (hover >= 0 && !current) {
      hover = -1;
      legendBtns.forEach((b) => b.classList.remove('is-hover'));
      rlabels.forEach((l) => l.classList.remove('is-hover'));
      kick();
    }
  });
  stage.addEventListener('click', (e) => {
    if (!T || onOverlay(e)) return;
    const { x, y } = toMap(e as PointerEvent);
    const r = landRegion(x, y);
    if (r >= 0 && REGION_ORDER[r] !== current) select(REGION_ORDER[r]);
  });

  /* ----- start ----- */
  const ensure = () => {
    if (T) return;
    T = buildTerrain();
    regionBox = REGION_ORDER.map((_, r) => {
      const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
      for (let q = 0; q < GW * GH; q++) {
        if (T!.region[q] !== r || T!.water[q] === 1 || T!.E[q] <= 0) continue;
        const x = (q % GW) * GS;
        const y = ((q / GW) | 0) * GS;
        b.x0 = Math.min(b.x0, x);
        b.x1 = Math.max(b.x1, x);
        b.y0 = Math.min(b.y0, y);
        b.y1 = Math.max(b.y1, y);
      }
      return b;
    });
    buildMasks(T);
    buildColour(T);
    if (import.meta.env.DEV) {
      for (const [id, p] of Object.entries(PLACE_SPOTS)) {
        const r = REGION_ORDER[T.regionAt(p.x, p.y)];
        if (r !== p.region) console.warn(`[kingdom map] ${id} lies in ${r}, not ${p.region}`);
      }
    }
    resize();
  };
  const begin = () => {
    if (started) return;
    started = true;
    ensure();
    if (reduced) {
      st.reveal = 1;
      kick();
      return;
    }
    gsap.to(st, { reveal: 1, duration: 2.4, ease: 'power2.out', onUpdate: kick });
  };

  whenVisible(root, (v) => v && ensure(), '600px');
  whenVisible(
    stage,
    (v) => {
      visible = v;
      if (v) {
        last = performance.now();
        kick();
      }
    },
    '0px',
  );
  const io = new IntersectionObserver(
    (en) => {
      if (en.some((e) => e.isIntersecting)) {
        begin();
        io.disconnect();
      }
    },
    { threshold: 0.3 },
  );
  io.observe(stage);

  let rt = 0;
  new ResizeObserver(() => {
    clearTimeout(rt);
    rt = window.setTimeout(() => T && resize(), 140);
  }).observe(stage);
  mq.addEventListener('change', () => T && resize());
  // names are measured in their own face: fit them again once it has arrived
  document.fonts?.ready.then(() => {
    if (!T || !W) return;
    layoutLabels();
    kick();
  });

}
