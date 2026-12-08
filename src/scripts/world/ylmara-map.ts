import { gsap, reduced, whenVisible } from '../core';
import { mulberry32 } from '../rand';
import { MAP_H, MAP_W, PLACE_SPOTS, type PlaceSpot } from '~/components/world/ylmara/map-places';

/**
 * The map of Ylmara, drawn in Canvas from seeded noise, so it is the same on every visit.
 * Terrain: a land on a sea, with relief shading, contour lines, forests as stipple, the Mirror Fens as pools
 * and reeds, rivers found by letting rain run downhill, villages joined by dotted roads.
 * Under the land runs the network of veins (space colonisation, rooted in Vael Hollow): by day it is hidden,
 * at night it glows, breathes and carries light, and grows out to three places that only show after dark.
 */

type Rgb = [number, number, number];
type Attr = { x: number; y: number };

const MURRAY = 2.05;
const W_TIP = 0.4;
const WB_MAX = 15;
const WB_STEP = 1.28;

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
const ramp = (stops: [number, string][], t: number): Rgb => {
  const s = stops.map(([p, c]) => [p, hex(c)] as [number, Rgb]);
  if (t <= s[0][0]) return s[0][1];
  for (let i = 1; i < s.length; i++) if (t <= s[i][0]) return mix(s[i - 1][1], s[i][1], (t - s[i - 1][0]) / (s[i][0] - s[i - 1][0]));
  return s[s.length - 1][1];
};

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
      case 0: return x + y;
      case 1: return -x + y;
      case 2: return x - y;
      case 3: return -x - y;
      case 4: return x;
      case 5: return -x;
      case 6: return y;
      default: return -y;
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

const GS = 4; // grid step in map units
const GW = MAP_W / GS + 1;
const GH = MAP_H / GS + 1;
const FENS = { x: 300, y: 870, r: 235 };
const HUB = { x: PLACE_SPOTS.vael.x, y: PLACE_SPOTS.vael.y };
/** small islands off the coast */
const ISLES: [number, number, number][] = [
  [1490, 150, 24],
  [1450, 985, 34],
  [55, 610, 20],
  [1150, 1050, 26],
  [690, 1060, 18],
];

/** regions the day veins leave empty: the night grows into them */
const NIGHT_ZONES: { x: number; y: number; r: number }[] = [
  { x: PLACE_SPOTS.lastdoor.x, y: PLACE_SPOTS.lastdoor.y, r: 150 },
  { x: PLACE_SPOTS.tangle.x, y: PLACE_SPOTS.tangle.y, r: 175 },
  { x: PLACE_SPOTS.smugglers.x, y: PLACE_SPOTS.smugglers.y, r: 100 },
  { x: 1270, y: 480, r: 80 },
  { x: PLACE_SPOTS.llanfoddi.x, y: PLACE_SPOTS.llanfoddi.y, r: 70 },
];
/** the quiet glade: the veins grow round it, never into it */
const QUIET = PLACE_SPOTS.tawel;
const inQuiet = (x: number, y: number, pad = 0) => (x - QUIET.x) ** 2 + (y - QUIET.y) ** 2 < (QUIET.r + pad) ** 2;
const inNight = (x: number, y: number, pad = 0) => NIGHT_ZONES.some((z) => (x - z.x) ** 2 + (y - z.y) ** 2 < (z.r + pad) ** 2);

export interface Terrain {
  E: Float32Array;
  /** 0 land, 1 sea, 2 lake or pool */
  water: Uint8Array;
  forest: Float32Array;
  marsh: Float32Array;
  rivers: { pts: [number, number][]; w: number[] }[];
  settlements: { x: number; y: number; size: 0 | 1 | 2 }[];
  roads: [number, number][][];
  trail: [number, number][];
  at: (x: number, y: number) => number;
  waterAt: (x: number, y: number) => number;
}

