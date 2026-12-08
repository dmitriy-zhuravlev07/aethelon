import { gsap, reduced, whenVisible } from '../core';
import { mulberry32 } from '../rand';
import { DAWN, MARKET, PALACE, PLACE_SPOTS, PLAN_H, PLAN_W, RING, RIVER, RIVER_W, RONDE, SLOTS, STREETS, ZONES } from '~/components/world/revenne/orlenne-places';
import type { PlanPlaceId, PlanSlotId } from '~/i18n/revenne/map.en';

/**
 * The plan of Orlenne, engraved in Canvas: a calm copperplate city plan drawn in pearl on the night of the page.
 * A clear order: the palace and its gardens on the axis, the river, four quarters of large blocks, the trident of
 * avenues and the ring of boulevards. Every name is set on the clearest side of its mark, and the blocks give way
 * round the names and the cartouche, so nothing is printed over anything else.
 * Now and then a bringer-out rewrites one of three places in plain view: the rest of the plan steps back, the
 * cartouche says what is happening, the old drawing dissolves and the new one is engraved in, and the old name is
 * struck through by hand with the new one written beside it. The rest of the time the plan is still.
 */

type Pt = [number, number];
type Poly = Pt[];
type Rgb = [number, number, number];

const rgba = (c: Rgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (t: number) => t * t * (3 - 2 * t);

const PEARL: Rgb = [236, 230, 218];
const WATER: Rgb = [170, 186, 232];
const ROSE: Rgb = [232, 186, 182];
const DAWN_C: Rgb = [242, 212, 180];
const GOLD: Rgb = [220, 191, 130];

/* ---------- polygon helpers ---------- */

const area = (p: Poly) => {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x0, y0] = p[i];
    const [x1, y1] = p[(i + 1) % p.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
};
const centroid = (p: Poly): Pt => {
  let x = 0;
  let y = 0;
  for (const q of p) {
    x += q[0];
    y += q[1];
  }
  return [x / p.length, y / p.length];
};
/** keep the part of a polygon where (p - o)·n >= d */
const clipHalf = (poly: Poly, ox: number, oy: number, nx: number, ny: number, d: number): Poly => {
  const out: Poly = [];
  const f = (p: Pt) => (p[0] - ox) * nx + (p[1] - oy) * ny - d;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const fa = f(a);
    const fb = f(b);
    if (fa >= 0) out.push(a);
    if (fa >= 0 !== fb >= 0) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
};
/** clip to a convex polygon, shrunk inwards by `inset` */
const clipConvex = (poly: Poly, clip: Poly, inset = 0): Poly => {
  const s = Math.sign(area(clip)) || 1;
  let out = poly;
  for (let i = 0; i < clip.length && out.length > 2; i++) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const l = Math.hypot(ex, ey) || 1;
    // inward normal
    out = clipHalf(out, a[0], a[1], (-ey / l) * s, (ex / l) * s, inset);
  }
  return out;
};
const ellipsePoly = (cx: number, cy: number, rx: number, ry: number, n = 72): Poly => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * rx, cy + Math.sin((i / n) * Math.PI * 2) * ry] as Pt);
const inRect = (x: number, y: number, r: { x0: number; y0: number; x1: number; y1: number }, m = 0) => x > r.x0 - m && x < r.x1 + m && y > r.y0 - m && y < r.y1 + m;
const inPoly = (x: number, y: number, p: Poly) => {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i];
    const [xj, yj] = p[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

/** a smooth line through control points, sampled about every `step` units */
function spline(cp: Pt[], step = 8): Pt[] {
  const out: Pt[] = [];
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

/* ---------- small engraved things ---------- */

/** horizontal water hatching inside the current clip */
const waterHatch = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, step: number, lw: number, a: number) => {
  g.strokeStyle = rgba(WATER, a);
  g.lineWidth = lw;
  g.beginPath();
  for (let y = y0; y < y1; y += step) {
    g.moveTo(x0, y);
    g.lineTo(x1, y);
  }
  g.stroke();
};
const diagHatch = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, step: number, dir: 1 | -1) => {
  g.beginPath();
  const h = y1 - y0;
  for (let x = x0 - h; x < x1 + h; x += step) {
    g.moveTo(x, y0);
    g.lineTo(x + h * dir, y1);
  }
  g.stroke();
};
const tree = (g: CanvasRenderingContext2D, x: number, y: number, r: number, lw: number, a: number) => {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.strokeStyle = rgba(PEARL, a);
  g.lineWidth = lw;
  g.stroke();
  // shadow to the south-east
  g.beginPath();
  g.arc(x + r * 0.25, y + r * 0.25, r * 0.55, 0, Math.PI * 2);
  g.fillStyle = rgba(PEARL, a * 0.28);
  g.fill();
};


/* ---------- the plan ---------- */

const RIVER_HW = RIVER_W / 2;
type Rect = { x0: number; y0: number; x1: number; y1: number };

interface River {
  pts: Pt[];
  poly: Poly;
  riverY: (x: number) => number;
}
function buildRiver(): River {
  const pts = spline(RIVER, 8);
  const riverY = (x: number) => {
    for (let i = 1; i < pts.length; i++)
      if (pts[i][0] >= x) {
        const [x0, y0] = pts[i - 1];
        const [x1, y1] = pts[i];
        return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
      }
    return pts[pts.length - 1][1];
  };
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    left.push([pts[i][0] + nx * RIVER_HW, pts[i][1] + ny * RIVER_HW]);
    right.push([pts[i][0] - nx * RIVER_HW, pts[i][1] - ny * RIVER_HW]);
  }
  return { pts, poly: [...left, ...right.reverse()], riverY };
}

/** where the imperial bridge and the two older bridges cross */
const BRIDGES = [250, 760, 1240];

interface Plan {
  blocks: { poly: Poly; pub: boolean }[];
  trees: Pt[];
  gates: { x: number; y: number; ang: number }[];
}

/**
 * Blocks from rotated grids, clipped to their quarter and the ring, cut by the avenues and the river, and kept
 * clear of the palace, the squares, the changing places, and every name and the cartouche (`clear`).
 */
