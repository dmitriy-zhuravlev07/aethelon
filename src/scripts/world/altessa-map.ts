import { gsap, reduced, whenVisible, getLenis } from '../core';
import { mulberry32 } from '../rand';
import { EDGE_X, HORIZON, ISLANDS, ISLAND_ORDER, MAP_H, MAP_W, PLACE_SPOTS, ROSE, WINDS, type LabelDir } from '~/components/world/altessa/archipelago-layout';
import type { IslandId } from '~/i18n/altessa/archipelago.en';

/**
 * The archipelago (components/world/altessa/Archipelago.astro). Six islands float over a sea of clouds drawn
 * on a canvas, each at its own height, swaying a little; the clouds drift under them, the winds run between
 * them as streams with small ships riding them, and a portolan's rhumb lines spread over the sky up to the
 * ruled edge of the charts. Choosing an island flies the camera to it: a pennant unfurls from a mast on its
 * highest roof with the island's name, and its places get cartouches written in the open sky on either side,
 * tied to marks on the island. Names on the chart are placed so they never touch an island or each other,
 * and the lines of the chart are cleared from under them. On a stage wider than the chart the islands and the
 * lines spread out sideways (not grow), so the chart always fills the stage from edge to edge.
 */

type Rect = { x: number; y: number; w: number; h: number };
type Cam = { x: number; y: number; z: number };
type Rgb = [number, number, number];