function buildTerrain(): Terrain {
  const { n2, fbm } = makeNoise(4113);
  const rnd = mulberry32(77);
  const E = new Float32Array(GW * GH);
  const forest = new Float32Array(GW * GH);
  const marsh = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const x = i * GS;
      const y = j * GS;
      const wx = x + fbm(x / 320, y / 320, 3) * 190 + fbm(x / 95, y / 95, 2) * 40;
      const wy = y + fbm(x / 320 + 7, y / 320 + 3, 3) * 160 + fbm(x / 95 + 3, y / 95 - 5, 2) * 40;
      const d = Math.hypot((wx - 800) / 660, (wy - 545) / 425);
      // c > 0 is land: bays, headlands and a few islands come from the noise
      let c = 1 - d + fbm(x / 290, y / 290, 4) * 0.85 + fbm(x / 80, y / 80, 3) * 0.16;
      for (const [ix, iy, ir] of ISLES) c += 0.5 * Math.exp(-((Math.hypot(x - ix, y - iy) / ir) ** 2)) * (1 + fbm(x / 30, y / 30, 2));
      let e = c > 0 ? 0.025 + 0.15 * smooth(0, 0.55, c) + fbm(x / 230 + 3, y / 230, 3) * 0.05 + fbm(x / 60, y / 60, 2) * 0.012 : c * 0.55;
      // the hills along the north, rough and ridged
      const hill = Math.exp(-(((y - 250) / 165) ** 2)) * smooth(140, 360, x) * (1 - smooth(1150, 1380, x));
      e += hill * smooth(-0.05, 0.3, c) * (0.12 + 0.3 * (1 - Math.abs(n2(x / 120, y / 120))) * (0.6 + 0.4 * fbm(x / 300, y / 300)));
      // Vael Hollow: a bowl in the hills with a raised rim
      const dv = Math.hypot(x - HUB.x, y - HUB.y);
      e += 0.12 * Math.exp(-(((dv - 70) / 36) ** 2)) - 0.16 * Math.exp(-((dv / 52) ** 2));
      // the places stand on land
      for (const p of Object.values(PLACE_SPOTS)) {
        if (p.keep) continue;
        const dp = Math.hypot(x - p.x, y - p.y);
        e += Math.max(0, 0.085 - e) * Math.exp(-((dp / 120) ** 2));
      }
      // the Mirror Fens: flat, wet, barely above the sea
      const fm = Math.exp(-((Math.hypot(x - FENS.x, y - FENS.y) / FENS.r) ** 2) * 1.6);
      e = e * (1 - fm) + (0.028 + fbm(x / 60, y / 60, 2) * 0.02) * fm;
      // open sea in the north-west corner, where the map's title is printed
      e -= 0.45 * (1 - smooth(470, 600, x)) * (1 - smooth(165, 235, y));
      E[j * GW + i] = e;
      marsh[j * GW + i] = fm;
      const open = smooth(90, 210, Math.hypot(x - PLACE_SPOTS.seedfair.x, y - PLACE_SPOTS.seedfair.y));
      forest[j * GW + i] = smooth(-0.08, 0.12, fbm(x / 210 + 11, y / 210 - 4, 3)) * smooth(0.015, 0.05, e) * (1 - smooth(0.36, 0.5, e)) * (1 - fm * 1.4) * open;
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

  // rain runs downhill: priority flood from the sea gives every cell a way out, and fills the hollows (lakes)
  const N = GW * GH;
  const down = new Int32Array(N).fill(-1);
  const fill = new Float32Array(N);
  const done = new Uint8Array(N);
  const order: number[] = [];
  const heap: number[] = [];
  const key = fill;
  const push = (c: number) => {
    heap.push(c);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (key[heap[p]] <= key[heap[i]]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && key[heap[l]] < key[heap[m]]) m = l;
        if (r < heap.length && key[heap[r]] < key[heap[m]]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  for (let c = 0; c < N; c++) {
    const i = c % GW;
    const j = (c / GW) | 0;
    if (E[c] < 0 || i === 0 || j === 0 || i === GW - 1 || j === GH - 1) {
      fill[c] = E[c];
      done[c] = 1;
      push(c);
    }
  }
  while (heap.length) {
    const c = pop();
    order.push(c);
    const i = c % GW;
    const j = (c / GW) | 0;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ii = i + di;
        const jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= GW || jj >= GH) continue;
        const n = jj * GW + ii;
        if (done[n]) continue;
        done[n] = 1;
        // a little noise in the filled level keeps rivers out of dead straight lines across flats
        fill[n] = Math.max(E[n], fill[c] + 1e-5 * (1 + rnd()));
        down[n] = c;
        push(n);
      }
  }
  const water = new Uint8Array(N);
  for (let c = 0; c < N; c++) {
    if (E[c] < 0) water[c] = 1;
    else if (fill[c] - E[c] > 0.006) water[c] = 2;
  }
  // the fens: pools among the reeds
  const { fbm: fbm2 } = makeNoise(9001);
  for (let c = 0; c < N; c++) {
    if (water[c] || marsh[c] < 0.35) continue;
    const x = (c % GW) * GS;
    const y = ((c / GW) | 0) * GS;
    if (fbm2(x / 48, y / 48, 3) > 0.17 - (marsh[c] - 0.35) * 0.12) water[c] = 2;
  }
  // drop specks of lake that are too small to read
  const seen = new Uint8Array(N);
  for (let c = 0; c < N; c++) {
    if (water[c] !== 2 || seen[c]) continue;
    const comp: number[] = [c];
    seen[c] = 1;
    for (let k = 0; k < comp.length; k++) {
      const q = comp[k];
      const qi = q % GW;
      for (const n of [q - 1, q + 1, q - GW, q + GW]) {
        if (n < 0 || n >= N || seen[n] || water[n] !== 2) continue;
        if (Math.abs((n % GW) - qi) > 1) continue;
        seen[n] = 1;
        comp.push(n);
      }
    }
    if (comp.length < (marsh[c] > 0.35 ? 10 : 40)) for (const q of comp) water[q] = 0;
  }

  // flow accumulation, then rivers where enough water gathers
  const acc = new Float32Array(N);
  for (let k = order.length - 1; k >= 0; k--) {
    const c = order[k];
    if (water[c] === 1) continue;
    acc[c] += 1;
    if (down[c] >= 0) acc[down[c]] += acc[c];
  }
  const RIVER = 700;
  const isRiver = (c: number) => acc[c] > RIVER && water[c] !== 1;
  const traced = new Uint8Array(N);
  const rivers: Terrain['rivers'] = [];
  const hasUp = new Uint8Array(N);
  for (let c = 0; c < N; c++) if (isRiver(c) && down[c] >= 0) hasUp[down[c]] = 1;
  const sources: number[] = [];
  for (let c = 0; c < N; c++) if (isRiver(c) && !hasUp[c]) sources.push(c);
  sources.sort((a, b) => acc[b] - acc[a]);
  for (const s of sources) {
    // follow the water down to the sea or to the river it joins
    const cells: number[] = [];
    let c = s;
    while (c >= 0) {
      cells.push(c);
      if (traced[c] || water[c] === 1) break;
      traced[c] = 1;
      c = down[c];
    }
    if (cells.length < 14) continue;
    let P: [number, number][] = cells.map((q) => [(q % GW) * GS, ((q / GW) | 0) * GS]);
    let Wd = cells.map((q) => 0.5 + Math.sqrt(acc[q] / RIVER) * 0.6);
    // the grid gives straight runs at 45°: smooth them out, keeping both ends where they are
    for (let it = 0; it < 4; it++) {
      const np = P.map((p, k) => {
        if (k === 0 || k === P.length - 1) return p;
        let sx = 0;
        let sy = 0;
        let n = 0;
        for (let d = -3; d <= 3; d++) {
          const q = P[Math.max(0, Math.min(P.length - 1, k + d))];
          sx += q[0];
          sy += q[1];
          n++;
        }
        return [sx / n, sy / n] as [number, number];
      });
      P = np;
    }
    // then let it meander a little, more where it is wider
    P = P.map((p, k) => {
      if (k === 0 || k === P.length - 1) return p;
      const a = P[k - 1];
      const b = P[k + 1];
      const tx = b[0] - a[0];
      const ty = b[1] - a[1];
      const l = Math.hypot(tx, ty) || 1;
      const off = n2(p[0] / 38, p[1] / 38) * (3 + Wd[k] * 2.2) * Math.min(1, k / 6, (P.length - 1 - k) / 6);
      return [p[0] - (ty / l) * off, p[1] + (tx / l) * off];
    });
    for (let it = 0; it < 2; it++) {
      const np: [number, number][] = [P[0]];
      const nw: number[] = [Wd[0]];
      for (let k = 0; k < P.length - 1; k++) {
        const [ax, ay] = P[k];
        const [bx, by] = P[k + 1];
        np.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
        nw.push(Wd[k] * 0.75 + Wd[k + 1] * 0.25, Wd[k] * 0.25 + Wd[k + 1] * 0.75);
      }
      np.push(P[P.length - 1]);
      nw.push(Wd[Wd.length - 1]);
      P = np;
      Wd = nw;
    }
    rivers.push({ pts: P, w: Wd.map((v) => Math.min(v, 4)) });
  }

  const waterAt = (x: number, y: number) => {
    const i = Math.round(clamp01(x / MAP_W) * (GW - 1));
    const j = Math.round(clamp01(y / MAP_H) * (GH - 1));
    return water[j * GW + i];
  };

  // villages scattered over the dry land, more of them in the lowlands
  const settlements: Terrain['settlements'] = [];
  const named = [PLACE_SPOTS.ardwyn, PLACE_SPOTS.seedfair, PLACE_SPOTS.wenlow];
  settlements.push({ ...PLACE_SPOTS.ardwyn, size: 2 }, { ...PLACE_SPOTS.seedfair, size: 2 }, { ...PLACE_SPOTS.wenlow, size: 1 });
  for (let k = 0; k < 4000 && settlements.length < 62; k++) {
    const x = 60 + rnd() * (MAP_W - 120);
    const y = 60 + rnd() * (MAP_H - 120);
    const e = at(x, y);
    if (e < 0.03 || e > 0.42 || waterAt(x, y) || inNight(x, y, 20) || inQuiet(x, y, 30)) continue;
    if (Math.hypot(x - FENS.x, y - FENS.y) < 150) continue;
    if (Math.hypot(x - HUB.x, y - HUB.y) < 90) continue;
    if (rnd() < e * 1.6) continue;
    if (settlements.some((s) => Math.hypot(s.x - x, s.y - y) < 58)) continue;
    settlements.push({ x, y, size: rnd() < 0.2 ? 1 : 0 });
  }
  void named;

  // roads: a spanning tree between villages, avoiding water and the steepest ground
  const ok = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    for (let k = 1; k < 12; k++) {
      const x = a.x + ((b.x - a.x) * k) / 12;
      const y = a.y + ((b.y - a.y) * k) / 12;
      if (waterAt(x, y) || at(x, y) > 0.48 || at(x, y) < 0.01) return false;
    }
    return true;
  };
  const S = settlements.length;
  const inTree = new Uint8Array(S);
  const best = new Float64Array(S).fill(Infinity);
  const from = new Int32Array(S).fill(-1);
  const roads: [number, number][][] = [];
  const curve = (a: { x: number; y: number }, b: { x: number; y: number }): [number, number][] => {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const off = n2(mx / 90, my / 90) * len * 0.22;
    const cx = mx - ((b.y - a.y) / len) * off;
    const cy = my + ((b.x - a.x) / len) * off;
    const pts: [number, number][] = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      pts.push([(1 - t) ** 2 * a.x + 2 * (1 - t) * t * cx + t * t * b.x, (1 - t) ** 2 * a.y + 2 * (1 - t) * t * cy + t * t * b.y]);
    }
    return pts;
  };
  best[0] = 0;
  for (let it = 0; it < S; it++) {
    let u = -1;
    for (let k = 0; k < S; k++) if (!inTree[k] && (u < 0 || best[k] < best[u])) u = k;
    if (u < 0 || best[u] === Infinity) break;
    inTree[u] = 1;
    if (from[u] >= 0) roads.push(curve(settlements[from[u]], settlements[u]));
    for (let k = 0; k < S; k++) {
      if (inTree[k]) continue;
      const d = Math.hypot(settlements[k].x - settlements[u].x, settlements[k].y - settlements[u].y);
      if (d < best[k] && d < 260 && ok(settlements[u], settlements[k])) {
        best[k] = d;
        from[k] = u;
      }
    }
  }

  // the smugglers' trail: from the last village east to the gallery on the coast
  const sm = PLACE_SPOTS.smugglers;
  let startV = settlements[0];
  for (const s of settlements) if (s.x < sm.x - 120 && Math.hypot(s.x - sm.x, s.y - sm.y) < Math.hypot(startV.x - sm.x, startV.y - sm.y)) startV = s;
  const trail: [number, number][] = [];
  for (let k = 0; k <= 40; k++) {
    const t = k / 40;
    const x = startV.x + (sm.x - startV.x) * t;
    const y = startV.y + (sm.y - startV.y) * t + Math.sin(t * Math.PI * 3) * 14 * (1 - t);
    trail.push([x, y]);
  }

  return { E, water, forest, marsh, rivers, settlements, roads, trail, at, waterAt };
}

/** marching squares: line segments where the field crosses `level` */
function isoline(field: Float32Array, level: number, path: Path2D) {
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
      const top = (): [number, number] => [x + (a / (a - b)) * GS, y];
      const right = (): [number, number] => [x + GS, y + (b / (b - c)) * GS];
      const bottom = (): [number, number] => [x + (d / (d - c)) * GS, y + GS];
      const left = (): [number, number] => [x, y + (a / (a - d)) * GS];
      const seg = (p: [number, number], q: [number, number]) => {
        path.moveTo(p[0], p[1]);
        path.lineTo(q[0], q[1]);
      };
      switch (code) {
        case 1: case 14: seg(left(), bottom()); break;
        case 2: case 13: seg(bottom(), right()); break;
        case 3: case 12: seg(left(), right()); break;
        case 4: case 11: seg(top(), right()); break;
        case 5: seg(left(), top()); seg(bottom(), right()); break;
        case 6: case 9: seg(top(), bottom()); break;
        case 7: case 8: seg(left(), top()); break;
        case 10: seg(top(), right()); seg(left(), bottom()); break;
      }
    }
}

/* ---------- veins ---------- */

interface Net {
  x: number[];
  y: number[];
  parent: number[];
  dist: number[];
  night: boolean[];
  dx: number[];
  dy: number[];
  kids: number[][];
}