function buildPlan(river: River, clear: Rect[]): Plan {
  const rnd = mulberry32(1771);
  const cuts: { a: Pt; b: Pt; hw: number }[] = STREETS.map((s) => ({ a: s.a, b: s.b, hw: s.w / 2 + 4 }));
  for (let i = 1; i < river.pts.length; i++) cuts.push({ a: river.pts[i - 1], b: river.pts[i], hw: RIVER_HW + 14 });
  const ring = ellipsePoly(RING.x, RING.y, RING.rx - 26, RING.ry - 26);
  const cutBlock = (poly: Poly): Poly => {
    let p = poly;
    for (const c of cuts) {
      if (p.length < 3) return p;
      const dx = c.b[0] - c.a[0];
      const dy = c.b[1] - c.a[1];
      const L = Math.hypot(dx, dy) || 1;
      const ux = dx / L;
      const uy = dy / L;
      const nx = -uy;
      const ny = ux;
      let tin = false;
      let smin = Infinity;
      let smax = -Infinity;
      for (const q of p) {
        const t = (q[0] - c.a[0]) * ux + (q[1] - c.a[1]) * uy;
        const s = (q[0] - c.a[0]) * nx + (q[1] - c.a[1]) * ny;
        if (t > -c.hw && t < L + c.hw) tin = true;
        smin = Math.min(smin, s);
        smax = Math.max(smax, s);
      }
      if (!tin || smin > c.hw || smax < -c.hw) continue;
      const [cx, cy] = centroid(p);
      const side = (cx - c.a[0]) * nx + (cy - c.a[1]) * ny >= 0 ? 1 : -1;
      p = clipHalf(p, c.a[0], c.a[1], nx * side, ny * side, c.hw);
    }
    return p;
  };
  const rects: Rect[] = [PALACE.clear, { x0: DAWN.x0 - 10, y0: DAWN.y0 - 10, x1: DAWN.x1 + 10, y1: DAWN.y1 + 10 }, ...clear];
  const circles: [number, number, number][] = [
    [RONDE.x, RONDE.y, RONDE.r + 16],
    [MARKET.x, MARKET.y, MARKET.r + 14],
    ...Object.values(SLOTS)
      .filter((s) => s.r > 0)
      .map((s) => [s.x, s.y, s.r + 12] as [number, number, number]),
  ];
  const clearBlock = (poly: Poly): Poly => {
    let p = poly;
    for (const r of rects) {
      if (p.length < 3) return p;
      const xs = p.map((q) => q[0]);
      const ys = p.map((q) => q[1]);
      if (Math.max(...xs) < r.x0 || Math.min(...xs) > r.x1 || Math.max(...ys) < r.y0 || Math.min(...ys) > r.y1) continue;
      const [cx, cy] = centroid(p);
      if (inRect(cx, cy, r)) return [];
      const gl = r.x0 - cx;
      const gr = cx - r.x1;
      const gt = r.y0 - cy;
      const gb = cy - r.y1;
      const m = Math.max(gl, gr, gt, gb);
      if (m === gl) p = clipHalf(p, r.x0, 0, -1, 0, 7);
      else if (m === gr) p = clipHalf(p, r.x1, 0, 1, 0, 7);
      else if (m === gt) p = clipHalf(p, 0, r.y0, 0, -1, 7);
      else p = clipHalf(p, 0, r.y1, 0, 1, 7);
    }
    for (const [x, y, rr] of circles) {
      if (p.length < 3) return p;
      const [cx, cy] = centroid(p);
      const d = Math.hypot(cx - x, cy - y);
      if (d < rr) return [];
      if (!p.some((q) => Math.hypot(q[0] - x, q[1] - y) < rr)) continue;
      p = clipHalf(p, x, y, (cx - x) / d, (cy - y) / d, rr);
    }
    return p;
  };

  const blocks: Plan['blocks'] = [];
  for (const z of ZONES) {
    const a = (z.angle * Math.PI) / 180;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const vx = -uy;
    const vy = ux;
    const us = z.poly.map((p) => p[0] * ux + p[1] * uy);
    const vs = z.poly.map((p) => p[0] * vx + p[1] * vy);
    const u0 = Math.min(...us) - z.bw;
    const u1 = Math.max(...us) + z.bw;
    const v0 = Math.min(...vs) - z.bh;
    const v1 = Math.max(...vs) + z.bh;
    let row = 0;
    for (let v = v0; v < v1; v += z.bh, row++) {
      let u = u0 - (row % 2) * z.bw * 0.5;
      while (u < u1) {
        const w = z.bw * (0.85 + rnd() * 0.3);
        const g = z.gap / 2;
        let poly: Poly = (
          [
            [u + g, v + g],
            [u + w - g, v + g],
            [u + w - g, v + z.bh - g],
            [u + g, v + z.bh - g],
          ] as Pt[]
        ).map(([uu, vv]) => [uu * ux + vv * vx, uu * uy + vv * vy] as Pt);
        if (z.jitter) poly = poly.map(([x, y]) => [x + (rnd() - 0.5) * z.jitter, y + (rnd() - 0.5) * z.jitter] as Pt);
        u += w;
        poly = clipConvex(poly, z.poly, g);
        if (poly.length < 3) continue;
        poly = clipConvex(poly, ring);
        if (poly.length < 3) continue;
        poly = cutBlock(poly);
        if (poly.length < 3) continue;
        poly = clearBlock(poly);
        // slivers left by the cuts only add noise
        if (poly.length < 3 || Math.abs(area(poly)) < 380) continue;
        blocks.push({ poly, pub: false });
      }
    }
  }
  // public buildings: the block under each place drawn as a public building
  for (const p of Object.values(PLACE_SPOTS)) {
    if (p.kind !== 'public') continue;
    let best: Plan['blocks'][number] | null = null;
    let bd = Infinity;
    for (const b of blocks) {
      if (inPoly(p.x, p.y, b.poly)) {
        best = b;
        break;
      }
      const [cx, cy] = centroid(b.poly);
      const d = Math.hypot(cx - p.x, cy - p.y);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    if (best) best.pub = true;
  }

  // one row of trees along the outer side of the boulevard, broken where a street, the river or a name crosses it
  const trees: Pt[] = [];
  {
    const rx = RING.rx + 14;
    const ry = RING.ry + 14;
    const n = Math.round((Math.PI * 2 * Math.sqrt((rx * rx + ry * ry) / 2)) / 22);
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2;
      const x = RING.x + Math.cos(th) * rx;
      const y = RING.y + Math.sin(th) * ry;
      if (Math.abs(y - river.riverY(x)) < RIVER_HW + 14) continue;
      if (clear.some((c) => inRect(x, y, c, 8))) continue;
      let near = false;
      for (const s of STREETS) {
        const dx = s.b[0] - s.a[0];
        const dy = s.b[1] - s.a[1];
        const L = Math.hypot(dx, dy);
        const t = ((x - s.a[0]) * dx + (y - s.a[1]) * dy) / (L * L);
        if (t < -0.05 || t > 1.05) continue;
        if (Math.abs((x - s.a[0]) * dy - (y - s.a[1]) * dx) / L < s.w / 2 + 12) near = true;
      }
      if (!near) trees.push([x, y]);
    }
  }
  // gates where the roads and avenues pass the ring
  const gates: Plan['gates'] = [];
  for (const s of STREETS) {
    const dx = s.b[0] - s.a[0];
    const dy = s.b[1] - s.a[1];
    for (let t = 0; t <= 1; t += 0.002) {
      const x = s.a[0] + dx * t;
      const y = s.a[1] + dy * t;
      const e = ((x - RING.x) / RING.rx) ** 2 + ((y - RING.y) / RING.ry) ** 2;
      if (Math.abs(e - 1) < 0.006 && !gates.some((g) => Math.hypot(g.x - x, g.y - y) < 40)) gates.push({ x, y, ang: Math.atan2(dy, dx) });
    }
  }
  return { blocks, trees, gates };
}

/* ---------- the places that change ---------- */

type SlotDraw = (g: CanvasRenderingContext2D, x: number, y: number, r: number, lw: number, t: number, river: { riverY: (x: number) => number }) => void;

