/**
 * Placeholder islands for the archipelago map, drawn as SVG at build time until the author's paintings arrive
 * (assets/altessa/islands/{id}.webp, 1536×1024 with alpha). Each is a torn-off mass of rock lit from the upper
 * left: a plateau with a white town and terracotta roofs on top, strata down the cliff, roots hanging from the
 * underside and pale violet crystals pushing out of it. Aldaya is only an outline in fog.
 * Every drawing also reports the box it really fills and its highest point, as fractions of the frame,
 * so the map can fit the camera, the hit area and the pennant's mast to the drawing.
 */
import { mulberry32 } from '~/scripts/rand';
import type { IslandId } from '~/i18n/altessa/archipelago.en';

const ART_W = 1536;
const ART_H = 1024;

export interface IslandArt {
  uri: string;
  /** the box the drawing fills: x0, y0, x1, y1 as fractions of the frame */
  box: [number, number, number, number];
  /** the highest point of the drawing (where the pennant's mast stands), as fractions of the frame */
  top: [number, number];
}

type P = [number, number];
const n0 = (v: number) => Math.round(v * 10) / 10;
const pts = (a: P[]) => a.map((p) => `${n0(p[0])},${n0(p[1])}`).join(' ');

/** a smooth closed or open path through points (Catmull-Rom as cubic Béziers) */
function smooth(p: P[], closed = true) {
  const n = p.length;
  const at = (i: number) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${n0(p[0][0])} ${n0(p[0][1])}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${n0(c1[0])} ${n0(c1[1])} ${n0(c2[0])} ${n0(c2[1])} ${n0(p2[0])} ${n0(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}

/* palette: sunlit sandstone to a cool blue shadow, whitewash, terracotta, sail ochre, crystal violet */
const C = {
  rockHi: '#cfae82',
  rockMid: '#9a7660',
  rockLo: '#4a4553',
  rockDeep: '#262b3a',
  earth: '#b39a6e',
  earthLo: '#8f7b58',
  grass: '#7d8656',
  ink: '#2a2329',
  wall: '#f1ece2',
  wallSide: '#c4bcad',
  wallShade: '#a49c8f',
  roof: '#c8764e',
  roofBack: '#a65c3b',
  roofSide: '#8a4a30',
  window: '#5b4a43',
  tree: '#4f5c3b',
  treeHi: '#76845a',
  root: '#4b3a2f',
  crysHi: '#e4dcf8',
  crysMid: '#c2b4ea',
  crysLo: '#8c7dbf',
  crysInk: '#584c86',
  hull: '#5a3f2d',
  sail: '#e2b874',
  sailShade: '#b88d4f',
  flag: '#b4553a',
};

interface Ctx {
  rnd: () => number;
  out: string[];
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  top: P;
}
const grow = (c: Ctx, x: number, y: number) => {
  if (x < c.x0) c.x0 = x;
  if (x > c.x1) c.x1 = x;
  if (y < c.y0) c.y0 = y;
  if (y > c.y1) c.y1 = y;
  if (y < c.top[1]) c.top = [x, y];
};
const growAll = (c: Ctx, a: P[]) => a.forEach((p) => grow(c, p[0], p[1]));
const R = (c: Ctx, a: number, b: number) => a + (b - a) * c.rnd();

/* ---------- the rock ---------- */
interface RockSpec {
  cx: number;
  /** y of the plateau's centre */
  top: number;
  /** half width of the plateau */
  hw: number;
  /** half height of the plateau ellipse (how much of the top we see) */
  ry: number;
  /** from the rim to the lowest tip */
  depth: number;
  /** where the tip ends up, as an x */
  tipX: number;
  /** how ragged the sides are */
  jag?: number;
  /** a profile exponent: low is a blunt mass, high a spire */
  taper?: number;
}
interface Rock {
  spec: RockSpec;
  body: P[];
  rim: P[];
  topFace: P[];
  left: P[];
  right: P[];
  /** the x range of the plateau at a given y (for placing houses) */
  span: (y: number) => [number, number];
}

function makeRock(c: Ctx, s: RockSpec): Rock {
  const jag = s.jag ?? 0.12;
  const taper = s.taper ?? 0.7;
  const N = 26;
  const topFace: P[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const k = 1 + (c.rnd() - 0.5) * 0.05;
    topFace.push([s.cx + Math.cos(a) * s.hw * k, s.top + Math.sin(a) * s.ry * k]);
  }
  // the front rim: the lower half of the plateau, left to right
  const rim: P[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI - (i / 16) * Math.PI;
    rim.push([s.cx + Math.cos(a) * s.hw, s.top + Math.sin(a) * s.ry]);
  }
  const steps = 15;
  const right: P[] = [];
  const left: P[] = [];
  const y0 = s.top + s.ry * 0.1;
  let ledgeR = 0;
  let ledgeL = 0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = y0 + t * s.depth;
    const cxT = s.cx + (s.tipX - s.cx) * Math.pow(t, 1.4);
    const w = s.hw * Math.pow(1 - t, taper);
    if (c.rnd() < 0.22) ledgeR += 0.08;
    if (c.rnd() < 0.22) ledgeL += 0.08;
    const wr = i === 0 ? s.hw : w * (1 + (c.rnd() - 0.5) * jag * 2 - ledgeR * (1 - t));
    const wl = i === 0 ? s.hw : w * (1 + (c.rnd() - 0.5) * jag * 2 - ledgeL * (1 - t));
    right.push([i === 0 ? s.cx + s.hw : cxT + Math.max(0, wr), y]);
    left.push([i === 0 ? s.cx - s.hw : cxT - Math.max(0, wl), y]);
  }
  // a ragged tip: a few teeth between the last points of either side
  const tipY = y0 + s.depth;
  const tip: P[] = [
    [s.tipX + R(c, 8, 22), tipY - R(c, 20, 50)],
    [s.tipX + R(c, -4, 6), tipY + R(c, 0, 18)],
    [s.tipX - R(c, 10, 26), tipY - R(c, 24, 60)],
  ];
  right.pop();
  left.pop();
  const body: P[] = [...rim, ...right.slice(1), ...tip, ...left.slice(1).reverse()];
  growAll(c, body);
  growAll(c, topFace);
  const span = (y: number): [number, number] => {
    const v = Math.max(-1, Math.min(1, (y - s.top) / s.ry));
    const h = Math.sqrt(1 - v * v) * s.hw;
    return [s.cx - h, s.cx + h];
  };
  return { spec: s, body, rim, topFace, left, right, span };
}

let uid = 0;
function drawRock(c: Ctx, r: Rock, opts: { strata?: number } = {}) {
  const id = `r${uid++}`;
  const s = r.spec;
  const bot = s.top + s.depth + 40;
  c.out.push(
    `<defs>` +
      `<linearGradient id='${id}v' x1='0' y1='${n0(s.top)}' x2='0' y2='${n0(bot)}' gradientUnits='userSpaceOnUse'>` +
      `<stop offset='0' stop-color='${C.rockHi}'/><stop offset='0.28' stop-color='${C.rockMid}'/><stop offset='0.68' stop-color='${C.rockLo}'/><stop offset='1' stop-color='${C.rockDeep}'/></linearGradient>` +
      `<linearGradient id='${id}h' x1='${n0(s.cx - s.hw)}' y1='0' x2='${n0(s.cx + s.hw)}' y2='0' gradientUnits='userSpaceOnUse'>` +
      `<stop offset='0' stop-color='#fff4dc' stop-opacity='0.2'/><stop offset='0.45' stop-color='#fff4dc' stop-opacity='0'/><stop offset='1' stop-color='#0c1424' stop-opacity='0.45'/></linearGradient>` +
      `<linearGradient id='${id}t' x1='0' y1='${n0(s.top - s.ry)}' x2='0' y2='${n0(s.top + s.ry)}' gradientUnits='userSpaceOnUse'>` +
      `<stop offset='0' stop-color='${C.earthLo}'/><stop offset='1' stop-color='${C.earth}'/></linearGradient>` +
      `<clipPath id='${id}c'><path d='${smooth(r.body)}'/></clipPath>` +
      `</defs>`,
  );
  const bodyD = smooth(r.body);
  c.out.push(`<path d='${bodyD}' fill='url(#${id}v)'/>`);
  c.out.push(`<path d='${bodyD}' fill='url(#${id}h)'/>`);
  // strata: soft bands following the cliff, clipped to the rock
  const layers = opts.strata ?? 6;
  let g = `<g clip-path='url(#${id}c)' fill='none' stroke-linecap='round'>`;
  for (let i = 1; i <= layers; i++) {
    const t = i / (layers + 1);
    const y = s.top + s.ry * 0.4 + t * s.depth * 0.9;
    const line: P[] = [];
    for (let k = 0; k <= 8; k++) {
      const x = s.cx - s.hw * 1.1 + (k / 8) * s.hw * 2.2;
      line.push([x, y + Math.sin(k * 1.3 + i) * 6 + (c.rnd() - 0.5) * 8 + Math.abs(x - s.cx) * -0.05]);
    }
    g += `<path d='${smooth(line, false)}' stroke='${i % 2 ? '#2a2430' : '#f3dcb6'}' stroke-opacity='${i % 2 ? 0.22 : 0.1}' stroke-width='${n0(R(c, 2, 5))}'/>`;
  }
  // cracks: short dark strokes down the face
  for (let i = 0; i < 14; i++) {
    const x = s.cx + (c.rnd() - 0.5) * s.hw * 1.6;
    const y = s.top + s.ry + c.rnd() * s.depth * 0.7;
    const l = R(c, 20, 70);
    g += `<path d='M${n0(x)} ${n0(y)} l${n0((c.rnd() - 0.5) * 12)} ${n0(l * 0.5)} l${n0((c.rnd() - 0.5) * 10)} ${n0(l * 0.5)}' stroke='#221d26' stroke-opacity='0.28' stroke-width='1.6'/>`;
  }
  g += `</g>`;
  c.out.push(g);
  c.out.push(`<path d='${bodyD}' fill='none' stroke='${C.ink}' stroke-opacity='0.6' stroke-width='2.4' stroke-linejoin='round'/>`);
  // the plateau
  c.out.push(`<path d='${smooth(r.topFace)}' fill='url(#${id}t)' stroke='${C.ink}' stroke-opacity='0.45' stroke-width='1.8'/>`);
  // the lit lip of the rim
  c.out.push(`<path d='${smooth(r.rim, false)}' fill='none' stroke='#f2dcb2' stroke-opacity='0.55' stroke-width='3'/>`);
}

/* ---------- roots and crystals under the rock ---------- */
function underside(r: Rock, t: number, side: -1 | 0 | 1, c: Ctx): P {
  const s = r.spec;
  const idx = Math.min(r.right.length - 1, Math.max(1, Math.round(t * (r.right.length - 1))));
  if (side === 1) return r.right[idx];
  if (side === -1) return r.left[idx];
  const a = r.left[idx];
  const b = r.right[idx];
  const k = 0.25 + c.rnd() * 0.5;
  return [a[0] + (b[0] - a[0]) * k, a[1] + s.depth * 0.04];
}

function drawRoots(c: Ctx, r: Rock, count: number) {
  let g = `<g fill='none' stroke='${C.root}' stroke-linecap='round'>`;
  for (let i = 0; i < count; i++) {
    const t = R(c, 0.35, 0.95);
    const side = (c.rnd() < 0.4 ? -1 : c.rnd() < 0.6 ? 1 : 0) as -1 | 0 | 1;
    const [x, y] = underside(r, t, side, c);
    const l = R(c, 50, 190) * (1.2 - t * 0.4);
    const sw = R(c, -30, 30);
    const d = `M${n0(x)} ${n0(y - 6)} C${n0(x + sw * 0.3)} ${n0(y + l * 0.35)} ${n0(x + sw)} ${n0(y + l * 0.6)} ${n0(x + sw * 0.7)} ${n0(y + l)}`;
    g += `<path d='${d}' stroke-width='${n0(R(c, 1.6, 4))}' stroke-opacity='0.85'/>`;
    if (c.rnd() < 0.5) {
      const bx = x + sw * 0.5;
      const by = y + l * 0.5;
      g += `<path d='M${n0(bx)} ${n0(by)} q${n0(R(c, -24, 24))} ${n0(l * 0.25)} ${n0(R(c, -10, 10))} ${n0(l * 0.45)}' stroke-width='1.2' stroke-opacity='0.7'/>`;
      grow(c, bx, by + l * 0.45);
    }
    grow(c, x + sw * 0.7, y + l);
  }
  c.out.push(g + `</g>`);
}

function crystal(c: Ctx, x: number, y: number, ang: number, len: number, glow = true) {
  const w = len * R(c, 0.22, 0.32);
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const nx = -dy;
  const ny = dx;
  const at = (a: number, b: number): P => [x + dx * a + nx * b, y + dy * a + ny * b];
  const bl = at(0, -w / 2);
  const br = at(0, w / 2);
  const ml = at(len * 0.72, -w / 2);
  const mr = at(len * 0.72, w / 2);
  const tip = at(len, 0);
  const axisB = at(0, w * 0.08);
  const axisM = at(len * 0.72, w * 0.08);
  let s = '';
  if (glow) s += `<ellipse cx='${n0(x + dx * len * 0.5)}' cy='${n0(y + dy * len * 0.5)}' rx='${n0(len * 0.55)}' ry='${n0(len * 0.4)}' fill='${C.crysMid}' opacity='0.22' filter='url(#glow)'/>`;
  s += `<polygon points='${pts([bl, ml, tip, axisM, axisB])}' fill='${C.crysHi}'/>`;
  s += `<polygon points='${pts([axisB, axisM, tip, mr, br])}' fill='${C.crysLo}'/>`;
  s += `<polygon points='${pts([bl, ml, tip, mr, br])}' fill='none' stroke='${C.crysInk}' stroke-width='1.3' stroke-linejoin='round' stroke-opacity='0.8'/>`;
  s += `<path d='M${n0(axisB[0])} ${n0(axisB[1])} L${n0(axisM[0])} ${n0(axisM[1])} L${n0(tip[0])} ${n0(tip[1])}' stroke='#fff' stroke-opacity='0.5' stroke-width='1' fill='none'/>`;
  grow(c, tip[0], tip[1]);
  grow(c, bl[0], bl[1]);
  grow(c, br[0], br[1]);
  return s;
}

function drawCrystals(c: Ctx, r: Rock, count: number, scale = 1) {
  let g = '';
  for (let i = 0; i < count; i++) {
    const t = R(c, 0.4, 0.97);
    const pick = c.rnd();
    const side = (pick < 0.32 ? -1 : pick < 0.64 ? 1 : 0) as -1 | 0 | 1;
    const [x, y] = underside(r, t, side, c);
    const base = side === 1 ? R(c, 0.15, 0.95) : side === -1 ? Math.PI - R(c, 0.15, 0.95) : Math.PI / 2 + R(c, -0.4, 0.4);
    const len = R(c, 26, 92) * scale * (0.7 + t * 0.5);
    // a main prism and sometimes two smaller ones fanning from the same root
    const ix = x - Math.cos(base) * len * 0.2;
    const iy = y - Math.sin(base) * len * 0.2;
    g += crystal(c, ix, iy, base, len);
    if (c.rnd() < 0.55) g += crystal(c, ix, iy, base + R(c, 0.25, 0.5), len * R(c, 0.45, 0.7), false);
    if (c.rnd() < 0.35) g += crystal(c, ix, iy, base - R(c, 0.25, 0.5), len * R(c, 0.4, 0.6), false);
  }
  c.out.push(g);
}

/* ---------- the town ---------- */
interface House {
  x: number;
  y: number;
  w: number;
  h: number;
  d: number;
  kind: 'house' | 'tower' | 'dome' | 'flat' | 'hut' | 'tree' | 'cypress';
  flag?: boolean;
}

function drawHouse(hs: House, c: Ctx) {
  const { x, y, w, h, d } = hs;
  let s = '';
  if (hs.kind === 'cypress') {
    s += `<ellipse cx='${n0(x)}' cy='${n0(y - h / 2)}' rx='${n0(w / 2)}' ry='${n0(h / 2)}' fill='${C.tree}'/>`;
    s += `<ellipse cx='${n0(x - w * 0.15)}' cy='${n0(y - h * 0.6)}' rx='${n0(w * 0.18)}' ry='${n0(h * 0.3)}' fill='${C.treeHi}' opacity='0.7'/>`;
    grow(c, x, y - h);
    return s;
  }
  if (hs.kind === 'tree') {
    s += `<ellipse cx='${n0(x)}' cy='${n0(y - h / 2)}' rx='${n0(w / 2)}' ry='${n0(h / 2)}' fill='${C.tree}'/>`;
    s += `<ellipse cx='${n0(x - w * 0.12)}' cy='${n0(y - h * 0.62)}' rx='${n0(w * 0.3)}' ry='${n0(h * 0.26)}' fill='${C.treeHi}' opacity='0.75'/>`;
    grow(c, x, y - h);
    return s;
  }
  const L = x - w / 2;
  const Rr = x + w / 2;
  const T = y - h;
  const dd = d * 0.5;
  // the side face, in shade
  s += `<polygon points='${pts([
    [Rr, T],
    [Rr + d, T - dd],
    [Rr + d, y - dd],
    [Rr, y],
  ])}' fill='${C.wallSide}'/>`;
  // the front face, in sun
  s += `<rect x='${n0(L)}' y='${n0(T)}' width='${n0(w)}' height='${n0(h)}' fill='${C.wall}'/>`;
  if (w > 14 && h > 12 && hs.kind !== 'hut') {
    const rows = h > 34 ? 2 : 1;
    const cols = Math.max(1, Math.floor(w / 13));
    for (let rr = 0; rr < rows; rr++)
      for (let cc = 0; cc < cols; cc++) {
        if (c.rnd() < 0.3) continue;
        const wx = L + ((cc + 0.5) / cols) * w - 1.8;
        const wy = T + h * (rows === 1 ? 0.35 : 0.22 + rr * 0.4);
        s += `<rect x='${n0(wx)}' y='${n0(wy)}' width='3.6' height='${n0(Math.min(9, h * 0.22))}' fill='${C.window}' opacity='0.75'/>`;
      }
  }
  if (hs.kind === 'flat' || hs.kind === 'hut') {
    s += `<polygon points='${pts([
      [L, T],
      [Rr, T],
      [Rr + d, T - dd],
      [L + d, T - dd],
    ])}' fill='#e7dfcf'/>`;
    if (hs.kind === 'hut') s += `<path d='M${n0(L - 1)} ${n0(T)} h${n0(w + 2)}' stroke='${C.roof}' stroke-width='2.4'/>`;
  } else if (hs.kind === 'dome') {
    const r = (w + d * 0.6) / 2;
    const cx = x + d * 0.3;
    s += `<path d='M${n0(cx - r)} ${n0(T - dd * 0.5)} A${n0(r)} ${n0(r * 0.9)} 0 0 1 ${n0(cx + r)} ${n0(T - dd * 0.5)} Z' fill='${C.wall}'/>`;
    s += `<path d='M${n0(cx + r * 0.1)} ${n0(T - dd * 0.5 - r * 0.88)} A${n0(r)} ${n0(r * 0.9)} 0 0 1 ${n0(cx + r)} ${n0(T - dd * 0.5)} L${n0(cx + r * 0.3)} ${n0(T - dd * 0.5)} Z' fill='${C.wallShade}' opacity='0.75'/>`;
    s += `<path d='M${n0(cx)} ${n0(T - dd * 0.5 - r * 0.9)} v-${n0(r * 0.4)}' stroke='${C.ink}' stroke-width='1.6'/>`;
    grow(c, cx, T - r * 1.4);
  } else {
    // a hipped terracotta roof, its ridge lifted over the middle of the house
    const rh = hs.kind === 'tower' ? w * 1.1 : Math.min(w, d) * 0.45 + 3;
    const A: P = [L - 2, T + 1];
    const B: P = [Rr + 2, T + 1];
    const Cc: P = [Rr + d + 2, T - dd];
    const D: P = [L + d - 2, T - dd];
    if (hs.kind === 'tower') {
      const apex: P = [x + d / 2, T - dd / 2 - rh];
      s += `<polygon points='${pts([A, B, apex])}' fill='${C.roof}'/>`;
      s += `<polygon points='${pts([B, Cc, apex])}' fill='${C.roofSide}'/>`;
      grow(c, apex[0], apex[1]);
      if (hs.flag) {
        s += `<path d='M${n0(apex[0])} ${n0(apex[1])} v-22' stroke='${C.ink}' stroke-width='1.6'/>`;
        s += `<path d='M${n0(apex[0])} ${n0(apex[1] - 22)} l18 4 l-18 5 Z' fill='${C.flag}'/>`;
        grow(c, apex[0], apex[1] - 22);
      }
    } else {
      const inset = w * 0.18;
      const rl: P = [(A[0] + D[0]) / 2 + inset, (A[1] + D[1]) / 2 - rh];
      const rr: P = [(B[0] + Cc[0]) / 2 - inset, (B[1] + Cc[1]) / 2 - rh];
      s += `<polygon points='${pts([D, Cc, rr, rl])}' fill='${C.roofBack}'/>`;
      s += `<polygon points='${pts([A, B, rr, rl])}' fill='${C.roof}'/>`;
      s += `<polygon points='${pts([B, Cc, rr])}' fill='${C.roofSide}'/>`;
      s += `<path d='M${n0(A[0])} ${n0(A[1])} L${n0(B[0])} ${n0(B[1])}' stroke='#6e3a24' stroke-opacity='0.55' stroke-width='1.2'/>`;
      grow(c, rl[0], rl[1]);
    }
  }
  s += `<path d='M${n0(L)} ${n0(y)} V${n0(T)} M${n0(Rr)} ${n0(T)} V${n0(y)} L${n0(Rr + d)} ${n0(y - dd)}' stroke='${C.ink}' stroke-opacity='0.35' stroke-width='1' fill='none'/>`;
  grow(c, L, T);
  return s;
}

function drawTown(c: Ctx, items: House[]) {
  items.sort((a, b) => a.y - b.y);
  c.out.push(items.map((h) => drawHouse(h, c)).join(''));
}

/** fills a plateau with houses and trees, back rows smaller */
function scatterTown(c: Ctx, r: Rock, o: { count: number; size: number; keep?: (x: number, y: number) => boolean; trees?: number; kind?: House['kind']; towers?: number }) {
  const s = r.spec;
  const out: House[] = [];
  let tries = 0;
  while (out.length < o.count && tries++ < o.count * 30) {
    const y = s.top + (c.rnd() * 2 - 1) * s.ry * 0.78;
    const [a, b] = r.span(y);
    const x = a + 0.12 * (b - a) + c.rnd() * (b - a) * 0.76;
    if (o.keep && !o.keep(x, y)) continue;
    const front = (y - (s.top - s.ry)) / (2 * s.ry);
    const k = o.size * (0.7 + front * 0.45);
    const w = k * R(c, 0.8, 1.5);
    if (out.some((h) => Math.abs(h.x - x) < (h.w + w) * 0.42 && Math.abs(h.y - y) < 7)) continue;
    const tower = out.length < (o.towers ?? 0);
    out.push({
      x,
      y,
      w: tower ? k * 0.7 : w,
      h: tower ? k * R(c, 2.4, 3.2) : k * R(c, 0.7, 1.15),
      d: k * R(c, 0.4, 0.6),
      kind: tower ? 'tower' : (o.kind ?? 'house'),
      flag: tower && c.rnd() < 0.6,
    });
  }
  for (let i = 0; i < (o.trees ?? 0); i++) {
    const y = s.top + (c.rnd() * 2 - 1) * s.ry * 0.8;
    const [a, b] = r.span(y);
    const x = a + 0.08 * (b - a) + c.rnd() * (b - a) * 0.84;
    if (o.keep && !o.keep(x, y)) continue;
    const cyp = c.rnd() < 0.55;
    out.push({ x, y, w: cyp ? R(c, 7, 10) : R(c, 16, 26), h: cyp ? R(c, 26, 40) : R(c, 13, 20), d: 0, kind: cyp ? 'cypress' : 'tree' });
  }
  return out;
}

/* ---------- ships, piers, details ---------- */
function ship(c: Ctx, x: number, y: number, s: number, dir: 1 | -1, dark = false) {
  const hx = (v: number) => x + v * s * dir;
  const hy = (v: number) => y + v * s;
  const sail = dark ? '#3c3a40' : C.sail;
  const shade = dark ? '#28262c' : C.sailShade;
  let g = '';
  g += `<path d='M${n0(hx(-22))} ${n0(hy(0))} L${n0(hx(24))} ${n0(hy(0))} L${n0(hx(17))} ${n0(hy(8))} L${n0(hx(-17))} ${n0(hy(8))} Z' fill='${C.hull}' stroke='${C.ink}' stroke-width='1'/>`;
  g += `<path d='M${n0(hx(0))} ${n0(hy(0))} V${n0(hy(-40))} M${n0(hx(-12))} ${n0(hy(0))} V${n0(hy(-28))}' stroke='${C.ink}' stroke-width='1.4'/>`;
  g += `<path d='M${n0(hx(1))} ${n0(hy(-37))} Q${n0(hx(16))} ${n0(hy(-24))} ${n0(hx(1))} ${n0(hy(-8))} Z' fill='${sail}'/>`;
  g += `<path d='M${n0(hx(-11))} ${n0(hy(-26))} Q${n0(hx(-1))} ${n0(hy(-17))} ${n0(hx(-11))} ${n0(hy(-6))} Z' fill='${shade}'/>`;
  g += `<path d='M${n0(hx(0))} ${n0(hy(-40))} l${n0(10 * dir * s)} ${n0(2 * s)} l${n0(-10 * dir * s)} ${n0(2.5 * s)} Z' fill='${C.flag}'/>`;
  grow(c, hx(-22), hy(-40));
  grow(c, hx(24), hy(8));
  return g;
}

function pier(c: Ctx, x: number, y: number, len: number, dir: 1 | -1) {
  const x2 = x + len * dir;
  let g = `<path d='M${n0(x)} ${n0(y)} L${n0(x2)} ${n0(y)} L${n0(x2)} ${n0(y + 9)} L${n0(x)} ${n0(y + 9)} Z' fill='#d9cdb4' stroke='${C.ink}' stroke-opacity='0.6' stroke-width='1.2'/>`;
  for (let i = 1; i <= 3; i++) {
    const px = x + (len * dir * i) / 3.4;
    g += `<path d='M${n0(px)} ${n0(y + 9)} L${n0(x + dir * 6)} ${n0(y + 30 + i * 12)}' stroke='#7b6650' stroke-width='2'/>`;
  }
  grow(c, x2, y);
  return g;
}

/* ---------- the islands ---------- */
const ctx = (seed: number): Ctx => ({ rnd: mulberry32(seed), out: [], x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, top: [0, 1e9] });

function valcera(c: Ctx) {
  const r = makeRock(c, { cx: 760, top: 330, hw: 520, ry: 92, depth: 470, tipX: 700, jag: 0.1, taper: 0.62 });
  drawRoots(c, r, 26);
  drawCrystals(c, r, 13, 1.15);
  drawRock(c, r);
  // the royal yards on the left: a hull framed upside down on a shelf
  let yard = pier(c, 252, 352, 70, -1);
  yard += `<path d='M168 344 Q205 312 244 344' fill='none' stroke='#8a6a4c' stroke-width='3'/>`;
  for (let i = 0; i < 6; i++) yard += `<path d='M${176 + i * 12} 344 q2 -${10 + Math.sin(i / 1.6) * 14} 4 -${12 + Math.sin(i / 1.6) * 16}' stroke='#8a6a4c' stroke-width='1.6' fill='none'/>`;
  c.out.push(yard);
  // the harbour on the right: stone piers and moored ships
  c.out.push(pier(c, 1268, 362, 120, 1) + pier(c, 1250, 396, 90, 1));
  c.out.push(ship(c, 1352, 356, 1.05, 1) + ship(c, 1318, 392, 0.9, -1));
  const town = scatterTown(c, r, { count: 70, size: 30, trees: 16, towers: 3, keep: (x, y) => !(Math.abs(x - 760) < 110 && y < 320) });
  // the palace: a long block with corner towers at the back centre
  town.push({ x: 760, y: 300, w: 150, h: 46, d: 40, kind: 'house' });
  town.push({ x: 690, y: 304, w: 24, h: 92, d: 18, kind: 'tower', flag: true });
  town.push({ x: 834, y: 304, w: 24, h: 84, d: 18, kind: 'tower', flag: true });
  town.push({ x: 760, y: 266, w: 46, h: 30, d: 30, kind: 'dome' });
  drawTown(c, town);
}

function portoLume(c: Ctx) {
  const r = makeRock(c, { cx: 780, top: 360, hw: 430, ry: 84, depth: 440, tipX: 830, jag: 0.14, taper: 0.75 });
  drawRoots(c, r, 18);
  drawCrystals(c, r, 11);
  drawRock(c, r);
  c.out.push(pier(c, 362, 392, 110, -1) + ship(c, 288, 386, 1, -1) + pier(c, 1200, 380, 70, 1));
  const town = scatterTown(c, r, { count: 62, size: 24, trees: 7, towers: 2, keep: (x, y) => !(Math.abs(x - 800) < 70 && y < 340) });
  // tall merchant houses
  town.forEach((h) => {
    if (h.kind === 'house') h.h *= 1.45;
  });
  town.push({ x: 800, y: 330, w: 26, h: 130, d: 20, kind: 'tower', flag: true });
  town.push({ x: 880, y: 356, w: 78, h: 40, d: 34, kind: 'dome' });
  drawTown(c, town);
}

function serreval(c: Ctx) {
  const r = makeRock(c, { cx: 760, top: 300, hw: 260, ry: 62, depth: 600, tipX: 790, jag: 0.16, taper: 0.9 });
  drawRoots(c, r, 14);
  drawCrystals(c, r, 12, 0.95);
  drawRock(c, r, { strata: 8 });
  // the novices' stair: a zigzag cut down the left face
  const st: P[] = [];
  let x = 560;
  let y = 340;
  for (let i = 0; i < 9; i++) {
    st.push([x, y]);
    x += i % 2 ? -46 : 46;
    y += 30;
  }
  c.out.push(`<polyline points='${pts(st)}' fill='none' stroke='#efe3c8' stroke-opacity='0.75' stroke-width='3' stroke-linejoin='round'/>`);
  c.out.push(`<polyline points='${pts(st)}' fill='none' stroke='${C.ink}' stroke-opacity='0.35' stroke-width='1' stroke-dasharray='2 4' transform='translate(0 3)'/>`);
  // a sealed cell: a small dark door in the cliff
  c.out.push(`<path d='M846 452 h22 v-20 a11 11 0 0 0 -22 0 Z' fill='#1c1a22' stroke='#e9dcc0' stroke-opacity='0.6' stroke-width='1.6'/>`);
  // the old stone with the text, pale under the crystals
  c.out.push(`<rect x='744' y='728' width='40' height='54' fill='#d8cdb5' opacity='0.85' stroke='${C.ink}' stroke-width='1.2'/>`);
  for (let i = 0; i < 5; i++) c.out.push(`<path d='M750 ${738 + i * 9} h${n0(R(c, 16, 28))}' stroke='#5c5160' stroke-width='1.4'/>`);
  const town: House[] = [
    // the church: a long nave, a dome over the crossing and a bell tower
    { x: 760, y: 300, w: 150, h: 44, d: 44, kind: 'house' },
    { x: 790, y: 286, w: 60, h: 40, d: 40, kind: 'dome' },
    { x: 670, y: 304, w: 30, h: 120, d: 22, kind: 'tower', flag: true },
    { x: 870, y: 326, w: 60, h: 28, d: 24, kind: 'house' },
    { x: 640, y: 334, w: 56, h: 26, d: 22, kind: 'house' },
    { x: 720, y: 342, w: 44, h: 22, d: 20, kind: 'flat' },
    { x: 820, y: 344, w: 40, h: 20, d: 20, kind: 'flat' },
    { x: 590, y: 312, w: 8, h: 34, d: 0, kind: 'cypress' },
    { x: 930, y: 310, w: 8, h: 30, d: 0, kind: 'cypress' },
    { x: 905, y: 340, w: 8, h: 36, d: 0, kind: 'cypress' },
  ];
  drawTown(c, town);
}

function teeth(c: Ctx) {
  const rocks: Rock[] = [
    makeRock(c, { cx: 470, top: 360, hw: 150, ry: 34, depth: 400, tipX: 500, jag: 0.25, taper: 0.9 }),
    makeRock(c, { cx: 1080, top: 400, hw: 130, ry: 30, depth: 360, tipX: 1060, jag: 0.25, taper: 0.9 }),
    makeRock(c, { cx: 760, top: 300, hw: 210, ry: 42, depth: 540, tipX: 790, jag: 0.22, taper: 0.85 }),
    makeRock(c, { cx: 300, top: 470, hw: 90, ry: 22, depth: 250, tipX: 320, jag: 0.3, taper: 1 }),
    makeRock(c, { cx: 1250, top: 500, hw: 80, ry: 20, depth: 220, tipX: 1240, jag: 0.3, taper: 1 }),
  ];
  // rope bridges between the tops
  const bridge = (a: P, b: P) => `<path d='M${n0(a[0])} ${n0(a[1])} Q${n0((a[0] + b[0]) / 2)} ${n0(Math.max(a[1], b[1]) + 34)} ${n0(b[0])} ${n0(b[1])}' fill='none' stroke='#6b5643' stroke-width='2'/>`;
  [3, 0, 4, 1, 2].forEach((i) => {
    drawRoots(c, rocks[i], 6);
    drawCrystals(c, rocks[i], 3, 0.8);
    drawRock(c, rocks[i], { strata: 5 });
  });
  c.out.push(bridge([600, 330], [575, 360]) + bridge([620, 300], [600, 362]) + bridge([955, 318], [968, 400]) + bridge([380, 470], [340, 470]));
  // the tavern hung on chains under the big rock
  c.out.push(`<path d='M770 780 L760 838 M820 776 L834 838' stroke='#3a3436' stroke-width='2' stroke-dasharray='3 2'/>`);
  c.out.push(`<rect x='748' y='838' width='98' height='36' fill='${C.wall}' stroke='${C.ink}' stroke-width='1.4'/><path d='M744 838 L850 838 L838 824 L756 824 Z' fill='${C.roofSide}'/><rect x='770' y='848' width='6' height='10' fill='#f0c478'/><rect x='806' y='848' width='6' height='10' fill='#f0c478'/>`);
  grow(c, 850, 874);
  // dark-sailed ships moored in the gap between the rocks
  c.out.push(ship(c, 980, 520, 1, -1, true) + ship(c, 600, 560, 0.85, 1, true));
  const huts: House[] = [];
  const onTop = (r: Rock, n: number, size: number) => {
    for (let i = 0; i < n; i++) {
      const y = r.spec.top + (c.rnd() * 2 - 1) * r.spec.ry * 0.6;
      const [a, b] = r.span(y);
      huts.push({ x: a + (b - a) * (0.2 + c.rnd() * 0.6), y, w: size * R(c, 0.8, 1.3), h: size * R(c, 0.6, 0.9), d: size * 0.5, kind: c.rnd() < 0.5 ? 'hut' : 'house' });
    }
  };
  onTop(rocks[2], 9, 22);
  onTop(rocks[0], 5, 18);
  onTop(rocks[1], 4, 18);
  huts.push({ x: 760, y: 288, w: 20, h: 64, d: 14, kind: 'tower', flag: true });
  drawTown(c, huts);
}

function tessaly(c: Ctx) {
  const r = makeRock(c, { cx: 770, top: 350, hw: 400, ry: 96, depth: 380, tipX: 760, jag: 0.1, taper: 0.55 });
  drawRoots(c, r, 30);
  drawCrystals(c, r, 9, 0.9);
  drawRock(c, r);
  // terraces: green steps over the plateau
  let terr = '';
  for (let i = 1; i <= 4; i++) {
    const k = 1 - i * 0.18;
    terr += `<ellipse cx='${770 + i * 10}' cy='${350 - i * 6}' rx='${n0(400 * k)}' ry='${n0(96 * k)}' fill='${i % 2 ? C.grass : '#97955f'}' fill-opacity='0.55' stroke='#5d6440' stroke-opacity='0.5' stroke-width='1.4'/>`;
  }
  c.out.push(terr);
  // knotted cords hanging down the left cliff
  let cords = '';
  for (let i = 0; i < 7; i++) {
    const x = 420 + i * 18 + R(c, -4, 4);
    const y = 372 + Math.abs(i - 3) * 4;
    const l = R(c, 70, 150);
    cords += `<path d='M${n0(x)} ${n0(y)} v${n0(l)}' stroke='#d9c39a' stroke-width='1.4'/>`;
    for (let k = 1; k < 5; k++) cords += `<circle cx='${n0(x)}' cy='${n0(y + (l * k) / 5)}' r='2.6' fill='#e8d6ad'/>`;
    grow(c, x, y + l);
  }
  c.out.push(cords);
  // the crown's first mooring, cut into the right rim
  c.out.push(pier(c, 1150, 372, 60, 1));
  const town = scatterTown(c, r, { count: 32, size: 22, trees: 14, kind: 'hut', keep: (x, y) => !(Math.abs(x - 790) < 40 && Math.abs(y - 340) < 20) });
  town.forEach((h, i) => {
    if (h.kind === 'hut' && i % 3 === 0) h.kind = 'dome';
  });
  drawTown(c, town);
  // the singing shaft: a dark mouth in the middle of the terraces
  c.out.push(`<ellipse cx='790' cy='342' rx='22' ry='8' fill='#1a1a22' stroke='#e3d2ac' stroke-opacity='0.6' stroke-width='1.4'/>`);
}

function aldaya(c: Ctx) {
  const r = makeRock(c, { cx: 770, top: 330, hw: 470, ry: 80, depth: 470, tipX: 760, jag: 0.14, taper: 0.7 });
  let g = `<g fill='none' stroke='#e6ecf4' stroke-linejoin='round' stroke-linecap='round'>`;
  g += `<path d='${smooth(r.body)}' fill='#dfe7f0' fill-opacity='0.07' stroke-opacity='0.85' stroke-width='3.5' stroke-dasharray='16 12'/>`;
  g += `<path d='${smooth(r.topFace)}' stroke-opacity='0.6' stroke-width='2.6' stroke-dasharray='10 12'/>`;
  // spires, half guessed
  const spire = (x: number, h: number) => `<path d='M${x - 10} 330 V${330 - h} L${x} ${318 - h} L${x + 10} ${330 - h} V330' stroke-opacity='0.55' stroke-width='2.2' stroke-dasharray='6 8'/>`;
  g += spire(640, 70) + spire(760, 120) + spire(860, 54);
  grow(c, 760, 318 - 120);
  g += `</g>`;
  // fog: soft banks through and around the outline
  let fog = '';
  for (let i = 0; i < 9; i++) {
    fog += `<ellipse cx='${n0(R(c, 380, 1160))}' cy='${n0(R(c, 300, 760))}' rx='${n0(R(c, 160, 300))}' ry='${n0(R(c, 40, 80))}' fill='#eef2f6' opacity='${n0(R(c, 0.1, 0.2) * 100) / 100}' filter='url(#fog)'/>`;
  }
  c.out.push(g, fog);
}

const BUILD: Record<IslandId, { seed: number; draw: (c: Ctx) => void }> = {
  valcera: { seed: 11, draw: valcera },
  'porto-lume': { seed: 23, draw: portoLume },
  serreval: { seed: 37, draw: serreval },
  teeth: { seed: 41, draw: teeth },
  tessaly: { seed: 53, draw: tessaly },
  aldaya: { seed: 67, draw: aldaya },
};

export function islandArt(id: IslandId): IslandArt {
  const b = BUILD[id];
  const c = ctx(b.seed);
  b.draw(c);
  const defs =
    `<defs><filter id='glow' x='-50%' y='-50%' width='200%' height='200%'><feGaussianBlur stdDeviation='10'/></filter>` +
    `<filter id='fog' x='-30%' y='-60%' width='160%' height='220%'><feGaussianBlur stdDeviation='26'/></filter></defs>`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${ART_W} ${ART_H}'>${defs}${c.out.join('')}</svg>`;
  const f = (v: number, m: number) => Math.max(0, Math.min(1, v / m));
  return {
    uri: `data:image/svg+xml,${encodeURIComponent(svg)}`,
    box: [f(c.x0, ART_W), f(c.y0, ART_H), f(c.x1, ART_W), f(c.y1, ART_H)],
    top: [f(c.top[0], ART_W), f(c.top[1], ART_H)],
  };
}