/** blue-noise points; the spacing may vary over the map (rOf) */
function poisson(rnd: () => number, minD: number, keep: (x: number, y: number) => boolean, tries: number, rOf: (x: number, y: number) => number = () => minD, maxD = minD) {
  const x0 = -20;
  const y0 = -20;
  const x1 = MAP_W + 20;
  const y1 = MAP_H + 20;
  const cell = minD / Math.SQRT2;
  const reach = Math.ceil(maxD / cell);
  const cols = Math.ceil((x1 - x0) / cell) + 1;
  const grid = new Map<number, Attr>();
  const out: Attr[] = [];
  for (let i = 0; i < tries; i++) {
    const x = x0 + rnd() * (x1 - x0);
    const y = y0 + rnd() * (y1 - y0);
    if (!keep(x, y)) continue;
    const cx = Math.floor((x - x0) / cell);
    const cy = Math.floor((y - y0) / cell);
    if (grid.has(cy * cols + cx)) continue;
    const rr = rOf(x, y);
    let ok = true;
    for (let j = cy - reach; j <= cy + reach && ok; j++)
      for (let i2 = cx - reach; i2 <= cx + reach; i2++) {
        const p = grid.get(j * cols + i2);
        if (p && (p.x - x) ** 2 + (p.y - y) ** 2 < rr * rr) {
          ok = false;
          break;
        }
      }
    if (!ok) continue;
    const p = { x, y };
    grid.set(cy * cols + cx, p);
    out.push(p);
  }
  return out;
}

function addNode(net: Net, x: number, y: number, parent: number, night: boolean, dx: number, dy: number) {
  const i = net.x.length;
  net.x.push(x);
  net.y.push(y);
  net.parent.push(parent);
  net.dist.push(parent < 0 ? 0 : net.dist[parent] + Math.hypot(x - net.x[parent], y - net.y[parent]));
  net.night.push(night);
  net.dx.push(dx);
  net.dy.push(dy);
  net.kids.push([]);
  if (parent >= 0) net.kids[parent].push(i);
  return i;
}

/** Space colonisation: every attractor pulls its nearest growing node; nodes step towards the sum of pulls. */
function colonise(net: Net, attrs: Attr[], o: { di: number; step: number; kill: number; keep?: number; jitter?: number; night: boolean; canGrow: (i: number) => boolean; rnd: () => number }) {
  const { di, rnd } = o;
  const di2 = di * di;
  const k2 = o.kill * o.kill;
  const D = o.step;
  const keep = o.keep ?? 0.3;
  const cols = Math.ceil((MAP_W + 400) / di);
  const cellOf = (x: number, y: number) => Math.floor((y + 200) / di) * cols + Math.floor((x + 200) / di);
  const grid = new Map<number, number[]>();
  const n = attrs.length;
  const alive = new Uint8Array(n).fill(1);
  const near = new Int32Array(n).fill(-1);
  const nd = new Float64Array(n).fill(Infinity);
  attrs.forEach((a, i) => {
    const c = cellOf(a.x, a.y);
    (grid.get(c) ?? grid.set(c, []).get(c)!).push(i);
  });
  const touch = (node: number) => {
    const x = net.x[node];
    const y = net.y[node];
    const cx = Math.floor((x + 200) / di);
    const cy = Math.floor((y + 200) / di);
    for (let j = cy - 1; j <= cy + 1; j++)
      for (let i = cx - 1; i <= cx + 1; i++) {
        const list = grid.get(j * cols + i);
        if (!list) continue;
        for (const a of list) {
          if (!alive[a]) continue;
          const d2 = (attrs[a].x - x) ** 2 + (attrs[a].y - y) ** 2;
          if (d2 < k2) alive[a] = 0;
          else if (d2 < nd[a]) {
            nd[a] = d2;
            near[a] = node;
          }
        }
      }
  };
  for (let i = 0; i < net.x.length; i++) if (o.canGrow(i)) touch(i);
  const sx = new Map<number, [number, number]>();
  for (let it = 0; it < 700; it++) {
    sx.clear();
    for (let a = 0; a < n; a++) {
      if (!alive[a] || near[a] < 0 || nd[a] > di2) continue;
      const node = near[a];
      const d = Math.sqrt(nd[a]);
      const acc = sx.get(node) ?? [0, 0];
      acc[0] += (attrs[a].x - net.x[node]) / d;
      acc[1] += (attrs[a].y - net.y[node]) / d;
      sx.set(node, acc);
    }
    if (!sx.size) break;
    const fresh: number[] = [];
    for (const [node, [ax, ay]] of sx) {
      let l = Math.hypot(ax, ay);
      if (l < 1e-3) continue;
      // a side branch leaves at an acute angle, as in a leaf, then bends towards what pulls it
      const kk = net.kids[node].length ? keep * 1.9 : keep;
      let vx = ax / l + net.dx[node] * kk;
      let vy = ay / l + net.dy[node] * kk;
      const turn = (rnd() - 0.5) * (o.jitter ?? 0.3);
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      [vx, vy] = [vx * c - vy * s, vx * s + vy * c];
      l = Math.hypot(vx, vy);
      vx /= l;
      vy /= l;
      const nx = net.x[node] + vx * D;
      const ny = net.y[node] + vy * D;
      if (net.kids[node].length > 3) continue;
      if (net.kids[node].some((k) => (net.x[k] - nx) ** 2 + (net.y[k] - ny) ** 2 < 4)) continue;
      fresh.push(addNode(net, nx, ny, node, o.night, vx, vy));
    }
    if (!fresh.length) break;
    fresh.forEach(touch);
  }
}

function placeAttrs(p: PlaceSpot, rnd: () => number): Attr[] {
  const out: Attr[] = [];
  const disc = (cx: number, cy: number, r: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * r;
      out.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d });
    }
  };
  switch (p.shape) {
    case 'knot':
      disc(p.x, p.y, p.r, Math.round(p.r * 0.6));
      out.push({ x: p.x, y: p.y });
      break;
    case 'ring': {
      const count = Math.round((Math.PI * 2 * p.r) / 10);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        out.push({ x: p.x + Math.cos(a) * p.r, y: p.y + Math.sin(a) * p.r });
      }
      break;
    }
    case 'cross':
      for (let k = 0; k < 4; k++) {
        const a = k * (Math.PI / 2) + 0.35;
        for (let d = 18; d < p.r; d += 11) out.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
      }
      disc(p.x, p.y, 20, 10);
      break;
    case 'thicket':
      disc(p.x, p.y, p.r, 140);
      break;
    case 'trail':
      disc(p.x, p.y, p.r, 14);
      break;
  }
  return out;
}

export interface Veins {
  net: Net;
  w: Float32Array;
  ndist: Float32Array;
  strands: number[][];
  tint: Uint8Array;
  maxDist: number;
  maxNd: number;
  hub: Record<string, number>;
}