const fountainSquare = (g: CanvasRenderingContext2D, x: number, y: number, r: number, lw: number) => {
  g.strokeStyle = rgba(PEARL, 0.75);
  g.lineWidth = lw;
  g.strokeRect(x - r * 0.78, y - r * 0.78, r * 1.56, r * 1.56);
  g.strokeStyle = rgba(PEARL, 0.3);
  g.strokeRect(x - r * 0.68, y - r * 0.68, r * 1.36, r * 1.36);
};


const DRAW: Record<PlanSlotId, [SlotDraw, SlotDraw]> = {
  tower: [
    (g, x, y, r, lw) => {
      fountainSquare(g, x, y, r, lw);
      g.save();
      g.beginPath();
      g.rect(x - 9, y - 9, 18, 18);
      g.clip();
      g.strokeStyle = rgba(PEARL, 0.85);
      g.lineWidth = lw * 0.7;
      diagHatch(g, x - 10, y - 10, x + 10, y + 10, 2.2, 1);
      diagHatch(g, x - 10, y - 10, x + 10, y + 10, 2.2, -1);
      g.restore();
      g.strokeStyle = rgba(PEARL, 0.95);
      g.lineWidth = lw * 1.2;
      g.strokeRect(x - 9, y - 9, 18, 18);
      g.beginPath();
      g.arc(x, y, 13, 0, Math.PI * 2);
      g.lineWidth = lw * 0.6;
      g.stroke();
    },
    (g, x, y, r, lw) => {
      const lake = new Path2D();
      const pts = 18;
      for (let i = 0; i <= pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const rr = r * (0.62 + 0.12 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5));
        const px = x + Math.cos(a) * rr * 1.15;
        const py = y + Math.sin(a) * rr * 0.85;
        if (i) lake.lineTo(px, py);
        else lake.moveTo(px, py);
      }
      lake.closePath();
      g.save();
      g.clip(lake);
      waterHatch(g, x - r * 1.2, y - r, x + r * 1.2, y + r, 3, lw * 0.8, 0.65);
      g.restore();
      g.strokeStyle = rgba(PEARL, 0.9);
      g.lineWidth = lw * 1.1;
      g.stroke(lake);
      g.strokeStyle = rgba(PEARL, 0.6);
      g.lineWidth = lw * 0.7;
      g.beginPath();
      for (const [ox, oy] of [
        [-r * 0.8, r * 0.2],
        [r * 0.75, -r * 0.25],
        [r * 0.2, r * 0.62],
      ])
        for (const dx of [-1.5, 0, 1.5]) {
          g.moveTo(x + ox + dx, y + oy);
          g.lineTo(x + ox + dx * 1.6, y + oy - 4);
        }
      g.stroke();
    },
  ],
  lices: [
    (g, x, y, r, lw) => {
      fountainSquare(g, x, y, r, lw);
      g.beginPath();
      g.arc(x, y, 5, 0, Math.PI * 2);
      g.strokeStyle = rgba(PEARL, 0.8);
      g.lineWidth = lw;
      g.stroke();
    },
    (g, x, y, r, lw, t) => {
      fountainSquare(g, x, y, r, lw);
      // a stair climbing out of the square into a cloud
      g.strokeStyle = rgba(PEARL, 0.9);
      g.lineWidth = lw;
      g.beginPath();
      for (let i = 0; i < 9; i++) {
        const sx = x - 14 + i * 5.2;
        const sy = y + 12 - i * 7;
        g.moveTo(sx - 6, sy);
        g.lineTo(sx + 6, sy);
      }
      g.moveTo(x - 20, y + 14);
      g.lineTo(x + 26, y - 50);
      g.moveTo(x - 8, y + 14);
      g.lineTo(x + 38, y - 50);
      g.stroke();
      const cx = x + 34;
      const cy = y - 62;
      const glow = g.createRadialGradient(cx, cy, 0, cx, cy, 40);
      glow.addColorStop(0, rgba(ROSE, 0.35 + 0.1 * Math.sin(t * 0.8)));
      glow.addColorStop(1, rgba(ROSE, 0));
      g.fillStyle = glow;
      g.fillRect(cx - 40, cy - 40, 80, 80);
      g.beginPath();
      for (const [ox, oy, rr] of [
        [-16, 4, 9],
        [-4, -3, 12],
        [10, -1, 10],
        [20, 5, 7],
      ] as [number, number, number][]) {
        g.moveTo(cx + ox + rr, cy + oy);
        g.arc(cx + ox, cy + oy, rr, 0, Math.PI, true);
      }
      g.moveTo(cx - 25, cy + 4);
      g.lineTo(cx + 27, cy + 5);
      g.strokeStyle = rgba(PEARL, 0.95);
      g.stroke();
    },
  ],
  reach: [
    () => {},
    (g, x, _y, _r, lw, t, plan) => {
      const yy = plan.riverY(x);
      g.beginPath();
      g.ellipse(x, yy, 26, 9, -0.06, 0, Math.PI * 2);
      g.fillStyle = 'rgba(5,6,26,0.92)';
      g.fill();
      g.strokeStyle = rgba(PEARL, 0.9);
      g.lineWidth = lw;
      g.stroke();
      g.beginPath();
      g.ellipse(x, yy, 30, 12, -0.06, 0, Math.PI * 2);
      g.lineWidth = lw * 0.5;
      g.stroke();
      // the lighthouse, and its light that only the lost can see
      const beam = 0.55 + 0.45 * Math.sin(t * 1.3);
      const gr = g.createRadialGradient(x + 8, yy - 6, 0, x + 8, yy - 6, 30);
      gr.addColorStop(0, rgba(GOLD, 0.55 * beam));
      gr.addColorStop(1, rgba(GOLD, 0));
      g.fillStyle = gr;
      g.fillRect(x - 22, yy - 36, 60, 60);
      g.strokeStyle = rgba(PEARL, 0.95);
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(x + 5, yy + 2);
      g.lineTo(x + 6.5, yy - 12);
      g.lineTo(x + 9.5, yy - 12);
      g.lineTo(x + 11, yy + 2);
      g.stroke();
    },
  ],
};

/* ---------- the map ---------- */

type Box = { x0: number; y0: number; x1: number; y1: number; w?: number };
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

interface Label {
  /** the element that is moved: the name of a place, or the struck and written names of a changing place */
  box: HTMLElement;
  x: number;
  y: number;
  /** what this label may sit on: its own drawing */
  own: string;
  w: number;
  h: number;
  dx: number;
  dy: number;
  on: boolean;
}