const X0 = MAP_W / 2;
const Y0 = MAP_H / 2;
const OCC_W = 160;
const OCC_H = 107;
const rgba = (c: Rgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
const hit = (a: Rect, b: Rect, pad = 0) => a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;

interface Isle {
  id: IslandId;
  el: HTMLElement;
  img: HTMLImageElement;
  btn: HTMLButtonElement;
  label: HTMLElement;
  pen: HTMLElement | null;
  places: string[];
  marks: HTMLElement[];
  carts: HTMLElement[];
  leads: SVGPathElement[];
  /** the drawing's own box and highest point, as fractions of its 3:2 frame */
  box: [number, number, number, number];
  top: [number, number];
  occ: Uint8Array | null;
  baseW: number;
  hover: number;
  dim: number;
  appear: number;
  ph: number;
  ph2: number;
  /* this frame, on screen */
  cx: number;
  cy: number;
  s: number;
  rot: number;
  /** the label's top-left corner in chart units */
  lx: number;
  ly: number;
}

function catmull(p: [number, number][], step = 10): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[Math.min(p.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

export function initArchipelago(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('[data-arch-stage]')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-arch-canvas]')!;
  const ctx = canvas.getContext('2d')!;
  const ink = document.createElement('canvas');
  const ictx = ink.getContext('2d')!;
  const mast = root.querySelector<HTMLElement>('[data-mast]')!;
  const flag = root.querySelector<HTMLElement>('[data-flag]')!;
  const edgeLabel = root.querySelector<HTMLElement>('[data-edge]')!;
  const nav = root.querySelector<HTMLElement>('[data-nav]')!;
  const thumb = root.querySelector<HTMLElement>('[data-thumb]');
  const track = root.querySelector<HTMLElement>('[data-scroll]');
  const chips = [...root.querySelectorAll<HTMLButtonElement>('[data-chip]')];
  const mq = window.matchMedia('(max-width: 899px)');

  const isles: Isle[] = ISLAND_ORDER.map((id, i) => {
    const el = root.querySelector<HTMLElement>(`[data-isle="${id}"]`)!;
    const places = [...root.querySelectorAll<HTMLElement>(`[data-mark][data-of="${id}"]`)].map((m) => m.dataset.mark!);
    const num = (s: string | undefined, n: number) => (s ? s.split(',').map(Number) : Array(n).fill(NaN));
    const box = num(el.dataset.box, 4) as [number, number, number, number];
    const top = num(el.dataset.top, 2) as [number, number];
    return {
      id,
      el,
      img: el.querySelector('img')!,
      btn: el.querySelector('button')!,
      label: root.querySelector<HTMLElement>(`[data-label="${id}"]`)!,
      pen: root.querySelector<HTMLElement>(`[data-pen="${id}"]`),
      places,
      marks: places.map((p) => root.querySelector<HTMLElement>(`[data-mark="${p}"]`)!),
      carts: places.map((p) => root.querySelector<HTMLElement>(`[data-cart="${p}"]`)!),
      leads: places.map((p) => root.querySelector<SVGPathElement>(`[data-lead="${p}"]`)!),
      box: Number.isFinite(box[0]) ? box : [0.1, 0.1, 0.9, 0.9],
      top: Number.isFinite(top[0]) ? top : [0.5, 0.15],
      occ: null,
      baseW: 0,
      hover: 0,
      dim: 0,
      appear: reduced ? 1 : 0,
      ph: i * 1.7,
      ph2: i * 2.9 + 1,
      cx: 0,
      cy: 0,
      s: 1,
      rot: 0,
      lx: 0,
      ly: 0,
    };
  });
  const byId = (id: string) => isles.find((s) => s.id === id)!;

  let W = 0;
  let H = 0;
  let dpr = 1;
  let k = 1;
  /** how far the chart spreads sideways on a stage wider than it is (1 = as drawn) */
  let sx = 1;
  /** a chart x, spread about the middle */
  const ix = (x: number) => X0 + (x - X0) * sx;
  let mobile = mq.matches;
  const cam: Cam = { x: X0, y: Y0, z: 1 };
  let home: Cam = { x: X0, y: Y0, z: 1 };
  let current: Isle | null = null;
  let flying = false;
  let flight: gsap.core.Tween | null = null;
  let labelsOn = 0;
  let ready = false;
  let started = false;
  let visible = false;
  let raf = 0;
  let t = 0;
  let last = performance.now();
  /** cartouche layout for the current island, screen space */
  let cartPos = new Map<string, { x: number; y: number; w: number; h: number; side: -1 | 1 }>();

  /* ---------- the chart → the screen ---------- */
  const toScreen = (x: number, y: number, p = 1): [number, number] => {
    const z = 1 + (cam.z - 1) * p;
    const cx = X0 + (cam.x - X0) * p;
    const cy = Y0 + (cam.y - Y0) * p;
    return [W / 2 + (x - cx) * k * z, H / 2 + (y - cy) * k * z];
  };
  const frameOf = (s: Isle) => {
    const sp = ISLANDS[s.id];
    const h = (sp.w * 2) / 3;
    return { x0: ix(sp.x) - sp.w / 2, y0: sp.y - h / 2, w: sp.w, h };
  };
  /** the box the drawing fills, in chart units */
  const bodyOf = (s: Isle) => {
    const f = frameOf(s);
    return { x: f.x0 + s.box[0] * f.w, y: f.y0 + s.box[1] * f.h, w: (s.box[2] - s.box[0]) * f.w, h: (s.box[3] - s.box[1]) * f.h };
  };
  /** a point given as a fraction of the island's frame, on screen this frame (with the sway) */
  const onIsle = (s: Isle, fx: number, fy: number): [number, number] => {
    const sp = ISLANDS[s.id];
    const dx = (fx - 0.5) * sp.w * s.s;
    const dy = (fy - 0.5) * ((sp.w * 2) / 3) * s.s;
    const c = Math.cos(s.rot);
    const sn = Math.sin(s.rot);
    return [s.cx + dx * c - dy * sn, s.cy + dx * sn + dy * c];
  };
  const placeFrac = (s: Isle, id: string): [number, number] => {
    const [u, v] = PLACE_SPOTS[id] ?? [0.5, 0.5];
    return [s.box[0] + u * (s.box[2] - s.box[0]), s.box[1] + v * (s.box[3] - s.box[1])];
  };

  /* ---------- reading the drawings: where each one really is ---------- */
  const readIsle = async (s: Isle) => {
    try {
      // a drawing that fails to arrive must not hold up the chart: an error ends the wait as well
      if (!s.img.complete)
        await new Promise((r) => {
          s.img.addEventListener('load', r, { once: true });
          s.img.addEventListener('error', r, { once: true });
        });
      await s.img.decode?.().catch(() => {});
      const c = document.createElement('canvas');
      c.width = OCC_W;
      c.height = OCC_H;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(s.img, 0, 0, OCC_W, OCC_H);
      const a = g.getImageData(0, 0, OCC_W, OCC_H).data;
      const occ = new Uint8Array(OCC_W * OCC_H);
      let x0 = OCC_W;
      let y0 = OCC_H;
      let x1 = -1;
      let y1 = -1;
      let tx = 0.5;
      let ty = 1;
      for (let j = 0; j < OCC_H; j++)
        for (let i = 0; i < OCC_W; i++) {
          if (a[(j * OCC_W + i) * 4 + 3] < 40) continue;
          occ[j * OCC_W + i] = 1;
          if (i < x0) x0 = i;
          if (i > x1) x1 = i;
          if (j < y0) y0 = j;
          if (j > y1) y1 = j;
          // the mast stands on the highest point of the middle of the island
          const fx = (i + 0.5) / OCC_W;
          if (j / OCC_H < ty - 0.001 && fx > 0.3 && fx < 0.7) {
            ty = j / OCC_H;
            tx = fx;
          }
        }
      if (x1 < 0) return;
      s.occ = occ;
      if (!s.el.dataset.box) s.box = [x0 / OCC_W, y0 / OCC_H, (x1 + 1) / OCC_W, (y1 + 1) / OCC_H];
      s.top = [tx, ty];
    } catch {
      /* a drawing we cannot read: its box from the markup stands in */
    }
  };
  /** does a screen rect touch any island's drawing (at the overview camera, without sway)? */
  const touchesIsland = (r: Rect, pad: number) => {
    for (const s of isles) {
      const f = frameOf(s);
      const [ax, ay] = toScreen(f.x0, f.y0);
      const fw = f.w * k * cam.z;
      const fh = f.h * k * cam.z;
      const rr = { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2 };
      if (!hit(rr, { x: ax, y: ay, w: fw, h: fh })) continue;
      if (!s.occ) {
        const b = bodyOf(s);
        const [bx, by] = toScreen(b.x, b.y);
        if (hit(rr, { x: bx, y: by, w: b.w * k * cam.z, h: b.h * k * cam.z })) return true;
        continue;
      }
      const i0 = Math.max(0, Math.floor(((rr.x - ax) / fw) * OCC_W));
      const i1 = Math.min(OCC_W - 1, Math.floor(((rr.x + rr.w - ax) / fw) * OCC_W));
      const j0 = Math.max(0, Math.floor(((rr.y - ay) / fh) * OCC_H));
      const j1 = Math.min(OCC_H - 1, Math.floor(((rr.y + rr.h - ay) / fh) * OCC_H));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (s.occ[j * OCC_W + i]) return true;
    }
    return false;
  };

  /* ---------- names on the chart: tried round each island until one touches nothing ---------- */
  const DIRS: LabelDir[] = ['s', 'n', 'e', 'w', 'se', 'sw', 'ne', 'nw'];
  const layoutLabels = () => {
    const saved = { ...cam };
    Object.assign(cam, home);
    const placed: Rect[] = [];
    const sway = 6 * k;
    // on a phone the chart pans, so a name only has to stay on the chart, not on the screen
    const bounds = mobile ? { x0: toScreen(ix(0), 0)[0] + 10, x1: toScreen(ix(MAP_W), 0)[0] - 10, y0: 10, y1: H - 10 } : { x0: 12, x1: W - 12, y0: 10, y1: H - 10 };
    const inBounds = (r: Rect) => r.x >= bounds.x0 && r.x + r.w <= bounds.x1 && r.y >= bounds.y0 && r.y + r.h <= bounds.y1;

    for (const s of isles) {
      const lw = s.label.offsetWidth;
      const lh = s.label.offsetHeight;
      const b = bodyOf(s);
      const [bx, by] = toScreen(b.x, b.y);
      const bw = b.w * k;
      const bh = b.h * k;
      const cx = bx + bw / 2;
      const cy = by + bh / 2;
      // on a phone the names stay centred over or under their islands, so they pan into view with them
      const pref: LabelDir[] = mobile ? ['s', 'n', 'se', 'sw', 'ne', 'nw'] : ISLANDS[s.id].label;
      const order = [...pref, ...DIRS.filter((d) => !pref.includes(d))];
      let best: { r: Rect; dir: LabelDir } | null = null;
      // each direction is tried close in, then a little further out and along the side
      outer: for (const dir of order) {
        for (const step of [0, 1, 2, 3, 4]) {
          for (const slide of [0, -1, 1]) {
            const g = 10 + step * 12;
            const sl = slide * 0.18;
            let x = 0;
            let y = 0;
            if (dir === 's') [x, y] = [cx - lw / 2 + sl * bw, by + bh + g - bh * 0.25 * (4 - step) * 0.25];
            else if (dir === 'n') [x, y] = [cx - lw / 2 + sl * bw, by - lh - g];
            else if (dir === 'e') [x, y] = [bx + bw + g - bw * 0.04 * (4 - step), cy - lh / 2 + sl * bh];
            else if (dir === 'w') [x, y] = [bx - lw - g + bw * 0.04 * (4 - step), cy - lh / 2 + sl * bh];
            else {
              // the corners under a floating rock are open sky: tuck the name in there first
              const ex = dir.includes('e') ? 1 : -1;
              const ny = dir.includes('n');
              x = cx + ex * (bw * (0.18 + step * 0.06)) - (ex < 0 ? lw : 0) + sl * bw * 0.3;
              y = ny ? by - lh - g + bh * 0.1 * (4 - step) * 0.25 : cy + bh * (0.08 + step * 0.06);
            }
            const r = { x, y, w: lw, h: lh };
            if (!inBounds(r)) continue;
            if (touchesIsland(r, sway)) continue;
            if (placed.some((p) => hit(p, r, 12))) continue;
            best = { r, dir };
            break outer;
          }
        }
      }
      if (!best) {
        // nowhere clean: below the island, as a last resort
        best = { r: { x: cx - lw / 2, y: by + bh + 8, w: lw, h: lh }, dir: 's' };
        if (import.meta.env.DEV) console.warn(`[archipelago] no clean place for the name of ${s.id}`);
      }
      placed.push(best.r);
      s.label.dataset.dir = best.dir;
      // back to chart units, so the name travels with the chart when it pans
      s.lx = cam.x + (best.r.x - W / 2) / k;
      s.ly = cam.y + (best.r.y - H / 2) / k;
    }

    // the edge of the charts: lettered on its ruled line, wherever it is clear, and away from Aldaya's height first
    const ew = edgeLabel.offsetWidth;
    const eh = edgeLabel.offsetHeight;
    const [ex] = toScreen(ix(EDGE_X), 0);
    let er: Rect | null = null;
    for (const f of [0.3, 0.24, 0.36, 0.74, 0.8, 0.68, 0.18, 0.86, 0.5]) {
      const [, ey] = toScreen(0, MAP_H * f);
      const r = { x: ex - ew / 2, y: ey - eh / 2, w: ew, h: eh };
      if (!inBounds(r) || touchesIsland(r, sway) || placed.some((p) => hit(p, r, 10))) continue;
      er = r;
      break;
    }
    edgeLabel.hidden = !er;
    if (er) {
      edgeLabel.dataset.x = String(cam.x + (er.x - W / 2) / k);
      edgeLabel.dataset.y = String(cam.y + (er.y - H / 2) / k);
    }
    Object.assign(cam, saved);
  };

  /* ---------- the sea of clouds: strips of billows, each drifting at its own pace ---------- */
  type Row = { y: number; sc: number; p: number; v: number; tex: HTMLCanvasElement; a: number };
  let rows: Row[] = [];
  const TW = 1100;
  const TH = 190;
  const buildSea = () => {
    const rnd = mulberry32(7);
    rows = [];
    const N = 10;
    for (let i = 0; i < N; i++) {
      const f = i / (N - 1);
      const tex = document.createElement('canvas');
      tex.width = TW;
      tex.height = TH;
      const g = tex.getContext('2d')!;
      // long flat banks of cloud rather than single puffs: many soft lobes overlapping in a band
      const lobe = (x: number, y: number, rx: number, ry: number, light: number) => {
        for (const dx of [-TW, 0, TW]) {
          const px = x + dx;
          if (px + rx * 1.3 < 0 || px - rx * 1.3 > TW) continue;
          let gr = g.createRadialGradient(px, y + ry * 0.5, 0, px, y + ry * 0.5, rx);
          gr.addColorStop(0, 'rgba(30,48,80,0.16)');
          gr.addColorStop(1, 'rgba(30,48,80,0)');
          g.fillStyle = gr;
          g.beginPath();
          g.ellipse(px, y + ry * 0.5, rx * 1.15, ry * 0.9, 0, 0, Math.PI * 2);
          g.fill();
          g.save();
          g.translate(px, y);
          g.scale(1, ry / rx);
          gr = g.createRadialGradient(-rx * 0.1, -rx * 0.25, 0, 0, 0, rx);
          gr.addColorStop(0, `rgba(232,238,246,${0.34 * light})`);
          gr.addColorStop(0.45, `rgba(176,196,220,${0.2 * light})`);
          gr.addColorStop(1, 'rgba(150,176,206,0)');
          g.fillStyle = gr;
          g.beginPath();
          g.arc(0, 0, rx, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
      };
      const banks = 5;
      for (let b = 0; b < banks; b++) {
        const bx = (b / banks) * TW + rnd() * 120;
        const bw = 260 + rnd() * 260;
        const by = TH * (0.42 + (rnd() - 0.5) * 0.18);
        const lobes = 9 + Math.round(rnd() * 6);
        for (let q = 0; q < lobes; q++) {
          const u = q / (lobes - 1);
          const hump = Math.sin(u * Math.PI);
          lobe(bx + (u - 0.5) * bw + (rnd() - 0.5) * 30, by - hump * 26 + (rnd() - 0.5) * 10, 50 + rnd() * 50 + hump * 30, 22 + rnd() * 14 + hump * 12, 0.75 + rnd() * 0.45);
        }
      }
      rows.push({
        y: HORIZON + 14 + Math.pow(f, 1.55) * (MAP_H + 160 - HORIZON),
        sc: 0.32 + f * 1.25,
        p: 0.5 + f * 0.45,
        v: (6 + f * 16) * (i % 2 ? 1 : 0.7),
        tex,
        a: 0.35 + f * 0.5,
      });
    }
  };

  /* ---------- the winds ---------- */
  type Stream = { pts: [number, number][]; len: number[]; total: number; streaks: { s: number; v: number; l: number; off: number; a: number }[]; ships: { s: number; v: number; dir: 1 | -1; ph: number }[] };
  const rnd = mulberry32(19);
  const streams: Stream[] = WINDS.map((w) => {
    const pts = catmull(w.pts, 8);
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = len[len.length - 1];
    const n = Math.round(total / 55);
    return {
      pts,
      len,
      total,
      streaks: Array.from({ length: n }, () => ({ s: rnd() * total, v: 38 + rnd() * 40, l: 40 + rnd() * 70, off: (rnd() - 0.5) * 22, a: 0.18 + rnd() * 0.3 })),
      ships: Array.from({ length: w.ships }, (_, i) => ({ s: ((i + 0.3) / Math.max(1, w.ships)) * total * 0.9, v: 9 + rnd() * 5, dir: w.dir, ph: rnd() * 6 })),
    };
  });
  const along = (st: Stream, s: number): [number, number, number] => {
    s = Math.max(0, Math.min(st.total - 0.01, s));
    let lo = 0;
    let hi = st.len.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (st.len[m] <= s) lo = m;
      else hi = m;
    }
    const a = st.pts[lo];
    const b = st.pts[hi];
    const f = (s - st.len[lo]) / (st.len[hi] - st.len[lo] || 1);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])];
  };

  /* ---------- drawing ---------- */
  const GOLD: Rgb = [220, 189, 126];
  const CLOUD: Rgb = [236, 242, 250];
  const drawSea = () => {
    ctx.clearRect(0, 0, W, H);
    // the haze over the horizon and the body of the sea under the billows
    const [, hy] = toScreen(0, HORIZON, 0.5);
    const g = ctx.createLinearGradient(0, hy - 60 * k, 0, H);
    g.addColorStop(0, 'rgba(214,226,240,0)');
    g.addColorStop(0.08, 'rgba(214,226,240,0.13)');
    g.addColorStop(0.35, 'rgba(120,150,190,0.12)');
    g.addColorStop(1, 'rgba(36,56,90,0.3)');
    ctx.fillStyle = g;
    ctx.fillRect(0, hy - 60 * k, W, H - hy + 60 * k);
    for (const r of rows) {
      const z = 1 + (cam.z - 1) * r.p;
      const sc = r.sc * k * z;
      const tw = TW * sc;
      const th = TH * sc;
      const [, sy] = toScreen(0, r.y, r.p);
      if (sy - th > H || sy + th < 0) continue;
      const [sx0] = toScreen(0, 0, r.p);
      const drift = (t * r.v * k * z) % tw;
      let x = ((sx0 + drift) % tw) - tw;
      ctx.globalAlpha = r.a;
      for (; x < W; x += tw) ctx.drawImage(r.tex, x, sy - th * 0.5, tw, th);
    }
    ctx.globalAlpha = 1;
    // each island's shadow on the clouds, further below the higher it floats
    for (const s of isles) {
      const b = bodyOf(s);
      const lift = ISLANDS[s.id].lift;
      const y = Math.min(MAP_H + 40, b.y + b.h + lift * 0.3);
      const p = 0.55 + Math.min(1, (y - HORIZON) / (MAP_H - HORIZON)) * 0.4;
      const [sx, sy] = toScreen(b.x + b.w * 0.5 + lift * 0.12, y, p);
      const zz = 1 + (cam.z - 1) * p;
      const rx = b.w * 0.42 * k * zz;
      const ry = Math.max(4, b.w * 0.07 * k * zz);
      const a = (s.id === 'aldaya' ? 0.06 : 0.26) * s.appear;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(1, ry / rx);
      const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      gr.addColorStop(0, `rgba(12,22,40,${a})`);
      gr.addColorStop(1, 'rgba(12,22,40,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  const drawInk = () => {
    const g = ictx;
    g.clearRect(0, 0, W, H);
    const kz = k * cam.z;
    const [ex] = toScreen(ix(EDGE_X), 0);
    g.save();
    g.beginPath();
    g.rect(0, 0, Math.max(0, ex), H);
    g.clip();
    // rhumb lines from the rose, fading out with distance
    const [rx, ry] = toScreen(ix(ROSE[0]), ROSE[1]);
    const reach = 1100 * kz;
    const rg = g.createRadialGradient(rx, ry, 0, rx, ry, reach);
    rg.addColorStop(0, rgba(GOLD, 0.16));
    rg.addColorStop(0.5, rgba(GOLD, 0.08));
    rg.addColorStop(1, rgba(GOLD, 0));
    g.strokeStyle = rg;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      g.lineWidth = i % 4 === 0 ? 1.1 : 0.7;
      g.beginPath();
      g.moveTo(rx + Math.cos(a) * 26 * kz, ry + Math.sin(a) * 26 * kz);
      g.lineTo(rx + Math.cos(a) * reach, ry + Math.sin(a) * reach);
      g.stroke();
    }
    g.strokeStyle = rgba(GOLD, 0.22);
    g.lineWidth = 1;
    g.beginPath();
    g.arc(rx, ry, 26 * kz, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(rx, ry, 20 * kz, 0, Math.PI * 2);
    g.stroke();
    g.restore();

    // the ruled edge of the charts: a double line with a graduated border between
    const [, ey0] = toScreen(0, 30);
    const [, ey1] = toScreen(0, MAP_H - 30);
    const gap = 4;
    g.strokeStyle = rgba(GOLD, 0.42);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(ex - gap, ey0);
    g.lineTo(ex - gap, ey1);
    g.moveTo(ex + gap, ey0);
    g.lineTo(ex + gap, ey1);
    g.stroke();
    g.fillStyle = rgba(GOLD, 0.3);
    const tick = Math.min(26, 18 * kz);
    for (let y = ey0, i = 0; y < ey1; y += tick, i++) if (i % 2 === 0) g.fillRect(ex - gap + 1, y, gap * 2 - 2, Math.min(tick, ey1 - y));
    // past the edge: fog
    const fg = g.createLinearGradient(ex, 0, ex + 220 * kz, 0);
    fg.addColorStop(0, 'rgba(226,234,244,0)');
    fg.addColorStop(1, 'rgba(226,234,244,0.1)');
    g.fillStyle = fg;
    g.fillRect(ex + gap, 0, W, H);
    // and a slow bank of fog round Aldaya, so the sky past the edge is mist rather than empty dark
    for (const [fx, fy, fr, fa, fp] of [
      [1470, 250, 300, 0.1, 0],
      [1540, 520, 340, 0.08, 2.1],
      [1400, 760, 280, 0.06, 4.2],
    ] as const) {
      const [bx, by] = toScreen(ix(fx + Math.sin(t * 0.05 + fp) * 40), fy + Math.cos(t * 0.04 + fp) * 18);
      const br = fr * kz;
      const bg = g.createRadialGradient(bx, by, 0, bx, by, br);
      bg.addColorStop(0, `rgba(214,226,240,${fa})`);
      bg.addColorStop(0.55, `rgba(190,206,226,${fa * 0.45})`);
      bg.addColorStop(1, 'rgba(190,206,226,0)');
      g.fillStyle = bg;
      g.fillRect(bx - br, by - br, br * 2, br * 2);
    }

    // the winds: a dotted charted line and streaks of air running along it
    for (const st of streams) {
      g.setLineDash([2, 7]);
      g.strokeStyle = rgba(GOLD, 0.34);
      g.lineWidth = 1;
      g.beginPath();
      st.pts.forEach((p, i) => {
        const [x, y] = toScreen(ix(p[0]), p[1]);
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      });
      g.stroke();
      g.setLineDash([]);
      g.lineCap = 'round';
      for (const sk of st.streaks) {
        const head = sk.s;
        const tail = head - sk.l;
        const fade = Math.min(1, head / 120, (st.total - tail) / 120);
        if (fade <= 0) continue;
        g.strokeStyle = rgba(CLOUD, sk.a * fade);
        g.lineWidth = Math.max(0.7, 1.3 * Math.min(1.8, cam.z) * k);
        g.beginPath();
        for (let q = 0; q <= 6; q++) {
          const [x, y, a] = along(st, tail + (sk.l * q) / 6);
          const [px, py] = toScreen(ix(x - Math.sin(a) * sk.off), y + Math.cos(a) * sk.off);
          if (q) g.lineTo(px, py);
          else g.moveTo(px, py);
        }
        g.stroke();
      }
      // small ships riding the wind
      for (const sh of st.ships) {
        const [x, y, a] = along(st, sh.s);
        const fade = Math.min(1, sh.s / 160, (st.total - sh.s) / 160);
        if (fade <= 0) continue;
        const [px, py] = toScreen(ix(x - Math.sin(a) * 14), y + Math.cos(a) * 14 + Math.sin(t * 1.3 + sh.ph) * 1.5);
        const sz = 9 * kz;
        const d = Math.cos(a) * sh.dir >= 0 ? 1 : -1;
        g.save();
        g.translate(px, py);
        g.globalAlpha = fade * 0.95;
        g.fillStyle = '#3e2c22';
        g.beginPath();
        g.moveTo(-1.2 * sz * d, 0);
        g.lineTo(1.3 * sz * d, 0);
        g.lineTo(0.9 * sz * d, 0.45 * sz);
        g.lineTo(-0.9 * sz * d, 0.45 * sz);
        g.closePath();
        g.fill();
        g.fillStyle = '#e6c085';
        g.beginPath();
        g.moveTo(0.05 * sz * d, -1.9 * sz);
        g.quadraticCurveTo(0.95 * sz * d, -1.05 * sz, 0.05 * sz * d, -0.25 * sz);
        g.closePath();
        g.fill();
        g.fillStyle = '#c99b5c';
        g.beginPath();
        g.moveTo(-0.55 * sz * d, -1.3 * sz);
        g.quadraticCurveTo(0.05 * sz * d, -0.75 * sz, -0.55 * sz * d, -0.2 * sz);
        g.closePath();
        g.fill();
        g.restore();
      }
    }

    // clear the lines from under every name on the chart
    if (labelsOn > 0) {
      g.save();
      g.globalCompositeOperation = 'destination-out';
      const clear = (r: Rect) => {
        for (const [pad, a] of [
          [12, 0.35],
          [7, 0.6],
          [3, 1],
        ] as const) {
          g.fillStyle = `rgba(0,0,0,${a * labelsOn})`;
          g.fillRect(r.x - pad, r.y - pad, r.w + pad * 2, r.h + pad * 2);
        }
      };
      for (const s of isles) {
        const [x, y] = toScreen(s.lx, s.ly);
        clear({ x, y, w: s.label.offsetWidth, h: s.label.offsetHeight });
      }
      if (!edgeLabel.hidden) {
        const [x, y] = toScreen(Number(edgeLabel.dataset.x), Number(edgeLabel.dataset.y));
        clear({ x, y, w: edgeLabel.offsetWidth, h: edgeLabel.offsetHeight });
      }
      g.restore();
    }
    ctx.drawImage(ink, 0, 0, W, H);
  };

  /* ---------- islands, names and the focus furniture ---------- */
  const placeIsles = () => {
    for (const s of isles) {
      const sp = ISLANDS[s.id];
      const fw = sp.w * k * cam.z;
      const amp = reduced ? 0 : sp.sway[0];
      const w = (Math.PI * 2) / sp.sway[1];
      const bob = Math.sin(t * w + s.ph) * amp - s.hover * 5 + (1 - s.appear) * 40;
      s.rot = reduced ? 0 : Math.sin(t * w * 0.77 + s.ph2) * 0.006;
      const [cx, cy] = toScreen(ix(sp.x), sp.y + bob);
      s.cx = cx;
      s.cy = cy;
      s.s = k * cam.z;
      if (!flying && Math.abs(fw - s.baseW) > 0.5) {
        s.baseW = fw;
        s.el.style.width = `${fw}px`;
        s.el.style.height = `${(fw * 2) / 3}px`;
      }
      const sc = fw / (s.baseW || fw);
      s.el.style.transform = `translate(${cx.toFixed(2)}px,${cy.toFixed(2)}px) translate(-50%,-50%) rotate(${s.rot.toFixed(4)}rad) scale(${sc.toFixed(4)})`;
      s.el.style.opacity = (s.appear * (1 - s.dim * 0.72) * (s.id === 'aldaya' ? 0.85 : 1)).toFixed(3);
    }
    // a name that the screen's edge would cut (a phone, panning) fades out before it gets there
    const edgeFade = (x: number, w: number) => Math.max(0, Math.min(1, Math.min(x - 4, W - 4 - x - w) / 18));
    for (const s of isles) {
      const [x, y] = toScreen(s.lx, s.ly);
      s.label.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      s.label.style.opacity = (labelsOn * edgeFade(x, s.label.offsetWidth)).toFixed(3);
    }
    if (!edgeLabel.hidden) {
      const [x, y] = toScreen(Number(edgeLabel.dataset.x), Number(edgeLabel.dataset.y));
      edgeLabel.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      edgeLabel.style.opacity = (labelsOn * edgeFade(x, edgeLabel.offsetWidth)).toFixed(3);
    }
  };

  const MAST_TOP = 18;
  const placeFocus = () => {
    const s = current;
    if (!s) return;
    const [ax, ay] = onIsle(s, s.top[0], s.top[1] + 0.008);
    const topY = mobile ? Math.max(8, ay - 64) : MAST_TOP;
    mast.style.transform = `translate(${ax.toFixed(1)}px,${topY.toFixed(1)}px)`;
    mast.style.height = `${Math.max(0, ay - topY).toFixed(1)}px`;
    flag.style.transform = `translate(${ax.toFixed(1)}px,${(topY + 4).toFixed(1)}px)`;
    if (s.pen && !mobile) {
      const pw = s.pen.offsetWidth;
      const left = ax + pw + 16 > W;
      s.pen.classList.toggle('pen--left', left);
      s.pen.style.transform = `translate(${(left ? ax - pw : ax).toFixed(1)}px,${(topY + 6).toFixed(1)}px)`;
    }
    s.places.forEach((p, i) => {
      const [fx, fy] = placeFrac(s, p);
      const [mx, my] = onIsle(s, fx, fy);
      s.marks[i].style.transform = `translate(${mx.toFixed(1)}px,${my.toFixed(1)}px)`;
      const c = cartPos.get(p);
      if (!c || mobile) return;
      s.carts[i].style.transform = `translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px)`;
      const ex = c.side < 0 ? c.x + c.w : c.x;
      const ey = Math.max(c.y + 14, Math.min(c.y + c.h - 14, my));
      const kx = ex + c.side * -16;
      s.leads[i].setAttribute('d', `M${ex.toFixed(1)} ${ey.toFixed(1)} H${kx.toFixed(1)} L${mx.toFixed(1)} ${my.toFixed(1)}`);
    });
  };

  /** phones: the gold track under the chart, its thumb as wide as the screen's share of the chart and where the pan is */
  let thumbKey = '';
  const placeThumb = () => {
    if (!thumb || !mobile || current) return;
    const span = MAP_W * k;
    const frac = Math.max(0.12, Math.min(1, W / span));
    const half = W / (2 * k);
    const pos = MAP_W - 2 * half > 0 ? Math.max(0, Math.min(1, (cam.x - half) / (MAP_W - 2 * half))) : 0;
    const key = `${frac.toFixed(4)}|${pos.toFixed(4)}`;
    if (key === thumbKey) return;
    thumbKey = key;
    thumb.style.width = `${(frac * 100).toFixed(2)}%`;
    thumb.style.left = `${(pos * (1 - frac) * 100).toFixed(2)}%`;
  };
  /** phones: the track runs from the outer edge of the leftmost island button to that of the rightmost */
  const fitTrack = () => {
    if (!track) return;
    track.style.marginLeft = track.style.marginRight = '';
    if (!mobile || !chips.length) return;
    const t = track.getBoundingClientRect();
    if (!t.width) return;
    let l = Infinity;
    let r = -Infinity;
    for (const c of chips) {
      const b = c.getBoundingClientRect();
      if (!b.width) continue;
      l = Math.min(l, b.left);
      r = Math.max(r, b.right);
    }
    if (!(r > l)) return;
    const ml = parseFloat(getComputedStyle(track).marginLeft) || 0;
    const mr = parseFloat(getComputedStyle(track).marginRight) || 0;
    track.style.marginLeft = `${(ml + l - t.left).toFixed(1)}px`;
    track.style.marginRight = `${(mr + t.right - r).toFixed(1)}px`;
  };

  const render = () => {
    if (!W) return;
    drawSea();
    drawInk();
    placeIsles();
    placeFocus();
    placeThumb();
  };

  /* ---------- the camera's target for an island, and where its cartouches go ---------- */
  const gutter = () => Math.max(16, Math.min(56, W * 0.035));
  const colW = () => Math.max(200, Math.min(272, W * 0.19));
  const targetFor = (s: Isle): Cam => {
    const b = bodyOf(s);
    let top: number;
    let bottom: number;
    let maxW: number;
    if (mobile) {
      top = 86;
      bottom = H - 22;
      maxW = W - 36;
    } else {
      const ph = s.pen?.offsetHeight ?? 160;
      top = MAST_TOP + 6 + ph + 34;
      bottom = H - 84;
      maxW = W - 2 * (gutter() + colW() + 40);
    }
    const z = Math.max(1.05, Math.min(4.2, Math.min(maxW / b.w, (bottom - top) / b.h) / k));
    const sy = (top + bottom) / 2;
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 - (sy - H / 2) / (k * z), z };
  };

  const layoutCarts = (s: Isle) => {
    cartPos = new Map();
    if (mobile || !s.places.length) return;
    const saved = { ...cam };
    Object.assign(cam, targetFor(s));
    const sp = ISLANDS[s.id];
    const kz = k * cam.z;
    // where things will be when the camera arrives, without the sway
    const [cx, cy] = toScreen(ix(sp.x), sp.y);
    const at = (fx: number, fy: number): [number, number] => [cx + (fx - 0.5) * sp.w * kz, cy + (fy - 0.5) * ((sp.w * 2) / 3) * kz];
    const b = bodyOf(s);
    const [bl] = toScreen(b.x, b.y);
    const br = bl + b.w * kz;
    const marks = s.places.map((p, i) => ({ p, i, pos: at(...placeFrac(s, p)) }));
    const centre = (bl + br) / 2;
    let L = marks.filter((m) => m.pos[0] < centre);
    let R = marks.filter((m) => m.pos[0] >= centre);
    while (L.length - R.length > 1) {
      L.sort((a, b2) => a.pos[0] - b2.pos[0]);
      R.push(L.pop()!);
    }
    while (R.length - L.length > 1) {
      R.sort((a, b2) => a.pos[0] - b2.pos[0]);
      L.push(R.shift()!);
    }
    const g = gutter();
    const w = colW();
    const penBottom = s.pen ? MAST_TOP + 6 + s.pen.offsetHeight + 18 : 0;
    // the pennant flies to the right of its mast unless the screen's edge is too close (as in placeFocus)
    const penSide: -1 | 1 = s.pen && at(s.top[0], s.top[1])[0] + s.pen.offsetWidth + 16 > W ? -1 : 1;
    const column = (list: typeof marks, side: -1 | 1) => {
      const x = side < 0 ? Math.max(g, bl - 40 - w) : Math.min(W - g - w, br + 40);
      const width = side < 0 ? Math.min(w, bl - 40 - g) : Math.min(w, W - g - (br + 40));
      list.sort((a, b2) => a.pos[1] - b2.pos[1]);
      const hs = list.map((m) => {
        s.carts[m.i].style.width = `${width}px`;
        return s.carts[m.i].offsetHeight;
      });
      // the column on the pennant's side starts under it
      const y0 = side === penSide ? Math.max(24, penBottom) : 24;
      const y1 = H - 24;
      const ys = list.map((m, i) => m.pos[1] - hs[i] / 2);
      const gap = 18;
      for (let i = 0; i < ys.length; i++) ys[i] = Math.max(ys[i], i ? ys[i - 1] + hs[i - 1] + gap : y0);
      for (let i = ys.length - 1; i >= 0; i--) ys[i] = Math.min(ys[i], i < ys.length - 1 ? ys[i + 1] - hs[i] - gap : y1 - hs[i]);
      list.forEach((m, i) => cartPos.set(m.p, { x, y: Math.max(y0, ys[i]), w: width, h: hs[i], side }));
    };
    column(L, -1);
    column(R, 1);
    Object.assign(cam, saved);
  };

  /* ---------- the loop ---------- */
  const loop = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reduced) {
      t += dt;
      for (const st of streams) {
        for (const sk of st.streaks) {
          sk.s += sk.v * dt;
          if (sk.s - sk.l > st.total) sk.s = -rnd() * 80;
        }
        for (const sh of st.ships) {
          sh.s += sh.v * dt * sh.dir;
          if (sh.s > st.total) sh.s = 0;
          if (sh.s < 0) sh.s = st.total;
        }
      }
    }
    for (const s of isles) {
      const target = s.el.classList.contains('is-hover') && !current ? 1 : 0;
      s.hover += (target - s.hover) * (reduced ? 1 : 1 - Math.exp(-dt * 8));
    }
    render();
    if (visible && (!reduced || flying)) raf = requestAnimationFrame(loop);
  };
  const kick = () => {
    // off screen nothing loops, but a choice made from outside the chart (a chip under it) still lands right
    if (!visible) {
      render();
      return;
    }
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };

  /* ---------- sizing ---------- */
  const resize = () => {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    mobile = mq.matches;
    root.classList.toggle('is-mobile', mobile);
    W = r.width;
    H = r.height;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    for (const c of [canvas, ink]) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ictx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sx = 1;
    fitTrack();
    if (mobile) {
      k = (H / MAP_H) * 0.98;
      const half = W / (2 * k);
      home = { x: Math.max(half, Math.min(MAP_W - half, 560)), y: Y0, z: 1 };
    } else {
      k = Math.min(W / MAP_W, H / MAP_H);
      // a stage wider than the chart: spread the chart sideways to fill it, rather than leave bands of empty sky
      sx = Math.max(1, Math.min(1.32, W / k / MAP_W));
      home = { x: X0, y: Y0, z: 1 };
    }
    if (ready) layoutLabels();
    if (current) {
      layoutCarts(current);
      flight?.kill();
      flying = false;
      Object.assign(cam, targetFor(current));
    } else if (!flying) Object.assign(cam, home);
    render();
  };

  /* ---------- choosing an island ---------- */
  const setPressed = () => {
    for (const s of isles) {
      s.btn.setAttribute('aria-expanded', String(s === current));
      s.el.classList.toggle('is-current', s === current);
    }
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.chip === current?.id)));
    root.classList.toggle('is-zoomed', !!current);
  };
  const showUi = (on: boolean, s: Isle | null) => {
    gsap.killTweensOf(root, '--u');
    for (const o of isles) {
      const mine = on && o === s;
      o.pen?.classList.toggle('is-on', mine);
      o.marks.forEach((m) => m.classList.toggle('is-on', mine));
      o.carts.forEach((c) => c.classList.toggle('is-on', mine && !mobile));
      o.leads.forEach((l) => l.classList.toggle('is-on', mine && !mobile));
    }
    nav.classList.toggle('is-on', on);
    root.classList.toggle('is-focused', on);
    if (on && s) {
      if (s.pen) {
        root.style.setProperty('--c1', s.pen.dataset.c1 ?? '');
        root.style.setProperty('--c2', s.pen.dataset.c2 ?? '');
      }
      if (reduced) root.style.setProperty('--u', '1');
      else {
        root.style.setProperty('--u', '0');
        gsap.to(root, { '--u': 1, duration: 1.1, ease: 'power2.out', delay: 0.15 });
      }
    } else root.style.setProperty('--u', '0');
  };
  const lab = { v: 0 };
  const fadeLabels = (to: number, dur: number) => {
    gsap.killTweensOf(lab);
    gsap.to(lab, {
      v: to,
      duration: reduced ? 0 : dur,
      ease: 'power1.inOut',
      onUpdate: () => {
        labelsOn = lab.v;
        kick();
      },
    });
  };
  const dimOthers = (s: Isle | null) => {
    for (const o of isles) {
      gsap.killTweensOf(o, 'dim');
      gsap.to(o, { dim: s && o !== s ? 1 : 0, duration: reduced ? 0 : 0.9, ease: 'power2.inOut', onUpdate: kick });
    }
  };

  const fly = (to: Cam, hop: boolean, done: () => void) => {
    flight?.kill();
    if (reduced) {
      Object.assign(cam, to);
      flying = false;
      done();
      kick();
      return;
    }
    const from = { ...cam };
    const tw = { p: 0 };
    flying = true;
    const d = Math.hypot((to.x - from.x) * k, (to.y - from.y) * k);
    flight = gsap.to(tw, {
      p: 1,
      duration: Math.min(1.9, 1.05 + d / 1400 + Math.abs(Math.log(to.z / from.z)) * 0.18),
      ease: 'power2.inOut',
      onUpdate: () => {
        const p = tw.p;
        cam.x = from.x + (to.x - from.x) * p;
        cam.y = from.y + (to.y - from.y) * p;
        // zoom in log space; between two islands the camera pulls back a little on the way
        cam.z = Math.exp(Math.log(from.z) + (Math.log(to.z) - Math.log(from.z)) * p) * (hop ? 1 - 0.28 * Math.sin(Math.PI * p) : 1);
        kick();
      },
      onComplete: () => {
        flying = false;
        flight = null;
        done();
        kick();
      },
    });
    kick();
  };

  const select = (id: IslandId, focusPen = true) => {
    if (!ready) return;
    const s = byId(id);
    if (current === s) return;
    const hop = !!current;
    const prev = current;
    current = s;
    setPressed();
    if (prev) showUi(false, null);
    fadeLabels(0, 0.35);
    dimOthers(s);
    layoutCarts(s);
    fly(targetFor(s), hop, () => {
      if (current !== s) return;
      showUi(true, s);
      if (focusPen) {
        const h = s.pen?.querySelector<HTMLElement>('[data-pen-title]');
        window.setTimeout(() => h?.focus({ preventScroll: true }), reduced ? 0 : 450);
      }
    });
  };
  const back = (focusIsle = true) => {
    if (!current) return;
    const was = current;
    current = null;
    setPressed();
    showUi(false, null);
    dimOthers(null);
    fly({ ...home }, false, () => {
      if (current) return;
      fadeLabels(1, 0.6);
    });
    if (focusIsle) was.btn.focus({ preventScroll: true });
  };
  const step = (d: number) => {
    if (!current) return;
    const i = ISLAND_ORDER.indexOf(current.id);
    select(ISLAND_ORDER[(i + d + ISLAND_ORDER.length) % ISLAND_ORDER.length], false);
  };

  /* ---------- input ---------- */
  let dragged = false;
  for (const s of isles) {
    s.btn.addEventListener('click', () => {
      if (dragged) return;
      if (current === s) return;
      select(s.id);
    });
    const on = () => {
      s.el.classList.add('is-hover');
      s.label.classList.add('is-hover');
      kick();
    };
    const off = () => {
      s.el.classList.remove('is-hover');
      s.label.classList.remove('is-hover');
      kick();
    };
    s.btn.addEventListener('pointerenter', on);
    s.btn.addEventListener('pointerleave', off);
    s.btn.addEventListener('focus', on);
    s.btn.addEventListener('blur', off);
    s.label.addEventListener('click', () => !dragged && select(s.id));
    s.label.addEventListener('pointerenter', on);
    s.label.addEventListener('pointerleave', off);
    // a place: its mark and its cartouche light together
    s.places.forEach((p, i) => {
      const lit = (v: boolean) => {
        s.marks[i].classList.toggle('is-lit', v);
        s.carts[i].classList.toggle('is-lit', v);
        s.leads[i].classList.toggle('is-lit', v);
        root.querySelector(`[data-item="${p}"]`)?.classList.toggle('is-lit', v);
      };
      for (const el of [s.marks[i], s.carts[i]]) {
        el.addEventListener('pointerenter', () => lit(true));
        el.addEventListener('pointerleave', () => lit(false));
      }
      // a tap on the mark, or on its line in the list under the chart (phones), lights the pair; another tap puts it out
      const toggle = () => {
        const on = !s.marks[i].classList.contains('is-lit');
        isles.forEach((o) => o.marks.forEach((m, j) => m.classList.contains('is-lit') && o.places[j] !== p && m.dispatchEvent(new Event('pointerleave'))));
        lit(on);
      };
      s.marks[i].addEventListener('click', toggle);
      root.querySelector(`[data-item="${p}"]`)?.addEventListener('click', () => mobile && toggle());
    });
  }
  chips.forEach((c) => c.addEventListener('click', () => select(c.dataset.chip as IslandId)));
  /** on a phone the island's list lies under the chart: going back to the whole chart brings the chart up again (as on Twain) */
  const scrollToStage = () => {
    const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76;
    const y = Math.max(0, window.scrollY + stage.getBoundingClientRect().top - head - 8);
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(y, { duration: reduced ? 0 : 1, immediate: reduced });
    else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  };
  root.querySelectorAll<HTMLElement>('[data-back]').forEach((b) =>
    b.addEventListener('click', () => {
      back();
      if (mq.matches) scrollToStage();
    }),
  );
  root.querySelectorAll<HTMLElement>('[data-step]').forEach((b) => b.addEventListener('click', () => step(b.dataset.step === 'next' ? 1 : -1)));
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && current) {
      e.preventDefault();
      back();
    }
  });

  // on a phone the chart is wider than the screen: drag it sideways
  let px0 = 0;
  let cx0 = 0;
  let down = false;
  stage.addEventListener('pointerdown', (e) => {
    if (!mobile || current || flying) return;
    down = true;
    dragged = false;
    px0 = e.clientX;
    cx0 = cam.x;
  });
  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - px0;
    if (!dragged && Math.abs(dx) < 7) return;
    dragged = true;
    const half = W / (2 * k);
    cam.x = Math.max(half, Math.min(MAP_W - half, cx0 - dx / k));
    home.x = cam.x;
    kick();
  });
  const up = () => {
    if (!down) return;
    down = false;
    window.setTimeout(() => (dragged = false), 0);
  };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);

  /* ---------- start ---------- */
  const begin = () => {
    if (started || !ready) return;
    started = true;
    root.classList.add('is-drawn');
    if (reduced) {
      fadeLabels(1, 0);
      return;
    }
    isles.forEach((s, i) => gsap.to(s, { appear: 1, duration: 1.6, delay: 0.1 + i * 0.12, ease: 'power3.out', onUpdate: kick }));
    window.setTimeout(() => !current && fadeLabels(1, 0.9), 1100);
  };
  let wantBegin = false;
  const prepare = async () => {
    await Promise.all(isles.map(readIsle));
    // the hit area of each island is the box its drawing really fills
    for (const s of isles) {
      const [x0, y0, x1, y1] = s.box;
      Object.assign(s.btn.style, { left: `${x0 * 100}%`, top: `${y0 * 100}%`, width: `${(x1 - x0) * 100}%`, height: `${(y1 - y0) * 100}%` });
    }
    await document.fonts?.ready;
    ready = true;
    resize();
    if (wantBegin) begin();
  };
  buildSea();
  // the paintings are fetched only as the chart comes near (well before it is seen: the islands stay hidden
  // until they are read anyway), so the page's first load does not carry them
  let fetched = false;
  const stopFetch = whenVisible(
    root,
    (v) => {
      if (!v || fetched) return;
      fetched = true;
      stopFetch();
      for (const s of isles) if (s.img.dataset.src) s.img.src = s.img.dataset.src;
      prepare();
    },
    '2500px',
  );

  whenVisible(
    stage,
    (v) => {
      visible = v;
      if (v) kick();
    },
    '0px',
  );
  const io = new IntersectionObserver(
    (en) => {
      if (en.some((e) => e.isIntersecting)) {
        wantBegin = true;
        begin();
        io.disconnect();
      }
    },
    { threshold: 0.25 },
  );
  io.observe(stage);

  let rt = 0;
  new ResizeObserver(() => {
    clearTimeout(rt);
    rt = window.setTimeout(resize, 120);
  }).observe(stage);
  mq.addEventListener('change', () => {
    if (current) back(false);
    resize();
  });
}