function growVeins(T: Terrain): Veins {
  const rnd = mulberry32(2207);
  const net: Net = { x: [], y: [], parent: [], dist: [], night: [], dx: [], dy: [], kids: [] };
  // the oldest roots come up in Vael Hollow: everything grows from there
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.4;
    addNode(net, HUB.x, HUB.y, -1, false, Math.cos(a), Math.sin(a));
  }
  const land = (x: number, y: number) => T.at(x, y) > 0.012 && !T.waterAt(x, y);
  const dayLand = (x: number, y: number) => land(x, y) && !inNight(x, y, 20) && !inQuiet(x, y, 10);
  const spots = Object.values(PLACE_SPOTS);
  const coarse = poisson(rnd, 150, dayLand, 4000);
  for (const p of spots) if (!p.night && !p.keep) coarse.push({ x: p.x, y: p.y });
  colonise(net, coarse, { di: 340, step: 9, kill: 38, keep: 0.9, jitter: 0.08, night: false, canGrow: () => true, rnd });
  const mid = poisson(rnd, 48, dayLand, 20000);
  for (const p of spots) if (!p.night) mid.push(...placeAttrs(p, rnd));
  colonise(net, mid, { di: 120, step: 7, kill: 15, keep: 0.5, jitter: 0.16, night: false, canGrow: () => true, rnd });
  const fine = poisson(rnd, 22, dayLand, 50000);
  colonise(net, fine, { di: 60, step: 6, kill: 9, keep: 0.35, jitter: 0.4, night: false, canGrow: () => true, rnd });
  const dayCount = net.x.length;

  const w = new Float32Array(400000);
  const accD = new Float64Array(dayCount);
  for (let i = dayCount - 1; i >= 0; i--) {
    w[i] = net.kids[i].length ? Math.pow(accD[i], 1 / MURRAY) : W_TIP;
    const p = net.parent[i];
    if (p >= 0) accD[p] += Math.pow(w[i], MURRAY);
  }

  const nightLand = (x: number, y: number) => land(x, y) && inNight(x, y) && !inQuiet(x, y, 10);
  const door = PLACE_SPOTS.lastdoor;
  const outsideDoor = (a: Attr) => Math.hypot(a.x - door.x, a.y - door.y) > door.r - 2;
  const nCoarse = poisson(rnd, 55, nightLand, 8000).filter(outsideDoor);
  for (const p of spots) if (p.night && p.shape !== 'quiet') nCoarse.push(...(p.shape === 'thicket' ? [{ x: p.x, y: p.y }] : placeAttrs(p, rnd)));
  // the smugglers' trail is a vein too
  for (let k = 0; k < T.trail.length; k += 3) nCoarse.push({ x: T.trail[k][0], y: T.trail[k][1] });
  colonise(net, nCoarse, { di: 170, step: 7, kill: 16, keep: 0.5, jitter: 0.24, night: true, canGrow: (i) => net.night[i] || w[i] > 2.0, rnd });
  const nFine = poisson(rnd, 20, nightLand, 40000).filter(outsideDoor);
  nFine.push(...placeAttrs(PLACE_SPOTS.tangle, rnd));
  colonise(net, nFine, { di: 60, step: 6, kill: 8, keep: 0.35, jitter: 0.4, night: true, canGrow: (i) => net.night[i], rnd });
  const N = net.x.length;
  const accN = new Float64Array(N);
  for (let i = N - 1; i >= dayCount; i--) {
    w[i] = net.kids[i].length ? Math.pow(accN[i], 1 / MURRAY) : W_TIP;
    const p = net.parent[i];
    if (p >= dayCount) accN[p] += Math.pow(w[i], MURRAY);
  }

  // relax each vein along its own line so it bends smoothly
  for (let pass = 0; pass < 5; pass++)
    for (let i = 0; i < N; i++) {
      const p = net.parent[i];
      const kids = net.kids[i];
      if (p < 0 || !kids.length) continue;
      let c = kids[0];
      for (const k of kids) if (w[k] > w[c]) c = k;
      net.x[i] = net.x[i] * 0.5 + (net.x[p] + net.x[c]) * 0.25;
      net.y[i] = net.y[i] * 0.5 + (net.y[p] + net.y[c]) * 0.25;
    }
  for (let i = 0; i < N; i++) {
    const p = net.parent[i];
    if (p >= 0) net.dist[i] = net.dist[p] + Math.hypot(net.x[i] - net.x[p], net.y[i] - net.y[p]);
  }

  const ndist = new Float32Array(N);
  let maxNd = 1;
  let maxDist = 1;
  for (let i = 0; i < N; i++) {
    if (net.night[i]) {
      const p = net.parent[i];
      ndist[i] = (net.night[p] ? ndist[p] : 0) + Math.hypot(net.x[i] - net.x[p], net.y[i] - net.y[p]);
      maxNd = Math.max(maxNd, ndist[i]);
    } else maxDist = Math.max(maxDist, net.dist[i]);
  }

  const strands: number[][] = [];
  const stack: number[] = [];
  for (let i = 0; i < N; i++) if (net.parent[i] < 0) stack.push(i);
  while (stack.length) {
    const start = stack.pop()!;
    const s = net.parent[start] >= 0 ? [net.parent[start], start] : [start];
    let cur = start;
    for (;;) {
      const kids = [...net.kids[cur]].sort((a, b) => w[b] - w[a]);
      if (!kids.length) break;
      for (let k = 1; k < kids.length; k++) stack.push(kids[k]);
      cur = kids[0];
      s.push(cur);
    }
    if (s.length > 1) strands.push(s);
  }

  const g = (x: number, y: number, p: { x: number; y: number }, r: number) => Math.exp(-((x - p.x) ** 2 + (y - p.y) ** 2) / (r * r));
  const S = PLACE_SPOTS;
  const tint = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const x = net.x[i];
    const y = net.y[i];
    const warm = g(x, y, S.smugglers, 150) + g(x, y, { x: 1260, y: 480 }, 110);
    const rose = g(x, y, S.lastdoor, 150) + 0.85 * g(x, y, S.tangle, 140);
    tint[i] = rose > 0.42 ? (rose > 0.72 ? 4 : 3) : warm > 0.42 ? (warm > 0.75 ? 2 : 1) : 0;
  }

  const hub: Record<string, number> = {};
  for (const [id, p] of Object.entries(PLACE_SPOTS)) {
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < N; i++) {
      if (net.night[i] !== (!!p.night && p.shape !== 'quiet')) continue;
      const d2 = (net.x[i] - p.x) ** 2 + (net.y[i] - p.y) ** 2;
      if (d2 < bd) {
        bd = d2;
        best = i;
      }
    }
    hub[id] = best;
  }
  return { net, w: w.slice(0, N), ndist, strands, tint, maxDist, maxNd, hub };
}

/* ---------- palettes ---------- */

const DAY = {
  seaShore: hex('#d4ddd0'),
  seaDeep: hex('#a7b8b1'),
  lake: hex('#bccdc7'),
  land: [
    [0, '#ddd9b6'],
    [0.12, '#d3d4a9'],
    [0.32, '#c8c79c'],
    [0.5, '#c3b48d'],
    [0.75, '#d0bf9c'],
    [1, '#ece2c8'],
  ] as [number, string][],
  forest: hex('#b2bf8d'),
  marsh: hex('#c9d0b2'),
  ink: [58, 66, 42] as Rgb,
  water: [74, 104, 112] as Rgb,
  road: [116, 88, 52] as Rgb,
};
const NIGHT = {
  seaShore: hex('#143634'),
  seaDeep: hex('#081719'),
  lake: hex('#0c2627'),
  land: [
    [0, '#163533'],
    [0.15, '#183c39'],
    [0.35, '#1d4643'],
    [0.55, '#28524e'],
    [0.8, '#3d6d67'],
    [1, '#6a9890'],
  ] as [number, string][],
  forest: hex('#11302d'),
  marsh: hex('#173734'),
  ink: [150, 222, 208] as Rgb,
  water: [150, 200, 232] as Rgb,
  road: [240, 190, 120] as Rgb,
};
const TEAL: Rgb = [111, 214, 196];
const AMBER: Rgb = [240, 178, 92];
const VEIN_TINT: Rgb[] = [TEAL, [176, 196, 140], AMBER, [190, 150, 200], [224, 112, 184]];
const GOLD_DAY: Rgb = [128, 92, 28];
const GOLD_NIGHT: Rgb = [241, 226, 173];

interface Group {
  key: number;
  wb: number;
  tint: number;
  night: boolean;
  path: Path2D;
}