export function initCityPlan(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('[data-plan-stage]')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-plan-canvas]')!;
  const ctx = canvas.getContext('2d')!;
  const cart = root.querySelector<HTMLElement>('[data-cart]');
  const anchored = [...root.querySelectorAll<HTMLElement>('[data-at]')];
  const markers = [...root.querySelectorAll<HTMLElement>('[data-place]')];
  const slotEls = [...root.querySelectorAll<HTMLElement>('[data-slot]')];
  const chips = [...root.querySelectorAll<HTMLButtonElement>('[data-chip]')];
  const cards = [...root.querySelectorAll<HTMLElement>('[data-card]')];
  const say = root.querySelector<HTMLElement>('[data-plan-say]');
  const chOld = root.querySelector<HTMLElement>('[data-change-old]');
  const chNew = root.querySelector<HTMLElement>('[data-change-new]');
  const chNote = root.querySelector<HTMLElement>('[data-change-note]');
  const pauseBtn = root.querySelector<HTMLButtonElement>('[data-pause]');
  const mq = window.matchMedia('(max-width: 899px)');
  const slotText = JSON.parse(root.dataset.slots ?? '{}') as Record<PlanSlotId, { a: string; b: string; toB: string; toA: string }>;
  const river = buildRiver();

  let plan: Plan | null = null;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let baked: HTMLCanvasElement | null = null;
  const cam = { x: PLAN_W / 2, y: PLAN_H / 2, z: 1 };
  let camKey = '';
  let selected: PlanPlaceId = (markers[0]?.dataset.place as PlanPlaceId) ?? 'palace';
  let visible = false;
  let raf = 0;
  let last = performance.now();
  const t0 = performance.now();
  const st = { reveal: 0, ring: 1, focus: 0 };

  /* ----- the changing places ----- */
  const state: Record<PlanSlotId, 'a' | 'b'> = { tower: 'a', lices: 'a', reach: 'a' };
  const anim: Partial<Record<PlanSlotId, { p: number; from: 'a' | 'b' }>> = {};
  const CYCLE: PlanSlotId[] = ['tower', 'lices', 'reach'];
  let next = 0;
  let focusSlot: PlanSlotId | null = null;
  let busy = false;
  let paused = false;
  let wait = 7;
  let waitFull = 7;

  /* ----- the moon clock beside the pause button: a ring that closes as the next change comes ----- */
  const timerEl = root.querySelector<HTMLElement>('[data-timer]');
  const timerRing = root.querySelector<SVGCircleElement>('[data-timer-ring]');
  const timerText = root.querySelector<HTMLElement>('[data-timer-text]');
  const timerNum = root.querySelector<HTMLElement>('[data-timer-num]');
  let timerShown = '';
  const showTimer = () => {
    if (!timerEl || !timerRing || !timerText) return;
    const left = Math.max(0, wait);
    timerRing.style.strokeDashoffset = busy ? '0' : String(100 * (left / waitFull));
    const label = paused
      ? (timerEl.dataset.held ?? '')
      : busy
        ? (timerEl.dataset.now ?? '')
        : (timerEl.dataset.next ?? '').replace('{n}', String(Math.max(1, Math.ceil(left))));
    if (label !== timerShown) {
      timerShown = label;
      timerText.textContent = label;
      if (timerNum) timerNum.textContent = String(Math.max(1, Math.ceil(left)));
      timerEl.title = label;
    }
    timerEl.classList.toggle('is-now', busy && !paused);
  };

  /* ----- camera ----- */
  const focusPoint = (): { x: number; y: number } => (busy && focusSlot ? SLOTS[focusSlot] : PLACE_SPOTS[selected]);
  const fitCam = () => {
    if (mq.matches) {
      const z = W / 860;
      const p = focusPoint();
      const hw = W / 2 / z;
      const hh = H / 2 / z;
      return { x: Math.min(PLAN_W - hw, Math.max(hw, p.x)), y: Math.min(PLAN_H - hh, Math.max(hh, p.y)), z };
    }
    const z = Math.min(W / PLAN_W, H / PLAN_H);
    return { x: PLAN_W / 2, y: PLAN_H / 2, z };
  };

  /* ----- names: each on the clearest side of its mark, never on another name, mark or drawing ----- */
  const labels: Label[] = [];
  for (const id of ['tower', 'lices', 'reach'] as PlanSlotId[]) {
    const el = slotEls.find((e) => e.dataset.slot === id);
    if (el) labels.push({ box: el.querySelector<HTMLElement>('[data-label]')!, x: SLOTS[id].x, y: SLOTS[id].y, own: `slot:${id}`, w: 0, h: 0, dx: 0, dy: 0, on: true });
  }
  for (const m of markers) {
    const id = m.dataset.place as PlanPlaceId;
    labels.push({ box: m.querySelector<HTMLElement>('[data-label]')!, x: PLACE_SPOTS[id].x, y: PLACE_SPOTS[id].y, own: `place:${id}`, w: 0, h: 0, dx: 0, dy: 0, on: true });
  }
  const measureSlot = (el: HTMLElement, id: PlanSlotId) => {
    const o = el.querySelector<HTMLElement>('[data-old]')!;
    const n = el.querySelector<HTMLElement>('[data-new]')!;
    const keep = [o.textContent, n.textContent];
    let w = 0;
    let h = 0;
    for (const [a, b] of [
      [slotText[id].a, slotText[id].b],
      [slotText[id].b, slotText[id].a],
    ]) {
      o.textContent = a;
      n.textContent = b;
      w = Math.max(w, el.offsetWidth);
      h = Math.max(h, el.offsetHeight);
    }
    o.textContent = keep[0];
    n.textContent = keep[1];
    return { w, h };
  };

  const layout = (): Rect[] => {
    const mobile = mq.matches;
    // lay out against a view of the whole sheet, whatever part of it is on screen
    const vz = cam.z;
    const vx = mobile ? PLAN_W / 2 : cam.x;
    const vy = mobile ? PLAN_H / 2 : cam.y;
    const VW = mobile ? PLAN_W * vz : W;
    const VH = mobile ? PLAN_H * vz : H;
    const px = (x: number, y: number): Pt => [(x - vx) * vz + VW / 2, (y - vy) * vz + VH / 2];
    const boxOf = (r: Rect, own: string, w = 1): Box & { own: string } => {
      const [x0, y0] = px(r.x0, r.y0);
      const [x1, y1] = px(r.x1, r.y1);
      return { x0, y0, x1, y1, w, own };
    };
    const obstacles: (Box & { own: string })[] = [];
    obstacles.push(boxOf(PALACE.clear, 'palace'));
    obstacles.push(boxOf(DAWN, 'dawn'));
    obstacles.push(boxOf({ x0: RONDE.x - RONDE.r, y0: RONDE.y - RONDE.r, x1: RONDE.x + RONDE.r, y1: RONDE.y + RONDE.r }, 'ronde'));
    obstacles.push(boxOf({ x0: MARKET.x - MARKET.r, y0: MARKET.y - MARKET.r, x1: MARKET.x + MARKET.r, y1: MARKET.y + MARKET.r }, 'market'));
    for (const [id, s] of Object.entries(SLOTS)) {
      const r = s.r || 34;
      obstacles.push(boxOf({ x0: s.x - r, y0: s.y - r - (id === 'lices' ? 60 : 0), x1: s.x + r + (id === 'lices' ? 40 : 0), y1: s.y + r }, id));
    }
    for (let x = -40; x < PLAN_W + 40; x += 36) {
      const y = river.riverY(x);
      obstacles.push(boxOf({ x0: x - 18, y0: y - RIVER_HW - 6, x1: x + 18, y1: y + RIVER_HW + 6 }, 'river'));
    }
    for (let i = 0; i < 120; i++) {
      const th = (i / 120) * Math.PI * 2;
      const x = RING.x + Math.cos(th) * (RING.rx + 4);
      const y = RING.y + Math.sin(th) * (RING.ry + 4);
      obstacles.push(boxOf({ x0: x - 12, y0: y - 12, x1: x + 12, y1: y + 12 }, 'ring', 0.6));
    }
    for (const bx of BRIDGES) {
      const y = river.riverY(bx);
      obstacles.push(boxOf({ x0: bx - 16, y0: y - RIVER_HW - 14, x1: bx + 16, y1: y + RIVER_HW + 14 }, 'bridge'));
    }
    for (const l of labels) {
      const [x, y] = px(l.x, l.y);
      obstacles.push({ x0: x - 9, y0: y - 9, x1: x + 9, y1: y + 9, w: 3, own: `mark:${l.own}` });
    }
    let cartBox: Box | null = null;
    if (!mobile && cart) {
      const c = cart.getBoundingClientRect();
      const s = stage.getBoundingClientRect();
      cartBox = { x0: c.left - s.left - 16, y0: c.top - s.top - 16, x1: c.right - s.left + 16, y1: c.bottom - s.top + 16, w: 8 };
    }
    const lim = mobile ? { x0: 0, y0: 0, x1: VW, y1: VH } : { x0: 14, y0: H * 0.09, x1: W - 14, y1: H * 0.92 };

    const placed: Box[] = [];
    const clear: Rect[] = [];
    const toMap = (b: Box): Rect => ({ x0: (b.x0 - VW / 2) / vz + vx, y0: (b.y0 - VH / 2) / vz + vy, x1: (b.x1 - VW / 2) / vz + vx, y1: (b.y1 - VH / 2) / vz + vy });
    for (const l of labels) {
      const isSlot = l.own.startsWith('slot:');
      const id = l.own.split(':')[1];
      l.on = !mobile || isSlot || id === selected;
      if (!l.on) continue;
      if (isSlot) {
        const m = measureSlot(l.box, id as PlanSlotId);
        l.w = m.w;
        l.h = m.h;
      } else {
        l.w = l.box.offsetWidth;
        l.h = l.box.offsetHeight;
      }
      const [mx, my] = px(l.x, l.y);
      let best: { dx: number; dy: number; cost: number } | null = null;
      const dirs: [number, number][] = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ];
      dirs.forEach(([ex, ey], rank) => {
        for (const [gi, g] of [12, 36, 64].entries()) {
          const gg = ex && ey ? g * 0.75 : g;
          const dx = ex > 0 ? gg : ex < 0 ? -gg - l.w : -l.w / 2;
          const dy = ey > 0 ? gg : ey < 0 ? -gg - l.h : -l.h / 2;
          const b: Box = { x0: mx + dx - 4, y0: my + dy - 3, x1: mx + dx + l.w + 4, y1: my + dy + l.h + 3 };
          let cost = rank * 4 + gi * 90;
          for (const o of obstacles) {
            if (o.own === id || o.own === `mark:${l.own}` || (id === 'stair' && o.own === 'palace')) continue;
            cost += overlap(b, o) * (o.w ?? 1);
          }
          for (const p of placed) cost += overlap(b, p) * 12;
          if (cartBox) cost += overlap(b, cartBox) * 12;
          const out = Math.max(0, lim.x0 - b.x0) + Math.max(0, b.x1 - lim.x1) + Math.max(0, lim.y0 - b.y0) + Math.max(0, b.y1 - lim.y1);
          cost += out * 400;
          if (!best || cost < best.cost) best = { dx, dy, cost };
        }
      });
      l.dx = best!.dx;
      l.dy = best!.dy;
      const b: Box = { x0: mx + l.dx - 6, y0: my + l.dy - 4, x1: mx + l.dx + l.w + 6, y1: my + l.dy + l.h + 4 };
      placed.push(b);
      if (isSlot || !mobile) clear.push(toMap(b));
    }
    if (cartBox) clear.push(toMap(cartBox));
    for (const l of labels) {
      l.box.style.left = `${l.dx.toFixed(1)}px`;
      l.box.style.top = `${l.dy.toFixed(1)}px`;
      l.box.closest<HTMLElement>('[data-at]')?.classList.toggle('is-hidden', !l.on);
    }
    return clear;
  };

  /* ----- sizing ----- */
  const resize = () => {
    const r = stage.getBoundingClientRect();
    if (!r.width) return;
    W = r.width;
    H = r.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    Object.assign(cam, fitCam());
    const clear = layout();
    plan = buildPlan(river, clear);
    bake();
    camKey = '';
    kick();
  };

  /* ----- the engraving, once per size ----- */
  const bake = () => {
    const p = plan!;
    const z = cam.z;
    const k = z * dpr;
    const c = document.createElement('canvas');
    c.width = Math.ceil(PLAN_W * k);
    c.height = Math.ceil(PLAN_H * k);
    const g = c.getContext('2d')!;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const lw = 0.8 / z;

    // roads beyond the ring: two fine lines
    for (const s of STREETS.filter((s) => s.road)) {
      const dx = s.b[0] - s.a[0];
      const dy = s.b[1] - s.a[1];
      const L = Math.hypot(dx, dy);
      const nx = (-dy / L) * (s.w / 2);
      const ny = (dx / L) * (s.w / 2);
      g.strokeStyle = rgba(PEARL, 0.38);
      g.lineWidth = lw * 0.8;
      g.beginPath();
      for (const sgn of [-1, 1]) {
        g.moveTo(s.a[0] + nx * sgn, s.a[1] + ny * sgn);
        g.lineTo(s.b[0] + nx * sgn, s.b[1] + ny * sgn);
      }
      g.stroke();
    }

    // the river: calm water hatching between engraved quays
    const rp = new Path2D();
    river.poly.forEach(([x, y], i) => (i ? rp.lineTo(x, y) : rp.moveTo(x, y)));
    rp.closePath();
    g.save();
    g.clip(rp);
    waterHatch(g, -100, 400, PLAN_W + 100, 700, 3.8, lw * 0.7, 0.36);
    g.restore();
    g.strokeStyle = rgba(PEARL, 0.8);
    g.lineWidth = lw * 1.1;
    g.stroke(rp);

    // the ring of boulevards, and one row of trees
    for (const off of [-5, 5]) {
      g.beginPath();
      g.ellipse(RING.x, RING.y, RING.rx + off, RING.ry + off, 0, 0, Math.PI * 2);
      g.strokeStyle = rgba(PEARL, 0.32);
      g.lineWidth = lw * 0.7;
      g.stroke();
    }
    for (const [x, y] of p.trees) tree(g, x, y, 3.2, lw * 0.7, 0.45);

    // city blocks: a clear outline and light hatching; public buildings in denser hatching
    const all = new Path2D();
    const pub = new Path2D();
    for (const b of p.blocks) {
      const path = b.pub ? pub : all;
      b.poly.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
      path.closePath();
    }
    g.save();
    g.clip(all);
    g.strokeStyle = rgba(PEARL, 0.15);
    g.lineWidth = lw * 0.6;
    diagHatch(g, -50, -50, PLAN_W + 50, PLAN_H + 50, 5, 1);
    g.restore();
    g.strokeStyle = rgba(PEARL, 0.55);
    g.lineWidth = lw;
    g.stroke(all);
    g.save();
    g.clip(pub);
    g.strokeStyle = rgba(PEARL, 0.34);
    g.lineWidth = lw * 0.6;
    diagHatch(g, -50, -50, PLAN_W + 50, PLAN_H + 50, 2.8, 1);
    g.restore();
    g.strokeStyle = rgba(PEARL, 0.95);
    g.lineWidth = lw * 1.4;
    g.stroke(pub);

    // the palace: the body and wings hatched, the court of honour open to the river
    const pal = new Path2D();
    for (const r of [PALACE.body, ...PALACE.wings]) pal.rect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
    g.save();
    g.clip(pal);
    g.strokeStyle = rgba(PEARL, 0.4);
    g.lineWidth = lw * 0.6;
    diagHatch(g, 600, 330, 920, 450, 2.8, 1);
    g.restore();
    g.strokeStyle = rgba(PEARL, 1);
    g.lineWidth = lw * 1.5;
    g.stroke(pal);
    const ct = PALACE.court;
    g.strokeStyle = rgba(PEARL, 0.55);
    g.lineWidth = lw;
    g.strokeRect(ct.x0, ct.y0, ct.x1 - ct.x0, ct.y1 - ct.y0);
    g.beginPath();
    g.arc((ct.x0 + ct.x1) / 2, (ct.y0 + ct.y1) / 2, 9, 0, Math.PI * 2);
    g.stroke();

    // the garden: four parterres, a grand canal with two basins, two bosquets, an alley of trees round it
    const gd = PALACE.garden;
    const mx = (gd.x0 + gd.x1) / 2;
    g.strokeStyle = rgba(PEARL, 0.5);
    g.lineWidth = lw;
    g.strokeRect(gd.x0, gd.y0, gd.x1 - gd.x0, gd.y1 - gd.y0);
    for (let x = gd.x0 + 10; x < gd.x1 - 4; x += 18) {
      tree(g, x, gd.y0 + 8, 3, lw * 0.7, 0.5);
      tree(g, x, gd.y1 - 8, 3, lw * 0.7, 0.5);
    }
    const canal = new Path2D();
    canal.rect(mx - 9, gd.y0 + 52, 18, gd.y1 - gd.y0 - 104);
    canal.moveTo(mx + 24, gd.y0 + 42);
    canal.arc(mx, gd.y0 + 42, 24, 0, Math.PI * 2);
    canal.moveTo(mx + 16, gd.y1 - 42);
    canal.arc(mx, gd.y1 - 42, 16, 0, Math.PI * 2);
    g.save();
    g.clip(canal);
    waterHatch(g, gd.x0, gd.y0, gd.x1, gd.y1, 3, lw * 0.7, 0.55);
    g.restore();
    g.strokeStyle = rgba(PEARL, 0.8);
    g.stroke(canal);
    for (const sx of [-1, 1])
      for (const row of [0, 1]) {
        const w = 100;
        const h = 50;
        const x0 = sx < 0 ? mx - 24 - w : mx + 24;
        const y0 = gd.y0 + 76 + row * (h + 16);
        g.strokeStyle = rgba(PEARL, 0.62);
        g.lineWidth = lw;
        g.strokeRect(x0, y0, w, h);
        g.strokeStyle = rgba(PEARL, 0.4);
        g.lineWidth = lw * 0.7;
        g.strokeRect(x0 + 6, y0 + 6, w - 12, h - 12);
        g.beginPath();
        g.ellipse(x0 + w / 2, y0 + h / 2, 14, 9, 0, 0, Math.PI * 2);
        g.stroke();
      }
    for (const sx of [-1, 1]) {
      const x0 = sx < 0 ? gd.x0 + 22 : gd.x1 - 22 - 72;
      for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) tree(g, x0 + 8 + i * 15, gd.y0 + 28 + j * 16, 4.2, lw * 0.8, 0.6);
    }

    // the walled garden of endless dawn, and its round pavilion
    g.strokeStyle = rgba(PEARL, 0.85);
    g.lineWidth = lw * 1.2;
    g.strokeRect(DAWN.x0, DAWN.y0, DAWN.x1 - DAWN.x0, DAWN.y1 - DAWN.y0);
    const ddx = (DAWN.x0 + DAWN.x1) / 2;
    const ddy = (DAWN.y0 + DAWN.y1) / 2;
    g.lineWidth = lw * 0.6;
    g.beginPath();
    g.moveTo(DAWN.x0 + 6, ddy);
    g.lineTo(DAWN.x1 - 6, ddy);
    g.moveTo(ddx, DAWN.y0 + 6);
    g.lineTo(ddx, DAWN.y1 - 6);
    g.stroke();
    g.beginPath();
    g.arc(ddx, ddy, 11, 0, Math.PI * 2);
    g.lineWidth = lw * 1.2;
    g.stroke();
    for (const [qx, qy] of [
      [DAWN.x0 + 18, DAWN.y0 + 18],
      [DAWN.x1 - 18, DAWN.y0 + 18],
      [DAWN.x0 + 18, DAWN.y1 - 18],
      [DAWN.x1 - 18, DAWN.y1 - 18],
    ])
      tree(g, qx, qy, 6, lw, 0.7);

    // the round place and the market square
    g.strokeStyle = rgba(PEARL, 0.6);
    g.lineWidth = lw;
    g.beginPath();
    g.arc(RONDE.x, RONDE.y, RONDE.r, 0, Math.PI * 2);
    g.moveTo(RONDE.x + 6, RONDE.y);
    g.arc(RONDE.x, RONDE.y, 6, 0, Math.PI * 2);
    g.stroke();
    g.strokeRect(MARKET.x - MARKET.r, MARKET.y - MARKET.r * 0.8, MARKET.r * 2, MARKET.r * 1.6);
    const hall = new Path2D();
    hall.rect(MARKET.x - 18, MARKET.y - 10, 36, 20);
    g.save();
    g.clip(hall);
    g.strokeStyle = rgba(PEARL, 0.4);
    g.lineWidth = lw * 0.6;
    diagHatch(g, MARKET.x - 20, MARKET.y - 12, MARKET.x + 20, MARKET.y + 12, 2.8, 1);
    g.restore();
    g.strokeStyle = rgba(PEARL, 0.95);
    g.lineWidth = lw * 1.3;
    g.stroke(hall);

    // bridges
    for (const bx of BRIDGES) {
      const yy = river.riverY(bx);
      const h = RIVER_HW + 12;
      const w = bx === 760 ? 26 : 16;
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.fillRect(bx - w / 2, yy - h, w, h * 2);
      g.restore();
      g.strokeStyle = rgba(PEARL, 0.9);
      g.lineWidth = lw * 1.2;
      g.beginPath();
      g.moveTo(bx - w / 2, yy - h);
      g.lineTo(bx - w / 2, yy + h);
      g.moveTo(bx + w / 2, yy - h);
      g.lineTo(bx + w / 2, yy + h);
      g.stroke();
    }

    // gates: a pair of pavilions where each road passes the ring
    for (const gt of p.gates) {
      const c2 = Math.cos(gt.ang);
      const s2 = Math.sin(gt.ang);
      for (const sgn of [-1, 1]) {
        g.save();
        g.translate(gt.x - s2 * sgn * 17, gt.y + c2 * sgn * 17);
        g.rotate(gt.ang);
        g.strokeStyle = rgba(PEARL, 0.9);
        g.lineWidth = lw;
        g.strokeRect(-5, -5, 10, 10);
        g.restore();
      }
    }
    baked = c;
  };

  /* ----- one frame ----- */
  const project = () => {
    const key = `${cam.x.toFixed(1)}|${cam.y.toFixed(1)}|${cam.z.toFixed(4)}|${W}|${H}`;
    if (key === camKey) return;
    camKey = key;
    for (const el of anchored) {
      const x = Number(el.dataset.x);
      const y = Number(el.dataset.y);
      el.style.transform = `translate3d(${((x - cam.x) * cam.z + W / 2).toFixed(1)}px,${((y - cam.y) * cam.z + H / 2).toFixed(1)}px,0)`;
    }
  };

  const frame = (now: number) => {
    if (!plan || !baked || !W) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - t0) / 1000;
    const k = cam.z * dpr;
    const ox = (W / 2 - cam.x * cam.z) * dpr;
    const oy = (H / 2 - cam.y * cam.z) * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(baked, ox, oy);
    ctx.setTransform(k, 0, 0, k, ox, oy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const lw = 0.8 / cam.z;

    // the garden of endless dawn: the light is always the minute before sunrise
    {
      const cx = (DAWN.x0 + DAWN.x1) / 2;
      const b = reduced ? 0.8 : 0.75 + 0.25 * Math.sin(t * 0.5);
      ctx.save();
      ctx.beginPath();
      ctx.rect(DAWN.x0 + 4, DAWN.y0 + 4, DAWN.x1 - DAWN.x0 - 8, DAWN.y1 - DAWN.y0 - 8);
      ctx.clip();
      const gr = ctx.createRadialGradient(cx, DAWN.y1, 0, cx, DAWN.y1, 110);
      gr.addColorStop(0, rgba(DAWN_C, 0.45 * b));
      gr.addColorStop(0.5, rgba(ROSE, 0.2 * b));
      gr.addColorStop(1, rgba(ROSE, 0));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = gr;
      ctx.fillRect(DAWN.x0, DAWN.y0, DAWN.x1 - DAWN.x0, DAWN.y1 - DAWN.y0);
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
    }

    // while a place is being rewritten, the rest of the plan steps back
    if (st.focus > 0.002 && focusSlot) {
      const s = SLOTS[focusSlot];
      const R = Math.max(s.r, 46);
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      const gr = ctx.createRadialGradient(s.x, s.y, R * 1.5, s.x, s.y, R * 4.5);
      gr.addColorStop(0, 'rgba(5,6,26,0)');
      gr.addColorStop(1, `rgba(5,6,26,${(0.62 * st.focus).toFixed(3)})`);
      ctx.fillStyle = gr;
      ctx.fillRect(-500, -500, PLAN_W + 1000, PLAN_H + 1000);
      ctx.restore();
    }

    // the changing places: the old drawing dissolves, the new one is engraved in along a sweep
    for (const id of CYCLE) {
      const s = SLOTS[id];
      const r = Math.max(s.r, 44);
      const an = anim[id];
      const [drawA, drawB] = DRAW[id];
      const drawOf = (v: 'a' | 'b') => (v === 'a' ? drawA : drawB);
      if (!an) {
        drawOf(state[id])(ctx, s.x, s.y, r, lw, t, river);
        continue;
      }
      const p = an.p;
      ctx.globalAlpha = Math.pow(1 - clamp01(p * 1.5), 1.3);
      drawOf(an.from)(ctx, s.x, s.y, r, lw, t, river);
      ctx.globalAlpha = 1;
      const e = ease(clamp01((p - 0.3) / 0.7));
      if (e > 0) {
        const R = r * 1.8;
        const sx = s.x - R + e * R * 2.4;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(s.x - R * 1.6, s.y - R * 1.6);
        ctx.lineTo(sx + R * 0.5, s.y - R * 1.6);
        ctx.lineTo(sx - R * 0.5, s.y + R * 1.6);
        ctx.lineTo(s.x - R * 1.6, s.y + R * 1.6);
        ctx.closePath();
        ctx.clip();
        drawOf(state[id])(ctx, s.x, s.y, r, lw, t, river);
        ctx.restore();
        if (e < 1) {
          const gy = s.y + Math.sin(p * 36) * r * 0.6;
          const gx = sx - ((gy - s.y) / (R * 1.6)) * R * 0.5;
          const gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, 14);
          gr.addColorStop(0, rgba([255, 244, 222], 0.9));
          gr.addColorStop(1, rgba(DAWN_C, 0));
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = gr;
          ctx.fillRect(gx - 14, gy - 14, 28, 28);
          ctx.globalCompositeOperation = 'source-over';
        }
      }
      // a gold ring round the place being rewritten
      if (focusSlot === id && st.focus > 0.01) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, r * 1.35, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(GOLD, 0.7 * st.focus);
        ctx.lineWidth = 1.2 / cam.z;
        ctx.setLineDash([4 / cam.z, 5 / cam.z]);
        ctx.lineDashOffset = reduced ? 0 : -t * 6;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // leaders from each mark to its name, when the name stands off
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.strokeStyle = rgba(GOLD, 0.55);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (const l of labels) {
      if (!l.on) continue;
      const mx = (l.x - cam.x) * cam.z + W / 2;
      const my = (l.y - cam.y) * cam.z + H / 2;
      const bx = Math.max(mx + l.dx, Math.min(mx, mx + l.dx + l.w));
      const by = Math.max(my + l.dy, Math.min(my, my + l.dy + l.h));
      const d = Math.hypot(bx - mx, by - my);
      if (d < 20) continue;
      ctx.moveTo(mx + ((bx - mx) / d) * 8, my + ((by - my) / d) * 8);
      ctx.lineTo(bx - ((bx - mx) / d) * 3, by - ((by - my) / d) * 3);
    }
    ctx.stroke();

    // the chosen place: a gold ring
    {
      const sp = PLACE_SPOTS[selected];
      const R = sp.kind === 'palace' ? 26 : 15;
      const sx = (sp.x - cam.x) * cam.z + W / 2;
      const sy = (sp.y - cam.y) * cam.z + H / 2;
      ctx.beginPath();
      ctx.arc(sx, sy, R + (reduced ? 0 : Math.sin(t * 1.4)), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * st.ring);
      ctx.strokeStyle = rgba(GOLD, 0.9);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // first view: the plan is printed from the middle outwards
    if (st.reveal < 1) {
      ctx.setTransform(k, 0, 0, k, ox, oy);
      const R = 60 + st.reveal * 1100;
      ctx.globalCompositeOperation = 'destination-in';
      const gr = ctx.createRadialGradient(RING.x, RING.y, Math.max(0, R - 280), RING.x, RING.y, R);
      gr.addColorStop(0, 'rgba(0,0,0,1)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(-500, -500, PLAN_W + 1000, PLAN_H + 1000);
      ctx.globalCompositeOperation = 'source-over';
    }
    project();
    root.classList.toggle('is-drawn', st.reveal > 0.5);

    // the city changes only now and then, and only while the plan is in view
    if (!paused && !busy && st.reveal >= 1 && !document.hidden) {
      wait -= dt;
      if (wait <= 0) {
        rewrite(CYCLE[next++ % CYCLE.length]);
        wait = waitFull = 15 + Math.random() * 5;
      }
    }
    showTimer();
  };

  const loop = (now: number) => {
    raf = 0;
    frame(now);
    // under reduced motion nothing moves, but the clock still runs, slowly
    if (visible) raf = reduced ? window.setTimeout(() => loop(performance.now()), 400) : requestAnimationFrame(loop);
  };
  function kick() {
    if (!raf && visible) raf = requestAnimationFrame(loop);
  }

  /* ----- the cartouche ----- */
  const showCard = (id: string) => cards.forEach((c) => c.classList.toggle('is-on', c.dataset.card === id));
  const panTo = () => {
    if (!mq.matches || !W) return;
    const to = fitCam();
    if (reduced) Object.assign(cam, to);
    else gsap.to(cam, { x: to.x, y: to.y, duration: 1, ease: 'power2.inOut' });
  };

  /* ----- a place is rewritten, in plain view ----- */
  const relabel = (id: PlanSlotId, from: 'a' | 'b', to: 'a' | 'b') => {
    const el = slotEls.find((l) => l.dataset.slot === id);
    if (!el) return;
    el.classList.remove('is-struck');
    el.classList.add('is-reset');
    el.querySelector<HTMLElement>('[data-old]')!.textContent = slotText[id][from];
    el.querySelector<HTMLElement>('[data-new]')!.textContent = slotText[id][to];
    void el.offsetWidth;
    el.classList.remove('is-reset');
    el.classList.toggle('is-instant', reduced);
    if (reduced) el.classList.add('is-struck');
    else window.setTimeout(() => el.classList.add('is-struck'), 1500);
  };
  const rewrite = (id: PlanSlotId) => {
    busy = true;
    focusSlot = id;
    const from = state[id];
    const to = from === 'a' ? 'b' : 'a';
    if (chOld) chOld.textContent = slotText[id][from];
    if (chNew) chNew.textContent = slotText[id][to];
    if (chNote) chNote.textContent = to === 'b' ? slotText[id].toB : slotText[id].toA;
    showCard('change');
    panTo();
    gsap.killTweensOf(st, 'focus');
    if (reduced) st.focus = 1;
    else gsap.to(st, { focus: 1, duration: 0.9, ease: 'sine.inOut' });
    const run = () => {
      state[id] = to;
      relabel(id, from, to);
      if (reduced) return;
      const a = { p: 0, from };
      anim[id] = a;
      gsap.to(a, {
        p: 1,
        duration: 3.6,
        ease: 'none',
        onComplete: () => {
          if (anim[id] === a) delete anim[id];
        },
      });
    };
    const end = () => {
      gsap.killTweensOf(st, 'focus');
      if (reduced) st.focus = 0;
      else gsap.to(st, { focus: 0, duration: 1.2, ease: 'sine.inOut' });
      busy = false;
      focusSlot = null;
      showCard(selected);
      panTo();
    };
    if (reduced) {
      run();
      window.setTimeout(end, 7000);
    } else {
      window.setTimeout(run, 1000);
      window.setTimeout(end, 1000 + 3600 + 5000);
    }
    kick();
  };

  /* ----- the row of places on small screens: it slides, and its ends fade only where more is hidden ----- */
  const chipRow = root.querySelector<HTMLElement>('[data-chips]');
  const fadeChips = () => {
    if (!chipRow) return;
    const max = chipRow.scrollWidth - chipRow.clientWidth;
    const x = chipRow.scrollLeft;
    chipRow.style.setProperty('--fl', x > 2 ? '2.75rem' : '0px');
    chipRow.style.setProperty('--fr', max - x > 2 ? '2.75rem' : '0px');
  };
  const showChip = (id: PlanPlaceId) => {
    const c = chips.find((b) => b.dataset.chip === id)?.parentElement;
    if (!chipRow || !c || chipRow.scrollWidth <= chipRow.clientWidth) return;
    const left = c.offsetLeft - (chipRow.clientWidth - c.offsetWidth) / 2;
    chipRow.scrollTo({ left, behavior: reduced ? 'auto' : 'smooth' });
  };
  if (chipRow) {
    chipRow.addEventListener('scroll', fadeChips, { passive: true });
    new ResizeObserver(fadeChips).observe(chipRow);
    fadeChips();
  }

  /* ----- choosing a place ----- */
  const select = (id: PlanPlaceId) => {
    selected = id;
    markers.forEach((m) => {
      const on = m.dataset.place === id;
      m.classList.toggle('is-on', on);
      m.querySelector('button')?.setAttribute('aria-pressed', String(on));
    });
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.chip === id)));
    showChip(id);
    showCard(id);
    // read the chosen place out (the cartouche itself is not a live region: the city rewrites it by itself)
    const card = cards.find((c) => c.dataset.card === id);
    if (say && card) say.textContent = (card.textContent || '').replace(/\s+/g, ' ').trim();
    gsap.killTweensOf(st, 'ring');
    if (reduced) st.ring = 1;
    else {
      st.ring = 0;
      gsap.to(st, { ring: 1, duration: 0.9, ease: 'power2.out' });
    }
    if (mq.matches && W) {
      layout();
      panTo();
    }
    kick();
  };
  markers.forEach((m) => m.querySelector('button')?.addEventListener('click', () => select(m.dataset.place as PlanPlaceId)));
  chips.forEach((c) => c.addEventListener('click', () => select(c.dataset.chip as PlanPlaceId)));
  pauseBtn?.addEventListener('click', () => {
    paused = !paused;
    pauseBtn.setAttribute('aria-pressed', String(paused));
    root.classList.toggle('is-paused', paused);
    showTimer();
  });

  /* ----- start ----- */
  let started = false;
  const begin = () => {
    if (started) return;
    started = true;
    if (!plan) resize();
    if (reduced) {
      st.reveal = 1;
      kick();
      return;
    }
    gsap.to(st, { reveal: 1, duration: 2.2, ease: 'power2.out' });
  };
  whenVisible(root, (v) => v && !plan && resize(), '600px');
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
    rt = window.setTimeout(() => plan && resize(), 140);
  }).observe(stage);
  mq.addEventListener('change', () => plan && resize());
  // names are measured: lay them out again once the fonts have arrived
  document.fonts?.ready.then(() => plan && resize());
}