export function initYlmaraMap(root: HTMLElement) {
  const board = root.querySelector<HTMLElement>('[data-ymap-board]')!;
  const view = root.querySelector<HTMLElement>('[data-ymap-view]')!;
  const plane = root.querySelector<HTMLElement>('[data-ymap-plane]')!;
  const list = root.querySelector<HTMLElement>('[data-ymap-list]');
  const zoomBtns = [...root.querySelectorAll<HTMLButtonElement>('[data-zoom]')];
  const canvas = root.querySelector<HTMLCanvasElement>('[data-ymap-canvas]')!;
  const ctx = canvas.getContext('2d')!;
  const pins = [...root.querySelectorAll<HTMLElement>('[data-place]')];
  const items = [...root.querySelectorAll<HTMLElement>('[data-item]')];
  const cards = [...root.querySelectorAll<HTMLElement>('[data-card]')];
  const modeBtns = [...root.querySelectorAll<HTMLButtonElement>('[data-mode]')];

  let T: Terrain | null = null;
  let V: Veins | null = null;
  let keyOf: Uint16Array;

  const st = {
    m: 0, // 0 day → 1 night
    reveal: 0, // the map unveils from its centre on first view
    NG: 0, // grown distance of the night branches
    sel: 0, // draw-in of the selected thread
  };
  let selected = pins[0]?.dataset.place ?? 'ardwyn';
  let chain: number[] = [];
  let night = false;
  let started = false;
  let visible = false;
  let raf = 0;
  const t0 = performance.now();
  let pointer: { x: number; y: number } | null = null;

  let W = 0;
  let H = 0;
  let dpr = 1;
  /** extra canvas resolution while the sheet is zoomed in, so it stays sharp */
  let res = 1;
  let s = 1; // css px per map unit
  const layers = [document.createElement('canvas'), document.createElement('canvas')]; // day, night
  const baked = ['', ''];
  const veinC = document.createElement('canvas'); // veins at night, full size
  const glowA = document.createElement('canvas');
  const glowB = document.createElement('canvas');
  const gA = glowA.getContext('2d')!;
  const gB = glowB.getContext('2d')!;
  const canFilter = 'filter' in gB;
  let veinKey = '';
  let vignette: CanvasGradient | null = null;
  let vignetteM = -1;

  /* ----- veins → paths ----- */
  let groups: Group[] = [];
  let builtNG = -1;

  const prepare = (v: Veins) => {
    const N = v.net.x.length;
    keyOf = new Uint16Array(N);
    for (let i = 0; i < N; i++) {
      const wb = Math.max(0, Math.min(WB_MAX, Math.round(Math.log(v.w[i] / W_TIP) / Math.log(WB_STEP))));
      keyOf[i] = ((v.net.night[i] ? 1 : 0) << 12) | (v.tint[i] << 8) | (wb << 3);
    }
  };
  const vis = (v: Veins, i: number, NG: number) => !v.net.night[i] || v.ndist[i] <= NG;
  const build = (NG: number) => {
    const v = V!;
    const { x, y, night: nf } = v.net;
    const map = new Map<number, Group>();
    const get = (key: number) => {
      let g = map.get(key);
      if (!g) {
        g = { key, wb: (key >> 3) & 15, tint: (key >> 8) & 15, night: !!(key >> 12), path: new Path2D() };
        map.set(key, g);
      }
      return g;
    };
    for (const sd of v.strands) {
      let cur: Group | null = null;
      for (let k = 1; k < sd.length; k++) {
        const a = sd[k - 1];
        const b = sd[k];
        let f = 1;
        if (!vis(v, b, NG)) {
          const na = nf[a] ? v.ndist[a] : 0;
          f = (NG - na) / (v.ndist[b] - na);
          if (!(f > 0.05) || !vis(v, a, NG)) break;
        }
        const key = keyOf[b];
        if (!cur || cur.key !== key) {
          cur = get(key);
          cur.path.moveTo(x[a], y[a]);
        }
        cur.path.lineTo(x[a] + (x[b] - x[a]) * f, y[a] + (y[b] - y[a]) * f);
        if (f < 1) break;
      }
    }
    groups = [...map.values()].sort((p, q) => p.wb - q.wb || p.key - q.key);
    builtNG = NG;
  };

  /* ----- the map itself, baked once per size and time of day ----- */
  const bake = (mode: 0 | 1) => {
    const t = T!;
    const P = mode ? NIGHT : DAY;
    const c = layers[mode];
    c.width = canvas.width;
    c.height = canvas.height;
    const g = c.getContext('2d')!;
    const k = s * dpr;

    // colour: sea by depth, land by height, forest and marsh tints, light from the north-west
    const img = new ImageData(GW, GH);
    const { E, water, forest, marsh } = t;
    for (let j = 0; j < GH; j++)
      for (let i = 0; i < GW; i++) {
        const q = j * GW + i;
        const e = E[q];
        let col: Rgb;
        if (water[q] === 1) col = mix(P.seaShore, P.seaDeep, Math.pow(clamp01(-e / 0.22), 0.55));
        else if (water[q] === 2) col = P.lake;
        else {
          col = ramp(P.land, clamp01(e / 0.62));
          col = mix(col, P.forest, forest[q] * 0.75);
          col = mix(col, P.marsh, clamp01(marsh[q] * 1.3) * 0.6);
          const ex = E[j * GW + Math.min(GW - 1, i + 1)] - E[j * GW + Math.max(0, i - 1)];
          const ey = E[Math.min(GH - 1, j + 1) * GW + i] - E[Math.max(0, j - 1) * GW + i];
          const nx = -ex * 55;
          const ny = -ey * 55;
          const shade = (nx * -0.6 + ny * -0.6 + 0.55) / Math.hypot(nx, ny, 1);
          const f = (mode ? 0.62 : 0.8) + shade * (mode ? 0.75 : 0.42);
          col = [col[0] * f, col[1] * f, col[2] * f];
        }
        const o = q * 4;
        img.data[o] = col[0];
        img.data[o + 1] = col[1];
        img.data[o + 2] = col[2];
        img.data[o + 3] = 255;
      }
    const small = document.createElement('canvas');
    small.width = GW;
    small.height = GH;
    small.getContext('2d')!.putImageData(img, 0, 0);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(small, 0, 0, GW, GH, 0, 0, ((GW * GS) / MAP_W) * c.width, ((GH * GS) / MAP_H) * c.height);

    g.setTransform(k, 0, 0, k, 0, 0);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const r = mulberry32(321);

    // rain over the sea
    g.strokeStyle = rgba(mode ? [150, 210, 205] : [96, 118, 112], mode ? 0.07 : 0.12);
    g.lineWidth = 0.9 / s;
    g.beginPath();
    for (let n = 0; n < 900; n++) {
      const x = r() * MAP_W;
      const y = r() * MAP_H;
      if (t.waterAt(x, y) !== 1) continue;
      const l = 5 + r() * 12;
      g.moveTo(x, y);
      g.lineTo(x - l * 0.22, y + l);
    }
    g.stroke();

    // soundings: faint lines in the shallows
    for (const lv of [-0.035, -0.09, -0.16]) {
      const p = new Path2D();
      isoline(E, lv, p);
      g.strokeStyle = rgba(mode ? [120, 200, 190] : [80, 104, 98], mode ? 0.12 : 0.16);
      g.lineWidth = 0.7 / s;
      g.stroke(p);
    }

    // forest as stipple
    const fd = mulberry32(55);
    g.fillStyle = rgba(mode ? [120, 200, 180] : [64, 86, 48], mode ? 0.16 : 0.32);
    for (let y = 2; y < MAP_H; y += 9)
      for (let x = 2 + ((y / 9) % 2) * 4.5; x < MAP_W; x += 9) {
        const jx = x + (fd() - 0.5) * 7;
        const jy = y + (fd() - 0.5) * 7;
        const i = Math.round(jx / GS);
        const j = Math.round(jy / GS);
        if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
        const f = forest[j * GW + i];
        if (fd() > f * 1.15) continue;
        const rad = (0.9 + fd() * 1.1) * (mode ? 0.9 : 1);
        g.beginPath();
        g.arc(jx, jy, rad, 0, Math.PI * 2);
        g.fill();
      }

    // contours: every line faint, every fifth one firmer
    let lv = 0.04;
    for (let n = 1; lv < 0.95; n++, lv += 0.024) {
      const p = new Path2D();
      isoline(E, lv, p);
      const strong = n % 5 === 0;
      g.strokeStyle = rgba(P.ink, (mode ? 0.11 : 0.22) * (strong ? 1.8 : 1) * (0.75 + lv));
      g.lineWidth = (strong ? 0.85 : 0.6) / s;
      g.stroke(p);
    }

    // lakes and pools: fine level hatching inside, an ink edge around
    const wm = document.createElement('canvas');
    wm.width = GW;
    wm.height = GH;
    const wctx = wm.getContext('2d')!;
    const wimg = new ImageData(GW, GH);
    const lakeField = new Float32Array(GW * GH);
    for (let q = 0; q < GW * GH; q++) {
      const on = water[q] === 2;
      wimg.data[q * 4 + 3] = on ? 255 : 0;
      lakeField[q] = on ? 1 : 0;
    }
    wctx.putImageData(wimg, 0, 0);
    const hatch = document.createElement('canvas');
    hatch.width = c.width;
    hatch.height = c.height;
    const h = hatch.getContext('2d')!;
    h.setTransform(k, 0, 0, k, 0, 0);
    h.strokeStyle = rgba(P.water, mode ? 0.45 : 0.5);
    h.lineWidth = 0.6 / s;
    h.beginPath();
    for (let y = 0; y < MAP_H; y += 3.2) {
      h.moveTo(0, y);
      h.lineTo(MAP_W, y);
    }
    h.stroke();
    h.setTransform(1, 0, 0, 1, 0, 0);
    h.globalCompositeOperation = 'destination-in';
    h.imageSmoothingEnabled = true;
    h.drawImage(wm, 0, 0, GW, GH, 0, 0, ((GW * GS) / MAP_W) * c.width, ((GH * GS) / MAP_H) * c.height);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(hatch, 0, 0);
    g.restore();
    const lakeEdge = new Path2D();
    isoline(lakeField, 0.5, lakeEdge);
    g.strokeStyle = rgba(P.water, mode ? 0.6 : 0.7);
    g.lineWidth = 0.8 / s;
    g.stroke(lakeEdge);

    // reeds in the fens
    g.strokeStyle = rgba(mode ? [130, 200, 170] : [72, 90, 52], mode ? 0.3 : 0.55);
    g.lineWidth = 0.7 / s;
    g.beginPath();
    for (let n = 0; n < 1400; n++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * FENS.r * 1.1;
      const x = FENS.x + Math.cos(a) * d;
      const y = FENS.y + Math.sin(a) * d;
      const i = Math.round(x / GS);
      const j = Math.round(y / GS);
      if (i < 0 || j < 0 || i >= GW || j >= GH) continue;
      if (water[j * GW + i] || r() > marsh[j * GW + i] * 1.2) continue;
      // a tuft: three short blades
      for (const dx of [-1.6, 0, 1.6]) {
        g.moveTo(x + dx, y);
        g.lineTo(x + dx * 1.6, y - 3.5 - r() * 2.5);
      }
    }
    g.stroke();

    // rivers
    g.strokeStyle = rgba(P.water, mode ? 0.62 : 0.85);
    for (const rv of t.rivers) {
      for (let n = 1; n < rv.pts.length; n++) {
        if (t.waterAt(rv.pts[n][0], rv.pts[n][1]) === 2) continue;
        g.lineWidth = rv.w[n] * (mode ? 0.9 : 1) + 0.2 / s;
        g.beginPath();
        g.moveTo(rv.pts[n - 1][0], rv.pts[n - 1][1]);
        g.lineTo(rv.pts[n][0], rv.pts[n][1]);
        g.stroke();
      }
    }

    // roads: dotted
    g.save();
    g.setLineDash([0.01, 6.5]);
    g.lineWidth = 1.9;
    g.strokeStyle = rgba(P.road, mode ? 0.42 : 0.6);
    for (const rd of t.roads) {
      g.beginPath();
      rd.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
    g.restore();

    // the coast: an engraved double line by day, a soft glowing edge at night
    const coast = new Path2D();
    isoline(E, 0, coast);
    if (mode) {
      const glow = document.createElement('canvas');
      glow.width = c.width;
      glow.height = c.height;
      const gl = glow.getContext('2d')!;
      gl.setTransform(k, 0, 0, k, 0, 0);
      gl.lineCap = 'round';
      gl.strokeStyle = 'rgba(150,235,220,0.9)';
      gl.lineWidth = 3 / s;
      gl.stroke(coast);
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'lighter';
      if (canFilter) g.filter = `blur(${Math.max(2, 5 * dpr * (W / 900))}px)`;
      g.globalAlpha = 0.55;
      g.drawImage(glow, 0, 0);
      g.filter = 'none';
      g.globalAlpha = 1;
      g.restore();
      g.strokeStyle = 'rgba(190,245,232,0.85)';
      g.lineWidth = 1.1 / s;
      g.stroke(coast);
    } else {
      const outer = new Path2D();
      isoline(E, -0.014, outer);
      g.strokeStyle = rgba(P.ink, 0.35);
      g.lineWidth = 0.6 / s;
      g.stroke(outer);
      g.strokeStyle = rgba(P.ink, 0.85);
      g.lineWidth = 1.15 / s;
      g.stroke(coast);
    }

    // villages: an ink dot by day, a warm light at night; the two great domains larger
    for (const v of t.settlements) {
      if (mode) {
        const rad = [9, 15, 30][v.size];
        const gr = g.createRadialGradient(v.x, v.y, 0, v.x, v.y, rad);
        gr.addColorStop(0, 'rgba(255,226,170,0.95)');
        gr.addColorStop(0.18, 'rgba(240,178,92,0.55)');
        gr.addColorStop(1, 'rgba(240,178,92,0)');
        g.fillStyle = gr;
        g.fillRect(v.x - rad, v.y - rad, rad * 2, rad * 2);
        g.fillStyle = '#fff1d6';
        g.beginPath();
        g.arc(v.x, v.y, [1.6, 2.2, 3.4][v.size], 0, Math.PI * 2);
        g.fill();
      } else {
        g.fillStyle = rgba(P.ink, 0.9);
        g.beginPath();
        g.arc(v.x, v.y, [2, 2.8, 4][v.size], 0, Math.PI * 2);
        g.fill();
        if (v.size) {
          g.strokeStyle = rgba(P.ink, 0.6);
          g.lineWidth = 0.8 / s;
          g.beginPath();
          g.arc(v.x, v.y, v.size === 2 ? 9 : 6, 0, Math.PI * 2);
          g.stroke();
        }
      }
    }
    baked[mode] = `${W}|${dpr}`;
  };

  /* ----- veins at night ----- */
  const drawVeins = () => {
    veinC.width = canvas.width;
    veinC.height = canvas.height;
    const g = veinC.getContext('2d')!;
    const k = s * dpr;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const gr of groups) {
      const w = W_TIP * Math.pow(WB_STEP, gr.wb) * 0.42;
      const px = w * s;
      const a = px < 0.6 ? Math.pow(px / 0.6, 0.6) : 1;
      g.lineWidth = Math.max(w, 0.6 / s);
      g.strokeStyle = rgba(VEIN_TINT[gr.tint], (0.16 + 0.34 * (gr.wb / WB_MAX)) * a * (gr.night ? 1.5 : 1));
      g.stroke(gr.path);
    }
    const sg = glowA.width / MAP_W;
    gA.setTransform(1, 0, 0, 1, 0, 0);
    gA.clearRect(0, 0, glowA.width, glowA.height);
    gA.setTransform(sg, 0, 0, sg, 0, 0);
    gA.lineCap = 'round';
    gA.lineJoin = 'round';
    for (const gr of groups) {
      if (gr.wb < 3 && !gr.night) continue;
      const w = W_TIP * Math.pow(WB_STEP, gr.wb);
      gA.lineWidth = w * 1.1 + 2 / sg;
      gA.strokeStyle = rgba(VEIN_TINT[gr.tint], (0.18 + 0.45 * (gr.wb / WB_MAX)) * (gr.night ? 1.4 : 1));
      gA.stroke(gr.path);
    }
    gB.setTransform(1, 0, 0, 1, 0, 0);
    gB.clearRect(0, 0, glowB.width, glowB.height);
    if (canFilter) gB.filter = 'blur(3px)';
    gB.drawImage(glowA, 0, 0);
    if (canFilter) gB.filter = 'none';
  };

  /* ----- pulses of light ----- */
  type Pulse = { path: number[]; head: number; speed: number; end: number; hub?: string };
  const pulses: Pulse[] = [];
  const ripples: { x: number; y: number; t: number }[] = [];
  let nextPulse = 1.2;
  const pathTo = (node: number) => {
    const out: number[] = [];
    for (let a = node; a >= 0; a = V!.net.parent[a]) out.push(a);
    return out.reverse();
  };
  const sendPulse = (id?: string) => {
    const v = V!;
    let target: number;
    if (id) target = v.hub[id];
    else if (Math.random() < 0.5) {
      const ids = Object.keys(PLACE_SPOTS).filter((p) => !PLACE_SPOTS[p].night || nightOn(p) >= 1);
      id = ids[Math.floor(Math.random() * ids.length)];
      target = v.hub[id];
    } else {
      let tries = 0;
      do target = Math.floor(Math.random() * v.net.x.length);
      while ((v.w[target] < 1.2 || (v.net.night[target] && v.ndist[target] > st.NG)) && ++tries < 50);
    }
    pulses.push({ path: pathTo(target), head: 0, speed: 240 + Math.random() * 80, end: v.net.dist[target], hub: id });
  };

  const strokeChain = (path: number[], from: number, to: number, g: CanvasRenderingContext2D) => {
    const { x, y, dist } = V!.net;
    g.beginPath();
    let on = false;
    for (let k = 0; k < path.length; k++) {
      const n = path[k];
      if (dist[n] < from) continue;
      if (dist[n] > to) {
        if (k > 0 && on) {
          const p = path[k - 1];
          const f = (to - dist[p]) / (dist[n] - dist[p]);
          g.lineTo(x[p] + (x[n] - x[p]) * f, y[p] + (y[n] - y[p]) * f);
        }
        break;
      }
      if (!on) {
        g.moveTo(x[n], y[n]);
        on = true;
      } else g.lineTo(x[n], y[n]);
    }
    if (on) g.stroke();
  };

  /* ----- sizing ----- */
  const resize = () => {
    // layout size of the sheet: unaffected by the zoom transform
    const w = plane.offsetWidth;
    const h = plane.offsetHeight;
    if (!w || !T) return;
    W = w;
    H = h;
    dpr = Math.min(window.devicePixelRatio || 1, 2) * res;
    s = W / MAP_W;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    glowA.width = glowB.width = Math.max(1, Math.round(W / 3));
    glowA.height = glowB.height = Math.max(1, Math.round(H / 3));
    baked[0] = baked[1] = veinKey = '';
    vignette = null;
    kick();
  };

  /** 0..1: how far a night-only place has come into view */
  const nightOn = (id: string) => {
    const v = V!;
    const p = PLACE_SPOTS[id];
    if (!p?.night) return 1;
    if (p.shape === 'quiet') return clamp01((st.NG - 140) / 80);
    return clamp01((st.NG - v.ndist[v.hub[id]] + 10) / 60);
  };

  /* ----- one frame ----- */
  let last = performance.now();
  const frame = (now: number) => {
    if (!T || !V || !W) return;
    const v = V;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = reduced ? 0 : (now - t0) / 1000;
    const m = st.m;
    const size = `${W}|${dpr}`;
    if (m < 0.999 && baked[0] !== size) bake(0);
    if (m > 0.001 && baked[1] !== size) bake(1);
    if (Math.abs(builtNG - st.NG) > 0.5) build(st.NG);
    const k = s * dpr;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (m < 0.999) ctx.drawImage(layers[0], 0, 0);
    if (m > 0.001) {
      ctx.globalAlpha = m;
      ctx.drawImage(layers[1], 0, 0);
      ctx.globalAlpha = 1;
    }

    // the veins under the land, only at night
    if (m > 0.01) {
      const vk = `${size}|${builtNG.toFixed(1)}`;
      if (veinKey !== vk) {
        veinKey = vk;
        drawVeins();
      }
      const breath = reduced ? 1 : 0.82 + 0.18 * Math.sin(t * 0.9);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = m * 0.6 * breath;
      ctx.drawImage(glowB, 0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = m * (0.75 + 0.25 * breath);
      ctx.drawImage(veinC, 0, 0);
      if (pointer) {
        // veins near the cursor answer it
        ctx.save();
        ctx.setTransform(k, 0, 0, k, 0, 0);
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, 150, 0, Math.PI * 2);
        ctx.clip();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = m * 0.6;
        ctx.drawImage(veinC, 0, 0);
        ctx.drawImage(glowB, 0, 0, canvas.width, canvas.height);
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // mist drifting low over the country
    for (let i = 0; i < 3; i++) {
      const mx = ((t * (7 + i * 3) + i * 640) % (MAP_W + 900)) - 450;
      const my = 260 + i * 300 + Math.sin(t * 0.1 + i) * 30;
      ctx.save();
      ctx.translate(mx, my);
      ctx.scale(1, 0.3);
      const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 420);
      const c: Rgb = mix([252, 252, 240], [120, 200, 190], m);
      gr.addColorStop(0, rgba(c, (1 - m) * 0.16 + m * 0.05));
      gr.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = gr;
      ctx.fillRect(-420, -420, 840, 840);
      ctx.restore();
    }

    // night-only things: the smugglers' marks, the clearing of the Last Door, the Tangle's glow
    if (m > 0.01 && st.NG > 0) {
      const tr = T.trail;
      const smHub = v.ndist[v.hub.smugglers] || 1;
      const upto = Math.min(tr.length, Math.round(tr.length * clamp01(st.NG / smHub)));
      ctx.fillStyle = rgba(AMBER, 0.85 * m);
      for (let n = 0; n < upto; n += 1) {
        ctx.beginPath();
        ctx.arc(tr[n][0], tr[n][1], 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
      const door = PLACE_SPOTS.lastdoor;
      const on = clamp01((st.NG - v.ndist[v.hub.lastdoor]) / 60);
      if (on > 0) {
        const beat = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.8);
        ctx.beginPath();
        ctx.arc(door.x, door.y, door.r, 0, Math.PI * 2);
        ctx.lineWidth = 7 / s;
        ctx.strokeStyle = rgba(VEIN_TINT[4], 0.16 * m * on);
        ctx.stroke();
        ctx.lineWidth = 1.3 / s;
        ctx.strokeStyle = rgba([255, 200, 232], (0.45 + 0.3 * beat) * m * on);
        ctx.stroke();
      }
      // the quiet glade: the veins go round it; only a faint edge marks where the forest stops listening
      const qo = nightOn('tawel');
      if (qo > 0) {
        ctx.save();
        ctx.setLineDash([2, 7]);
        ctx.lineWidth = 1 / s;
        ctx.strokeStyle = rgba([200, 230, 222], 0.35 * m * qo);
        ctx.beginPath();
        ctx.arc(QUIET.x, QUIET.y, QUIET.r * 0.85, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'lighter';
      // the drowned village: its lamps of glow-moss under the water
      const lo = nightOn('llanfoddi');
      if (lo > 0) {
        const lf = PLACE_SPOTS.llanfoddi;
        const lr = mulberry32(19);
        for (let n = 0; n < 9; n++) {
          const a = lr() * Math.PI * 2;
          const d = 6 + lr() * 18;
          const fl = reduced ? 0.8 : 0.6 + 0.4 * Math.sin(t * (0.6 + lr()) + n);
          ctx.fillStyle = rgba([170, 250, 230], 0.6 * m * lo * fl);
          ctx.beginPath();
          ctx.arc(lf.x + Math.cos(a) * d, lf.y + Math.sin(a) * d * 0.6, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (const id of ['tangle', 'lastdoor', 'smugglers', 'llanfoddi']) {
        const p = PLACE_SPOTS[id];
        const o = nightOn(id);
        if (!o) continue;
        const c = id === 'smugglers' ? AMBER : id === 'llanfoddi' ? TEAL : VEIN_TINT[4];
        const rad = id === 'tangle' ? 130 : id === 'llanfoddi' ? 60 : 80;
        const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
        gr.addColorStop(0, rgba(c, 0.22 * m * o));
        gr.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = gr;
        ctx.fillRect(p.x - rad, p.y - rad, rad * 2, rad * 2);
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // the selected place: by night a gold thread back to Vael Hollow, by day a ring
    const sp = PLACE_SPOTS[selected];
    if (sp && st.sel > 0) {
      if (m > 0.01 && chain.length) {
        const end = v.net.dist[chain[chain.length - 1]];
        ctx.lineWidth = 5 / s;
        ctx.strokeStyle = rgba(GOLD_NIGHT, 0.14 * m);
        strokeChain(chain, 0, end * st.sel, ctx);
        ctx.lineWidth = 1.4 / s;
        ctx.strokeStyle = rgba(GOLD_NIGHT, 0.85 * m);
        strokeChain(chain, 0, end * st.sel, ctx);
      }
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 24 + (reduced ? 0 : Math.sin(t * 1.3) * 1.5), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * st.sel);
      ctx.lineWidth = 1.1 / s;
      ctx.strokeStyle = rgba(mix(GOLD_DAY, GOLD_NIGHT, m), 0.85);
      ctx.stroke();
    }

    // light running along the veins at night
    if (!reduced && m > 0.5) {
      nextPulse -= dt;
      if (nextPulse <= 0 && pulses.length < 3) {
        sendPulse();
        nextPulse = 2 + Math.random() * 2.6;
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      p.head += p.speed * dt;
      const tail = 140;
      for (let j = 0; j < 6; j++) {
        const a0 = p.head - tail + (tail / 6) * j;
        ctx.lineWidth = (1 + j * 0.4) / s;
        ctx.strokeStyle = rgba([200, 255, 240], ((j + 1) / 6) * 0.7 * m);
        strokeChain(p.path, Math.max(0, a0), Math.min(p.end, a0 + tail / 6 + 2), ctx);
      }
      if (p.head - tail > p.end) pulses.splice(i, 1);
      else if (p.hub && p.head >= p.end && p.head - p.speed * dt < p.end) ripples.push({ x: PLACE_SPOTS[p.hub].x, y: PLACE_SPOTS[p.hub].y, t: 0 });
    }
    ctx.globalCompositeOperation = 'source-over';
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.t += dt / 1.4;
      if (r.t >= 1) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.lineWidth = 1.1 / s;
      ctx.strokeStyle = rgba(mix(GOLD_DAY, GOLD_NIGHT, m), (1 - r.t) * 0.8);
      ctx.beginPath();
      ctx.arc(r.x, r.y, 14 + r.t * 46, 0, Math.PI * 2);
      ctx.stroke();
    }

    // the edge of the sheet
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!vignette || vignetteM !== m) {
      vignette = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * 0.4, canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height) * 0.62);
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, rgba(mix([70, 84, 70], [0, 0, 0], m), 0.3 + 0.3 * m));
      vignetteM = m;
    }
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // first view: the map unveils from the middle, like mist lifting
    const R = 60 + st.reveal * 1150;
    if (st.reveal < 1) {
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.globalCompositeOperation = 'destination-in';
      const gr = ctx.createRadialGradient(800, 560, Math.max(0, R - 260), 800, 560, R);
      gr.addColorStop(0, 'rgba(0,0,0,1)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, MAP_W, MAP_H);
      ctx.globalCompositeOperation = 'source-over';
    }

    // pins appear as the map reaches them
    for (const pin of pins) {
      const id = pin.dataset.place!;
      const p = PLACE_SPOTS[id];
      if (!p) continue;
      const shown = p.night ? night && nightOn(id) > 0 : Math.hypot(p.x - 800, p.y - 560) < R - 150;
      if (pin.classList.contains('is-shown') !== shown) pin.classList.toggle('is-shown', shown);
    }
    root.classList.toggle('is-drawn', st.reveal > 0.6);
  };

  const loop = (now: number) => {
    raf = 0;
    frame(now);
    if (visible && !reduced) raf = requestAnimationFrame(loop);
  };
  function kick() {
    if (!raf && (visible || reduced)) raf = requestAnimationFrame(loop);
  }

  /* ----- interaction ----- */
  const select = (id: string, pulse = true, from: 'map' | 'list' | '' = '') => {
    selected = id;
    stripTo(id);
    if (from === 'list') panTo(id);
    pins.forEach((p) => {
      const on = p.dataset.place === id;
      p.classList.toggle('is-on', on);
      p.querySelector('button')!.setAttribute('aria-pressed', String(on));
    });
    items.forEach((p) => {
      const on = p.dataset.item === id;
      p.classList.toggle('is-on', on);
      p.querySelector('button')!.setAttribute('aria-pressed', String(on));
    });
    cards.forEach((c) => c.classList.toggle('is-on', c.dataset.card === id));
    if (!V) return;
    chain = pathTo(V.hub[id]);
    gsap.killTweensOf(st, 'sel');
    if (reduced) st.sel = 1;
    else {
      st.sel = 0;
      gsap.to(st, { sel: 1, duration: 1.1, ease: 'power2.inOut' });
      if (pulse && night) sendPulse(id);
    }
    kick();
  };

  const setMode = (toNight: boolean) => {
    if (toNight === night) return;
    night = toNight;
    root.classList.toggle('is-night', night);
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.mode === 'night') === night)));
    if (!night && PLACE_SPOTS[selected]?.night) select(pins.find((p) => !PLACE_SPOTS[p.dataset.place!]?.night)?.dataset.place ?? 'ardwyn', false);
    gsap.killTweensOf(st, 'm,NG');
    const maxNd = V?.maxNd ?? 1;
    if (reduced) {
      st.m = night ? 1 : 0;
      st.NG = night ? maxNd : 0;
      kick();
      return;
    }
    gsap.to(st, { m: night ? 1 : 0, duration: 1.4, ease: 'sine.inOut' });
    gsap.to(st, night ? { NG: maxNd, duration: 2.6, delay: 0.35, ease: 'power1.inOut' } : { NG: 0, duration: 0.9, ease: 'power2.in' });
  };

  pins.forEach((p) => p.querySelector('button')!.addEventListener('click', () => select(p.dataset.place!, true, 'map')));
  items.forEach((p) => p.querySelector('button')!.addEventListener('click', () => select(p.dataset.item!, true, 'list')));
  modeBtns.forEach((b) =>
    b.addEventListener('click', () => {
      setMode(b.dataset.mode === 'night');
      // night places join the strip (or leave it): its edges may change
      requestAnimationFrame(edges);
    }),
  );
  board.addEventListener('pointermove', (e) => {
    const r = plane.getBoundingClientRect();
    pointer = { x: ((e.clientX - r.left) / r.width) * MAP_W, y: ((e.clientY - r.top) / r.height) * MAP_H };
  });
  board.addEventListener('pointerleave', () => (pointer = null));

  /* ----- the strip of places (small screens): fades only where there is more to scroll to ----- */
  function edges() {
    if (!list) return;
    const max = list.scrollWidth - list.clientWidth;
    list.classList.toggle('has-left', list.scrollLeft > 2);
    list.classList.toggle('has-right', list.scrollLeft < max - 2);
  }
  function stripTo(id: string) {
    if (!list || list.scrollWidth <= list.clientWidth + 1) return;
    const it = items.find((p) => p.dataset.item === id);
    if (!it || !it.offsetWidth) return;
    const lr = list.getBoundingClientRect();
    const ir = it.getBoundingClientRect();
    const left = list.scrollLeft + ir.left - lr.left - (lr.width - ir.width) / 2;
    list.scrollTo({ left, behavior: reduced ? 'auto' : 'smooth' });
  }
  if (list) {
    list.addEventListener('scroll', edges, { passive: true });
    new ResizeObserver(edges).observe(list);
    edges();
  }

  /* ----- zoom and pan (small screens): pinch, drag, and the +/- buttons ----- */
  const ZMAX = 3;
  const small = window.matchMedia('(max-width: 899px)');
  const zv = { z: 1, x: 0, y: 0 };
  let resTimer = 0;
  const clampView = () => {
    const w = view.clientWidth;
    const h = view.clientHeight;
    zv.z = Math.min(ZMAX, Math.max(1, zv.z));
    zv.x = Math.min(0, Math.max(w - w * zv.z, zv.x));
    zv.y = Math.min(0, Math.max(h - h * zv.z, zv.y));
  };
  function applyView() {
    clampView();
    const zoomed = zv.z > 1.01;
    plane.style.transform = zoomed ? `translate3d(${zv.x.toFixed(2)}px, ${zv.y.toFixed(2)}px, 0) scale(${zv.z.toFixed(4)})` : '';
    plane.style.setProperty('--z', zoomed ? zv.z.toFixed(4) : '1');
    root.classList.toggle('is-zoomed', zoomed);
    root.classList.toggle('is-zoomed-in', zv.z >= 1.8);
    // one finger scrolls the page until the map is zoomed in; then it moves the map
    view.style.touchAction = zoomed ? 'none' : '';
    zoomBtns.forEach((b) => (b.disabled = Number(b.dataset.zoom) < 0 ? !zoomed : zv.z >= ZMAX - 0.01));
    // once the zoom settles, draw the sheet again at a resolution that keeps it sharp
    window.clearTimeout(resTimer);
    resTimer = window.setTimeout(() => {
      const base = Math.min(window.devicePixelRatio || 1, 2);
      const px = plane.offsetWidth * plane.offsetHeight * base * base;
      const cap = px ? Math.sqrt(3.2e6 / px) : 1;
      const next = Math.round(Math.max(1, Math.min(zv.z, cap)) * 4) / 4;
      if (Math.abs(next - res) > 0.01) {
        res = next;
        resize();
      }
    }, 260);
  }
  const tweenView = (to: { z: number; x: number; y: number }) => {
    gsap.killTweensOf(zv);
    if (reduced) {
      Object.assign(zv, to);
      applyView();
    } else gsap.to(zv, { ...to, duration: 0.45, ease: 'power2.out', onUpdate: applyView });
  };
  /** the view that puts the sheet point (px, py) at (cx, cy) of the window at zoom z, kept inside the sheet */
  const viewAt = (z: number, px: number, py: number, cx: number, cy: number) => {
    const w = view.clientWidth;
    const h = view.clientHeight;
    return { z, x: Math.min(0, Math.max(w - w * z, cx - z * px)), y: Math.min(0, Math.max(h - h * z, cy - z * py)) };
  };
  const stepZoom = (dir: number) => {
    const w = view.clientWidth;
    const h = view.clientHeight;
    const nz = dir > 0 ? Math.min(ZMAX, zv.z * 1.5) : zv.z / 1.5 < 1.15 ? 1 : zv.z / 1.5;
    // about the middle of the window
    tweenView(viewAt(nz, (w / 2 - zv.x) / zv.z, (h / 2 - zv.y) / zv.z, w / 2, h / 2));
  };
  zoomBtns.forEach((b) => b.addEventListener('click', () => stepZoom(Number(b.dataset.zoom))));
  /** a place chosen from the strip comes to the middle of a zoomed-in window */
  function panTo(id: string) {
    const p = PLACE_SPOTS[id];
    if (!p || zv.z <= 1.01) return;
    const w = view.clientWidth;
    const h = view.clientHeight;
    tweenView(viewAt(zv.z, (p.x / MAP_W) * w, (p.y / MAP_H) * h, w / 2, h / 2));
  }

  const touches = new Map<number, { x: number; y: number }>();
  let pinch: { d: number; z: number; px: number; py: number } | null = null;
  let drag: { sx: number; sy: number; x: number; y: number; on: boolean } | null = null;
  let swallowClick = false;
  const local = (e: PointerEvent) => {
    const r = view.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const startPinch = () => {
    const [a, b] = [...touches.values()];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    // the point of the sheet under the fingers stays under them while they spread and move
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: zv.z, px: (mx - zv.x) / zv.z, py: (my - zv.y) / zv.z };
    drag = null;
  };
  const startDrag = (pt: { x: number; y: number }) => {
    drag = { sx: pt.x, sy: pt.y, x: zv.x, y: zv.y, on: false };
  };
  view.addEventListener('pointerdown', (e) => {
    if (!small.matches || (e.pointerType === 'mouse' && e.button !== 0)) return;
    swallowClick = false;
    touches.set(e.pointerId, local(e));
    gsap.killTweensOf(zv);
    if (touches.size === 2) startPinch();
    else if (touches.size === 1 && zv.z > 1.01) startDrag(local(e));
  });
  view.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    const pt = local(e);
    touches.set(e.pointerId, pt);
    if (pinch && touches.size >= 2) {
      const [a, b] = [...touches.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      zv.z = Math.min(ZMAX, Math.max(1, (pinch.z * d) / pinch.d));
      zv.x = (a.x + b.x) / 2 - zv.z * pinch.px;
      zv.y = (a.y + b.y) / 2 - zv.z * pinch.py;
      swallowClick = true;
      applyView();
    } else if (drag) {
      const dx = pt.x - drag.sx;
      const dy = pt.y - drag.sy;
      if (!drag.on && Math.hypot(dx, dy) > 6) {
        drag.on = true;
        swallowClick = true;
        root.classList.add('is-dragging');
        try {
          view.setPointerCapture(e.pointerId);
        } catch {
          /* the pointer may be gone already */
        }
      }
      if (drag.on) {
        zv.x = drag.x + dx;
        zv.y = drag.y + dy;
        applyView();
      }
    }
  });
  const lift = (e: PointerEvent) => {
    if (!touches.delete(e.pointerId)) return;
    if (touches.size < 2) pinch = null;
    // one finger left after a pinch carries on as a drag, from where it is now
    if (touches.size === 1 && zv.z > 1.01) startDrag([...touches.values()][0]);
    if (!touches.size) {
      drag = null;
      root.classList.remove('is-dragging');
      if (zv.z < 1.04 && zv.z !== 1) tweenView({ z: 1, x: 0, y: 0 });
    }
  };
  view.addEventListener('pointerup', lift);
  view.addEventListener('pointercancel', lift);
  // a drag or a pinch that ends over a pin does not choose it
  view.addEventListener(
    'click',
    (e) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.stopPropagation();
      e.preventDefault();
    },
    true,
  );
  // two fingers on the map pinch it, they never scroll the page
  view.addEventListener(
    'touchmove',
    (e) => {
      if (small.matches && (e.touches.length > 1 || zv.z > 1.01) && e.cancelable) e.preventDefault();
    },
    { passive: false },
  );
  small.addEventListener('change', () => {
    if (small.matches) return;
    gsap.killTweensOf(zv);
    Object.assign(zv, { z: 1, x: 0, y: 0 });
    applyView();
  });

  // the river's name sits along the longest river, reading left to right
  const placeRiverLabel = (t: Terrain) => {
    const el = root.querySelector<HTMLElement>('[data-feat="river"]');
    if (!el || !t.rivers.length) return;
    let best = t.rivers[0];
    let bl = 0;
    for (const rv of t.rivers) {
      let l = 0;
      for (let n = 1; n < rv.pts.length; n++) l += Math.hypot(rv.pts[n][0] - rv.pts[n - 1][0], rv.pts[n][1] - rv.pts[n - 1][1]) * rv.w[n];
      if (l > bl) {
        bl = l;
        best = rv;
      }
    }
    // the stretch furthest from any pin, so the name never sits under one
    let k = Math.floor(best.pts.length * 0.5);
    let room = 0;
    for (let q = Math.floor(best.pts.length * 0.25); q < best.pts.length * 0.8; q++) {
      const [qx, qy] = best.pts[q];
      const r = Math.min(...Object.values(PLACE_SPOTS).map((p) => Math.hypot(p.x - qx, p.y - qy)));
      if (r > room) {
        room = r;
        k = q;
      }
    }
    const a = best.pts[Math.max(0, k - 6)];
    const b = best.pts[Math.min(best.pts.length - 1, k + 6)];
    let ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    if (ang > 90) ang -= 180;
    if (ang < -90) ang += 180;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [px, py] = best.pts[k];
    const x = px + ((b[1] - a[1]) / len) * 12;
    const y = py - ((b[0] - a[0]) / len) * 12;
    el.style.left = `${((x / MAP_W) * 100).toFixed(2)}%`;
    el.style.top = `${((y / MAP_H) * 100).toFixed(2)}%`;
    el.style.setProperty('--rot', `${ang.toFixed(1)}deg`);
  };

  /* ----- start ----- */
  const ensure = () => {
    if (V) return;
    T = buildTerrain();
    V = growVeins(T);
    placeRiverLabel(T);
    prepare(V);
    if (night) {
      gsap.killTweensOf(st, 'NG');
      st.NG = V.maxNd;
    }
    resize();
    select(selected, false);
  };
  const begin = () => {
    if (started) return;
    started = true;
    ensure();
    if (reduced) {
      st.reveal = 1;
      st.sel = 1;
      kick();
      return;
    }
    st.sel = 0;
    gsap.to(st, { reveal: 1, duration: 2.6, ease: 'power2.out' });
    gsap.to(st, { sel: 1, duration: 1.1, delay: 1.8, ease: 'power2.inOut' });
  };

  // build the map shortly before the board scrolls in; unveil it once it is really in view
  whenVisible(root, (v) => v && ensure(), '600px');
  whenVisible(
    board,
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
    { threshold: 0.35 },
  );
  io.observe(board);

  let rt = 0;
  new ResizeObserver(() => {
    clearTimeout(rt);
    rt = window.setTimeout(() => {
      applyView();
      if (V) resize();
    }, 120);
  }).observe(board);

}
